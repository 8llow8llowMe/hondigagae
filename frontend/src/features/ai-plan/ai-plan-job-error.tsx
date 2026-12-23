import { Button } from '@/components/button'
import { AiPlanStage, AiPlanStageActions } from '@/features/ai-plan/ai-plan-job-frame'
import { messages } from '@/lib/messages'

/** 작업 상태를 못 읽었다. 만들기 자체는 서버에서 계속되므로 다시 확인할 수 있다 */
export function AiPlanJobError({ onRetry }: { onRetry: () => void }) {
  return (
    <AiPlanStage
      pose="tilt"
      title={messages.aiPlan.jobErrorTitle}
      lead={messages.aiPlan.jobErrorDescription}
    >
      <AiPlanStageActions>
        <Button size="lg" className="min-w-45" onClick={onRetry}>
          {messages.aiPlan.jobExceededAction}
        </Button>
      </AiPlanStageActions>
    </AiPlanStage>
  )
}
