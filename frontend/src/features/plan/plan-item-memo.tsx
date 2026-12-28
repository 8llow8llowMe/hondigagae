'use client'

import { useId, useState } from 'react'

import { messages } from '@/lib/messages'
import type { PlanItemMemoView } from '@/lib/plan/item-memo'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'

type PlanItemMemoProps = {
  memo: PlanItemMemoView
  title: string
  edit?: PlanItemMemoEdit | undefined
}

export type PlanItemMemoEdit = {
  onOpen: () => void
  /** 저장 뒤 이 단추로 포커스를 돌려준다 (`data-plan-memo-edit`) */
  focusKey: string
}

export function PlanItemMemo({ memo, title, edit }: PlanItemMemoProps) {
  const [expanded, setExpanded] = useState(false)
  return (
    <PlanItemMemoText
      memo={memo}
      title={title}
      edit={edit}
      expanded={expanded}
      onToggle={() => setExpanded((previous) => !previous)}
    />
  )
}

/** 글줄 안에 서는 단추. 보이는 크기는 글자 그대로고 누르는 자리만 44px 로 넓힌다 */
const INLINE_ACTION_CLASS =
  "text-fg focus-visible:ring-brand-500 relative z-10 cursor-pointer rounded-sm font-semibold whitespace-nowrap after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] focus-visible:ring-2 focus-visible:outline-none"

export function PlanItemMemoText({
  memo,
  title,
  edit,
  expanded,
  onToggle,
}: PlanItemMemoProps & { expanded: boolean; onToggle: () => void }) {
  const bodyId = useId()
  const collapsible = memo.collapse !== 'none'
  const collapsed = collapsible && !expanded
  const more = collapsible && (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={bodyId}
      aria-label={fillTemplate(
        expanded ? messages.plan.itemMemoLessLabel : messages.plan.itemMemoMoreLabel,
        { title },
      )}
      onClick={onToggle}
      className={cn(INLINE_ACTION_CLASS, memo.collapse === 'mobile' && 'md:hidden')}
    >
      {expanded ? messages.plan.itemMemoLess : messages.plan.itemMemoMore}
    </button>
  )
  const editAction = edit !== undefined && (
    <button
      type="button"
      aria-haspopup="dialog"
      data-plan-memo-edit={edit.focusKey}
      aria-label={fillTemplate(messages.plan.itemMemoEditLabel, { title })}
      onClick={edit.onOpen}
      className={INLINE_ACTION_CLASS}
    >
      {messages.plan.itemMemoEdit}
    </button>
  )

  return (
    <div className="text-body-2 text-fg">
      <span
        id={bodyId}
        className={cn(
          'break-words whitespace-pre-line',
          collapsed && 'line-clamp-2',
          collapsed && memo.collapse === 'mobile' && 'md:line-clamp-none md:inline',
        )}
      >
        {memo.text}
      </span>
      {(collapsible || edit !== undefined) && (
        <span className={cn('inline-flex gap-4', !collapsed && 'ml-1.5')}>
          {more}
          {editAction}
        </span>
      )}
    </div>
  )
}
