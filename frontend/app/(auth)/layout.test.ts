/**
 * 인증 셸 — 이슈 #532 · #1283, 4차 개편.
 *
 * **소스 문자열이 아니라 렌더 결과를 본다.** 형제인 `main-layout-surface.test.ts` 가
 * `readSourceWithoutComments` 를 쓰는 것은 `(main)` 레이아웃이 `readSession()` 을 부르는
 * **async 서버 컴포넌트라 렌더할 방법이 없어서**다 (`src/test/source.ts` 머리주석).
 * 이 레이아웃은 상태도 비동기도 없는 동기 컴포넌트라 그 우회가 필요 없고, 렌더로 보면
 * 클래스 문자열이 아니라 **실제 마크업과 접근성 이름**을 단언할 수 있다.
 *
 * `vitest.config.mts` 의 `include` 가 `app/**\/*.test.ts` 를 이미 열어 두고 있다.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it, vi } from 'vitest'

// 셸이 띠 헤더를 그린다. 헤더의 자식이 라우터 · React Query 를 요구해 대역을 둔다
vi.mock('next/navigation', () => ({ usePathname: () => '/login' }))
vi.mock('@/features/nav/pet-switcher-slot', () => ({ PetSwitcherSlot: () => null }))
vi.mock('@/features/nav/account-menu', () => ({ AccountMenu: () => null }))

const { default: AuthLayout } = await import('./layout')

const CHILD = '로그인 폼 자리'
const markup = renderToStaticMarkup(
  createElement(AuthLayout, { children: createElement('p', null, CHILD) }),
)

const wrapper = markup.slice(
  markup.indexOf('<div'),
  markup.indexOf('>', markup.indexOf('<div')) + 1,
)
const mainTag = markup.slice(
  markup.indexOf('<main'),
  markup.indexOf('>', markup.indexOf('<main')) + 1,
)
const classes = (tag: string) => (tag.match(/class="([^"]*)"/)?.[1] ?? '').split(/\s+/)

describe('인증 셸 — 768 이상에만 띠 헤더 (4차)', () => {
  it('헤더는 768 이상에서만 보인다', () => {
    expect(markup).toContain('<div class="hidden md:block"><header')
  })

  it('헤더는 비로그인 모양이다 — 보호 메뉴가 로그인을 거친다', () => {
    expect(markup).toContain('href="/login?returnTo=%2Fplans"')
    expect(markup).not.toContain('href="/plans"')
  })

  it('자식은 main 안에 든다', () => {
    const main = markup.slice(markup.indexOf('<main'), markup.indexOf('</main>'))

    expect(main).toContain(CHILD)
    expect(markup.match(/<main\b/g)).toHaveLength(1)
    expect(mainTag).toContain('id="main-content"')
  })

  /*
    **높이를 잡는 곳은 하나다.** `min-h-dvh` 는 최소값이라 래퍼가 내용만큼 자란다 — 회원가입처럼
    긴 폼도 잘리지 않는다.
  */
  it('뷰포트 높이를 바깥 래퍼가 한 번만 잡는다', () => {
    expect(markup.match(/min-h-dvh/g)).toHaveLength(1)
    expect(mainTag).not.toContain('min-h-dvh')
  })
})

describe('인증 셸 — 흰 바닥 한 면 (DESIGN.md §0)', () => {
  it('회색 바닥을 칠하지 않는다', () => {
    expect(wrapper).not.toContain('bg-bg-sunken')
  })

  it('main 에 카드 외형이 없다 — 테두리 · 모서리 · 그림자', () => {
    expect(mainTag).not.toMatch(/\b(?:border|rounded|shadow)(?:-|\b)/)
  })

  it('폭 제한은 main 이 갖는다 — 바닥은 전폭이다', () => {
    expect(classes(wrapper).filter((name) => /(^|:)max-w-/.test(name))).toEqual([])
    expect(classes(mainTag)).toContain('mx-auto')
    expect(classes(mainTag).some((name) => name.startsWith('max-w-'))).toBe(true)
  })

  /* 화면마다 내용 높이가 달라 가운데 정렬이면 넘길 때 첫 줄이 튄다 */
  it('위쪽 정렬이다', () => {
    expect(markup).not.toContain('justify-center md:')
    expect(classes(wrapper)).not.toContain('justify-center')
    expect(classes(wrapper)).not.toContain('md:justify-center')
  })
})
