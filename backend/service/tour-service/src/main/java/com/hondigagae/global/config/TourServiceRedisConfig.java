package com.hondigagae.global.config;

import com.hondigagae.global.redis.FailFastStringRedisTemplate;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

/** redis-core 의 기본 템플릿 대신 응답 없는 Redis 를 건너뛰는 템플릿을 쓴다 (#1568). */
@Configuration
public class TourServiceRedisConfig {

    /** {@code resilience4j.circuitbreaker.instances} 의 인스턴스명. */
    public static final String REDIS_CIRCUIT = "redis";

    @Bean
    @Primary
    public StringRedisTemplate failFastStringRedisTemplate(
        RedisConnectionFactory redisConnectionFactory, CircuitBreakerRegistry circuitBreakerRegistry
    ) {
        return new FailFastStringRedisTemplate(redisConnectionFactory, circuitBreakerRegistry.circuitBreaker(REDIS_CIRCUIT));
    }
}
