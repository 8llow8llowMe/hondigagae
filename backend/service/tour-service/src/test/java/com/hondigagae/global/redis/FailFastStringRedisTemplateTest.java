package com.hondigagae.global.redis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hondigagae.global.config.TourServiceRedisConfig;
import com.hondigagae.redis.config.RedisConfigurer;
import com.hondigagae.redis.config.RedisPropertiesConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.springboot3.circuitbreaker.autoconfigure.CircuitBreakerAutoConfiguration;
import java.time.Duration;
import java.util.function.BiConsumer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.data.redis.RedisConnectionFailureException;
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
    @DisplayName("Redis 가 돌아오면 다시 쓴다")
    void recoversWhenRedisComesBack() {
        run((template, circuit) -> {
            circuit.transitionToOpenState();
            assertThatThrownBy(() -> template.opsForValue().get("key")).isInstanceOf(RedisConnectionFailureException.class);

            circuit.transitionToHalfOpenState();

            assertThat(template.opsForValue().get("key")).isNull();
            assertThat(circuit.getState()).isEqualTo(CircuitBreaker.State.CLOSED);
        });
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
