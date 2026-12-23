import Link from 'next/link'

import { PlanItemTimeText, PlanTimelineRow } from '@/features/plan/plan-item-row'
import { placeMetaLine } from '@/lib/place/meta'
import { planItemTimeLabel } from '@/lib/plan/date'
import { isPlaceTargetOf } from '@/lib/plan/detail'
import type { SharedPlanItem } from '@/types/plan'

/**
 * 공유 일정의 한 줄. 일정 상세와 같은 시각 줄이고 체크 · 메모 · 편집이 없다 — 링크를 받은
 * 사람은 어디를 언제 가는지만 본다.
 */
export function SharedPlanItemRow({ item }: { item: SharedPlanItem }) {
  const { place } = item
  const meta = [
    item.itemType.code === 'PLACE' ? null : item.itemType.name,
    placeMetaLine(place?.addr1 ?? null, place?.indoor ?? null, null, ', '),
  ].filter((part): part is string => part !== null && part !== '')
  const href = isPlaceTargetOf(item.itemType.code, item.targetId)
    ? `/places/${item.targetId as string}`
    : null

  return (
    <PlanTimelineRow time={<PlanItemTimeText startTime={planItemTimeLabel(item.startTime)} />}>
      <h3 className="text-title-2 text-fg font-bold break-words break-keep">
        {href === null ? (
          item.title
        ) : (
          <Link
            href={href}
            className="focus-visible:ring-brand-500 rounded-sm hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            {item.title}
          </Link>
        )}
      </h3>
      {meta.length > 0 && (
        <p className="text-body-2 text-fg-muted line-clamp-2">{meta.join(', ')}</p>
      )}
    </PlanTimelineRow>
  )
}
