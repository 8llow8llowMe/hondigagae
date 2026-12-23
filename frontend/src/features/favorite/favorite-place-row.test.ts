import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { FavoritePlaceRow } from '@/features/favorite/favorite-place-row'
import { favoritePlaceItem } from '@/test/fixtures/favorite'

function render() {
  return renderToStaticMarkup(
    createElement(FavoritePlaceRow, {
      item: favoritePlaceItem(),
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
})
