import { applyFilters } from '@/features/emergency/facility-filters'
import {
  closingMinutes,
  openingMinutes,
  summarizeTodayHours,
} from '@/lib/emergency/operating-hours'
import type { FacilityFilters, NearbyFacilityItem } from '@/types/emergency'

/**
 * 목록을 무슨 순으로 세우나.
 *
 * - `near` 서버가 준 거리순 그대로. 내 위치나 직접 고른 자리를 기준으로 셀 때다.
 * - `late` 늦게 닫는 순. 위치를 못 받아 제주 중심에서 찾은 날에는 거리순이 뜻을 갖지 못한다.
 *   지금 문 연 곳만 볼 때는 오래 열려 있는 곳이 먼저다.
 */
export type FacilityOrder = 'near' | 'late'

export function facilityOrder(showDistance: boolean, openNowOnly: boolean): FacilityOrder {
  return !showDistance && openNowOnly ? 'late' : 'near'
}

/** 닫는 시각을 모르는 곳은 뒤로 보내고, 같은 시각이면 받은 순서를 지킨다 */
export function orderFacilities(
  facilities: readonly NearbyFacilityItem[],
  order: FacilityOrder,
  now: Date,
): NearbyFacilityItem[] {
  if (order === 'near') return [...facilities]

  return facilities
    .map((facility, index) => ({ facility, index, closing: closingOf(facility, now) }))
    .sort((a, b) => (a.closing === b.closing ? a.index - b.index : b.closing - a.closing))
    .map((entry) => entry.facility)
}

function closingOf(facility: NearbyFacilityItem, now: Date): number {
  if (facility.open24 && facility.openNow === true) return Number.POSITIVE_INFINITY
  const today = summarizeTodayHours(facility, now)
  return (today === null ? null : closingMinutes(today)) ?? -1
}

/**
 * 맨 앞에 크게 세울 한 곳 — 지금 문 연 곳 가운데 첫 번째다. 문 연 곳이 없으면 세우지 않는다.
 * 닫힌 병원을 큰 전화 버튼과 함께 올리면 급한 사람이 헛걸음한다.
 */
export function pickFeatured(ordered: readonly NearbyFacilityItem[]): NearbyFacilityItem | null {
  return ordered.find((facility) => facility.openNow === true) ?? null
}

/** 문 연 곳이 이만큼 이하면 다음에 열 곳을 함께 보여 준다 */
export const FEW_OPEN = 5

export type LaterFacilities = {
  /** `opening` 이 오늘 여는 곳인지 내일 여는 곳인지. 빈 배열이면 뜻이 없다 */
  day: 'today' | 'tomorrow'
  /** 여는 시각이 빠른 순 */
  opening: NearbyFacilityItem[]
  /** 진료시간이 등록되지 않은 곳. 닫힌 것이 아니라 모르는 것이다 */
  unknown: NearbyFacilityItem[]
}

/**
 * 문 연 곳이 적은 시간에 이어서 보여 줄 곳 (#1547).
 *
 * `지금 진료 중` 만 걸었을 때 이른 아침이면 한두 곳만 남아 화면이 고장 난 것처럼 비었다. 오늘 열 곳이
 * 하나라도 있으면 오늘만, 없으면 내일 여는 곳을 준다. 여는 시각을 읽지 못한 곳은 넣지 않는다 —
 * `summarizeTodayHours` 가 침묵한 것을 여기서 추측하지 않는다.
 */
export function laterFacilities(
  facilities: readonly NearbyFacilityItem[],
  filters: FacilityFilters,
  now: Date,
): LaterFacilities | null {
  if (!filters.openNowOnly || filters.open24Only) return null

  const candidates = applyFilters(facilities, { ...filters, openNowOnly: false })
  if (candidates.filter((facility) => facility.openNow === true).length > FEW_OPEN) return null

  const scheduled = candidates.flatMap((facility, index) => {
    const hours = facility.openNow === false ? summarizeTodayHours(facility, now) : null
    if (hours?.kind !== 'opensAt') return []
    const at = openingMinutes(hours)
    return at === null ? [] : [{ facility, index, dayOffset: hours.dayOffset, at }]
  })
  const openingOn = (dayOffset: number) =>
    scheduled
      .filter((entry) => entry.dayOffset === dayOffset)
      .sort((a, b) => a.at - b.at || a.index - b.index)
      .map((entry) => entry.facility)

  const today = openingOn(0)
  const opening = today.length > 0 ? today : openingOn(1)
  const unknown = candidates.filter((facility) => facility.openNow === null)
  if (opening.length === 0 && unknown.length === 0) return null

  return { day: today.length > 0 ? 'today' : 'tomorrow', opening, unknown }
}
