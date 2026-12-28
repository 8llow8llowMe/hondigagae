import { messages } from '@/lib/messages'
import { deletedCompanionLabel, type PlanCompanions } from '@/lib/plan/companion-pets'
import { spokenDateRange } from '@/lib/plan/spoken-date'
import { withCompanionParticle } from '@/lib/text/korean'
import type { PlanDetail } from '@/types/plan'

const MAN = 10_000

/** `400000` → `40만 원`. 만 원 단위로 떨어지지 않으면 자릿수를 버리지 않고 그대로 읽는다 */
export function spokenBudget(amount: number): string {
  if (amount >= MAN && amount % MAN === 0) return `${(amount / MAN).toLocaleString('ko-KR')}만 원`
  return `${amount.toLocaleString('ko-KR')}원`
}

/**
 * 동행견 한 마디. 한 마리면 품종 · 크기를 괄호로 붙이고 여럿이면 이름만 부른다.
 * 조사는 괄호가 아니라 이름 끝소리를 따른다 — `초코(대형견)와`.
 */
export function companionPhrase(companions: PlanCompanions): string | null {
  if (companions.kind === 'unknown') return null
  if (companions.kind === 'none') return messages.plan.companionNone

  const { pets } = companions
  const deleted = deletedCompanionLabel(companions.deletedCount)
  if (pets.length === 0) return deleted

  const last = pets.at(-1)
  if (last === undefined) return deleted
  const particle = withCompanionParticle(last.name).slice(last.name.length)
  const traits =
    pets.length === 1
      ? [last.breed, last.sizeType.name].filter(
          (part): part is string => part !== null && part.length > 0,
        )
      : []
  const names = pets.map((pet) => pet.name).join(', ')
  const together = `${names}${traits.length === 0 ? '' : `(${traits.join(', ')})`}${particle} 함께`
  return deleted === null ? together : `${together}, ${deleted}`
}

/** 제목 아래 한 줄: 날짜와 예산, 그리고 누구와 가는지 */
export function planOverviewLead(
  plan: Pick<PlanDetail, 'startDate' | 'endDate' | 'budget'>,
  companions: PlanCompanions,
  today: Date,
): string {
  const range = spokenDateRange(plan.startDate, plan.endDate, today.getFullYear())
  const trip =
    plan.budget === null
      ? range
      : `${range}, ${messages.plan.budgetLabel} ${spokenBudget(plan.budget)}`
  const companion = companionPhrase(companions)
  return companion === null ? trip : `${trip}. ${companion}`
}
