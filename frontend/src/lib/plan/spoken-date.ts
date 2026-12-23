import { weekdayOf } from '@/lib/date/day'

/**
 * 일정 화면의 날짜 표기 — `9월 12일(토)`, `9월 12일(토) ~ 14일(월)`.
 *
 * 같은 달이면 뒤쪽 월을, 같은 해면 뒤쪽 연도를 되풀이하지 않는다. 앞쪽 연도는 지난해·내년
 * 일정까지 가리키는 목록에서 쓰고, 한 일정을 보고 있는 상세에서는 올해면 뗀다.
 */
export function spokenDay(date: string): string | null {
  const weekday = weekdayOf(date)
  if (weekday === null) return null
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일(${weekday})`
}

export function spokenDateRange(startDate: string, endDate: string, omitYear?: number): string {
  const start = spokenDay(startDate)
  if (start === null) return startDate

  const startYear = startDate.slice(0, 4)
  const endYear = endDate.slice(0, 4)
  const bare = omitYear !== undefined && startYear === String(omitYear) && endYear === startYear
  const head = bare ? start : `${startYear}년 ${start}`

  const end = spokenDay(endDate)
  if (startDate === endDate || end === null) return head
  if (startYear !== endYear) return `${head} ~ ${endYear}년 ${end}`
  if (startDate.slice(5, 7) !== endDate.slice(5, 7)) return `${head} ~ ${end}`
  return `${head} ~ ${end.slice(end.indexOf('월') + 2)}`
}
