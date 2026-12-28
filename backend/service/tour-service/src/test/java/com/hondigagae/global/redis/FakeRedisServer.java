package com.hondigagae.global.redis;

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

/**
 * 연결은 받는 가짜 Redis. {@link #hang()} 뒤로는 {@link #resume()} 까지 답하지 않는다. 그 전에는 읽기에 "없음" 을, 쓰기에 읽기 전용
 * 복제본의 거부를 돌려준다.
 */
final class FakeRedisServer implements AutoCloseable {

    private final ServerSocket serverSocket = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
    private final List<Socket> sockets = new CopyOnWriteArrayList<>();
    private boolean hanging;
    private volatile long delayMillis;

    FakeRedisServer() throws IOException {
        Thread.ofVirtual().start(this::acceptAll);
    }

    int port() {
        return serverSocket.getLocalPort();
    }

    synchronized void hang() {
        hanging = true;
    }

    /** 멈춘 동안 받은 명령에 순서대로 답하고 정상으로 돌아온다. */
    synchronized void resume() {
        hanging = false;
        notifyAll();
    }

    void delay(long millis) {
        delayMillis = millis;
    }

    private synchronized void awaitResumed() throws InterruptedException {
        while (hanging) {
            wait();
        }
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
                int arguments = Integer.parseInt(header.substring(1));
                String command = null;
                for (int index = 0; index < arguments; index++) {
                    reader.readLine();
                    String value = reader.readLine();
                    command = index == 0 ? value : command;
                }
                Thread.sleep(delayMillis);
                awaitResumed();
                out.write(replyTo(command).getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
        } catch (IOException exception) {
            // 테스트가 연결을 닫았다.
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }

    private static String replyTo(String command) {
        return switch (command.toUpperCase()) {
            case "GET" -> "$-1\r\n";
            case "SET" -> "-READONLY You can't write against a read only replica.\r\n";
            case "PING" -> "+PONG\r\n";
            // HELLO 를 모르는 서버로 답하면 Lettuce 가 RESP2 로 내려온다.
            default -> "-ERR unknown command\r\n";
        };
    }

    @Override
    public void close() throws IOException {
        serverSocket.close();
        for (Socket socket : sockets) {
            socket.close();
        }
        resume();
    }
}
