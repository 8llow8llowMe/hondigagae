import { describe, expect, it } from 'vitest'

import { draftLead, tripDates } from '@/lib/ai-plan/draft-lead'
import { messages } from '@/lib/messages'
import { spokenBudget } from '@/lib/plan/overview-lead'
import { spokenDateRange } from '@/lib/plan/spoken-date'
import { aiPlanSnapshot } from '@/test/fixtures/ai-plan'

const NOT_SAVED = `${messages.aiPlan.previewNotSaved}.`
const BUDGET = `${messages.plan.budgetLabel} ${spokenBudget(300_000)}`

describe('tripDates — 초안 제목 아래 기간', () => {
  it('같은 해 여행에는 연도를 붙이지 않는다', () => {
    const dates = tripDates(aiPlanSnapshot)

    expect(dates).toBe(spokenDateRange('2026-09-12', '2026-09-14', 2026))
    expect(dates).not.toContain('2026')
    expect(dates).toContain('9월 12일')
  })

  it('해를 넘기는 여행은 뒤쪽에 연도를 적는다', () => {
    const dates = tripDates({ startDate: '2026-12-30', endDate: '2027-01-02' })

    expect(dates).toContain('2027')
  })
})

describe('draftLead — 초안 화면 제목 아래 한 줄', () => {
  it('기간 · 동행 · 예산 · 저장 전임을 한 줄로 말한다', () => {
    expect(draftLead(aiPlanSnapshot, { committed: false })).toBe(
      `${tripDates(aiPlanSnapshot)}, 몽실이와 함께, ${BUDGET}. ${NOT_SAVED}`,
    )
  })

  /* 담은 뒤 "아직 저장되지 않았어요" 라고 하면 사용자는 다시 담는다 (#1041) */
  it('담은 초안이면 저장 전이라고 말하지 않는다', () => {
    const lead = draftLead(aiPlanSnapshot, { committed: true })

    expect(lead).not.toContain(messages.aiPlan.previewNotSaved)
    expect(lead).toBe(`${tripDates(aiPlanSnapshot)}, 몽실이와 함께, ${BUDGET}.`)
  })

  it('예산을 정하지 않았으면 예산 조각이 없다', () => {
    const lead = draftLead({ ...aiPlanSnapshot, budget: null }, { committed: false })

    expect(lead).toBe(`${tripDates(aiPlanSnapshot)}, 몽실이와 함께. ${NOT_SAVED}`)
  })

  it('받침 없는 이름에는 `와`, 받침 있는 이름에는 `과` 를 붙인다', () => {
    const named = (name: string) =>
      draftLead({ ...aiPlanSnapshot, pets: [{ petId: '1', name }] }, { committed: true })

    expect(named('초코')).toContain('초코와 함께')
    expect(named('별')).toContain('별과 함께')
  })

  it('이름을 모르면 빈 자리를 남기지 않는다', () => {
    const lead = draftLead({ ...aiPlanSnapshot, pets: [] }, { committed: false })

    expect(lead).toBe(`${tripDates(aiPlanSnapshot)}, ${BUDGET}. ${NOT_SAVED}`)
    expect(lead).not.toContain('함께')
  })

  it('조건을 잃었으면 저장 여부만 말한다', () => {
    expect(draftLead(null, { committed: false })).toBe(NOT_SAVED)
  })

  it('조건도 없고 담은 초안이면 줄이 없다', () => {
    expect(draftLead(null, { committed: true })).toBeNull()
  })
})
