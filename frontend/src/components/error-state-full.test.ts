import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { ErrorStateView } from '@/components/error-state'
import { messages } from '@/lib/messages'

const render = (offline = false, full = true) =>
  renderToStaticMarkup(
    createElement(ErrorStateView, {
      full,
      inset: 'card',
      title: '불러오지 못했어요',
      description: '잠시 후 다시 시도해 주세요.',
      onRetry: () => undefined,
      offline,
    }),
  )

describe('ErrorState full — 화면 전체가 실패한 자리', () => {
  it('강아지와 다시 시도, 홈으로를 함께 낸다', () => {
    const markup = render()

    expect(markup).toContain('data-character="sitLookup"')
    expect(markup).toContain(messages.common.retry)
    expect(markup).toMatch(/<a[^>]*href="\/"/)
  })

  it('오프라인이면 다시 시도를 빼고 연결 안내를 말한다', () => {
    const markup = render(true)

    expect(markup).toContain(messages.common.offlineTitle)
    expect(markup).not.toContain('<button')
  })

  it('구획 하나만 실패하면 강아지를 세우지 않는다', () => {
    expect(render(false, false)).not.toContain('data-character')
  })
})
