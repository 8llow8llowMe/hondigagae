import { closingMinutes, summarizeTodayHours } from '@/lib/emergency/operating-hours'
import type { NearbyFacilityItem } from '@/types/emergency'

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
