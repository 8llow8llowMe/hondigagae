import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { AiPlanProgress, type AiPlanProgressProps } from '@/features/ai-plan/ai-plan-progress'
import { messages } from '@/lib/messages'

const SERVER_DESCRIPTION = '반려견 조건에 맞는 장소를 모아 일자별로 배치하고 있습니다.'

function render(overrides: Partial<AiPlanProgressProps> = {}) {
  const props: AiPlanProgressProps = {
    status: { code: 'RUNNING', name: '생성 중', description: SERVER_DESCRIPTION },
    step: null,
    stepProgress: null,
    phase: 'normal',
    onRecheck: () => undefined,
    rechecking: false,
    onCancel: null,
    canceling: false,
    cancelFailed: false,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(AiPlanProgress, props))
}

/** 경과 한 줄의 문구 */
const elapsedLine = (elapsed: string) => messages.aiPlan.jobElapsed.replace('{elapsed}', elapsed)

/** 마크업에 그 조각이 몇 번 나오는가 — 눈금 칸처럼 개수가 곧 계약인 것을 센다 */
function count(html: string, needle: string): number {
  return html.split(needle).length - 1
}

describe('AiPlanProgress — 서버 문구만 쓴다 (명세 S2 · S7)', () => {
  it('서버 status.description 을 그대로 렌더한다', () => {
    expect(render()).toContain(SERVER_DESCRIPTION)
  })

  /*
    **단계를 서버가 주기 전에는 그리지 않는다** (#250). 계약에 값이 생겼어도 화면이
    지어내지 않는다는 규칙은 그대로다 — `PENDING` 이면 `stepProgress` 가 null 이다.
  */
  it('단계 값이 없으면 단계 표시를 만들지 않는다', () => {
    const html = render()

    expect(html).not.toContain('단계')
    expect(html).not.toContain('남음')
  })

  it('서버가 설명을 주지 않으면 대체 문구를 쓴다', () => {
    const html = render({ status: { code: 'PENDING', name: '대기 중', description: null } })
    expect(html).toContain(messages.aiPlan.jobProgressFallback)
  })

  it('첫 응답 전에도 화면이 비지 않는다', () => {
    expect(render({ status: null })).toContain(messages.aiPlan.jobProgressFallback)
  })

  it('상태 변화를 스크린리더가 알 수 있게 aria-live 를 건다', () => {
    expect(render()).toContain('aria-live="polite"')
  })
})

describe('AiPlanProgress — 폴링 국면 (명세 S4)', () => {
  it('안내 시점 전에는 기다림에 대해 아무 말도 하지 않는다', () => {
    expect(render({ phase: 'normal' })).not.toContain(messages.aiPlan.jobSlowNotice)
  })

  it('안내 시점을 넘기면 안내를 덧붙인다', () => {
    const html = render({ phase: 'slow' })

    expect(html).toContain(messages.aiPlan.jobSlowNotice)
    // 진행 표시 자체는 그대로 남는다
    expect(html).toContain(SERVER_DESCRIPTION)
  })

  it('상한을 넘기면 진행 표시를 걷고 수동 확인을 준다', () => {
    const html = render({ phase: 'exceeded' })

    expect(html).toContain(messages.aiPlan.jobExceededTitle)
    expect(html).toContain(messages.aiPlan.jobExceededAction)
    expect(html).not.toContain(SERVER_DESCRIPTION)
  })

  /*
    **설명문은 "작업이 계속되고 있다" 를 말하는 유일한 자리다** (#495). 제목과 버튼만
    단언하면 이 `<p>` 를 지워도 초록불이라, 화면이 멈춘 것을 본 사람에게 작업도 멈췄다는
    오해를 남긴 채 통과한다.
  */
  it('상한을 넘겨도 작업이 계속되고 있다고 말한다', () => {
    expect(render({ phase: 'exceeded' })).toContain(messages.aiPlan.jobExceededDescription)
  })

  it('상한 초과는 실패가 아니다 — 오류 문구를 쓰지 않는다', () => {
    const html = render({ phase: 'exceeded' })

    expect(html).not.toContain(messages.aiPlan.failedTitle)
    expect(html).not.toContain(messages.common.temporaryErrorDescription)
  })
})

describe('AiPlanProgress — 세부 단계 (#250)', () => {
  const STEP = {
    code: 'CANDIDATES',
    name: '후보 장소 수집',
    description: '여행 지역에서 반려견 동반이 확인된 장소를 모읍니다.',
  }

  /*
    **단계 이름만 그리고 `n / m단계` 숫자는 걷는다** (#1176 · 사용자 결정 2026-10-06). `일정 구성` 이
    전체의 90% 이상이라 1초 뒤부터 끝날 때까지 `4 / 4단계` 에 머물러 "거의 끝났는데 멈췄다" 로 읽혔다.
  */
  it('서버가 준 단계 이름을 그리고 n / m 숫자는 걷는다', () => {
    const html = render({ step: STEP, stepProgress: { order: 2, total: 4 } })

    expect(html).toContain(STEP.name)
    expect(html).not.toContain('2 / 4단계')
  })

  /*
    **단계 설명이 상태 설명보다 정확하다.** `status.description` 은 "생성 중" 전체를,
    `step.description` 은 지금 하는 일을 말한다. 둘 다 서버 문구다.
  */
  it('단계 설명이 있으면 그것을 본문으로 쓴다', () => {
    const html = render({ step: STEP, stepProgress: { order: 2, total: 4 } })

    expect(html).toContain(STEP.description)
    expect(html).not.toContain(SERVER_DESCRIPTION)
  })

  /*
    **총 단계 수를 화면이 적지 않는다.** 백엔드가 단계를 늘리면 이 숫자도 함께 늘어야
    한다 — 상수로 박아 두면 `5 / 4 단계` 가 나간다.
  */
  it('단계 이름이 없으면 서버 숫자로 떨어진다 — 총 단계 수는 서버 값을 따른다', () => {
    expect(render({ stepProgress: { order: 5, total: 6 } })).toContain('5 / 6단계')
  })

  it('단계 표시도 aria-live 영역 안에 있다 — 진행을 낭독해야 한다', () => {
    const html = render({ step: STEP, stepProgress: { order: 2, total: 4 } })
    const liveRegion = html.slice(html.indexOf('aria-live'))

    expect(liveRegion).toContain(STEP.name)
  })
})

describe('AiPlanProgress — 그만두기 (#250)', () => {
  /*
    **버튼으로 보이고 44 다** (#1180). `ghost` · `sm`(32) 이라 아래 설명 문단의 소제목처럼 읽혔다
    (2026-10-06 사용성 점검 2회차, 실측 72×32).
  */
  it.each(['normal', 'exceeded'] as const)('%s 화면의 그만두기는 44px 이상의 버튼이다', (phase) => {
    const html = render({ phase, onCancel: () => undefined })
    const button = /<button[^>]*>(?:(?!<\/button>).)*?그만두기<\/button>/s.exec(html)?.[0] ?? ''

    expect(button).not.toBe('')
    // size lg(52px) — 44 하한을 넘는다
    expect(button).toContain('h-13')
    expect(button).not.toContain('h-8')
    expect(button).not.toContain('-ml-3')
  })

  /* 설명 문단의 소제목처럼 읽히지 않게 채운 면을 갖는다 (#1180) */
  it('진행 화면의 그만두기는 면이 있는 버튼이다', () => {
    const html = render({ onCancel: () => undefined })
    const button = /<button[^>]*>(?:(?!<\/button>).)*?그만두기<\/button>/s.exec(html)?.[0] ?? ''

    expect(button).toContain('bg-band')
  })

  it('취소를 보내는 동안에는 곧바로 멈추지 않는다고 말한다', () => {
    const html = render({ onCancel: () => undefined, canceling: true })

    expect(html).toContain(messages.aiPlan.jobCancelHint)
    expect(html).toContain('aria-busy="true"')
  })

  it('onCancel 이 없으면 버튼을 그리지 않는다', () => {
    expect(render()).not.toContain(messages.aiPlan.jobCancel)
  })

  it('onCancel 이 있으면 그만두기를 그린다', () => {
    const html = render({ onCancel: () => undefined })

    expect(html).toContain(messages.aiPlan.jobCancel)
    // 즉시 멈추지 않는다는 안내는 누른 뒤에 선다. 누르기 전에는 떠나도 된다는 말만 둔다
    expect(html).not.toContain(messages.aiPlan.jobCancelHint)
  })

  /*
    **상한을 넘긴 화면에서야말로 그만둘 이유가 크다.** 이 화면을 벗어나는 것으로는
    작업이 멈추지 않는다.
  */
  it('상한 초과 화면에도 그만두기가 있다', () => {
    const html = render({ phase: 'exceeded', onCancel: () => undefined })

    expect(html).toContain(messages.aiPlan.jobCancel)
    expect(html).toContain(messages.aiPlan.jobExceededAction)
  })

  it('취소 요청이 실패하면 진행 표시를 유지한 채 이유를 말한다', () => {
    const html = render({ onCancel: () => undefined, cancelFailed: true })

    expect(html).toContain(messages.aiPlan.jobCancelFailed)
    // 작업은 계속 돌고 있다 — 진행 표시를 걷지 않는다
    expect(html).toContain(SERVER_DESCRIPTION)
  })
})

describe('AiPlanProgress — 경과 시간 (#710)', () => {
  /*
    **`4 / 4단계` 하나로는 기다리는 구간에서 화면이 아무 말도 하지 않는다.** 네 단계 중
    `DRAFTING`(LLM 호출)이 전체의 90% 이상이라 사람이 보는 거의 모든 시간이 마지막 한
    칸이고, 그 동안 숫자가 멈춰 있다.
  */
  it('경과 시간과 예상 시간을 함께 말한다', () => {
    const html = render({ elapsedMs: 72_000 })

    expect(html).toContain(elapsedLine('1분 12초'))
    expect(html).toContain('1~2분')
  })

  it('값을 받지 못하면 그 줄이 없다', () => {
    expect(render()).not.toContain('지남')
  })

  /*
    **1초마다 바뀌는 값이라 낭독에서 빼야 한다.** 진행 화면에서는 스크린리더가 매 초 읽고
    바뀐 단계 이름이 그 소음에 묻힌다. 값을 담은 요소 자체가 `aria-hidden` 이어야 한다.
  */
  it('경과 시간을 낭독하지 않는다', () => {
    const html = render({ elapsedMs: 72_000, stepProgress: { order: 4, total: 4 } })

    expect(html).toMatch(/<p aria-hidden="true"[^>]*>1분 12초 지남/)
  })

  it('상한 초과 화면에서도 얼마나 기다렸는지 말한다', () => {
    expect(render({ phase: 'exceeded', elapsedMs: 330_000 })).toContain('5분 30초')
  })
})

/*
  **시계는 하나다** (#1431). #1176 은 단계 경과를 이름 옆(`일정 구성 · 1분 6초째`)에, 전체 경과를 아래
  (`1분 8초 지남`)에 두었다 — 마지막 단계가 전체의 90% 이상이라 두 값이 거의 같은데 2초씩 어긋나
  시계가 둘인 화면이 됐다. 이제 아래 한 줄만 서고, 값은 둘 중 큰 쪽이다(`waitElapsedMs`).
*/
describe('AiPlanProgress — 경과 시계 하나 (#1057 → #1176 → #1431)', () => {
  const DRAFTING = { code: 'DRAFTING', name: '일정 구성', description: '일정을 구성합니다.' }

  /** 경과를 말하는 줄 — 시계가 둘이면 둘이 잡힌다 */
  function captionLines(html: string): string[] {
    return [...html.matchAll(/<p[^>]*>([^<]*지남[^<]*)<\/p>/g)].map((match) => match[1] ?? '')
  }

  it('단계 이름 옆에 경과가 붙지 않고, 경과는 한 줄이다', () => {
    const html = render({
      elapsedMs: 68_000,
      stepElapsedMs: 66_000,
      step: DRAFTING,
      stepProgress: { order: 4, total: 4 },
    })

    expect(html).not.toContain('초째')
    expect(html).toMatch(new RegExp(`<p[^>]*>${DRAFTING.name}</p>`))
    expect(captionLines(html)).toEqual([elapsedLine('1분 8초')])
  })

  /* 새로고침 직후 — 구독 경과는 0 부터, 단계 경과는 서버 시각이라 이어진다 */
  it('단계 경과가 더 크면 그 값을 쓴다 — 새로고침해도 0 으로 돌아가지 않는다', () => {
    const html = render({
      elapsedMs: 3_000,
      stepElapsedMs: 66_000,
      step: DRAFTING,
      stepProgress: { order: 4, total: 4 },
    })

    expect(captionLines(html)).toEqual([elapsedLine('1분 6초')])
  })

  it.each([
    ['값이 없으면', undefined],
    ['null 이면', null],
  ])('단계 경과 %s 구독 경과다', (_, stepElapsedMs) => {
    // 생략은 키를 빼서 만든다 (`exactOptionalPropertyTypes`)
    const html = render(
      stepElapsedMs === undefined ? { elapsedMs: 72_000 } : { elapsedMs: 72_000, stepElapsedMs },
    )

    expect(captionLines(html)).toEqual([elapsedLine('1분 12초')])
  })

  it('구독 경과를 받지 못하면 그 줄이 없다', () => {
    const html = render({ stepElapsedMs: 45_000 })

    expect(html).not.toContain('초째')
    expect(html).not.toContain('지남')
  })

  it('상한 초과 화면도 한 줄이다', () => {
    const html = render({ phase: 'exceeded', elapsedMs: 330_000, stepElapsedMs: 320_000 })

    expect(captionLines(html)).toEqual([elapsedLine('5분 30초')])
    expect(html).not.toContain('이 단계')
  })
})

describe('AiPlanProgress — 단계 눈금 (#710)', () => {
  /*
    **칸 수는 서버가 준 `total` 이다.** 상수로 박으면 백엔드가 단계를 늘릴 때 눈금과
    `n / m단계` 가 어긋난다 — 같은 값을 두 번 적지 않는다는 규칙(#250)이 눈금에도 적용된다.
  */
  it('총 단계 수만큼 칸을 그린다', () => {
    const five = render({ stepProgress: { order: 2, total: 5 } })
    const four = render({ stepProgress: { order: 2, total: 4 } })

    expect(count(five, 'h-1 flex-1')).toBe(5)
    expect(count(four, 'h-1 flex-1')).toBe(4)
  })

  /*
    **지나간 칸과 지금 칸이 갈려야 마지막 칸이 "끝났는데 멈췄다" 로 읽히지 않는다.**
    앞의 셋이 채워져 있으면 "마지막 하나를 하고 있다" 가 된다.
  */
  it('지나간 칸·지금 칸·남은 칸을 구분한다', () => {
    const html = render({ stepProgress: { order: 4, total: 4 } })

    expect(count(html, 'h-1 flex-1 bg-brand-500"')).toBe(3)
    expect(count(html, 'animate-pulse')).toBe(1)
    expect(count(html, 'h-1 flex-1 bg-border"')).toBe(0)
  })

  it('첫 단계에서는 채운 칸이 없다', () => {
    const html = render({ stepProgress: { order: 1, total: 4 } })

    expect(count(html, 'h-1 flex-1 bg-brand-500"')).toBe(0)
    expect(count(html, 'h-1 flex-1 bg-border"')).toBe(3)
  })

  /* 단계가 없으면 눈금도 없다 — `PENDING` 에서 0칸을 그리면 시작한 것으로 보인다 */
  it('단계 값이 없으면 눈금을 그리지 않는다', () => {
    expect(count(render(), 'data-step-bar')).toBe(0)
  })

  /*
    **스켈레톤을 걷었다.** 완료되면 `bare` 로 빠져 전혀 다른 카드 여럿이 뜨므로 "이 모양이
    곧 온다" 는 약속이 애초에 참이 아니었고, `prefers-reduced-motion` 에서는 정지한 회색
    덩어리였다.
  */
  it('초안 자리를 흉내 내는 스켈레톤이 없다', () => {
    expect(render({ stepProgress: { order: 4, total: 4 } })).not.toContain('h-16 w-full')
  })
})

describe('AiPlanProgress — 조건 블록 (#710)', () => {
  const SUMMARY = '2026-09-18 (금) – 09-20 (일) · 몽'

  /* 기다리는 동안이야말로 "지금 뭘 만들고 있나" 가 궁금하다 */
  it('무엇을 만들고 있는지 보여 준다', () => {
    const html = render({ conditionSummary: SUMMARY })

    expect(html).toContain(messages.aiPlan.jobConditionLabel)
    expect(html).toContain(SUMMARY)
  })

  /* 다른 기기에서 같은 주소를 열면 실제로 이 상태가 된다 (명세 S5 함정 1) */
  it('조건을 잃으면 라벨째 그리지 않는다', () => {
    expect(render()).not.toContain(messages.aiPlan.jobConditionLabel)
  })

  /* 작업 조회 응답에 요청 문구가 있으면 조건 아래에 함께 선다 (#1431) */
  it('요청 문구를 조건 아래에 보여 준다', () => {
    const html = render({ conditionSummary: SUMMARY, requestNote: '바다 산책 위주로' })

    expect(html).toContain(messages.aiPlan.jobConditionNote.replace('{note}', '바다 산책 위주로'))
    expect(html.indexOf(SUMMARY)).toBeLessThan(html.indexOf('바다 산책 위주로'))
  })

  it('상한 초과 화면에도 요청 문구가 선다', () => {
    const html = render({
      phase: 'exceeded',
      conditionSummary: SUMMARY,
      requestNote: '바다 산책 위주로',
    })

    expect(html).toContain('바다 산책 위주로')
  })

  /* 응답에 없으면 지어내지 않는다 — "요청 없음" 같은 빈 줄도 없다 */
  it('요청 문구가 없으면 그 줄이 없다', () => {
    const html = render({ conditionSummary: SUMMARY })

    expect(html).not.toContain(messages.aiPlan.jobConditionNote.split('{note}')[0] ?? '')
  })
})

describe('AiPlanProgress — 캐릭터 (DESIGN.md §0-5)', () => {
  const dogs = (html: string) => html.match(/<img [^>]*data-dog="[^"]*"[^>]*>/g) ?? []

  it.each([
    ['normal', 'walk'],
    ['slow', 'walk'],
    ['exceeded', 'sit'],
  ] as const)('%s 국면에는 %s 자세 한 마리가 장식으로 선다', (phase, pose) => {
    const tags = dogs(render({ phase }))

    expect(tags).toHaveLength(1)
    expect(tags[0]).toContain(`data-dog="${pose}"`)
    expect(tags[0]).toContain('alt=""')
  })

  /* 낭독 영역에 그림을 들이지 않는다 */
  it('낭독 영역(role=status) 밖이다', () => {
    const html = render({ stepProgress: { order: 2, total: 4 } })
    const start = html.indexOf('role="status"')

    expect(start).toBeGreaterThan(-1)
    expect(html.indexOf('data-dog')).toBeGreaterThan(-1)
    expect(html.indexOf('data-dog')).toBeLessThan(start)
  })

  it('화면 제목이 h1 하나다', () => {
    for (const phase of ['normal', 'exceeded'] as const) {
      expect(count(render({ phase }), '<h1')).toBe(1)
    }
  })
})
