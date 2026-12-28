import { describe, expect, it } from 'vitest'

import { messages } from '@/lib/messages'
import { indoorLabel, isOutdoorOnlyForPet } from '@/lib/place/indoor'

/**
 * 실내 여부 낱말 — 이슈 #112.
 *
 * 규칙은 하나뿐이지만 그 하나가 자주 깨진다. `indoor` 는 `Boolean` 이라 `null` 이 오고,
 * `?? false` 나 `!indoor` 로 다루면 화면이 "야외" 라고 단정한다.
 */
describe('indoorLabel', () => {
  it('true 면 실내다', () => {
    expect(indoorLabel(true)).toBe(messages.place.rowIndoor)
  })

  it('false 면 야외다', () => {
    expect(indoorLabel(false)).toBe(messages.place.rowOutdoor)
  })

  it('null 은 야외가 아니라 낱말 없음이다 — "정보 없음" 과 "실외" 는 다르다', () => {
    expect(indoorLabel(null)).toBeNull()
    expect(indoorLabel(null)).not.toBe(messages.place.rowOutdoor)
  })
})

describe('isOutdoorOnlyForPet — 제한사항 원문이 야외만이라고 적은 곳 (#1513)', () => {
  it.each([
    ['야외만 반려동물 동반 가능', true],
    ['야외만 동반 가능, 목줄, 배변봉투, 대형견 입마개', true],
    ['목줄, 배변봉투', false],
    ['야외 테라스 목줄 착용', false],
    ['', false],
    [null, false],
    [undefined, false],
  ])('%s → %s', (restriction, expected) => {
    expect(isOutdoorOnlyForPet(restriction)).toBe(expected)
  })
})
