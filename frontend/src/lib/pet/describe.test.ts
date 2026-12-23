import { describe, expect, it } from 'vitest'

import {
  describePet,
  petAgeText,
  petSummaryText,
  petTraitSentence,
  petWeightText,
} from '@/lib/pet/describe'
import type { Pet } from '@/types/pet'

const pet: Pet = {
  petId: '123456789012000001',
  name: '몽실이',
  breed: '말티즈',
  birthYm: '2017-05',
  age: 9,
  sizeType: { code: 'SMALL', name: '소형견', description: '체중 10kg 미만' },
  weightKg: null,
  profileImageUrl: null,
  representative: false,
  heatSensitive: false,
  coldSensitive: false,
  noiseSensitive: false,
  activityLevel: {
    code: 'MEDIUM',
    name: '보통',
    description: '일반적인 산책과 관광 일정을 소화합니다.',
  },
  walkPreferred: false,
  sociality: { code: 'HIGH', name: '높음', description: '다른 개나 사람과 잘 어울립니다.' },
}

describe('petAgeText — 나이 단위는 한 곳에서만 정한다', () => {
  /*
    **두 화면이 다른 낱말을 썼다.** 반려견 목록 행은 `6세`, 일정 만들기 폼은 `6살` 로
    같은 값을 다르게 불렀다 (dev 실데이터로 확인). 서버는 숫자(`age`)만 주므로 단위는
    전부 FE 문구다 — 그래서 조립 지점을 하나로 모은다.

    **`살` 로 통일한다.** 이 서비스의 어미는 해요체이고(`DESIGN.md` §1) `describePet` 의
    주석이 세 자리에서 `4살` 을 정본 예시로 들고 있다. `세` 는 이 톤에서 혼자 격식체다.
  */
  it('나이를 살 단위로 쓴다', () => {
    expect(petAgeText(6)).toBe('6살')
    expect(petAgeText(0)).toBe('1살 미만')
  })

  it('나이를 모르면 null 이다 — 호출부가 그 줄을 빼도록', () => {
    expect(petAgeText(null)).toBe(null)
  })
})

describe('describePet — 조각이 없으면 null 이다', () => {
  it('크기를 넣으면 세 조각이다', () => {
    expect(describePet(pet, { size: true })).toContain(pet.sizeType.name)
  })

  it('나이 조각은 petAgeText 와 같은 낱말을 쓴다', () => {
    const line = describePet(pet)

    expect(line).toContain(petAgeText(pet.age) as string)
  })

  it('조각이 하나도 없으면 빈 문자열이 아니라 null 이다', () => {
    expect(describePet({ ...pet, breed: null, age: null })).toBe(null)
  })
})

describe('petWeightText — 체중 한 조각 (#1430)', () => {
  it('kg 를 붙인다', () => {
    expect(petWeightText(3.5)).toBe('3.5kg')
    expect(petWeightText(12)).toBe('12kg')
  })

  it('모르면 null 이다 — 0kg 로 그리지 않는다', () => {
    expect(petWeightText(null)).toBeNull()
  })
})

describe('petSummaryText — 목록 행의 둘째 줄', () => {
  it('아는 값만 쉼표로 잇고 체중과 크기는 한 덩어리로 쓴다', () => {
    expect(petSummaryText({ ...pet, weightKg: 3.5 })).toBe('말티즈, 9살, 3.5kg 소형견')
  })

  it('활동량은 보통이 아닐 때만 말하고 사회성은 수정 화면에 맡긴다', () => {
    const summary = petSummaryText({
      ...pet,
      activityLevel: { code: 'HIGH', name: '높음', description: '' },
    })

    expect(summary).toContain('활동량 높음')
    expect(summary).not.toContain('사회성')
  })

  it('품종 · 나이 · 체중을 모르면 그 자리를 비우지 않고 뺀다', () => {
    expect(petSummaryText({ ...pet, breed: '', age: null })).toBe('소형견')
    expect(petSummaryText({ ...pet, breed: null, age: null })).not.toContain('kg')
  })
})

describe('petTraitSentence — 성향을 한 문장으로', () => {
  it('민감도와 산책을 이어 쓴다', () => {
    expect(
      petTraitSentence({ ...pet, heatSensitive: true, noiseSensitive: true, walkPreferred: true }),
    ).toBe('더위와 소음에 민감하고 산책을 좋아해요')
    expect(petTraitSentence({ ...pet, coldSensitive: true, walkPreferred: true })).toBe(
      '추위에 민감하고 산책을 좋아해요',
    )
  })

  it('셋 다 민감하면 앞의 둘은 쉼표로 잇는다', () => {
    expect(
      petTraitSentence({ ...pet, heatSensitive: true, coldSensitive: true, noiseSensitive: true }),
    ).toBe('더위, 추위와 소음에 민감해요')
  })

  it('산책만 좋아하면 그것만 말하고 해당이 없으면 null 이다', () => {
    expect(petTraitSentence({ ...pet, walkPreferred: true })).toBe('산책을 좋아해요')
    expect(petTraitSentence(pet)).toBeNull()
  })
})
