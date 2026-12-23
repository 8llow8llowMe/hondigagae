import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  DAY_BARS_SPECIMEN,
  EMERGENCY_ROWS_SPECIMEN,
  PLACE_ROWS_SPECIMEN,
  SCALE_SPECIMEN,
  VERDICT_SPECIMEN,
} from '@/features/about/about-specimen-data'
import { AboutView } from '@/features/about/about-view'
import { dayBarGrade } from '@/features/about/day-bars'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { readSourceWithoutComments } from '@/test/source'

/** 서비스 소개는 정적 화면이라 마크업이 곧 계약이다 — 출처 · 순서 · 링크 · 예시 값 · 낱말을 잠근다 */
const markup = renderToStaticMarkup(createElement(AboutView))

const hrefs = [...markup.matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1])

/** `aria-labelledby` 로 찾은 절 하나 — 다음 절이 시작하기 전까지 */
const section = (headingId: string) => {
  const start = markup.indexOf(`aria-labelledby="${headingId}"`)
  expect(start, headingId).toBeGreaterThan(0)
  const next = markup.indexOf('<section', start + 1)
  return markup.slice(start, next === -1 ? undefined : next)
}

/** 마크업은 작은따옴표를 `&#x27;` 로 이스케이프한다 */
const escaped = (text: string) => text.replaceAll("'", '&#x27;')

describe('AboutView — 출처 표기 (#611 의 존재 이유를 잃지 않는다)', () => {
  it('데이터 출처를 남긴다 — 푸터와 같은 다섯 곳이고 쓰임이 하나씩 붙는다', () => {
    const data = section('about-data-heading')

    expect(data).toContain(messages.footer.sourcesLabel)
    expect(messages.about.data.sourceUses).toHaveLength(messages.footer.sources.length)
    messages.footer.sources.forEach((source, index) => {
      expect(data).toContain(`>${source}</p>`)
      expect(data).toContain(`>${messages.about.data.sourceUses[index]}</p>`)
    })
  })

  it('공모전 표기와 한계 안내를 남긴다', () => {
    expect(markup).toContain(messages.footer.contest)
    expect(markup).toContain(messages.footer.disclaimer)
  })

  it('출처·면책·공모전 문구를 messages.footer 에서 읽는다 — 다시 적지 않는다', () => {
    const view = readSourceWithoutComments('src/features/about/about-view.tsx')

    expect(view).toContain('messages.footer.sources')
    expect(view).toContain('messages.footer.sourcesLabel')
    expect(view).toContain('messages.footer.disclaimer')
    expect(view).toContain('messages.footer.contest')
    for (const literal of messages.footer.sources) expect(view).not.toContain(`'${literal}'`)
  })
})

describe('AboutView — 순서와 링크 (#635)', () => {
  it('h1 이 보인다 — 히어로가 화면 제목이다', () => {
    const h1 = markup.match(/<h1[^>]*>/)?.[0] ?? ''

    expect(h1).not.toBe('')
    expect(h1).not.toContain('sr-only')
    expect(markup).toContain(`>${messages.about.hero.heading}</h1>`)
  })

  it('질문 순서로 h2 가 선다', () => {
    const headings = [...markup.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1])

    expect(headings).toEqual([
      messages.about.q1.heading,
      messages.about.q2.heading,
      messages.about.q3.heading,
      messages.about.q4.heading,
      messages.about.data.heading,
      messages.about.data.rulesTitle,
      messages.about.cta.heading,
    ])
  })

  it('질문마다 답과 바로가기가 자기 절 안에 있다', () => {
    const cases = [
      ['about-q1-heading', messages.about.q1, '/places'],
      ['about-q2-heading', messages.about.q2, '/'],
      ['about-q3-heading', messages.about.q3, '/ai-plans/new'],
      ['about-q4-heading', messages.about.q4, '/emergency'],
    ] as const

    for (const [id, copy, href] of cases) {
      const html = section(id)
      expect(html).toContain(copy.lead)
      for (const point of copy.points) expect(html).toContain(`<li>${escaped(point)}</li>`)
      expect(html).toMatch(new RegExp(`<a [^>]*href="${href}"[^>]*>${copy.link}</a>`))
    }
  })

  it('링크는 전부 실제 라우트다 — 갈 곳 있는 링크만', () => {
    expect(new Set(hrefs)).toEqual(
      new Set(['/', '/places', '/ai-plans/new', '/emergency', '/pets/new']),
    )
  })

  it('모바일에서도 푸터로 끝난다 — 약관 링크와 출처를 푸터가 보여 준다 (#610)', () => {
    expect(markup).toContain('data-page-footer')
  })
})

describe('AboutView — 화면 예시', () => {
  it('상태 문장의 값이 예시 데이터에서 온다', () => {
    const hero = section('about-hero-heading')

    expect(hero).toContain(`기온 ${VERDICT_SPECIMEN.temperature}℃`)
    expect(hero).toContain(`체감 ${VERDICT_SPECIMEN.feelsLike}℃`)
    expect(hero).toContain(`아스팔트 추정 ${VERDICT_SPECIMEN.pavement}℃`)
    expect(hero).toContain(messages.about.example.note)
  })

  it('막대는 그림 하나로 읽히고 언제부터 안전한지 이름이 말한다 — 색으로만 전하지 않는다', () => {
    const images = markup.match(/role="img" aria-label="([^"]*)"/g) ?? []

    expect(images).toHaveLength(2)
    for (const image of images) expect(image).toContain('18시부터 안전')
  })

  it('막대 색이 온도의 등급과 맞고 첫 막대가 상태 문장과 같은 온도다', () => {
    expect(dayBarGrade(41.9)).toBe('SAFE')
    expect(dayBarGrade(42)).toBe('CAUTION')
    expect(dayBarGrade(52)).toBe('DANGER')

    const danger = DAY_BARS_SPECIMEN.filter((bar) => dayBarGrade(bar.pavement) === 'DANGER').length
    expect(section('about-q2-heading').match(/bg-metric-critical-500/g)).toHaveLength(danger)
    expect(DAY_BARS_SPECIMEN[0].pavement).toBe(VERDICT_SPECIMEN.pavement)
  })

  it('장소와 병원 예시가 이름 한 줄 · 조건 한 줄로 선다', () => {
    const places = section('about-q1-heading')
    for (const place of PLACE_ROWS_SPECIMEN) expect(places).toContain(`>${place.name}</p>`)
    expect(places).toContain(messages.about.example.unknown)

    const emergency = section('about-q4-heading')
    for (const facility of EMERGENCY_ROWS_SPECIMEN) {
      expect(emergency).toContain(`>${facility.name}</p>`)
      expect(emergency).toContain(`>${facility.status}, ${facility.distance}</p>`)
    }
  })

  it('규모 숫자는 한 문장에만 있다 — 같은 사실을 두 번 말하지 않는다', () => {
    for (const value of [SCALE_SPECIMEN.places, SCALE_SPECIMEN.emergency]) {
      expect(markup.match(new RegExp(`${value}곳`, 'g'))).toHaveLength(1)
    }
    expect(markup).toContain(`공공데이터 ${SCALE_SPECIMEN.sources}곳`)
  })
})

describe('AboutView — 절제한 바탕', () => {
  it('등급 색은 막대에만 쓴다 — 제목 · 문장에 metric 이 없다', () => {
    for (const tag of markup.match(/<(?:h[1-3]|p|li|a)\b[^>]*>/g) ?? []) {
      expect(tag).not.toContain('metric-')
    }
  })

  it('색 띠와 그림자를 쓰지 않는다', () => {
    expect(markup).not.toMatch(/\bbg-(brand-\d+|intro-band)\b/)
    expect(markup).not.toMatch(/\bshadow-(md|lg)\b/)
  })

  it('강아지는 마지막 권유에 하나만 서고 읽히지 않는다', () => {
    const images = markup.match(/<img [^>]*>/g) ?? []

    expect(images).toHaveLength(1)
    expect(images[0]).toContain('alt=""')
    expect(section('about-cta-heading')).toContain(images[0])
  })

  it('정적 마크업에 숨김 클래스가 없다 — JS 없이도 보인다', () => {
    for (const cls of ['opacity-0', 'translate-y-4', 'scale-y-0']) {
      expect(markup).not.toContain(cls)
    }
  })

  it('좌우 여백을 INSET_CLASS.card 로 참조한다', () => {
    expect(readSourceWithoutComments('src/features/about/about-view.tsx')).toContain(
      'INSET_CLASS.card',
    )
    expect(markup).toContain(INSET_CLASS.card)
  })

  it('/about 을 보호 경로로 두지 않는다', () => {
    expect(readSourceWithoutComments('proxy.ts')).not.toContain('/about')
  })
})

describe('소개 문구 — 낱말 규칙 (#940 사용자 검토)', () => {
  /** 문구 묶음을 문자열 목록으로 편다 */
  const strings = (value: unknown): string[] =>
    typeof value === 'string'
      ? [value]
      : Array.isArray(value)
        ? value.flatMap(strings)
        : value !== null && typeof value === 'object'
          ? Object.values(value).flatMap(strings)
          : []
  const copy = strings(messages.about)

  it.each([
    ['판정', '심판받는 느낌이다 — 이름은 "오늘 상태", 문장은 "알려 줘요 · 안내해요"'],
    ['갈리', '"다른 · 나뉘는" 으로 쓴다'],
    ['거르', '장소를 거르지 않고 안내한다'],
    ['걸러', '장소를 거르지 않고 안내한다'],
    ['원천', '"데이터 · 출처" 로 쓴다'],
    ['서버가', '사용자에게는 "AI 로 생성해요" 처럼 하는 일을 말한다'],
  ])('"%s" 를 쓰지 않는다 — %s', (word) => {
    expect(copy.length).toBeGreaterThan(50)
    for (const text of copy) expect(text, text).not.toContain(word)
  })

  it('화면 마크업에도 없다 — 속성(aria-label 등)과 문구 밖에서 들어온 낱말까지', () => {
    for (const word of ['판정', '갈리', '거르', '걸러', '원천', '서버가']) {
      expect(markup).not.toContain(word)
    }
  })

  it('제목이 "반려견과 함께하는 제주 여행" 이다', () => {
    expect(messages.about.hero.heading).toBe('반려견과 함께하는 제주 여행')
  })
})
