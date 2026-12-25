package com.hondigagae.domainlayer.planner.adapter.out.llm;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import lombok.extern.slf4j.Slf4j;

/**
 * 사용자에게 보이는 문장(근거 · 메모)에 새어 나온 <b>후보 번호</b>를 걷어낸다 (#1564).
 *
 * <p>후보는 프롬프트에 번호로 싣고 모델은 그 번호로 장소를 고른다(#1128). 번호는 그 안에서만 뜻이 있는데,
 * dev(gpt-6-luna)에서 {@code "41은 실내 카페이며 전 견종 동반이 가능해요."} 가 화면에 그대로 나왔다.
 * 프롬프트 규칙 6번이 1차 방어, 여기가 마지막 방어다({@link LlmTextCleaner} 와 같은 결이다).
 *
 * <ul>
 *   <li>일정에 넣은 번호면 장소 이름으로 바꾼다. 이름 뒤 조사는 {@link KoreanParticleFixer} 가 이어서 맞춘다</li>
 *   <li>일정에 없는 번호면 그 문장을 뺀다. 화면에 없는 장소를 설명하는 문장이다</li>
 *   <li>{@code "카페(41)"} 처럼 괄호로 덧붙인 번호는 괄호째 지운다</li>
 * </ul>
 *
 * <p><b>번호로 보는 조건을 일부러 좁게 둔다.</b> 놓치면 어색한 문장이 남지만, 잘못 잡으면 맞던 문장이 거짓이 된다.
 * <ul>
 *   <li>숫자 바로 뒤에 {@code 은/는 · 이/가 · 을/를 · 과/와} 가 올 때. 뒤에 숫자가 더 오면({@code 1과 2일차}) 아니다</li>
 *   <li>{@code 후보 41 · 18번 숙박 후보} 처럼 후보라고 적었을 때</li>
 *   <li>{@code 41번은 · 18번 숙소} 는 두 자리일 때만. 한 자리는 횟수({@code 하루에 2번은})와 가를 수 없다</li>
 * </ul>
 * 가운뎃점은 나열로 보지 않는다 — {@code 제주 4·3} 이 있다. {@code 에서 · 의 · 로} 는 범위와 수치에 흔해 넣지 않는다.
 */
@Slf4j
final class CandidateNumberCleaner {

    private static final String NUMBER = "\\d{1,2}";
    private static final String LIST = NUMBER + "(?:\\s*(?:,|과|와)\\s*" + NUMBER + ")*";
    private static final String PARTICLE = "(?=(?:은|는|이|가|을|를|과|와)(?![가-힣])(?!\\s*\\d))";
    private static final String PLACE_NOUN = "(?:숙박|숙소|펜션|호텔|음식점|식당|카페|관광지|여행지|장소|박물관|공원)";
    /** 앞이 글자 · 숫자 · 기호면 이름이나 수치의 일부다. */
    private static final Pattern REFERENCE = Pattern.compile("(?<![가-힣A-Za-z0-9.~·:/-])(?:"
        + "(?<labeled>" + NUMBER + ")번\\s*(?:[가-힣]+\\s*)?후보"
        + "|후보\\s*(?<prefixed>" + NUMBER + ")(?:번|(?![0-9가-힣%℃])|" + PARTICLE + ")"
        + "|(?<ordinal>\\d{2})번(?:" + PARTICLE + "|(?=\\s*" + PLACE_NOUN + "))"
        + "|(?<list>" + LIST + ")" + PARTICLE + ")");
    private static final Pattern PARENTHESIZED = Pattern.compile("\\s*\\((?:후보\\s*)?" + NUMBER + "번?(?:\\s*,\\s*" + NUMBER + "번?)*\\)");
    private static final Pattern NUMBER_PATTERN = Pattern.compile(NUMBER);

    private final List<String> titles;
    private final Set<Integer> placedNumbers;

    /**
     * @param titles 프롬프트 후보 순서의 장소 이름. 번호 n 은 {@code titles.get(n - 1)} 이다
     * @param placedNumbers 모델이 일정에 넣은 번호
     */
    CandidateNumberCleaner(List<String> titles, Set<Integer> placedNumbers) {
        this.titles = titles;
        this.placedNumbers = placedNumbers;
    }

    /** @return 정리한 문장. 남는 문장이 없으면 null. 바꿀 것이 없으면 원문 그대로 */
    String clean(String text) {
        if (text == null || text.isBlank()) {
            return text;
        }
        List<String> kept = new ArrayList<>();
        boolean changed = false;
        for (String sentence : AiPlanDraftFactGuard.SENTENCE_BOUNDARY.split(text.strip())) {
            String cleaned = cleanSentence(sentence);
            changed |= !sentence.equals(cleaned);
            if (cleaned != null) {
                kept.add(cleaned);
            }
        }
        if (!changed) {
            return text;
        }
        String result = kept.isEmpty() ? null : String.join(" ", kept);
        log.info("LLM sentence carried a candidate number before={} after={}", text, result);
        return result;
    }

    private String cleanSentence(String sentence) {
        String text = removeParenthesized(sentence);
        Matcher matcher = REFERENCE.matcher(text);
        StringBuilder out = new StringBuilder();
        int cursor = 0;
        while (matcher.find()) {
            String numbers = Stream.of("labeled", "prefixed", "ordinal", "list")
                .map(matcher::group).filter(Objects::nonNull).findFirst().orElseThrow();
            if (insideTitle(text, matcher.start(), matcher.end())) {
                continue;
            }
            String names = namesOf(numbers);
            if (names == null) {
                return null;
            }
            out.append(text, cursor, matcher.start());
            // "퍼펫 애견카페 41은" 처럼 이름을 이미 적었으면 번호만 지운다.
            String before = out.toString().stripTrailing();
            if (before.endsWith(names)) {
                out.setLength(before.length());
            } else {
                out.append(names);
            }
            cursor = matcher.end();
        }
        return out.append(text.substring(cursor)).toString();
    }

    /** 번호(나열이면 여럿)를 이름으로. 하나라도 일정에 없으면 null 이다. */
    private String namesOf(String numbers) {
        List<String> names = new ArrayList<>();
        Matcher matcher = NUMBER_PATTERN.matcher(numbers);
        while (matcher.find()) {
            int number = Integer.parseInt(matcher.group());
            if (number < 1 || number > titles.size() || !placedNumbers.contains(number)) {
                return null;
            }
            names.add(titles.get(number - 1));
        }
        return String.join(", ", names);
    }

    private String removeParenthesized(String sentence) {
        Matcher matcher = PARENTHESIZED.matcher(sentence);
        StringBuilder out = new StringBuilder();
        int cursor = 0;
        while (matcher.find()) {
            if (insideTitle(sentence, matcher.start(), matcher.end())) {
                continue;
            }
            out.append(sentence, cursor, matcher.start());
            cursor = matcher.end();
        }
        return out.append(sentence.substring(cursor)).toString();
    }

    /** 이 구간이 후보 장소 이름의 일부인가. 이름에 든 숫자는 번호가 아니다. */
    private boolean insideTitle(String text, int start, int end) {
        for (String title : titles) {
            if (title == null || title.isBlank()) {
                continue;
            }
            for (int at = text.indexOf(title); at >= 0 && at < end; at = text.indexOf(title, at + 1)) {
                if (at <= start && end <= at + title.length()) {
                    return true;
                }
            }
        }
        return false;
    }
}
