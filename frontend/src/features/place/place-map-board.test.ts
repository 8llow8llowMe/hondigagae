import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlaceMapBoard } from '@/features/place/place-map-board'
import { PlaceMapPickedCard } from '@/features/place/place-map-picked'
import { PlaceMapSkeleton } from '@/features/place/place-map-skeleton'
import { PhotoActionsView } from '@/features/place/place-photo-actions'
import { messages } from '@/lib/messages'
import { placeSummary } from '@/test/fixtures/place'

function board(listOpen: boolean) {
  return renderToStaticMarkup(
    createElement(PlaceMapBoard, {
      listId: 'list',
      listOpen,
      onToggleList: () => undefined,
      head: '머리',
      list: '목록',
      canvas: '지도',
      research: null,
      tools: null,
      notice: null,
      sheet: '시트',
      picked: null,
    }),
  )
}

describe('PlaceMapBoard', () => {
  it('제목 · 목록 · 지도 순으로 읽힌다', () => {
    const markup = board(true)

    expect(markup.indexOf('머리')).toBeLessThan(markup.indexOf('목록'))
    expect(markup.indexOf('목록')).toBeLessThan(markup.indexOf('지도'))
  })

  it('접기 버튼이 목록 칸을 가리키고 상태를 말한다', () => {
    expect(board(true)).toContain('aria-expanded="true" aria-controls="list"')
    expect(board(true)).toContain(messages.map.collapsePanel)
    expect(board(false)).toContain('aria-expanded="false" aria-controls="list"')
    expect(board(false)).toContain(messages.map.expandPanel)
  })

  it('접으면 웹에서 왼쪽 칸이 사라지고 지도가 폭을 다 쓴다', () => {
    expect(board(true)).toContain('lg:grid-cols-[480px_1fr]')
    expect(board(false)).not.toContain('lg:grid-cols-')
    expect(board(false)).toContain('lg:hidden')
  })

  it('푸터를 숨기는 표식을 갖는다', () => {
    expect(board(true)).toContain('map-canvas-height')
  })
})

describe('PlaceMapPickedCard', () => {
  it('장소 요약이 버튼 하나이고 펼친다고 알린다', () => {
    const markup = renderToStaticMarkup(
      createElement(PlaceMapPickedCard, { place: placeSummary, onExpand: () => undefined }),
    )

    expect(markup.match(/<button/g)).toHaveLength(1)
    expect(markup).toContain('aria-expanded="false"')
    expect(markup).toContain(placeSummary.title)
    expect(markup).toContain(messages.map.pickedExpand)
  })
})

describe('PlaceMapSkeleton', () => {
  it('제목이 먼저 서고 칸 나눔이 완료 화면과 같다', () => {
    const markup = renderToStaticMarkup(createElement(PlaceMapSkeleton))

    expect(markup).toMatch(new RegExp(`<h1[^>]*>${messages.place.pageTitle}</h1>`))
    expect(markup).toContain('lg:grid-cols-[480px_1fr]')
    expect(markup).toContain('map-canvas-height')
  })
})

describe('PhotoActionsView', () => {
  it('뒤로 · 공유에 이름이 있고 모바일 전역 헤더를 물린다', () => {
    const markup = renderToStaticMarkup(
      createElement(PhotoActionsView, {
        backHref: '/places?view=list',
        onShare: () => undefined,
        notice: null,
      }),
    )

    expect(markup).toContain('href="/places?view=list"')
    expect(markup).toContain('data-back-bar')
    expect(markup).toContain(`aria-label="${messages.place.backToList}"`)
    expect(markup).toContain(`aria-label="${messages.map.previewShare}"`)
  })
})
