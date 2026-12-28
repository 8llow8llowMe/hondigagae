import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it, vi } from 'vitest'

import { PlanFilterChips } from '@/features/plan/plan-filter-controls'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { expectSingleTabStop } from '@/test/radio-group'
import type { Pet } from '@/types/pet'
import { DEFAULT_PLAN_FILTERS, type PlanFilters } from '@/types/plan'

function render(filters: PlanFilters): string {
  return renderToStaticMarkup(
    createElement(PlanFilterChips, {
      filters,
      onChange: vi.fn(),
      pets: [],
      statusCounts: null,
      petCounts: null,
    }),
  )
}

/**
 * 상태 탭의 키보드 계약 — [#825](https://github.com/8llow8llowMe/hondigagae/issues/825).
 *
 * **칩처럼 보이지만 의미는 라디오다** (컴포넌트 주석). 그래서 탭 패턴이 아니라 라디오
 * 그룹 규약을 따른다 — 화살표가 이동과 선택을 함께 한다.
 */
describe('PlanFilterChips — 상태 칩 키보드 (#825)', () => {
  it('radiogroup 으로 나간다', () => {
    expect(render(DEFAULT_PLAN_FILTERS)).toContain('role="radiogroup"')
  })

  it('고른 칸만 탭 스톱이다', () => {
    expectSingleTabStop(render(DEFAULT_PLAN_FILTERS))
  })

  it('고른 칸이 바뀌면 탭 스톱도 따라간다', () => {
    expectSingleTabStop(render({ ...DEFAULT_PLAN_FILTERS, status: 'COMPLETED' }))
  })
})

describe('PlanFilterChips — 반려견 칩', () => {
  const pet = { petId: 'mong', name: '몽실이' } as Pet

  function renderPets(petCounts: Map<string, number> | null): string {
    return renderToStaticMarkup(
      createElement(PlanFilterChips, {
        filters: { ...DEFAULT_PLAN_FILTERS, petIds: ['mong'] },
        onChange: vi.fn(),
        pets: [pet],
        statusCounts: null,
        petCounts,
      }),
    )
  }

  it('여럿 고르는 축이라 aria-pressed 토글이다', () => {
    expect(renderPets(null)).toMatch(/<button[^>]*aria-pressed="true"[^>]*>몽실이<\/button>/)
  })

  it('개수는 칩에 적지 않고 접근 이름이 말한다', () => {
    const label = fillTemplate(messages.plan.petChipLabel, { pet: '몽실이', count: 2 })

    expect(renderPets(new Map([['mong', 2]]))).toContain(`aria-label="${label}"`)
  })

  it('셀 수 없으면 개수를 말하는 접근 이름을 붙이지 않는다', () => {
    expect(renderPets(null)).not.toContain('aria-label="몽실이')
  })
})
