import { describe, expect, it } from 'vitest'

import {
  bodyOpacity,
  clockLabel,
  dayState,
  follow,
  mediaClip,
  nightBlend,
  sceneProgress,
} from '@/features/about/about-scroll-math'

/** 소개 화면의 하루 장면 계산 — 스크롤 위치 하나로 시각 · 강아지 · 사진 · 글이 함께 정해진다 */
describe('dayState', () => {
  it('처음은 아침, 끝은 밤이고 끝에서는 더 걷지 않는다', () => {
    expect(dayState(0)).toEqual({ scene: 0, walk: 0 })
    expect(dayState(1)).toEqual({ scene: 3, walk: 0 })
    expect(dayState(-1)).toEqual(dayState(0))
    expect(dayState(2)).toEqual(dayState(1))
  })

  it('장면이 멈춰 선 자리에서는 걷지 않는다 — 초점이 옮겨 가는 자리다', () => {
    for (const scene of [0, 1, 2, 3]) {
      expect(dayState(sceneProgress(scene))).toEqual({ scene, walk: 0 })
    }
  })

  it('내려갈수록 앞으로만 간다', () => {
    const positions = Array.from({ length: 101 }, (_, index) => {
      const { scene, walk } = dayState(index / 100)
      return scene + walk
    })
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })
})

describe('clockLabel', () => {
  it('장면의 시각에서 다음 시각으로 10분씩 흐른다', () => {
    expect(clockLabel(0, 0)).toBe('07:00')
    expect(clockLabel(0, 0.5)).toBe('08:30')
    expect(clockLabel(0, 1)).toBe('10:00')
    expect(clockLabel(3, 0)).toBe('23:00')
  })
})

describe('bodyOpacity', () => {
  it('두 장면의 글이 동시에 보이지 않는다', () => {
    for (let walk = 0; walk <= 1; walk += 0.01) {
      expect(Math.min(bodyOpacity(0, 0, walk), bodyOpacity(1, 0, walk))).toBe(0)
    }
    expect(bodyOpacity(0, 0, 0)).toBe(1)
    expect(bodyOpacity(1, 0, 1)).toBe(1)
    expect(bodyOpacity(2, 0, 1)).toBe(0)
  })
})

describe('follow', () => {
  it('한 번에 뛰지 않고 다가가다 끝내 같은 자리에 선다', () => {
    let shown = 0
    const steps = Array.from({ length: 120 }, () => (shown = follow(shown, 100, 16)))

    expect(steps[0]).toBeGreaterThan(0)
    expect(steps[0]).toBeLessThan(30)
    expect(steps).toEqual([...steps].sort((a, b) => a - b))
    expect(shown).toBe(100)
  })

  it('화면 주사율이 달라도 같은 시간에 같은 만큼 간다', () => {
    expect(follow(follow(0, 1000, 8), 1000, 8)).toBeCloseTo(follow(0, 1000, 16))
  })
})

describe('nightBlend', () => {
  it('오후에서 밤으로 갈 때만 물들고 목록은 바탕보다 늦게 선다', () => {
    expect(nightBlend(1, 1)).toEqual({ floor: 0, card: 0 })
    expect(nightBlend(2, 0)).toEqual({ floor: 0, card: 0 })
    expect(nightBlend(2, 1)).toEqual({ floor: 1, card: 1 })
    expect(nightBlend(3, 0)).toEqual({ floor: 1, card: 1 })
    for (let walk = 0; walk <= 1; walk += 0.01) {
      const { floor, card } = nightBlend(2, walk)
      expect(card).toBeLessThanOrEqual(floor)
    }
  })
})

describe('mediaClip', () => {
  const at = (scene: number, walk: number) => ({ scene, walk, dogX: 400, width: 1000 })

  it('지나온 사진은 다 보이고 아직 안 온 사진은 숨는다', () => {
    expect(mediaClip(0, at(1, 0.5))).toBe('none')
    expect(mediaClip(3, at(1, 0.5))).toBe('inset(0 100% 0 0)')
    expect(mediaClip(1, at(0, 0))).toBe('inset(0 100% 0 0)')
    expect(mediaClip(1, at(0, 1))).toBe('none')
  })

  it('강아지가 끝에 다다를 때 남은 사진이 한 번에 열리지 않는다', () => {
    const hidden = (walk: number) => {
      const dogX = 250 + 500 * walk
      const clip = mediaClip(1, { scene: 0, walk, dogX, width: 1000 })
      return clip === 'none' ? 0 : Number(clip.match(/inset\(0 ([\d.]+)px/)?.[1] ?? 1000)
    }
    for (let step = 1; step <= 100; step += 1) {
      const moved = hidden((step - 1) / 100) - hidden(step / 100)
      expect(moved).toBeGreaterThanOrEqual(0)
      expect(moved).toBeLessThan(30)
    }
  })

  it('강아지 가운데가 경계다 — 걷는 방향에 따라 드러나는 쪽이 바뀐다', () => {
    expect(mediaClip(1, at(0, 0.5))).toBe('inset(0 600px 0 0)')
    expect(mediaClip(2, at(1, 0.5))).toBe('inset(0 0 0 400px)')
  })
})
