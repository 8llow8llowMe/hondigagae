package com.hondigagae.redis.config;

import io.netty.channel.ChannelDuplexHandler;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.ChannelPromise;
import io.netty.util.concurrent.ScheduledFuture;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;

/**
 * 명령을 보냈는데 아무 답도 오지 않는 연결을 닫는다. 닫으면 Lettuce 가 다시 맺으면서 Sentinel 에 마스터를 새로 묻는다 (#1570).
 *
 * <p>마스터 호스트가 신호 없이 사라지면(VM 정지 · 네트워크 단절) 소켓은 끊긴 줄 모른다. Spring 은 공유 연결을 검증 없이
 * 재사용하고 Lettuce 는 <b>연결이 닫혀야</b> 다시 맺으므로, 새 마스터가 떠도 OS 가 재전송을 포기할 때까지(리눅스 기본 약
 * 15분) 옛 소켓에 명령을 보낸다. {@code tcpUserTimeout} 은 리눅스 네이티브 epoll 이 있어야만 걸려 쓰지 않는다.
 *
 * <p>답이 하나라도 오면 살아 있는 연결로 본다. 그래서 <b>이 시간보다 오래 걸리는 블로킹 명령({@code BLPOP} 등)은 이 연결로
 * 쓸 수 없다</b> — 지금은 쓰는 곳이 없다. 구독 연결은 보낸 것이 없으면 재지 않으므로 조용해도 닫지 않는다.
 *
 * <p>한 채널에 하나씩 만든다. 채널의 이벤트 루프에서만 불리므로 동기화하지 않는다.
 */
@Slf4j
final class SilentConnectionCloser extends ChannelDuplexHandler {

    private final Duration limit;
    /** 답을 기다리는 중이면 있다. */
    private ScheduledFuture<?> closing;

    SilentConnectionCloser(Duration limit) {
        this.limit = limit;
    }

    @Override
    public void write(ChannelHandlerContext context, Object message, ChannelPromise promise) throws Exception {
        if (closing == null) {
            closing = context.executor().schedule(() -> close(context), limit.toMillis(), TimeUnit.MILLISECONDS);
        }
        super.write(context, message, promise);
    }

    @Override
    public void channelRead(ChannelHandlerContext context, Object message) throws Exception {
        cancel();
        super.channelRead(context, message);
    }

    @Override
    public void channelInactive(ChannelHandlerContext context) throws Exception {
        cancel();
        super.channelInactive(context);
    }

    private void close(ChannelHandlerContext context) {
        log.warn("Redis connection silent for {}ms, closing to reconnect remote={}", limit.toMillis(), context.channel().remoteAddress());
        context.close();
    }

    private void cancel() {
        if (closing != null) {
            closing.cancel(false);
            closing = null;
        }
    }
}
