package com.hondigagae.redis.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.hondigagae.redis.properties.RedisProperties;
import com.hondigagae.redis.properties.enums.RedisMode;
import io.lettuce.core.resource.ClientResources;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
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
            RedisConfigurer configurer = new RedisConfigurer();
            ClientResources resources = configurer.redisClientResources();
            LettuceConnectionFactory factory = (LettuceConnectionFactory) configurer.redisConnectionFactory(
                new RedisProperties(RedisMode.SENTINEL, null, 0, "mymaster", null, null,
                    "127.0.0.1:" + sentinel.port(), null, Duration.ofSeconds(1), Duration.ofSeconds(2)), resources);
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
