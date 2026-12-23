import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { congestionRateSummary, splitDay } from '@/lib/insight/congestion'
import { walkSafetyTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { shortAddress } from '@/lib/place/address'
import { hoursHeadline } from '@/lib/place/hours'
import { indoorLabel, isOutdoorOnlyForPet } from '@/lib/place/indoor'
import { petSizeVerdict } from '@/lib/place/pet-size'
import { toPlainText } from '@/lib/place/text'
import { withCompanionParticle, withTopicParticle } from '@/lib/text/korean'
import { fillTemplate } from '@/lib/text/template'
import type {
  DailyCongestionItem,
  HourlyWalkSafetyItem,
  PlaceCongestionResponse,
  PlaceSuitabilityResponse,
  WalkSafetyResponse,
  WeatherWarningItem,
} from '@/types/insight'
import type { PlaceDetail } from '@/types/place'

/**
 * 장소 상세 첫 화면의 말 — "몽실이와 갈 수 있어요" 한 줄과 그 아래 근거 세 줄.
 *
 * 조립만 하는 순수 함수다. 서버가 준 이름(크기 · 유형)은 그대로 쓰고, 여기서 만드는 것은
 * 문장뿐이다.
 */

const copy = messages.place

/**
 * 갈 수 있는지 한 문장. **모르는 것을 된다고 말하지 않는다** — 동반 정보가 없으면 정보가
 * 없다고 적는다. 크기가 맞지 않으면 동반 가능인 곳이어도 어렵다고 말한다.
 */
export function placeSayLine(
  place: Pick<PlaceDetail, 'petAllowanceType' | 'petInfo'>,
  petName: string | null,
  petSizeCode: string | null,
): string {
  const allowance = place.petAllowanceType.code
  const who = petName ?? copy.saySomeone

  // 모르는 코드를 갈 수 있다고 단정하지 않는다
  if (allowance !== 'NOT_ALLOWED' && allowance !== 'ALLOWED' && allowance !== 'PARTIALLY_ALLOWED') {
    return copy.sayUnknown
  }
  if (allowance === 'NOT_ALLOWED') {
    return fillTemplate(copy.sayBlocked, { who: withCompanionParticle(who) })
  }
  if (
    petName !== null &&
    place.petInfo !== null &&
    petSizeVerdict(place.petInfo.allowedPetSize.code, petSizeCode) === 'blocked'
  ) {
    return fillTemplate(copy.saySizeBlocked, { who: withTopicParticle(petName) })
  }
  return fillTemplate(copy.sayAllowed, { who: withCompanionParticle(who) })
}

/**
 * "여행 적합 82점. 지금은 걷기 좋고 19시부터 주의가 필요해요."
 *
 * 점수는 반려견 기준으로 계산한 값이라 고른 반려견이 있을 때만 쓴다. 시간대 정보가 있으면
 * 처음 바뀌는 때까지 이어 말한다. 말할 것이 하나도 없으면 `null` 이다.
 */
export function placeLeadLine({
  suitability,
  walk,
  hourly,
  petName,
  trip,
}: {
  suitability: PlaceSuitabilityResponse | null
  walk: WalkSafetyResponse | null
  hourly: readonly HourlyWalkSafetyItem[]
  petName: string | null
  trip: boolean
}): string | null {
  const score =
    petName === null || suitability === null
      ? null
      : suitability.score === null
        ? `${suitability.suitabilityLevel.name}.`
        : fillTemplate(copy.leadScore, { score: String(suitability.score) })
  const parts = [score, walkSentence(walk, trip ? [] : hourly, trip)].filter(
    (part): part is string => part !== null,
  )
  return parts.length === 0 ? null : parts.join(' ')
}

function walkSentence(
  walk: WalkSafetyResponse | null,
  hourly: readonly HourlyWalkSafetyItem[],
  trip: boolean,
): string | null {
  if (walk === null) return null
  const now = WALK_PHRASE[walkSafetyTone(walk.walkSafetyLevel.code)]
  if (now === undefined) return null
  const when = trip ? copy.leadTrip : copy.leadNow

  const change = hourly.find((hour) => hour.walkSafetyLevel.code !== walk.walkSafetyLevel.code)
  const next =
    change === undefined ? undefined : WALK_PHRASE[walkSafetyTone(change.walkSafetyLevel.code)]
  if (change === undefined || next === undefined) return `${when} ${now.end}`

  return `${when} ${now.join} ${fillTemplate(copy.leadFrom, {
    hour: String(Number.parseInt(change.at.slice(11, 13), 10)),
  })} ${next.end}`
}

type WalkPhrase = { end: string; join: string }
const WALK_PHRASE: Partial<Record<ReturnType<typeof walkSafetyTone>, WalkPhrase>> = {
  high: { end: copy.walkGood, join: copy.walkGoodJoin },
  mid: { end: copy.walkCaution, join: copy.walkCautionJoin },
  critical: { end: copy.walkDanger, join: copy.walkDangerJoin },
}

export type PlaceFact = { title: string; note: string | null }

/** 발바닥 줄 — 크기 · 목줄과 갈 수 있는 구역 */
export function petFact(place: Pick<PlaceDetail, 'petAllowanceType' | 'petInfo'>): PlaceFact {
  const info = place.petInfo
  if (info === null) {
    return place.petAllowanceType.code === 'UNKNOWN'
      ? { title: copy.petAllowanceUnknown, note: copy.factAskBeforeVisit }
      : { title: place.petAllowanceType.name, note: copy.factAskBeforeVisit }
  }
  const allowance = place.petAllowanceType
  const title = [
    // '동반 가능' 은 바로 위 결론 줄이 말한다. 부분 동반처럼 조건이 붙는 등급은 서버 이름을 남긴다
    allowance.code === 'ALLOWED' || allowance.code === 'UNKNOWN' ? null : allowance.name,
    info.allowedPetSize.name,
    info.leashRequired ? copy.factLeash : null,
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(', ')
  return { title, note: info.allowanceScope.description ?? info.allowanceScope.name }
}

/** 시계 줄 — 여는 때와 주차. 아래에는 덜 붐비는 날을 붙인다 */
export function hoursFact(
  place: Pick<PlaceDetail, 'intro'>,
  congestion: PlaceCongestionResponse | null,
): PlaceFact | null {
  const intro = place.intro
  const hours = hoursHeadline(intro?.useTime ?? null)
  const parking = canPark(intro?.parking ?? null)
  const least = leastCrowdedLine(congestion?.leastCrowded ?? null)

  const title =
    intro?.open24 === true
      ? parking
        ? copy.factAlwaysOpenParking
        : copy.factAlwaysOpen
      : intro?.openNow === true
        ? parking
          ? copy.factOpenNowParking
          : copy.factOpenNow
        : intro?.openNow === false
          ? copy.factClosedNow
          : (hours ?? (parking ? copy.factParking : null))

  if (title === null) return least === null ? null : { title: least, note: null }
  // 문장으로 바꿔 말했으면 원래 시간표를 아래에 남긴다. 24시간인 곳은 되풀이가 된다
  const schedule = title === hours || intro?.open24 === true ? null : hours
  const note = [schedule, least].filter((part): part is string => part !== null).join(', ')
  return { title, note: note === '' ? null : note }
}

/**
 * 핀 줄 — 줄인 주소와 유형 · 실내 여부.
 *
 * 제한사항이 '야외만' 인 곳은 `야외` 라고 하지 않는다. 실내 박물관이 야외로 분류된 것처럼
 * 읽히기 때문이다 (#1513).
 */
export function locationFact(
  place: Pick<PlaceDetail, 'addr1' | 'contentType' | 'indoor' | 'petRestriction'>,
): PlaceFact {
  const area = isOutdoorOnlyForPet(place.petRestriction)
    ? copy.petOutdoorOnly
    : (indoorLabel(place.indoor) ?? copy.rowIndoorUnknown)
  const kind = `${place.contentType.name}, ${area}`
  const address = shortAddress(place.addr1)
  return address === null ? { title: kind, note: null } : { title: address, note: kind }
}

/** 원천의 주차 칸은 자유 글이다. 되는 것이 분명할 때만 참으로 본다 */
export function canPark(parking: string | null): boolean {
  const text = toPlainText(parking)
  if (text === null) return false
  return /가능|있음|무료|유료/.test(text) && !/불가|없음/.test(text)
}

export function dayText(date: string): string | null {
  const parts = splitDay(date)
  return parts === null ? null : fillTemplate(copy.detailCongestionLeastDay, parts)
}

function leastCrowdedLine(item: DailyCongestionItem | null): string | null {
  const day = item === null ? null : dayText(item.date)
  return day === null ? null : fillTemplate(copy.factLeastCrowded, { day })
}

/** "9월 1일(화)이 가장 한산해요. 집중률 40, 이 기간 평균보다 24 낮아요." */
export function congestionSayLine(
  item: DailyCongestionItem,
  items: DailyCongestionItem[],
): string | null {
  const day = dayText(item.date)
  if (day === null) return null
  const head = fillTemplate(copy.congestionSay, { day })
  if (item.concentrationRate === null) return head

  const { rate, belowAverage } = congestionRateSummary(item.concentrationRate, items)
  const tail =
    belowAverage === null
      ? fillTemplate(copy.congestionSayRate, { rate: String(rate) })
      : fillTemplate(copy.congestionSayCompare, {
          rate: String(rate),
          below: String(belowAverage),
        })
  return `${head} ${tail}`
}

/**
 * 사진 아래 띠의 글 — "제주시 체감 11℃, 비 60%". 특보가 있으면 그 이름이 맨 앞이다.
 */
export function placeDayLabel({
  addr1,
  walk,
  hourly,
  warning,
}: {
  addr1: string | null
  walk: WalkSafetyResponse | null
  hourly: readonly HourlyWalkSafetyItem[]
  warning: WeatherWarningItem | null
}): string {
  const region = shortAddress(addr1)?.split(' ')[0] ?? copy.dayLineHere
  const feelsLike = formatStandaloneCelsius(walk?.feelsLikeCelsius ?? null)
  const rain = hourly[0]?.precipitationProbability ?? null

  const weather = [
    feelsLike === null ? region : fillTemplate(copy.dayLineFeelsLike, { region, feelsLike }),
    rain === null ? null : fillTemplate(copy.dayLineRain, { rain: String(rain) }),
  ].filter((part): part is string => part !== null)

  const alert = warning === null ? [] : [`${warning.type.name} ${warning.level.name}`]
  return [...alert, ...weather].join(', ')
}
