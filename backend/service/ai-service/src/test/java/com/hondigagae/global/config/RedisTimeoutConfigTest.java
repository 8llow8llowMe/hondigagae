package com.hondigagae.global.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;

/** 값이 빠져도 기동은 멀쩡하고, 죽은 Redis 연결을 버리는 장치만 조용히 꺼진다 (#1570). 그래서 yml 을 직접 읽는다. */
class RedisTimeoutConfigTest {

    @ParameterizedTest(name = "application-{0}.yml")
    @ValueSource(strings = {"local", "dev", "prod"})
    @DisplayName("세 프로파일 모두 Redis 명령을 3초, 연결을 2초로 끊는다")
    void everyProfileSetsRedisTimeouts(String profile) throws IOException {
        PropertySource<?> yml = new YamlPropertySourceLoader()
            .load(profile, new ClassPathResource("application-" + profile + ".yml")).getFirst();

        assertThat(yml.getProperty("infra.redis.command-timeout")).hasToString("3s");
        assertThat(yml.getProperty("infra.redis.connect-timeout")).hasToString("2s");
    }
}
