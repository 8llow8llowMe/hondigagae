import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  AiPlanDraftPreview,
  type AiPlanDraftPreviewProps,
} from '@/features/ai-plan/ai-plan-draft-preview'
import type { LatLng } from '@/lib/geo/coord'
import { messages } from '@/lib/messages'
import { aiPlanItem, aiPlanItemWithNulls } from '@/test/fixtures/ai-plan'
import type { AiPlanDraft, AiPlanScheduleItem } from '@/types/ai-plan'

function item(overrides: Partial<AiPlanScheduleItem> = {}): AiPlanScheduleItem {
  return aiPlanItem({ title: '협재해수욕장', ...overrides })
}

const DRAFT: AiPlanDraft = {
  days: [
    { day: 1, items: [item(), item({ placeId: '2', title: '제주현대미술관', note: '' })] },
    { day: 2, items: [item({ placeId: '3', title: '아라리오뮤지엄' })] },
  ],
  reasons: [
    { code: 'HEAT', name: '더위 회피', description: '오전은 야외, 오후는 실내로 묶었어요.' },
  ],
}

const EMPTY_SET: ReadonlySet<string> = new Set()

/** 협재해수욕장 · 그 근처 · 성산일출봉(동서 횡단이라 30km 초과) */
const WEST: LatLng = { lat: 33.3938, lng: 126.2396 }
const NEAR_WEST: LatLng = { lat: 33.3901, lng: 126.2402 }
const EAST: LatLng = { lat: 33.4581, lng: 126.9425 }

const EMPTY_COORDS: ReadonlyMap<string, LatLng> = new Map()

function render(overrides: Partial<AiPlanDraftPreviewProps> = {}) {
  const props: AiPlanDraftPreviewProps = {
    draft: DRAFT,
    totalDays: 3,
    metaLines: new Map([['212481712381923328', '제주시 한림읍, 야외']]),
    // 좌표는 기본으로 비운다 — 거리 문구는 전용 describe 에서만 켠다
    coords: EMPTY_COORDS,
    // 썸네일도 기본으로 비운다(보강 중) — 썸네일 문구는 전용 describe 에서만 켠다
    thumbnails: new Map(),
    delistedPlaceIds: EMPTY_SET,
    excludedPlaceIds: EMPTY_SET,
    committed: false,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(AiPlanDraftPreview, props))
}

describe('AiPlanDraftPreview — reasons 는 상단에 한 번 (명세 S6)', () => {
  const REASON = '오전은 야외, 오후는 실내로 묶었어요.'

  it('초안 전체의 근거를 일자 위에 한 번 낸다', () => {
    const html = render()

    expect(html.split(REASON)).toHaveLength(2)
    expect(html.indexOf(REASON)).toBeLessThan(html.indexOf('1일차'))
  })

  it('근거가 없으면 목록 자체를 렌더하지 않는다', () => {
    const html = render({ draft: { ...DRAFT, reasons: [] } })

    expect(html).not.toContain('<ul')
    expect(render()).toContain('<ul')
  })
})

describe('AiPlanDraftPreview — 일자와 항목', () => {
  it('일자별로 나누고 항목을 순서 있는 목록으로 낸다', () => {
    const html = render()

    expect(html).toContain('1일차')
    expect(html).toContain('2일차')
    expect(html).toContain('아라리오뮤지엄')
    expect(html.match(/<ol\b/g)).toHaveLength(2)
  })

  it('보강으로 얻은 메타 줄(주소 · 실내)을 붙인다 — 초안에는 없는 값이다', () => {
    expect(render()).toContain('제주시 한림읍, 야외')
  })

  it('보강이 아직 없는 항목은 메타 줄 없이 그린다 — 항목을 감추지 않는다', () => {
    const html = render({ metaLines: new Map() })

    expect(html).toContain('협재해수욕장')
    expect(html).not.toContain('제주시 한림읍')
  })

  it('항목별 note 를 그대로 쓴다', () => {
    expect(render()).toContain('오전이라 노면이 덜 뜨거워요.')
  })

  it('아트보드 행 서식이 채워졌다 — `주소, 실내여부` + 거리 (#112 · #100)', () => {
    // 아트보드 03 의 행 서식은 `제주시 한림읍, 야외` 와 거리 줄이다. 실내는 #112,
    // 거리는 #100 에서 붙였다. 거리는 별도 줄이라 여기서는 메타 줄만 본다
    expect(render()).toContain('제주시 한림읍, 야외')
  })

  it('메타 줄 조립은 이 컴포넌트가 하지 않는다 — 받은 문자열을 그대로 쓴다', () => {
    // `indoor` 의 null 판정은 use-draft-places.ts 가 갖는다. 행이 다시 조립하면
    // 두 곳이 갈린다 — 주소만 온 메타 줄에 낱말을 덧붙이지 않는 것으로 확인한다
    const html = render({ metaLines: new Map([['212481712381923328', '제주시 한림읍']]) })

    expect(html).toContain('제주시 한림읍')
    expect(html).not.toContain('제주시 한림읍,')
  })
})

describe('AiPlanDraftPreview — 직선거리 (이슈 #100)', () => {
  /** 1일차 두 항목의 좌표를 아는 상태 */
  function withCoords(
    entries: [string, LatLng][] = [
      ['212481712381923328', WEST],
      ['2', NEAR_WEST],
    ],
  ) {
    return render({ coords: new Map(entries) })
  }

  /** `messages.plan.distanceFromPrevious` 를 거리(m) · 시간 자리만 바꾼 패턴 */
  const distanceLine = (duration: string) =>
    new RegExp(
      messages.plan.distanceFromPrevious
        .replace('{distance}', '\\d+m')
        .replace('{duration}', duration),
    )

  it('직전 항목으로부터의 거리를 낸다', () => {
    // 약 420m — 1km 미만이라 m 로 표기된다
    expect(withCoords()).toMatch(distanceLine('.+?'))
  })

  it('이동 시간까지 치환한다 — 자리표시자가 그대로 보이지 않는다 (#1471)', () => {
    const html = withCoords()

    expect(html).toMatch(distanceLine('10분'))
    expect(html).not.toMatch(/\{(distance|duration)\}/)
  })

  it('"직선" 이라고 말한다 — 주행거리로 읽히면 안 된다 (일정 상세와 같은 문구)', () => {
    const html = withCoords()

    expect(messages.plan.distanceFromPrevious).toContain('직선')
    expect(html).toContain('직선')
    // 기준 문구가 갈리지 않는다 — 초안은 숙소 기준을 쓰지 않는다 (draft-distance.ts)
    expect(html).not.toContain('숙소')
  })

  it('일자의 첫 항목에는 붙이지 않는다 — 기준이 없다', () => {
    // 2일차는 항목이 하나뿐이라 거리 줄이 하나도 없어야 한다
    const html = render({
      draft: { ...DRAFT, days: [DRAFT.days[1] as AiPlanDraft['days'][number]] },
      coords: new Map([['3', WEST]]),
      totalDays: null,
    })

    expect(html).not.toContain('직선')
  })

  it('좌표를 모르면 거리 줄이 사라진다 — 보강 실패로 항목을 감추지는 않는다', () => {
    const html = render({ coords: EMPTY_COORDS })

    expect(html).not.toContain('직선')
    expect(html).toContain('협재해수욕장')
  })

  it('30km 를 넘으면 경고 톤과 문장이 함께 간다 — 색만으로 전달하지 않는다', () => {
    const html = withCoords([
      ['212481712381923328', WEST],
      ['2', EAST],
    ])

    expect(html).toContain(messages.plan.longTripSuffix.trim())
    expect(html).toContain('text-metric-low-700')
  })

  it('30km 미만에는 경고를 붙이지 않는다', () => {
    const html = withCoords()

    expect(html).not.toContain(messages.plan.longTripSuffix.trim())
    expect(html).not.toContain('text-metric-low-700')
  })
})

describe('AiPlanDraftPreview — 아트보드에서 뺀 것 (명세 S2)', () => {
  it('일자별 적합도 배지를 만들지 않는다 — 담기 전에는 planId 가 없다', () => {
    const html = render()

    expect(html).not.toContain('주의')
    expect(html).not.toContain('양호')
  })

  it('이 날 다시 만들기 · 이 날 산책 · 말로 고치기를 두지 않는다', () => {
    const html = render()

    expect(html).not.toContain('이 날 다시 만들기')
    expect(html).not.toContain('이 날 산책')
    expect(html).not.toContain('말로 고치기')
  })
})

describe('AiPlanDraftPreview — days 가 부족한 완료 (명세 S6)', () => {
  it('감추지 않고 몇 일만 만들었는지 말한다', () => {
    const html = render()

    expect(html).toContain('3일 중 2일만 만들었어요.')
    expect(html).toContain(messages.aiPlan.partialDaysDescription)
  })

  it('일수가 맞으면 안내를 내지 않는다', () => {
    const html = render({ totalDays: 2 })
    expect(html).not.toContain('만들었어요.')
  })

  it('일수를 세지 못하면 단정하지 않는다', () => {
    const html = render({ totalDays: null })
    expect(html).not.toContain('만들었어요.')
  })
})

/**
 * 빈 날 (#1270 · 백엔드 #1268). **만든 날은 방문 항목(장소 · 식사)이 있는 날이다** —
 * `days.length` 가 아니다. 서버는 전부 빈 초안만 `AIPLAN_022` 로 실패시키고 일부만 빈
 * 초안은 `COMPLETED` 로 내린다.
 */
describe('AiPlanDraftPreview — 빈 날 (#1270)', () => {
  const LODGING = item({ itemType: 'LODGING', placeId: '9', title: '협재 펫 스테이' })

  /** 일자 절 하나 — 그 `h2` 를 가진 `<section>` 여는 태그부터 닫는 태그까지 */
  function dayCard(html: string, day: number): string {
    const sections = html.split('<section ').slice(1)
    const card = sections.find((section) => section.includes(`>${day}일차</h2>`))
    if (card === undefined) throw new Error(`${day}일차 카드가 없다`)
    return card.slice(0, card.indexOf('</section>'))
  }

  /** dev job `e0f1fd25…` — 세 날 모두 `items: []` 였다. 예전에는 제목뿐인 카드 셋이 섰다 */
  it('모든 날이 비면 빈 상태로 간다 — 일자 절을 세우지 않는다', () => {
    const html = render({
      draft: {
        days: [
          { day: 1, items: [] },
          { day: 2, items: [] },
          { day: 3, items: [] },
        ],
        reasons: [],
      },
    })

    expect(html).toContain(messages.aiPlan.emptyDraftTitle)
    expect(html).not.toContain('1일차')
    expect(html).not.toContain(messages.aiPlan.emptyDayTitle)
  })

  it('숙소만 있는 초안도 빈 상태다 — 숙소는 일정이 아니다', () => {
    const html = render({
      draft: { days: [{ day: 1, items: [LODGING] }], reasons: [] },
      totalDays: 1,
    })

    expect(html).toContain(messages.aiPlan.emptyDraftTitle)
    expect(html).not.toContain('협재 펫 스테이')
  })

  it('일부만 비면 만든 날을 방문 항목으로 센다', () => {
    const html = render({
      draft: {
        days: [
          { day: 1, items: [item()] },
          { day: 2, items: [] },
          { day: 3, items: [LODGING] },
        ],
        reasons: [],
      },
      totalDays: 3,
    })

    // `days.length` 로 셌다면 3일 중 3일이라 배너가 서지 않았다
    expect(html).toContain('3일 중 1일만 만들었어요.')
  })

  it('빈 날은 제목만 남기지 않고 채우지 못했다고 말한다', () => {
    const html = render({
      draft: {
        days: [
          { day: 1, items: [item()] },
          { day: 2, items: [] },
        ],
        reasons: [],
      },
      totalDays: 2,
    })
    const empty = dayCard(html, 2)

    expect(empty).toContain(messages.aiPlan.emptyDayTitle)
    expect(empty).toContain(messages.aiPlan.emptyDayDescription)
    // 항목이 없으면 빈 목록(`<ol>`)을 그리지 않는다 — 선만 두 겹이 된다
    expect(empty).not.toContain('<ol')
  })

  it('채운 날에는 안내를 달지 않는다', () => {
    const html = render({
      draft: {
        days: [
          { day: 1, items: [item()] },
          { day: 2, items: [] },
        ],
        reasons: [],
      },
      totalDays: 2,
    })

    expect(dayCard(html, 1)).not.toContain(messages.aiPlan.emptyDayTitle)
  })

  /** 숙소 행은 담기가 그대로 싣는다 — 감추면 화면과 저장이 어긋난다 */
  it('숙소만 있는 날은 안내를 달고 숙소 행은 남긴다', () => {
    const html = render({
      draft: {
        days: [
          { day: 1, items: [item()] },
          { day: 2, items: [LODGING] },
        ],
        reasons: [],
      },
      totalDays: 2,
    })
    const lodgingDay = dayCard(html, 2)

    expect(lodgingDay).toContain(messages.aiPlan.emptyDayTitle)
    expect(lodgingDay).toContain('협재 펫 스테이')
  })

  /** 기간을 모르면 "N일 중" 을 단정하지 않는다 — 빈 날은 그래도 말한다 */
  it('기간을 모르면 배너 없이 빈 날만 말한다', () => {
    const html = render({
      draft: {
        days: [
          { day: 1, items: [item()] },
          { day: 2, items: [] },
        ],
        reasons: [],
      },
      totalDays: null,
    })

    expect(html).not.toContain('만들었어요.')
    expect(dayCard(html, 2)).toContain(messages.aiPlan.emptyDayTitle)
  })
})

describe('AiPlanDraftPreview — delisting 과 빼기', () => {
  it('보강이 404 를 낸 항목을 지목한다 — PLAN_004 의 원인 후보다', () => {
    const html = render({ delistedPlaceIds: new Set(['212481712381923328']) })
    expect(html).toContain(messages.aiPlan.itemPlaceDelisted)
  })

  it('빼기로 표시한 항목은 지우지 않고 취소선으로 남긴다', () => {
    const html = render({ excludedPlaceIds: new Set(['212481712381923328']) })

    expect(html).toContain('line-through')
    expect(html).toContain('협재해수욕장')
  })
})

describe('AiPlanDraftPreview — 빼기 · 다시 넣기 버튼', () => {
  const onToggleExcluded = () => undefined
  const PLACE_ID = '212481712381923328'
  const labelOf = (template: string, title: string) => template.replace('{title}', title)
  const button = (html: string, label: string) =>
    new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`).exec(html)?.[0] ?? ''

  it('장소 항목마다 이름에 장소명이 든 44px 버튼을 둔다', () => {
    const html = render({ onToggleExcluded })
    const remove = button(html, labelOf(messages.aiPlan.pinnedRemoveLabel, '협재해수욕장'))

    // size-11.5 = 46px
    expect(remove).toContain('size-11.5')
    expect(remove).toContain('focus-visible:ring-2')
    expect(button(html, labelOf(messages.aiPlan.pinnedRemoveLabel, '아라리오뮤지엄'))).not.toBe('')
  })

  it('뺀 항목의 버튼은 다시 넣기다', () => {
    const html = render({ onToggleExcluded, excludedPlaceIds: new Set([PLACE_ID]) })

    expect(button(html, labelOf(messages.aiPlan.itemIncludeLabel, '협재해수욕장'))).not.toBe('')
    expect(button(html, labelOf(messages.aiPlan.pinnedRemoveLabel, '협재해수욕장'))).toBe('')
  })

  it('장소가 없는 항목에는 두지 않는다 — 뺄 기준이 없다', () => {
    const html = render({
      onToggleExcluded,
      draft: {
        days: [
          {
            day: 1,
            items: [item(), item({ placeId: null, itemType: 'MOVE', title: '애월로 이동' })],
          },
        ],
        reasons: [],
      },
    })

    expect(button(html, labelOf(messages.aiPlan.pinnedRemoveLabel, '애월로 이동'))).toBe('')
  })

  it('담을 수 없거나 이미 담은 초안(`onToggleExcluded` 없음)에는 두지 않는다', () => {
    expect(render()).not.toContain(labelOf(messages.aiPlan.pinnedRemoveLabel, '협재해수욕장'))
  })
})

describe('AiPlanDraftPreview — 줄에는 사진을 두지 않는다', () => {
  it('사진이 있어도 시간 줄에는 그리지 않는다 — 사진은 요약 시트에 있다', () => {
    const html = render({
      thumbnails: new Map([
        ['212481712381923328', { src: 'https://tong.visitkorea.or.kr/1.jpg', cpyrhtDivCd: null }],
      ]),
    })

    expect(html).not.toContain('<img')
  })
})

describe('AiPlanDraftPreview — 초안이 비었을 때', () => {
  it('빈 초안은 빈 상태로 안내하고 재시도 버튼을 주지 않는다', () => {
    const html = render({ draft: { days: [], reasons: [] } })

    expect(html).toContain(messages.aiPlan.emptyDraftTitle)
    expect(html).not.toContain(messages.common.retry)
  })

  it('빈 초안에는 일자 절도 담기 안내도 서지 않는다', () => {
    const html = render({ draft: { days: [], reasons: [] } })

    expect(html).not.toContain('<section')
    expect(html).toContain('<h2')
  })
})

describe('AiPlanDraftPreview — 일자 절 (#473)', () => {
  /* 화면 제목이 h1 이라 일자는 h2, 항목은 h3 다 */
  it('일자 제목이 h2 이고 항목 제목이 h3 다', () => {
    const html = render()

    expect(html).toMatch(/<h2[^>]*>1일차<\/h2>/)
    expect(html).toMatch(/<h2[^>]*>2일차<\/h2>/)
    expect(html).toMatch(/<h3[^>]*><button[^>]*>협재해수욕장/)
  })

  it('일자 절이 자기 h2 를 aria-labelledby 로 가리킨다', () => {
    const html = render()

    for (const day of [1, 2]) {
      expect(html).toContain(`<section aria-labelledby="ai-draft-day-${day}">`)
      expect(html).toContain(`<h2 id="ai-draft-day-${day}"`)
    }
  })

  it('부분 생성 안내는 옅은 면으로 가르고 일수가 맞으면 없다', () => {
    expect(render()).toMatch(/<div class="bg-band[^"]*"><p[^>]*>3일 중 2일만/)
    expect(render({ totalDays: 2 })).not.toContain('bg-band text-body-2 rounded-md')
  })
})

describe('AiPlanDraftPreview — title·note 가 null 로 올 수 있다', () => {
  it('null 이어도 렌더가 죽지 않는다 — 서버 DTO 에 제약이 없다', () => {
    const html = render({
      draft: { days: [{ day: 1, items: [aiPlanItemWithNulls()] }], reasons: [] },
    })

    expect(html).toContain('1일차')
  })

  it('이름이 없는 항목도 행을 지우지 않고 대체 문구로 남긴다', () => {
    const html = render({
      draft: { days: [{ day: 1, items: [aiPlanItemWithNulls()] }], reasons: [] },
    })

    expect(html).toContain(messages.aiPlan.itemTitleUnknown)
  })
})

describe('AiPlanDraftPreview — 담으면 들어갈 시각 (#1432 · 명세 S11-1)', () => {
  /** 행의 시각 캡션만 뽑는다 — 시트는 닫혀 있어 렌더되지 않으므로 행 순서 그대로다 */
  function shownTimes(html: string): string[] {
    return [...html.matchAll(/<time dateTime="([^"]+)">/g)].map((match) => match[1] ?? '')
  }

  it('행마다 담기와 같은 시각을 HH:mm 으로 낸다 — 날마다 10:00 부터다', () => {
    // 1일차: 10:00 → +90 체류 +30 이동(좌표 모름) = 12:00 · 2일차: 10:00
    expect(shownTimes(render())).toEqual(['10:00', '12:00', '10:00'])
  })

  it('보이는 글자는 숫자지만 스크린리더에는 추천 시각이라고 말한다', () => {
    expect(render()).toContain(messages.aiPlan.itemTimeSrLabel)
  })

  it('빼기로 표시한 항목에는 시각이 없고, 뒤 항목은 그 항목을 건너뛰어 다시 잇는다', () => {
    const html = render({ excludedPlaceIds: new Set(['212481712381923328']) })

    // 1일차 첫 항목이 빠지면 둘째가 그날 첫 항목 — 10:00
    expect(shownTimes(html)).toEqual(['10:00', '10:00'])
  })

  it('기간 밖 일차에는 시각을 내지 않는다 — 담기가 버리는 날이다', () => {
    expect(shownTimes(render({ totalDays: 1 }))).toEqual(['10:00', '12:00'])
  })

  it('이미 담은 초안에는 시각을 내지 않는다 — 저장된 일정은 그 뒤 고쳐졌을 수 있다', () => {
    expect(shownTimes(render({ committed: true }))).toEqual([])
  })
})

describe('AiPlanDraftPreview — 행을 눌러 장소 요약 시트 (#1432 · 명세 S11-2)', () => {
  it('장소가 있는 항목은 제목이 시트를 여는 버튼이다', () => {
    expect(render().match(/<button type="button" aria-haspopup="dialog"/g)).toHaveLength(3)
  })

  it('장소가 없는 항목(MOVE)은 누를 수 없다 — 보여 줄 장소가 없다', () => {
    const html = render({
      draft: {
        // 이동만 있는 날은 빈 초안이라(#1270) 방문 항목 하나를 함께 둔다
        days: [
          {
            day: 1,
            items: [item(), item({ placeId: null, itemType: 'MOVE', title: '애월로 이동' })],
          },
        ],
        reasons: [],
      },
    })

    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(1)
    expect(html).toContain('애월로 이동')
    expect(html).not.toMatch(/aria-haspopup="dialog"[^>]*>애월로 이동/)
  })

  it('처음에는 시트가 닫혀 있다', () => {
    expect(render()).not.toContain(messages.aiPlan.placeSheetOpenDetail)
  })
})
