package com.hondigagae.global.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * LLM provider 접속/생성 설정.
 *
 * <p>on/off 스위치는 없다. BossPickSeoul 과 같게 LLM 어댑터가 항상 뜨고, Ollama 에 닿지 않으면
 * 기동은 되되 첫 생성 요청이 타임아웃으로 실패한다(Spring AI 는 첫 호출 때 연결한다).
 * 예전에 있던 {@code enabled=false} + 스텁 어댑터는 프론트 개발자가 백엔드를 로컬에 띄우지 않고
 * dev 서버에 직접 붙기로 하면서 제거했다 — 분기 하나가 사라진 만큼 dev 와 로컬이 같은 경로를 탄다.
 *
 * <p>{@code queueWaitMs} 만 provider 로 나가지 않는 값이다 — 앱 안 {@code LlmCallGate} 의 대기
 * 예산이다. {@code timeoutMs} 와 함께 읽어야 잡 1건의 최악 소요가 나오므로 여기 같이 둔다.
 *
 * <p>provider 는 Spring AI 모듈 스위치다({@link AiLlmProvider}). 기본은 공유 인프라의
 * Ollama(로컬 LLM)이고 {@code OPENAI} 로 바꾸면 OpenAI API 를 쓴다. 모델 교체는 {@code model} 값만 바꾸면 된다 — 어댑터는
 * {@code AiLlmPort} 뒤에 있어 application 계층에 provider 가 드러나지 않는다.
 */
@ConfigurationProperties(prefix = "ai-llm")
public record AiLlmProperties(
    AiLlmProvider provider,
    String baseUrl,
    // OPENAI 에서만 쓴다(없으면 기동 실패). Ollama 는 키가 없다.
    String apiKey,
    String model,
    // 모델 호출 read timeout(ms). 외부 호출은 타임아웃을 반드시 명시한다 (coding-conventions §10).
    // 이 시계는 LlmCallGate 에서 차례를 받은 뒤부터 돈다 — 남을 기다린 시간이 여기 섞이면
    // 동시 제출 2건이 서로의 예산을 깎아 둘 다 죽는다 (#508).
    Long timeoutMs,
    // 모델 호출 차례를 기다릴 수 있는 최대 시간(ms). 넘기면 AIPLAN_021(LLM_BUSY) 다.
    // 기본 90초는 "실측 한 턴(66초)보다 넉넉하되 최악 한 턴(timeoutMs 120초)보다는 짧게" 다.
    // timeoutMs 와 같게 두면 잡 1건의 최악값이 커져 대기열·PENDING 타임아웃 산술의 여유가 사라지고,
    // 동기 준비물 생성이 요청 스레드를 4분까지 붙잡는다 (#508).
    Long queueWaitMs,
    Integer maxTokens,
    // 컨텍스트 창(num_ctx). 프롬프트와 출력이 함께 들어가는 창이다.
    // 명시하지 않으면 Ollama 가 2,048 로 잡고 프롬프트를 조용히 자른다 (#232).
    Integer contextTokens,
    Double temperature,
    // gpt-oss 계열 추론 강도(low/medium/high). 기본 medium 은 추론에 생성 토큰 대부분을
    // 소모하므로 low 를 기본값으로 쓴다. 미지원 모델은 이 값을 무시한다.
    String reasoningEffort,
    // 후보 장소를 몇 개까지 프롬프트에 실을지. 토큰 비용과 선택지 다양성의 절충이다.
    // 프롬프트 크기를 좌우하는 값이라 contextTokens 와 함께 봐야 한다.
    Integer placeCandidateSize,
    // 호출 뒤 모델을 메모리에 붙들어 둘 시간(Ollama keep_alive, "30m" · "-1m" 형식, 기본 "-1m"). 요청마다 싣는다.
    // Ollama 기본 5분이면 뜸한 dev 에서 첫 요청마다 모델 로드가 붙는다(#1128) — 대신 그동안 main-server 와
    // 나눠 쓰는 메모리를 쥐고 있는다. "-1m" 은 상주다(단위 없는 문자열은 Ollama 가 400 으로 거부한다) — Ollama 전용 호스트라 기본으로 상주시킨다(#1321).
    String keepAlive
) {

    public AiLlmProperties {
        if (provider == null) {
            provider = AiLlmProvider.OLLAMA;
        }
        if (baseUrl == null || baseUrl.isBlank()) {
            baseUrl = provider == AiLlmProvider.OPENAI ? "https://api.openai.com" : "http://localhost:11434";
        }
        if (model == null || model.isBlank()) {
            // 8GB UMA 안에 들어가는 로컬 기본. 설정이 비었을 때 조용히 다른 모델로
            // 떨어지는 것보다 기본값이 코드에 보이는 편이 낫다.
            model = provider == AiLlmProvider.OPENAI ? "gpt-6-luna" : "qwen2.5:7b-instruct";
        }
        if (timeoutMs == null || timeoutMs <= 0) {
            // 일정 생성은 리포트보다 출력이 길다. 로컬 LLM 기준 여유를 둔다.
            timeoutMs = 120_000L;
        }
        if (queueWaitMs == null || queueWaitMs <= 0) {
            queueWaitMs = 90_000L;
        }
        if (maxTokens == null || maxTokens <= 0) {
            maxTokens = 4_000;
        }
        if (contextTokens == null || contextTokens <= 0) {
            // 실측(#232): 후보 50곳 기준 일정 프롬프트가 11,160자(시스템 478 + 사용자 7,800 +
            // 출력 스키마 2,882)다. 한글이 3,400자 넘게 섞여 있어 토큰으로는 6,000~8,000 이고,
            // 여기에 maxTokens(출력)까지 같은 창에 들어가므로 16,384 를 기본으로 둔다.
            // 줄이려면 placeCandidateSize 를 함께 줄여야 한다 - 프롬프트의 대부분이 후보 목록이다.
            contextTokens = 16_384;
        }
        if (temperature == null) {
            temperature = 0.2;
        }
        if (reasoningEffort == null || reasoningEffort.isBlank()) {
            reasoningEffort = "low";
        }
        if (placeCandidateSize == null || placeCandidateSize <= 0) {
            placeCandidateSize = 50;
        }
        // tour-service 후보 조회 계약의 상한(PlaceWebController size @Max(50)). 넘겨 설정하면
        // 후보 조회가 400 으로 거절돼 모든 일정 생성 잡이 실패하므로 여기서 접는다.
        if (placeCandidateSize > 50) {
            placeCandidateSize = 50;
        }
        if (keepAlive == null || keepAlive.isBlank()) {
            keepAlive = "-1m";
        }
    }
}
