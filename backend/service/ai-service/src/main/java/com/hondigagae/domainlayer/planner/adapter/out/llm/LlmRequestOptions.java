package com.hondigagae.domainlayer.planner.adapter.out.llm;

import org.springframework.ai.chat.prompt.ChatOptions;

/**
 * 요청마다 싣는 provider 별 옵션. provider 마다 갈리는 것은 이 옵션과 모델 빈({@code AiLlmModelConfig})뿐이고,
 * 프롬프트 · 파싱 · 가드 · 서킷은 {@link SpringAiLlmAdapter} 하나를 함께 쓴다.
 */
public interface LlmRequestOptions {

    ChatOptions create();
}
