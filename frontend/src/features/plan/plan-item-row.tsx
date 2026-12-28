import Link from 'next/link'

import type { ReactNode } from 'react'

import { Badge } from '@/components/badge'
import { FormAlert } from '@/components/form-alert'
import { CheckIcon } from '@/components/icons'
import { METRIC_BADGE_TONE } from '@/components/metric'
import { PlanItemMemo, type PlanItemMemoEdit } from '@/features/plan/plan-item-memo'
import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { formatDistance } from '@/lib/format/distance'
import { isLongTrip } from '@/lib/geo/distance'
import { messages } from '@/lib/messages'
import { placeMetaLine } from '@/lib/place/meta'
import { placeHrefFromPlan } from '@/lib/place/plan-context'
import { isPlaceTarget, type PlanItemRowModel } from '@/lib/plan/detail'
import { planItemMemoView } from '@/lib/plan/item-memo'
import type { PlanDaySaveError } from '@/lib/plan/save-error'
import { formatStartTime } from '@/lib/plan/start-time'
import type { TimeOrderIssue } from '@/lib/plan/time-order'
import { travelDurationLabel } from '@/lib/plan/travel-time'
import { visitToggleForm } from '@/lib/plan/visit-toggle'
import { walkCourseMetaLine } from '@/lib/plan/walk-course-meta'
import { itemWalkSafetyView } from '@/lib/plan/walk-safety'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'
import type { PlanItemWalkSafetyItem } from '@/types/plan'

export type PlanItemVisit = {
  pending: boolean
  error: PlanDaySaveError | null
  onToggle: (visited: boolean) => void
  compact: boolean
  canMark: boolean
}

export type PlanItemTime = {
  onOpen: () => void
  /** 저장 뒤 이 단추로 포커스를 돌려준다 (`data-plan-time-chip`) */
  focusKey: string
}

export function timeChipFocusKey(day: number, index: number): string {
  return `${day}:${index}`
}

/**
 * 시간 줄 하나: 왼쪽에 시각, 가운데 내용, 오른쪽에 행동. 다음 줄이 있으면 시각 아래로 선을
 * 잇는다. 상세 · 브리핑 · 공유 화면이 같은 모양을 쓴다.
 */
export function PlanTimelineRow({
  time,
  trailing,
  footer,
  children,
}: {
  time: ReactNode
  trailing?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <li className="before:bg-border relative pb-6 pl-14 before:absolute before:top-7 before:bottom-0 before:left-4.5 before:w-0.5 last:before:hidden">
      <div className="absolute top-0.5 left-0">{time}</div>
      <div className="flex items-start justify-between gap-4">
        <div className="relative min-w-0 flex-1">{children}</div>
        {trailing !== undefined && trailing !== null && <div className="shrink-0">{trailing}</div>}
      </div>
      {footer}
    </li>
  )
}

/**
 * 일정 항목 한 줄. 이름을 누르면 장소로 가고, 왼쪽 시각을 누르면 시각을 고친다.
 *
 * 사진과 순번 배지는 두지 않는다. 순서는 시간 줄이 말하고, 사진은 장소 화면에 있다.
 */
export function PlanItemRow({
  model,
  visit,
  walkSafety,
  dayPetConditionApplied = false,
  time,
  timeIssue = null,
  planId,
  memoEdit,
  note,
}: {
  model: PlanItemRowModel
  planId?: string | undefined
  /** 위치 아래 한 줄. 브리핑이 `날씨는 이곳 기준이에요` 를 적는다 */
  note?: string | undefined
  visit?: PlanItemVisit | undefined
  time?: PlanItemTime
  memoEdit?: PlanItemMemoEdit | undefined
  timeIssue?: TimeOrderIssue | null
  walkSafety?: PlanItemWalkSafetyItem | undefined
  dayPetConditionApplied?: boolean
}) {
  const { item } = model
  const startTime = formatStartTime(item.startTime)
  const memo = planItemMemoView(item.memo)
  const showPetConditionNote = dayPetConditionApplied && walkSafety?.petConditionApplied === false
  const href = isPlaceTarget(item)
    ? placeHrefFromPlan(
        item.targetId as string,
        planId === undefined ? null : { planId, day: item.day },
      )
    : null

  return (
    <PlanTimelineRow
      time={
        time === undefined ? (
          <PlanItemTimeText startTime={startTime} />
        ) : (
          <PlanItemTimeButton
            title={item.title}
            startTime={startTime}
            onOpen={time.onOpen}
            focusKey={time.focusKey}
          />
        )
      }
      trailing={
        visit !== undefined && visitToggleForm(item.visited, visit) !== 'hidden' ? (
          <PlanItemVisitToggle item={item} visit={visit} />
        ) : null
      }
      footer={
        visit !== undefined && visit.error !== null ? (
          <FormAlert className="mt-2" message={visit.error.message} />
        ) : null
      }
    >
      <h3 className={cn('text-title-2 font-bold break-words', item.visited && 'text-fg-muted')}>
        {href === null ? (
          item.title
        ) : (
          <Link
            href={href}
            className="focus-visible:after:ring-brand-500 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2"
          >
            {item.title}
          </Link>
        )}
      </h3>
      <PlanItemMeta item={item} />
      {note !== undefined && <p className="text-body-2 text-fg">{note}</p>}
      <PlanItemWalkSafety walkSafety={walkSafety} timed={startTime !== null} />
      {startTime !== null && timeIssue !== null && (
        <p>
          <Badge tone="danger">
            {timeIssue === 'backward'
              ? messages.plan.itemTimeBackward
              : messages.plan.itemTimeOverlap}
          </Badge>
        </p>
      )}
      {showPetConditionNote && (
        <p className="text-body-2 text-fg-muted">{messages.plan.walkSafetyPetConditionMissing}</p>
      )}
      <PlanItemDistance model={model} />
      {memo !== null && <PlanItemMemo memo={memo} title={item.title} edit={memoEdit} />}
    </PlanTimelineRow>
  )
}

/** `식사, 제주시, 야외` — 유형이 장소뿐이면 유형은 빼고, 사라진 장소는 그 사실만 말한다 */
export function PlanItemMeta({ item }: { item: PlanItemRowModel['item'] }) {
  const { place, walkCourse } = item
  if (isPlaceTarget(item) && place === null) {
    return <p className="text-body-2 text-danger-700">{messages.plan.editMissingPlaceMark}</p>
  }
  const meta = [
    item.itemType.code === 'PLACE' ? null : item.itemType.name,
    placeMetaLine(place?.addr1 ?? null, place?.indoor ?? null, null, ', ') ??
      walkCourseMetaLine(walkCourse),
  ].filter((part): part is string => part !== null && part.length > 0)
  if (meta.length === 0) return null
  return <p className="text-body-2 text-fg-muted line-clamp-2">{meta.join(', ')}</p>
}

/** 시각이 있어야 서버가 판정한다. 시각이 없는 줄은 등급 대신 까닭 문장만 남는다 */
function PlanItemWalkSafety({
  walkSafety,
  timed,
}: {
  walkSafety: PlanItemWalkSafetyItem | undefined
  timed: boolean
}) {
  if (walkSafety === undefined) return null
  const view = itemWalkSafetyView(walkSafety)
  if (view.kind === 'hidden') return null
  if (view.kind !== 'badge') return <p className="text-body-2 text-fg-muted">{view.text}</p>
  if (!timed) return null

  const feelsLike = formatStandaloneCelsius(walkSafety.feelsLikeCelsius ?? null)
  return (
    <p className="text-body-2 flex flex-wrap items-center gap-x-1.5">
      <Badge tone={METRIC_BADGE_TONE[view.tone]}>
        <span>
          <span>{`${messages.common.metricAxisWalkSafety} `}</span>
          {view.label}
        </span>
      </Badge>
      {feelsLike !== null && (
        <span className="text-fg-muted tabular-nums">
          {messages.plan.walkSafetyFeelsLikeLabel} {feelsLike}℃
        </span>
      )}
    </p>
  )
}

/** 다녀옴 동그라미(46). 다녀온 줄은 먹색으로 찬다 */
function PlanItemVisitToggle({
  item,
  visit,
}: {
  item: PlanItemRowModel['item']
  visit: PlanItemVisit
}) {
  return (
    <button
      type="button"
      aria-label={item.visited ? messages.plan.visitedAction : messages.plan.visitAction}
      aria-pressed={item.visited}
      aria-busy={visit.pending || undefined}
      disabled={visit.pending}
      onClick={() => visit.onToggle(!item.visited)}
      className={cn(
        'flex size-11.5 cursor-pointer items-center justify-center rounded-full transition-colors',
        'focus-visible:ring-brand-500 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        'disabled:cursor-progress disabled:opacity-50',
        item.visited ? 'bg-fg text-fg-inverse' : 'bg-band text-fg hover:bg-border',
      )}
    >
      <CheckIcon size={20} />
    </button>
  )
}

/** 시각을 고칠 수 없는 화면(공유 · 브리핑)의 왼쪽 글자. 시각이 없으면 비워 둔다 */
export function PlanItemTimeText({ startTime }: { startTime: string | null }) {
  if (startTime === null) return null
  return (
    <p className="text-body-2 text-fg pt-1 font-semibold tabular-nums">
      <span className="sr-only">{messages.plan.startTimeSrLabel} </span>
      <time dateTime={startTime}>{startTime}</time>
    </p>
  )
}

function PlanItemTimeButton({
  title,
  startTime,
  onOpen,
  focusKey,
}: {
  title: string
  startTime: string | null
  onOpen: () => void
  focusKey: string
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-plan-time-chip={focusKey}
      aria-label={
        startTime === null
          ? fillTemplate(messages.plan.itemTimeAddLabel, { title })
          : fillTemplate(messages.plan.itemTimeEditLabel, { title, time: startTime })
      }
      onClick={onOpen}
      className={cn(
        'bg-bg text-body-2 focus-visible:ring-brand-500 relative z-10 cursor-pointer rounded-sm py-1 text-left font-semibold whitespace-nowrap tabular-nums',
        "after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] focus-visible:ring-2 focus-visible:outline-none",
        startTime === null ? 'text-fg-muted hover:text-fg' : 'text-fg',
      )}
    >
      {startTime === null ? (
        messages.plan.itemTimeAddAction
      ) : (
        <time dateTime={startTime}>{startTime}</time>
      )}
    </button>
  )
}

function PlanItemDistance({ model }: { model: PlanItemRowModel }) {
  if (model.distanceKind === null || model.distanceMeters === null) return null
  const template =
    model.distanceKind === 'lodging'
      ? messages.plan.distanceFromLodging
      : messages.plan.distanceFromPrevious
  const long = isLongTrip(model.distanceMeters)

  return (
    <p className={cn('text-body-2 tabular-nums', long ? 'text-accent-700 font-medium' : 'text-fg')}>
      {template
        .replace('{distance}', formatDistance(model.distanceMeters))
        .replace('{duration}', travelDurationLabel(model.distanceMeters))}
      {long && messages.plan.longTripSuffix}
    </p>
  )
}
