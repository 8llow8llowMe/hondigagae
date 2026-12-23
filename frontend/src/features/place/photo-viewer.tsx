'use client'

import { useCallback, useEffect, useId, useRef } from 'react'
import Image from 'next/image'

import { Button } from '@/components/button'
import { CloseIcon } from '@/components/icons'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { toBody } from '@/lib/ui/body-portal'
import { useOverlay } from '@/lib/ui/overlay'

/** 뷰어가 그리는 한 장. `src` 판정은 `PhotoGallery` 가 이미 끝냈다 */
export type ViewerImage = { src: string; imgName: string | null }

/**
 * PhotoViewer — 장소 사진을 크게 본다. 흰 판 위에 장소 이름, 사진, 몇 장째인지와 출처,
 * 이전 · 다음이 선다.
 *
 * **`object-contain` 이다.** 목록의 칸은 높이를 지키려고 사진을 잘라 보여 주지만, 크게 보려고
 * 연 자리에서는 가장자리까지 보여야 한다. 원천 사진에는 세로와 파노라마가 섞여 있다.
 *
 * 공용 `Modal` 은 확인 창 폭(384)이라 사진에 좁아 틀을 따로 둔다. 닫기 · 스크롤 잠금 · 포커스
 * 복귀는 같은 `useOverlay` 를 쓰고, 왼쪽 · 오른쪽 화살표 키로도 넘긴다.
 */
export function PhotoViewer({
  images,
  /** 열려 있으면 보고 있는 사진의 0-based 위치, 닫혀 있으면 `null` */
  index,
  onIndexChange,
  onClose,
  /** 장소명 — 첫 사진의 alt 로 쓴다 (갤러리와 같은 규칙) */
  title,
}: {
  images: readonly ViewerImage[]
  index: number | null
  onIndexChange: (index: number) => void
  onClose: () => void
  title: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const base = useId()
  const open = index !== null

  useOverlay({ open, onClose, containerRef: panelRef })

  /*
    좌우 키. `useOverlay` 는 Esc 만 맡으므로 이동은 여기서 건다.

    **닫혀 있으면 걸지 않는다** — 뷰어가 닫힌 상세 화면에서 방향키를 누르면 페이지가
    가로로 스크롤되어야 하고, 그것을 이 컴포넌트가 가로채면 안 된다.
  */
  const last = images.length - 1
  useEffect(() => {
    if (index === null) return

    function onKeyDown(event: KeyboardEvent) {
      if (index === null) return

      if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault()
        onIndexChange(index - 1)
      }
      if (event.key === 'ArrowRight' && index < last) {
        event.preventDefault()
        onIndexChange(index + 1)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [index, last, onIndexChange])

  const goPrev = useCallback(() => {
    if (index !== null && index > 0) onIndexChange(index - 1)
  }, [index, onIndexChange])

  const goNext = useCallback(() => {
    if (index !== null && index < last) onIndexChange(index + 1)
  }, [index, last, onIndexChange])

  if (index === null) return null

  const current = images[index]
  if (current === undefined) return null

  const titleId = `${base}-title`

  return toBody(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-10">
      {/* 배경은 누르면 닫힌다. Esc 와 닫기 버튼이 같은 일을 해 읽기 순서에서는 뺀다 */}
      <button
        type="button"
        aria-hidden
        tabIndex={-1}
        onClick={onClose}
        className="overlay-backdrop absolute inset-0"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-bg relative flex max-h-full w-full max-w-3xl flex-col gap-4 rounded-xl p-6 shadow-lg outline-none"
      >
        <div className="flex shrink-0 items-center justify-between gap-3">
          <h2
            id={titleId}
            className="text-title-1 text-fg min-w-0 flex-1 truncate font-bold tracking-tight"
          >
            {title}
            <span className="sr-only"> {messages.place.galleryViewerTitle}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={messages.common.close}
            className="text-fg hover:bg-band focus-visible:ring-brand-500 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <CloseIcon size={22} />
          </button>
        </div>

        {/* 사진 비율과 무관하게 칸 높이를 지킨다. 넘겨도 버튼 자리가 움직이지 않는다 */}
        <div className="bg-band relative h-[50dvh] min-h-0 overflow-hidden rounded-sm">
          <Image
            key={current.src}
            src={current.src}
            alt={index === 0 ? title : (current.imgName ?? '')}
            fill
            sizes="(min-width: 768px) 720px, 100vw"
            // 둥근 모서리(4)가 사진 귀퉁이를 깎지 않을 만큼 띄운다
            className="object-contain p-1"
          />
        </div>

        <p aria-live="polite" className="text-body-2 text-fg-muted shrink-0 tabular-nums">
          {fillTemplate(messages.place.galleryPosition, {
            index: index + 1,
            total: images.length,
          })}
        </p>

        {images.length > 1 && (
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="lg"
              onClick={goPrev}
              disabled={index === 0}
              aria-label={messages.place.galleryPrevAction}
            >
              {messages.place.galleryPrev}
            </Button>
            <Button
              size="lg"
              onClick={goNext}
              disabled={index === last}
              aria-label={messages.place.galleryNextAction}
            >
              {messages.place.galleryNext}
            </Button>
          </div>
        )}
      </div>
    </div>,
  )
}
