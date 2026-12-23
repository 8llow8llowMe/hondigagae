import type { ReactNode, Ref } from 'react'

import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

/**
 * `/places` 지도 화면의 자리 배치. 데이터와 지도는 `PlaceMapView` 가 쥐고 여기는 칸만 나눈다.
 *
 * - 모바일: 제목 · 검색 · 조건이 위에 서고 남은 높이를 지도가 채운다. 목록은 바닥 시트다.
 * - 태블릿: 제목 줄 아래에 높이 460 지도, 그 아래로 목록이 이어진다.
 * - 웹: 왼쪽 480 칸에 제목부터 목록까지 서고 오른쪽 지도는 스크롤해도 그 자리에 붙는다.
 *
 * DOM 순서는 제목 · 목록 · 지도다. 좁은 화면에서만 `order` 로 지도를 목록 위에 올린다.
 */
export function PlaceMapBoard({
  paneRef,
  listId,
  listOpen,
  onToggleList,
  head,
  list,
  canvas,
  research,
  tools,
  notice,
  sheet,
  picked,
}: {
  /** 지도가 차지한 칸. 고른 핀을 카드에 가리지 않게 옮길 때 이 상자를 잰다 */
  paneRef?: Ref<HTMLDivElement>
  listId: string
  /** 웹에서 왼쪽 칸이 펼쳐져 있는지 */
  listOpen: boolean
  onToggleList: () => void
  head: ReactNode
  list: ReactNode
  canvas: ReactNode
  research: ReactNode
  tools: ReactNode
  notice: ReactNode
  sheet: ReactNode
  picked: ReactNode
}) {
  const toggleLabel = listOpen ? messages.map.collapsePanel : messages.map.expandPanel

  return (
    <div
      className={cn(
        'map-page-height flex flex-col',
        listOpen && 'lg:grid lg:grid-cols-[480px_1fr] lg:items-start',
      )}
    >
      <div id={listId} className={cn('contents lg:pb-10', listOpen ? 'lg:block' : 'lg:hidden')}>
        <div className="order-1 pt-4 pb-3 md:px-10 md:pt-5 md:pb-0 lg:pe-6">{head}</div>
        <div className="order-3 hidden md:block md:px-10 md:pt-5 md:pb-12 lg:pe-6 lg:pt-3">
          {list}
        </div>
      </div>

      <div
        ref={paneRef}
        className={cn(
          'map-side-height relative order-2 min-h-0 min-w-0 flex-1 md:mt-5 md:h-115 md:flex-none lg:sticky lg:top-(--header-h) lg:mt-0',
          listOpen && 'lg:border-border lg:border-l',
        )}
      >
        {/* 전역 푸터가 지도 아래에 끼지 않게 하는 표식이다 (`globals.css` 의 `:has()` 규칙) */}
        <span hidden className="map-canvas-height" />
        {canvas}

        <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex flex-col items-center gap-2 px-16">
          {research}
          {notice}
        </div>
        <div className="pointer-events-none absolute top-4 right-4 z-30">{tools}</div>

        <button
          type="button"
          onClick={onToggleList}
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="bg-bg border-border text-fg-muted hover:text-fg focus-visible:ring-brand-500 absolute top-1/2 left-0 z-30 hidden h-12 w-6 -translate-y-1/2 items-center justify-center rounded-r-md border border-l-0 focus-visible:ring-2 focus-visible:outline-none lg:flex"
        >
          {listOpen ? <ChevronLeftIcon size={16} /> : <ChevronRightIcon size={16} />}
        </button>

        {picked}
      </div>
      {sheet}
    </div>
  )
}
