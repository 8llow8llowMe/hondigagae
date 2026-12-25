package com.hondigagae.domainlayer.insight.adapter.out.cache;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.hondigagae.domainlayer.insight.application.port.out.ForecastRefreshLockPort.Attempt;
import com.hondigagae.redis.properties.RedisProperties;
import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.RedisSystemException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/** 예보 갱신 락이 "남이 잡음" 과 "Redis 고장" 을 가르는지 고정한다 (#1565). */
class RedisForecastRefreshLockAdapterTest {

    private static final Duration TTL = Duration.ofSeconds(10);

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> valueOperations = mock(ValueOperations.class);
    private final RedisProperties redisProperties = mock(RedisProperties.class);
    private final RedisForecastRefreshLockAdapter adapter = new RedisForecastRefreshLockAdapter(redisTemplate, redisProperties);

    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(redisProperties.normalizedKeyPrefix()).thenReturn("hondi");
    }

    @Test
    @DisplayName("잡으면 해제용 토큰을 준다")
    void acquires() {
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true);

        Attempt attempt = adapter.tryAcquire("forecast:1:1", TTL);

        assertThat(attempt.status()).isEqualTo(Attempt.Status.ACQUIRED);
        assertThat(attempt.token()).isNotBlank();
    }

    @Test
    @DisplayName("이미 있는 키면 남이 잡은 것이다")
    void heldElsewhere() {
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);

        assertThat(adapter.tryAcquire("forecast:1:1", TTL)).isEqualTo(Attempt.heldElsewhere());
    }

    @Test
    @DisplayName("연결 실패와 쓰기 거부(읽기 전용 복제본)는 남이 잡은 것이 아니라 고장이다")
    void unavailable() {
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class)))
            .thenThrow(new RedisConnectionFailureException("down"))
            .thenThrow(new RedisSystemException("Error in execution", new IllegalStateException("READONLY")));

        assertThat(adapter.tryAcquire("forecast:1:1", TTL)).isEqualTo(Attempt.unavailable());
        assertThat(adapter.tryAcquire("forecast:1:1", TTL)).isEqualTo(Attempt.unavailable());
    }
}
