package com.hondigagae.global.redis;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * Redis 가 응답하지 않으면 잠시 Redis 를 건너뛰는 템플릿 (#1568).
 *
 * <p>tour-service 는 Redis 를 <b>캐시와 절약용 락으로만</b> 쓴다. 없어도 답은 낼 수 있는데, 장소 추천 하나가 예보 키
 * 54개를 차례로 읽어 명령 타임아웃(1초)이 키마다 쌓인다. 서킷이 열리면 남은 명령은 기다리지 않고 바로 실패한다.
 *
 * <p>어댑터가 쓰는 명령(값 · 스크립트)은 모두 이 메서드를 지나므로 어댑터는 고치지 않는다. 열린 서킷은
 * {@link RedisConnectionFailureException} 으로 알린다 — 어댑터가 이미 "Redis 없음" 으로 다루는 예외다.
 *
 * <p><b>무엇을 실패로 세는지</b>는 {@code application.yml} 의 {@code redis} 인스턴스가 정한다. 타임아웃 · 연결 실패 · 느린 응답만 센다.
 * 쓰기만 거부되는 장애(읽기 전용 복제본)까지 세면 읽을 수 있는 낡은 캐시를 버리고 기상청 호출 한도를 쓰게 된다.
 */
public class FailFastStringRedisTemplate extends StringRedisTemplate {

    private final CircuitBreaker circuitBreaker;

    public FailFastStringRedisTemplate(RedisConnectionFactory connectionFactory, CircuitBreaker circuitBreaker) {
        super(connectionFactory);
        this.circuitBreaker = circuitBreaker;
    }

    @Override
    public <T> T execute(RedisCallback<T> action, boolean exposeConnection, boolean pipeline) {
        try {
            return circuitBreaker.executeSupplier(() -> super.execute(action, exposeConnection, pipeline));
        } catch (CallNotPermittedException exception) {
            throw new RedisConnectionFailureException("Redis circuit is open", exception);
        }
    }
}
