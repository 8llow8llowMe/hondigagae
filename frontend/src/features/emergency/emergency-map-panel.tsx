'use client'

import { useEffect, useRef } from 'react'

import { FacilityActions, FacilityRowContent } from '@/features/emergency/facility-row'
import { toLatLng } from '@/lib/geo/coord'
import { messages } from '@/lib/messages'
import { LG_QUERY } from '@/lib/ui/media-query'
import { cn } from '@/lib/utils/cn'
import type { NearbyFacilityItem } from '@/types/emergency'

/**
 * 지도 옆 목록. 행을 누르면 **지도에서 그 핀을 고른다** — 상세로 가는 링크가 아니라 버튼이다.
 * 길찾기와 전화는 고르지 않아도 늘 옆에 있다.
 */
export function EmergencyMapPanel({
  facilities,
  selectedId,
  onSelect,
  showDistance,
  openImplied = false,
  typeImplied = false,
  className,
}: {
  facilities: NearbyFacilityItem[]
  selectedId: string | null
  onSelect: (facilityId: string) => void
  showDistance: boolean
  openImplied?: boolean
  typeImplied?: boolean
  className?: string
}) {
  const selectedRef = useRef<HTMLLIElement>(null)

  // 핀으로 고르면 목록이 그 행까지 따라간다. 1024 미만은 목록이 지도 아래에 있어
  // 따라가면 방금 누른 지도가 화면에서 사라진다
  useEffect(() => {
    if (selectedId === null || !window.matchMedia(LG_QUERY).matches) return
    selectedRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  return (
    <ul className={className}>
      {facilities.map((entry) => {
        const selected = entry.facilityId === selectedId
        return (
          <li
            key={entry.facilityId}
            ref={selected ? selectedRef : null}
            data-facility={entry.facilityId}
            className={cn(
              // 고른 면은 글보다 12 넓고, 가르는 선은 제목과 같은 폭이다
              '[&+li>div]:border-border -mx-3 px-3 [&+li>div]:border-t',
              selected && 'bg-row-selected',
            )}
          >
            <div className="flex items-center gap-4 py-4">
              <button
                type="button"
                onClick={() => onSelect(entry.facilityId)}
                aria-pressed={selected}
                className="focus-visible:ring-brand-500 flex min-w-0 flex-1 cursor-pointer rounded-sm text-left focus-visible:ring-2 focus-visible:outline-none"
              >
                <FacilityRowContent
                  facility={entry}
                  showDistance={showDistance}
                  openImplied={openImplied}
                  typeImplied={typeImplied}
                />
              </button>
              <FacilityActions facility={entry} />
            </div>
            {/* 좌표가 없는 병원을 목록에서 빼지 않는다. 지도에 없는 까닭만 적는다 */}
            {toLatLng(entry) === null && (
              <p className="text-caption text-fg-muted pb-3">{messages.map.noCoordinate}</p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
