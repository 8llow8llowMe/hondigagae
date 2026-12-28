'use client'

import { useState } from 'react'

import { BottomSheet } from '@/components/bottom-sheet'
import { Button } from '@/components/button'
import { Chip } from '@/components/chip'
import { ChevronDownIcon } from '@/components/icons'
import { OptionTile } from '@/features/plan/page-shell'
import { messages } from '@/lib/messages'

/**
 * 누르면 시트가 열리고 하나를 골라 적용하는 칩 — 반경과 지역이 같이 쓴다.
 * 고르는 동안에는 목록이 바뀌지 않는다. `이 조건으로 보기` 를 눌러야 반영된다.
 */
export function EmergencyOptionChip<T extends string | number | null>({
  label,
  selected,
  sheetTitle,
  groupLabel,
  value,
  options,
  onApply,
}: {
  /** 칩에 보이는 말 */
  label: string
  /** 기본값에서 벗어났나 */
  selected: boolean
  sheetTitle: string
  groupLabel: string
  value: T
  options: readonly { value: T; label: string }[]
  onApply: (next: T) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)

  return (
    <>
      <Chip
        selected={selected}
        expanded={open}
        onSelect={() => {
          // 열 때마다 지금 값에서 시작한다 — 닫고 다시 열었는데 옛 초안이 남아 있으면 안 된다
          setDraft(value)
          setOpen(true)
        }}
        className="shrink-0"
      >
        {label}
        <ChevronDownIcon size={16} />
      </Chip>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={sheetTitle}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" onClick={() => setOpen(false)}>
              {messages.place.filterCancel}
            </Button>
            <Button
              size="lg"
              onClick={() => {
                onApply(draft)
                setOpen(false)
              }}
            >
              {messages.place.filterApply}
            </Button>
          </div>
        }
      >
        <div role="radiogroup" aria-label={groupLabel} className="grid grid-cols-2 gap-2 px-6 pb-5">
          {options.map((option) => (
            <OptionTile
              key={String(option.value)}
              selected={draft === option.value}
              onSelect={() => setDraft(option.value)}
            >
              {option.label}
            </OptionTile>
          ))}
        </div>
      </BottomSheet>
    </>
  )
}
