import { describe, expect, it } from 'vitest'

import { messages } from '@/lib/messages'
import { companionPhrase, planOverviewLead, spokenBudget } from '@/lib/plan/overview-lead'
import { pet, planDetail, secondPet } from '@/test/fixtures/plan'

const TODAY = new Date('2026-09-01T00:00:00Z')

describe('spokenBudget', () => {
  it('만 원 단위로 떨어지면 만 원으로 읽는다', () => {
    expect(spokenBudget(400_000)).toBe('40만 원')
    expect(spokenBudget(10_000)).toBe('1만 원')
    expect(spokenBudget(12_340_000)).toBe('1,234만 원')
  })

  it('떨어지지 않거나 만 원 미만이면 자릿수를 버리지 않는다', () => {
    expect(spokenBudget(405_500)).toBe('405,500원')
    expect(spokenBudget(9_000)).toBe('9,000원')
    expect(spokenBudget(0)).toBe('0원')
  })
})

describe('companionPhrase — 동행견 한 마디', () => {
  const listed = (pets: (typeof pet)[], deletedCount = 0) =>
    companionPhrase({ kind: 'listed', pets, deletedCount })

  it('모르면 아무 말도 하지 않는다', () => {
    expect(companionPhrase({ kind: 'unknown' })).toBeNull()
  })

  it('동행이 없으면 그 사실을 말한다', () => {
    expect(companionPhrase({ kind: 'none' })).toBe(messages.plan.companionNone)
  })

  it('한 마리면 품종과 크기를 붙이고 조사는 이름 끝소리를 따른다', () => {
    expect(listed([pet])).toBe('몽실이(푸들, 소형견)와 함께')
    expect(listed([{ ...pet, name: '콩', breed: null }])).toBe('콩(소형견)과 함께')
  })

  it('여럿이면 이름만 부른다', () => {
    expect(listed([pet, secondPet])).toBe('몽실이, 초코와 함께')
  })

  it('지운 아이를 뒤에 덧붙이고, 남은 아이가 없으면 그것만 말한다', () => {
    expect(listed([pet], 1)).toBe(`몽실이(푸들, 소형견)와 함께, ${messages.plan.companionDeleted}`)
    expect(listed([], 1)).toBe(messages.plan.companionDeleted)
  })
})

describe('planOverviewLead — 제목 아래 한 줄', () => {
  const unknown = { kind: 'unknown' } as const

  it('날짜, 예산, 동행 순서로 읽는다', () => {
    expect(planOverviewLead(planDetail, { kind: 'none' }, TODAY)).toBe(
      `9월 12일(토) ~ 14일(월), ${messages.plan.budgetLabel} 40만 원. ${messages.plan.companionNone}`,
    )
  })

  it('예산이 없으면 예산을 말하지 않고, 동행을 모르면 날짜만 남는다', () => {
    expect(planOverviewLead({ ...planDetail, budget: null }, unknown, TODAY)).toBe(
      '9월 12일(토) ~ 14일(월)',
    )
  })

  it('올해가 아니면 연도를 붙인다', () => {
    expect(
      planOverviewLead(
        { startDate: '2027-01-02', endDate: '2027-01-04', budget: null },
        unknown,
        TODAY,
      ),
    ).toMatch(/^2027년 1월 2일/)
  })
})
