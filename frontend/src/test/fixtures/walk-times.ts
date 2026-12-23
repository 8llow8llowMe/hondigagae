/**
 * 시간대별 산책 판정 fixture.
 *
 * 모양은 `src/types/insight.ts`(Swagger `WalkTimesResponse`)를 따른다. **실측 응답이 아니라
 * 경계값을 만들기 위한 조립 도우미**다 (2026-12-23 작성).
 */
import type { HourlyWalkSafetyItem, WalkTimesResponse } from '@/types/insight'

export const WALK_LEVEL_NAME = {
  SAFE: '안전',
  CAUTION: '주의',
  DANGER: '위험',
  UNKNOWN: '판단 근거 부족',
} as const

export type WalkLevelCode = keyof typeof WALK_LEVEL_NAME

export function walkHour(hour: number, code: WalkLevelCode): HourlyWalkSafetyItem {
  return {
    at: `2026-09-13T${String(hour).padStart(2, '0')}:00:00`,
    walkSafetyLevel: {
      code,
      name: WALK_LEVEL_NAME[code],
      description: null,
      scoreDescription: null,
    },
    temperature: 26,
    estimatedPavementCelsius: 41.2,
    precipitationProbability: null,
  }
}

/** `from` 시부터 코드 순서대로 한 시간씩 */
export function walkHours(from: number, codes: WalkLevelCode[]): HourlyWalkSafetyItem[] {
  return codes.map((code, index) => walkHour(from + index, code))
}

/** 추천 구간은 시(hour)로 준다. nullable 필드의 기본은 `null` 이다 */
export function walkTimes(
  hourly: HourlyWalkSafetyItem[],
  golden: [number, number] | null = null,
  status: string | null = null,
): WalkTimesResponse {
  const at = (hour: number) => `2026-09-13T${String(hour).padStart(2, '0')}:00:00`

  return {
    from: hourly[0]?.at ?? '2026-09-13T23:00:00',
    hourly,
    forecastCoverage: null,
    goldenStart: golden === null ? null : at(golden[0]),
    goldenEnd: golden === null ? null : at(golden[1]),
    goldenLevel: null,
    goldenWindowStatus:
      status === null
        ? null
        : { code: status, name: '제주특별자치도 산책 판정 상태', description: null },
    weatherWarning: null,
  } as unknown as WalkTimesResponse
}
