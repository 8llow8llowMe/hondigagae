'use client'

import Image from 'next/image'
import Link from 'next/link'

import { Button } from '@/components/button'
import { FormAlert } from '@/components/form-alert'
import { PetAllowanceBadge, petAllowanceTone } from '@/features/place/pet-allowance-badge'
import { placeRowMeta } from '@/features/place/place-row'
import { ADD_ROW_CLASS } from '@/features/plan/plan-add-place-rows'
import { listThumbnailSrc } from '@/lib/image/thumbnail'
import { messages } from '@/lib/messages'
import { photoFitClass } from '@/lib/place/copyright'
import { placeIllustration } from '@/lib/place/illustration'
import { addPlaceConfirmNotice, type AddPlaceConfirmReason } from '@/lib/plan/add-place-confirm'
import type { PlanDaySaveError } from '@/lib/plan/save-error'
import { fillTemplate } from '@/lib/text/template'
import type { PlaceSummary } from '@/types/place'

/**
 * 일정에 담는 목록의 행 — 아트보드 없음(F2 가 새로 정한 화면).
 *
 * **행 전체를 링크로 감싸지 않는다.** `<a>` 안에 `<button>` 을 넣을 수 없기 때문이다.
 * 대신 **제목만 링크**로 두어 담기 전에 장소를 확인할 수 있게 한다 — 목록 응답에는 적합도가
 * 없어서(`screen-inventory.md` §3) 이름·주소·태그만으로 판단해야 하는데, 그것만으로
 * 결정하라고 하는 것은 "의사결정 지원" 이 아니다 (DESIGN.md §1). 뒤로가기로 돌아온다.
 *
 * **액션 열은 고정 폭이다.** `담기` 버튼과 `이미 담았어요` 문구는 폭이 달라, 감싸지 않으면
 * 앞의 내용 열이 행마다 15px 씩 밀려 제목·태그의 우측 정렬이 들쭉날쭉해진다 (실측).
 * 목록은 훑는 것이라 열이 흔들리면 못 쓴다 (`place-row.tsx` 의 같은 판단).
 */
export function PlanAddPlaceRow({
  place,
  added,
  pending,
  disabled,
  error,
  confirmReason = null,
  onAdd,
}: {
  place: PlaceSummary
  /** **그 일자에** 이미 담겼다. 서버가 중복을 막지 않아 화면이 막는다 (F5-4) */
  added: boolean
  pending: boolean
  /** 다른 담기가 진행 중 — 일괄 교체라 동시에 두 개를 보내면 하나가 진다 */
  disabled: boolean
  /**
   * **이 행에서** 난 실패. 화면 위쪽에 모아 두면 무한 스크롤 아래에서 담다 실패했을 때
   * 알림이 화면 밖이라 아무 일도 안 일어난 것처럼 보인다 — 토스트를 버린 이유가 그대로
   * 무력화된다 (F4).
   */
  error: PlanDaySaveError | null
  /**
   * **이 행이 한 번 더 확인을 기다린다** — 동반 불가 · 미확인 장소의 첫 누름 뒤다 (#1383 · D24-4).
   * 이유를 행 안에 한 줄로 말하고, 같은 `담기` 를 한 번 더 누르면 담긴다.
   */
  confirmReason?: AddPlaceConfirmReason | null
  onAdd: (place: PlaceSummary) => void
  /**
   * 좌우 여백 축. **이 행을 담는 곳이 정한다** (`PlaceRow` 와 같은 규칙).
   *
   * 기본은 카드 안(16/20)이다 — 목록 갈래에서 이 행은 L1 카드 안에 든다 (#451).
   * **지도 갈래의 SDK 실패 폴백 목록은 카드가 아니라 페이지 위**라 `main`(16/40)을
   * 넘긴다: 그 목록은 `PlaceListSection inset="main"` 이고 위 안내 줄도 `md:px-10`
   * 이어서, 여기서 20 을 쓰면 768 이상에서 행만 20px 안쪽으로 들어간다
   * (`place-map-view.tsx` 의 폴백 주석이 못박아 둔 규칙이다).
   */
}) {
  return (
    /*
      **3a 로 옮겼다** (#451). 목록 갈래에서 이 행은 L1 카드 안에 들어가므로 기본 인셋이
      페이지 값(16/40)이 아니라 카드 값(16/20)이다 — 카드가 이미 페이지에서 한 번 들어와
      있어 안쪽까지 40 을 주면 내용이 두 번 밀린다 (`DESIGN.md §0`). **지도 폴백은 카드가
      아니라 `main` 이라** 그쪽만 `inset` 을 넘겨 되돌린다. 구분선은 `SurfaceList` 가 항목
      사이에만 그으므로 `last` 는 없다.
    */
    <li className={ADD_ROW_CLASS}>
      <div className="flex items-center gap-4 py-4">
        <PlaceThumb place={place} />
        <div className="min-w-0 flex-1">
          <h2 className="text-title-2 text-fg line-clamp-2 font-bold break-words break-keep">
            <Link
              href={`/places/${place.placeId}`}
              className="focus-visible:ring-brand-500 rounded-sm hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              {place.title}
            </Link>
          </h2>
          <p className="text-body-2 text-fg-muted line-clamp-2 break-keep tabular-nums">
            {placeRowMeta(place)}
          </p>
          <PetAllowanceBadge
            tone={petAllowanceTone(place.petAllowanceType.code)}
            name={place.petAllowanceType.name}
          />
        </div>
        <div className="shrink-0">
          {added ? (
            <span className="text-body-2 text-fg-muted">{messages.plan.addPlaceAlready}</span>
          ) : (
            <Button
              variant="secondary"
              size="md"
              loading={pending}
              disabled={disabled && !pending}
              aria-label={fillTemplate(
                confirmReason === null
                  ? messages.plan.addPlaceLabel
                  : messages.plan.addPlaceConfirmLabel,
                { title: place.title },
              )}
              onClick={() => onAdd(place)}
            >
              {messages.plan.addPlaceShort}
            </Button>
          )}
        </div>
      </div>
      {confirmReason !== null && (
        <p role="status" className="text-body-2 text-fg mb-3 font-medium break-keep">
          {addPlaceConfirmNotice(confirmReason)}
        </p>
      )}

      {error !== null && (
        <FormAlert
          className="mb-3"
          message={
            error.retriable ? `${messages.plan.addPlaceErrorTitle} ${error.message}` : error.message
          }
        />
      )}
    </li>
  )
}

/** 64px 정사각. 장소 목록의 사진보다 작다 — 여기서는 고르는 일이 먼저다 */
function PlaceThumb({ place }: { place: PlaceSummary }) {
  const src = listThumbnailSrc(place.firstImage2, place.firstImage)
  const illustration = placeIllustration(place.contentType.code)
  return (
    <div className="bg-band relative size-16 shrink-0 overflow-hidden rounded-sm">
      {src !== null ? (
        <Image src={src} alt="" fill sizes="64px" className={photoFitClass(place.cpyrhtDivCd)} />
      ) : illustration !== null ? (
        // eslint-disable-next-line @next/next/no-img-element -- 저장소의 SVG 라 최적화 대상이 아니다
        <img src={illustration} alt="" className="absolute inset-0 size-full object-cover" />
      ) : null}
    </div>
  )
}
