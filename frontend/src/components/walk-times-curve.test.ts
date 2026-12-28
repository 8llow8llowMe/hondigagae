import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it, vi } from 'vitest'

import type { ScrollRail } from '@/components/scroll-rail'
import { WalkTimesCurve } from '@/components/walk-times-curve'
import { messages } from '@/lib/messages'
import type { HourlyWalkSafetyItem } from '@/types/insight'

/**
 * 승격된 시간대 곡선 (#626) — `features/home` 에서 `src/components/` 로 올라왔다.
 *
 * **홈의 회귀는 `features/home/walk-times-section.test.ts` 가 수정 없이 통과하는 것으로
 * 지킨다.** 이 파일은 승격된 컴포넌트 **자신의 계약**만 본다 — `hourly` 세 칸으로
 * `sr-only` 낱말 · 막대 색 · 추천 구간 표시를 센다.
 */
function hour(at: string, code: string, name: string): HourlyWalkSafetyItem {
  return {
    at,
    walkSafetyLevel: { code, name, description: null, scoreDescription: null },
    temperature: 26,
    estimatedPavementCelsius: 41.2,
    precipitationProbability: 10,
  }
}

const HOURLY = [
  hour('2026-09-13T17:00:00', 'CAUTION', '주의'),
  hour('2026-09-13T18:00:00', 'SAFE', '안전'),
  hour('2026-09-13T19:00:00', 'SAFE', '안전'),
]

function render(goldenStart: string | null, goldenEnd: string | null) {
  return renderToStaticMarkup(
    createElement(WalkTimesCurve, { hourly: HOURLY, goldenStart, goldenEnd }),
  )
}

describe('WalkTimesCurve — 칸마다 낱말로도 말한다 (DESIGN.md §2-3)', () => {
  it('두 온도가 무엇인지 sr-only 낱말로 붙는다', () => {
    const markup = render(null, null)

    expect(markup).toContain(messages.home.temperatureLabel)
    expect(markup).toContain(messages.home.pavementLabel)
  })

  it('등급 이름을 보조기기에 남긴다 — 화면에서는 색과 숫자가 말한다', () => {
    const markup = render(null, null)

    const cells = markup.split('<li ').slice(1)

    for (const [index, name] of ['주의', '안전', '안전'].entries()) {
      expect(cells[index]).toMatch(new RegExp(`<span class="sr-only">[^<]*(<!-- -->[^<]*)*${name}`))
    }
  })

  it('행 라벨은 aria-hidden 이다 — 같은 낱말이 칸마다 이미 있다', () => {
    const markup = render(null, null)

    expect(markup).toContain(`>${messages.home.goldenCurveRowTemperature}<`)
    expect(markup).toContain('aria-hidden="true"')
  })
})

/** 칸의 시각 라벨 — 추천 구간이면 굵게 쓴다 */
function boldHours(markup: string): boolean[] {
  return markup
    .split('<li ')
    .slice(1)
    .map((cell) => /<span class="text-fg font-semibold">\d\d시</.test(cell))
}

/** 칸마다의 막대 클래스 */
function barsOf(markup: string): string[] {
  return markup
    .split('<li ')
    .slice(1)
    .map(
      (cell) => /<span aria-hidden="true" class="([^"]*rounded-full[^"]*)"/.exec(cell)?.[1] ?? '',
    )
}

describe('WalkTimesCurve — 추천 구간 (#312)', () => {
  it('창에 드는 시각만 굵게 쓴다', () => {
    expect(boldHours(render('2026-09-13T18:00:00', '2026-09-13T19:00:00'))).toEqual([
      false,
      true,
      true,
    ])
  })

  it('창이 없으면 어느 시각도 굵게 쓰지 않는다', () => {
    expect(boldHours(render(null, null))).toEqual([false, false, false])
  })
})

/** 막대의 색은 **칸의 등급**에서 온다 — 창 하나에 한 톤이 아니다 (#656) */
describe('WalkTimesCurve — 막대 색은 칸마다의 등급이다', () => {
  it('등급이 다른 칸은 색이 다르고 같은 칸은 같다 — 창과 무관하다', () => {
    for (const markup of [
      render(null, null),
      render('2026-09-13T17:00:00', '2026-09-13T19:00:00'),
    ]) {
      const bars = barsOf(markup)

      expect(bars[0]).toContain('bg-day-caution')
      expect(bars[1]).toContain('bg-metric-high-500')
      expect(bars[2]).toBe(bars[1])
    }
  })
})

/**
 * **중립 면이 무엇인지 낱말로 말한다** — [#671](https://github.com/8llow8llowMe/hondigagae/issues/671) **C-2**.
 *
 * 실측: 초록 18시와 초록 20시 사이에 회색 19시가 끼는데 그 19시의 노면(29.0℃)이 18시(33.0℃)
 * 보다 **낮다** — 더 시원한 칸이 더 나쁜 색처럼 보이니 렌더 고장으로 읽힌다. `정보 없음` 은
 * 여태 `sr-only` 에만 있었다.
 *
 * **점선이 아니라 캡션이다.** 점선은 곡선 주석이 이미 기각한 수단이고(모르는 칸이 이어지면
 * 그 사이에 선이 생겨 "같은 등급은 잇는다" 와 어긋난다), 선례는 장소 상세 혼잡도의
 * **보이는** 캡션이다.
 */
describe('WalkTimesCurve — 중립 면 캡션 (#671 C-2)', () => {
  const WITH_UNKNOWN = [
    hour('2026-09-13T18:00:00', 'SAFE', '안전'),
    hour('2026-09-13T19:00:00', 'UNKNOWN', '판단 근거 부족'),
    hour('2026-09-13T20:00:00', 'SAFE', '안전'),
  ]

  function renderHourly(
    hourly: HourlyWalkSafetyItem[],
    goldenStart: string | null,
    goldenEnd: string | null,
  ) {
    return renderToStaticMarkup(createElement(WalkTimesCurve, { hourly, goldenStart, goldenEnd }))
  }

  it('모르는 칸이 있으면 보이는 캡션을 낸다', () => {
    const markup = renderHourly(WITH_UNKNOWN, '2026-09-13T18:00:00', '2026-09-13T20:00:00')

    expect(markup).toContain(messages.home.goldenCurveUnknownNote)
    // `sr-only` 가 아니다 — 눈으로 읽히는 자리에 선다
    expect(markup).toContain(`<p class="text-caption text-fg-muted break-keep">`)
  })

  /** 그 칸이 실제로 회색 막대를 받는다 — 캡션이 가리킬 대상이 있다 */
  it('모르는 칸은 등급 색이 아니라 회색 막대를 받는다', () => {
    const bars = barsOf(renderHourly(WITH_UNKNOWN, '2026-09-13T18:00:00', '2026-09-13T20:00:00'))

    expect(bars[1]).toContain('bg-border-strong')
    expect(bars[1]).not.toMatch(/bg-metric-|bg-day-/)
  })

  it('모르는 칸이 없으면 캡션을 내지 않는다', () => {
    const markup = render('2026-09-13T17:00:00', '2026-09-13T19:00:00')

    expect(markup).not.toContain(messages.home.goldenCurveUnknownNote)
  })

  /* 막대는 창 밖에도 선다 — 회색 막대가 하나라도 보이면 뜻을 적는다 (2026-12-23) */
  it('모르는 칸이 창 밖이어도 캡션을 낸다', () => {
    const markup = renderHourly(WITH_UNKNOWN, '2026-09-13T20:00:00', '2026-09-13T20:00:00')

    expect(markup).toContain(messages.home.goldenCurveUnknownNote)
  })
})

/*
  #1067 — **칸이 늘어선 표는 소수 1자리를 유지한다.** 혼자 서는 값은 `formatStandaloneCelsius`
  로 `.0` 을 떼지만, 이 표에는 `31.5` 가 섞여 있어 `.0` 만 떼면 칸마다 자릿수가 달라져 값을
  가로로 비교할 수 없다 (DESIGN.md §3-3). 이 표가 혼자 서는 값의 표기로 바뀌면 여기가 깨진다.
*/
describe('WalkTimesCurve — 칸 자릿수 (#1067 회귀)', () => {
  const MIXED: HourlyWalkSafetyItem[] = [
    {
      ...hour('2026-09-13T17:00:00', 'CAUTION', '주의'),
      temperature: 31,
      estimatedPavementCelsius: 48,
    },
    {
      ...hour('2026-09-13T18:00:00', 'SAFE', '안전'),
      temperature: 29.5,
      estimatedPavementCelsius: 41.2,
    },
  ]

  const cellValues = () =>
    renderToStaticMarkup(
      createElement(WalkTimesCurve, { hourly: MIXED, goldenStart: null, goldenEnd: null }),
    )
      .split('<li ')
      .slice(1)
      // sr-only 낱말을 걷고 칸의 보이는 숫자만 남긴다
      .map((cell) => [...cell.matchAll(/(-?\d+(?:\.\d+)?)℃/g)].map((match) => match[1]))

  it('정수 값도 칸 안에서는 `.0` 을 붙여 소수 1자리로 그린다', () => {
    expect(cellValues()[0]).toEqual(['31.0', '48.0'])
  })

  it('모든 칸의 온도가 같은 자릿수(소수 1자리)다', () => {
    const values = cellValues().flat()

    expect(values).toEqual(['31.0', '48.0', '29.5', '41.2'])
    expect(values.every((value) => /^-?\d+\.\d$/.test(value ?? ''))).toBe(true)
  })
})

describe('WalkTimesCurve — 빈 곡선', () => {
  it('남은 예보가 없으면 아무것도 그리지 않는다 — 판정 자리가 이미 말한다', () => {
    expect(
      renderToStaticMarkup(
        createElement(WalkTimesCurve, { hourly: [], goldenStart: null, goldenEnd: null }),
      ),
    ).toBe('')
  })
})

/**
 * 호출부가 스크롤 상태를 들고 있을 때 ([#730](https://github.com/8llow8llowMe/hondigagae/issues/730)).
 *
 * **훅이 만든 `rail` 로는 이것을 볼 수 없다** — node 환경에는 레이아웃이 없어 `fade` 가
 * 언제나 `none` 이고, 그러면 화살표는 어느 갈래에서도 안 그려져 단언이 공허해진다.
 * 그래서 `fade: 'both'` 인 `rail` 을 손으로 만들어 넘긴다.
 */
describe('WalkTimesCurve — 화살표는 레일을 넘긴 쪽이 그린다 (#730)', () => {
  const hoisted: ScrollRail & { ref: React.RefObject<HTMLUListElement | null> } = {
    ref: { current: null },
    fade: 'both',
    fadeClassName: '',
    onScroll: vi.fn(),
    page: vi.fn(),
  }

  it('rail 을 받으면 자기 화살표를 그리지 않는다 — 제목 줄로 올라갔다', () => {
    const markup = renderToStaticMarkup(
      createElement(WalkTimesCurve, {
        hourly: HOURLY,
        goldenStart: null,
        goldenEnd: null,
        rail: hoisted,
      }),
    )

    expect(markup).not.toContain(messages.home.goldenCurveNext)
    expect(markup).not.toContain(messages.home.goldenCurvePrev)
    // 레일 자신은 그대로다 — 넘침 차단막(`contain: layout`)이 여기 붙어 있다
    expect(markup).toContain('scroll-rail')
  })

  /**
   * **브리핑은 예전 그대로다** — 그 화면의 곡선은 제목 줄과 떨어져 있어 올릴 자리가 없다.
   * `rail` 을 넘기지 않으면 `ScrollRailArrows` 를 스스로 렌더한다. 서버 렌더의 `fade` 는
   * 언제나 `none` 이라 **그려진 화살표**로는 확인할 수 없어, 자기 훅을 쓰는지를 소스에서 본다.
   */
  it('rail 이 없으면 예전처럼 자기가 그린다', () => {
    const source = readFileSync(
      fileURLToPath(new URL('./walk-times-curve.tsx', import.meta.url)),
      'utf8',
    )

    expect(source).toContain('hoisted === undefined && (')
    expect(source).toContain('<ScrollRailArrows')
  })
})
