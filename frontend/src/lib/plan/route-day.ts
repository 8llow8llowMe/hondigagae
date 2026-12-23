/** `?day=` 을 이 여행의 일차로 좁힌다. 없거나 범위를 벗어나면 첫날이다 */
export function clampRouteDay(raw: string | null, totalDays: number): number {
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > totalDays) return 1
  return parsed
}
