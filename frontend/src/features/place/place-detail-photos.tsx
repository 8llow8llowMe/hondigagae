'use client'

import { type ReactNode, useCallback, useState } from 'react'
import Image from 'next/image'

import { PhotoViewer, type ViewerImage } from '@/features/place/photo-viewer'
import { TEXT_BUTTON_CLASS } from '@/features/place/place-section-parts'
import { imageSrc } from '@/lib/image/remote-host'
import { messages } from '@/lib/messages'
import { photoFitClass } from '@/lib/place/copyright'
import { placeIllustration } from '@/lib/place/illustration'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'
import type { PlaceImage } from '@/types/place'

/** 이용 조건은 사진마다 다를 수 있어 장마다 들고 간다 */
type DetailPhoto = ViewerImage & Pick<PlaceImage, 'cpyrhtDivCd'>

/** 허용한 호스트의 사진만 남긴다. 나머지는 `next/image` 가 받지 못한다 */
function toViewerImages(images: readonly PlaceImage[]): DetailPhoto[] {
  return images.flatMap((image) => {
    const src = imageSrc(image.originImgUrl)
    return src === null ? [] : [{ src, imgName: image.imgName, cpyrhtDivCd: image.cpyrhtDivCd }]
  })
}

/** 화면에 실제로 그릴 수 있는 사진 수 — 받지 못하는 호스트의 사진은 세지 않는다 */
export function viewablePhotoCount(images: readonly PlaceImage[]): number {
  return toViewerImages(images).length
}

function useViewer() {
  const [index, setIndex] = useState<number | null>(null)
  const close = useCallback(() => setIndex(null), [])
  return { index, open: setIndex, close }
}

const TILE_BUTTON =
  'focus-visible:ring-brand-500 absolute inset-0 cursor-zoom-in focus-visible:ring-2 focus-visible:-outline-offset-2 focus-visible:outline-none'

/**
 * 맨 위 사진 한 장. 좁은 화면은 가장자리까지, 웹은 본문 폭에 둥근 윗모서리로 선다.
 *
 * 칸 높이는 사진 비율과 무관하게 고정한다. 사진이 없으면 유형 일러스트가 같은 칸을 채운다.
 * `children` 은 사진 위에 뜨는 버튼 자리다(뒤로 · 공유). **글자는 올리지 않는다** — 사진마다
 * 밝기가 달라 읽힌다는 보장이 없다.
 *
 * 변경 금지 사진은 자르지 않고 버튼 아래에 전체를 세운다 (`photoFitClass`).
 */
export function PlaceHeroPhoto({
  images,
  title,
  contentTypeCode,
  banded,
  children,
}: {
  images: readonly PlaceImage[]
  title: string
  contentTypeCode: string | null
  /** 바로 아래에 하루 띠가 붙는지. 붙으면 아래 모서리를 둥글리지 않는다 */
  banded: boolean
  children?: ReactNode
}) {
  const photos = toViewerImages(images)
  const viewer = useViewer()
  const lead = photos[0]
  const illustration = placeIllustration(contentTypeCode)

  return (
    <div
      className={cn(
        'bg-band relative h-85 overflow-hidden md:h-125 lg:h-110',
        banded ? 'lg:rounded-t-lg' : 'lg:rounded-lg',
      )}
    >
      {lead !== undefined ? (
        <button
          type="button"
          onClick={() => viewer.open(0)}
          aria-label={fillTemplate(messages.place.galleryOpenAction, { index: '1' })}
          className={TILE_BUTTON}
        >
          <Image
            src={lead.src}
            alt={title}
            fill
            sizes="(min-width: 1024px) 716px, 100vw"
            preload
            // 위쪽 버튼(16 + 44)이 사진을 덮지 않게 비운다
            className={photoFitClass(lead.cpyrhtDivCd, 'pt-16')}
          />
        </button>
      ) : (
        illustration !== null && (
          // eslint-disable-next-line @next/next/no-img-element -- 이미 작은 정적 webp 다
          <img src={illustration} alt="" className="absolute inset-0 size-full object-cover" />
        )
      )}
      {children}
      <PhotoViewer
        images={photos}
        index={viewer.index}
        onIndexChange={viewer.open}
        onClose={viewer.close}
        title={title}
      />
    </div>
  )
}

/**
 * 소개 아래 사진 두 장과 출처 한 줄. 세 장을 넘으면 옆에 전부 보는 버튼이 선다.
 *
 * **사진이 한 장이면 그리지 않는다.** 첫 장은 맨 위 대표 사진이 이미 썼다. 그때 출처는 대표 사진
 * 바로 아래에 선다(`PlaceDetailSection`) — 이용 조건이라 어느 쪽이든 한 번은 적는다.
 */
export function PlacePhotoPair({
  images,
  title,
}: {
  images: readonly PlaceImage[]
  title: string
}) {
  const photos = toViewerImages(images)
  const viewer = useViewer()
  if (photos.length < 2) return null

  const pair = photos.slice(1, 3)

  return (
    <div className="px-6 md:px-0">
      <ul className={cn('grid gap-2', pair.length === 2 && 'grid-cols-2')}>
        {pair.map((photo, position) => (
          <li key={photo.src} className="bg-band relative h-45 overflow-hidden rounded-sm">
            <button
              type="button"
              onClick={() => viewer.open(position + 1)}
              aria-label={fillTemplate(messages.place.galleryOpenAction, {
                index: String(position + 2),
              })}
              className={TILE_BUTTON}
            >
              <Image
                src={photo.src}
                alt={photo.imgName ?? ''}
                fill
                sizes="(min-width: 1024px) 354px, 50vw"
                className={photoFitClass(photo.cpyrhtDivCd)}
              />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-4 pt-1">
        <p className="text-body-2 text-fg-muted">{messages.place.photoSource}</p>
        {photos.length > 1 + pair.length && (
          <button type="button" onClick={() => viewer.open(0)} className={TEXT_BUTTON_CLASS}>
            {fillTemplate(messages.place.galleryOpenAll, { count: String(photos.length) })}
          </button>
        )}
      </div>
      <PhotoViewer
        images={photos}
        index={viewer.index}
        onIndexChange={viewer.open}
        onClose={viewer.close}
        title={title}
      />
    </div>
  )
}
