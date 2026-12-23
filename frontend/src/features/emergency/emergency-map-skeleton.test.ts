import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { EmergencyMapSkeleton } from '@/features/emergency/emergency-map-skeleton'

describe('EmergencyMapSkeleton', () => {
  it('칩·캡션 자리를 다시 그리지 않는다 — 지도 갈래는 실제 필터바·캡션이 이미 패널 머리에 있다', () => {
    const markup = renderToStaticMarkup(createElement(EmergencyMapSkeleton))

    // EmergencySkeleton(목록 갈래) 의 칩 폭 클래스들 — 지도 패널 스켈레톤에는 없어야 한다
    expect(markup).not.toContain('w-20')
    expect(markup).not.toContain('w-24')
    expect(markup).not.toContain('w-28')
  })

  it('좌우 여백은 담는 칸이 준다 — 스스로 뷰포트 기준 여백을 갖지 않는다', () => {
    const markup = renderToStaticMarkup(createElement(EmergencyMapSkeleton))

    expect(markup).not.toMatch(/\bpx-/)
  })

  it('행 자리는 실제 행처럼 글 오른쪽에 원 버튼 둘이다', () => {
    const markup = renderToStaticMarkup(createElement(EmergencyMapSkeleton))
    const rows = markup.match(/<li /g)?.length ?? 0

    expect(rows).toBeGreaterThan(0)
    expect(markup.match(/size-11\.5 shrink-0 rounded-full/g)).toHaveLength(rows * 2)
  })

  it('행 자리(스켈레톤 블록)를 그린다', () => {
    const markup = renderToStaticMarkup(createElement(EmergencyMapSkeleton))

    expect(markup).toContain('animate-pulse')
  })
})
