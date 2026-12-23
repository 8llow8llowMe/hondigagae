import { Button } from '@/components/button'
import { AI_PLAN_COMMIT_FORM_ID } from '@/features/ai-plan/ai-plan-commit-panel'
import { ActionBar } from '@/features/plan/page-shell'
import { messages } from '@/lib/messages'

/**
 * 모바일 담기 버튼 (#1381). 담기 양식은 일자들 아래에 있어 길게 내려야 닿는다.
 * `form` 속성으로 그 양식을 그대로 제출해 검증과 오류가 한 벌로 남는다.
 */
export function AiPlanCommitBar({ submitting }: { submitting: boolean }) {
  return (
    <ActionBar className="z-30 md:hidden">
      <Button
        type="submit"
        form={AI_PLAN_COMMIT_FORM_ID}
        size="lg"
        loading={submitting}
        className="w-full"
      >
        {messages.aiPlan.commitSubmit}
      </Button>
    </ActionBar>
  )
}
