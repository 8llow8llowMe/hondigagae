import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { HomeHero, HomeSearchLink } from '@/features/home/home-hero'
import { mockWalkTimes } from '@/lib/api/mock/insight-data'
import { messages } from '@/lib/messages'
import type { WeatherWarningItem } from '@/types/insight'

/** 골든타임이 18–21시인 날 */
const GOOD_DAY = mockWalkTimes({ heatSensitive: false, coldSensitive: true, noiseSensitive: false })
/** 경보로 추천이 보류된 날 */
const SUPPRESSED_DAY = mockWalkTimes({
  heatSensitive: true,
  coldSensitive: false,
  noiseSensitive: true,
})

const WARNING: WeatherWarningItem = {
  type: { code: 'HEAT_WAVE', name: '폭염', description: '더위가 심합니다.' },
  level: { code: 'WARNING', name: '경보', description: '야외 일정은 취소하는 것이 좋습니다.' },
  effectiveAt: '2026-08-29T11:00:00',
}

const ADVICE = '짧게 걷고 물과 그늘을 챙기는 편이 좋습니다.'
const DAY_LABEL = '모든 아이 기준, 제주시'

function render(props: Partial<Parameters<typeof HomeHero>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(HomeHero, {
      walkTimes: GOOD_DAY,
      loading: false,
      warning: null,
      feelsLike: '33',
      advice: ADVICE,
      dayLabel: DAY_LABEL,
      ...props,
    }),
  )
}

const headingOf = (markup: string) => /<h1[^>]*>(.*?)<\/h1>/.exec(markup)?.[1]

describe('HomeHero — 첫 문장', () => {
  it('h1 하나가 언제 나갈지를 두 줄로 말한다', () => {
    const markup = render()

    expect(markup.split('<h1').length - 1).toBe(1)
    expect(headingOf(markup)).toBe('저녁 6시부터<br/>나가요')
  })

  it('예보를 못 받으면 나가라고 하지 않는다', () => {
    const markup = render({ walkTimes: null })

    expect(headingOf(markup)).toBe(messages.home.headlineUnknown.join('<br/>'))
  })

  it('경보 보류 날은 쉬라고 말한다', () => {
    const markup = render({ walkTimes: SUPPRESSED_DAY, warning: WARNING })

    expect(headingOf(markup)).toBe(messages.home.headlineRest.join('<br/>'))
    expect(markup).toContain('data-dog="pant"')
  })

  it('불러오는 동안에도 문서에 h1 이 있다', () => {
    expect(render({ walkTimes: null, loading: true })).toContain('<h1')
  })

  it('불러오는 동안에는 문장 대신 골격이 선다', () => {
    const markup = render({ walkTimes: null, loading: true })

    expect(markup).toContain('animate-pulse')
    // 검색 칸 글자(`어디로 갈까요?`)는 로딩 중에도 선다 — 문장 두 줄이 이어진 모양만 본다
    expect(markup).not.toContain(messages.home.headlineUnknown.join('<br/>'))
  })

  it('섹션 이름이 오늘 산책이다', () => {
    expect(render()).toContain(`<section aria-label="${messages.home.walkTodayLabel}"`)
  })
})

describe('HomeHero — 특보와 행동 문장', () => {
  it('특보가 없으면 서버 행동 문장만 선다', () => {
    const markup = render()

    expect(markup).toContain(ADVICE)
    expect(markup).not.toContain('경보')
    expect(markup).not.toContain(messages.home.heroFeelsLike.replace('{temperature}', '33'))
  })

  it('특보는 종류 · 단계 · 체감온도를 위험 색 글자로 한 번 말한다', () => {
    const markup = render({ warning: WARNING })

    expect(markup.split('폭염 경보').length - 1).toBe(1)
    expect(markup).toMatch(/class="[^"]*text-metric-critical-700[^"]*">폭염 경보, 체감 33℃</)
  })

  it('특보 날 행동 문장은 특보 단계의 것이다', () => {
    const markup = render({ warning: WARNING })

    expect(markup).toContain(WARNING.level.description as string)
    expect(markup).not.toContain(ADVICE)
  })

  it('체감온도를 모르면 특보 이름만 적는다', () => {
    const markup = render({ warning: WARNING, feelsLike: null })

    expect(markup).toContain('>폭염 경보</p>')
    expect(markup).not.toContain('체감')
  })
})

describe('HomeHero — 사진 · 하루 띠 · 강아지', () => {
  /* 글자를 사진 위에 얹지 않는다. 예외는 출처 한 줄이다 (DESIGN.md §0) */
  it('사진은 장식이고 출처를 적는다', () => {
    const markup = render()

    expect(markup).toMatch(/<img alt=""/)
    expect(markup).toContain(messages.home.photoCredit.replace('{name}', '제주카약올레'))
    expect(markup.indexOf('</h1>')).toBeLessThan(markup.indexOf('object-cover'))
  })

  it('하루 띠가 기준과 흐름을 글자로도 말한다', () => {
    const markup = render()

    expect(markup).toContain(DAY_LABEL)
    expect(markup).toMatch(/<p class="sr-only">14시부터 [^<]*18시부터 /)
  })

  it('예보가 없으면 띠를 그리지 않는다', () => {
    expect(render({ walkTimes: null })).not.toContain(DAY_LABEL)
  })

  it('강아지는 장식이다', () => {
    expect(render()).toMatch(/<img[^>]*alt=""[^>]*data-dog="idle"/)
  })

  it('검색 자리는 장소 목록으로 가는 링크다', () => {
    const markup = renderToStaticMarkup(createElement(HomeSearchLink, {}))

    expect(markup).toContain('href="/places?view=list"')
    expect(markup).toContain(messages.home.searchPlaceholder)
    expect(markup).not.toContain('<input')
  })
})
