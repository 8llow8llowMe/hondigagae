'use client'

import { ErrorState } from '@/components/error-state'
import { ReasonList } from '@/components/reason-list'
import { PlanDayVerdictSkeleton } from '@/features/plan/plan-detail-skeleton'
import { messages } from '@/lib/messages'
import { dayVerdictText } from '@/lib/plan/day-verdict-text'
import {
  NO_PLACE_ITEM_REASON_CODE,
  PAST_DATE_REASON_CODE,
  type PlanDayWeatherItem,
} from '@/types/plan'

/**
 * 하루 판정을 풀어 쓴 문장. 등급 자체는 일차 제목 줄 오른쪽에 점 배지로 서므로 여기서는
 * 되풀이하지 않는다. 나머지 근거는 접어 두고 펴서 본다.
 */
export function PlanDayVerdict({
  verdict,
  petConditionApplied,
  basisPetName,
  failed,
  pending = false,
  onRetry,
  dayHasItems,
}: {
  verdict: PlanDayWeatherItem | undefined
  petConditionApplied: boolean
  basisPetName: string | null
  failed: boolean
  pending?: boolean
  onRetry: () => void
  dayHasItems: boolean
}) {
  if (failed) {
    return (
      <ErrorState
        title={messages.plan.verdictErrorTitle}
        onRetry={onRetry}
        inset="card"
        headingLevel={3}
        className="px-0 py-4 md:px-0"
      />
    )
  }
  if (verdict === undefined) return pending ? <PlanDayVerdictSkeleton /> : null

  if (verdict.score === null || verdict.suitabilityLevel === null) {
    const sentence = unavailableSentence(verdict, dayHasItems)
    if (sentence === null) return null
    return <p className="text-body-1 text-fg-muted mt-1 break-keep">{sentence}</p>
  }

  const { sentences, more } = dayVerdictText(verdict, { petConditionApplied, basisPetName })
  return (
    <div className="mt-1">
      {sentences.length > 0 && (
        <p className="text-body-1 text-fg-muted break-keep">{sentences.join(' ')}</p>
      )}
      {more.length > 0 && (
        <details className="group">
          <summary className="text-body-2 text-fg focus-visible:ring-brand-500 inline-flex min-h-11 cursor-pointer list-none items-center rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            {messages.plan.verdictMoreReasons}
          </summary>
          <ReasonList informationalLayout="grouped" reasons={more} className="pb-2" />
        </details>
      )}
    </div>
  )
}

/** 판정 자리에 아무것도 서지 않는지. 브리핑이 빈 절을 만들지 않으려고 묻는다 */
export function planDayVerdictIsBlank(verdict: PlanDayWeatherItem, dayHasItems: boolean): boolean {
  if (verdict.score !== null && verdict.suitabilityLevel !== null) return false
  return unavailableSentence(verdict, dayHasItems) === null
}

function unavailableSentence(verdict: PlanDayWeatherItem, dayHasItems: boolean): string | null {
  switch (verdict.unavailableReasonCode) {
    case NO_PLACE_ITEM_REASON_CODE:
      // 빈 날은 아래 `담은 곳이 없어요` 가 같은 말을 한다. 이동 · 휴식만 있는 날에만 말한다
      return dayHasItems ? verdict.unavailableReason : null
    case PAST_DATE_REASON_CODE:
      return messages.plan.verdictPastDate
    default:
      return verdict.unavailableReason
  }
}
