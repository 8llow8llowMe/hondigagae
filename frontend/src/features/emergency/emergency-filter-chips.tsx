'use client'

import type { ReactNode } from 'react'

import { Chip, ChipGroup } from '@/components/chip'
import { EmergencyRadiusChip } from '@/features/emergency/emergency-radius-chip'
import { EmergencyRegionChip } from '@/features/emergency/emergency-region-chip'
import { type facilityCounts, labelWithCount } from '@/features/emergency/facility-filters'
import type { JejuRegionCode } from '@/lib/geo/jeju-regions'
import { messages } from '@/lib/messages'
import { handleRadioGroupKeyDown, radioTabIndex } from '@/lib/ui/radio-group-keys'
import { cn } from '@/lib/utils/cn'
import {
  DEFAULT_FACILITY_FILTERS,
  FACILITY_TYPE_CODES,
  type FacilityFilters,
  type FacilityTypeCode,
} from '@/types/emergency'

export type FacilityCounts = ReturnType<typeof facilityCounts>

/**
 * 유형 탭 한 줄과 조건 칩 한 줄. 목록 보기와 지도 보기가 같은 것을 쓴다.
 *
 * **개수는 그 조건을 켰을 때 남는 수다.** 목록이 잘려 다 세지 못한 날에는 숫자를 빼고
 * 라벨만 쓴다 — 틀린 개수는 없는 것보다 나쁘다.
 *
 * 칩 줄은 모바일에서 가로로 흐르고 768 부터 접힌다. `전체` 는 진료 조건 둘을 함께 끈다.
 */
export function EmergencyFilterChips({
  filters,
  onFiltersChange,
  radius,
  onRadiusChange,
  regionCode,
  onRegionChange,
  basisLabel,
  regionNoneLabel,
  counts,
  showCounts,
  className,
}: {
  filters: FacilityFilters
  onFiltersChange: (next: FacilityFilters) => void
  radius: number
  onRadiusChange: (next: number) => void
  regionCode: JejuRegionCode | null
  onRegionChange: (next: JejuRegionCode | null) => void
  basisLabel: string
  regionNoneLabel: string
  counts: FacilityCounts
  showCounts: boolean
  className?: string
}) {
  const everything = !filters.openNowOnly && !filters.open24Only
  const dirty =
    filters.type !== DEFAULT_FACILITY_FILTERS.type ||
    filters.open24Only !== DEFAULT_FACILITY_FILTERS.open24Only ||
    filters.openNowOnly !== DEFAULT_FACILITY_FILTERS.openNowOnly ||
    filters.keyword !== DEFAULT_FACILITY_FILTERS.keyword

  return (
    <div className={cn('flex flex-col', className)}>
      <div
        role="radiogroup"
        aria-label={messages.emergency.typeGroupLabel}
        className="border-border mx-6 flex gap-6 border-b md:mx-0"
      >
        {FACILITY_TYPE_CODES.map((code: FacilityTypeCode) => (
          <TypeTab
            key={code}
            selected={filters.type === code}
            onSelect={() => onFiltersChange({ ...filters, type: code })}
          >
            {labelWithCount(messages.emergency.typeByCode[code], counts.byType[code], showCounts)}
          </TypeTab>
        ))}
        <TypeTab
          selected={filters.type === null}
          onSelect={() => onFiltersChange({ ...filters, type: null })}
        >
          {labelWithCount(messages.emergency.typeAll, counts.all, showCounts)}
        </TypeTab>
      </div>

      <div className="mt-4 flex scrollbar-none gap-2 overflow-x-auto px-6 md:flex-wrap md:overflow-visible md:px-0">
        <ChipGroup label={messages.emergency.narrowGroupLabel} className="flex shrink-0 gap-2">
          <Chip
            selected={filters.openNowOnly}
            onSelect={() => onFiltersChange({ ...filters, openNowOnly: !filters.openNowOnly })}
          >
            {labelWithCount(messages.emergency.openNow, counts.openNow, showCounts)}
          </Chip>
          <Chip
            selected={filters.open24Only}
            onSelect={() => onFiltersChange({ ...filters, open24Only: !filters.open24Only })}
          >
            {labelWithCount(messages.emergency.open24, counts.open24, showCounts)}
          </Chip>
          <Chip
            selected={everything}
            onSelect={() => onFiltersChange({ ...filters, openNowOnly: false, open24Only: false })}
          >
            {messages.emergency.typeAll}
          </Chip>
        </ChipGroup>
        <EmergencyRegionChip
          regionCode={regionCode}
          onRegionChange={onRegionChange}
          basisLabel={basisLabel}
          noneLabel={regionNoneLabel}
        />
        <EmergencyRadiusChip radius={radius} onRadiusChange={onRadiusChange} />
        {dirty && (
          <button
            type="button"
            onClick={() => onFiltersChange(DEFAULT_FACILITY_FILTERS)}
            className="text-body-2 text-fg-muted hover:text-fg focus-visible:ring-brand-500 inline-flex h-11 shrink-0 items-center rounded-md px-2 font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            {messages.place.resetFilters}
          </button>
        )}
      </div>
    </div>
  )
}

function TypeTab({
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
        'text-body-1 -mb-px h-11.5 border-b-2 whitespace-nowrap transition-colors',
        'focus-visible:ring-brand-500 focus-visible:ring-2 focus-visible:outline-none',
        selected
          ? 'border-fg text-fg font-bold'
          : 'text-fg-muted hover:text-fg border-transparent font-normal',
      )}
    >
      {children}
    </button>
  )
}
