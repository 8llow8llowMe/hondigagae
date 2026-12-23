import Link from 'next/link'

import { Button, ButtonLink } from '@/components/button'
import { ChevronRightIcon } from '@/components/icons'
import {
  AiPlanJobCondition,
  AiPlanStage,
  AiPlanStageActions,
} from '@/features/ai-plan/ai-plan-job-frame'
import { messages } from '@/lib/messages'

export type AiPlanFailedProps = {
  title?: string
  /** 서버가 준 사유. 없으면 우리 문구로 대신한다 */
  errorMessage: string | null
  /** 사유에 덧붙이는 다음 행동 단서 */
  hint?: string | null
  conditionSummary: string | null
  /** 조건을 잃었으면 `null` — 누를 수 없는 버튼을 그리지 않는다 */
  onRetry: (() => void) | null
  retrying: boolean
  changeHref: string
  /** 하루만 다시 만드는 흐름에는 직접 만들기 갈래가 없다 */
  manualHref?: string | null
}

/**
 * 만들기 실패. 작업 실패는 HTTP 200 + `FAILED` 로 온다 (`api-integration-guide.md`).
 * 다시 시도가 같은 조건 그대로라는 것을 보이도록 조건을 버튼 위에 남긴다.
 */
export function AiPlanFailed({
  title = messages.aiPlan.failedTitle,
  errorMessage,
  conditionSummary,
  onRetry,
  retrying,
  changeHref,
  manualHref = '/plans/new',
  hint = null,
}: AiPlanFailedProps) {
  return (
    <AiPlanStage
      pose="tilt"
      title={title}
      lead={
        <>
          <p>{errorMessage ?? messages.aiPlan.failedFallback}</p>
          {hint !== null && <p>{hint}</p>}
        </>
      }
    >
      <AiPlanJobCondition
        label={messages.aiPlan.jobConditionKeptLabel}
        summary={conditionSummary}
      />
      <AiPlanStageActions>
        {onRetry !== null && (
          <Button size="lg" onClick={onRetry} loading={retrying}>
            {messages.aiPlan.failedRetry}
          </Button>
        )}
        <ButtonLink href={changeHref} variant="secondary" size="lg">
          {messages.aiPlan.failedChange}
        </ButtonLink>
        {manualHref !== null && (
          <Link
            href={manualHref}
            className="text-body-2 text-fg focus-visible:ring-brand-500 inline-flex h-11 items-center justify-center gap-1 rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            {messages.aiPlan.failedManual}
            <ChevronRightIcon size={16} aria-hidden />
          </Link>
        )}
      </AiPlanStageActions>
    </AiPlanStage>
  )
}
