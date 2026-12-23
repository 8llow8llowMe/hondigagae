'use client'

import { useMemo, useState } from 'react'

import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { OUTLINE_ACTION_CLASS } from '@/features/plan/page-shell'
import { planDayAnchorId } from '@/features/plan/plan-day-section'
import { PlanItemRow, type PlanItemVisit } from '@/features/plan/plan-item-row'
import { PlanRouteMap } from '@/features/plan/plan-route-map'
import { directionsUrl } from '@/lib/geo/map-link'
import { messages } from '@/lib/messages'
import type { BriefingTarget } from '@/lib/plan/briefing'
import { basisItemId, nextDestination, toPlanRouteModel } from '@/lib/plan/briefing-day'
import { planItemMapCoord } from '@/lib/plan/detail'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { PlanItemDetail } from '@/types/plan'

/** 브리핑이 상세에서 고른 그날 (#1415 D15-2) — 뷰가 `groupItemsByDay` · `lodgingBasisFor` 로 만든다 */
export type BriefingDayPlan = {
  items: PlanItemDetail[]
  lodgingBasis: PlanItemDetail | null
}

/** 빈 날 — 예전 `ScheduleCard` 의 것을 옮겼다. 두 카드가 같이 쓴다 */
export function BriefingScheduleEmpty({ planId, day }: { planId: string; day: number }) {
  return (
    // 구획 제목 바로 아래라 상태의 세로 여백을 걷고 글줄 축만 맞춘다
    <div className={INSET_CLASS.card}>
      <EmptyState
        flush
        title={messages.plan.briefingScheduleEmptyTitle}
        headingLevel={3}
        action={
          <ButtonLink href={`/plans/${planId}/days/${day}/add`} variant="secondary" size="sm">
            {messages.plan.briefingScheduleEmptyAction}
          </ButtonLink>
        }
      />
    </div>
  )
}

/**
 * 그날 일정 전체와 동선 지도 (#1415). 장소 행은 장소로 가고 방문 체크는 여행 당일에만 선다.
 * 순서와 시각은 `이 날 일정 보기`(상세)에서 고친다. 지도가 실패하면 지도만 접힌다.
 */
export function BriefingDayTimeline({
  planId,
  day,
  kind,
  plan,
  representativePlaceId,
  representativePlaceTitle,
  visitOf,
}: {
  planId: string
  day: number
  kind: BriefingTarget['kind']
  plan: BriefingDayPlan
  representativePlaceId: string | null
  representativePlaceTitle: string | null
  visitOf?: ((planItemId: string) => PlanItemVisit) | undefined
}) {
  const [mapFailed, setMapFailed] = useState(false)
  const model = useMemo(() => toPlanRouteModel(plan.items, plan.lodgingBasis), [plan])

  if (plan.items.length === 0) return <BriefingScheduleEmpty planId={planId} day={day} />

  const basisId = basisItemId(plan.items, representativePlaceId)
  const visited = plan.items.filter((item) => item.visited).length
  const next = nextDestination(plan.items, kind)
  const nextCoord = next === null ? null : planItemMapCoord(next)
  const directions =
    next === null || nextCoord === null
      ? null
      : directionsUrl({ name: next.title, lat: nextCoord.lat, lng: nextCoord.lng })

  return (
    <div className={cn('flex flex-col items-stretch gap-4', INSET_CLASS.card)}>
      <p className="text-body-1 text-fg-muted tabular-nums">
        {messages.plan.briefingScheduleCounts
          .replace('{count}', String(plan.items.length))
          .replace('{visited}', String(visited))}
      </p>

      <ol className="mt-1">
        {plan.items.map((item) => (
          <PlanItemRow
            key={item.planItemId}
            model={{ item, distanceMeters: null, distanceKind: null }}
            planId={planId}
            visit={visitOf?.(item.planItemId)}
            note={item.planItemId === basisId ? messages.plan.briefingScheduleBasisTag : undefined}
          />
        ))}
      </ol>

      {/* 기준 장소가 그날 항목에 없는 갈래 (D15-3) */}
      {basisId === null && representativePlaceTitle !== null && (
        <p className="text-caption text-fg-muted break-keep">
          {fillTemplate(messages.plan.briefingScheduleBasisPlace, {
            title: representativePlaceTitle,
          })}
        </p>
      )}

      {!mapFailed && <PlanRouteMap model={model} day={day} onFailure={() => setMapFailed(true)} />}

      {model.omittedCount > 0 && (
        <p className="text-caption text-fg-subtle">
          {messages.map.routeOmitted.replace('{n}', String(model.omittedCount))}
        </p>
      )}

      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
        <ButtonLink href={`/plans/${planId}#${planDayAnchorId(day)}`} variant="secondary" size="md">
          {messages.plan.briefingScheduleOpenDay}
        </ButtonLink>
        {directions !== null && next !== null && (
          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(OUTLINE_ACTION_CLASS, 'text-body-2 min-h-11 px-4 break-keep')}
          >
            {fillTemplate(messages.plan.briefingScheduleDirections, { title: next.title })}
          </a>
        )}
      </div>
    </div>
  )
}
