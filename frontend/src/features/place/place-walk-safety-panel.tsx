'use client'

import { BasisFootnote } from '@/components/basis-footnote'
import { METRIC_BAR_TONE, METRIC_WORD_TONE, MetricValue } from '@/components/metric'
import { Skeleton } from '@/components/skeleton'
import { WeatherWarningBadge } from '@/components/weather-warning-badge'
import { PlacePageSection } from '@/features/place/place-page-frame'
import { BulletList, Disclosure, LevelBadge, RetryLine } from '@/features/place/place-section-parts'
import { VERDICT_ANCHOR } from '@/features/place/place-verdict-summary-lines'
import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { walkSafetyTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { shortDateLabel } from '@/lib/place/plan-context'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'
import type { HourlyWalkSafetyItem, WalkSafetyResponse } from '@/types/insight'

export type PlaceWalkSafetyPanelProps = {
  /** 조회 전이거나 실패면 null */
  data: WalkSafetyResponse | null
  loading: boolean
  failed: boolean
  onRetry: () => void
  /** 판정 기준 반려견. null 이면 기준 줄에서 반려견을 빼고 값만 말한다 */
  petName: string | null
  /**
   * 일정에서 들어왔을 때의 날짜 (#1429 · 장소상세-세부명세 D1-5). **있으면 이 판정은
   * "지금" 이 아니라 그 여행일의 판정이다** — 라벨이 `여행일 산책` 이 되고 기준 줄이 날짜를
   * 말한다. 없으면(기본) 지금 동작 그대로다.
   */
  tripDate?: string | null
  /** 앞으로의 시간대. 여행일 기준이거나 아직 받지 못했으면 비워 둔다 */
  hourly?: readonly HourlyWalkSafetyItem[]
}

/**
 * "지금 산책" — 특보, 등급과 온도, 앞으로 여덟 시간의 막대, 근거 순서다.
 *
 * 특보가 뜨면 이 구역 맨 위에 그 이름이 먼저 온다. 계산 근거는 접어 두고 원하는 사람만 연다.
 */
export function PlaceWalkSafetyPanel({
  data,
  loading,
  failed,
  onRetry,
  petName,
  tripDate = null,
  hourly = [],
}: PlaceWalkSafetyPanelProps) {
  return (
    <PlacePageSection
      title={
        tripDate === null
          ? messages.place.detailWalkSafetyLabel
          : messages.place.detailWalkSafetyTripLabel
      }
      titleId={VERDICT_ANCHOR.walk}
    >
      {loading ? (
        <PanelSkeleton />
      ) : failed || data === null ? (
        <RetryLine
          message={messages.place.detailWalkSafetyErrorTitle}
          retryLabel={messages.common.retry}
          onRetry={onRetry}
        />
      ) : (
        <WalkBody data={data} petName={petName} trip={tripDate !== null} hourly={hourly} />
      )}
    </PlacePageSection>
  )
}

function WalkBody({
  data,
  petName,
  trip,
  hourly,
}: {
  data: WalkSafetyResponse
  petName: string | null
  trip: boolean
  hourly: readonly HourlyWalkSafetyItem[]
}) {
  const feelsLike = formatStandaloneCelsius(data.feelsLikeCelsius)
  const pavement = formatStandaloneCelsius(data.estimatedPavementCelsius)
  const numbers = [
    feelsLike === null ? null : fillTemplate(messages.place.walkNumbers, { feelsLike }),
    pavement === null ? null : fillTemplate(messages.place.walkNumbersPavement, { pavement }),
  ].filter((part): part is string => part !== null)

  return (
    <div className="flex flex-col gap-2 px-6 md:px-0">
      {data.weatherWarning !== null && (
        <div className="flex">
          <WeatherWarningBadge warning={data.weatherWarning} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-2">
        <LevelBadge tone={walkSafetyTone(data.walkSafetyLevel.code)}>
          {data.walkSafetyLevel.name}
        </LevelBadge>
        {numbers.length > 0 && (
          <span className="text-body-1 text-fg font-normal tabular-nums">{numbers.join(', ')}</span>
        )}
      </div>
      <WalkHourBars hourly={hourly} />
      <BulletList items={data.reasons.map((reason) => reason.description)} />
      <SaferWindow data={data} />
      <BasisLine data={data} petName={petName} trip={trip} />
      {data.feelsLikeBasis !== null && (
        <Disclosure label={messages.place.detailFeelsLikeBasisLabel}>
          <div className="bg-band text-body-2 text-fg rounded-md p-4 break-keep">
            <FeelsLikeBasisContent data={data} />
          </div>
        </Disclosure>
      )}
    </div>
  )
}

const HOUR_BARS = 8
/** 막대 높이의 아래 · 위 끝(px). 여덟 시간 안에서의 상대값이라 낮은 시간도 막대로 보인다 */
const BAR_MIN = 24
const BAR_MAX = 40

/**
 * 앞으로 여덟 시간. 색이 등급이고 높이가 노면 온도다. **색만으로 전하지 않는다** — 등급이
 * 바뀌는 첫 시간에는 이름을 적고, 모든 칸에 읽히는 글이 따로 있다.
 */
export function WalkHourBars({ hourly }: { hourly: readonly HourlyWalkSafetyItem[] }) {
  const hours = hourly.slice(0, HOUR_BARS)
  if (hours.length === 0) return null

  const values = hours.map((hour) => hour.estimatedPavementCelsius)
  const lowest = Math.min(...values)
  const span = Math.max(1, Math.max(...values) - lowest)

  return (
    <ul className="grid grid-cols-8 items-end pt-1">
      {hours.map((hour, index) => {
        const tone = walkSafetyTone(hour.walkSafetyLevel.code)
        const changed =
          index > 0 && hours[index - 1]?.walkSafetyLevel.code !== hour.walkSafetyLevel.code
        return (
          <li key={hour.at} className="text-caption flex flex-col items-center gap-1 tabular-nums">
            <span
              aria-hidden
              className={cn('h-4.5 font-semibold whitespace-nowrap', METRIC_WORD_TONE[tone])}
            >
              {changed ? hour.walkSafetyLevel.name : ''}
            </span>
            <span
              aria-hidden
              className={cn('block w-2.5 rounded-full', METRIC_BAR_TONE[tone])}
              style={{
                height:
                  BAR_MIN + ((hour.estimatedPavementCelsius - lowest) / span) * (BAR_MAX - BAR_MIN),
              }}
            />
            <span className="text-fg-muted">
              {fillTemplate(messages.place.hourOnly, {
                hour: String(Number.parseInt(hour.at.slice(11, 13), 10)),
              })}
            </span>
            <span className="sr-only">
              {hour.walkSafetyLevel.name}{' '}
              {fillTemplate(messages.place.walkNumbersPavement, {
                pavement: Math.round(hour.estimatedPavementCelsius),
              })}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * 체감온도 계산 근거 + 참고 열지수 (#292) — hero 라벨 옆 `InfoTip` 의 내용이다.
 *
 * **이 자리가 생긴 이유.** BE `46f35e4` 가 판정 기준을 NOAA 열지수에서 기상청 여름철
 * 체감온도로 바꾸고 열지수를 참고값으로 내렸다. 노면온도는 라벨이 스스로 `추정` 이라고
 * 밝히는데 **hero 체감온도만 자기 출처를 말하지 않았고**, 열지수는 판정에서 내려온 뒤에도
 * 서버가 계속 내려온다 — 두 사실을 한자리에서 처리한다.
 *
 * 지키는 것:
 * - **패널 평면에 세우지 않는다** (#935). #840 은 접기를 걷어 문단을 늘 세웠지만
 *   두 문단이 레일을 한 화면 넘게 늘였다. 여는 손이 한 번 더 드는 대가보다 레일 길이가
 *   더 컸다 — 그래서 서랍이 아니라 **말풍선**으로 되돌린다. 홈 hero 와 같은 그릇이다
 * - **참고 열지수도 여기 안에만 산다.** hero(판정) · 노면(근거) 로 정리된 평면에 세 번째
 *   온도를 더하면 판정값과 참고값이 같은 위계로 읽힌다. 값과 `heatIndexBasis`("판정에는
 *   쓰지 않으며…")를 **붙여 두어** 숫자만 떼어 읽히지 않게 한다
 * - **서버 문장을 다시 쓰지 않는다.** 둘 다 완성형이다 (styling-guide.md §7)
 * - **`feelsLikeBasis` 가 없으면 부르지 않는다** (호출부가 물음표째 뺀다). 이름이
 *   `체감온도 계산 근거` 라서 체감온도 근거 없이 열지수만 담으면 이름이 거짓이 된다. BE 도
 *   두 값이 같은 `temperature` 에서 나와 **함께 있거나 함께 없다** (`WalkSafetyPresenter`)
 *
 * **내보내는 이유.** `InfoTip` 은 열렸을 때만 내용을 그려 정적 마크업에 안 나온다 —
 * 내용의 규칙은 이 컴포넌트를 직접 그려 고정한다 (`place-walk-safety-panel.test.ts`).
 */
export function FeelsLikeBasisContent({ data }: { data: WalkSafetyResponse }) {
  if (data.feelsLikeBasis === null) return null

  // 말풍선 안 한 값이라 혼자 서는 값이다 — 같은 패널 hero 체감온도와 같은 표기를 쓴다 (#1067)
  const heatIndex = formatStandaloneCelsius(data.heatIndexCelsius)
  const hasHeatIndex = heatIndex !== null && data.heatIndexBasis !== null

  return (
    // 말풍선·시트가 글자 크기·색을 이미 준다(`text-body-2 text-fg`) — 여기서는 위계만 가른다
    <span className="flex flex-col gap-3">
      <span className="flex flex-col gap-1">
        <span>{data.feelsLikeBasis}</span>
        {/*
          출처와 계산 입력 (#317). **홈과 같은 조각을 쓴다** — 같은 두 값을 두 화면이
          다르게 적으면 사용자는 서로 다른 사실로 읽는다. **위 문장에 붙여 둔다**(`gap-1`) —
          습도는 그 문장이 말하는 입력의 실제 수치다.
        */}
        <BasisFootnote humidity={data.humidity} providerName={data.weatherProviderName} />
      </span>

      {hasHeatIndex && (
        <span className="border-border flex flex-col gap-1 border-t pt-3">
          {/* 중립 톤이다 — 판정에 쓰이지 않는 값에 등급 색을 주면 두 번째 판정으로 읽힌다 */}
          <MetricValue
            label={messages.place.detailHeatIndexReference}
            value={heatIndex}
            unit={messages.place.detailTemperatureUnit}
          />
          <span className="text-fg-muted">{data.heatIndexBasis}</span>
        </span>
      )}
    </span>
  )
}

/**
 * 언제, 누구 기준인지. **반려견 조건이 실제로 반영됐을 때만 이름을 쓴다** — 서버가 조건을
 * 못 받은 응답에 이름을 붙이면 거짓이 된다.
 */
function BasisLine({
  data,
  petName,
  trip,
}: {
  data: WalkSafetyResponse
  petName: string | null
  trip: boolean
}) {
  const time = toTimeLabel(data.targetDateTime)
  const name = petName !== null && data.petConditionApplied ? petName : null
  const date = trip ? shortDateLabel(data.targetDateTime) : null

  const line =
    date !== null
      ? name !== null
        ? fillTemplate(messages.place.detailWalkSafetyTripBasisWithPet, { name, date, time })
        : fillTemplate(messages.place.detailWalkSafetyTripBasis, { date, time })
      : name !== null
        ? fillTemplate(messages.place.detailWalkSafetyBasisWithPet, { time, name })
        : fillTemplate(messages.place.detailWalkSafetyBasis, { time })

  return <p className="text-body-2 text-fg-muted break-keep tabular-nums">{line}</p>
}

/** 더 안전한 시간대. 서버가 추천을 줄 때만 있다 */
function SaferWindow({ data }: { data: WalkSafetyResponse }) {
  if (data.saferWindowStart === null || data.saferWindowEnd === null) return null
  const start = data.saferWindowStart.slice(0, 5)
  const end = data.saferWindowEnd.slice(0, 5)
  return (
    <p className="text-body-1 text-metric-high-700 font-semibold break-keep tabular-nums">
      {start === end
        ? fillTemplate(messages.place.detailSaferWindowSingle, { time: start })
        : fillTemplate(messages.place.detailSaferWindow, { start, end })}
    </p>
  )
}

/** `14:00` 은 "14시", 정각이 아니면 분까지 적는다 */
function toTimeLabel(targetDateTime: string): string {
  const time = targetDateTime.slice(11, 16)
  return time.endsWith(':00')
    ? fillTemplate(messages.place.hourOnly, { hour: String(Number.parseInt(time, 10)) })
    : time
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-6 md:px-0">
      <Skeleton variant="text" className="h-5 w-48" />
      <Skeleton variant="text" className="h-16 w-full" />
      <Skeleton variant="text" className="h-5 w-2/3" />
    </div>
  )
}
