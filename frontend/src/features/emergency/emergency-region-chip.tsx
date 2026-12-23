'use client'

import { EmergencyOptionChip } from '@/features/emergency/emergency-option-chip'
import { JEJU_REGION_CODES, type JejuRegionCode } from '@/lib/geo/jeju-regions'
import { messages } from '@/lib/messages'

/**
 * 어디를 기준으로 찾나. 고르지 않으면 내 위치(없으면 제주 중심)다 —
 * 칩이 그 기준을 그대로 말해 지금 목록이 어디서 센 것인지 늘 보인다.
 */
export function EmergencyRegionChip({
  regionCode,
  onRegionChange,
  basisLabel,
  noneLabel,
}: {
  regionCode: JejuRegionCode | null
  onRegionChange: (next: JejuRegionCode | null) => void
  /** 칩에 보이는 지금 기준 */
  basisLabel: string
  /** 시트의 첫 선택지 — 지역을 고르지 않은 상태의 이름 */
  noneLabel: string
}) {
  return (
    <EmergencyOptionChip<JejuRegionCode | null>
      label={basisLabel}
      selected={regionCode !== null}
      sheetTitle={messages.emergency.regionSheetTitle}
      groupLabel={messages.emergency.regionGroupLabel}
      value={regionCode}
      options={[
        { value: null, label: noneLabel },
        ...JEJU_REGION_CODES.map((code) => ({
          value: code,
          label: messages.emergency.regionLabel[code],
        })),
      ]}
      onApply={onRegionChange}
    />
  )
}
