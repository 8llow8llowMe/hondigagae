import Link from 'next/link'

import { Badge } from '@/components/badge'
import { Checkbox } from '@/components/checkbox'
import { FormAlert } from '@/components/form-alert'
import { Surface } from '@/components/surface'
import { CallButton, DirectionsRound } from '@/features/emergency/facility-row'
import { formatDistance } from '@/lib/format/distance'
import { mapSearchUrl } from '@/lib/geo/map-link'
import { messages } from '@/lib/messages'
import type { NearestHospital } from '@/lib/plan/briefing-extras'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import type { PlanPackingDetailItem } from '@/types/plan'

/**
 * 브리핑의 남은 준비물. **체크만 받는다** — 추가 · 삭제 · 추천은 일정 상세가 맡는다.
 *
 * 다 챙겼거나 목록이 없으면 자리를 만들지 않는다. 방금 체크한 것도 재조회 전까지 여기서
 * 바로 빠지므로, 실수로 눌렀으면 상세에서 되돌린다.
 */
export function BriefingPacking({
  items,
  onCheck,
  error,
}: {
  items: readonly PlanPackingDetailItem[]
  onCheck: (packingItemId: string) => void
  error: string | null
}) {
  if (items.length === 0 && error === null) return null

  return (
    <Surface title={messages.plan.briefingPackingHeading}>
      <div className={INSET_CLASS.card}>
        <ul>
          {items.map((item) => (
            <li key={item.packingItemId}>
              <Checkbox
                id={`briefing-packing-${item.packingItemId}`}
                label={item.name}
                checked={item.checked}
                onCheckedChange={() => onCheck(item.packingItemId)}
              />
            </li>
          ))}
        </ul>
        <FormAlert message={error} />
      </div>
    </Surface>
  )
}

/** 그날 가는 곳에서 가장 가까운 동물병원 한 곳. 나머지는 병원 화면으로 보낸다 */
export function BriefingHospital({
  planId,
  hospital,
}: {
  planId: string
  hospital: NearestHospital | null
}) {
  if (hospital === null) return null
  const { facility, spotTitle } = hospital

  return (
    <Surface title={messages.plan.briefingHospitalHeading}>
      <div className={INSET_CLASS.card}>
        <div className="flex items-center gap-4 py-4">
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="text-title-2 text-fg font-bold break-words break-keep">
              {facility.name}
            </h3>
            <p className="text-body-2 text-fg-muted break-keep tabular-nums">
              {fillTemplate(messages.plan.briefingHospitalDistance, {
                spot: spotTitle,
                distance: formatDistance(facility.distanceMeters) ?? '',
              })}
            </p>
            {facility.open24 && (
              <Badge tone="status-open" strong>
                {messages.plan.emergencyOpen24}
              </Badge>
            )}
            {!facility.operatingHoursKnown && (
              <p className="text-body-2 text-accent-700 break-keep">
                {messages.plan.emergencyHoursUnknown}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-3">
            <DirectionsRound
              name={facility.name}
              href={mapSearchUrl(facility.name, facility.addr)}
            />
            <CallButton name={facility.name} tel={facility.tel} />
          </div>
        </div>
        <Link
          href={`/plans/${planId}/emergency`}
          className="text-body-2 text-fg focus-visible:ring-brand-500 inline-flex min-h-11 items-center rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {messages.plan.briefingHospitalMore}
        </Link>
      </div>
    </Surface>
  )
}
