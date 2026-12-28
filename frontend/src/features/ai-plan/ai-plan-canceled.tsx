import { Button, ButtonLink } from '@/components/button'
import {
  AiPlanJobCondition,
  AiPlanStage,
  AiPlanStageActions,
} from '@/features/ai-plan/ai-plan-job-frame'
import { messages } from '@/lib/messages'

export type AiPlanCanceledProps = {
  conditionSummary: string | null
  /** 조건을 잃었으면 `null` */
  onRetry: (() => void) | null
  retrying: boolean
  changeHref: string
}

/**
 * 사용자가 그만둔 작업. 실패가 아니라서 서버 사유도 직접 만들기 갈래도 두지 않는다.
 */
export function AiPlanCanceled({
  conditionSummary,
  onRetry,
  retrying,
  changeHref,
}: AiPlanCanceledProps) {
  return (
    <AiPlanStage
      pose="idle"
      title={messages.aiPlan.canceledTitle}
      lead={messages.aiPlan.canceledDescription}
    >
      <AiPlanJobCondition
        label={messages.aiPlan.jobConditionKeptLabel}
        summary={conditionSummary}
      />
      <AiPlanStageActions>
        {onRetry !== null && (
          <Button size="lg" onClick={onRetry} loading={retrying}>
            {messages.aiPlan.canceledRetry}
          </Button>
        )}
        <ButtonLink href={changeHref} variant="secondary" size="lg">
          {messages.aiPlan.canceledChange}
        </ButtonLink>
      </AiPlanStageActions>
    </AiPlanStage>
  )
}
