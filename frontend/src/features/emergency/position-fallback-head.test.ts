import { type ComponentProps, createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  canRetryPosition,
  PositionFallbackHead,
  positionFallbackText,
} from '@/features/emergency/position-fallback-head'
import { messages } from '@/lib/messages'

type Props = ComponentProps<typeof PositionFallbackHead>

function render(overrides: Partial<Props> = {}) {
  const props: Props = {
    reason: 'denied',
    regionCode: null,
    onLocate: () => undefined,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(PositionFallbackHead, props))
}

/** 안내 문장 — `role="status"` 한 문단 */
function status(markup: string): string {
  const match = /<p role="status"[^>]*>([^<]*)<\/p>/.exec(markup)
  expect(match).not.toBeNull()
  return match![1]!
}

describe('PositionFallbackHead — 위치를 못 쓰는 사람에게 주는 손잡이 (#639)', () => {
  it('reason 이 null 이면 아무것도 그리지 않는다 — granted · 확인 중', () => {
    expect(render({ reason: null })).toBe('')
  })

  it('denied 는 왜 폴백인지 · 다시 찾는 버튼 · 권한 안내를 준다', () => {
    const markup = render({ reason: 'denied' })

    expect(status(markup)).toContain(positionFallbackText('denied', null))
    expect(status(markup)).toContain(messages.emergency.regionPickHintDenied)
    /* 급한 행동이 둘이면 무엇을 누를지 고르게 만든다 — 버튼은 하나다 */
    expect(markup.match(/<button/g)?.length).toBe(1)
    expect(markup).toContain(messages.emergency.locateCta)
  })

  it('timeout 에도 버튼이 있다 — 잠시 뒤 다시 누르면 답이 달라진다', () => {
    const markup = render({ reason: 'timeout' })

    expect(status(markup)).toContain(positionFallbackText('timeout', null))
    expect(markup).toContain(messages.emergency.locateCta)
    /* 권한 안내는 `denied` 전용이다 — 타임아웃에 띄우면 엉뚱한 설정을 뒤진다 */
    expect(markup).not.toContain(messages.emergency.regionPickHintDenied)
    expect(markup).toContain(messages.emergency.regionPickHint)
  })

  it('거부 갈래에서도 안내는 한 문단이다', () => {
    const markup = render({ reason: 'denied' })

    expect(markup.match(/<p /g)?.length).toBe(1)
    expect(markup).not.toContain(messages.emergency.regionPickHint)
  })

  it('합친 한 줄이 설정 경로와 지역 대안을 모두 말한다', () => {
    const hint = messages.emergency.regionPickHintDenied

    expect(hint).toContain('설정')
    expect(hint).toContain('지역')
  })

  it('unsupported · outside 는 눌러도 답이 같아 버튼 없이 안내만 준다', () => {
    for (const reason of ['unsupported', 'outside'] as const) {
      const markup = render({ reason })

      expect(canRetryPosition(reason)).toBe(false)
      expect(markup).not.toContain('<button')
      expect(status(markup)).toContain(positionFallbackText(reason, null))
      expect(status(markup)).toContain(messages.emergency.regionPickHint)
    }
  })

  it('제주 밖은 권한 문제로 읽히지 않는다 — 위치는 이미 정확히 받았다', () => {
    expect(status(render({ reason: 'outside' }))).not.toContain('권한')
  })

  it('지역을 골랐으면 안내가 그 지역을 말하고 자리표시자가 남지 않는다', () => {
    const text = positionFallbackText('denied', 'SEOGWIPO')

    expect(text).toContain(messages.emergency.regionLabel.SEOGWIPO)
    expect(text).not.toContain('{where}')
    expect(status(render({ regionCode: 'SEOGWIPO' }))).toContain(text)
  })

  /* 급할 때 누르는 버튼이라 44px 이상이다 (DESIGN.md §7) */
  it('다시 찾는 버튼이 44px 이상이고 전폭이다', () => {
    const tag = /<button[^>]*>/.exec(render({ reason: 'denied' }))?.[0] ?? ''

    expect(tag).toMatch(/\bh-(11|12|13|14)\b/)
    expect(tag).toContain('w-full')
  })
})
