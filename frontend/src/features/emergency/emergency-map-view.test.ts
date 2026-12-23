import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { isSelectionStillValid } from '@/features/emergency/emergency-map-view'
import type { PositionResult } from '@/lib/geo/current-position'
import { facility } from '@/test/fixtures/emergency'

describe('isSelectionStillValid', () => {
  const granted: PositionResult = { kind: 'granted', lat: 33.48, lng: 126.49 }
  const relocated: PositionResult = { kind: 'granted', lat: 33.25, lng: 126.4 }
  const selected = facility()

  function base() {
    return {
      anchorRadius: 10_000,
      anchorPosition: granted,
      currentRadius: 10_000,
      currentPosition: granted,
      selectedId: selected.facilityId,
      visible: [selected],
    }
  }

  it('anchor 와 지금 값이 모두 같고 목록에 남아 있으면 유효하다', () => {
    expect(isSelectionStillValid(base())).toBe(true)
  })

  it('Finding 1 — 필터·재조회로 고른 시설이 visible 에서 빠지면 무효다', () => {
    expect(isSelectionStillValid({ ...base(), visible: [] })).toBe(false)
  })

  it('Finding 2 — 반경이 anchor 와 달라지면(넓히기) 무효다', () => {
    expect(isSelectionStillValid({ ...base(), currentRadius: 40_000 })).toBe(false)
  })

  it('Finding 2 — 위치가 anchor 와 다른 참조면(내 위치 재클릭) 무효다', () => {
    expect(isSelectionStillValid({ ...base(), currentPosition: relocated })).toBe(false)
  })

  it('좌표값이 같아도 참조가 다른 새 PositionResult 면 무효다 — locate() 는 매번 새 객체를 만든다', () => {
    const sameCoordsNewObject: PositionResult = { kind: 'granted', lat: 33.48, lng: 126.49 }
    expect(isSelectionStillValid({ ...base(), currentPosition: sameCoordsNewObject })).toBe(false)
  })

  it('anchorPosition 이 null 이어도(제주 밖 폴백) 참조 비교만으로 판단한다', () => {
    const fallback: PositionResult = {
      kind: 'fallback',
      lat: 33.4996213,
      lng: 126.5311884,
      reason: 'outside',
    }
    expect(
      isSelectionStillValid({
        ...base(),
        anchorPosition: fallback,
        currentPosition: fallback,
      }),
    ).toBe(true)
  })
})

/*
  **소스를 읽어 잠근다.** 이 화면은 카카오 SDK·훅·브라우저 위치를 함께 쓰는 클라이언트
  컴포넌트라 node 환경에서 통째로 렌더할 수 없다. 위치 안내 자체의 갈래는
  `position-fallback-head.test.ts` 가 잰다.
*/
const code = readFileSync(
  fileURLToPath(new URL('./emergency-map-view.tsx', import.meta.url)),
  'utf8',
)
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '')

describe('EmergencyMapView — 위치 안내와 다시 찾기', () => {
  it('위치 안내는 목록 칸 한 곳뿐이고 다시 찾기를 보드에 잇는다', () => {
    expect(code.match(/<PositionFallbackHead/g)).toHaveLength(1)
    const at = code.indexOf('<PositionFallbackHead')
    const tag = code.slice(at, code.indexOf('/>', at))

    expect(tag).toContain('reason={board.fallback}')
    expect(tag).toContain('onLocate={board.locate}')
  })

  /* 다시 해도 답이 같은 제주 밖 · 미지원은 그리지 않는다 */
  it('지도 위 내 위치 버튼은 제주 안 · 권한 거부 · 시간 초과에 선다', () => {
    expect(code).toContain(
      "(board.inJeju || board.fallback === 'denied' || board.fallback === 'timeout') && (",
    )
    expect(code).toContain('<MapLocateButton onLocate={board.locate}')
  })
})

/*
  지도 SDK 실패 · 조회 실패가 아닌 화면의 뼈대. 1024 이상은 왼쪽 칸(머리 · 목록)과 지도,
  그 아래는 머리 → 지도 → 목록이다.
*/
describe('EmergencyMapView — 왼쪽 칸과 접기 손잡이', () => {
  const stack = code.indexOf('id={stackId}')
  const handle = code.indexOf('aria-controls={stackId}')

  it('손잡이는 하나이고 열림 상태와 이름을 알린다', () => {
    expect(code.match(/aria-controls=\{stackId\}/g)).toHaveLength(1)
    expect(code).toContain('aria-expanded={panelOpen}')
    expect(code).toContain(
      'aria-label={panelOpen ? messages.map.collapsePanel : messages.map.expandPanel}',
    )
    // 보이는 폭은 24 지만 누르는 자리는 44 다
    expect(code.slice(handle)).toContain('before:w-11')
  })

  /* 손잡이가 접히는 칸 안에 있으면 접은 뒤 다시 펼 수 없다 */
  it('손잡이는 접히는 칸 밖(지도 쪽)에 있다', () => {
    expect(stack).toBeGreaterThan(-1)
    expect(handle).toBeGreaterThan(code.indexOf('<MapCanvas'))
    expect(code.indexOf('className={cn(MAP_AREA_CLASS')).toBeGreaterThan(stack)
  })

  it('접으면 1024 이상에서만 숨는다 — 모바일 머리와 목록은 남는다', () => {
    expect(code).toContain("panelOpen ? 'lg:block' : 'lg:hidden'")
  })

  it('시설을 고르면 접힌 칸을 편다', () => {
    const select = code.slice(
      code.indexOf('const handleSelect'),
      code.indexOf('if (failure !== null)'),
    )
    expect(select).toContain('setPanelOpen(true)')
  })

  it('지도 화면 표식을 남기고 카카오 로고를 오른쪽에 둔다', () => {
    expect(code).toContain('<span hidden className="map-canvas-height" />')
    expect(code).toContain('copyrightPosition="right"')
  })

  it('머리의 보기 전환 링크가 목록 주소로 간다', () => {
    expect(code).toMatch(
      /<ButtonLink href=\{listHref\}[\s\S]{0,120}\{messages\.emergency\.viewList\}/,
    )
  })

  it('한 곳 카드는 고른 곳이 먼저이고, 문 연 곳 · 첫 곳 순이다', () => {
    expect(code).toContain('const carded = picked ?? featured ?? visible[0] ?? null')
  })
})
