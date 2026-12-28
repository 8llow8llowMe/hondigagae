import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlanItemRow, type PlanItemVisit } from '@/features/plan/plan-item-row'
import { messages } from '@/lib/messages'
import type { PlanItemRowModel } from '@/lib/plan/detail'
import {
  planDetail,
  planItem,
  planItemPlace,
  planItemWalkCourse,
  planItemWalkSafety,
} from '@/test/fixtures/plan'
import type { PlanItemPlace, PlanItemWalkSafetyItem } from '@/types/plan'

/**
 * 일정 항목 행의 메타 줄 — 이슈 #112.
 *
 * 거리 줄은 `plan-detail.test.ts` 가 값으로 검증한다. 여기서 보는 것은 **항목이 들고 온
 * `place` 요약이 메타 줄로 옮겨지는 방식**이다 (#86·#115) — 특히 `indoor` 가 `null` 일 때
 * "야외" 로 단정하지 않는지.
 */
function render(place: PlanItemPlace | null) {
  const model: PlanItemRowModel = {
    item: { ...planDetail.items[0]!, place },
    distanceMeters: null,
    distanceKind: null,
  }

  return renderToStaticMarkup(createElement(PlanItemRow, { model }))
}

describe('PlanItemRow — 메타 줄 (#112)', () => {
  it('주소와 실내 여부를 한 줄로 붙인다 (명세 D2)', () => {
    expect(render(planItemPlace())).toContain(`제주시 한림읍, ${messages.place.rowIndoor}`)
  })

  it('야외면 야외라고 쓴다', () => {
    expect(render(planItemPlace({ indoor: false }))).toContain(
      `제주시 한림읍, ${messages.place.rowOutdoor}`,
    )
  })

  it('실내 여부를 모르면 낱말만 빠지고 주소는 남는다 — 야외라고 단정하지 않는다', () => {
    const markup = render(planItemPlace({ indoor: null }))

    expect(markup).toContain('제주시 한림읍')
    expect(markup).not.toContain(messages.place.rowOutdoor)
  })

  it('실내 여부만 있고 주소가 없으면 낱말만 남는다 — 빈 구분자를 남기지 않는다', () => {
    const markup = render(planItemPlace({ addr1: null }))

    expect(markup).toContain(messages.place.rowIndoor)
    expect(markup).not.toContain(`, ${messages.place.rowIndoor}`)
  })

  it('place 가 통째로 비어도 행을 지우지 않는다 — 일정 자료는 우리 DB 고 장소는 다른 서비스다', () => {
    const markup = render(null)

    expect(markup).toContain(planDetail.items[0]!.title)
  })

  it('미확인 배지를 만들지 않는다 — 여기에는 실내 필터가 없어 설명할 자리가 없다', () => {
    const markup = render(planItemPlace({ indoor: null }))

    expect(markup).not.toContain(messages.place.rowIndoorUnknown)
  })
})

/**
 * 방문 체크 토글 — 이슈 #124.
 *
 * `visit` 를 넘기지 않으면 토글이 아예 없다는 것까지 본다. 기간 밖 고아 항목 섹션이
 * 그 경로다 — 어느 일자에도 속하지 않는 항목에 '다녀옴' 을 두면 무엇을 다녀왔다는
 * 것인지 말할 수 없다.
 */
function renderWithVisit({ visited = false, visit }: { visited?: boolean; visit?: PlanItemVisit }) {
  const model: PlanItemRowModel = {
    item: { ...planDetail.items[0]!, visited },
    distanceMeters: null,
    distanceKind: null,
  }

  return renderToStaticMarkup(
    createElement(PlanItemRow, visit === undefined ? { model } : { model, visit }),
  )
}

const idleVisit: PlanItemVisit = {
  pending: false,
  error: null,
  onToggle: () => undefined,
  // 기본은 여행 중·지난 일정이다 — 낱말이 서는 갈래 (#732)
  compact: false,
  // 기본은 표시할 수 있는 날이다 — 시작일 전 갈래(#983)는 테스트가 따로 끈다
  canMark: true,
}

describe('PlanItemRow — 방문 체크 토글 (#124)', () => {
  it('visit 를 넘기지 않으면 토글이 없다 — 기간 밖 항목 섹션의 경로다', () => {
    const markup = renderWithVisit({})

    expect(markup).not.toContain(messages.plan.visitAction)
    expect(markup).not.toContain('aria-pressed')
  })

  it('체크되지 않은 항목은 aria-pressed=false 이고 이름이 "표시" 다', () => {
    const markup = renderWithVisit({ visited: false, visit: idleVisit })

    expect(markup).toContain('aria-pressed="false"')
    expect(markup).toContain(`aria-label="${messages.plan.visitAction}"`)
  })

  it('체크된 항목은 aria-pressed=true 이고 이름이 "해제" 다 — 누르면 일어날 일을 말한다', () => {
    const markup = renderWithVisit({ visited: true, visit: idleVisit })

    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain(`aria-label="${messages.plan.visitedAction}"`)
  })

  /*
    버튼은 글자 없는 동그라미다. 상태는 `aria-pressed` · 접근 이름이 말하고, 눈에는 면의
    반전(밝은 면 ↔ 먹색 면)으로 갈린다 — 색상 차이가 아니라 밝기 차이다.
  */
  function toggleTag(markup: string): string {
    const at = markup.indexOf('aria-pressed=')
    const start = markup.lastIndexOf('<button', at)
    return markup.slice(start, markup.indexOf('</button>', at))
  }

  it('안 간 행은 밝은 면이고 다녀온 행은 먹색으로 찬다', () => {
    const before = toggleTag(renderWithVisit({ visited: false, visit: idleVisit }))
    const after = toggleTag(renderWithVisit({ visited: true, visit: idleVisit }))

    expect(before).toContain('bg-band')
    expect(before).not.toMatch(/bg-fg[ "]/)
    expect(after).toMatch(/bg-fg text-fg-inverse/)
  })

  it('토글은 44px 이상 누르는 자리를 갖는다', () => {
    expect(toggleTag(renderWithVisit({ visit: idleVisit }))).toContain('size-11.5')
  })

  it('저장 중에는 aria-busy 이고 다시 눌리지 않는다', () => {
    const tag = toggleTag(renderWithVisit({ visit: { ...idleVisit, pending: true } }))

    expect(tag).toContain('aria-busy="true"')
    expect(tag).toContain('disabled=""')
  })

  /*
    **시작일 전(D-1 이전)에는 다녀옴으로 새로 표시할 수 없다** (#983). 서버가 `visited: true` 를
    `PLAN_027` 400 으로 거절한다 — 거절할 토글을 두지 않는다. **해제는 언제나 받으므로** 이미
    체크된 행(옛 데이터·기간 이동)은 체크 상태와 해제 토글을 그대로 보여 준다.
  */
  const beforeStartVisit: PlanItemVisit = { ...idleVisit, compact: true, canMark: false }

  it('출발 전날(D-1)의 미체크 행에는 토글이 없다 — 서버가 PLAN_027 로 거절한다', () => {
    const markup = renderWithVisit({ visited: false, visit: beforeStartVisit })

    expect(markup).not.toContain('<button')
    expect(markup).not.toContain('aria-pressed')
    expect(markup).not.toContain(messages.plan.visitAction)
    // 행 자체는 그대로다
    expect(markup).toContain(planDetail.items[0]!.title)
  })

  it('출발 전날이어도 체크된 행은 해제 토글이 선다 — 해제는 언제나 받는다', () => {
    const markup = renderWithVisit({ visited: true, visit: beforeStartVisit })

    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain(`aria-label="${messages.plan.visitedAction}"`)
  })

  it('출발 당일(D-DAY)의 미체크 행은 체크 아이콘 토글이다 — #732 의 접기 그대로다', () => {
    const markup = renderWithVisit({
      visited: false,
      visit: { ...idleVisit, compact: true, canMark: true },
    })

    expect(markup).toContain('aria-pressed="false"')
    expect(markup).toContain(`aria-label="${messages.plan.visitAction}"`)
  })

  it('토글이 없어도 이 행의 실패 문구는 남는다 — 서버 PLAN_027 문구를 그대로 보여 준다', () => {
    const message = '여행 시작일 전에는 다녀옴으로 표시할 수 없습니다.'
    const markup = renderWithVisit({
      visited: false,
      visit: { ...beforeStartVisit, error: { message, retriable: false } },
    })

    expect(markup).toContain('role="alert"')
    expect(markup).toContain(message)
  })

  it('저장 중이면 그 행의 토글만 잠기고 aria-busy 가 붙는다', () => {
    const markup = renderWithVisit({ visit: { ...idleVisit, pending: true } })

    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('disabled')
  })

  it('실패는 토스트가 아니라 이 행에 남는다 — role=alert 로 알린다', () => {
    const markup = renderWithVisit({
      visit: {
        ...idleVisit,
        error: { message: messages.plan.visitErrorDescription, retriable: true },
      },
    })

    expect(markup).toContain('role="alert"')
    expect(markup).toContain(messages.plan.visitErrorDescription)
  })

  /*
    **문구로 세지 않는다.** 실패 문장 자체가 "다시 시도해 주세요" 를 품고 있어
    `messages.common.retry` 를 substring 으로 찾으면 항상 걸린다. 버튼 개수로 본다 —
    행에 있는 버튼은 토글 하나뿐이어야 한다.
  */
  function buttonCount(markup: string): number {
    return markup.split('<button').length - 1
  }

  it('실패해도 재시도 버튼을 따로 두지 않는다 — 같은 토글을 다시 누르는 것이 재시도다', () => {
    const markup = renderWithVisit({
      visit: {
        ...idleVisit,
        error: { message: messages.plan.visitErrorDescription, retriable: true },
      },
    })

    expect(buttonCount(markup)).toBe(1)
  })

  it('4xx 는 새로고침을 안내하고, 그때도 버튼이 늘지 않는다', () => {
    const markup = renderWithVisit({
      visit: { ...idleVisit, error: { message: messages.plan.visitStaleError, retriable: false } },
    })

    expect(markup).toContain(messages.plan.visitStaleError)
    expect(buttonCount(markup)).toBe(1)
  })
})

/**
 * 항목 시작 시각 — 이슈 #623 · 명세 D14-2 · D14-3 · D14-7.
 *
 * **D8-9 를 뒤집는다.** 아트보드 헤더 주석 "시간 없음" 은 예시 일정에 값이 없었다는
 * 사실이지 표시 금지가 아니다 — 이탈 근거는 `plan-item-row.tsx` 문서 주석에 있다.
 */
function renderWithStartTime(startTime: string | null) {
  const model: PlanItemRowModel = {
    item: { ...planDetail.items[0]!, startTime },
    distanceMeters: null,
    distanceKind: null,
  }

  return renderToStaticMarkup(createElement(PlanItemRow, { model }))
}

describe('PlanItemRow — 시작 시각 (#623)', () => {
  it('시각이 있으면 정규화된 HH:mm 을 <time> 으로 그린다', () => {
    const markup = renderWithStartTime('10:30:00')

    // React 서버 렌더 출력은 `dateTime` (camelCase) 그대로다 — 실제 DOM에서는
    // 브라우저가 `datetime` 으로 정규화한다
    expect(markup).toContain('<time dateTime="10:30"')
    expect(markup).toContain(messages.plan.startTimeSrLabel)
  })

  it('null 이면 시각 줄이 없다 — 지어내지 않는다', () => {
    const markup = renderWithStartTime(null)

    expect(markup).not.toContain('<time')
    expect(markup).not.toContain(messages.plan.startTimeSrLabel)
  })

  it('형식이 어긋난 값도 시각 줄을 그리지 않는다', () => {
    const markup = renderWithStartTime('오전 10시')

    expect(markup).not.toContain('<time')
  })

  it('시각 줄이 제목보다 앞이다 — 제목 위 캡션이다', () => {
    const markup = renderWithStartTime('10:30:00')
    const title = planDetail.items[0]!.title

    expect(markup.indexOf('10:30')).toBeLessThan(markup.indexOf(title))
  })

  it('메타 줄을 밀어내지 않는다 — 주소가 여전히 나온다', () => {
    const model: PlanItemRowModel = {
      item: { ...planDetail.items[0]!, startTime: '10:30:00', place: planItemPlace() },
      distanceMeters: null,
      distanceKind: null,
    }
    const markup = renderToStaticMarkup(createElement(PlanItemRow, { model }))

    expect(markup).toContain('제주시 한림읍')
  })
})

/**
 * 항목 산책 위험도 — 이슈 #625 · 명세 D15-5 · D15-9.
 *
 * **시각이 있어야 이 자리가 성립한다** (D14-4) — `walkSafety` 를 넘겨도 `startTime` 이
 * 없으면 줄 자체가 없다. 기본 항목의 `startTime` 은 `null` 이라(fixtures/plan.ts)
 * 여기서는 매번 `10:30:00` 으로 덮어쓴다.
 */
function renderWithWalkSafety(walkSafety: PlanItemWalkSafetyItem | undefined) {
  const model: PlanItemRowModel = {
    item: { ...planDetail.items[0]!, startTime: '10:30:00' },
    distanceMeters: null,
    distanceKind: null,
  }

  return renderToStaticMarkup(createElement(PlanItemRow, { model, walkSafety }))
}

describe('PlanItemRow — 항목 산책 위험도 (#625)', () => {
  it('정상 등급은 축 라벨과 함께 한 덩어리로 읽힌다 — 산책 주의', () => {
    const markup = renderWithWalkSafety(
      planItemWalkSafety({
        planItemId: 'i-1',
        walkSafetyLevel: {
          code: 'CAUTION',
          name: '주의',
          description: null,
          scoreDescription: null,
        },
      }),
    )

    // 라벨은 자기 <span> 이라 태그를 걷어낸 텍스트로 "한 덩어리" 를 확인한다 (metric.test.ts 와 같은 방식)
    expect(markup.replace(/<[^>]*>/g, '')).toContain('산책 주의')
  })

  it('정상 등급에는 체감온도가 함께 선다 — 최고 체감온도가 아니다', () => {
    const markup = renderWithWalkSafety(
      planItemWalkSafety({ planItemId: 'i-1', feelsLikeCelsius: 33.5 }),
    )

    expect(markup).toContain(`${messages.plan.walkSafetyFeelsLikeLabel} 33.5℃`)
    expect(markup).not.toContain('최고 체감온도')
  })

  /*
    #1067 — 시각·배지 뒤에 이어 붙는 한 값이라 **혼자 서는 값**이다. 항목 사이에 칸을 맞춘
    열이 없어 `.0` 이 자릿수를 맞춰 주지 않는다.
  */
  it('체감온도가 정수면 소수점을 뗀다', () => {
    const markup = renderWithWalkSafety(
      planItemWalkSafety({ planItemId: 'i-1', feelsLikeCelsius: 33 }),
    )

    expect(markup).toContain(`${messages.plan.walkSafetyFeelsLikeLabel} 33℃`)
    expect(markup).not.toContain('33.0')
  })

  it('시각이 없으면 산책도 체감온도도 없다 — 시각 줄 자체가 없다 (D14-3 회귀)', () => {
    const model: PlanItemRowModel = {
      item: { ...planDetail.items[0]!, startTime: null },
      distanceMeters: null,
      distanceKind: null,
    }
    const markup = renderToStaticMarkup(
      createElement(PlanItemRow, {
        model,
        walkSafety: planItemWalkSafety({ planItemId: 'i-1' }),
      }),
    )

    expect(markup).not.toContain(messages.common.metricAxisWalkSafety)
    expect(markup).not.toContain(messages.plan.walkSafetyFeelsLikeLabel)
  })

  it('PAST_DATE 는 서버 문장이 없다 — 일자 판정이 이미 한 번 말했다', () => {
    const sentence =
      '이미 지난 날짜라 예보가 남아 있지 않습니다. 이 항목의 산책 위험도는 확인할 수 없습니다.'
    const markup = renderWithWalkSafety(
      planItemWalkSafety({
        planItemId: 'i-1',
        walkSafetyLevel: null,
        unavailableReasonCode: 'PAST_DATE',
        unavailableReason: sentence,
      }),
    )

    expect(markup).not.toContain(sentence)
  })

  it('NOT_PLACE_TARGET 은 서버 문장이 없다 — WALK·MOVE 는 화면이 이미 안다', () => {
    const sentence = '좌표를 아는 장소 항목이 아니어서 산책 위험도를 붙이지 못했습니다.'
    const markup = renderWithWalkSafety(
      planItemWalkSafety({
        planItemId: 'i-1',
        placeId: null,
        walkSafetyLevel: null,
        unavailableReasonCode: 'NOT_PLACE_TARGET',
        unavailableReason: sentence,
      }),
    )

    expect(markup).not.toContain(sentence)
  })

  it('LOOKUP_FAILED 는 서버 문장이 있고 role=alert 가 아니다 — 조회 실패는 폼 오류가 아니다', () => {
    const sentence = '산책 위험도를 조회하지 못했습니다.'
    const markup = renderWithWalkSafety(
      planItemWalkSafety({
        planItemId: 'i-1',
        walkSafetyLevel: null,
        unavailableReasonCode: 'LOOKUP_FAILED',
        unavailableReason: sentence,
      }),
    )

    expect(markup).toContain(sentence)
    expect(markup).not.toContain('role="alert"')
  })

  it('등급 UNKNOWN 은 배지 없이 description 문장을 낸다', () => {
    const description = '이 시각의 예보 자료가 부족해 등급을 매기지 못했습니다.'
    const markup = renderWithWalkSafety(
      planItemWalkSafety({
        planItemId: 'i-1',
        unavailableReasonCode: null,
        unavailableReason: null,
        walkSafetyLevel: {
          code: 'UNKNOWN',
          name: '판단 근거 부족',
          description,
          scoreDescription: null,
        },
      }),
    )

    expect(markup).not.toContain('bg-metric')
    expect(markup).toContain(description)
  })

  it('DANGER 는 위험(danger) 점 배지이고 낱말로도 위험을 말한다 — 색만으로 전달하지 않는다', () => {
    const markup = renderWithWalkSafety(
      planItemWalkSafety({
        planItemId: 'i-1',
        walkSafetyLevel: {
          code: 'DANGER',
          name: '위험',
          description: null,
          scoreDescription: null,
        },
      }),
    )

    expect(markup).toContain('text-danger-700')
    expect(markup.replace(/<[^>]*>/g, '')).toContain('산책 위험')
  })

  it('위험도가 아직 안 왔으면(undefined) 배지도 문장도 없다 — 시각은 그대로다', () => {
    const markup = renderWithWalkSafety(undefined)

    expect(markup).toContain('10:30')
    expect(markup).not.toContain(messages.common.metricAxisWalkSafety)
    expect(markup).not.toContain(messages.plan.walkSafetyFeelsLikeLabel)
  })
})

/**
 * `WALK` 항목 행 — 산책 코스 요약 (#620 · 일정상세-세부명세 D12).
 */
describe('PlanItemRow — WALK 항목 (#620)', () => {
  function renderWalk(walkCourse: ReturnType<typeof planItemWalkCourse> | null) {
    const item = planItem({
      planItemId: 'w-1',
      day: 1,
      sequence: 0,
      title: '1코스 시흥-광치기',
      itemType: { code: 'WALK', name: '산책', description: null },
      targetId: '6911167100216303301',
      place: null,
      walkCourse,
    })

    const model: PlanItemRowModel = { item, distanceMeters: null, distanceKind: null }

    return renderToStaticMarkup(createElement(PlanItemRow, { model }))
  }

  /*
    회귀 — WALK 의 targetId 는 walk_course.id 라 /places/{id} 로 보내면 남의 id 로 404 를
    만든다 (`plan-item-row.tsx` 의 `isPlaceTarget` 판정, D12-3).
  */
  it('장소 링크를 만들지 않는다 — /places/ 가 없다', () => {
    const markup = renderWalk(planItemWalkCourse())

    expect(markup).not.toContain('/places/')
  })

  /** 이번 범위에서는 코스 화면으로 나가는 링크도 만들지 않는다 (D12-6 12-1) */
  it('코스 상세 링크도 만들지 않는다 — /olle/ 가 없다', () => {
    expect(renderWalk(planItemWalkCourse())).not.toContain('/olle/')
  })

  it('링크(<a) 가 아니라 div 갈래를 탄다', () => {
    expect(renderWalk(planItemWalkCourse())).not.toContain('<a')
  })

  it('유형 배지에 서버 itemType.name 을 그대로 쓴다', () => {
    expect(renderWalk(planItemWalkCourse())).toContain('산책')
  })

  it('요약이 있으면 구간명 · 거리 · 소요시간이 있다', () => {
    const markup = renderWalk(planItemWalkCourse())

    expect(markup).toContain('15.1km')
    expect(markup).toContain('4~5시간')
  })

  /** 요약이 없어도 오류로 말하지 않는다 — 저장을 막지 않아 사용자가 할 수 있는 일이 없다 (D12-4-1) */
  it('요약이 없으면 메타 줄이 없고 오류 문구도 없다', () => {
    const markup = renderWalk(null)

    expect(markup).toContain('1코스 시흥-광치기')
    expect(markup).not.toContain('조회되지')
  })

  /** 코스를 걷는 길이와 직전 항목까지의 직선거리는 다른 값이다 (D12-5) */
  it('거리 문구(직선)가 없다 — 코스 좌표로 거리를 재지 않는다', () => {
    expect(renderWalk(planItemWalkCourse())).not.toContain('직선')
  })

  /** 같은 행에 PLACE 항목을 넣어도 기존 동작이 그대로다 (회귀) */
  it('PLACE 항목은 기존 동작 그대로다', () => {
    const model: PlanItemRowModel = {
      item: planDetail.items[0]!,
      distanceMeters: null,
      distanceKind: null,
    }
    const markup = renderToStaticMarkup(createElement(PlanItemRow, { model }))

    expect(markup).toContain(planDetail.items[0]!.title)
    expect(markup).toContain(`/places/${planDetail.items[0]!.targetId}`)
  })
})

/**
 * 장소 링크의 일정 맥락 (#1429 · 장소상세-세부명세 D1-5).
 *
 * 장소 상세가 이 일정의 반려견 · 여행일로 판정하려면 링크가 일정과 일차를 실어야 한다.
 */
describe('PlanItemRow — 장소 링크의 일정 맥락 (#1429)', () => {
  const model: PlanItemRowModel = {
    item: planDetail.items[0]!,
    distanceMeters: null,
    distanceKind: null,
  }

  it('planId 를 받으면 ?plan=&day= 를 싣는다', () => {
    const markup = renderToStaticMarkup(
      createElement(PlanItemRow, { model, planId: planDetail.planId }),
    )

    expect(markup).toContain(
      `/places/${planDetail.items[0]!.targetId}?plan=${planDetail.planId}&amp;day=${planDetail.items[0]!.day}`,
    )
  })

  it('planId 가 없으면 맨 주소다 — 기간 밖 항목 섹션', () => {
    const markup = renderToStaticMarkup(createElement(PlanItemRow, { model }))

    expect(markup).toContain(`href="/places/${planDetail.items[0]!.targetId}"`)
  })
})

/**
 * 반려견 특성이 이 항목 판정에만 빠진 경우 (#717 · #758).
 *
 * **행은 일자와 어긋날 때만 말한다.** 일자 판정 자리(`PlanDayVerdict`)가 이미 기준을
 * 말하므로, 항목이 같은 말을 되풀이하면 항목 수만큼 줄이 늘면서 새 정보는 0 이다.
 * 그래서 그리는 조건이 `항목 false` 가 아니라 **`일자 true && 항목 false`** 다 —
 * 근거는 `plan-item-row.tsx` 의 `showPetConditionNote` 주석에 있다.
 */
function renderWithPetCondition(
  petConditionApplied: boolean | null,
  dayPetConditionApplied: boolean,
) {
  const model: PlanItemRowModel = {
    item: { ...planDetail.items[0]!, startTime: '10:30:00' },
    distanceMeters: null,
    distanceKind: null,
  }
  const walkSafety = planItemWalkSafety({ planItemId: 'i-1', petConditionApplied })

  return renderToStaticMarkup(
    createElement(PlanItemRow, { model, walkSafety, dayPetConditionApplied }),
  )
}

describe('PlanItemRow — 항목만 반려견 특성이 빠진 경우 (#758)', () => {
  const note = messages.plan.walkSafetyPetConditionMissing

  it('일자는 반영했는데 항목이 아니면 한 줄을 더한다 — 일자 카드가 말할 수 없는 사실이다', () => {
    expect(renderWithPetCondition(false, true)).toContain(note)
  })

  it('일자도 반영하지 못한 날은 행이 말하지 않는다 — 일자 판정이 이미 같은 말을 했다', () => {
    expect(renderWithPetCondition(false, false)).not.toContain(note)
  })

  it('항목이 반영했으면 말하지 않는다 — 일자와 어긋나지 않는다', () => {
    expect(renderWithPetCondition(true, true)).not.toContain(note)
  })

  /** `null` 은 "묻지 않았다"(판정을 못 낸 줄)이고 `false`("물어봤지만 반영 못 함")와 다른 사실이다 */
  it('항목이 null 이면 말하지 않는다 — 판정 자체가 없는 줄이라 말할 것이 없다', () => {
    expect(renderWithPetCondition(null, true)).not.toContain(note)
  })

  /** 배지가 선 정상 판정에서도 어긋남은 따로 생긴다 — 사유 문장과 배타가 아니다 */
  it('배지가 선 정상 판정에서도 나온다', () => {
    const markup = renderWithPetCondition(false, true)

    expect(markup).toContain(note)
    // 기본 픽스처는 SAFE 판정이라 배지가 선다 — 둘이 함께 있는 것이 정상이다
    expect(markup).toContain('안전')
  })
})

/* 사진 · 순번은 두지 않는다 — 순서는 시간 줄이 말하고 사진은 장소 화면에 있다 */
describe('PlanItemRow — 시간 줄', () => {
  it('장소 사진이 있어도 그리지 않고 순번 배지를 세우지 않는다', () => {
    const markup = render(planItemPlace({ firstImage: 'https://tong.visitkorea.or.kr/a.jpg' }))

    expect(markup).not.toContain('<img')
    expect(markup).not.toMatch(/<span aria-hidden="true"[^>]*>\d+<\/span>/)
    expect(markup).toContain(`>${planDetail.items[0]!.title}</a></h3>`)
  })
})
