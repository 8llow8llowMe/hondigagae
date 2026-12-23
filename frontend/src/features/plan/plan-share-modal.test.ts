import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlanShareContent, type PlanShareContentProps } from '@/features/plan/plan-share-modal'
import { messages } from '@/lib/messages'

/**
 * 발급 모달 본문의 네 갈래 (#628).
 *
 * **가장 중요한 것은 `idle` 이 오류가 아니라는 것**이다. 서버는 "한 번도 발급하지
 * 않았다" 를 200 + `dataBody: null` 로 답하는데(#979 — 예전에는 `PLAN_023` 404), 그것을
 * 오류 갈래로 그리면 **처음 공유하는 사람이 전부 오류 화면을 본다.**
 */
function render(overrides: Partial<PlanShareContentProps> = {}): string {
  const props: PlanShareContentProps = {
    state: 'idle',
    errorMessage: null,
    announce: 'live',
    url: null,
    expiry: null,
    issuing: false,
    copied: false,
    copyFailed: false,
    onRetry: () => undefined,
    onIssue: () => undefined,
    onCopy: () => undefined,
    onRevoke: () => undefined,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(PlanShareContent, props))
}

describe('공유 모달 — 아직 공유 중이 아닐 때', () => {
  it('링크 만들기만 보인다 — 폐기할 것이 없다', () => {
    const html = render()

    expect(html).toContain(messages.plan.shareIssueAction)
    expect(html).not.toContain(messages.plan.shareRevokeAction)
  })

  it('404 를 오류로 그리지 않는다 — 처음 공유하는 사람이 보는 화면이다', () => {
    const html = render()

    expect(html).not.toContain(messages.plan.shareLoadErrorTitle)
    expect(html).not.toContain(messages.common.retry)
  })
})

describe('공유 모달 — 공유 중일 때', () => {
  const shared = {
    state: 'shared' as const,
    url: 'https://hondigagae.com/shared-plans/abc123',
    expiry: '2026년 10월 18일까지 볼 수 있어요',
  }

  it('주소와 복사·폐기를 함께 보여준다', () => {
    const html = render(shared)

    expect(html).toContain('https://hondigagae.com/shared-plans/abc123')
    expect(html).toContain(messages.plan.shareCopyAction)
    expect(html).toContain(messages.plan.shareRevokeAction)
  })

  it('만료일을 말한다', () => {
    expect(render(shared)).toContain('2026년 10월 18일까지 볼 수 있어요')
  })

  /*
    `disabled` 는 포커스가 잡히지 않아 복사 버튼이 실패했을 때 **수동 복사까지 막힌다.**
    이 화면에서 유일한 탈출구라 `readOnly` 여야 한다.
  */
  it('주소 입력이 readOnly 이고 disabled 가 아니다', () => {
    const html = render(shared)

    expect(html).toContain('readOnly=""')
    expect(html).not.toContain('<input disabled')
  })

  it('복사 실패를 조용히 넘기지 않는다', () => {
    expect(render({ ...shared, copyFailed: true })).toContain(messages.plan.shareCopyError)
  })

  it('복사 성공을 스크린리더에도 알린다 — 버튼 라벨만 바꾸면 말하지 않는다', () => {
    const html = render({ ...shared, copied: true })

    expect(html).toContain('aria-live="polite"')
    expect(html).toContain(messages.plan.shareCopiedLabel)
  })

  /*
    **`disabled` 라는 낱말로 세지 않는다** — 버튼의 class 에 `disabled:opacity-50` 이
    늘 들어 있어 어떤 상태든 통과한다. 속성으로 봐야 한다.
  */
  it('origin 을 아직 못 읽었으면 복사를 잠근다 — 빈 주소를 복사시키지 않는다', () => {
    expect(render({ ...shared, url: null })).toContain('disabled=""')
    expect(render(shared)).not.toContain('disabled=""')
  })
})

describe('공유 모달 — 불러오기 실패', () => {
  /* #1159 — 예전에는 "잠시 후 다시 시도해 주세요." 만 있고 버튼이 없어 모달을 닫았다 열어야 했다 */
  it('5xx · 무응답은 일시 장애로 말하고 다시 시도를 둔다', () => {
    const html = render({ state: 'unavailable' })

    expect(html).toContain(messages.plan.shareLoadErrorTitle)
    expect(html).toContain(messages.common.temporaryErrorDescription)
    expect(html).toContain(`>${messages.common.retry}</button>`)
    expect(html).not.toContain(messages.plan.shareIssueAction)
  })

  it('일시 장애 제목은 모달 제목(h2) 아래 h3 이다', () => {
    expect(render({ state: 'unavailable' })).toMatch(
      new RegExp(`<h3[^>]*>${messages.plan.shareLoadErrorTitle}</h3>`),
    )
  })

  /*
    낭독 경로는 하나만 (form-guide.md §8, #1102). 처음 실패는 포커스가 `닫기` 에 있어 `alert` 로,
    재시도 뒤에는 포커스가 상자로 오므로 역할을 뗀다 — 둘 다 두면 같은 문구를 두 번 읽는다.
  */
  it('처음 실패는 role="alert" 로, 재시도 뒤에는 포커스로 읽힌다', () => {
    const live = render({ state: 'unavailable', announce: 'live' })
    const focus = render({ state: 'unavailable', announce: 'focus' })

    expect(live).toContain('role="alert"')
    expect(focus).not.toContain('role="alert"')
    // 재시도 결과의 포커스 대상 — 버튼이 아니라 상자다(오프라인이면 버튼이 걷힌다)
    const box = /<div[^>]*data-share-temporary-error=""[^>]*>/.exec(focus)?.[0] ?? ''
    expect(box).toContain('tabindex="-1"')
  })

  /*
    일정이 없는 404 `PLAN_001` 은 이제 오류 갈래로 온다(#979). "링크 만들기" 를 그리면
    없는 일정에 발급을 시도하게 되고, 일시 장애 문구를 쓰면 재시도할 것이 없는데 권한다.
  */
  it('404 는 서버 문구를 그대로 보이고 링크 만들기를 그리지 않는다', () => {
    const html = render({ state: 'error', errorMessage: '존재하지 않는 여행 일정입니다.' })

    expect(html).toContain('존재하지 않는 여행 일정입니다.')
    expect(html).not.toContain(messages.plan.shareLoadErrorTitle)
    expect(html).not.toContain(messages.plan.shareIssueAction)
  })

  it('404 에는 다시 시도를 두지 않는다 — 다시 불러도 결과가 같다', () => {
    const html = render({ state: 'error', errorMessage: '존재하지 않는 여행 일정입니다.' })

    expect(html).not.toContain(messages.common.retry)
  })
})

/*
 **모바일 공유 시트** (#1183). 복사만 있으면 메신저로 옮기는 단계를 사용자가 직접 해야 했다.
 */
describe('공유 모달 — 기기 공유 시트 (#1183)', () => {
  const shared = { state: 'shared' as const, url: 'https://hondigagae.com/shared-plans/abc' }

  it('시트가 있으면 공유하기가 주 버튼이고 복사는 보조 버튼이다', () => {
    const html = render({ ...shared, onShare: () => undefined })
    const tagOf = (label: string) => new RegExp(`<button [^>]*>${label}</button>`).exec(html)?.[0]

    expect(tagOf(messages.plan.shareNativeAction)).toContain('bg-fg ')
    expect(tagOf(messages.plan.shareCopyAction)).toContain('bg-band')
  })

  it('시트가 없으면 지금처럼 복사만 선다', () => {
    const html = render({ ...shared, onShare: null })

    expect(html).not.toContain(messages.plan.shareNativeAction)
    expect(html).toContain(messages.plan.shareCopyAction)
  })

  it('취소가 아닌 실패만 말한다 — 복사로 보낸다', () => {
    expect(render({ ...shared, shareFailed: true })).toContain(messages.plan.shareNativeError)
    expect(render({ ...shared, shareFailed: false })).not.toContain(messages.plan.shareNativeError)
  })
})
