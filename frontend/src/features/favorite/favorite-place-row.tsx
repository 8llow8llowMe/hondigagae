'use client'

import { FormAlert } from '@/components/form-alert'
import { PET_ALLOWANCE_LABEL } from '@/features/place/filter-labels'
import { PetAllowanceBadge, type PetAllowanceTone } from '@/features/place/pet-allowance-badge'
import { BookmarkButtonView } from '@/features/place/place-bookmark-button'
import { PlaceCard } from '@/features/place/place-card'
import { imageSrc } from '@/lib/image/remote-host'
import { messages } from '@/lib/messages'
import { placeIllustration } from '@/lib/place/illustration'
import { placeMetaLine } from '@/lib/place/meta'
import type { FavoritePlaceItem } from '@/types/favorite'

/**
 * 저장한 장소 한 칸. 장소 찾기와 같은 `PlaceCard` 다.
 *
 * **해제한 뒤에도 칸이 남는다.** 북마크가 빈 모양으로 바뀔 뿐이라 잘못 눌렀으면 같은 자리를
 * 다시 눌러 되돌린다 (`lib/favorite/retain.ts`).
 *
 * **요약을 못 받은 곳은 이름 대신 안내를 적는다.** 칸을 통째로 감추면 저장한 개수와 목록이
 * 어긋난다. 상세로 가는 링크는 그대로라 열어서 확인할 수 있다.
 */
export function FavoritePlaceRow({
  item,
  unsaved,
  pending,
  disabled,
  error,
  index,
  onToggle,
}: {
  item: FavoritePlaceItem
  /** 방금 해제한 곳. 칸은 남기고 버튼만 저장으로 바뀐다 */
  unsaved: boolean
  pending: boolean
  /** 다른 칸의 요청이 도는 동안 */
  disabled: boolean
  error: string | null
  index: number
  onToggle: (item: FavoritePlaceItem, index: number) => void
}) {
  const missing = item.title === null

  return (
    <PlaceCard
      headingLevel={2}
      href={`/places/${item.placeId}`}
      title={item.title ?? messages.favorite.missingTitle}
      meta={missing ? messages.favorite.missingDescription : favoriteMeta(item)}
      metaWrap={missing}
      photo={{
        src: imageSrc(item.firstImage),
        cpyrhtDivCd: item.cpyrhtDivCd,
        illustration: placeIllustration(item.contentTypeCode ?? null),
        typeName: item.contentTypeName,
        emptyLabel: messages.place.noImage,
      }}
      {...(item.petAllowanceName !== null && {
        status: (
          <PetAllowanceBadge
            tone={allowanceToneByName(item.petAllowanceName)}
            name={item.petAllowanceName}
          />
        ),
      })}
      action={
        <BookmarkButtonView
          title={item.title}
          saved={!unsaved}
          pending={pending}
          disabled={disabled}
          onToggle={() => onToggle(item, index)}
        />
      }
      notice={error === null ? undefined : <FormAlert className="mb-3" message={error} />}
    />
  )
}

/** 그림도 없는 유형만 사진 칸에 글로 적힌다. 나머지는 메타 줄에 붙여 유형을 잃지 않는다 */
function favoriteMeta(item: FavoritePlaceItem): string | null {
  const typeInPhoto =
    imageSrc(item.firstImage) === null && placeIllustration(item.contentTypeCode ?? null) === null
  const parts = [
    typeInPhoto ? null : item.contentTypeName,
    placeMetaLine(item.addr, item.indoor, null, ', '),
    item.indoor === null ? messages.place.rowIndoorUnknown : null,
  ].filter((part): part is string => part !== null && part !== '')
  return parts.length === 0 ? null : parts.join(', ')
}

/**
 * 저장 목록 응답에는 동반 여부의 코드가 없고 이름만 온다. **글자는 서버 이름 그대로 쓰고**
 * 색만 이름으로 고른다. 모르는 이름이면 색을 입히지 않는다.
 */
function allowanceToneByName(name: string): PetAllowanceTone {
  if (name === PET_ALLOWANCE_LABEL.ALLOWED) return 'allowed'
  if (name === PET_ALLOWANCE_LABEL.PARTIALLY_ALLOWED) return 'partial'
  if (name === PET_ALLOWANCE_LABEL.NOT_ALLOWED) return 'blocked'
  return 'other'
}
