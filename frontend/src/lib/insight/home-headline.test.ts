import { describe, expect, it } from 'vitest'

import { homeHeadline, hourWord } from '@/lib/insight/home-headline'
import { messages } from '@/lib/messages'
import { walkHours, walkTimes } from '@/test/fixtures/walk-times'

const text = (data: Parameters<typeof homeHeadline>[0]) => homeHeadline(data).lines.join(' ')

describe('hourWord — 때를 붙인 시각', () => {
  it.each([
    [0, '새벽 12시'],
    [5, '새벽 5시'],
    [6, '오전 6시'],
    [11, '오전 11시'],
    [12, '오후 12시'],
    [17, '오후 5시'],
    [18, '저녁 6시'],
    [20, '저녁 8시'],
    [21, '밤 9시'],
    [23, '밤 11시'],
  ])('%i시 → %s', (hour, word) => {
    expect(hourWord(hour)).toBe(word)
  })
})

describe('homeHeadline — 데이터가 없을 때', () => {
  it('응답이 없으면 권하지도 막지도 않는다', () => {
    expect(homeHeadline(null)).toEqual({
      mood: 'unknown',
      lines: messages.home.headlineUnknown,
    })
  })

  it('남은 예보가 없으면 모름이다 — 늦은 밤의 빈 곡선', () => {
    expect(homeHeadline(walkTimes([])).mood).toBe('unknown')
  })

  it('상태 코드는 있는데 추천 구간이 없으면 모름이다', () => {
    const data = walkTimes(walkHours(18, ['SAFE']), null, 'SOMETHING_NEW')

    expect(homeHeadline(data).mood).toBe('unknown')
  })

  it('상태도 구간도 없으면 쉬라고 한다', () => {
    expect(homeHeadline(walkTimes(walkHours(18, ['DANGER']))).mood).toBe('rest')
  })
})

describe('homeHeadline — 쉬어야 하는 날', () => {
  it.each(['SUPPRESSED_BY_WARNING', 'ALL_HOURS_RISKY'])(
    '%s 는 곡선에 안전 칸이 있어도 쉬라고 한다',
    (status) => {
      const data = walkTimes(walkHours(18, ['SAFE', 'SAFE']), [18, 19], status)

      expect(homeHeadline(data)).toEqual({ mood: 'rest', lines: messages.home.headlineRest })
    },
  )

  it('경보 날은 남은 예보가 없어도 쉬라고 한다', () => {
    expect(homeHeadline(walkTimes([], null, 'SUPPRESSED_BY_WARNING')).mood).toBe('rest')
  })
})

describe('homeHeadline — 나갈 시각을 말하는 문장', () => {
  it('지금부터 좋고 중간에 끝나면 마지막 안전 칸의 다음 시각을 끝으로 말한다', () => {
    const data = walkTimes(walkHours(17, ['SAFE', 'SAFE', 'DANGER']), [17, 18])

    expect(text(data)).toBe('저녁 7시 전에 나가요')
  })

  it('지금부터 마지막 칸까지 좋으면 시각을 말하지 않는다', () => {
    const data = walkTimes(walkHours(18, ['SAFE', 'SAFE']), [18, 19])

    expect(homeHeadline(data)).toEqual({ mood: 'go', lines: messages.home.headlineNow })
  })

  it('23시 칸에서 끝나면 `24시 전` 이라고 하지 않는다', () => {
    const data = walkTimes(walkHours(22, ['SAFE', 'SAFE', 'DANGER']), [22, 23])

    expect(text(data)).toBe(messages.home.headlineNow.join(' '))
  })

  it('나중에 시작하면 시작 시각을 말하고 조사는 시각 줄에 붙는다', () => {
    const data = walkTimes(walkHours(16, ['DANGER', 'DANGER', 'SAFE', 'SAFE']), [18, 19])

    expect(homeHeadline(data)).toEqual({ mood: 'go', lines: ['저녁 6시부터', '나가요'] })
  })

  it('안전 칸이 하나도 없는 창은 낫다고만 한다', () => {
    const data = walkTimes(walkHours(17, ['DANGER', 'CAUTION', 'CAUTION']), [18, 19])

    expect(text(data)).toBe('저녁 6시쯤이 그나마 나아요')
  })

  it('창 안에 주의가 섞여도 긴 안전 구간을 말한다', () => {
    const data = walkTimes(walkHours(15, ['CAUTION', 'SAFE', 'CAUTION', 'SAFE', 'SAFE']), [16, 19])

    expect(text(data)).toBe('저녁 6시부터 나가요')
  })
})
