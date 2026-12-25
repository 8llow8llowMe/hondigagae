package com.hondigagae.domainlayer.planner.adapter.out.store;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hondigagae.domainlayer.planner.application.exception.AiPlanErrorCode;
import com.hondigagae.domainlayer.planner.application.exception.AiPlanException;
import com.hondigagae.global.properties.AiPlanJobProperties;
import com.hondigagae.redis.properties.RedisProperties;
import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/** 같은 요청의 중복 제출을 막는 선점 판정 (#1570). */
class RedisAiPlanJobStoreAdapterReserveTest {

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> values = mock(ValueOperations.class);
    private RedisAiPlanJobStoreAdapter adapter;

    @BeforeEach
    void setUp() {
        RedisProperties redisProperties = mock(RedisProperties.class);
        when(redisProperties.normalizedKeyPrefix()).thenReturn("hondi");
        when(redisTemplate.opsForValue()).thenReturn(values);
        adapter = new RedisAiPlanJobStoreAdapter(redisTemplate, redisProperties, new AiPlanJobProperties(0, 0, 0), new ObjectMapper());
    }

    @Test
    @DisplayName("이미 있는 키의 값이 내 잡이면 선점한 것이다")
    void ownReservationIsNotSomeoneElses() {
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
        when(values.get(anyString())).thenReturn("new-job");

        assertThat(adapter.reserveOrGetExistingJobId(7L, "hash", "new-job")).isEmpty();
    }

    @Test
    @DisplayName("다른 잡이 잡고 있으면 그 잡을 돌려준다")
    void returnsExistingJob() {
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
        when(values.get(anyString())).thenReturn("old-job");

        assertThat(adapter.reserveOrGetExistingJobId(7L, "hash", "new-job")).contains("old-job");
    }

    @Test
    @DisplayName("Redis 가 시간 안에 답하지 않으면 저장소를 쓸 수 없다고 알린다")
    void timeoutMeansStoreUnavailable() {
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenThrow(new QueryTimeoutException("timed out"));

        assertThatThrownBy(() -> adapter.reserveOrGetExistingJobId(7L, "hash", "new-job"))
            .isInstanceOf(AiPlanException.class)
            .hasFieldOrPropertyWithValue("errorCode", AiPlanErrorCode.JOB_STORE_UNAVAILABLE);
    }
}
