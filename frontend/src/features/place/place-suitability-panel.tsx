import Link from 'next/link'

import { Badge } from '@/components/badge'
import { MetricValue } from '@/components/metric'
import { Skeleton } from '@/components/skeleton'
import { WeatherWarningBadge } from '@/components/weather-warning-badge'
import { PlacePageSection } from '@/features/place/place-page-frame'
import {
  BulletList,
  LevelBadge,
  RetryLine,
  TEXT_BUTTON_CLASS,
} from '@/features/place/place-section-parts'
import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { formatDistance } from '@/lib/format/distance'
import { splitDay } from '@/lib/insight/congestion'
import { displayTemperature, supportingTemperatures } from '@/lib/insight/temperature'
import { suitabilityTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { petCreateHref } from '@/lib/pet/return-to'
import { fillTemplate } from '@/lib/text/template'
import type { DailyWeatherItem, PlaceSuitabilityResponse } from '@/types/insight'

export const SUITABILITY_HEADING_ID = 'place-suitability-heading'

export type PlaceSuitabilityPanelProps = {
  /** 조회 전이거나 실패면 null */
  data: PlaceSuitabilityResponse | null
  loading: boolean
  failed: boolean
  onRetry: () => void
  /** 선택된 반려견. **null 이면 판정의 화자가 없다** — 게스트 블록으로 갈린다 */
  petName: string | null
  /** 로그인 여부. 게스트 CTA 를 로그인으로 보낼지 반려견 등록으로 보낼지 가른다 */
  authed: boolean
  /**
   * 일정에서 들어왔다 (#1450 · 장소상세-세부명세 D1-5). 기준 줄이 반려견을 앞에 두고 여행일을
   * 짧게 쓴다 — `petName` 은 호출부가 이미 그 일정의 기준 반려견으로 바꿔 넘긴다.
   */
  trip?: boolean
}

/**
 * "왜 여행 적합 82점인가요" — 점수의 근거를 문장으로 늘어놓는다.
 *
 * 점수 자체는 화면 첫 줄이 이미 말했다. 여기는 그 까닭과 예보 날짜, 비가 올 때 갈 실내
 * 장소를 맡는다. 고른 반려견이 없으면 점수가 성립하지 않아 지역 날씨와 등록 안내로 바뀐다.
 */
export function PlaceSuitabilityPanel({
  data,
  loading,
  failed,
  onRetry,
  petName,
  authed,
  trip = false,
}: PlaceSuitabilityPanelProps) {
  const heading =
    petName !== null && data !== null && data.score !== null
      ? fillTemplate(messages.place.detailSectionSuitabilityWhy, { score: data.score })
      : petName === null && data !== null
        ? messages.place.detailGuestHeading
        : messages.place.detailSectionSuitability

  return (
    <PlacePageSection title={heading} titleId={SUITABILITY_HEADING_ID}>
      {loading ? (
        <PanelSkeleton />
      ) : failed || data === null ? (
        <RetryLine
          message={messages.place.detailSuitabilityErrorTitle}
          retryLabel={messages.common.retry}
          onRetry={onRetry}
        />
      ) : petName === null ? (
        <GuestBlock data={data} authed={authed} />
      ) : (
        <div className="flex flex-col items-start gap-2 px-6 md:px-0">
          <WeatherWarningBadge warning={data.weatherWarning} />
          {/* 등급 이름이 제목에 이미 들어 있으면 되풀이하지 않는다 */}
          {!heading.includes(data.suitabilityLevel.name) && (
            <LevelBadge tone={suitabilityTone(data.suitabilityLevel.code)}>
              {data.suitabilityLevel.name}
            </LevelBadge>
          )}
          <BulletList items={data.reasons.map((reason) => reason.description)} />
          <BasisLine targetDate={data.targetDate} petName={petName} trip={trip} />
          <IndoorAlternatives data={data} />
        </div>
      )}
    </PlacePageSection>
  )
}

/** 어느 날 예보로, 누구를 기준으로 냈는지. 여행일로 물었으면 그 날이라고 밝힌다 */
function BasisLine({
  targetDate,
  petName,
  trip,
}: {
  targetDate: string
  petName: string
  trip: boolean
}) {
  const parts = splitDay(targetDate)
  const date = parts === null ? targetDate : fillTemplate(messages.place.monthDay, parts)
  return (
    <p className="text-body-2 text-fg-muted tabular-nums">
      {fillTemplate(
        trip ? messages.place.detailSuitabilityTripBasis : messages.place.detailSuitabilityBasis,
        { date, name: petName },
      )}
    </p>
  )
}

/** 비로그인이거나 등록한 반려견이 없을 때. **점수를 보여 주지 않는다** — 기준이 없다 */
function GuestBlock({ data, authed }: { data: PlaceSuitabilityResponse; authed: boolean }) {
  const weather = data.weather
  return (
    <div className="flex flex-col gap-4 px-6 md:px-0">
      {weather === null ? (
        <p className="text-body-1 text-fg-muted font-normal">
          {messages.place.detailGuestNoWeather}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-end gap-6">
            <TemperatureValue weather={weather} />
            {weather.maxPrecipitationProbability !== null && (
              <MetricValue
                label={messages.place.detailPrecipitationProbability}
                value={weather.maxPrecipitationProbability}
                unit={messages.place.detailPercentUnit}
              />
            )}
          </div>
          <TemperatureRange weather={weather} />
        </div>
      )}
      <div className="bg-band flex flex-col items-start rounded-md px-4 pt-4 pb-2">
        <p className="text-body-2 text-fg break-keep">{messages.place.detailGuestCta}</p>
        <Link
          href={authed ? petCreateHref(`/places/${data.placeId}`) : '/login'}
          className={TEXT_BUTTON_CLASS}
        >
          {authed ? messages.place.detailGuestCtaPet : messages.place.detailGuestCtaSignup}
        </Link>
      </div>
    </div>
  )
}

/**
 * 미로그인 블록의 온도 — 체감온도, 없으면 최고기온 (#253).
 *
 * **일정 상세와 같은 규칙을 쓴다** (`lib/insight/temperature.ts`). 같은 값을 두 화면이
 * 다르게 고르면 사용자는 어느 쪽을 믿어야 할지 알 수 없다.
 *
 * **라벨이 `최고 체감온도` 인 이유** (#259): 이 값은 하루 최대인데, 바로 아래 산책 위험도가
 * 같은 체감온도를 **그 시각** 기준으로 낸다(`detailFeelsLike` = `체감온도`). 이 블록이 보이는
 * 것은 게스트 경로뿐인데 그때 두 숫자가 같은 ℃ 로 나란히 서므로, `최고` 가 없으면 어느
 * 쪽이 하루치인지 알 수 없다.
 */
function TemperatureValue({ weather }: { weather: DailyWeatherItem }) {
  const temperature = displayTemperature(weather)
  if (temperature === null) return null

  /*
    **혼자 서는 값이다** (#1067) — 일정 일자 판정의 큰 숫자와 같은 자리·같은 표기다.
    정수면 `.0` 을 뗀다. 아래 받치는 줄(`TemperatureRange`)은 최고·최저를 나란히 맞대 읽는
    쌍이라 소수 1자리를 그대로 둔다.
  */
  const value = formatStandaloneCelsius(temperature.value)
  if (value === null) return null

  return (
    <MetricValue
      label={
        temperature.kind === 'feelsLike'
          ? messages.place.detailFeelsLikeTemperature
          : messages.place.detailMaxTemperature
      }
      value={value}
      unit={messages.place.detailTemperatureUnit}
    />
  )
}

/**
 * 큰 숫자를 받치는 최고·최저기온 한 줄 — #352.
 *
 * **응답에 이미 있던 값이다.** `weather.maxTemperature` · `weather.minTemperature` 가
 * 실려 오는데 화면이 둘 다 버리고 `최고 체감온도` 하나만 보여 주고 있었다 — 33.4℃ 만으로는
 * 아침에 나갈 수 있는 날인지 알 수 없다.
 *
 * **큰 숫자가 이미 최고기온이면 최고를 빼고 최저만 남긴다.** 중기예보 구간은 체감온도가
 * 없어 `displayTemperature` 가 최고기온을 큰 숫자로 세우고, 그때 여기서 다시 말하면 같은
 * 값이 한 자리에 두 번 선다. 판정은 `supportingTemperatures` 한 곳이 갖는다.
 *
 * **값이 없으면 줄 자체를 내지 않는다** — 라벨만 남은 줄을 두지 않는 이 화면의 규칙이다.
 */
function TemperatureRange({ weather }: { weather: DailyWeatherItem }) {
  const supporting = supportingTemperatures(weather, displayTemperature(weather))
  if (supporting.length === 0) return null

  return (
    <p className="text-caption text-fg-muted flex flex-wrap items-center gap-x-3 font-medium tabular-nums">
      {supporting.map((temperature) => (
        <span key={temperature.kind}>
          {temperature.kind === 'max'
            ? messages.place.detailSupportingMaxTemperature
            : messages.place.detailSupportingMinTemperature}{' '}
          {temperature.value.toFixed(1)}
          {messages.place.detailTemperatureUnit}
        </span>
      ))}
    </p>
  )
}

/** 비 예보가 있을 때 갈 만한 가까운 실내 장소. 없으면 자리도 없다 */
function IndoorAlternatives({ data }: { data: PlaceSuitabilityResponse }) {
  if (data.indoorAlternatives.length === 0) return null
  return (
    <div className="w-full pt-4">
      <p className="text-body-1 text-fg font-semibold">{messages.place.detailIndoorAlternatives}</p>
      <ul className="divide-border divide-y">
        {data.indoorAlternatives.map((alternative) => (
          <li key={alternative.placeId}>
            <Link
              href={`/places/${alternative.placeId}`}
              className="hover:bg-band focus-visible:ring-brand-500 flex min-h-11 flex-wrap items-center gap-x-2 rounded-sm py-3 focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="text-body-1 text-fg font-semibold break-keep">
                {alternative.title}
              </span>
              <span className="text-body-2 text-fg-muted tabular-nums">
                {formatDistance(alternative.distanceMeters)}
              </span>
              <Badge tone="neutral" size="sm">
                {alternative.petAllowanceType.name}
              </Badge>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-6 md:px-0">
      <Skeleton variant="text" className="h-5 w-24" />
      <Skeleton variant="text" className="h-5 w-4/5" />
      <Skeleton variant="text" className="h-5 w-3/5" />
    </div>
  )
}
