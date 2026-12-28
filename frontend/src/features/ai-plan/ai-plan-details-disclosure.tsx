'use client'

import { type ReactNode, useId } from 'react'

import { ChevronDownIcon } from '@/components/icons'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

/** 꼭 필요하지 않은 조건은 접어 둔다. 펼친 상태는 폼이 들고 있다 */
export function AiPlanDetailsDisclosure({
  open,
  /** 접혔을 때 보여 줄 한 줄 (`lib/ai-plan/details.ts` 의 `detailsSummary`) */
  summary,
  onToggle,
  children,
}: {
  open: boolean
  summary: string
  onToggle: () => void
  children: ReactNode
}) {
  const panelId = useId()

  return (
    <div className="flex flex-col">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          {...(open ? { 'aria-controls': panelId } : {})}
          className="text-body-2 text-fg focus-visible:ring-brand-500 flex min-h-11 w-full cursor-pointer items-center gap-1 rounded-md text-left font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {messages.aiPlan.detailsToggle}
          <ChevronDownIcon
            size={16}
            aria-hidden
            className={cn('shrink-0 transition-transform', open && 'rotate-180')}
          />
          {!open && (
            <span className="text-fg-muted ms-auto min-w-0 truncate pl-3 font-normal">
              {summary}
            </span>
          )}
        </button>
      </h2>
      {open && (
        <div id={panelId} className="mt-2 flex flex-col gap-6">
          {children}
        </div>
      )}
    </div>
  )
}
