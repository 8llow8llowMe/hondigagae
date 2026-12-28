package com.hondigagae.global.redis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hondigagae.global.config.TourServiceRedisConfig;
import com.hondigagae.redis.config.RedisConfigurer;
import com.hondigagae.redis.config.RedisPropertiesConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.springboot3.circuitbreaker.autoconfigure.CircuitBreakerAutoConfiguration;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.locks.LockSupport;
import java.util.function.BiConsumer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.RedisSystemException;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * 응답 없는 Redis 앞에서 명령 대기가 쌓이지 않는지, 실제 Lettuce 와 실제 {@code application.yml} 값으로 고정한다 (#1568).
 */
class FailFastStringRedisTemplateTest {

    /** 장소 추천 하나가 읽는 예보 키 수. */
    private static final int FORECAST_KEYS = 54;

    private FakeRedisServer server;

    @BeforeEach
    void setUp() throws Exception {
        server = new FakeRedisServer();
    }

    @AfterEach
    void tearDown() throws Exception {
        server.close();
    }

    @Test
    @DisplayName("쓰던 연결이 응답을 멈추면 키 54개를 읽어도 몇 초 안에 끝난다")
    void boundsTheWaitWhenAnEstablishedConnectionHangs() {
        run((template, circuit) -> {
            assertThat(template.opsForValue().get("warm")).isNull();
            server.hang();

            Duration elapsed = readAllKeys(template);

            // 서킷이 없으면 54초다. 한두 번(1~2초) 기다린 뒤 열린다. 느린 CI 를 감안해 넉넉히 잡는다.
            assertThat(elapsed).isLessThan(Duration.ofSeconds(10));
            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.OPEN);
        });
    }

    @Test
    @DisplayName("처음부터 응답이 없어도 몇 초 안에 끝난다")
    void boundsTheWaitWhenTheFirstConnectionHangs() {
        server.hang();
        run((template, circuit) -> {
            assertThat(readAllKeys(template)).isLessThan(Duration.ofSeconds(10));
            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.OPEN);
        });
    }

    @Test
    @DisplayName("쓰기만 거부되면 서킷을 열지 않아 읽기는 계속된다")
    void keepsReadingWhenOnlyWritesAreRejected() {
        run((template, circuit) -> {
            for (int index = 0; index < 10; index++) {
                assertThatThrownBy(() -> template.opsForValue().set("key", "value")).isInstanceOf(RedisSystemException.class);
            }

            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.CLOSED);
            assertThat(template.opsForValue().get("key")).isNull();
        });
    }

    @Test
    @DisplayName("답은 오지만 느린 Redis 도 건너뛴다")
    void opensWhenRedisIsSlow() {
        run((template, circuit) -> {
            assertThat(template.opsForValue().get("warm")).isNull();
            server.delay(600);

            for (int index = 0; index < 8 && circuit.getState() == CircuitBreaker.State.CLOSED; index++) {
                template.opsForValue().get("key");
            }

            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.OPEN);
        });
    }

    @Test
    @DisplayName("Redis 가 돌아오면 스스로 다시 쓴다")
    void recoversWhenRedisComesBack() {
        run((template, circuit) -> {
            assertThat(template.opsForValue().get("warm")).isNull();
            server.hang();
            readAllKeys(template);
            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.OPEN);

            server.resume();

            assertThat(readsAgainWithin(template, Duration.ofSeconds(15))).isTrue();
            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.CLOSED);
        });
    }

    /** 타임아웃이 빠져도 기동은 멀쩡하고 Lettuce 기본(60초)으로 조용히 돌아간다. 게이트웨이와 같은 방식으로 고정한다. */
    @ParameterizedTest(name = "application-{0}.yml")
    @ValueSource(strings = {"local", "dev", "prod"})
    @DisplayName("세 프로파일 모두 명령 1초 · 연결 2초로 끊는다")
    void everyProfileSetsShortRedisTimeouts(String profile) throws IOException {
        PropertySource<?> yml = new YamlPropertySourceLoader()
            .load(profile, new ClassPathResource("application-" + profile + ".yml")).getFirst();

        assertThat(yml.getProperty("infra.redis.command-timeout")).hasToString("1s");
        assertThat(yml.getProperty("infra.redis.connect-timeout")).hasToString("2s");
    }

    private static boolean readsAgainWithin(StringRedisTemplate template, Duration limit) {
        long deadline = System.nanoTime() + limit.toNanos();
        while (System.nanoTime() < deadline) {
            try {
                template.opsForValue().get("key");
                return true;
            } catch (DataAccessException exception) {
                LockSupport.parkNanos(Duration.ofMillis(100).toNanos());
            }
        }
        return false;
    }

    private static Duration readAllKeys(StringRedisTemplate template) {
        long startedAt = System.nanoTime();
        for (int index = 0; index < FORECAST_KEYS; index++) {
            String key = "forecast:" + index;
            assertThatThrownBy(() -> template.opsForValue().get(key)).isInstanceOf(Exception.class);
        }
        return Duration.ofNanos(System.nanoTime() - startedAt);
    }

    private void run(BiConsumer<StringRedisTemplate, CircuitBreaker> assertions) {
        new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer())
            .withConfiguration(AutoConfigurations.of(CircuitBreakerAutoConfiguration.class))
            .withUserConfiguration(RedisPropertiesConfig.class, RedisConfigurer.class, TourServiceRedisConfig.class)
            .withPropertyValues(
                "spring.profiles.active=local",
                "spring.cloud.config.enabled=false",
                "infra.redis.host=127.0.0.1",
                "infra.redis.port=" + server.port())
            .run(context -> {
                assertThat(context).hasNotFailed();
                assertions.accept(
                    context.getBean(StringRedisTemplate.class),
                    context.getBean(CircuitBreakerRegistry.class).circuitBreaker(TourServiceRedisConfig.REDIS_CIRCUIT));
            });
    }
}
