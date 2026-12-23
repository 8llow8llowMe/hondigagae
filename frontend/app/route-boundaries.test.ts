import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlaceMapSkeleton } from '@/features/place/place-map-skeleton'
import { messages } from '@/lib/messages'
import { readSourceWithoutComments as code } from '@/test/source'

import HomeLoading from './(main)/(home)/loading'
import EmergencyLoading from './(main)/emergency/loading'
import MainError from './(main)/error'
import WalkCoursesLoading from './(main)/olle/(list)/loading'
import PlansLoading from './(main)/plans/(list)/loading'
import RootError from './error'
import GlobalError from './global-error'

/**
 * 루트 오류 경계 셋과 로딩 골격 넷 — 이슈 #907.
 *
 * **여기서는 렌더한다.** 형제 계약 테스트(`route-state-surface.test.ts`)는 소스를 문자열로
 * 읽지만, 이 일곱은 `async` 도 훅도 없는 순수 컴포넌트라 `renderToStaticMarkup` 으로
 * 실제 마크업을 볼 수 있다 (`testing-guide.md` §1). `retry` 는 콜백이라 눌러 볼 수 없으므로
 * **배선만** 소스로 잠근다 (`onRetry={retry}`).
 *
 * **표면 계약은 나눠 잠근다.** 로딩 넷의 가로 배치는 `route-state-surface.test.ts` 의
 * `LOADING_FILES` 가, 경계 셋의 제목 레벨은 `state-heading-level.test.ts` 가, `retry` 배선은
 * `route-state-surface.test.ts` 의 전수 단언이 함께 본다 (#918). 경계 셋은 `STATE_FILES` 에
 * 넣지 않았다 — 그 표는 경계의 폭·카드를 **자기 세그먼트의 정상 화면**과 짝지어 잠그는데,
 * 루트 경계에는 짝지을 정상 화면이 없다. 그래서 `(main)/error.tsx` 의 바닥·폭·인셋은
 * **여기서** 잠근다.
 */
const RETRY = messages.common.retry
const HOME = messages.common.notFoundHomeAction
const TITLE = messages.common.temporaryErrorTitle

type Boundary = (props: { error: Error; retry: () => void }) => React.ReactElement

function render(component: () => React.ReactElement): string {
  return renderToStaticMarkup(createElement(component))
}

function renderBoundary(component: Boundary): string {
  return renderToStaticMarkup(
    createElement(component, { error: new Error('boom'), retry: () => undefined }),
  )
}

describe('오류 경계 셋 — 어느 층이 죽어도 한국어 화면과 출구가 있다 (#907)', () => {
  it.each([
    ['app/(main)/error.tsx', MainError],
    ['app/global-error.tsx', GlobalError],
  ] as const)('%s — main 랜드마크 · sr-only h1 · 5xx 톤 제목 · 다시 시도', (path, component) => {
    const markup = renderBoundary(component)

    expect(markup).toMatch(/<main[^>]*id="main-content"/)
    expect(markup).toContain(`<h1 class="sr-only">${TITLE}</h1>`)
    // 보이는 제목은 상태 컴포넌트의 h2 다 — 카드가 없으니 한 단 내리지 않는다
    expect(markup).toContain(`>${TITLE}</h2>`)
    expect(markup).toContain(messages.common.temporaryErrorDescription)
    expect(markup).toMatch(new RegExp(`<button[^>]*>${RETRY}</button>`))

    const source = code(path)
    expect(source).toContain("'use client'")
    /* `reset` 은 받아 둔 RSC 응답으로 다시 그려 서버 예외를 못 되살린다 — `retry` 는 refresh 한다 */
    expect(source).toContain('onRetry={retry}')
    expect(source).not.toContain('reset')
  })

  /* 루트 오류는 4차 상태 화면(강아지 + 보이는 제목)이라 제목 하나가 곧 `h1` 이다 */
  it('app/error.tsx — main 랜드마크 · 보이는 h1 하나 · 5xx 톤 제목 · 다시 시도', () => {
    const markup = renderBoundary(RootError)

    expect(markup).toMatch(/<main[^>]*id="main-content"/)
    expect(markup.match(/<h1\b/g)).toHaveLength(1)
    expect(markup).toMatch(new RegExp(`<h1[^>]*>${TITLE}</h1>`))
    expect(markup).not.toMatch(/<h1[^>]*sr-only/)
    expect(markup).toContain(messages.common.temporaryErrorDescription)
    expect(markup).toMatch(new RegExp(`<button[^>]*>${RETRY}</button>`))

    const source = code('app/error.tsx')
    expect(source).toContain("'use client'")
    expect(source).toContain('onClick={retry}')
    expect(source).not.toContain('reset')
  })

  it('(main)/error.tsx — 전체 오류 화면이고 홈 출구가 하나다. 셸을 다시 그리지 않는다', () => {
    const markup = renderBoundary(MainError)

    // `ErrorState full` — 다시 시도와 홈으로를 함께 낸다
    expect(markup.match(new RegExp(`<a[^>]*href="/"[^>]*>${HOME}</a>`, 'g'))).toHaveLength(1)
    expect(markup).not.toContain('<nav')

    const source = code('app/(main)/error.tsx')
    /* 바닥은 `Canvas` 가 `main` 으로 깔고, 폭은 전역 404 와 같은 1440 캡이다 */
    expect(source).toContain('<Canvas as="main" id="main-content">')
    expect(source).not.toMatch(/<main[\s>]/)
    expect(source).toContain('<SurfaceStack className="content-container">')
    expect(source).toMatch(/<ErrorState\s+full\b/)
    expect(source).not.toMatch(/<Surface\b(?!Stack|List)/)
    expect(source).not.toContain('AppShell')
  })

  it.each([
    ['app/error.tsx', RootError],
    ['app/global-error.tsx', GlobalError],
  ] as const)('%s — 셸이 없으므로 홈으로 가는 출구를 둔다', (path, component) => {
    const markup = renderBoundary(component)

    // 재시도 옆 두 번째 출구 — `ErrorState` 의 `action` 슬롯
    expect(markup).toMatch(new RegExp(`<a[^>]*href="/"[^>]*>${HOME}</a>`))
    // 셸을 모르는 채 그리지 않는다 — 로그아웃된 nav 가 뜨는 것이 더 나쁘다 (락업의 `header` 는 nav 가 아니다)
    expect(markup).not.toContain('<nav')
    expect(code(path)).not.toContain('AppShell')
  })

  it('app/error.tsx — 워드마크가 홈 링크다', () => {
    const markup = renderBoundary(RootError)

    expect(markup).toMatch(/<header[^>]*><a[^>]*href="\/"[^>]*>[\s\S]*?<svg/)
    expect(markup).toContain('aria-label="혼디가개"')
    // 워드마크 링크 + 홈 버튼 — 둘 다 `/` 다. 그 밖의 링크는 없다
    expect(markup.match(/<a\b/g)).toHaveLength(2)
  })

  it('app/global-error.tsx — 루트 레이아웃을 대체하므로 html/body 와 전역 스타일을 스스로 갖는다', () => {
    const markup = renderBoundary(GlobalError)

    expect(markup).toMatch(/^<html lang="ko">/)
    expect(markup).toContain('<body class="font-sans antialiased">')
    // 루트 레이아웃이 없어 metadata 가 조립되지 않는다 — 탭 제목을 스스로 준다
    expect(markup).toContain(`<title>${TITLE} · 혼디가개</title>`)

    const layout = code('app/layout.tsx')
    const source = code('app/global-error.tsx')
    for (const stylesheet of [
      "import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'",
      "import './globals.css'",
    ]) {
      expect(layout).toContain(stylesheet)
      expect(source).toContain(stylesheet)
    }
  })
})

describe('로딩 골격 넷 — 폴백 중에도 랜드마크와 이름이 선다 (#907)', () => {
  it('홈 — main · sr-only h1 · aria-busy · 골격', () => {
    const markup = render(HomeLoading)

    expect(markup).toMatch(/<main[^>]*id="main-content"/)
    expect(markup).toContain('<h1 class="sr-only">혼디가개 홈</h1>')
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('animate-pulse')
    expect(markup).not.toContain('undefined')
    expect(markup).not.toContain('null')
  })

  /* 하위 화면은 보이는 제목이 곧 h1 이다 — sr-only 사본이 없다 */
  it.each([
    ['일정 목록', PlansLoading, messages.plan.pageTitle],
    ['올레 목록', WalkCoursesLoading, messages.walkCourse.pageTitle],
    [
      '병원·약국',
      EmergencyLoading,
      `${messages.emergency.titleOpenNow}${messages.emergency.titleNoun.ANIMAL_HOSPITAL}`,
    ],
  ] as const)('%s — main · 보이는 h1 하나 · aria-busy · 골격', (_, component, title) => {
    const markup = render(component)

    expect(markup).toMatch(/<main[^>]*id="main-content"/)
    expect(markup.match(/<h1\b/g)).toHaveLength(1)
    expect(markup).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`))
    expect(markup).not.toMatch(/<h1[^>]*sr-only/)
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('animate-pulse')
    expect(markup).not.toContain('undefined')
    expect(markup).not.toContain('null')
  })

  it('일정 목록 — 실화면과 같은 틀과 목록 골격을 쓴다', () => {
    const loading = code('app/(main)/plans/(list)/loading.tsx')

    expect(loading).toContain('<PlanListSkeleton />')
    expect(code('src/features/plan/plan-list-section.tsx')).toContain('<PlanListSkeleton />')
    expect(loading).toContain('<PageShell')
    expect(code('app/(main)/plans/(list)/page.tsx')).toContain('<PageShell>')
  })

  /* 폴백과 도착한 실화면이 한 문서에 함께 있을 수 있어 제목 id 를 겹치지 않는다 (#1103) */
  it('올레 목록 — 설명 줄은 실제로 그리고 실화면의 제목 id 는 쓰지 않는다', () => {
    const markup = render(WalkCoursesLoading)

    expect(markup).toContain(messages.walkCourse.listDescription)
    expect(markup).not.toContain('id="walk-course-list-heading"')
  })

  it('병원·약국 — 2단 grid 가 실화면과 같고 실화면의 제목 id 는 쓰지 않는다', () => {
    const markup = render(EmergencyLoading)
    const GRID = 'lg:grid lg:grid-cols-[320px_1fr]'

    expect(markup).toContain(GRID)
    expect(code('src/features/emergency/emergency-list-view.tsx')).toContain(GRID)
    expect(markup).not.toContain('id="emergency-heading"')
    expect(markup).not.toContain('id="emergency-list-heading"')
  })

  it('홈 — 머리 2단과 본문 열의 배치가 실화면과 같다', () => {
    const loading = code('app/(main)/(home)/loading.tsx')
    const hero = code('src/features/home/home-hero.tsx')
    const view = code('src/features/home/home-view.tsx')
    const HERO = 'content-container home-hero-grid md:gap-x-8 md:px-10 md:pt-6 lg:gap-x-12 lg:pt-8'
    const BODY =
      'content-container flex flex-col gap-11 pt-6 pb-8 md:gap-14 md:px-10 md:pt-8 md:pb-14'
    const BAND = 'content-container flex flex-col gap-2 pt-2 md:gap-5 md:px-10 md:py-14'
    const PAIR = 'home-panel-pair grid gap-2 md:gap-5 lg:grid-cols-2'
    const PANEL = 'py-8 md:rounded-lg md:p-6'

    expect(hero).toContain(HERO)
    expect(loading).toContain(HERO)
    for (const classes of [BODY, BAND, PAIR, PANEL]) {
      expect(view).toContain(classes)
      expect(loading).toContain(classes)
    }
    expect(render(HomeLoading)).toContain(BODY)
  })

  /*
    **폴백이 풀린 직후의 홈은 대기 골격 셋을 그린다** — 판정·골든타임·권역·적합도가 전부
    클라이언트 조회라서다. 골격이 두 벌이면 그 순간 카드 높이가 갈리므로 **같은 컴포넌트**
    를 양쪽이 쓰는지 잠근다. 한쪽이 인라인으로 되돌아가면 여기가 깨진다.
  */
  it.each([
    ['WalkTimesSkeleton', 'src/features/insight/walk-times-section.tsx'],
    ['RegionalWeatherSkeleton', 'src/features/home/regional-weather-section.tsx'],
    ['SuitabilityListSkeleton', 'src/features/home/home-view.tsx'],
  ] as const)('홈 — %s 를 실화면(%s)과 함께 쓴다', (name, realSource) => {
    expect(code('app/(main)/(home)/loading.tsx')).toMatch(new RegExp(`<${name}[ />]`))
    expect(code(realSource)).toMatch(new RegExp(`<${name}[ />]`))
  })

  it('홈 — 권역 카드는 응답 전이라 제목이 없다 (실화면 골격과 같다)', () => {
    expect(render(HomeLoading)).not.toContain(messages.home.regionHeading)
  })
})

/*
  **로딩 화면이 완료 화면과 같은 자리에 선다** — 폴백이 풀리는 순간 요소가 자리를 옮기거나
  다른 보기가 서던 곳들. 치수는 각 골격 머리주석의 실측이 정본이고, 여기서는 **자리와
  짝**만 잠근다.
*/
describe('로딩 골격 — 완료 화면과 같은 자리', () => {
  /*
    `/places` 의 기본 보기는 지도다. 예전 골격은 목록 하나라 거의 모든 진입에서 목록이
    섰다가 지도로 바뀌었다. `loading.tsx` 는 `searchParams` 를 못 받으므로 client 쪽이
    `page.tsx` 와 **같은 판정**으로 고른다.
  */
  it('장소 — 도착할 보기의 골격을 고른다 (기본 지도)', () => {
    const loading = code('app/(main)/places/(list)/loading.tsx')
    const picker = code('src/features/place/place-view-loading.tsx')
    const page = code('app/(main)/places/(list)/page.tsx')

    expect(loading).toContain(
      '<PlaceViewLoading list={<PlaceListLoading />} map={<PlaceMapLoading />} />',
    )
    expect(picker).toContain('parseViewMode(useSearchParams(), PLACES_DEFAULT_VIEW)')
    expect(page).toContain('parseViewMode(resolved, PLACES_DEFAULT_VIEW)')
    // 지도 갈래는 `Canvas` · 레일 2단이 아니라 민짜 `main` 이다 — 실화면과 같다
    expect(loading).toContain('<main id="main-content">')
    expect(page).toContain('<main id="main-content">')
  })

  it('장소 지도 골격 — 실화면과 같은 높이와 칸 나눔', () => {
    const markup = renderToStaticMarkup(createElement(PlaceMapSkeleton))
    const board = code('src/features/place/place-map-board.tsx')
    const root = /^<div [^>]*>/.exec(markup)?.[0] ?? ''

    expect(root).toContain('aria-busy="true"')
    // 골격과 본 화면이 같은 이름의 높이와 같은 칸을 쓴다. 한쪽만 바뀌면 여는 순간 화면이 밀린다
    for (const shared of ['map-page-height', 'lg:grid-cols-[480px_1fr]']) {
      expect(root).toContain(shared)
      expect(board).toContain(shared)
    }
    expect(markup).toContain('map-side-height')
    expect(board).toContain('map-side-height')
  })

  it('장소 지도 — 목록 대기 중에는 빈 상태가 아니라 같은 행 골격이다', () => {
    const view = code('src/features/place/place-map-view.tsx')

    // #1177 이 기준점 지도의 주변 조회 대기를 같은 골격에 더했다 — 목록 대기 갈래는 그대로다
    expect(view).toContain(
      '!usingNearby && (listQuery.isPending || (focus !== null && nearbyQuery.isPending))',
    )
    expect(view.match(/<PlaceMapRowsSkeleton \/>/g)).toHaveLength(2)
  })

  /* 결과 수 줄이 도구 줄 위에 서면 폴백이 풀릴 때 자리가 뒤바뀐다 (#944) */
  it('올레 목록 — 결과 수 줄은 필터 아래이고 실화면과 같은 줄이다', () => {
    const markup = render(WalkCoursesLoading)

    expect(markup.indexOf('h-11 rounded-full')).toBeGreaterThan(-1)
    expect(markup.indexOf('h-11 rounded-full')).toBeLessThan(markup.indexOf('h-5 w-56'))
    for (const path of [
      'app/(main)/olle/(list)/loading.tsx',
      'src/features/walk-course/walk-course-list-section.tsx',
    ]) {
      expect(code(path)).toContain('flex min-h-11 items-center justify-between')
    }
  })

  it('마이페이지 — 폴백과 섹션 로딩 갈래가 같은 골격을 쓴다', () => {
    expect(code('app/(main)/mypage/(root)/loading.tsx')).toContain('<MyPageProfileSkeleton />')
    expect(code('src/features/member/my-page-sections.tsx')).toContain('<MyPageProfileSkeleton />')
  })
})
