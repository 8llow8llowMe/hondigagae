'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'

import { PlanRouteMap } from '@/features/plan/plan-route-map'
import { formatDistance } from '@/lib/format/distance'
import { routeCamera, type RouteSelection, selectedIdForDay } from '@/lib/map/route'
import type { MapSdkFailure } from '@/lib/map/sdk'
import { messages } from '@/lib/messages'
import { toPlanRouteModel } from '@/lib/plan/briefing-day'
import { lodgingBasisFor, type PlanDayGroup } from '@/lib/plan/detail'
import { clampRouteDay } from '@/lib/plan/route-day'
import { INSET_CLASS } from '@/lib/ui/inset'
import type { PlanItemDetail } from '@/types/plan'

/**
 * 고른 날의 동선 지도와 한 줄 설명. 날은 위 일자 칩(`PlanDayJump`)이 `?day=` 로 고른다.
 * 찍을 곳이 없거나 지도를 못 불러오면 통째로 빠진다. 아래 일정만으로도 순서는 읽힌다.
 */
export function PlanRouteCard({
  totalDays,
  days,
}: {
  totalDays: number
  days: PlanDayGroup<PlanItemDetail>[]
}) {
  const searchParams = useSearchParams()
  const [selection, setSelection] = useState<RouteSelection>(null)
  const [failure, setFailure] = useState<MapSdkFailure | null>(null)

  const selectedDay = clampRouteDay(searchParams.get('day'), totalDays)
  const selectedId = selectedIdForDay(selection, selectedDay)
  const group = days.find((candidate) => candidate.day === selectedDay)
  const model = useMemo(
    () => toPlanRouteModel(group?.items ?? [], lodgingBasisFor(selectedDay, days)),
    [group, days, selectedDay],
  )

  if (routeCamera(model.stops) === null || failure !== null) return null

  const caption = (
    model.totalStraightMeters > 0 ? messages.plan.routeCaption : messages.plan.routeCaptionSingle
  )
    .replace('{day}', String(selectedDay))
    .replace('{n}', String(model.stops.length))
    .replace('{distance}', formatDistance(model.totalStraightMeters))

  return (
    <section aria-label={messages.map.routeHeading} className={INSET_CLASS.card}>
      <PlanRouteMap
        model={model}
        day={selectedDay}
        selectedId={selectedId}
        onSelect={(id) => setSelection({ day: selectedDay, id })}
        onFailure={setFailure}
      />
      <p className="text-caption text-fg-muted mt-2 tabular-nums">{caption}</p>
      {model.omittedCount > 0 && (
        <p className="text-caption text-fg-muted mt-1">
          {messages.map.routeOmitted.replace('{n}', String(model.omittedCount))}
        </p>
      )}
    </section>
  )
}
