package com.hondigagae.global.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.hondigagae.domainlayer.planner.adapter.out.llm.LlmRequestOptions;
import com.hondigagae.domainlayer.planner.adapter.out.llm.OllamaRequestOptions;
import com.hondigagae.domainlayer.planner.adapter.out.llm.OpenAiRequestOptions;
import com.hondigagae.global.properties.AiLlmProperties;
import com.hondigagae.global.properties.AiLlmProvider;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.web.client.RestClient;
import org.springframework.web.reactive.function.client.WebClient;

/** {@code ai-llm.provider} 하나로 모델 빈과 요청 옵션이 짝을 맞춰 바뀌는지 고정한다 (#1560). */
class AiLlmProviderSelectionTest {

    // Jenkins 는 Vault 값(AI_LLM_*)을 환경 변수로 넣고 테스트한다. 그대로 두면 기본값 검증이 배포 설정에 따라 깨지므로 뺀다.
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
        .withInitializer(context -> context.getEnvironment().getPropertySources()
            .remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME))
        .withUserConfiguration(TestConfig.class);

    @Test
    @DisplayName("provider 를 비우면 Ollama 다 — 기존 배포가 그대로 뜬다")
    void defaultsToOllama() {
        runner.run(context -> {
            assertThat(context.getBean(ChatModel.class)).isInstanceOf(OllamaChatModel.class);
            assertThat(context.getBean(LlmRequestOptions.class)).isInstanceOf(OllamaRequestOptions.class);
            assertThat(context.getBean(AiLlmProperties.class).baseUrl()).isEqualTo("http://localhost:11434");
        });
    }

    @Test
    @DisplayName("OPENAI 면 모델 빈 · 옵션이 함께 바뀌고 주소는 OpenAI 기본값이다")
    void selectsOpenAi() {
        runner.withPropertyValues("ai-llm.provider=OPENAI", "ai-llm.api-key=test-key", "ai-llm.base-url=").run(context -> {
            assertThat(context.getBean(ChatModel.class)).isInstanceOf(OpenAiChatModel.class);
            assertThat(context.getBean(LlmRequestOptions.class)).isInstanceOf(OpenAiRequestOptions.class);
            AiLlmProperties properties = context.getBean(AiLlmProperties.class);
            assertThat(properties.provider()).isEqualTo(AiLlmProvider.OPENAI);
            assertThat(properties.baseUrl()).isEqualTo("https://api.openai.com");
        });
    }

    @Test
    @DisplayName("OPENAI 인데 키가 비면 기동에서 멈춘다 — 첫 생성의 401 로 미루지 않는다")
    void failsFastWithoutApiKey() {
        runner.withPropertyValues("ai-llm.provider=OPENAI", "ai-llm.api-key=").run(context ->
            assertThat(context).getFailure().rootCause().hasMessageContaining("AI_LLM_API_KEY"));
    }

    @Test
    @DisplayName("OpenAI 요청 본문은 max_completion_tokens · 추론 강도 · JSON 모드를 싣고, 거부되는 temperature · max_tokens 는 싣지 않는다")
    void sendsOnlyParametersReasoningModelsAccept() throws Exception {
        AtomicReference<String> body = new AtomicReference<>();
        AtomicReference<String> authorization = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] response = """
                {"id":"1","object":"chat.completion","created":1,"model":"gpt-6-luna",
                 "choices":[{"index":0,"message":{"role":"assistant","content":"{}"},"finish_reason":"stop"}],
                 "usage":{"prompt_tokens":3,"completion_tokens":5,"total_tokens":8}}
                """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
        try {
            runner.withPropertyValues("ai-llm.provider=OPENAI", "ai-llm.api-key=test-key", "ai-llm.temperature=0.2",
                "ai-llm.base-url=http://127.0.0.1:" + server.getAddress().getPort()).run(context ->
                assertThat(context.getBean(ChatModel.class)
                    .call(new Prompt("hi", context.getBean(LlmRequestOptions.class).create()))
                    .getMetadata().getUsage().getCompletionTokens()).isEqualTo(5));
        } finally {
            server.stop(0);
        }
        assertThat(authorization.get()).isEqualTo("Bearer test-key");
        assertThat(body.get()).contains("\"model\":\"gpt-6-luna\"", "\"max_completion_tokens\":4000",
            "\"reasoning_effort\":\"low\"", "\"json_object\"");
        assertThat(body.get()).doesNotContain("\"temperature\"", "\"max_tokens\"");
    }

    @Configuration
    @EnableConfigurationProperties(AiLlmProperties.class)
    @Import({AiLlmModelConfig.class, OllamaRequestOptions.class, OpenAiRequestOptions.class})
    static class TestConfig {

        @Bean
        RestClient.Builder restClientBuilder() {
            return RestClient.builder();
        }

        @Bean
        WebClient.Builder webClientBuilder() {
            return WebClient.builder();
        }
    }
}
