import { describe, expect, it } from 'vitest'

import { spokenDuration, spokenLevels, spokenRoute } from '@/lib/walk-course/spoken'

describe('spokenRoute', () => {
  it('출발지와 도착지를 말로 푼다', () => {
    expect(spokenRoute('시흥리정류장-광치기해변')).toBe('시흥리정류장에서 광치기해변까지')
  })

  it('같은 곳으로 돌아오면 돌아온다고 말한다', () => {
    expect(spokenRoute('가파도상동포구-가파도상동포구')).toBe('가파도상동포구에서 출발해 돌아와요')
  })

  it.each(['가-나-다', '가파도', '-나', '가-'])('어디서 갈리는지 모르면 그대로 둔다: %s', (raw) => {
    expect(spokenRoute(raw)).toBe(raw)
  })
})

describe('spokenDuration', () => {
  it('미정이면 무엇이 미정인지 적는다', () => {
    expect(spokenDuration('미정')).toBe('시간 미정')
    expect(spokenDuration('4~5시간')).toBe('4~5시간')
  })
})

describe('spokenLevels', () => {
  it.each([
    ['보통, 높음', '보통이거나 높은'],
    ['낮음, 보통, 높음', '낮거나 보통이거나 높은'],
    ['높음', '높은'],
    ['보통, 매우 높음', '보통, 매우 높음인'],
  ])('%s', (raw, expected) => {
    expect(spokenLevels(raw)).toBe(expected)
  })
})
