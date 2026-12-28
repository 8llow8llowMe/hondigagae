'use client'

import { Chip, ChipGroup } from '@/components/chip'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import type { Pet } from '@/types/pet'
import { PLAN_STATUS_FILTERS, type PlanFilters, type PlanStatusFilter } from '@/types/plan'

export type PlanFilterControlsProps = {
  filters: PlanFilters
  onChange: (next: PlanFilters) => void
  pets: Pet[]
  /** `null` 이면 셀 수 없는 상태다 — 숫자를 아예 렌더하지 않는다 */
  statusCounts: Record<PlanStatusFilter, number> | null
  petCounts: Map<string, number> | null
}

/**
 * 상태 이름을 화면이 갖는 **유일한 자리**다.
 *
 * 다른 곳에서는 서버가 준 `status.name` 을 그대로 쓰지만, 필터는 아직 그 상태의 일정을
 * 하나도 못 받았을 수 있어 서버 문구를 빌려올 대상이 없다. 값은 백엔드 `PlanStatus` 의
 * `displayName` 복제본이다.
 */
const STATUS_LABELS: Record<PlanStatusFilter, string> = {
  ALL: messages.plan.statusAll,
  DRAFT: '초안',
  CONFIRMED: '확정',
  COMPLETED: '완료',
}

/**
 * 일정 필터 — 상태(하나만)와 반려견(여럿)이 한 줄에 선다. 모바일은 가로로 밀고 768 부터 줄을 바꾼다.
 *
 * 반려견 칩에는 이름만 적고, 몇 개인지는 도움말과 스크린리더가 말한다.
 */
export function PlanFilterChips({
  filters,
  onChange,
  pets,
  statusCounts,
  petCounts,
}: PlanFilterControlsProps) {
  return (
    <div className="mt-2 flex scrollbar-none gap-2 overflow-x-auto px-6 py-1 md:flex-wrap md:overflow-visible md:px-0">
      <ChipGroup label={messages.plan.statusGroupLabel} exclusive className="flex shrink-0 gap-2">
        {PLAN_STATUS_FILTERS.map((status) => (
          <Chip
            key={status}
            exclusive
            selected={filters.status === status}
            onSelect={() => onChange({ ...filters, status })}
          >
            {STATUS_LABELS[status]}
            {statusCounts !== null && <span className="tabular-nums">{statusCounts[status]}</span>}
          </Chip>
        ))}
      </ChipGroup>
      {pets.length > 0 && (
        <ChipGroup label={messages.plan.petGroupLabel} className="flex shrink-0 gap-2 md:flex-wrap">
          {pets.map((pet) => {
            const count = petCounts?.get(pet.petId) ?? 0
            return (
              <Chip
                key={pet.petId}
                selected={filters.petIds.includes(pet.petId)}
                onSelect={() =>
                  onChange({ ...filters, petIds: togglePet(filters.petIds, pet.petId) })
                }
                {...(petCounts !== null && {
                  label: fillTemplate(messages.plan.petChipLabel, { pet: pet.name, count }),
                })}
              >
                {pet.name}
              </Chip>
            )
          })}
        </ChipGroup>
      )}
    </div>
  )
}

function togglePet(petIds: string[], petId: string): string[] {
  return petIds.includes(petId) ? petIds.filter((id) => id !== petId) : [...petIds, petId]
}
