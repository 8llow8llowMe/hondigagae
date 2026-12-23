import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it } from 'vitest'

import { PlanEmergencySection } from '@/features/plan/plan-emergency-section'
import { PlanEmergencyView } from '@/features/plan/plan-emergency-view'
import { planKeys } from '@/features/plan/queries'
import { resolveMock } from '@/lib/api/mock'
import { mockPlanEmergency } from '@/lib/api/mock/emergency-data'
import { resetMockStore } from '@/lib/api/mock/store'
import { mapSearchUrl } from '@/lib/geo/map-link'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import type { PlanEmergencyResponse } from '@/types/emergency'

const TOKEN = 'mock-access-900000000000000001'
const PLAN = '223456789012000001'
const OTHERS = '223456789012000099'

const DATA = mockPlanEmergency(PLAN)

function render(data: PlanEmergencyResponse = DATA) {
  return renderToStaticMarkup(createElement(PlanEmergencySection, { data }))
}

/** 응답을 캐시에 넣고(또는 비우고) 화면 전체를 그린다 — 머리(`h1` · 반경 안내)는 뷰가 그린다 */
function renderView(data?: PlanEmergencyResponse) {
  const client = new QueryClient()
  if (data !== undefined) client.setQueryData(planKeys.emergency(PLAN), data)
  const view: ReactElement = createElement(PlanEmergencyView, { planId: PLAN })
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, view))
}

/** 머리만 — 본문 시작(`mt-6` 묶음) 앞까지 */
function headOf(markup: string): string {
  return markup.slice(0, markup.indexOf('class="mt-6"'))
}

describe('PlanEmergencySection — 목록', () => {
  it('일자별로 방문 장소와 시설을 묶어 보여 준다', () => {
    const markup = render()

    expect(markup).toContain('1일차')
    expect(markup).toContain('협재해수욕장')
    expect(markup).toContain('제주24시동물병원')
  })

  /*
    반경과 개수는 서버 고정이라 조절 컨트롤을 두지 않는다. 조절할 수 있는 것처럼 보이면
    사용자가 찾아 헤맨다 — 사실만 적는다.
  */
  it('반경을 사실로만 알리고 조절 컨트롤을 두지 않는다 — 안내는 페이지 머리에 있다 (#460)', () => {
    const markup = renderView(DATA)

    expect(headOf(markup)).toContain('10km')
    expect(markup).not.toContain('<input')
    expect(markup).not.toContain('<select')
  })

  /* 반경은 응답에서 온다 — 응답 전에는 그 줄만 비운다. 제목과 돌아가기는 그대로 선다 */
  it('반경을 아직 모르면 안내 줄을 비우고 머리는 남긴다', () => {
    const markup = renderView()

    expect(headOf(markup)).not.toContain('km')
    expect(headOf(markup)).toContain(`>${messages.plan.emergencyHeading}</h1>`)
    expect(headOf(markup)).toContain(`href="/plans/${PLAN}"`)
    expect(markup).toContain('aria-busy="true"')
  })

  /*
    이 응답에는 좌표가 없어 도착지 길찾기 링크(`/link/to/`)를 만들 수 없다. 이름과 주소로
    찾는 지도 검색으로 보낸다 (`lib/geo/map-link.ts`).
  */
  it('길찾기는 좌표 링크가 아니라 이름 · 주소 검색 링크다 — 계약에 좌표가 없다', () => {
    const markup = render()
    const facility = DATA.days[0]!.spots[0]!.facilities[0]!

    expect(markup).not.toContain('map.kakao.com/link/to')
    expect(markup).toContain(`href="${mapSearchUrl(facility.name, facility.addr)}"`)
    expect(markup).toContain(
      `aria-label="${fillTemplate(messages.emergency.directionsLabel, { name: facility.name })}"`,
    )
  })

  it('전화 링크는 숫자만 남겨 건다', () => {
    expect(render()).toContain('href="tel:0640000000"')
  })
})

describe('PlanEmergencySection — 빈 경우', () => {
  /*
    반경 안에 아무것도 없는 장소를 목록에서 지우면 사용자는 그 장소 주변을 확인한 것으로
    오해한다. "없다" 도 정보다.
  */
  it('반경 안에 시설이 없는 장소도 목록에 남긴다', () => {
    const markup = render()

    expect(markup).toContain('오설록 티뮤지엄')
    expect(markup).toContain(messages.plan.emergencySpotEmpty)
  })

  it('장소가 없는 일차는 제목까지 그리지 않는다', () => {
    expect(render()).not.toContain('3일차')
  })

  it('어느 일차에도 장소가 없으면 빈 상태 하나만 낸다', () => {
    const markup = render({ ...DATA, days: [{ day: 1, spots: [] }] })

    expect(markup).toContain(messages.plan.emergencyEmptyTitle)
    expect(markup).not.toContain('1일차')
  })
})

/*
  **방문 장소가 절 하나다.** 절 제목(`h2`)에 일차와 장소를 같이 적고, 화면의 `h1` 은 머리가
  갖는다.
*/
describe('PlanEmergencySection — 절과 제목', () => {
  const spots = DATA.days.flatMap((day) => day.spots.map((spot) => ({ day: day.day, spot })))
  const titleOf = (day: number, spot: string) =>
    fillTemplate(messages.plan.emergencySpotTitle, { day: String(day), spot })

  it('장소마다 절 하나이고 h2 가 일차와 장소를 말하며 절의 이름이 된다', () => {
    const markup = render()

    expect(markup.match(/<section /g)).toHaveLength(spots.length)
    for (const { day, spot } of spots) {
      const id = `emergency-${spot.planItemId}`

      expect(markup).toContain(`aria-labelledby="${id}"`)
      expect(markup).toMatch(
        new RegExp(`<h2 id="${id}" class="[^"]*">${titleOf(day, spot.title)}</h2>`),
      )
    }
  })

  it('화면의 h1 은 머리 하나뿐이다 — 절은 h1 을 그리지 않는다', () => {
    expect(render()).not.toContain('<h1')
    expect(renderView(DATA).match(/<h1\b/g)).toHaveLength(1)
  })

  it('빈 상태는 제목을 h2 로 세운다 — h1 아래 한 단계다', () => {
    const markup = renderView({ ...DATA, days: [{ day: 1, spots: [] }] })

    expect(markup).toContain(`>${messages.plan.emergencyEmptyTitle}</h2>`)
    expect(markup.match(/<h1\b/g)).toHaveLength(1)
  })
})

describe('PlanEmergencySection — 운영시간', () => {
  /*
    `operatingHoursKnown: false` 는 **휴무가 아니라 확인 필요**다 (백엔드 스키마 명시).
    닫혔다고 쓰면 실제로 여는 병원을 사용자가 건너뛴다 — 응급에서 가장 나쁜 실패다.
  */
  it('운영시간 미상을 휴무로 쓰지 않고 전화 확인을 안내한다', () => {
    const markup = render()

    expect(markup).toContain(messages.plan.emergencyHoursUnknown)
    expect(markup).not.toContain('휴무')
  })

  it('24시간 시설에 배지를 붙인다', () => {
    expect(render()).toContain(messages.plan.emergencyOpen24)
  })
})

describe('일정 응급 브리핑 mock — GET /plans/{planId}/emergency', () => {
  beforeEach(resetMockStore)

  function call(planId: string, token: string | null = TOKEN) {
    return resolveMock(`/plans/${planId}/emergency`, 'GET', '', null, token)
  }

  it('토큰이 없으면 401 이다', () => {
    expect(call(PLAN, null)?.status).toBe(401)
  })

  it('남의 일정은 404 다 — 상세와 같은 판정을 쓴다', () => {
    expect(call(OTHERS)?.status).toBe(404)
  })

  it('반경이 서버 고정값으로 온다', () => {
    const body = call(PLAN)?.payload.dataBody as PlanEmergencyResponse

    expect(body.radiusMeters).toBe(10_000)
  })

  /*
    이 응답의 시설에는 facilityId·좌표·operatingHours·openNow 가 없다. mock 이 있는 척하면
    화면이 없는 필드에 기대게 되고 실제 백엔드를 붙이는 순간 깨진다.
  */
  it('시설이 얇은 계약 그대로다 — 좌표나 facilityId 를 지어내지 않는다', () => {
    const body = call(PLAN)?.payload.dataBody as PlanEmergencyResponse
    const facility = body.days[0]?.spots[0]?.facilities[0]

    expect(facility).toBeDefined()
    expect(Object.keys(facility!).sort()).toEqual([
      'addr',
      'distanceMeters',
      'name',
      'open24',
      'operatingHoursKnown',
      'tel',
      'typeName',
    ])
  })
})
