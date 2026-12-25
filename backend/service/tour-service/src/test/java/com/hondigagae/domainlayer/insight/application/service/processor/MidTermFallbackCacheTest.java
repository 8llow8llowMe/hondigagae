package com.hondigagae.domainlayer.insight.application.service.processor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hondigagae.domainlayer.insight.application.exception.InsightErrorCode;
import com.hondigagae.domainlayer.insight.application.exception.InsightException;
import com.hondigagae.domainlayer.insight.application.port.out.ForecastRefreshLockPort;
import com.hondigagae.domainlayer.insight.application.port.out.MidTermForecastCachePort;
import com.hondigagae.domainlayer.insight.application.port.out.MidTermForecastPort;
import com.hondigagae.domainlayer.insight.application.port.out.WeatherForecastCachePort;
import com.hondigagae.domainlayer.insight.application.port.out.WeatherObservationPort;
import com.hondigagae.domainlayer.insight.application.port.out.query.CachedMidTermQueryResult;
import com.hondigagae.domainlayer.insight.application.port.out.query.MidTermForecastQueryResult;
import com.hondigagae.domainlayer.insight.domain.enums.MidTermRegion;
import com.hondigagae.domainlayer.insight.domain.model.DailyWeather;
import com.hondigagae.global.properties.KmaApiProperties;
import com.hondigagae.shared.travel.insight.ForecastSource;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 중기예보 최신 회차가 비어 직전 회차로 대신할 때 (#1572). 2026-12-25 dev 에서 06시 회차가 비자, 추천이 장소마다 같은 구역을
 * 다시 물어 60초가 걸렸다.
 */
class MidTermFallbackCacheTest {

    private final MidTermForecastPort midTermPort = mock(MidTermForecastPort.class);
    private final InMemoryMidTermCache cache = new InMemoryMidTermCache();
    private final WeatherForecastProcessor processor = processor();

    @Test
    @DisplayName("직전 회차로 대신한 값도 캐시에서 나가 같은 구역을 다시 묻지 않는다")
    void asksTheOriginOnceForTheSameRegion() {
        when(midTermPort.fetchMidTermForecast(any())).thenReturn(forecast());

        for (int place = 0; place < 3; place++) {
            assertThat(ask()).hasSize(1);
        }

        verify(midTermPort, times(1)).fetchMidTermForecast(any());
    }

    @Test
    @DisplayName("직전 회차까지 비어도 장소마다 다시 묻지 않는다")
    void doesNotAskAgainRightAfterAnEmptyAnswer() {
        when(midTermPort.fetchMidTermForecast(any())).thenReturn(empty());

        for (int place = 0; place < 3; place++) {
            assertThatThrownBy(this::ask).isInstanceOf(InsightException.class);
        }

        verify(midTermPort, times(1)).fetchMidTermForecast(any());
    }

    @Test
    @DisplayName("기다리는 동안에도 저장된 예보가 있으면 그것을 준다")
    void servesTheStoredForecastWhileWaiting() {
        when(midTermPort.fetchMidTermForecast(any())).thenReturn(empty());
        cache.put(MidTermRegion.of("4", 33.4996), forecast().dailies(), LocalDateTime.now().minusHours(1), Duration.ofHours(1));

        assertThat(ask()).hasSize(1);
        assertThat(ask()).hasSize(1);

        verify(midTermPort, times(1)).fetchMidTermForecast(any());
    }

    @Test
    @DisplayName("기다릴 시간이 지나면 다시 물어 새 예보를 받는다")
    void asksAgainAfterTheDelay() {
        processor.midTermRetryDelay = Duration.ZERO;
        when(midTermPort.fetchMidTermForecast(any())).thenReturn(empty(), forecast());

        assertThatThrownBy(this::ask).isInstanceOf(InsightException.class);
        assertThat(ask()).hasSize(1);
    }

    private List<DailyWeather> ask() {
        return processor.dailyForecastsAt(33.4996, 126.5312, "4");
    }

    private WeatherForecastProcessor processor() {
        WeatherObservationPort shortTermPort = mock(WeatherObservationPort.class);
        when(shortTermPort.fetchVillageForecast(any())).thenThrow(new InsightException(InsightErrorCode.WEATHER_UNAVAILABLE));
        ForecastRefreshLockPort lockPort = mock(ForecastRefreshLockPort.class);
        when(lockPort.tryAcquire(anyString(), any())).thenReturn(ForecastRefreshLockPort.Attempt.acquired("token"));
        return new WeatherForecastProcessor(shortTermPort, mock(WeatherForecastCachePort.class),
            midTermPort, cache, lockPort, new KmaApiProperties(
                null, null, "test-key", 10, 20, 1000, 21_600, 129_600, 30, 60, 1, 10, null, false, null, null, null));
    }

    private static MidTermForecastQueryResult forecast() {
        return MidTermForecastQueryResult.builder()
            .dailies(List.of(DailyWeather.builder()
                .date(LocalDate.now().plusDays(4)).source(ForecastSource.MID_TERM).hourly(List.of()).maxTemperature(9d).build()))
            .nextPublishAt(LocalDateTime.now().minusHours(11))
            .build();
    }

    private static MidTermForecastQueryResult empty() {
        return MidTermForecastQueryResult.builder().dailies(List.of()).nextPublishAt(LocalDateTime.now().minusHours(11)).build();
    }

    private static final class InMemoryMidTermCache implements MidTermForecastCachePort {

        private final Map<MidTermRegion, CachedMidTermQueryResult> stored = new HashMap<>();

        @Override
        public Optional<CachedMidTermQueryResult> find(MidTermRegion region) {
            return Optional.ofNullable(stored.get(region));
        }

        @Override
        public void put(MidTermRegion region, List<DailyWeather> dailies, LocalDateTime freshUntil, Duration retention) {
            stored.put(region, CachedMidTermQueryResult.builder()
                .dailies(dailies).freshUntil(freshUntil).stale(LocalDateTime.now().isAfter(freshUntil)).build());
        }
    }
}
