import { InfoTip } from '@/components/info-tip'
import { METRIC_FILL_TONE } from '@/components/metric'
import { Skeleton } from '@/components/skeleton'
import { Surface } from '@/components/surface'
import { WeatherGlyph } from '@/components/weather-glyph'
import {
  regionTemperatureText,
  scoreBarPercent,
  soleRecommendedCode,
} from '@/lib/insight/region-cell'
import { sortRegionsByScore } from '@/lib/insight/region-order'
import { findTiedTop, type TiedTopRegions } from '@/lib/insight/region-tie'
import { suitabilityTone } from '@/lib/insight/tone'
import { resolveWeatherGlyph } from '@/lib/insight/weather-icon'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { CodeNameMetadata } from '@/types/api'
import type { RegionalWeatherResponse, RegionWeatherItem } from '@/types/insight'

/**
 * 제주 권역 날씨 비교 — `GET /insights/regional-weather` (#158).
 *
 * **한라산이 섬을 기후로 갈라 놓는다는 것이 이 섹션의 전제다.** 같은 시각에 북부는 비가 오고
 * 남부는 개어 있는 일이 흔해, "제주 날씨" 를 한 값으로 말하면 그 차이가 사라진다.
 *
 * 이 섹션은 **"오늘 어디로"** 를 답한다. 그래서 좌측 맥락 레일이 아니라 **우측 열의
 * 최상단**에 선다 — 바로 아래 "오늘 ○○에게 맞는 곳" 이 같은 질문을 장소 단위로 좁혀
 * 답하므로, 권역(넓은 단위) → 장소(좁은 단위) 로 읽는 순서가 그대로 이어진다.
 *
 * **좌측에 두었던 것을 옮겼다.** DESIGN.md §7-1 이 좌측 레일을 "누구와(프로필) · 지금
 * 안전한가(판정) · 위급하면(병원)" 으로 정의하는데 이 섹션은 그 셋 중 어느 것도 아니고,
 * 레일이 1277px 로 부풀어 `lg:sticky` 가 뷰포트(936px)를 넘겨 무력화돼 있었다. 시간축
 * 판단(판정 · 골든타임)은 좌측에 그대로 남는다.
 *
 * **모든 폭에서 권역을 가로로 편다** (#530). 1024 이상만 가로였는데, **권역은 서로
 * 견주라고 있는 표다** — 세로로 세우면 값이 한 번에 한 권역만 보여 비교가 안 되고,
 * 좁은 폭일수록 카드 한 장이 화면의 5분의 1을 먹는다. 비교가 목적인 표에서 "좁으니까
 * 세로로 쌓는다" 는 그 목적을 폭에 따라 버리는 것이다.
 *
 * 가로 레일의 장치(스냅 · 우측 페이드 · 화살표)는 `.scroll-rail` 이 이미 갖고 있어
 * 폭에 따라 새로 만들 것이 없다 — 1024 이상에서만 쓰던 것을 아래로 내렸을 뿐이다.
 */
export function RegionalWeatherSection({
  data,
  loading = false,
  className,
}: {
  data: RegionalWeatherResponse | null
  loading?: boolean
  className?: string | undefined
}) {
  if (data === null) return loading ? <RegionalWeatherSkeleton className={className} /> : null

  const recommendedCode = soleRecommendedCode(data.regions, data.recommendedRegion)
  const recommended = data.recommendedRegion
  const lines = recommended === null ? [noneReason(data)] : data.recommendationReasons

  return (
    <Surface
      titleId="region-heading"
      className={cn(className)}
      title={
        recommended === null
          ? messages.home.regionNone
          : headline(recommended, findTiedTop(data.regions, recommended))
      }
      titleTrailing={
        <InfoTip label={messages.home.regionScoreInfoLabel} align="start">
          {messages.home.regionScoreInfo}
        </InfoTip>
      }
    >
      <div className={INSET_CLASS.card}>
        {lines.map((line) => (
          <p key={line} className="text-body-2 text-fg-muted break-keep">
            {line}
          </p>
        ))}
        <ul aria-label={messages.home.regionHeading} className="mt-2">
          {sortRegionsByScore(data.regions).map((region) => (
            <RegionRow
              key={region.region.code}
              item={region}
              recommended={region.region.code === recommendedCode}
            />
          ))}
        </ul>
      </div>
    </Surface>
  )
}

/**
 * 추천이 없는 날의 사유 (#905 R2).
 *
 * **판정을 다시 하지 않는다.** 서버가 추천을 비우는 경우는 둘뿐이고(`RegionalWeatherResponse`
 * 주석) 응답에 이미 드러난 사실로 어느 쪽인지 가른다 — 경보 여부를 `level.code` 로 다시 세우지
 * 않는다 (백엔드 #357: 소비 측이 `WARNING` 비교를 다시 쓰면 규칙이 두 곳으로 갈라진다).
 *
 * **특보가 있어도 점수 있는 권역이 하나도 없으면 예보 쪽이다.** 주의보가 떠 있는 날 예보까지
 * 못 받았다면 추천이 빈 이유는 예보이고, 그때 "경보가 발효 중" 이라고 말하면 거짓이 된다.
 * 점수 있는 권역이 있는데도 추천이 비었다면 남는 이유는 경보뿐이다.
 */
function noneReason(data: RegionalWeatherResponse): string {
  const anyScored = data.regions.some((region) => region.weatherScore !== null)

  return data.weatherWarning !== null && anyScored
    ? messages.home.regionNoneWarning
    : messages.home.regionNoneForecast
}

/**
 * 추천 문장 한 줄 (#638).
 *
 * **동점이 2곳 이상일 때만 갈린다.** 1곳이면 그것이 곧 단독 1위라 현행 문장 그대로다.
 *
 * **전부 동점이면 이름을 나열하지 않는다.** 다섯을 늘어놓아도 "고를 것이 없다" 는 뜻은
 * 같은데 줄만 길어진다.
 *
 * 이름 구분자는 ` · ` 다 — 이 저장소가 나열에 쓰는 기호다 (`goldenRunsJoin` 과 같다).
 */
function headline(recommended: CodeNameMetadata, tied: TiedTopRegions): string {
  if (tied.regions.length < 2) {
    return messages.home.regionRecommended.replace('{name}', recommended.name)
  }

  if (tied.isAll) return messages.home.regionTiedAll

  return messages.home.regionTied.replace(
    '{names}',
    tied.regions.map((item) => item.region.name).join(' · '),
  )
}

/** 권역 한 줄 — 이름 · 하늘과 기온 · 점수, 그 아래 점수 막대 */
function RegionRow({ item, recommended }: { item: RegionWeatherItem; recommended: boolean }) {
  const glyph = resolveWeatherGlyph(item.skyState, item.precipitationType)
  const temperature = regionTemperatureText(item.minTemperature, item.maxTemperature)
  const precipitation = item.maxPrecipitationProbability
  const score = item.weatherScore

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span className="text-body-1 w-20 shrink-0 font-semibold">
          {item.region.name}
          {recommended && <span className="sr-only"> {messages.home.regionRecommendedMark}</span>}
        </span>
        <span className="text-body-2 text-fg-muted flex min-w-0 flex-1 items-center justify-center gap-x-1.5 tabular-nums">
          {glyph !== null && <WeatherGlyph glyph={glyph} />}
          {temperature !== null && <span className="whitespace-nowrap">{temperature}</span>}
          {precipitation !== null && (
            <span className="whitespace-nowrap">
              {messages.home.regionPrecipitation.replace('{percent}', String(precipitation))}
            </span>
          )}
        </span>
        <span
          className={cn(
            'text-body-1 shrink-0 text-end font-semibold tabular-nums',
            score === null && 'text-body-2 text-fg-muted font-medium',
          )}
        >
          {score === null
            ? messages.home.regionScoreUnavailable
            : messages.home.regionScorePoint.replace('{score}', String(score))}
        </span>
      </div>
      {score !== null && (
        <span aria-hidden className="bg-border mt-2 block h-1 w-full overflow-hidden rounded-full">
          <span
            className={cn(
              'block h-full rounded-full',
              METRIC_FILL_TONE[suitabilityTone(levelOf(score))],
            )}
            style={{ width: `${scoreBarPercent(score)}%` }}
          />
        </span>
      )}
    </li>
  )
}

/**
 * 점수 → 적합도 등급 코드. 백엔드 `SuitabilityLevel.from` 의 경계와 같아야 한다 — **80 / 60**.
 *
 * 서버가 권역 항목에 등급 metadata 를 주지 않아 FE 가 색만 매핑한다. **문구는 만들지 않는다** —
 * 화면에 나가는 것은 점수 숫자뿐이고, 등급 이름을 지어내면 서버가 말하지 않은 것을 말하게 된다.
 */
function levelOf(score: number): string {
  if (score >= 80) return 'HIGH'
  if (score >= 60) return 'MEDIUM'
  return 'LOW'
}

/**
 * **스켈레톤도 같은 표면을 쓴다** (#428). 로딩과 완료가 다른 표면을 쓰면 데이터가
 * 도착하는 순간 카드가 생겼다 사라진 것처럼 보인다.
 *
 * **홈 `loading.tsx` 도 이것을 그린다** (#907) — 권역 비교는 클라이언트가 조회하므로
 * 폴백이 풀린 직후에도 이 골격이 서 있다. 두 벌로 두면 그 순간 카드 높이가 갈린다.
 *
 * **높이를 실화면에 맞춘다** (#963). 1024 이상에서 홈 소개 카드가 이 섹션 바로 아래 첫 화면
 * 안에 서므로, 골격과 실화면의 높이 차가 곧 그 카드의 밀림이다. 마지막 칸이 `h-24` 이던 동안
 * 골격 206 · 실화면 267(768 이상, 375 는 198 · 277)이라 데이터가 오면 카드가 61px 내려갔다.
 * `h-40` 으로 270 · 262 — 밀림 −3 · 15.
 *
 * **#1068 에서 실화면이 다시 달라졌다** — 칸이 `이름 · 점수 · 막대 · 날씨 두 줄` 이 되면서
 * 280(768 이상) · 268(390). `h-40` 이면 768 이상에서 카드가 10px 밀려 `h-42` 로 278 · 270
 * (밀림 2 · −2)이다. 칸 구성을 바꾸면 이 값을 다시 잰다.
 */
export function RegionalWeatherSkeleton({ className }: { className?: string | undefined } = {}) {
  return (
    <Surface className={cn(className)}>
      <div aria-hidden className="flex flex-col gap-3 px-6 md:px-0">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-72 w-full" />
      </div>
    </Surface>
  )
}
