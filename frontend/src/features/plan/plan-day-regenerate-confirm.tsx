import { Button } from '@/components/button'
import { FormAlert } from '@/components/form-alert'
import { messages } from '@/lib/messages'
import type { PlanDaySaveError } from '@/lib/plan/save-error'

/**
 * 재생성 확정 블록 (#128 · 하루재생성-세부명세 R5).
 *
 * **경고가 버튼보다 먼저 온다.** 교체는 되돌릴 수 없고 계약에 일자 이력이 없어 undo 를
 * 만들 수 없다 — 확정 전에 사실을 말하는 것이 유일한 방어다.
 *
 * **훅이 없다.** 뷰는 작업 구독 때문에 클라이언트 훅이 붙어 node 환경 테스트로 렌더할
 * 수 없다. 눈으로만 확인해야 하는 경고를 그 안에 두면 검증에서 빠진다.
 */
export function PlanDayRegenerateConfirm({
  onApply,
  applying,
  error,
  hasItems,
  hasVisited,
  hasStartTime,
}: {
  onApply: () => void
  applying: boolean
  /** 되붙이기 실패. `toPlanDaySaveError` 가 분류한 그대로다 */
  error: PlanDaySaveError | null
  /**
   * 이 날에 항목이 **지금** 하나라도 있는가 (#984 · 명세 R5).
   *
   * 빈 날은 잃을 것이 없다 — "사라지고 되돌릴 수 없어요" 는 화면 위의 `아직 담은 곳이
   * 없어요` 와 서로 다른 말을 한다. 값은 `regenerateDayLoss` 가 뽑는다.
   */
  hasItems: boolean
  /** 이 날에 '다녀옴' 표시가 **지금** 하나라도 있는가 (#984 · D9-2 와 같은 규칙) */
  hasVisited: boolean
  /**
   * 이 날에 시각이 있는 항목이 **지금** 있는가 (#623 · 명세 D14-6).
   *
   * 재생성 초안(`AiPlanScheduleItem`)에는 시각 필드가 아예 없어(G5) 되붙이면 그 날
   * 시각이 전부 사라진다. **잃을 것이 없는 날에는 경고를 내지 않는다** — 늘 뜨는
   * 경고는 배경음이 되어 정작 잃을 날에 읽히지 않는다 (D9-2 와 같은 판단).
   */
  hasStartTime: boolean
}) {
  return (
    <div className="mt-11 flex flex-col gap-4 px-6 md:mt-14 md:px-0">
      <div className="bg-band text-body-2 flex flex-col gap-1 rounded-md px-4 py-4 break-keep">
        {hasItems && (
          <p className="text-fg font-semibold">{messages.plan.regenerateDayIrreversible}</p>
        )}
        {hasVisited && <p className="text-fg-muted">{messages.plan.regenerateDayVisitReset}</p>}
        {/* 시각이 있던 날은 덮어쓰기 경고, 없던 날은 추천 시각 안내. 둘 중 하나만 (#1383) */}
        <p className="text-fg-muted">
          {hasStartTime
            ? messages.plan.regenerateDayStartTimeReset
            : messages.plan.regenerateDayStartTimeFill}
        </p>
      </div>
      {error !== null && <FormAlert message={error.message} />}
      <Button size="lg" className="md:min-w-45 md:self-start" onClick={onApply} loading={applying}>
        {messages.plan.regenerateDayApply}
      </Button>
    </div>
  )
}
