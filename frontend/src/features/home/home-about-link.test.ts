import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { HomeShortcuts } from '@/features/home/home-shortcuts'
import { messages } from '@/lib/messages'
import { readSourceWithoutComments as source } from '@/test/source'
import { readGlobalsCss } from '@/test/tokens'

/**
 * 홈의 `/about` 진입점과 구획 순서.
 *
 * 768 미만에는 푸터가 없고(`app/globals.css` `.site-footer`) 헤더에도 소개 링크가 없다. 모바일
 * 방문자가 데이터 출처에 닿는 자리가 홈의 `바로 가기` 넷째 줄이다. 처음 방문 소개 카드는 걷었다
 * (DESIGN.md §0-3 — 서비스 소개는 상시 진입점이라 보통 줄이다).
 *
 * `home-view.tsx` 는 React Query 훅을 부르는 client component 라 자리는 소스에서 잠근다.
 */
const HOME = source('src/features/home/home-view.tsx')

function shortcuts() {
  return renderToStaticMarkup(
    createElement(HomeShortcuts, { aiPlanHref: '/ai-plans/new', hospitalCaption: '' }),
  )
}

describe('홈 → /about 진입점', () => {
  it('바로 가기에 /about 링크가 하나 있고 이름과 설명이 선다', () => {
    const markup = shortcuts()
    const link = /<a[^>]*href="\/about"[^>]*>.*?<\/a>/.exec(markup)?.[0] ?? ''

    expect(markup.split('href="/about"').length - 1).toBe(1)
    expect(link).toContain(messages.about.title)
    expect(link).toContain(messages.home.aboutShortcutDescription)
  })

  /* 푸터가 빠지는 폭에서 링크까지 숨으면 출처에 닿을 길이 없다 — 두 파일에 걸친 계약이다 */
  it('푸터가 없는 폭에서도 보인다 — 링크를 폭으로 숨기지 않는다', () => {
    const markup = shortcuts()

    expect(markup).not.toMatch(/class="[^"]*(?<![\w-])(?:\w+:)?hidden(?![\w-])/)
    expect(readGlobalsCss()).toMatch(
      /@media \(width < 48rem\) \{\s*\.site-footer \{\s*display: none;/,
    )
  })

  it('홈이 바로 가기를 조건 없이 Canvas 안에 세운다', () => {
    const at = HOME.indexOf('<HomeShortcuts')

    expect(at).toBeGreaterThan(-1)
    expect(at).toBeLessThan(HOME.lastIndexOf('</Canvas>'))
    expect(HOME.slice(at - 40, at)).not.toContain('&&')
  })
})

describe('홈 → 구획 순서', () => {
  /* 보이는 순서가 곧 DOM 순서다 — `order` 로 당기면 키보드 · 낭독기 순서가 갈린다 (WCAG 1.3.2) */
  it('첫 화면 → 다가오는 일정 → 추천 → 왜 · 권역 → 실내 · 반려견 등록 → 내 일정 → 바로 가기', () => {
    const order = [
      '<HomeHero',
      '<TripBannerCard',
      'titleId="suitability-heading"',
      'titleId="why-heading"',
      '<RegionalWeatherSection',
      '<IndoorAlternativesSection',
      '<RegisterPetSection',
      'titleId="plan-heading"',
      '<HomeShortcuts',
    ].map((marker) => HOME.indexOf(marker))

    expect(order.every((at) => at > -1)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(HOME).not.toMatch(/(?<![\w-])-?order-(?:first|last|none|\d)/)
  })
})
