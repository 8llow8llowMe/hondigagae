import type { PlanEmergencyFacility, PlanEmergencyResponse } from '@/types/emergency'

export type NearestHospital = { facility: PlanEmergencyFacility; spotTitle: string }

const HOSPITAL = '동물병원'

/**
 * 그날 가는 곳들에서 가장 가까운 동물병원. 약국은 건너뛴다 — 급할 때 먼저 갈 곳이 아니다.
 * 거리가 같으면 먼저 들르는 곳의 것을 쓴다.
 */
export function nearestHospital(
  data: PlanEmergencyResponse | undefined,
  day: number,
): NearestHospital | null {
  const spots = data?.days.find((candidate) => candidate.day === day)?.spots ?? []
  let nearest: NearestHospital | null = null
  for (const spot of spots) {
    for (const facility of spot.facilities) {
      if (facility.typeName !== HOSPITAL) continue
      if (nearest === null || facility.distanceMeters < nearest.facility.distanceMeters) {
        nearest = { facility, spotTitle: spot.title }
      }
    }
  }
  return nearest
}
