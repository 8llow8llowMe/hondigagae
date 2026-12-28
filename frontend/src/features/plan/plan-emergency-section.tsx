import { Badge } from '@/components/badge'
import { EmptyState } from '@/components/empty-state'
import {
  CallButton,
  DirectionsRound,
  shortFacilityAddress,
} from '@/features/emergency/facility-row'
import { formatDistance } from '@/lib/format/distance'
import { mapSearchUrl } from '@/lib/geo/map-link'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import type { PlanEmergencyFacility, PlanEmergencyResponse } from '@/types/emergency'

/**
 * 일정 응급 브리핑 — 가는 곳마다 가까운 병원·약국 (#125).
 *
 * **방문 장소가 절 하나다.** "이 바다 근처에서 아프면 어디로" 가 질문이라 제목에 일차와 장소를
 * 같이 적는다. 768 이상은 두 단으로 흐른다. 절마다 병원 수가 달라 격자로 놓으면 짧은 절 옆이
 * 비어, 단(`columns`)으로 채운다. 읽는 순서는 왼쪽 단을 다 내려간 뒤 오른쪽이다.
 */
export function PlanEmergencySection({ data }: { data: PlanEmergencyResponse }) {
  const spots = data.days.flatMap((day) => day.spots.map((spot) => ({ day: day.day, spot })))

  if (spots.length === 0) {
    return (
      <EmptyState
        title={messages.plan.emergencyEmptyTitle}
        description={messages.plan.emergencyEmptyDescription}
        inset="main"
      />
    )
  }

  return (
    <div className="px-6 md:columns-2 md:gap-10 md:px-0 lg:gap-14">
      {spots.map(({ day, spot }) => (
        <section
          key={spot.planItemId}
          aria-labelledby={`emergency-${spot.planItemId}`}
          className="mb-11 break-inside-avoid md:mb-14"
        >
          <h2
            id={`emergency-${spot.planItemId}`}
            className="text-title-2 md:text-title-1 text-fg font-bold tracking-tight break-words break-keep"
          >
            {fillTemplate(messages.plan.emergencySpotTitle, {
              day: String(day),
              spot: spot.title,
            })}
          </h2>
          {spot.facilities.length === 0 ? (
            <p className="text-body-1 text-fg-muted mt-1.5 break-keep">
              {messages.plan.emergencySpotEmpty}
            </p>
          ) : (
            <ul className="divide-border mt-2 divide-y">
              {spot.facilities.map((facility) => (
                <FacilityRow key={`${facility.name}-${facility.addr}`} facility={facility} />
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}

/**
 * 시설 한 곳. 계약에 좌표가 없어 길찾기는 이름과 주소로 찾는 지도 링크다.
 * 병원 화면의 행과 같은 버튼을 쓴다.
 */
function FacilityRow({ facility }: { facility: PlanEmergencyFacility }) {
  const address = shortFacilityAddress(facility.addr)
  return (
    <li className="flex items-center gap-4 py-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-title-2 text-fg font-bold break-words break-keep">
          {facility.name}
        </span>
        <span className="text-body-2 text-fg-muted break-keep tabular-nums">
          {[formatDistance(facility.distanceMeters), address]
            .filter((part) => part !== null)
            .join(', ')}
        </span>
        {(facility.open24 || facility.typeName !== '동물병원') && (
          <span className="flex flex-wrap items-center gap-x-3">
            {facility.open24 && (
              <Badge tone="status-open" strong>
                {messages.plan.emergencyOpen24}
              </Badge>
            )}
            {/* 약국만 종류를 적는다. 나머지는 모두 병원이다 */}
            {facility.typeName !== '동물병원' && <Badge>{facility.typeName}</Badge>}
          </span>
        )}
        {!facility.operatingHoursKnown && (
          <span className="text-body-2 text-accent-700 break-keep">
            {messages.plan.emergencyHoursUnknown}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 md:gap-3">
        <DirectionsRound name={facility.name} href={mapSearchUrl(facility.name, facility.addr)} />
        <CallButton name={facility.name} tel={facility.tel} />
      </div>
    </li>
  )
}
