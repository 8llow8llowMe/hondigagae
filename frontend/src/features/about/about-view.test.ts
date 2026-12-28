import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ABOUT_STAGE_QUERY } from '@/features/about/about-scroll-math'
import {
  EMERGENCY_ROWS_SPECIMEN,
  PARK_FACTS,
  PAVEMENT_SPECIMEN,
  pavementGrade,
  RAIL_PLACES,
  RAIN_PHOTO,
  RAIN_SWAP,
  SCALE_SPECIMEN,
} from '@/features/about/about-specimen-data'
import { AboutView } from '@/features/about/about-view'
import { messages } from '@/lib/messages'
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

describe('AboutView — 하루의 순서와 링크', () => {
  it('h1 이 보인다 — 히어로가 화면 제목이다', () => {
    const h1 = markup.match(/<h1[^>]*>/)?.[0] ?? ''

    expect(h1).not.toBe('')
    expect(h1).not.toContain('sr-only')
    expect(markup).toContain(`>${messages.about.hero.heading}</h1>`)
  })

  it('아침 · 오전 · 오후 · 밤 순서로 h2 가 선다', () => {
    const headings = [...markup.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1])
    const { day, places, data, cta } = messages.about

    expect(headings).toEqual([
      day.morning.heading,
      day.park.heading,
      day.rain.heading,
      day.night.heading,
      places.heading,
      data.heading,
      data.rulesTitle,
      cta.heading,
    ])
    expect([...markup.matchAll(/<time dateTime="([^"]*)"/g)].map((match) => match[1])).toEqual([
      '07:00',
      '10:00',
      '14:00',
      '23:00',
    ])
  })

  it('장면마다 답 한 문장과 갈 곳 하나가 있다', () => {
    const { morning, park, rain, night } = messages.about.day
    const cases = [
      ['about-morning-heading', morning, '/'],
      ['about-park-heading', park, '/places'],
      ['about-rain-heading', rain, '/ai-plans/new'],
      ['about-night-heading', night, '/emergency'],
    ] as const

    for (const [id, copy, href] of cases) {
      const html = section(id)
      expect(html).toContain(copy.lead)
      expect(html).toContain(copy.note)
      expect(html).toMatch(new RegExp(`<a [^>]*href="${href}"[^>]*>${copy.link}<`))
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

describe('AboutView — 값', () => {
  it('첫 장면의 온도가 막대의 지금 값과 같고 안전 등급이다', () => {
    const { startHour, currentHour, values } = PAVEMENT_SPECIMEN
    const now = values[currentHour - startHour] ?? NaN

    expect(pavementGrade(now)).toBe('SAFE')
    expect(section('about-morning-heading')).toContain(`안전, 아스팔트 ${now}℃`)
    expect([41.9, 42, 52].map(pavementGrade)).toEqual(['SAFE', 'CAUTION', 'DANGER'])
  })

  it('막대는 그림 하나로 읽히고 이름이 언제 안전한지 말한다 — 색으로만 전하지 않는다', () => {
    const images = markup.match(/role="img" aria-label="([^"]*)"/g) ?? []

    expect(images).toHaveLength(1)
    expect(images[0]).toContain('아침과 저녁은 안전')
  })

  it('실제 장소의 조건을 그대로 적는다', () => {
    const park = section('about-park-heading')
    for (const fact of Object.values(PARK_FACTS)) expect(park).toContain(fact)
    for (const place of RAIL_PLACES) {
      expect(place.pets).toContain('동반 가능')
      expect(section('about-places-heading')).toContain(place.pets)
    }
  })

  it('지어낸 장면에는 예시라고 적고 특정 병원 이름을 쓰지 않는다', () => {
    const { morning, rain, night } = messages.about.day
    for (const { note } of [morning, rain, night]) expect(note).toContain('화면 예시')
    for (const row of EMERGENCY_ROWS_SPECIMEN) expect(row.name).toMatch(/^(24시|동네) 동물/)
  })

  it('비 장면의 사진은 일정에서 빠지는 야외 장소다 — 사진과 일정이 다른 곳을 말하지 않는다', () => {
    expect(RAIN_PHOTO.credit).toBe(RAIN_SWAP.from)
  })

  it('사진마다 출처가 붙는다 — 공공누리 제1유형의 조건이다', () => {
    for (const name of ['사계해변', '닭머르해안길', '보롬왓', '비밀의 숲']) {
      expect(markup).toContain(`사진 ${name}, 한국관광공사`)
    }
    expect(section('about-places-heading')).toContain(messages.about.places.note)
    // 폭 940 파일은 큰 화면에서 흐리다
    expect(markup).not.toContain('_image2_1')
    // 변경 금지(제3유형) 사진을 잘라 쓰지 않는다
    expect(markup).not.toContain('2740633')
  })

  it('장소 수는 읽는 글자와 움직이는 글자가 같다', () => {
    const places = section('about-places-heading')

    expect(places).toContain(`<span class="sr-only">${SCALE_SPECIMEN.places}</span>`)
    expect(places).toContain(`data-value="${SCALE_SPECIMEN.places}">${SCALE_SPECIMEN.places}<`)
    expect(places).toContain(`${SCALE_SPECIMEN.emergency}곳`)
    expect(markup).toContain(messages.about.data.scaleNote)
  })
})

describe('AboutView — 연출이 없어도 읽힌다', () => {
  const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')

  it('정적 마크업에 숨김 클래스 · 인라인 숨김이 없다', () => {
    for (const hidden of ['opacity-0', 'translate-y-4', 'opacity:0', 'clip-path']) {
      expect(markup).not.toContain(hidden)
    }
  })

  it('겹쳐 서는 조건이 CSS 와 스크립트에서 같다', () => {
    expect(css).toContain(`@media ${ABOUT_STAGE_QUERY} {`)
    expect(ABOUT_STAGE_QUERY).toContain('prefers-reduced-motion: no-preference')
  })

  it('강아지 · 큰 시계 · 섬광은 읽히지 않는다', () => {
    for (const tag of markup.match(/<img [^>]*>/g) ?? []) expect(tag).toContain('alt=""')
    for (const name of ['walker', 'night', 'flash', 'count']) {
      const tag = markup.match(new RegExp(`<[a-z]+ [^>]*data-about="${name}"[^>]*>`))?.[0]
      expect(tag, name).toContain('aria-hidden="true"')
    }
  })

  it('색 띠와 그림자를 쓰지 않는다', () => {
    expect(markup).not.toMatch(/\bbg-(brand-\d+|intro-band)\b/)
    expect(markup).not.toMatch(/\bshadow-(md|lg)\b/)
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
    expect(copy.length).toBeGreaterThan(40)
    for (const text of copy) expect(text, text).not.toContain(word)
  })

  it('화면 마크업에도 없다 — 속성(aria-label 등)과 문구 밖에서 들어온 낱말까지', () => {
    for (const word of ['판정', '갈리', '거르', '걸러', '원천', '서버가']) {
      expect(markup).not.toContain(word)
    }
  })
})
