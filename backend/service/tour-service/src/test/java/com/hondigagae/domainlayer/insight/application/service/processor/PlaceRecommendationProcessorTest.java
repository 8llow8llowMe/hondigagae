package com.hondigagae.domainlayer.insight.application.service.processor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.hondigagae.domainlayer.insight.application.exception.InsightErrorCode;
import com.hondigagae.domainlayer.insight.application.exception.InsightException;
import com.hondigagae.domainlayer.insight.application.info.PlaceRecommendationInfo;
import com.hondigagae.domainlayer.insight.application.info.RecommendedPlaceInfo;
import com.hondigagae.domainlayer.insight.application.mapper.InsightMapper;
import com.hondigagae.domainlayer.insight.application.mapper.InsightMapperImpl;
import com.hondigagae.domainlayer.insight.application.model.PlaceRecommendationQuery;
import com.hondigagae.domainlayer.insight.application.port.out.CongestionForecastPort;
import com.hondigagae.domainlayer.insight.application.port.out.PlaceProfileQueryPort;
import com.hondigagae.domainlayer.insight.application.port.out.PlaceRecommendationCachePort;
import com.hondigagae.domainlayer.insight.application.port.out.query.CachedPlaceRecommendationQueryResult;
import com.hondigagae.domainlayer.insight.application.service.processor.PlaceRecommendationProcessor.ScoredCandidate;
import com.hondigagae.domainlayer.insight.domain.enums.ForecastCoverage;
import com.hondigagae.domainlayer.insight.domain.enums.PrecipitationType;
import com.hondigagae.domainlayer.insight.domain.enums.WeatherWarningLevel;
import com.hondigagae.domainlayer.insight.domain.enums.WeatherWarningType;
import com.hondigagae.domainlayer.insight.domain.model.CongestionSnapshot;
import com.hondigagae.domainlayer.insight.domain.model.DailyWeather;
import com.hondigagae.domainlayer.insight.domain.model.PetCondition;
import com.hondigagae.domainlayer.insight.domain.model.PlaceCondition;
import com.hondigagae.domainlayer.insight.domain.model.RecommendationCandidate;
import com.hondigagae.domainlayer.insight.domain.model.SuitabilityScore;
import com.hondigagae.domainlayer.insight.domain.model.WeatherWarning;
import com.hondigagae.global.properties.InsightProperties;
import com.hondigagae.shared.travel.insight.ForecastSource;
import com.hondigagae.shared.travel.insight.SuitabilityLevel;
import com.hondigagae.shared.travel.place.PetAllowanceType;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/**
 * 장소 추천 (#1368).
 *
 * <p>점수 계산은 실제 {@link PlaceSuitabilityProcessor#score} 를 탄다 — 추천 점수와 적합도 한 곳 판정이 같은 규칙을 쓰는지가
 * 이 기능의 전제라, 그 경로를 목으로 바꾸면 전제를 시험하지 못한다. 포트(DB · 캐시 · 기상청)만 목이다.
 */
class PlaceRecommendationProcessorTest {

    private static final String TOURIST_SPOT = "12";
    private static final String CULTURE = "14";
    private static final String LEPORTS = "28";

    private final PlaceProfileQueryPort placeProfileQueryPort = mock(PlaceProfileQueryPort.class);
    private final CongestionForecastPort congestionForecastPort = mock(CongestionForecastPort.class);
    private final PlaceRecommendationCachePort cachePort = mock(PlaceRecommendationCachePort.class);
    private final WeatherForecastProcessor weatherForecastProcessor = mock(WeatherForecastProcessor.class);
    private final WeatherWarningProcessor weatherWarningProcessor = mock(WeatherWarningProcessor.class);
    private final InsightMapper insightMapper = new InsightMapperImpl();
    private final InsightProperties insightProperties =
        new InsightProperties(null, null, null, null, null, null, null, null, null, null, null, null, null);
    private final PlaceSuitabilityProcessor placeSuitabilityProcessor = new PlaceSuitabilityProcessor(
        placeProfileQueryPort, congestionForecastPort, weatherForecastProcessor, insightMapper, insightProperties, weatherWarningProcessor);
    private final PlaceRecommendationProcessor processor = new PlaceRecommendationProcessor(
        placeProfileQueryPort, congestionForecastPort, cachePort, weatherForecastProcessor, weatherWarningProcessor,
        placeSuitabilityProcessor, insightMapper, insightProperties,
        Executors.newFixedThreadPool(4, Thread.ofPlatform().daemon().factory()));

    private final LocalDate today = LocalDate.now();

    @BeforeEach
    void setUp() {
        when(cachePort.find(any())).thenReturn(Optional.empty());
        when(weatherWarningProcessor.heaviestWarning()).thenReturn(Optional.empty());
        // 격자 키는 위도로 가른다 — 같은 위도의 후보는 같은 격자다.
        when(weatherForecastProcessor.dailyForecastKey(anyDouble(), anyDouble(), any()))
            .thenAnswer(invocation -> "grid-" + invocation.getArgument(0));
        // 연결된 혼잡도 예측은 없다(UNKNOWN). 요청한 아이디 전부가 키로 온다는 포트 계약을 흉내 낸다.
        when(congestionForecastPort.findByPlacesAndDate(anyCollection(), any())).thenAnswer(invocation -> {
            Collection<Long> ids = invocation.getArgument(0);
            Map<Long, CongestionSnapshot> snapshots = new HashMap<>();
            ids.forEach(id -> snapshots.put(id, CongestionSnapshot.unknown(invocation.getArgument(1))));
            return snapshots;
        });
    }

    @Test
    @DisplayName("후보 조회는 설정의 지역 · 유형으로 한 번, 혼잡도는 후보 전부를 한 번에 묻는다")
    void queriesCandidatesAndCongestionOnce() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.40d), candidate(3L, LEPORTS, 33.50d));
        givenWeather(33.40d, mild(today));
        givenWeather(33.50d, mild(today));

        processor.recommend(query(today, 3));

        verify(placeProfileQueryPort).findRecommendationCandidates("39", List.of("12", "14", "28"));
        verify(congestionForecastPort).findByPlacesAndDate(List.of(1L, 2L, 3L), today);
    }

    @Test
    @DisplayName("같은 격자의 후보가 여럿이어도 날씨는 격자마다 한 번만 부른다")
    void memoizesWeatherPerGrid() {
        givenCandidates(
            candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.40d),
            candidate(3L, LEPORTS, 33.40d), candidate(4L, TOURIST_SPOT, 33.50d));
        givenWeather(33.40d, mild(today));
        givenWeather(33.50d, mild(today));

        processor.recommend(query(today, 3));

        verify(weatherForecastProcessor, times(1)).dailyForecastsAt(eq(33.40d), anyDouble(), any());
        verify(weatherForecastProcessor, times(1)).dailyForecastsAt(eq(33.50d), anyDouble(), any());
    }

    @Test
    @DisplayName("구역의 첫 격자를 받은 뒤 나머지 격자는 함께 받는다 (#1575)")
    void fetchesGridsTogether() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.41d), candidate(3L, LEPORTS, 33.42d),
            candidate(4L, TOURIST_SPOT, 33.43d));
        givenWeather(33.40d, mild(today));
        // 셋이 동시에 들어와야 풀린다. 차례로 부르면 첫 호출이 시간 초과로 실패한다.
        CyclicBarrier together = new CyclicBarrier(3);
        for (double lat : new double[] {33.41d, 33.42d, 33.43d}) {
            when(weatherForecastProcessor.dailyForecastsAt(eq(lat), anyDouble(), any())).thenAnswer(invocation -> {
                together.await(3, TimeUnit.SECONDS);
                return List.of(mild(today));
            });
        }

        assertThat(processor.recommend(query(today, 4)).places()).hasSize(4);
    }

    @Test
    @DisplayName("함께 받는 격자의 설정 오류도 그대로 올린다 (#1575)")
    void configurationFaultInParallelFetchPropagates() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.41d));
        givenWeather(33.40d, mild(today));
        when(weatherForecastProcessor.dailyForecastsAt(eq(33.41d), anyDouble(), any()))
            .thenThrow(new InsightException(InsightErrorCode.WEATHER_SERVICE_KEY_MISSING));

        assertThatThrownBy(() -> processor.recommend(query(today, 3))).isInstanceOf(InsightException.class);
    }

    @Test
    @DisplayName("한 격자의 날씨가 실패하면 그 격자의 장소만 빠지고 나머지는 추천된다 — 실패한 격자도 다시 부르지 않는다")
    void oneGridFailureDropsOnlyItsPlaces() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.40d), candidate(3L, LEPORTS, 33.50d));
        when(weatherForecastProcessor.dailyForecastsAt(eq(33.40d), anyDouble(), any()))
            .thenThrow(new InsightException(InsightErrorCode.WEATHER_UNAVAILABLE));
        givenWeather(33.50d, mild(today));

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        assertThat(info.places()).extracting(RecommendedPlaceInfo::placeId).containsExactly(3L);
        verify(weatherForecastProcessor, times(1)).dailyForecastsAt(eq(33.40d), anyDouble(), any());
    }

    @Test
    @DisplayName("날씨 설정 오류(서비스 키 없음)는 삼키지 않는다 — 적합도 한 곳 판정과 같다")
    void configurationFaultPropagates() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d));
        when(weatherForecastProcessor.dailyForecastsAt(anyDouble(), anyDouble(), any()))
            .thenThrow(new InsightException(InsightErrorCode.WEATHER_SERVICE_KEY_MISSING));

        assertThatThrownBy(() -> processor.recommend(query(today, 3)))
            .isInstanceOf(InsightException.class);
    }

    @Test
    @DisplayName("예보가 닿지 않는 날짜면 점수를 낸 곳이 없어 빈 목록이다")
    void outOfRangeDateYieldsEmpty() {
        LocalDate farFuture = today.plusDays(30);
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d));
        givenWeather(33.40d, mild(today));

        PlaceRecommendationInfo info = processor.recommend(query(farFuture, 3));

        assertThat(info.places()).isEmpty();
        assertThat(info.targetDate()).isEqualTo(farFuture);
    }

    @Test
    @DisplayName("후보가 없으면 혼잡도 · 날씨를 부르지 않고 빈 목록을 준다")
    void noCandidatesYieldsEmpty() {
        givenCandidates();

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        assertThat(info.places()).isEmpty();
        verifyNoInteractions(congestionForecastPort);
        verify(weatherForecastProcessor, never()).dailyForecastsAt(anyDouble(), anyDouble(), any());
    }

    @Test
    @DisplayName("점수 높은 순으로 고르고, 판정 결과는 적합도와 같은 headline 규칙을 쓴다")
    void ranksByScore() {
        givenCandidates(
            candidate(1L, TOURIST_SPOT, 33.40d),
            candidate(2L, CULTURE, 33.50d),
            candidate(3L, LEPORTS, 33.60d));
        givenWeather(33.40d, hot(today));
        givenWeather(33.50d, mild(today));
        givenWeather(33.60d, mild(today));

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        assertThat(info.places()).extracting(RecommendedPlaceInfo::placeId).containsExactly(2L, 3L, 1L);
        RecommendedPlaceInfo first = info.places().get(0);
        assertThat(first.score().score()).isGreaterThan(info.places().get(2).score().score());
        assertThat(first.headline()).isEqualTo("오늘 가기 좋아요");
        assertThat(first.contentTypeId()).isEqualTo(CULTURE);
        assertThat(first.firstImage()).isEqualTo("https://img/2.jpg");
        assertThat(first.cpyrhtDivCd()).isEqualTo("Type3");
        assertThat(first.weather()).isNotNull();
    }

    @Test
    @DisplayName("실내 대체지는 최종 선정된 곳에만 조회한다 — 전 후보에 돌리지 않는다")
    void looksUpIndoorAlternativesOnlyForSelected() {
        givenCandidates(
            candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.40d),
            candidate(3L, LEPORTS, 33.40d), candidate(4L, TOURIST_SPOT, 33.40d));
        givenWeather(33.40d, rainy(today));
        when(placeProfileQueryPort.findIndoorAlternatives(any())).thenReturn(List.of());

        PlaceRecommendationInfo info = processor.recommend(query(today, 2));

        assertThat(info.places()).hasSize(2);
        verify(placeProfileQueryPort, times(2)).findIndoorAlternatives(any());
    }

    /**
     * 대안 변환은 적합도 한 곳 판정과 같은 {@code PlaceSuitabilityProcessor.findIndoorAlternativesIfRainy} 다 — 여기서 찍으면
     * 두 응답(적합도 · 추천)이 같이 고정된다. 프론트는 이 값으로 음식점 대안을 식사로 담는다 (#1447, #1461).
     */
    @Test
    @DisplayName("실내 대안이 장소 유형 코드와 원본 분류를 싣는다 (#1461)")
    void indoorAlternativeCarriesContentTypeAndSourceCategory() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d));
        givenWeather(33.40d, rainy(today));
        when(placeProfileQueryPort.findIndoorAlternatives(any())).thenReturn(List.of(PlaceCondition.builder()
            .placeId(9L).title("오설록 티뮤지엄").lat(33.41d).lng(126.53d)
            .petAllowanceType(PetAllowanceType.ALLOWED).indoor(true)
            .contentTypeId("39").sourceCategory("카페")
            .build()));

        PlaceRecommendationInfo info = processor.recommend(query(today, 1));

        assertThat(info.places().getFirst().indoorAlternatives()).singleElement().satisfies(alternative -> {
            assertThat(alternative.contentTypeId()).isEqualTo("39");
            assertThat(alternative.sourceCategory()).isEqualTo("카페");
        });
    }

    @Test
    @DisplayName("캐시에 있으면 계산하지 않고 그대로 돌려준다")
    void cacheHitSkipsComputation() {
        CachedPlaceRecommendationQueryResult cached = new CachedPlaceRecommendationQueryResult(today, null, List.of());
        when(cachePort.find(argThat(key -> key.targetDate().equals(today) && key.limit() == 3))).thenReturn(Optional.of(cached));

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        assertThat(info.targetDate()).isEqualTo(today);
        assertThat(info.places()).isEmpty();
        verifyNoInteractions(placeProfileQueryPort, congestionForecastPort);
        verify(weatherForecastProcessor, never()).dailyForecastsAt(anyDouble(), anyDouble(), any());
        verify(cachePort, never()).put(any(), any(), any());
    }

    @Test
    @DisplayName("예열(refreshCache)은 살아 있는 캐시를 읽지 않고 날씨까지 새로 계산해 같은 키에 다시 넣는다 (#1388)")
    void refreshCacheBypassesReadButWrites() {
        CachedPlaceRecommendationQueryResult cached = new CachedPlaceRecommendationQueryResult(today, null, List.of());
        when(cachePort.find(any())).thenReturn(Optional.of(cached));
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d));
        givenWeather(33.40d, mild(today));

        PlaceRecommendationInfo info = processor.recommend(PlaceRecommendationQuery.prewarmToday());

        assertThat(info.places()).hasSize(1);
        verify(cachePort, never()).find(any());
        verify(weatherForecastProcessor).dailyForecastsAt(anyDouble(), anyDouble(), any());
        verify(cachePort).put(
            argThat(key -> key.targetDate().equals(today) && key.today() && key.limit() == 3 && !key.petCondition().isSpecified()),
            any(), eq(Duration.ofSeconds(600)));
    }

    @Test
    @DisplayName("계산한 결과는 설정 TTL 로 캐시에 넣는다")
    void cachesComputedResult() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d));
        givenWeather(33.40d, mild(today));

        processor.recommend(query(today, 3));

        verify(cachePort).put(argThat(key -> key.targetDate().equals(today) && key.today() && key.limit() == 3), any(), eq(Duration.ofSeconds(600)));
    }

    @Test
    @DisplayName("날씨를 못 받은 격자가 있으면 빠진 결과라 캐시하지 않는다")
    void doesNotCacheDegradedResult() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.50d));
        when(weatherForecastProcessor.dailyForecastsAt(eq(33.40d), anyDouble(), any()))
            .thenThrow(new InsightException(InsightErrorCode.WEATHER_UNAVAILABLE));
        givenWeather(33.50d, mild(today));

        processor.recommend(query(today, 3));

        verify(cachePort, never()).put(any(), any(), any());
    }

    @Test
    @DisplayName("결과가 비면 캐시하지 않는다 — 단기예보만 실패해 오늘이 비어도 격자 실패로 잡히지 않는 경우")
    void doesNotCacheEmptyResult() {
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.50d));
        // dailyForecastsAt 이 단기예보 실패를 삼키고 중기예보만 돌려준 모양 — 목록은 있는데 오늘이 없다.
        givenWeather(33.40d, mild(today.plusDays(4)));
        givenWeather(33.50d, mild(today.plusDays(4)));

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        assertThat(info.places()).isEmpty();
        verify(cachePort, never()).put(any(), any(), any());
    }

    @Test
    @DisplayName("오늘이면 특보를 한 번만 읽어 판정 · 결론 · 캐시 키에 같은 값으로 쓴다")
    void todayReadsWarningOnceAndUsesIt() {
        WeatherWarning typhoon = WeatherWarning.builder()
            .type(WeatherWarningType.TYPHOON).level(WeatherWarningLevel.WARNING).sourceText("태풍경보").build();
        when(weatherWarningProcessor.heaviestWarning()).thenReturn(Optional.of(typhoon));
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d), candidate(2L, CULTURE, 33.50d));
        givenWeather(33.40d, mild(today));
        givenWeather(33.50d, mild(today));

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        verify(weatherWarningProcessor, times(1)).heaviestWarning();
        assertThat(info.weatherWarning()).isEqualTo(typhoon);
        // 경보는 점수를 0 으로 누른다(적합도와 같은 규칙). 0점은 '주의 필요' 라 추천에서 빠진다(#1434) — 특보는 응답 머리가 말한다.
        assertThat(info.places()).isEmpty();
        verify(cachePort).find(argThat(key -> key.today() && typhoon.equals(key.warning())));
        // 점수는 냈으니(0점) 원천 문제로 빈 것이 아니라 그날의 답이다 — 캐시해서 특보 날 홈마다 다시 계산하지 않는다.
        verify(cachePort).put(argThat(key -> typhoon.equals(key.warning())), any(), any());
    }

    @Test
    @DisplayName("주의보 날은 특보 감점을 뺀 등급으로 가른다 — 목록이 비지 않고, 장소 자체가 주의 필요인 곳만 빠진다 (#1434)")
    void advisoryDoesNotEmptyRecommendations() {
        WeatherWarning windWave = WeatherWarning.builder()
            .type(WeatherWarningType.WIND_WAVE).level(WeatherWarningLevel.ADVISORY).sourceText("풍랑주의보").build();
        when(weatherWarningProcessor.heaviestWarning()).thenReturn(Optional.of(windWave));
        RecommendationCandidate good = candidate(1L, TOURIST_SPOT, 33.40d);
        RecommendationCandidate caution = candidate(2L, CULTURE, 33.50d, PetAllowanceType.PARTIALLY_ALLOWED);
        givenCandidates(good, caution);
        givenWeather(33.40d, mild(today));
        givenWeather(33.50d, rainy(today));

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        // 주의보는 추천을 막지 않는다(§6-4) — 감점 45 로 표시 점수는 60 아래지만 장소 자체는 좋은 곳이라 남는다.
        assertThat(info.weatherWarning()).isEqualTo(windWave);
        assertThat(info.places()).extracting(RecommendedPlaceInfo::placeId).containsExactly(1L);
        // 카드의 점수 · 결론은 특보를 반영한 그대로다.
        assertThat(info.places().get(0).score().score()).isLessThan(60);
        assertThat(info.places().get(0).headline()).isEqualTo("기상특보가 있어 오늘은 바깥 활동을 줄이는 게 좋아요");
    }

    @Test
    @DisplayName("'주의 필요'(60점 미만)는 점수가 있어도 추천하지 않는다 (#1434)")
    void excludesCautionLevel() {
        RecommendationCandidate good = candidate(1L, TOURIST_SPOT, 33.40d);
        RecommendationCandidate caution = candidate(2L, CULTURE, 33.50d, PetAllowanceType.PARTIALLY_ALLOWED);
        givenCandidates(good, caution);
        givenWeather(33.40d, mild(today));
        givenWeather(33.50d, rainy(today));
        // 전제: 부분 허용 + 비 예보는 점수가 있는 '주의 필요' 다 — 점수 없음(null)으로 빠지는 경우와 구분한다.
        SuitabilityScore cautionScore = placeSuitabilityProcessor.score(caution.place(), PetCondition.unspecified(),
            rainy(today), ForecastCoverage.AVAILABLE, CongestionSnapshot.unknown(today), null);
        assertThat(cautionScore.score()).isNotNull();
        assertThat(cautionScore.level()).isEqualTo(SuitabilityLevel.LOW);

        PlaceRecommendationInfo info = processor.recommend(query(today, 3));

        // 정렬이 점수 내림차순이라 limit 이 남는 날에만 '주의 필요' 가 끼어들었다 — 자리가 남아도 넣지 않는다.
        assertThat(info.places()).extracting(RecommendedPlaceInfo::placeId).containsExactly(1L);
        verify(cachePort).put(any(), any(), any());
    }

    @Test
    @DisplayName("미래 날짜면 특보를 조회하지 않고 키에도 특보가 없다")
    void futureDateSkipsWarning() {
        LocalDate tomorrow = today.plusDays(1);
        givenCandidates(candidate(1L, TOURIST_SPOT, 33.40d));
        givenWeather(33.40d, mild(tomorrow));

        PlaceRecommendationInfo info = processor.recommend(query(tomorrow, 3));

        verify(weatherWarningProcessor, never()).heaviestWarning();
        assertThat(info.weatherWarning()).isNull();
        assertThat(info.places()).singleElement().satisfies(place -> assertThat(place.headline()).isEqualTo("가기 좋아요"));
        verify(cachePort).find(argThat(key -> !key.today() && key.warning() == null));
    }

    /** 순위 · 다양성 규칙. 점수를 손으로 정해 동점 상황을 정확히 만든다. */
    @Nested
    class Selection {

        @Test
        @DisplayName("같은 점수면 동반 가능이 부분 허용보다 앞, 그다음 덜 붐비는 곳, 모름은 맨 뒤, 마지막은 아이디 순")
        void tieBreakers() {
            List<ScoredCandidate> ranked = List.of(
                scored(5L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 80, null),
                scored(4L, CULTURE, PetAllowanceType.ALLOWED, 80, 70.0d),
                scored(3L, LEPORTS, PetAllowanceType.ALLOWED, 80, 20.0d),
                scored(2L, TOURIST_SPOT, PetAllowanceType.PARTIALLY_ALLOWED, 80, 10.0d),
                scored(6L, CULTURE, PetAllowanceType.ALLOWED, 80, null),
                scored(1L, LEPORTS, PetAllowanceType.ALLOWED, 90, 90.0d));

            List<ScoredCandidate> selected = PlaceRecommendationProcessor.selectDiverse(ranked, 10);

            assertThat(selected).extracting(scored -> scored.candidate().placeId())
                .containsExactly(1L, 3L, 4L, 5L, 6L, 2L);
        }

        @Test
        @DisplayName("같은 유형은 ceil(limit/2) 곳까지만 먼저 담고, 그 아래 순위의 다른 유형을 올린다")
        void capsSameContentType() {
            List<ScoredCandidate> ranked = List.of(
                scored(1L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 95, null),
                scored(2L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 90, null),
                scored(3L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 85, null),
                scored(4L, CULTURE, PetAllowanceType.ALLOWED, 60, null));

            List<ScoredCandidate> selected = PlaceRecommendationProcessor.selectDiverse(ranked, 3);

            assertThat(selected).extracting(scored -> scored.candidate().placeId()).containsExactly(1L, 2L, 4L);
        }

        @Test
        @DisplayName("자리가 남으면 미뤄 둔 같은 유형으로 채우고, 고른 뒤에는 다시 점수 순으로 세운다")
        void fillsWithDeferredAndKeepsRankOrder() {
            List<ScoredCandidate> ranked = List.of(
                scored(1L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 95, null),
                scored(2L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 90, null),
                scored(3L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 85, null),
                scored(4L, CULTURE, PetAllowanceType.ALLOWED, 60, null));

            List<ScoredCandidate> selected = PlaceRecommendationProcessor.selectDiverse(ranked, 4);

            // cap 2 → 1, 2, (3 미룸), 4 → 남은 한 자리를 3 으로 채운다. 3(85)이 4(60)보다 앞에 선다.
            assertThat(selected).extracting(scored -> scored.candidate().placeId()).containsExactly(1L, 2L, 3L, 4L);
        }

        @Test
        @DisplayName("후보가 한 유형뿐이어도 limit 을 채운다")
        void singleTypeStillFillsLimit() {
            List<ScoredCandidate> ranked = List.of(
                scored(1L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 95, null),
                scored(2L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 90, null),
                scored(3L, TOURIST_SPOT, PetAllowanceType.ALLOWED, 85, null));

            assertThat(PlaceRecommendationProcessor.selectDiverse(ranked, 3)).hasSize(3);
        }

        private ScoredCandidate scored(long id, String contentTypeId, PetAllowanceType allowance, int score, Double congestionRate) {
            RecommendationCandidate candidate = RecommendationCandidate.builder()
                .place(PlaceCondition.builder().placeId(id).petAllowanceType(allowance).lat(33.4d).lng(126.5d).build())
                .contentTypeId(contentTypeId)
                .build();
            CongestionSnapshot congestion = congestionRate == null
                ? CongestionSnapshot.unknown(today)
                : CongestionSnapshot.of(today, congestionRate);
            SuitabilityScore scored = SuitabilityScore.scored(score, List.of(), true, congestion.isKnown());
            return new ScoredCandidate(candidate, scored, null, congestion, scored.level());
        }
    }

    private void givenCandidates(RecommendationCandidate... candidates) {
        when(placeProfileQueryPort.findRecommendationCandidates(anyString(), anyCollection())).thenReturn(List.of(candidates));
    }

    private void givenWeather(double lat, DailyWeather daily) {
        when(weatherForecastProcessor.dailyForecastsAt(eq(lat), anyDouble(), any())).thenReturn(List.of(daily));
    }

    private static RecommendationCandidate candidate(long id, String contentTypeId, double lat) {
        return candidate(id, contentTypeId, lat, PetAllowanceType.ALLOWED);
    }

    private static RecommendationCandidate candidate(long id, String contentTypeId, double lat, PetAllowanceType allowance) {
        return RecommendationCandidate.builder()
            .place(PlaceCondition.builder()
                .placeId(id)
                .title("장소 " + id)
                .sigunguCode("4")
                .lat(lat)
                .lng(126.53d)
                .petAllowanceType(allowance)
                .outdoor(true)
                .build())
            .contentTypeId(contentTypeId)
            .addr1("제주특별자치도 제주시")
            .firstImage("https://img/" + id + ".jpg")
            .cpyrhtDivCd("Type3")
            .build();
    }

    private static DailyWeather mild(LocalDate date) {
        return weather(date, 24.0d, 10, PrecipitationType.NONE);
    }

    private static DailyWeather hot(LocalDate date) {
        return weather(date, 29.5d, 10, PrecipitationType.NONE);
    }

    private static DailyWeather rainy(LocalDate date) {
        return weather(date, 24.0d, 80, PrecipitationType.RAIN);
    }

    private static DailyWeather weather(LocalDate date, double maxTemperature, int rainChance, PrecipitationType type) {
        return DailyWeather.builder()
            .date(date)
            .source(ForecastSource.SHORT_TERM)
            .minTemperature(18.0d)
            .maxTemperature(maxTemperature)
            .maxPrecipitationProbability(rainChance)
            .worstPrecipitationType(type)
            .maxWindSpeed(2.0d)
            .build();
    }

    private PlaceRecommendationQuery query(LocalDate date, int limit) {
        return PlaceRecommendationQuery.builder().targetDate(date).petCondition(PetCondition.unspecified()).limit(limit).build();
    }
}
