import { describe, expect, it } from 'vitest'

import { clampRouteDay } from '@/lib/plan/route-day'

describe('clampRouteDay — ?day= 을 일차로 좁힌다', () => {
  it('범위 안의 일차는 그대로다 — 처음과 끝을 포함한다', () => {
    expect(clampRouteDay('1', 3)).toBe(1)
    expect(clampRouteDay('2', 3)).toBe(2)
    expect(clampRouteDay('3', 3)).toBe(3)
  })

  it.each([null, '', '0', '-1', '4', '1.5', 'abc', 'Infinity'])(
    '없거나 쓸 수 없는 값(%s)은 첫날이다',
    (raw) => {
      expect(clampRouteDay(raw, 3)).toBe(1)
    },
  )
})
