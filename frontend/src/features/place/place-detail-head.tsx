import type { ReactNode } from 'react'

import { ClockIcon, DirectionsIcon, PawIcon, PhoneIcon, PinIcon } from '@/components/icons'
import { Skeleton } from '@/components/skeleton'
import {
  hoursFact,
  locationFact,
  petFact,
  type PlaceFact,
  placeLeadLine,
  placeSayLine,
} from '@/features/place/place-detail-summary'
import { directionsUrl } from '@/lib/geo/map-link'
import { messages } from '@/lib/messages'
import { parseHomepage } from '@/lib/place/homepage'
import type {
  HourlyWalkSafetyItem,
  PlaceCongestionResponse,
  PlaceSuitabilityResponse,
  WalkSafetyResponse,
} from '@/types/insight'
import type { PlaceDetail } from '@/types/place'

export const DETAIL_HEADING_ID = 'place-detail-heading'

/**
 * 상세의 첫 줄 — 장소 이름, 갈 수 있는지, 여행 적합 점수, 근거 세 줄, 전화 · 길찾기 · 홈페이지.
 *
 * 이 자리만 읽고도 갈지 말지 정할 수 있어야 한다. 아래 구획들은 여기서 한 말의 근거다.
 */
export function PlaceDetailHead({
  place,
  petName,
  petSizeCode,
  suitability,
  walk,
  hourly,
  congestion,
  leadLoading,
  trip,
  children,
}: {
  place: PlaceDetail
  petName: string | null
  petSizeCode: string | null
  suitability: PlaceSuitabilityResponse | null
  walk: WalkSafetyResponse | null
  hourly: readonly HourlyWalkSafetyItem[]
  congestion: PlaceCongestionResponse | null
  /** 점수나 산책 판정을 아직 받는 중. 줄 높이를 잡아 둔다 */
  leadLoading: boolean
  trip: boolean
  /** 저장 · 담기 줄 */
  children?: ReactNode
}) {
  const lead = placeLeadLine({ suitability, walk, hourly, petName, trip })
  const hours = hoursFact(place, congestion)

  return (
    <header className="px-6 md:px-0">
      <h1
        id={DETAIL_HEADING_ID}
        className="text-display text-fg font-bold tracking-tight break-words"
      >
        {place.title}
      </h1>
      <p className="text-title-1 text-fg pt-1 font-bold tracking-tight break-keep">
        {placeSayLine(place, petName, petSizeCode)}
      </p>
      {leadLoading ? (
        <Skeleton variant="text" className="mt-2 h-5 w-4/5" />
      ) : (
        lead !== null && (
          <p className="text-body-1 text-fg-muted pt-2 font-normal break-keep">{lead}</p>
        )
      )}

      <ul aria-label={messages.place.factsLabel} className="flex flex-col gap-5 pt-5">
        <FactRow icon={PawIcon} fact={petFact(place)} />
        {hours !== null && <FactRow icon={ClockIcon} fact={hours} />}
        <FactRow icon={PinIcon} fact={locationFact(place)} />
      </ul>

      <ContactLinks place={place} />
      {children}
    </header>
  )
}

function FactRow({ icon: Icon, fact }: { icon: typeof PawIcon; fact: PlaceFact }) {
  return (
    <li className="flex gap-4">
      <span aria-hidden className="flex h-6 shrink-0 items-center">
        <Icon size={20} className="text-fg" />
      </span>
      <div className="min-w-0">
        <p className="text-body-1 text-fg break-keep">{fact.title}</p>
        {fact.note !== null && <p className="text-body-2 text-fg-muted break-keep">{fact.note}</p>}
      </div>
    </li>
  )
}

const CONTACT_LINK =
  'bg-band text-fg hover:bg-border focus-visible:ring-brand-500 text-body-1 inline-flex h-11 items-center gap-2 rounded-md px-4 font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none'

/** 있는 연락처만 버튼이 된다. 셋 다 없으면 줄도 없다 */
function ContactLinks({ place }: { place: PlaceDetail }) {
  const homepage = parseHomepage(place.homepage)
  const directions = directionsUrl({ name: place.title, lat: place.lat, lng: place.lng })
  if (place.tel === null && directions === null && homepage === null) return null

  return (
    <div className="flex flex-wrap gap-2 pt-6">
      {place.tel !== null && (
        <a href={telHref(place.tel)} className={CONTACT_LINK}>
          <PhoneIcon size={18} aria-hidden />
          {messages.place.callAction}
        </a>
      )}
      {directions !== null && (
        <a href={directions} target="_blank" rel="noopener noreferrer" className={CONTACT_LINK}>
          <DirectionsIcon size={18} aria-hidden />
          {messages.map.directions}
        </a>
      )}
      {homepage !== null && (
        <a href={homepage.href} target="_blank" rel="noopener noreferrer" className={CONTACT_LINK}>
          {messages.place.homepageAction}
        </a>
      )}
    </div>
  )
}

/** 표기에는 괄호와 공백이 섞인다. `tel:` 에는 숫자와 `+` 만 남긴다 */
export function telHref(tel: string): string {
  return `tel:${tel.replace(/[^\d+]/g, '')}`
}
