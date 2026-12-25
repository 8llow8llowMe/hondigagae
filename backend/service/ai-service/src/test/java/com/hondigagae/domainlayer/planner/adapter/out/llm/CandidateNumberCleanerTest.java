package com.hondigagae.domainlayer.planner.adapter.out.llm;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** 문장에 새어 나온 후보 번호 정리 (#1564). 첫 두 사례는 dev(gpt-6-luna) 실제 응답의 꼴이다. */
class CandidateNumberCleanerTest {

    private static final List<String> TITLES = titles();

    private final CandidateNumberCleaner cleaner = new CandidateNumberCleaner(TITLES, Set.of(1, 2, 3, 11));

    /** 11번은 두 자리 번호, 12번은 일정에 없는 두 자리 번호다. */
    private static List<String> titles() {
        return List.of("퍼펫 애견카페", "테디베어뮤지엄 제주", "애월코스트34", "한림공원", "카페 7", "f", "g", "h", "i", "j", "바산올레펜션", "제주4·3평화공원");
    }

    @ParameterizedTest
    @DisplayName("일정에 넣은 번호는 장소 이름으로 바꾼다")
    @CsvSource(delimiter = '|', value = {
        "1은 실내 카페이며 전 견종 동반이 가능해요.|퍼펫 애견카페은 실내 카페이며 전 견종 동반이 가능해요.",
        "눈 예보가 있는 1일차에는 실내 카페 1을 넣었어요.|눈 예보가 있는 1일차에는 실내 카페 퍼펫 애견카페을 넣었어요.",
        "후보 2번은 실내 박물관이에요.|테디베어뮤지엄 제주은 실내 박물관이에요.",
        "2번 숙박 후보는 15kg 제한이에요.|테디베어뮤지엄 제주는 15kg 제한이에요.",
        "11번은 숙소예요.|바산올레펜션은 숙소예요.",
        "11번 숙소는 15kg 제한이에요.|바산올레펜션 숙소는 15kg 제한이에요.",
        "1과 2는 실내예요.|퍼펫 애견카페, 테디베어뮤지엄 제주는 실내예요.",
        "1, 2, 11은 전 견종이 들어갈 수 있어요.|퍼펫 애견카페, 테디베어뮤지엄 제주, 바산올레펜션은 전 견종이 들어갈 수 있어요.",
        "1, 2는 실내예요.|퍼펫 애견카페, 테디베어뮤지엄 제주는 실내예요.",
        "퍼펫 애견카페 1은 실내예요.|퍼펫 애견카페은 실내예요.",
        "퍼펫 애견카페(1)는 실내예요.|퍼펫 애견카페는 실내예요.",
    })
    void replacesPlacedNumbers(String text, String expected) {
        assertThat(cleaner.clean(text)).isEqualTo(expected);
    }

    @Test
    @DisplayName("일정에 없는 번호를 말하는 문장은 빼고, 남는 문장이 없으면 null 이다")
    void dropsSentencesAboutUnplacedNumbers() {
        assertThat(cleaner.clean("4는 실외 공원이에요. 비 오는 날은 실내에서 쉬어요.")).isEqualTo("비 오는 날은 실내에서 쉬어요.");
        assertThat(cleaner.clean("48은 실내 카페예요.")).isNull();
    }

    @ParameterizedTest
    @DisplayName("단위가 붙은 숫자와 장소 이름 속 숫자는 그대로 둔다")
    @ValueSource(strings = {
        "2일차는 비가 와요.", "1~3일차에는 실내를 넣었어요.", "1과 2일차에는 실내를 넣었어요.", "1, 2일차에는 쉬어요.",
        "강수확률이 60%라 실내를 골랐어요.", "체중 제한이 10kg이라 들어갈 수 있어요.", "최고기온이 31℃인 날이에요.",
        "애월코스트34는 소형견만 들어갈 수 있어요.", "카페 7은 실내예요.", "하루 2번은 쉬어 가요.", "1번 산책하고 쉬어요.", "후보 3곳을 비교했어요.", "카페 3곳을 넣었어요.",
        "10시에 출발해요.",
        // 횟수
        "하루에 2번은 쉬어 가요.", "산책을 2번으로 나눴어요.", "오후에 1번 카페에서 쉬어요.",
        // 역사 · 범위 · 일차 나열
        "제주 4·3의 역사를 돌아보는 공원이에요.", "제주 4·3을 기억하는 곳이에요.", "제주4·3평화공원은 실외예요.",
        "기온이 21에서 27℃라 걷기 좋아요.", "강수확률이 30에서 60%로 올라요.", "1에서 3일차까지 맑아요.", "2에서 3시간 걸어요.",
        "1, 2와 3일차에는 실내를 넣었어요.", "2, 3과 4일차는 맑아요.", "1박 2일 동안 천천히 걸어요.",
    })
    void keepsOrdinaryNumbers(String text) {
        assertThat(cleaner.clean(text)).isEqualTo(text);
    }

    @Test
    @DisplayName("없는 값은 그대로 돌려준다")
    void keepsNull() {
        assertThat(cleaner.clean(null)).isNull();
    }
}
