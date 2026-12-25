package com.hondigagae.redis.config;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.locks.LockSupport;
import java.util.function.Function;

/**
 * 명령 이름으로 답을 정하는 가짜 Redis(마스터 · Sentinel 겸용). {@link #hang()} 뒤로는 연결을 닫지 않은 채 답하지 않아, 호스트가
 * 신호 없이 사라진 상황을 앱 쪽에서 본 모습과 같다.
 */
final class FakeRedisNode implements AutoCloseable {

    private final ServerSocket serverSocket = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
    private final List<Socket> sockets = new CopyOnWriteArrayList<>();
    private final Function<String, String> replies;
    private volatile boolean hanging;
    private volatile boolean closed;

    /** @param replies 대문자 명령 이름 → RESP 답. null 이면 모르는 명령으로 답한다 */
    FakeRedisNode(Function<String, String> replies) throws IOException {
        this.replies = replies;
        Thread.ofVirtual().start(this::acceptAll);
    }

    static FakeRedisNode master(String name) throws IOException {
        return new FakeRedisNode(command -> switch (command) {
            case "GET" -> bulk(name);
            case "PING" -> "+PONG\r\n";
            default -> null;
        });
    }

    static String bulk(String value) {
        return "$" + value.length() + "\r\n" + value + "\r\n";
    }

    int port() {
        return serverSocket.getLocalPort();
    }

    void hang() {
        hanging = true;
    }

    /** 멈춘 동안 소켓에 쌓인 명령부터 이어서 처리한다. 잠깐 멈췄다 살아난 Redis 와 같다. */
    void resume() {
        hanging = false;
    }

    private void acceptAll() {
        while (!serverSocket.isClosed()) {
            try {
                Socket socket = serverSocket.accept();
                sockets.add(socket);
                Thread.ofVirtual().start(() -> serve(socket));
            } catch (IOException exception) {
                return;
            }
        }
    }

    private void serve(Socket socket) {
        try {
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            OutputStream out = socket.getOutputStream();
            String header;
            // 요청은 "*인자수, ($길이, 값)..." 꼴이다. 값에 줄바꿈이 없는 명령만 받는다.
            while ((header = reader.readLine()) != null) {
                String command = null;
                for (int index = 0, arguments = Integer.parseInt(header.substring(1)); index < arguments; index++) {
                    reader.readLine();
                    String value = reader.readLine();
                    command = index == 0 ? value : command;
                }
                while (hanging && !closed) {
                    LockSupport.parkNanos(20_000_000L);
                }
                String reply = replies.apply(command.toUpperCase());
                out.write((reply == null ? "-ERR unknown command\r\n" : reply).getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
        } catch (IOException exception) {
            // 상대가 연결을 닫았다.
        }
    }

    @Override
    public void close() throws IOException {
        closed = true;
        serverSocket.close();
        for (Socket socket : sockets) {
            socket.close();
        }
    }
}
