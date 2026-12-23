import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { HomeShortcuts } from '@/features/home/home-shortcuts'
import { messages } from '@/lib/messages'

function render(
  aiPlanHref: string = '/ai-plans/new',
  hospitalCaption: string = messages.home.emergencyDesc,
) {
  return renderToStaticMarkup(createElement(HomeShortcuts, { aiPlanHref, hospitalCaption }))
}

/** `href` 로 집은 칸 하나의 `<li>…</li>` */
function item(markup: string, href: string): string {
  const at = markup.indexOf(`href="${href}"`)
  if (at < 0) throw new Error(`칸이 없다: ${href}`)
  return markup.slice(markup.lastIndexOf('<li', at), markup.indexOf('</li>', at))
}

/*
  `바로 가기` 네 줄 — AI 일정 · 제주올레 · 병원·약국 · 서비스 소개. 모바일 한 줄씩, 768 두 칸,
  1024 네 칸이고 아이콘 없이 이름 · 설명 · 꺾쇠만 선다.
*/
describe('HomeShortcuts', () => {
  it('네 칸이 이 순서로 선다 — AI 일정 · 제주올레 · 병원 · 서비스 소개', () => {
    const markup = render()
    const order = ['/ai-plans/new', '/olle', '/emergency', '/about'].map((href) =>
      markup.indexOf(`href="${href}"`),
    )

    expect(order.every((at) => at > -1)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(markup.split('<li').length - 1).toBe(4)
  })

  it('구획 제목이 h2 이고 섹션 이름이 된다', () => {
    const markup = render()

    expect(markup).toContain('aria-labelledby="shortcuts-heading"')
    expect(markup).toMatch(
      new RegExp(`<h2 id="shortcuts-heading"[^>]*>${messages.home.shortcutsHeading}</h2>`),
    )
  })

  /* 게스트는 홈이 `toLoginHref` 로 감싼 값을 넘긴다 — 칸은 받은 그대로 쓴다 */
  it('AI 칸은 넘겨받은 주소로 간다', () => {
    const guest = '/login?returnTo=%2Fai-plans%2Fnew'

    expect(render(guest)).toContain(`href="${guest.replace(/&/g, '&amp;')}"`)
  })

  it('칸마다 이름과 설명줄이 선다', () => {
    const markup = render('/ai-plans/new', '24시간 · 480m')

    expect(item(markup, '/ai-plans/new')).toContain(messages.home.aiPlanBannerTitle)
    expect(item(markup, '/ai-plans/new')).toContain(messages.home.aiPlanBannerDescription)
    expect(item(markup, '/olle')).toContain(messages.walkCourse.bannerTitle)
    expect(item(markup, '/olle')).toContain(messages.walkCourse.bannerDescription)
    expect(item(markup, '/emergency')).toContain(messages.home.emergencyTitle)
    expect(item(markup, '/emergency')).toContain('24시간 · 480m')
  })

  /* 붉은색은 위험 · 오류에만 쓴다 (DESIGN.md §0) — 상시 진입점은 어느 것도 경보처럼 읽히지 않는다 */
  it('어느 칸도 위험 색을 쓰지 않는다', () => {
    expect(render()).not.toMatch(/danger|metric-critical/)
  })

  /* 셸의 랜드마크는 헤더 1 · nav 2 로 정해져 있다 (`(main)/layout.tsx`) */
  it('랜드마크를 늘리지 않는다 — 이름 붙은 목록이다', () => {
    const markup = render()

    expect(markup).not.toContain('<nav')
    expect(markup).toContain(`<ul aria-label="${messages.home.shortcutsLabel}"`)
  })

  /* 아이콘은 장식이다 — 이름은 글자가 말한다 */
  it('아이콘은 접근성 트리에서 빠진다', () => {
    for (const svg of render().match(/<svg[^>]*>/g) ?? []) {
      expect(svg).toContain('aria-hidden')
    }
  })

  /* 칸 하나가 44 를 넘는 누르는 자리다 — 두 줄 글자(49) + 위아래 14 */
  it('링크가 칸 전체를 채운다', () => {
    const link = /<a[^>]*href="\/olle"[^>]*>/.exec(render())?.[0] ?? ''

    expect(item(render(), '/olle')).toMatch(/^<li><a /)
    expect(link).toContain('flex items-center')
    expect(link).toContain('py-4')
    expect(link).toContain('focus-visible:ring-2')
  })
})
