'use client'

import { EmergencyOptionChip } from '@/features/emergency/emergency-option-chip'
import { formatDistance } from '@/lib/format/distance'
import { messages } from '@/lib/messages'
import { RADIUS_OPTIONS } from '@/lib/url/emergency-filters'

const OPTIONS = RADIUS_OPTIONS.map((radius) => ({ value: radius, label: formatDistance(radius) }))

/** 조회 반경 칩. 네 값을 줄에 다 펴지 않고 시트에서 고른다 */
export function EmergencyRadiusChip({
  radius,
  onRadiusChange,
}: {
  radius: number
  onRadiusChange: (next: number) => void
}) {
  return (
    <EmergencyOptionChip
      label={messages.emergency.radiusLabel.replace('{radius}', formatDistance(radius))}
      selected={radius !== RADIUS_OPTIONS[0]}
      sheetTitle={messages.emergency.radiusSheetTitle}
      groupLabel={messages.emergency.radiusGroupLabel}
      value={radius}
      options={OPTIONS}
      onApply={onRadiusChange}
    />
  )
}
