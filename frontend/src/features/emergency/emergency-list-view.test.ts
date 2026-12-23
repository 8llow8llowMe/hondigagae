/**
 * 목록 갈래 레이아웃 회귀 — 이슈 #419 · #460.
 *
 * **소스를 문자열로 읽는다.** `EmergencyListView` 는 `useEmergencyBoard()` 가 위치·조회·
 * 라우터를 한꺼번에 잡고 있어 node 환경에서 렌더하려면 mock 이 넷 이상 필요한데, 여기서
 * 지키려는 것은 렌더 결과가 아니라 **배치 계약**이다.
 *
 * 소스 단언은 블록 주석을 걷은 사본에 대해 한다 (#451 전례).
 */
import { describe, expect, it } from 'vitest'

import { readSourceWithoutComments as source } from '@/test/source'

const listView = source('src/features/emergency/emergency-list-view.tsx')
const mapView = source('src/features/emergency/emergency-map-view.tsx')
const page = source('app/(main)/emergency/page.tsx')

/** `<Name` 여는 태그부터 `/>` 까지 */
function tagOf(code: string, name: string): string {
  const at = code.indexOf(`<${name}`)
  expect(at).toBeGreaterThan(-1)
  return code.slice(at, code.indexOf('/>', at))
}

const at = (probe: string) => {
  const index = listView.indexOf(probe)
  expect(index).toBeGreaterThan(-1)
  return index
}

describe('목록 갈래의 뼈대 — 1024 부터 두 칸 (#419)', () => {
  it('왼쪽 320(한 곳 · 위치 · 검색)과 나머지 목록으로 가른다', () => {
    expect(listView).toContain('lg:grid-cols-[320px_1fr]')
    expect(listView).not.toContain('rail-layout')
  })

  /* 레일이 없으므로 칩 · 검색을 데스크톱에서 숨기면 손잡이가 사라진다 */
  it('칩과 검색은 모든 폭에 선다', () => {
    expect(listView).not.toContain('lg:hidden')
    expect(listView.match(/<EmergencyFilterChips/g)).toHaveLength(1)
    expect(listView.match(/<EmergencySearchField/g)).toHaveLength(1)
  })

  it('page.tsx 의 className 에 max-w-screen-md 가 남아 있지 않다', () => {
    const classNames = [...page.matchAll(/className="([^"]*)"/g)].map((m) => m[1]).join(' ')

    expect(classNames).not.toContain('max-w-screen-md')
  })

  it('page.tsx 가 지도 보기 링크를 목록 뷰에 넘기고, 목록 뷰가 그 링크를 그린다', () => {
    expect(page).toContain('<EmergencyListView mapHref={mapHref} />')
    expect(listView).toMatch(
      /<ButtonLink href=\{mapHref\}[\s\S]{0,120}\{messages\.emergency\.viewMap\}/,
    )
  })

  it('폭과 본문은 목록 뷰의 PageShell 이 갖고, 지도 갈래만 page 가 main 을 그린다', () => {
    expect(listView).toContain('<PageShell>')
    const mapBranch = page.slice(page.indexOf("if (view === 'map')"))

    expect(mapBranch).toContain('<main id="main-content">')
  })
})

describe('제목 · 필터 · 결과의 순서 (#546)', () => {
  it('두 갈래 모두 PageHead 가 보이는 h1 을 갖는다 — sr-only 사본이 없다', () => {
    for (const view of [listView, mapView]) {
      expect(view.match(/<PageHead\b/g)).toHaveLength(1)
      expect(view).toContain('title={emergencyTitle(board.filters)}')
    }
    expect(page).not.toContain('<h1')
  })

  it('제목 → 칩 → 한 곳 → 위치 안내 → 검색 → 목록 순이다', () => {
    const order = [
      at('<PageHead'),
      at('<EmergencyFilterChips'),
      at('<FacilityFeature'),
      at('<PositionFallbackHead'),
      at('<EmergencySearchField'),
      at('<EmergencySection'),
    ]

    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  /* 제목 h1 아래 큰 칸과 목록 제목은 h2 다 — 기본값을 덮지 않는다 */
  it('제목 단계를 덮어쓰지 않는다', () => {
    expect(listView).not.toContain('headingLevel=')
  })
})

describe('목록 갈래가 보드의 값을 잇는다', () => {
  it('위치 폴백 안내가 까닭 · 지역 · 다시 찾기를 받는다', () => {
    const tag = tagOf(listView, 'PositionFallbackHead')

    expect(tag).toContain('reason={board.fallback}')
    expect(tag).toContain('regionCode={board.regionCode}')
    expect(tag).toContain('onLocate={board.locate}')
  })

  it('칩이 반경과 지역을 보드에서 받는다', () => {
    const tag = tagOf(listView, 'EmergencyFilterChips')

    expect(tag).toContain('radius={board.radius}')
    expect(tag).toContain('onRadiusChange={board.setRadius}')
    expect(tag).toContain('onRegionChange={board.researchAtRegion}')
  })

  it('목록이 부제와 재시도를 받는다', () => {
    const tag = tagOf(listView, 'EmergencySection')

    expect(tag).toContain(
      'subtitle={emergencyHeadSubtitle(result, board.filters.keyword, board.regionCode)}',
    )
    expect(tag).toContain('onRetry={() => void board.query.refetch()}')
  })

  it('화면 아랫줄이 24시간 데이터 한계와 출처를 적는다', () => {
    const tag = tagOf(listView, 'EmergencySource')

    expect(tag).toContain('providerName={result.providerName}')
    expect(tag).toContain('open24Note={open24Note(counts.open24, showCounts)}')
  })
})

/*
  #1289 — SDK 가 실패하면 지도 자리에 축소판을 다시 세우지 않고 **목록 보기로 보낸다.**
*/
describe('SDK 실패는 목록 보기로 옮긴다 (#1289)', () => {
  it('실패하면 목록 주소로 옮기는 훅을 부른다', () => {
    expect(mapView).toContain('useMapFailureFallback(failure, listHref)')
  })

  it('실패 갈래는 아무것도 그리지 않는다 — 축소판 목록 · 안내 줄이 없다', () => {
    expect(mapView).toContain('if (failure !== null) return null')
    expect(mapView).not.toContain('failureMessage(')
  })
})

/*
  **지도 갈래의 검색 자리** — 이슈 #584. 모바일은 지도 위, 768 이상은 목록 칸이고 둘은
  동시에 렌더되어 CSS 로만 갈린다.
*/
describe('지도 갈래는 검색을 두 자리에 둔다 (#584)', () => {
  const tags = [...mapView.matchAll(/<EmergencySearchField\b/g)].map((match) =>
    mapView.slice(match.index, mapView.indexOf('/>', match.index)),
  )
  const floating = tags.find((tag) => tag.includes('floating'))
  const panel = tags.find((tag) => !tag.includes('floating'))

  it('지도 위 검색은 768 미만 전용이다', () => {
    expect(tags).toHaveLength(2)
    expect(floating).toContain('md:hidden')
  })

  it('목록 칸은 768 이상 전용이라 검색창이 둘로 보이지 않는다', () => {
    const column = mapView.lastIndexOf(
      'hidden md:block',
      mapView.indexOf('emergency-keyword-panel'),
    )

    expect(column).toBeGreaterThan(-1)
    expect(panel).toBeDefined()
  })

  it('재검색 알약은 지도 위 검색 바로 아래, 같은 기둥 안이다', () => {
    const search = mapView.indexOf('id="emergency-keyword-map"')
    const pill = mapView.indexOf('<ResearchHereButton', search)

    expect(pill).toBeGreaterThan(search)
    expect(mapView.slice(search, pill)).toContain('offerResearch && bounds !== null &&')
  })

  it('두 자리의 입력 id 가 다르다', () => {
    expect(mapView).toContain('id="emergency-keyword-map"')
    expect(mapView).toContain('id="emergency-keyword-panel"')
  })
})
