package com.hondigagae.domainlayer.planner.adapter.out.llm;

import com.hondigagae.global.properties.AiLlmProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.openai.api.ResponseFormat;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * OpenAI 요청 옵션.
 *
 * <p><b>{@code temperature} 와 {@code max_tokens} 를 보내지 않는다.</b> GPT-5 이후 추론 모델은 둘 다 HTTP 400 으로
 * 거부한다(2026-12-25 gpt-6-luna · gpt-6.1-terra · gpt-5.4-mini 실측). 출력 상한은 {@code max_completion_tokens} 로
 * 보내고, 이 값에는 추론 토큰도 포함된다.
 */
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "ai-llm", name = "provider", havingValue = "OPENAI")
public class OpenAiRequestOptions implements LlmRequestOptions {

    private static final ResponseFormat JSON_OBJECT =
        ResponseFormat.builder().type(ResponseFormat.Type.JSON_OBJECT).build();

    private final AiLlmProperties aiLlmProperties;

    @Override
    public ChatOptions create() {
        return OpenAiChatOptions.builder()
            .model(aiLlmProperties.model())
            .maxCompletionTokens(aiLlmProperties.maxTokens())
            .reasoningEffort(aiLlmProperties.reasoningEffort())
            .responseFormat(JSON_OBJECT)
            .build();
    }
}
