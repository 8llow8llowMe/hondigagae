'use client'

import { useSelectedPet } from '@/features/nav/use-selected-pet'
import { filterSummaryLine } from '@/features/place/filter-summary-line'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import type { PlaceFilters } from '@/types/place'

/**
 * 목록 바로 위 한 줄 — 지금 무엇을 기준으로 골라 보여 주는지.
 *
 * "몽실이(소형견) 기준" 은 **크기 조건이 실제로 걸려 있을 때만** 쓴다. 조건 없이 적으면
 * 들어갈 수 없는 곳이 섞인 목록을 믿게 된다. 그 밖에는 걸린 조건을 그대로 읽어 준다.
 */
export function PlaceListBasis({ filters, authed }: { filters: PlaceFilters; authed: boolean }) {
  const { pet } = useSelectedPet(authed)

  return (
    <p className="text-body-2 text-fg-muted">
      {listBasisLine(
        filters,
        pet === null ? null : { name: pet.name, sizeName: pet.sizeType.name },
      )}
    </p>
  )
}

export function listBasisLine(
  filters: PlaceFilters,
  pet: { name: string; sizeName: string } | null,
): string {
  if (filters.petSizeType === null || pet === null) return filterSummaryLine(filters)
  return fillTemplate(messages.place.listBasisPet, { nameWithSize: `${pet.name}(${pet.sizeName})` })
}
