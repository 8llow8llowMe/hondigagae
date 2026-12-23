import { Button } from '@/components/button'
import {
  AiPlanJobCondition,
  AiPlanStage,
  AiPlanStageActions,
} from '@/features/ai-plan/ai-plan-job-frame'
import { formatElapsed, waitElapsedMs } from '@/lib/ai-plan/elapsed'
import type { JobPollPhase, JobStepProgress } from '@/lib/ai-plan/job'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'
import type { CodeNameMetadata } from '@/types/api'

export type AiPlanProgressProps = {
  /** 서버 상태 metadata. 아직 첫 응답이 없으면 null */
  status: CodeNameMetadata | null
  /** 지금 밟고 있는 세부 단계 metadata (#250). `PENDING` 이면 null */
  step: CodeNameMetadata | null
  /** `n / m` — 그릴 수 없으면 null (`lib/ai-plan/job.ts` 의 `jobStepProgress`) */
  stepProgress: JobStepProgress | null
  phase: JobPollPhase
  onRecheck: () => void
  rechecking: boolean
  /** 그만두기 (#250). null 이면 버튼을 그리지 않는다 */
  onCancel: (() => void) | null
  canceling: boolean
  /** 취소 요청 자체가 실패했는가. 작업은 계속 돌고 있으므로 진행 표시는 남는다 */
  cancelFailed: boolean
  /** 구독을 시작한 뒤 지난 시간 (#710). 생략하면 그 줄을 그리지 않는다 */
  elapsedMs?: number
  /**
   * 현재 단계에서 지난 시간 (#1057). 따로 그리지 않는다 (#1431). 경과 줄이 `elapsedMs` 와 이 값 중
   * 큰 쪽을 써서 새로고침 직후에도 0 으로 돌아가지 않게 한다.
   */
  stepElapsedMs?: number | null
  /** 무엇을 만들고 있는지 (#710). 조건을 잃었으면 null 이고 면째 그리지 않는다 */
  conditionSummary?: string | null
  /** 사용자가 쓴 요청 문구 (#1431). 작업 조회 응답에 있을 때만 값이다 */
  requestNote?: string | null
}

/**
 * 만드는 중.
 *
 * 단계 이름과 설명, 막대의 길이는 모두 서버 값이다. 남은 시간은 계약에 없어 말하지 않고,
 * 지난 시간과 보통 걸리는 시간만 적는다.
 */
export function AiPlanProgress({
  status,
  step,
  stepProgress,
  phase,
  onRecheck,
  rechecking,
  onCancel,
  canceling,
  cancelFailed,
  elapsedMs,
  stepElapsedMs = null,
  conditionSummary = null,
  requestNote = null,
}: AiPlanProgressProps) {
  const exceeded = phase === 'exceeded'
  const elapsed =
    elapsedMs === undefined ? null : formatElapsed(waitElapsedMs(elapsedMs, stepElapsedMs))

  const condition = (
    <AiPlanJobCondition
      label={messages.aiPlan.jobConditionLabel}
      summary={conditionSummary}
      note={requestNote}
    />
  )
  const actions = (exceeded || onCancel !== null) && (
    <AiPlanStageActions>
      {exceeded && (
        <Button variant="secondary" size="lg" onClick={onRecheck} loading={rechecking}>
          {messages.aiPlan.jobExceededAction}
        </Button>
      )}
      {onCancel !== null && (
        <Button
          variant={exceeded ? 'ghost' : 'secondary'}
          size="lg"
          className="min-w-45"
          onClick={onCancel}
          loading={canceling}
        >
          {messages.aiPlan.jobCancel}
        </Button>
      )}
    </AiPlanStageActions>
  )
  const failedNote = cancelFailed && (
    <p role="alert" className="text-body-2 text-danger-900 mt-4">
      {messages.aiPlan.jobCancelFailed}
    </p>
  )

  if (exceeded) {
    return (
      <AiPlanStage
        pose="sit"
        title={messages.aiPlan.jobExceededTitle}
        lead={messages.aiPlan.jobExceededDescription}
      >
        {elapsed !== null && <ElapsedLine>{elapsed}</ElapsedLine>}
        {condition}
        {failedNote}
        {actions}
      </AiPlanStage>
    )
  }

  return (
    <AiPlanStage
      pose="walk"
      title={messages.aiPlan.jobProgressTitle}
      live
      lead={
        <>
          <p>{step?.description ?? status?.description ?? messages.aiPlan.jobProgressFallback}</p>
          {stepProgress !== null && (
            <p className="text-body-2 text-fg mt-1 font-semibold tabular-nums">
              {step !== null
                ? step.name
                : messages.aiPlan.jobStepProgress
                    .replace('{order}', String(stepProgress.order))
                    .replace('{total}', String(stepProgress.total))}
            </p>
          )}
          {phase === 'slow' && (
            <p className="text-body-2 text-fg mt-1 font-semibold">
              {messages.aiPlan.jobSlowNotice}
            </p>
          )}
        </>
      }
    >
      {stepProgress !== null && <StepBar progress={stepProgress} />}
      {/* 1초마다 바뀌는 글자를 낭독하면 말이 끊이지 않는다 */}
      {elapsed !== null && <ElapsedLine hidden>{elapsed}</ElapsedLine>}
      {condition}
      <p className="text-body-2 text-fg-muted mt-4 max-w-85 break-keep">
        {canceling ? messages.aiPlan.jobCancelHint : messages.aiPlan.jobLeaveHint}
      </p>
      {failedNote}
      {actions}
    </AiPlanStage>
  )
}

function ElapsedLine({ children, hidden = false }: { children: string; hidden?: boolean }) {
  return (
    <p aria-hidden={hidden || undefined} className="text-body-2 text-fg-muted mt-2 tabular-nums">
      {messages.aiPlan.jobElapsed.replace('{elapsed}', children)}
    </p>
  )
}

/** 총 단계 수만큼 나눈 막대. 지나온 칸은 차 있고 지금 칸은 숨쉰다 */
function StepBar({ progress }: { progress: JobStepProgress }) {
  return (
    <span
      aria-hidden
      data-step-bar=""
      className="mt-6 flex w-60 gap-1 overflow-hidden rounded-full"
    >
      {Array.from({ length: progress.total }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-1 flex-1',
            index < progress.order - 1 && 'bg-brand-500',
            index === progress.order - 1 && 'bg-brand-500 motion-safe:animate-pulse',
            index > progress.order - 1 && 'bg-border',
          )}
        />
      ))}
    </span>
  )
}
