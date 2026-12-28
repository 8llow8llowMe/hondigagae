'use client'

import { useState } from 'react'

import { ChevronRightIcon } from '@/components/icons'
import { PlaceMapPreview } from '@/features/place/place-map-preview'
import { PlaceRowContent } from '@/features/place/place-row'
import { messages } from '@/lib/messages'
import type { PlaceSummary } from '@/types/place'

/**
 * 지도에서 고른 장소. 처음에는 사진 · 이름 · 동반 여부만 적은 작은 카드로 서서 지도를 가리지
 * 않고, 누르면 그 자리에서 판정 · 전화 · 저장 · 담기까지 펼쳐진다.
 *
 * 목록에 없는 장소(공유 주소로 바로 연 경우)는 카드에 적을 말이 없어 펼친 채로 연다.
 * 부모가 `key` 로 장소마다 새로 띄운다.
 */
export function PlaceMapPicked({
  placeId,
  summary,
  authed,
  onClose,
}: {
  placeId: string
  summary: PlaceSummary | null
  authed: boolean
  onClose: () => void
}) {
  const [expanded, setExpanded] = useState(false)

  if (!expanded && summary !== null) {
    return <PlaceMapPickedCard place={summary} onExpand={() => setExpanded(true)} />
  }
  return (
    <PlaceMapPreview
      placeId={placeId}
      summary={summary}
      authed={authed}
      variant="sheet"
      onClose={onClose}
    />
  )
}

export function PlaceMapPickedCard({
  place,
  onExpand,
}: {
  place: PlaceSummary
  onExpand: () => void
}) {
  return (
    <section aria-label={messages.map.previewLabel} className="p-5">
      <button
        type="button"
        onClick={onExpand}
        aria-expanded={false}
        className="focus-visible:ring-brand-500 flex w-full items-center gap-4 rounded-sm text-left focus-visible:ring-2 focus-visible:outline-none"
      >
        <PlaceRowContent place={place} size="panel" />
        <span className="sr-only">{messages.map.pickedExpand}</span>
        <ChevronRightIcon size={20} aria-hidden className="text-fg shrink-0" />
      </button>
    </section>
  )
}
