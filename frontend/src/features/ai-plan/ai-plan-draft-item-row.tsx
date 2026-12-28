import { Badge } from '@/components/badge'
import { CloseIcon, PlusIcon } from '@/components/icons'
import { PlanTimelineRow } from '@/features/plan/plan-item-row'
import { itemTypeLabel } from '@/lib/ai-plan/item-type'
import { formatDistance } from '@/lib/format/distance'
import { isLongTrip } from '@/lib/geo/distance'
import { messages } from '@/lib/messages'
import { travelDurationLabel } from '@/lib/plan/travel-time'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'
import type { AiPlanScheduleItem } from '@/types/ai-plan'

export type AiPlanDraftItemRowProps = {
  item: AiPlanScheduleItem
  /** 보강 조회로 얻은 `주소, 실내여부`. 초안에는 없는 값이다 */
  meta?: string | undefined
  /** 더 이상 조회되지 않는 장소 — `PLAN_004` 의 원인 후보 */
  delisted?: boolean
  /** 담기에서 뺀 항목. 지우지 않고 취소선으로 남긴다 */
  excluded?: boolean
  /** 직전 항목에서의 직선거리. 일자의 첫 항목이거나 좌표를 모르면 null */
  distanceMeters?: number | null
  /** 담으면 들어갈 추천 시각 `HH:mm` */
  startTime?: string | null
  /** 장소가 있는 항목만 요약 시트를 연다 */
  onSelect?: () => void
  /** 빼기 · 다시 넣기. 장소가 없는 항목과 이미 담은 초안에는 없다 */
  onToggleExcluded?: () => void
}

/**
 * 초안 항목 한 줄. 일정 상세와 같은 시간 줄이다.
 *
 * 순번과 사진은 두지 않는다. 순서는 시각이 말하고, 사진은 이름을 눌러 여는 시트에 있다.
 */
export function AiPlanDraftItemRow({
  item,
  meta,
  delisted = false,
  excluded = false,
  distanceMeters = null,
  startTime = null,
  onSelect,
  onToggleExcluded,
}: AiPlanDraftItemRowProps) {
  const title = (item.title ?? '').trim()
  const note = (item.note ?? '').trim()
  const titleLabel = title === '' ? messages.aiPlan.itemTitleUnknown : title
  // 장소가 대부분이라 장소라는 말은 붙이지 않는다
  const typeLabel = item.itemType === 'PLACE' ? null : itemTypeLabel(item.itemType)
  const metaLine = [typeLabel, meta].filter((part) => part !== null && part !== undefined)
  const toggleLabel = fillTemplate(
    excluded ? messages.aiPlan.itemIncludeLabel : messages.aiPlan.pinnedRemoveLabel,
    { title: titleLabel },
  )

  return (
    <PlanTimelineRow
      time={
        startTime === null ? null : (
          <span className="text-body-2 text-fg font-semibold tabular-nums">
            <span className="sr-only">{messages.aiPlan.itemTimeSrLabel} </span>
            <time dateTime={startTime}>{startTime}</time>
          </span>
        )
      }
      trailing={
        onToggleExcluded === undefined ? null : (
          <button
            type="button"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={onToggleExcluded}
            className="bg-band text-fg hover:bg-border focus-visible:ring-brand-500 flex size-11.5 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {excluded ? <PlusIcon size={20} /> : <CloseIcon size={20} />}
          </button>
        )
      }
    >
      <div className={cn('pr-3', excluded && 'opacity-60')}>
        <h3
          className={cn(
            'text-title-2 text-fg font-bold break-words break-keep',
            excluded && 'line-through',
          )}
        >
          {onSelect === undefined ? (
            titleLabel
          ) : (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={onSelect}
              className="focus-visible:after:ring-brand-500 cursor-pointer text-left after:absolute after:-inset-y-1 after:right-0 after:left-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2"
            >
              {titleLabel}
            </button>
          )}
        </h3>
        {metaLine.length > 0 && (
          <p className="text-body-2 text-fg-muted break-keep">{metaLine.join(', ')}</p>
        )}
        {delisted && <Badge tone="danger">{messages.aiPlan.itemPlaceDelisted}</Badge>}
        {note !== '' && <p className="text-body-2 text-fg break-words break-keep">{note}</p>}
        <DraftItemDistance meters={distanceMeters} />
      </div>
    </PlanTimelineRow>
  )
}

/** 직선거리다. 30km 를 넘으면 색과 문장이 함께 경고한다 */
function DraftItemDistance({ meters }: { meters: number | null }) {
  if (meters === null) return null
  const long = isLongTrip(meters)

  return (
    <p className={cn('text-body-2 tabular-nums', long ? 'text-metric-low-700' : 'text-fg-muted')}>
      {messages.plan.distanceFromPrevious
        .replace('{distance}', formatDistance(meters))
        .replace('{duration}', travelDurationLabel(meters))}
      {long && messages.plan.longTripSuffix}
    </p>
  )
}
