'use client'

import {
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  useState,
} from 'react'

import { Button } from '@/components/button'
import { ChevronDownIcon, CloseIcon } from '@/components/icons'
import { messages } from '@/lib/messages'
import type { MoveDirection, PlanDayEditItem } from '@/lib/plan/day-items'
import { formatStartTime } from '@/lib/plan/start-time'
import { cn } from '@/lib/utils/cn'

/**
 * 순서 편집의 한 줄: 손잡이 · 순번 · 이름과 시각 · 빼기.
 *
 * 끌지 못하는 사람도 같은 일을 할 수 있어야 한다. 손잡이에 포커스를 두고 화살표 키로 옮기거나,
 * 손잡이를 누르면 열리는 위아래 단추로 옮긴다. 평소에는 이 단추가 보이지 않는다.
 */
export function PlanEditableItemRow({
  entry,
  index,
  total,
  missing,
  handleRef,
  upRef,
  downRef,
  onMove,
  onHandleMove = onMove,
  onToggleRemoved,
  rowRef,
  dragging = false,
  onDragPointerDown,
  onDragContextMenu,
  defaultOpen = false,
}: {
  entry: PlanDayEditItem
  index: number
  total: number
  missing: boolean
  handleRef?: (node: HTMLButtonElement | null) => void
  upRef: (node: HTMLButtonElement | null) => void
  downRef: (node: HTMLButtonElement | null) => void
  onMove: (index: number, direction: MoveDirection) => void
  /** 손잡이에서 화살표 키로 옮길 때. 포커스가 손잡이에 남아야 해서 단추와 나눈다 */
  onHandleMove?: (index: number, direction: MoveDirection) => void
  onToggleRemoved: (index: number) => void
  rowRef?: Ref<HTMLDivElement>
  dragging?: boolean
  onDragPointerDown?: (index: number, event: ReactPointerEvent<HTMLElement>) => void
  onDragContextMenu?: (event: ReactMouseEvent<HTMLElement>) => void
  /** 위아래 단추를 처음부터 펼친다. 렌더 테스트가 쓴다 */
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const first = index === 0
  const last = index === total - 1
  const draggable = onDragPointerDown !== undefined
  const { title } = entry.item

  function moveByKey(event: KeyboardEvent<HTMLButtonElement>, move: typeof onMove) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    move(index, event.key === 'ArrowUp' ? 'up' : 'down')
  }

  const meta = [
    formatStartTime(entry.item.startTime),
    entry.item.itemType.code === 'PLACE' ? null : entry.item.itemType.name,
  ].filter((part): part is string => part !== null)

  return (
    <li
      className={cn(
        'mx-6 md:mx-0',
        'transition-[scale,box-shadow] duration-200 ease-out',
        dragging && 'bg-bg relative z-10 shadow-md motion-safe:scale-101',
        draggable && [
          'select-none [-webkit-touch-callout:none]',
          dragging ? 'cursor-grabbing touch-none' : 'cursor-grab touch-pan-y touch-pinch-zoom',
        ],
      )}
      onPointerDown={draggable ? (event) => onDragPointerDown(index, event) : undefined}
      onContextMenu={onDragContextMenu}
    >
      <div ref={rowRef} className="flex items-center gap-2 py-3">
        <button
          ref={handleRef}
          type="button"
          // 버튼이지만 끌기의 시작점이다. 이 표식이 없으면 끌기 판정이 버튼 위 누르기를 무시한다
          data-drag-handle=""
          aria-label={messages.plan.editHandleLabel.replace('{title}', () => title)}
          aria-expanded={open}
          onKeyDown={(event) => moveByKey(event, onHandleMove)}
          onClick={() => setOpen((value) => !value)}
          className="focus-visible:ring-brand-500 -ml-3 flex size-11 shrink-0 cursor-[inherit] items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
        >
          <span aria-hidden className="border-fg h-1.5 w-3.5 border-y-2" />
        </button>
        <span className="text-body-1 text-fg w-5 shrink-0 font-semibold tabular-nums">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'text-title-2 font-bold break-words',
              entry.removed ? 'text-fg-muted line-through' : 'text-fg',
            )}
          >
            {title}
          </p>
          {entry.removed ? (
            <p className="text-body-2 text-danger-700">{messages.plan.editRemoveMark}</p>
          ) : (
            <>
              {meta.length > 0 && (
                <p className="text-body-2 text-fg-muted tabular-nums">{meta.join(', ')}</p>
              )}
              {missing && (
                <p className="text-body-2 text-danger-700">{messages.plan.editMissingPlaceMark}</p>
              )}
            </>
          )}
        </div>
        {entry.removed ? (
          <Button
            variant="secondary"
            size="md"
            aria-label={messages.plan.editRestoreLabel.replace('{title}', () => title)}
            onClick={() => onToggleRemoved(index)}
          >
            {messages.plan.editRestore}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="md"
            iconOnly
            aria-label={messages.plan.editRemoveLabel.replace('{title}', () => title)}
            leading={<CloseIcon size={20} />}
            onClick={() => onToggleRemoved(index)}
          />
        )}
      </div>
      {open && (
        <div className="flex gap-2 pb-3 pl-16">
          <Button
            ref={upRef}
            variant="secondary"
            size="md"
            aria-label={messages.plan.editMoveUp.replace('{title}', () => title)}
            disabled={first}
            leading={<ChevronDownIcon size={18} className="rotate-180" />}
            onKeyDown={(event) => moveByKey(event, onMove)}
            onClick={() => onMove(index, 'up')}
          >
            {messages.plan.editMoveUpShort}
          </Button>
          <Button
            ref={downRef}
            variant="secondary"
            size="md"
            aria-label={messages.plan.editMoveDown.replace('{title}', () => title)}
            disabled={last}
            leading={<ChevronDownIcon size={18} />}
            onKeyDown={(event) => moveByKey(event, onMove)}
            onClick={() => onMove(index, 'down')}
          >
            {messages.plan.editMoveDownShort}
          </Button>
        </div>
      )}
    </li>
  )
}
