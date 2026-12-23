import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { SharedPlanItemRow } from '@/features/plan/shared-plan-item-row'
import { sharedPlanItem } from '@/test/fixtures/plan'
import type { SharedPlanItem } from '@/types/plan'

function render(overrides: Partial<SharedPlanItem> = {}) {
  return renderToStaticMarkup(createElement(SharedPlanItemRow, { item: sharedPlanItem(overrides) }))
}

/* 일정 항목은 시간 줄이다 (`PlanTimelineRow`) — 사진 · 순번 없이 시각 · 제목 · 부가 한 줄 */
describe('SharedPlanItemRow — 시간 줄', () => {
  it('항목 하나가 li 하나이고 제목은 h3 다', () => {
    const html = render({ title: '제주특별자치도립김창열미술관' })

    expect(html).toMatch(/^<li\b/)
    expect(html).toMatch(/<h3[^>]*>.*제주특별자치도립김창열미술관.*<\/h3>/)
  })

  it('시작 시각을 초 없이 <time> 으로 쓰고, 없으면 만들지 않는다', () => {
    expect(render({ startTime: '10:30:00' })).toContain('<time dateTime="10:30">10:30</time>')
    expect(render({ startTime: null })).not.toContain('<time')
  })

  it('장소가 아닌 유형은 서버 name 을 글자로 말한다', () => {
    const html = render({ itemType: { code: 'MEAL', name: '식사', description: null } })

    expect(html).toContain('식사')
    expect(html).not.toContain('MEAL')
  })
})
