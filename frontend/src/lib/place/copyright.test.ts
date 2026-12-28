import { describe, expect, it } from 'vitest'

import { messages } from '@/lib/messages'
import { copyrightLabel, forbidsDerivatives, photoFitClass } from '@/lib/place/copyright'

describe('copyrightLabel — cpyrhtDivCd 표시', () => {
  it('Type1 을 공공누리 제1유형으로 표시한다', () => {
    expect(copyrightLabel('Type1')).toBe(messages.place.detailCopyrightType1)
  })

  it('Type3 을 공공누리 제3유형으로 표시한다', () => {
    expect(copyrightLabel('Type3')).toBe(messages.place.detailCopyrightType3)
  })

  it('모르는 코드에서도 화면이 비지 않도록 기본 문구로 떨어진다', () => {
    expect(copyrightLabel('Type9')).toBe(messages.place.detailCopyrightUnknown)
  })

  it('값이 없으면 null 이다 — 출처 표기 줄 자체를 숨긴다', () => {
    expect(copyrightLabel(null)).toBeNull()
    expect(copyrightLabel('  ')).toBeNull()
  })
})

describe('변경 금지 사진 (#1544)', () => {
  it.each([
    ['Type1', false],
    ['Type2', false],
    ['Type3', true],
    ['Type4', true],
    [' Type3 ', true],
    ['Type9', false],
    ['', false],
    [null, false],
    [undefined, false],
  ])('%s → %s', (code, expected) => {
    expect(forbidsDerivatives(code)).toBe(expected)
  })

  it('금지면 전체를 넣고 덮이는 자리를 비운다. 아니면 지금처럼 칸을 채운다', () => {
    expect(photoFitClass('Type3', 'pt-16')).toBe('object-contain p-1 pt-16')
    expect(photoFitClass('Type1', 'pt-16')).toBe('object-cover')
    expect(photoFitClass(null)).toBe('object-cover')
    expect(photoFitClass(undefined)).toBe('object-cover')
  })
})
