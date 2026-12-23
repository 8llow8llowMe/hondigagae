'use client'

import type { ReactNode } from 'react'

import { handleRadioGroupKeyDown, radioTabIndex } from '@/lib/ui/radio-group-keys'
import { cn } from '@/lib/utils/cn'

/**
 * 시트 안에서 하나를 고르는 타일. 짧은 이름이 여러 개일 때 세로 목록보다 한눈에 들어온다.
 *
 * 역할과 키보드 동작은 `FilterRadio` 와 같다. 모양만 다르다.
 */
export function FilterTiles({
  label,
  columns = 1,
  children,
}: {
  label: string
  columns?: 1 | 3
  children: ReactNode
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('grid gap-2 px-6 py-1', columns === 3 ? 'grid-cols-3' : 'grid-cols-1')}
    >
      {children}
    </div>
  )
}

export function FilterTile({
  selected,
  onSelect,
  children,
}: {
  selected: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={radioTabIndex(selected)}
      onKeyDown={handleRadioGroupKeyDown}
      onClick={onSelect}
      className={cn(
        'text-body-1 text-fg focus-visible:ring-brand-500 min-h-12 rounded-md px-4 py-3 text-left font-semibold break-keep focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        // 선택 테두리만큼 안쪽을 줄이지 않도록 고르지 않은 타일도 같은 두께를 갖는다
        selected ? 'border-fg border-2' : 'border-border-strong hover:bg-band border',
      )}
    >
      {children}
    </button>
  )
}
