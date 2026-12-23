import Link from 'next/link'

import type { ReactNode } from 'react'

import { ChevronRightIcon } from '@/components/icons'
import { placeTypeLabel } from '@/features/place/filter-labels'
import { PetAllowanceBadge, petAllowanceTone } from '@/features/place/pet-allowance-badge'
import { PlaceCard } from '@/features/place/place-card'
import { PlacePhoto, type PlacePhotoSize } from '@/features/place/place-photo'
import { imageSrc } from '@/lib/image/remote-host'
import { listThumbnailSrc } from '@/lib/image/thumbnail'
import { messages } from '@/lib/messages'
import { placeIllustration } from '@/lib/place/illustration'
import { placeMetaLine } from '@/lib/place/meta'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import type { PlaceSummary } from '@/types/place'

/** "관광지, 제주시 한림읍, 실내" — 유형 · 위치 · 실내 여부 · 거리를 쉼표로 잇는다 */
export function placeRowMeta(place: PlaceSummary): string {
  return [
    placeTypeLabel(place),
    placeMetaLine(place.addr1, place.indoor, place.distanceMeters, ', '),
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(', ')
}

function PlaceStatus({ place }: { place: PlaceSummary }) {
  return (
    <PetAllowanceBadge
      tone={petAllowanceTone(place.petAllowanceType.code)}
      name={place.petAllowanceType.name}
    />
  )
}

/**
 * 장소 찾기 · 검색 랜딩의 한 칸. 웹에서는 사진 카드, 그 아래 폭에서는 행이다 (`PlaceCard`).
 */
export function PlaceSummaryCard({
  place,
  action,
  priority = false,
  headingLevel = 3,
}: {
  place: PlaceSummary
  action?: ReactNode
  priority?: boolean
  headingLevel?: 2 | 3
}) {
  return (
    <PlaceCard
      headingLevel={headingLevel}
      href={`/places/${place.placeId}`}
      title={place.title}
      meta={placeRowMeta(place)}
      status={<PlaceStatus place={place} />}
      photo={{
        // 웹에서 360 폭으로 서므로 큰 사진을 먼저 쓴다. 내려받는 크기는 `sizes` 가 정한다
        src: imageSrc(place.firstImage) ?? imageSrc(place.firstImage2),
        cpyrhtDivCd: place.cpyrhtDivCd,
        illustration: placeIllustration(place.contentType.code),
        emptyLabel: messages.place.noImage,
      }}
      action={action}
      priority={priority}
    />
  )
}

/**
 * 다른 화면의 구획 안에 서는 한 줄. 어느 폭에서도 행으로 남는다.
 *
 * 구분선은 이 행이 아니라 `SurfaceList` 가 긋는다. 행이 다시 그으면 첫 항목 위에 선이
 * 생기고 마지막 항목 아래는 두 줄이 된다.
 */
export function PlaceRow({
  place,
  inset = 'card',
  priority = false,
}: {
  place: PlaceSummary
  inset?: Inset
  priority?: boolean
}) {
  return (
    <li className={INSET_CLASS[inset]}>
      <Link
        href={`/places/${place.placeId}`}
        className="focus-visible:ring-brand-500 flex items-center gap-4 py-4 focus-visible:ring-2 focus-visible:-outline-offset-2 focus-visible:outline-none"
      >
        <PlaceRowContent place={place} priority={priority} />
        <ChevronRightIcon size={20} className="text-fg-subtle shrink-0" />
      </Link>
    </li>
  )
}

/**
 * 사진 + 이름 + 메타 + 상태. 바깥 여백과 오른쪽 버튼은 부르는 쪽이 갖는다
 * (`PlaceRow` · 지도 목록 · 일정 담기).
 *
 * `titleHref` 를 주면 이름만 링크다. 행 전체가 버튼이거나 옆에 버튼이 있을 때 쓴다.
 */
export function PlaceRowContent({
  place,
  titleHref,
  size = 'row',
  priority = false,
}: {
  place: PlaceSummary
  titleHref?: string
  size?: Exclude<PlacePhotoSize, 'card'>
  priority?: boolean
}) {
  return (
    <>
      <PlacePhoto
        src={listThumbnailSrc(place.firstImage2, place.firstImage)}
        cpyrhtDivCd={place.cpyrhtDivCd}
        illustration={placeIllustration(place.contentType.code)}
        emptyLabel={messages.place.noImage}
        size={size}
        priority={priority}
      />
      <div className="min-w-0 flex-1">
        <h3 className="text-title-2 text-fg line-clamp-2 font-bold break-words">
          {titleHref === undefined ? (
            place.title
          ) : (
            <Link
              href={titleHref}
              className="focus-visible:ring-brand-500 rounded-sm hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              {place.title}
            </Link>
          )}
        </h3>
        <p className="text-body-2 text-fg-muted line-clamp-1 tabular-nums">{placeRowMeta(place)}</p>
        <div className="mt-1 flex">
          <PlaceStatus place={place} />
        </div>
      </div>
    </>
  )
}
