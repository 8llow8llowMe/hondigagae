import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { FavoritePlaceRow } from '@/features/favorite/favorite-place-row'
import { messages } from '@/lib/messages'
import { favoritePlaceItem, favoritePlaceItemWithoutSummary } from '@/test/fixtures/favorite'
import type { FavoritePlaceItem } from '@/types/favorite'

function render(overrides: Partial<FavoritePlaceItem> = {}) {
  return renderItem(favoritePlaceItem(overrides))
}

function renderItem(item: FavoritePlaceItem) {
  return renderToStaticMarkup(
    createElement(FavoritePlaceRow, {
      item,
      unsaved: false,
      pending: false,
      disabled: false,
      error: null,
      index: 0,
      onToggle: () => undefined,
    }),
  )
}

describe('FavoritePlaceRow — 장소 찾기와 같은 카드', () => {
  it('li 로 나온다', () => {
    expect(render()).toContain('<li ')
  })

  it('저장 버튼은 상세로 가는 링크 밖에 있다', () => {
    const markup = render()

    expect(markup.indexOf('<button')).toBeGreaterThan(markup.indexOf('</a>'))
  })

  it('서버가 준 동반 등급 이름을 그대로 쓴다', () => {
    expect(render()).toContain(favoritePlaceItem().petAllowanceName as string)
  })

  it('사진이 없으면 유형 그림을 그리고 유형 이름은 메타 줄에 남긴다', () => {
    const markup = render({ firstImage: null })

    expect(markup).toContain('/illustrations/place-tourist_spot.webp')
    expect(markup.split('관광지')).toHaveLength(2)
  })

  it('그림은 이름이 아니라 코드로 고른다', () => {
    const markup = render({
      firstImage: null,
      contentTypeCode: 'FESTIVAL',
      contentTypeName: '서버가 바꾼 이름',
    })

    expect(markup).toContain('/illustrations/place-festival.webp')
    expect(markup).toContain('서버가 바꾼 이름')
  })

  it.each([
    ['모르는 코드', { contentTypeCode: 'NEW_TYPE' }],
    ['코드가 null', { contentTypeCode: null }],
  ])('%s 면 그림을 지어내지 않고 서버 이름을 한 번만 적는다', (_, overrides) => {
    const markup = render({ firstImage: null, contentTypeName: '새 유형', ...overrides })

    expect(markup).not.toContain('/illustrations/')
    expect(markup.split('새 유형')).toHaveLength(2)
  })

  it('코드 칸이 없는 옛 응답에도 깨지지 않고 이름을 적는다', () => {
    const legacy = favoritePlaceItem({ firstImage: null })
    delete legacy.contentTypeCode
    const markup = renderItem(legacy)

    expect(markup).not.toContain('/illustrations/')
    expect(markup).toContain('관광지')
  })

  it('요약을 못 받은 곳은 그림 없이 사진 없음으로 적는다', () => {
    const markup = render(favoritePlaceItemWithoutSummary())

    expect(markup).not.toContain('/illustrations/')
    expect(markup).toContain(messages.place.noImage)
  })
})

const PHOTO = 'http://tong.visitkorea.or.kr/cms/resource/60/2666460_image2_1.jpg'

describe('저장한 장소 사진 — 변경 금지면 자르지 않는다 (#1546)', () => {
  it.each([
    ['Type3', 'object-contain'],
    ['Type4', 'object-contain'],
    ['Type1', 'object-cover'],
    [null, 'object-cover'],
  ])('%s 는 %s 로 그린다', (cpyrhtDivCd, expected) => {
    expect(render({ firstImage: PHOTO, cpyrhtDivCd })).toContain(expected)
  })

  it('이 칸이 없는 옛 응답이면 지금처럼 칸을 채운다', () => {
    expect(render({ firstImage: PHOTO })).toContain('object-cover')
  })
})
