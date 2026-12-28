package com.hondigagae.redis.config;

import static org.assertj.core.api.Assertions.assertThat;

import io.netty.channel.embedded.EmbeddedChannel;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 답 없는 연결만 닫고 살아 있는 연결은 건드리지 않는지 고정한다 (#1570). */
class SilentConnectionCloserTest {

    private final EmbeddedChannel channel = new EmbeddedChannel(new SilentConnectionCloser(Duration.ofSeconds(5)));

    SilentConnectionCloserTest() {
        channel.freezeTime();
    }

    @Test
    @DisplayName("보낸 뒤 시간 안에 답이 없으면 닫는다")
    void closesWhenNothingComesBack() {
        channel.writeOutbound("GET");
        advance(4);
        channel.writeOutbound("GET");
        assertThat(channel.isOpen()).isTrue();

        advance(1);

        assertThat(channel.isOpen()).as("뒤이은 명령이 시간을 되돌리지 않는다").isFalse();
    }

    @Test
    @DisplayName("답이 오면 닫지 않고, 다음 명령부터 새로 잰다")
    void keepsAnsweringConnection() {
        channel.writeOutbound("GET");
        advance(4);
        channel.writeInbound("reply");
        advance(60);
        assertThat(channel.isOpen()).isTrue();

        channel.writeOutbound("GET");
        advance(5);
        assertThat(channel.isOpen()).isFalse();
    }

    @Test
    @DisplayName("보낸 것이 없으면 조용해도 닫지 않는다 — 구독 연결이 그렇다")
    void keepsIdleConnection() {
        channel.writeOutbound("SUBSCRIBE");
        channel.writeInbound("subscribed");

        advance(3_600);

        assertThat(channel.isOpen()).isTrue();
    }

    private void advance(long seconds) {
        channel.advanceTimeBy(seconds, TimeUnit.SECONDS);
        channel.runPendingTasks();
    }
}
