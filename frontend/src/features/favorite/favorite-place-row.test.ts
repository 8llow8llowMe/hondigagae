import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { FavoritePlaceRow } from '@/features/favorite/favorite-place-row'
import { messages } from '@/lib/messages'
import { favoritePlaceItem, favoritePlaceItemWithoutSummary } from '@/test/fixtures/favorite'
import type { FavoritePlaceItem } from '@/types/favorite'

function render(overrides: Partial<FavoritePlaceItem> = {}) {
  return renderToStaticMarkup(
    createElement(FavoritePlaceRow, {
      item: favoritePlaceItem(overrides),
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
    const markup = render({ firstImage: null, contentTypeName: '관광지' })

    expect(markup).toContain('/illustrations/place-tourist_spot.webp')
    expect(markup.split('관광지')).toHaveLength(2)
  })

  // 이름은 tour-service `ContentType.java` 의 displayName 이다. 축제만 필터 라벨과 다르다
  it.each([
    ['관광지', 'tourist_spot'],
    ['문화시설', 'culture'],
    ['축제공연행사', 'festival'],
    ['여행코스', 'course'],
    ['레포츠', 'leports'],
    ['숙박', 'lodging'],
    ['쇼핑', 'shopping'],
    ['음식점', 'restaurant'],
  ])('서버 유형 이름 %s 의 그림을 찾는다', (contentTypeName, file) => {
    expect(render({ firstImage: null, contentTypeName })).toContain(
      `/illustrations/place-${file}.webp`,
    )
  })

  it('모르는 유형 이름이면 그림을 지어내지 않고 서버 이름을 한 번만 적는다', () => {
    const markup = render({ firstImage: null, contentTypeName: '새 유형' })

    expect(markup).not.toContain('/illustrations/')
    expect(markup.split('새 유형')).toHaveLength(2)
  })

  it('요약을 못 받은 곳은 그림 없이 사진 없음으로 적는다', () => {
    const markup = render(favoritePlaceItemWithoutSummary())

    expect(markup).not.toContain('/illustrations/')
    expect(markup).toContain(messages.place.noImage)
  })
})
