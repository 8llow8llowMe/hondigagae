'use client'

import Link from 'next/link'

import { Button } from '@/components/button'
import { FormAlert } from '@/components/form-alert'
import { formatDistance } from '@/lib/format/distance'
import { messages } from '@/lib/messages'
import { shortAddress } from '@/lib/place/address'
import type { PlanDaySaveError } from '@/lib/plan/save-error'
import { fillTemplate } from '@/lib/text/template'
import type { PlaceDetail } from '@/types/place'
import type { PlanAlternativePlaceItem } from '@/types/plan'

/**
 * 비가 오면 갈 만한 실내. 그 날 일정 바로 아래에 이름 · 지역 · 거리 한 줄과 `담기` 만 둔다.
 *
 * 다녀온 곳이 있는 날에 담으면 표시가 초기화된다. 되돌릴 수 없으므로 누르기 전에 말한다.
 */
export function PlanIndoorAlternatives({
  alternatives,
  places,
  addedPlaceIds,
  pendingPlaceId,
  disabled,
  error,
  onAdd,
  resetsVisits = false,
}: {
  alternatives: PlanAlternativePlaceItem[]
  places: Map<string, PlaceDetail>
  addedPlaceIds: Set<string>
  pendingPlaceId: string | null
  disabled: boolean
  error: PlanDaySaveError | null
  onAdd: (alternative: PlanAlternativePlaceItem) => void
  resetsVisits?: boolean
}) {
  if (alternatives.length === 0) return null

  return (
    <div className="mt-6">
      <h3 className="text-body-1 text-fg font-semibold">{messages.plan.indoorAlternativesTitle}</h3>
      {resetsVisits && (
        <p className="text-body-2 text-fg-muted mt-1 break-keep">
          {messages.plan.visitResetOnAddNotice}
        </p>
      )}
      <ul className="[&>li+li]:border-border flex flex-col [&>li+li]:border-t">
        {alternatives.map((alternative) => (
          <PlanIndoorAlternativeRow
            key={alternative.placeId}
            alternative={alternative}
            place={places.get(alternative.placeId)}
            added={addedPlaceIds.has(alternative.placeId)}
            pending={pendingPlaceId === alternative.placeId}
            disabled={disabled}
            onAdd={onAdd}
          />
        ))}
      </ul>
      {error !== null && (
        <FormAlert
          className="mt-2"
          message={
            error.retriable ? `${messages.plan.addPlaceErrorTitle} ${error.message}` : error.message
          }
        />
      )}
    </div>
  )
}

function PlanIndoorAlternativeRow({
  alternative,
  place,
  added,
  pending,
  disabled,
  onAdd,
}: {
  alternative: PlanAlternativePlaceItem
  place: PlaceDetail | undefined
  added: boolean
  pending: boolean
  disabled: boolean
  onAdd: (alternative: PlanAlternativePlaceItem) => void
}) {
  const meta = [
    place === undefined ? null : shortAddress(place.addr1),
    messages.plan.distanceStraight.replace(
      '{distance}',
      formatDistance(alternative.distanceMeters),
    ),
  ].filter((part): part is string => part !== null)

  return (
    <li className="flex items-center gap-4 py-4">
      <Link
        href={`/places/${alternative.placeId}`}
        className="focus-visible:ring-brand-500 min-w-0 flex-1 rounded-md focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="text-title-2 text-fg block font-bold break-keep">{alternative.title}</span>
        <span className="text-body-2 text-fg-muted block tabular-nums">{meta.join(', ')}</span>
      </Link>
      {added ? (
        <span className="text-body-2 text-fg-muted shrink-0">{messages.plan.addPlaceAlready}</span>
      ) : (
        <Button
          variant="secondary"
          size="md"
          className="shrink-0"
          loading={pending}
          disabled={disabled && !pending}
          aria-label={fillTemplate(messages.plan.addPlaceLabel, { title: alternative.title })}
          onClick={() => onAdd(alternative)}
        >
          {messages.plan.addPlaceShort}
        </Button>
      )}
    </li>
  )
}
