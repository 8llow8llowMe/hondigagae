import { Button, ButtonLink } from '@/components/button'
import { Field } from '@/components/field'
import { FormAlert } from '@/components/form-alert'
import { Input } from '@/components/input'
import type { FormErrors } from '@/lib/form/field-errors'
import { messages } from '@/lib/messages'

/** 하단 바(`AiPlanCommitBar`)의 버튼이 이 양식을 제출한다 */
export const AI_PLAN_COMMIT_FORM_ID = 'ai-plan-commit'

export type AiPlanCommitPanelProps = {
  title: string
  errors: FormErrors
  submitting: boolean
  /** `PLAN_004` — 더 이상 조회되지 않는 장소가 섞여 서버가 거절했다 */
  delistedBlocked: boolean
  /** 어느 장소인지 보강 조회로 찾아냈는가 */
  hasDelisted: boolean
  excludedCount: number
  onTitleChange: (title: string) => void
  onSubmit: () => void
  onExcludeDelisted: () => void
  onResetExcluded: () => void
  onDiscard: () => void
  /** 같은 조건으로 다시 만든다. 조건 보관본을 잃었으면 null 이고 버튼을 그리지 않는다 */
  onAgain: (() => void) | null
  againPending: boolean
  /** 조건을 되살린 만들기 양식 */
  changeHref: string
}

/**
 * 초안을 일정으로 저장하는 양식. 담기가 곧 저장이다.
 *
 * 다시 만들기 · 조건 바꾸기 · 버리기는 담기보다 약한 버튼으로 한 줄에 둔다. 버리기만
 * 되돌릴 수 없어 붉은 글자이고 한 번 더 묻는다.
 */
export function AiPlanCommitPanel({
  title,
  errors,
  submitting,
  delistedBlocked,
  hasDelisted,
  excludedCount,
  onTitleChange,
  onSubmit,
  onExcludeDelisted,
  onResetExcluded,
  onDiscard,
  onAgain,
  againPending,
  changeHref,
}: AiPlanCommitPanelProps) {
  return (
    <form
      id={AI_PLAN_COMMIT_FORM_ID}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
      className="flex flex-col gap-4"
    >
      <FormAlert message={delistedBlocked ? null : errors.form} />

      {delistedBlocked && (
        <div className="bg-danger-100 flex flex-col items-start gap-2 rounded-md px-4 py-4">
          <p className="text-body-2 text-danger-700 font-semibold">
            {messages.aiPlan.commitDelistedTitle}
          </p>
          <p className="text-body-2 text-danger-700">
            {hasDelisted
              ? messages.aiPlan.commitDelistedDescription
              : messages.aiPlan.commitDelistedUnknown}
          </p>
          {hasDelisted && (
            <Button variant="outline" size="md" className="mt-1" onClick={onExcludeDelisted}>
              {messages.aiPlan.commitDelistedAction}
            </Button>
          )}
        </div>
      )}

      <Field
        id="title"
        label={messages.aiPlan.commitFieldTitle}
        required
        error={errors.fields.title}
      >
        <Input
          id="title"
          value={title}
          onValueChange={onTitleChange}
          invalid={errors.fields.title !== undefined}
          // PLAN_104 — 서버 상한과 같다
          maxLength={60}
        />
      </Field>

      {excludedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-body-2 text-fg-muted tabular-nums">
            {messages.aiPlan.commitExcludedNotice.replace('{count}', String(excludedCount))}
          </p>
          <Button variant="ghost" size="sm" onClick={onResetExcluded}>
            {messages.aiPlan.commitExcludedReset}
          </Button>
        </div>
      )}

      <p className="bg-band text-body-2 text-fg rounded-md px-4 py-4 break-keep">
        {messages.aiPlan.commitHint} {messages.aiPlan.previewVerifyNotice}
      </p>

      <Button type="submit" size="lg" loading={submitting} className="mt-1 hidden md:inline-flex">
        {messages.aiPlan.commitSubmit}
      </Button>

      <div className="flex flex-wrap gap-2">
        {onAgain !== null && (
          <Button variant="secondary" onClick={onAgain} loading={againPending}>
            {messages.aiPlan.commitAgain}
          </Button>
        )}
        <ButtonLink href={changeHref} variant="secondary">
          {messages.aiPlan.failedChange}
        </ButtonLink>
        <Button variant="dangerOutline" onClick={onDiscard}>
          {messages.aiPlan.commitDiscard}
        </Button>
      </div>
    </form>
  )
}

export type AiPlanCommittedPanelProps = {
  planId: string
  againHref: string
}

/** 이미 담은 초안. 담기 대신 그 일정으로 보낸다 */
export function AiPlanCommittedPanel({ planId, againHref }: AiPlanCommittedPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="bg-band text-body-2 text-fg rounded-md px-4 py-4 break-keep">
        {messages.aiPlan.committedHint} {messages.aiPlan.previewVerifyNotice}
      </p>
      <ButtonLink href={`/plans/${planId}`} size="lg">
        {messages.aiPlan.committedAction}
      </ButtonLink>
      <ButtonLink href={againHref} variant="secondary" size="lg">
        {messages.aiPlan.jobNotFoundAction}
      </ButtonLink>
    </div>
  )
}
