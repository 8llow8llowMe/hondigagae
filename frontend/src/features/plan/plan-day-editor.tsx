'use client'

import { useEffect, useRef } from 'react'

import { Button } from '@/components/button'
import { FormAlert } from '@/components/form-alert'
import { ActionBar, PageHead } from '@/features/plan/page-shell'
import { PlanEditableItemRow } from '@/features/plan/plan-editable-item-row'
import { useDragReorder } from '@/features/plan/use-drag-reorder'
import type { PlanDayEditFocus } from '@/features/plan/use-plan-day-edit'
import { messages } from '@/lib/messages'
import type { PlanDayEditItem } from '@/lib/plan/day-items'
import { hasUnresolvedPlace } from '@/lib/plan/detail'
import type { PlanDaySaveError } from '@/lib/plan/save-error'

/**
 * 하루 순서 편집 화면. 일정 상세 자리를 통째로 대신한다 — 주소는 그대로다.
 *
 * 끌기 · 화살표 키 · 위아래 단추가 모두 같은 `onMove` 로 간다. 저장 전에는 서버를 부르지
 * 않고, 시각이 거꾸로 흐르면 저장 대신 어떻게 할지 묻는다(`timeRealign`).
 */
export function PlanDayEditor({
  day,
  resetsVisits = false,
  reorderPreview = false,
  items,
  dirty,
  saving,
  error,
  announcement,
  focusTarget,
  onClearFocus,
  onMove,
  onToggleRemoved,
  onSave,
  onCancel,
  timeRealign = null,
  onSaveWithTimes,
  blocked = false,
}: {
  day: number
  /** 다녀온 곳이 있는 날이면 저장이 그 표시를 지운다는 것을 먼저 말한다 */
  resetsVisits?: boolean
  /** 짧은 동선 제안을 받아 연 편집이다. 순서가 이미 바뀌어 있다는 것을 알린다 */
  reorderPreview?: boolean
  items: PlanDayEditItem[]
  dirty: boolean
  saving: boolean
  error: PlanDaySaveError | null
  announcement: string
  focusTarget: PlanDayEditFocus | null
  onClearFocus: () => void
  onMove: (index: number, direction: 'up' | 'down', moveFocus?: boolean) => void
  onToggleRemoved: (index: number) => void
  onSave: () => void
  onCancel: () => void
  timeRealign?: string | null
  onSaveWithTimes: (realign: boolean) => void
  blocked?: boolean
}) {
  const handleRefs = useRef<(HTMLButtonElement | null)[]>([])
  const upRefs = useRef<(HTMLButtonElement | null)[]>([])
  const downRefs = useRef<(HTMLButtonElement | null)[]>([])
  const movedByHandleRef = useRef(false)
  const realignRef = useRef<HTMLButtonElement | null>(null)
  const drag = useDragReorder({ onMove })

  // 상세를 보던 스크롤 위치에서 열리므로 맨 위로 올리고, 화면이 바뀐 것을 제목으로 알린다
  const titleRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0 })
    titleRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (focusTarget === null) return
    const { index, direction } = focusTarget
    const same = (direction === 'up' ? upRefs : downRefs).current[index]
    const other = (direction === 'up' ? downRefs : upRefs).current[index]
    if (movedByHandleRef.current || (!same && !other)) handleRefs.current[index]?.focus()
    else if (same && !same.disabled) same.focus()
    else other?.focus()
    movedByHandleRef.current = false
    onClearFocus()
  }, [focusTarget, onClearFocus])

  const blockedHint = dirty && blocked ? { 'aria-describedby': 'plan-edit-blocked' } : {}
  const asking = timeRealign !== null
  useEffect(() => {
    if (asking) realignRef.current?.focus()
  }, [asking])

  return (
    <div className="flex flex-1 flex-col">
      <div ref={titleRef} tabIndex={-1} className="focus:outline-none">
        <PageHead
          back={{ label: messages.plan.editBack, onClick: onCancel }}
          title={messages.plan.editTitleOfDay.replace('{day}', String(day))}
          lead={messages.plan.editHint}
        />
      </div>

      <ol ref={drag.registerList} className="[&>li+li]:border-border mt-4 [&>li+li]:border-t">
        {items.map((entry, index) => (
          <PlanEditableItemRow
            key={entry.item.planItemId}
            entry={entry}
            index={index}
            total={items.length}
            missing={hasUnresolvedPlace(entry.item)}
            handleRef={(node) => {
              handleRefs.current[index] = node
            }}
            upRef={(node) => {
              upRefs.current[index] = node
            }}
            downRef={(node) => {
              downRefs.current[index] = node
            }}
            rowRef={drag.registerRow(index)}
            dragging={drag.dragging === index}
            onDragPointerDown={drag.onPointerDown}
            onDragContextMenu={drag.onContextMenu}
            onMove={onMove}
            onHandleMove={(from, direction) => {
              movedByHandleRef.current = true
              onMove(from, direction)
            }}
            onToggleRemoved={onToggleRemoved}
          />
        ))}
      </ol>

      <div className="mt-4 flex flex-col gap-2 px-6 md:px-0">
        <div className="bg-band text-body-2 text-fg flex flex-col gap-1 rounded-md px-4 py-4 break-keep">
          {reorderPreview && <p>{messages.plan.routeReorderApplied}</p>}
          <p>
            {resetsVisits
              ? messages.plan.editDistanceNoteWithVisits
              : messages.plan.editDistanceNote}
          </p>
        </div>
        {!dirty && (
          <p id="plan-edit-no-changes" className="text-body-2 text-fg-muted">
            {messages.plan.editNoChanges}
          </p>
        )}
        {dirty && blocked && (
          <p id="plan-edit-blocked" className="text-body-2 text-fg-muted">
            {messages.plan.editBlockedNote}
          </p>
        )}
        {error !== null && (
          <FormAlert
            message={
              error.retriable
                ? `${messages.plan.editSaveErrorTitle}. ${error.message}`
                : error.message
            }
          />
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {timeRealign !== null ? (
        <ActionBar>
          <div
            role="group"
            aria-labelledby="plan-edit-time-realign-title"
            className="flex w-full flex-col gap-3"
          >
            <div>
              <p id="plan-edit-time-realign-title" className="text-body-1 text-fg font-semibold">
                {messages.plan.editTimeRealignTitle}
              </p>
              <p className="text-body-2 text-fg-muted break-keep">
                {messages.plan.editTimeRealignDescription.replace('{times}', timeRealign)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="lg" onClick={onCancel}>
                {messages.plan.editCancel}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => onSaveWithTimes(false)}
                disabled={saving || blocked}
                {...blockedHint}
              >
                {messages.plan.editTimeKeepAction}
              </Button>
              <Button
                ref={realignRef}
                size="lg"
                className="flex-1"
                onClick={() => onSaveWithTimes(true)}
                loading={saving}
                disabled={blocked}
                {...blockedHint}
              >
                {messages.plan.editTimeRealignAction}
              </Button>
            </div>
          </div>
        </ActionBar>
      ) : (
        <ActionBar>
          <Button variant="secondary" size="lg" onClick={onCancel}>
            {messages.plan.editCancel}
          </Button>
          <Button
            size="lg"
            className="flex-1"
            onClick={onSave}
            loading={saving}
            disabled={!dirty || blocked}
            {...(dirty ? blockedHint : { 'aria-describedby': 'plan-edit-no-changes' })}
          >
            {messages.plan.editSave}
          </Button>
        </ActionBar>
      )}
    </div>
  )
}
