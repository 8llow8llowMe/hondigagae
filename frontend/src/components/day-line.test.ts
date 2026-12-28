import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { DayLine, toDayRuns } from '@/components/day-line'
import { walkHours } from '@/test/fixtures/walk-times'
import type { HourlyWalkSafetyItem } from '@/types/insight'

const LABEL = '제주특별자치도립김창열미술관이 반가운 몽실이 기준, 제주시'

const render = (hourly: HourlyWalkSafetyItem[]) =>
  renderToStaticMarkup(createElement(DayLine, { hourly, label: LABEL }))

/** 띠 토막의 `width` 퍼센트 */
const widths = (markup: string) =>
  [...markup.matchAll(/<span class="block h-full [^"]*" style="width:([\d.]+)%"/g)].map((m) =>
    Number(m[1]),
  )

/** 띠 아래 바뀌는 시각 글의 여는 태그와 내용 */
function change(markup: string) {
  const match =
    /<span aria-hidden="true" class="shrink-0[^"]*" style="left:([\d.]+)%">([^<]*)</.exec(markup)

  return { left: Number(match?.[1]), text: match?.[2] }
}

describe('toDayRuns — 같은 등급의 시각을 묶는다', () => {
  it('빈 예보면 토막이 없다', () => {
    expect(toDayRuns([])).toEqual([])
  })

  it('이어지는 등급은 한 토막이고, 갈라졌다 돌아오면 따로 센다', () => {
    const runs = toDayRuns(walkHours(15, ['CAUTION', 'CAUTION', 'SAFE', 'CAUTION']))

    expect(runs.map((run) => [run.code, run.cells])).toEqual([
      ['CAUTION', 2],
      ['SAFE', 1],
      ['CAUTION', 1],
    ])
    expect(runs[1]?.at).toBe('2026-09-13T17:00:00')
  })
})

describe('DayLine — 띠', () => {
  it('남은 예보가 없으면 아무것도 그리지 않는다', () => {
    expect(render([])).toBe('')
  })

  it('토막의 폭은 시간 수에 비례한다', () => {
    expect(widths(render(walkHours(15, ['CAUTION', 'CAUTION', 'CAUTION', 'SAFE'])))).toEqual([
      75, 25,
    ])
  })

  it('색 띠는 aria-hidden 이다', () => {
    expect(render(walkHours(15, ['SAFE']))).toMatch(/^<div[^>]*><div aria-hidden="true"/)
  })

  it('전체 흐름을 읽어 주는 글로 남긴다 — 색만으로 말하지 않는다', () => {
    const markup = render(walkHours(17, ['CAUTION', 'SAFE', 'SAFE']))

    expect(markup).toContain('<p class="sr-only">17시부터 주의, 18시부터 안전</p>')
  })

  it('기준 글은 읽히는 글자다', () => {
    expect(render(walkHours(17, ['SAFE']))).toContain(`<span class="text-fg">${LABEL}</span>`)
  })
})

describe('DayLine — 바뀌는 시각', () => {
  it('처음 바뀌는 시각을 띠 아래에 적는다', () => {
    const markup = render(walkHours(16, ['CAUTION', 'CAUTION', 'SAFE', 'DANGER']))

    expect(change(markup)).toEqual({ left: 50, text: '18시부터 안전' })
  })

  it('하루 내내 같으면 등급 이름만 적는다', () => {
    expect(change(render(walkHours(16, ['DANGER', 'DANGER']))).text).toBe('위험')
  })

  it('일찍 바뀌어도 왼쪽 글을 덮지 않게 40% 에서 멈춘다', () => {
    const hours = walkHours(14, ['CAUTION', 'SAFE', 'SAFE', 'SAFE', 'SAFE'])

    expect(change(render(hours)).left).toBe(40)
  })

  it('늦게 바뀌어도 오른쪽을 넘지 않게 84% 에서 멈춘다', () => {
    const hours = walkHours(14, [
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'CAUTION',
      'SAFE',
    ])

    expect(change(render(hours)).left).toBe(84)
  })
})
