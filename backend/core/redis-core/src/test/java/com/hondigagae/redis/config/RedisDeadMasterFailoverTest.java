package com.hondigagae.redis.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hondigagae.redis.properties.RedisProperties;
import com.hondigagae.redis.properties.enums.RedisMode;
import io.lettuce.core.resource.ClientResources;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

/** 마스터 호스트가 연결을 닫지 못하고 사라졌을 때 새 마스터로 옮겨 가는지, 실제 Lettuce 로 고정한다 (#1570). */
class RedisDeadMasterFailoverTest {

    @Test
    @DisplayName("쓰던 마스터가 답을 멈추고 Sentinel 이 새 마스터를 알려 주면 그쪽으로 옮겨 간다")
    void movesToTheNewMasterWhenTheOldOneGoesSilent() throws Exception {
        AtomicInteger masterPort = new AtomicInteger();
        try (FakeRedisNode oldMaster = FakeRedisNode.master("old");
             FakeRedisNode newMaster = FakeRedisNode.master("new");
             FakeRedisNode sentinel = new FakeRedisNode(command -> switch (command) {
                 case "SENTINEL" -> "*2\r\n" + FakeRedisNode.bulk("127.0.0.1") + FakeRedisNode.bulk(String.valueOf(masterPort.get()));
                 case "PING" -> "+PONG\r\n";
                 default -> null;
             })) {
            masterPort.set(oldMaster.port());
            RedisProperties properties = new RedisProperties(RedisMode.SENTINEL, null, 0, "mymaster", null, null,
                "127.0.0.1:" + sentinel.port(), null, Duration.ofSeconds(1), Duration.ofSeconds(2));
            RedisConfigurer configurer = new RedisConfigurer();
            ClientResources resources = configurer.redisClientResources(properties);
            LettuceConnectionFactory factory = (LettuceConnectionFactory) configurer.redisConnectionFactory(properties, resources);
            factory.afterPropertiesSet();
            factory.start();
            try {
                StringRedisTemplate template = new StringRedisTemplate(factory);
                assertThat(template.opsForValue().get("key")).isEqualTo("old");

                oldMaster.hang();
                masterPort.set(newMaster.port());

                assertThat(readWithin(template, Duration.ofSeconds(15))).isEqualTo("new");
            } finally {
                factory.destroy();
                resources.shutdown(0, 0, TimeUnit.SECONDS);
            }
        }
    }

    @ParameterizedTest(name = "명령 타임아웃 {0}")
    @ValueSource(strings = {"PT3S", ""})
    @DisplayName("6초 멈췄다 살아난 Redis 에서 명령이 두 번 실행되지 않는다")
    void doesNotReplayCommandsAfterAStall(String commandTimeout) throws Exception {
        AtomicInteger executed = new AtomicInteger();
        try (FakeRedisNode redis = new FakeRedisNode(command -> switch (command) {
            case "INCR" -> ":" + executed.incrementAndGet() + "\r\n";
            case "PING" -> "+PONG\r\n";
            default -> null;
        })) {
            Duration timeout = commandTimeout.isEmpty() ? null : Duration.parse(commandTimeout);
            RedisProperties properties = new RedisProperties(RedisMode.STANDALONE, "127.0.0.1", redis.port(),
                null, null, null, null, null, timeout, Duration.ofSeconds(2));
            RedisConfigurer configurer = new RedisConfigurer();
            ClientResources resources = configurer.redisClientResources(properties);
            LettuceConnectionFactory factory = (LettuceConnectionFactory) configurer.redisConnectionFactory(properties, resources);
            factory.afterPropertiesSet();
            factory.start();
            try {
                StringRedisTemplate template = new StringRedisTemplate(factory);
                template.opsForValue().increment("warm");
                executed.set(0);

                redis.hang();
                Thread.ofVirtual().start(() -> {
                    LockSupport.parkNanos(Duration.ofSeconds(6).toNanos());
                    redis.resume();
                });
                if (timeout == null) {
                    assertThat(template.opsForValue().increment("key")).isEqualTo(1);
                } else {
                    assertThatThrownBy(() -> template.opsForValue().increment("key")).isInstanceOf(QueryTimeoutException.class);
                    LockSupport.parkNanos(Duration.ofSeconds(4).toNanos());
                }

                assertThat(executed).hasValue(1);
            } finally {
                factory.destroy();
                resources.shutdown(0, 0, TimeUnit.SECONDS);
            }
        }
    }

    private static String readWithin(StringRedisTemplate template, Duration limit) {
        long deadline = System.nanoTime() + limit.toNanos();
        while (System.nanoTime() < deadline) {
            try {
                return template.opsForValue().get("key");
            } catch (DataAccessException exception) {
                LockSupport.parkNanos(Duration.ofMillis(50).toNanos());
            }
        }
        return null;
    }
}
