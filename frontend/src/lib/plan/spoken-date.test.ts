import { describe, expect, it } from 'vitest'

import { spokenDateRange, spokenDay } from '@/lib/plan/spoken-date'

describe('spokenDateRange', () => {
  it.each([
    ['2026-09-12', '2026-09-14', '2026년 9월 12일(토) ~ 14일(월)'],
    ['2026-09-30', '2026-10-01', '2026년 9월 30일(수) ~ 10월 1일(목)'],
    ['2026-12-30', '2027-01-02', '2026년 12월 30일(수) ~ 2027년 1월 2일(토)'],
    ['2026-04-11', '2026-04-11', '2026년 4월 11일(토)'],
    ['nope', '2026-04-11', 'nope'],
  ])('%s ~ %s', (start, end, expected) => {
    expect(spokenDateRange(start, end)).toBe(expected)
  })

  it('올해 일정에서만 연도를 뗀다', () => {
    expect(spokenDateRange('2026-09-12', '2026-09-14', 2026)).toBe('9월 12일(토) ~ 14일(월)')
    expect(spokenDateRange('2027-01-16', '2027-01-18', 2026)).toBe('2027년 1월 16일(토) ~ 18일(월)')
  })

  it('없는 날짜는 null 이다', () => {
    expect(spokenDay('2026-02-30')).toBeNull()
  })
})
