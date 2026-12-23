import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { BriefingHospital, BriefingPacking } from '@/features/plan/plan-briefing-extras'
import { formatDistance } from '@/lib/format/distance'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { planEmergencyFacility } from '@/test/fixtures/emergency'
import type { PlanEmergencyFacility } from '@/types/emergency'
import type { PlanPackingDetailItem } from '@/types/plan'

function packing(items: PlanPackingDetailItem[], error: string | null = null) {
  return renderToStaticMarkup(
    createElement(BriefingPacking, { items, onCheck: () => undefined, error }),
  )
}

const item = (packingItemId: string, name: string): PlanPackingDetailItem => ({
  packingItemId,
  category: '산책',
  name,
  checked: false,
  source: { code: 'MANUAL', name: '직접 추가', description: null },
  reason: null,
  sortOrder: 0,
})

const SPOT = '제주특별자치도립김창열미술관'

function hospital(overrides: Partial<PlanEmergencyFacility> = {}) {
  return renderToStaticMarkup(
    createElement(BriefingHospital, {
      planId: 'plan-1',
      hospital: { facility: planEmergencyFacility(overrides), spotTitle: SPOT },
    }),
  )
}

describe('BriefingPacking — 남은 준비물', () => {
  it('챙길 것이 없으면 자리를 만들지 않는다', () => {
    expect(packing([])).toBe('')
  })

  it('항목마다 이름표가 붙은 체크박스를 44px 높이로 세운다', () => {
    const markup = packing([item('p1', '접이식 물그릇'), item('p2', '배변 봉투')])

    expect(markup).toContain(`>${messages.plan.briefingPackingHeading}</h2>`)
    expect(markup.match(/type="checkbox"/g)).toHaveLength(2)
    expect(markup).toContain('for="briefing-packing-p1"')
    expect(markup).toContain('id="briefing-packing-p1"')
    expect(markup).toContain('접이식 물그릇')
    expect(markup.match(/min-h-11/g)).toHaveLength(2)
  })

  it('남은 것이 없어도 체크 저장이 실패했으면 그 이유는 남긴다', () => {
    const markup = packing([], '체크를 저장하지 못했어요')

    expect(markup).toContain('체크를 저장하지 못했어요')
    expect(markup).toContain('role="alert"')
  })
})

describe('BriefingHospital — 가까운 병원', () => {
  it('병원이 없으면 자리를 만들지 않는다', () => {
    const markup = renderToStaticMarkup(
      createElement(BriefingHospital, { planId: 'plan-1', hospital: null }),
    )

    expect(markup).toBe('')
  })

  it('이름 · 어느 장소에서 얼마인지 · 전화 · 길찾기 · 전체 보기를 준다', () => {
    const facility = planEmergencyFacility()
    const markup = hospital()

    expect(markup).toContain(`>${messages.plan.briefingHospitalHeading}</h2>`)
    expect(markup).toContain(facility.name)
    expect(markup).toContain(
      fillTemplate(messages.plan.briefingHospitalDistance, {
        spot: SPOT,
        distance: formatDistance(facility.distanceMeters) ?? '',
      }),
    )
    expect(markup).toContain('href="tel:0640000000"')
    expect(markup).toContain(
      `aria-label="${fillTemplate(messages.emergency.callLabel, { name: facility.name })}"`,
    )
    expect(markup).toContain('map.kakao.com/link/search/')
    expect(markup).toContain('href="/plans/plan-1/emergency"')
    expect(markup).toContain(messages.plan.briefingHospitalMore)
  })

  it('24시간 배지는 24시간 병원에만 붙는다', () => {
    expect(hospital({ open24: true })).toContain(messages.plan.emergencyOpen24)
    expect(hospital({ open24: false })).not.toContain(`>${messages.plan.emergencyOpen24}<`)
  })

  it('운영시간을 모르면 휴무가 아니라 전화 확인을 말한다', () => {
    const markup = hospital({ operatingHoursKnown: false })

    expect(markup).toContain(messages.plan.emergencyHoursUnknown)
    expect(markup).not.toContain('휴무')
    expect(hospital()).not.toContain(messages.plan.emergencyHoursUnknown)
  })
})
