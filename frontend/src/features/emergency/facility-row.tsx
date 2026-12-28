'use client'

import type { ReactNode } from 'react'

import { Badge } from '@/components/badge'
import { DirectionsIcon, PhoneIcon } from '@/components/icons'
import { OUTLINE_ACTION_CLASS } from '@/features/plan/page-shell'
import { summarizeTodayHours, todayHoursLabel } from '@/lib/emergency/operating-hours'
import { formatDistance } from '@/lib/format/distance'
import { directionsUrl } from '@/lib/geo/map-link'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { NearbyFacilityItem } from '@/types/emergency'

/**
 * 긴급 시설 한 곳을 그리는 조각들.
 *
 * - `FacilityRow` 목록 행 — 왼쪽에 이름·시간·주소, 오른쪽에 길찾기·전화 원 버튼.
 *   급할 때 한 번에 눌러야 하므로 두 버튼은 접거나 선택 뒤로 숨기지 않는다.
 * - `FacilityFeature` 맨 앞에 크게 세우는 한 곳.
 * - `FacilityRowContent` 지도 목록에서 선택 버튼으로 감쌀 내용만. 링크를 갖지 않는다 —
 *   `<a>` 를 `<button>` 안에 넣을 수 없다.
 *
 * **진료시간은 읽을 수 있을 때만 오늘 한 줄로 줄인다** (#654 E-4). 읽지 못하면 서버 원문을
 * 그대로 그리고, 서버 `openNow` 와 어긋나면 요약을 버린다 (`lib/emergency/operating-hours.ts`).
 * 약국을 따로 묶지 않고 유형 표시로만 가른다 — 거리가 먼저다.
 */
export function FacilityRow({
  facility,
  showDistance,
  inset = 'card',
  openImplied = false,
  typeImplied = false,
  statusImplied = false,
  now = new Date(),
}: {
  facility: NearbyFacilityItem
  showDistance: boolean
  inset?: Inset
  /** 목록 전체가 지금 문 연 곳이면 행마다 `진료 중` 을 되풀이하지 않는다 */
  openImplied?: boolean
  /** 약국만 보는 목록이면 행마다 `동물약국` 을 되풀이하지 않는다 */
  typeImplied?: boolean
  /** 묶음 제목이 상태를 이미 말하면 행마다 되풀이하지 않는다 (`오늘 여는 병원`) */
  statusImplied?: boolean
  /** 오늘 시각을 요약하는 기준. 테스트가 갈래마다 다른 시각을 넣는다 */
  now?: Date
}) {
  return (
    <li data-facility={facility.facilityId} className={INSET_CLASS[inset]}>
      <div className="flex items-center gap-4 py-4">
        <div className="min-w-0 flex-1">
          <FacilityRowContent
            facility={facility}
            showDistance={showDistance}
            openImplied={openImplied}
            typeImplied={typeImplied}
            statusImplied={statusImplied}
            now={now}
          />
        </div>
        <FacilityActions facility={facility} />
      </div>
    </li>
  )
}

/** 길찾기 · 전화 원 버튼 둘. 순서는 시안대로 전화가 오른쪽 끝(엄지 쪽)이다 */
export function FacilityActions({ facility }: { facility: NearbyFacilityItem }) {
  return (
    <div className="flex shrink-0 items-center gap-2 md:gap-3">
      <DirectionsButton facility={facility} />
      <CallButton name={facility.name} tel={facility.tel} />
    </div>
  )
}

/** 이름 · 상태 · 시간 · 주소. 지도 목록과 목록 행이 같은 내용을 쓴다 */
export function FacilityRowContent({
  facility,
  showDistance,
  openImplied = false,
  typeImplied = false,
  statusImplied = false,
  now = new Date(),
}: {
  facility: NearbyFacilityItem
  showDistance: boolean
  openImplied?: boolean
  typeImplied?: boolean
  statusImplied?: boolean
  now?: Date
}) {
  const pharmacy = facility.facilityType.code === 'ANIMAL_PHARMACY' && !typeImplied
  const showStatus = !statusImplied && !(openImplied && facility.openNow === true)
  const showHours = !(statusImplied && !facility.operatingHoursKnown)

  return (
    <span className="flex w-full min-w-0 flex-col">
      <span className="text-title-2 text-fg font-bold break-words break-keep">{facility.name}</span>
      {(pharmacy || facility.open24 || showStatus) && (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {facility.open24 && (
            <Badge tone="status-open" strong>
              {messages.emergency.open24}
            </Badge>
          )}
          {showStatus && <OpenStatus openNow={facility.openNow} />}
          {pharmacy && <Badge>{facility.facilityType.name}</Badge>}
        </span>
      )}
      {showHours && <FacilityHours facility={facility} now={now} />}
      <FacilityWhere facility={facility} showDistance={showDistance} />
    </span>
  )
}

/** `1.3km, 제주시 연북로 100` — 거리가 있으면 먼저 읽힌다 */
function FacilityWhere({
  facility,
  showDistance,
}: {
  facility: NearbyFacilityItem
  showDistance: boolean
}) {
  const address = shortFacilityAddress(facility.addr)
  return (
    <>
      {(showDistance || address !== null) && (
        <span className="text-body-2 text-fg-muted break-keep">
          {showDistance && <FacilityDistance facility={facility} />}
          {showDistance && address !== null && ', '}
          {address}
        </span>
      )}
      {facility.tel === null && (
        <span className="text-body-2 text-accent-700 break-keep">
          {messages.emergency.telMissing}
        </span>
      )}
    </>
  )
}

/** 거리 한 조각. 기준점을 모르면 부르지 않는다 */
export function FacilityDistance({
  facility,
  className,
}: {
  facility: NearbyFacilityItem
  className?: string
}) {
  return (
    <span data-facility-distance className={cn('text-fg font-semibold tabular-nums', className)}>
      {formatDistance(facility.distanceMeters)}
    </span>
  )
}

/** 모든 곳이 제주라 `제주특별자치도` 는 덜어 낸다. 나머지 주소는 자르지 않는다 */
export function shortFacilityAddress(addr: string): string | null {
  const short = addr.replace(/^제주특별자치도\s*/, '').trim()
  return short === '' ? null : short
}

/** `연중무휴` 뒤에 `휴무` 를 붙이지 않는다 */
function restLabel(restDate: string | null): string | null {
  if (restDate === null || restDate.trim() === '') return null
  return restDate.includes('무휴') ? restDate : `${restDate} ${messages.emergency.restPrefix}`
}

function FacilityHours({ facility, now }: { facility: NearbyFacilityItem; now: Date }) {
  if (!facility.operatingHoursKnown || facility.operatingHours === null) {
    return (
      <span className="text-body-2 text-accent-700 break-keep">
        {messages.emergency.hoursUnknown}
      </span>
    )
  }

  const rest = restLabel(facility.restDate)
  const today = summarizeTodayHours(facility, now)

  if (today === null) {
    return (
      <>
        <span className="text-body-2 text-fg-muted line-clamp-2 tabular-nums">
          {facility.operatingHours}
        </span>
        {/* 원문은 상태와 어긋나 보일 수 있다 — 알려진 상태가 있을 때만 그 사실을 적는다 */}
        {facility.openNow !== null && (
          <span className="text-caption text-fg-muted break-keep">
            {messages.emergency.hoursRawMismatch}
          </span>
        )}
        {rest !== null && (
          <span className="text-body-2 text-fg-muted break-keep tabular-nums">{rest}</span>
        )}
      </>
    )
  }

  const line = [todayHoursLabel(today), rest].filter((part) => part !== null).join(', ')
  if (line === '') return null
  return <span className="text-body-2 text-fg-muted break-keep tabular-nums">{line}</span>
}

/**
 * 영업 상태. **등급 색(metric-*)을 쓰지 않는다** — 척도가 아니라 열림/닫힘 두 값이다.
 * 모르는 것은 닫힘이 아니라 모름이라 색을 주지 않는다.
 */
function OpenStatus({ openNow }: { openNow: boolean | null }) {
  if (openNow === null) return <Badge>{messages.emergency.statusUnknown}</Badge>
  return (
    <Badge tone={openNow ? 'status-open' : 'status-closed'} strong={openNow}>
      {openNow ? messages.emergency.statusOpen : messages.emergency.statusClosed}
    </Badge>
  )
}

/**
 * 맨 앞 한 곳을 두르는 칸. 목록과 섞이지 않게 테두리로 가르고, 768 미만은 칸 대신 아랫선만 긋는다 —
 * 좁은 폭에서 안쪽 여백까지 두면 전화 버튼이 줄어든다.
 */
export const FEATURE_BOX_CLASS =
  'border-border max-md:border-b max-md:pb-6 md:rounded-lg md:border md:p-5'

/**
 * 맨 앞에 크게 세우는 한 곳. 전화가 화면에서 가장 큰 버튼이다.
 *
 * `compact` 는 지도 위에 뜨는 카드다 — 휴무 줄을 접고 글자를 한 단 줄인다.
 */
export function FacilityFeature({
  facility,
  showDistance,
  compact = false,
  headingLevel = 2,
  now = new Date(),
  children,
}: {
  facility: NearbyFacilityItem
  showDistance: boolean
  compact?: boolean
  headingLevel?: 2 | 3
  now?: Date
  children?: ReactNode
}) {
  const Heading = `h${headingLevel}` as const
  const address = shortFacilityAddress(facility.addr)
  const today = summarizeTodayHours(facility, now)
  const hours = today === null ? null : todayHoursLabel(today)
  // 이 칸에 선 곳은 목록에서 빠진다. 한 줄로 못 줄인 시간은 원문을 여기서 보인다 (#654)
  const rest = compact || today === null ? null : restLabel(facility.restDate)

  return (
    <div data-facility={facility.facilityId}>
      <p className={cn('text-body-1 font-semibold', facility.openNow !== true && 'text-fg-muted')}>
        {facility.openNow === true ? (
          <span className="text-status-open-700">
            {facility.open24
              ? messages.emergency.featuredOpen24
              : messages.emergency.featuredOpenNow}
          </span>
        ) : facility.openNow === false ? (
          <span className="text-status-closed-700">{messages.emergency.statusClosed}</span>
        ) : (
          messages.emergency.statusUnknown
        )}
      </p>
      <Heading
        className={cn(
          'text-fg mt-1 font-bold break-words break-keep',
          compact ? 'text-title-2' : 'text-title-1 tracking-tight',
        )}
      >
        {facility.name}
      </Heading>
      <p className="text-body-2 text-fg-muted break-keep tabular-nums">
        {showDistance && (
          <>
            <FacilityDistance facility={facility} />
            {', '}
          </>
        )}
        {[address, hours, rest].filter((part) => part !== null).join(', ')}
      </p>
      {today === null && (
        <div className="flex flex-col">
          <FacilityHours facility={facility} now={now} />
        </div>
      )}
      {facility.tel === null && (
        <p className="text-body-2 text-accent-700 break-keep">{messages.emergency.telMissing}</p>
      )}
      {children}
      <div className="mt-4 flex max-w-115 gap-2">
        {facility.tel !== null && (
          <a
            href={telHref(facility.tel)}
            aria-label={fillTemplate(messages.emergency.callLabel, { name: facility.name })}
            className="bg-fg text-fg-inverse text-body-1 hover:bg-fg/85 focus-visible:ring-brand-500 flex h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-md font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <PhoneIcon size={20} />
            {messages.emergency.call}
          </a>
        )}
        <DirectionsSquare facility={facility} />
      </div>
    </div>
  )
}

function DirectionsSquare({ facility }: { facility: NearbyFacilityItem }) {
  const href = directionsUrl({ name: facility.name, lat: facility.lat, lng: facility.lng })
  if (href === null) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={fillTemplate(messages.emergency.directionsLabel, { name: facility.name })}
      className={cn(OUTLINE_ACTION_CLASS, 'size-13 shrink-0')}
    >
      <DirectionsIcon size={22} />
    </a>
  )
}

const telHref = (tel: string): string => `tel:${tel.replace(/[^\d+]/g, '')}`

const ROUND_BASE = 'flex size-11.5 shrink-0 items-center justify-center rounded-full bg-band'
const ROUND_LIVE =
  'text-fg hover:bg-border transition-colors focus-visible:ring-brand-500 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none'

/**
 * 전화 원 버튼(46). 번호가 없으면 흐린 자리만 남기고 이유는 내용 쪽 글이 말한다.
 * 이름을 읽는 기술에는 시설 이름까지 붙인다 — 목록에 같은 "전화하기" 가 수십 개다.
 */
export function CallButton({ name, tel }: { name: string; tel: string | null }) {
  if (tel === null) {
    return (
      <span aria-hidden className={cn(ROUND_BASE, 'text-fg-subtle opacity-50')}>
        <PhoneIcon size={20} />
      </span>
    )
  }
  const label = fillTemplate(messages.emergency.callLabel, { name })
  return (
    <a href={telHref(tel)} aria-label={label} title={label} className={cn(ROUND_BASE, ROUND_LIVE)}>
      <PhoneIcon size={20} />
    </a>
  )
}

/** 길찾기 원 버튼 — 카카오맵을 새 창으로 연다. 좌표가 없으면 흐린 자리만 남긴다 */
export function DirectionsButton({ facility }: { facility: NearbyFacilityItem }) {
  return (
    <DirectionsRound
      name={facility.name}
      href={directionsUrl({ name: facility.name, lat: facility.lat, lng: facility.lng })}
    />
  )
}

/** 동그란 길찾기 버튼. 갈 곳을 모르면(`null`) 자리만 남긴다 */
export function DirectionsRound({ name, href }: { name: string; href: string | null }) {
  if (href === null) {
    return (
      <span aria-hidden className={cn(ROUND_BASE, 'text-fg-subtle opacity-50')}>
        <DirectionsIcon size={20} />
      </span>
    )
  }
  const label = fillTemplate(messages.emergency.directionsLabel, { name })
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={cn(ROUND_BASE, ROUND_LIVE)}
    >
      <DirectionsIcon size={20} />
    </a>
  )
}

/** 글자 버튼 길찾기 — 장소 지도의 시설 요약이 쓴다. 좌표가 없으면 그리지 않는다 */
export function DirectionsLink({ facility }: { facility: NearbyFacilityItem }) {
  const href = directionsUrl({ name: facility.name, lat: facility.lat, lng: facility.lng })
  if (href === null) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(OUTLINE_ACTION_CLASS, 'h-11')}
    >
      {messages.map.directions}
    </a>
  )
}
