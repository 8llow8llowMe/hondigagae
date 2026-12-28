import { petNamesLabel } from '@/lib/ai-plan/pet-names'
import { messages } from '@/lib/messages'
import { spokenBudget } from '@/lib/plan/overview-lead'
import { spokenDateRange } from '@/lib/plan/spoken-date'
import { withCompanionParticle } from '@/lib/text/korean'
import type { AiPlanRequestSnapshot } from '@/types/ai-plan'

/** 앞으로 갈 여행이라 연도를 붙이지 않는다. 해를 넘기는 여행만 양쪽에 적는다 */
export function tripDates({
  startDate,
  endDate,
}: Pick<AiPlanRequestSnapshot, 'startDate' | 'endDate'>): string {
  return spokenDateRange(startDate, endDate, Number(startDate.slice(0, 4)))
}

/**
 * 초안 화면 제목 아래 한 줄. 조건을 잃었으면(`null`) 저장 여부만 말한다. 모르는 기간이나
 * 이름의 자리를 비운 채 구분자만 남기지 않는다.
 */
export function draftLead(
  snapshot: AiPlanRequestSnapshot | null,
  { committed }: { committed: boolean },
): string | null {
  // 담은 초안은 화면 제목이 이미 담았다고 말한다
  const saved = committed ? null : `${messages.aiPlan.previewNotSaved}.`
  if (snapshot === null) return saved

  const names = petNamesLabel(snapshot.pets)
  const trip = [
    tripDates(snapshot),
    names === '' ? null : `${withCompanionParticle(names)} 함께`,
    snapshot.budget === null
      ? null
      : `${messages.plan.budgetLabel} ${spokenBudget(snapshot.budget)}`,
  ].filter((part): part is string => part !== null)

  return [`${trip.join(', ')}.`, saved].filter((part) => part !== null).join(' ')
}
