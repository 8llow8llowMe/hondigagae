'use client'

import { type ReactNode, useEffect, useRef } from 'react'

import {
  ABOUT_STAGE_QUERY,
  bodyOpacity,
  clamp,
  clockLabel,
  dayState,
  mediaClip,
  sceneProgress,
  smooth,
} from '@/features/about/about-scroll-math'

/**
 * 소개 화면의 스크롤 연출. 자식은 서버가 그린 마크업 그대로이고 여기서는 스타일만 얹는다.
 *
 * **연출이 없어도 같은 내용이 읽힌다.** 감속 모션 · 스크립트 없음 · 낮은 창(가로로 눕힌 전화기)
 * 에서는 `globals.css` 가 장면을 세로로 늘어놓고 이 컴포넌트는 아무것도 하지 않는다.
 *
 * React 상태를 두지 않는다 — 스크롤마다 다시 그리면 사진이 큰 화면에서 끊긴다.
 */
export function AboutScroll({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (root === null) return

    const query = window.matchMedia(ABOUT_STAGE_QUERY)
    let stop: (() => void) | null = null
    const sync = () => {
      stop?.()
      stop = query.matches ? startAboutScroll(root) : null
    }

    sync()
    query.addEventListener('change', sync)
    return () => {
      query.removeEventListener('change', sync)
      stop?.()
    }
  }, [])

  return <div ref={rootRef}>{children}</div>
}

function startAboutScroll(root: HTMLElement): (() => void) | null {
  const find = (name: string) => root.querySelector<HTMLElement>(`[data-about="${name}"]`)
  const hero = find('hero')
  const day = find('day')
  const stage = find('stage')
  const clock = find('clock')
  const walker = find('walker')
  const night = find('night')
  const rail = find('rail')
  const count = find('count')
  const shot = find('shot')
  const flash = find('flash')
  if (!hero || !day || !stage || !clock || !walker || !night) return null
  if (!rail || !count || !shot || !flash) return null

  const scenes = [...stage.querySelectorAll<HTMLElement>('[data-about-scene]')].map((scene) => ({
    scene,
    media: scene.querySelector<HTMLElement>('[data-about-media]'),
    photo: scene.querySelector<HTMLElement>('[data-about-photo]'),
    body: scene.querySelector<HTMLElement>('[data-about-body]'),
  }))
  const total = Number(count.dataset['value'])
  const touched = new Set<HTMLElement>([hero, clock, walker, night])
  let frame = 0
  let flashed = false
  let railTaken = false

  const draw = () => {
    frame = 0
    const view = window.innerHeight

    // 읽기를 먼저 끝내고 쓴다 — 섞으면 프레임마다 배치를 다시 계산한다
    const heroTop = hero.getBoundingClientRect().top
    const dayRect = day.getBoundingClientRect()
    const railRect = rail.getBoundingClientRect()
    const shotTop = shot.getBoundingClientRect().top
    const width = stage.clientWidth
    const stageTop = parseFloat(getComputedStyle(stage).top) || 0
    const dogWidth = walker.offsetWidth
    const edge = walker.offsetLeft
    const railRoom = rail.scrollWidth - rail.clientWidth

    hero.style.setProperty(
      '--about-open',
      String(smooth(clamp((view * 0.92 - heroTop) / (view * 0.8)))),
    )

    const room = dayRect.height - stage.offsetHeight
    const { scene, walk } = dayState(room > 0 ? (stageTop - dayRect.top) / room : 0)
    const last = scenes.length - 1
    const forward = scene % 2 === 0
    const reach = Math.max(0, width - dogWidth - edge * 2)
    const offset = scene === last ? reach : forward ? reach * walk : reach * (1 - walk)
    const dogX = edge + offset + dogWidth / 2

    walker.style.transform = `translateX(${offset}px) scaleX(${forward && scene !== last ? 1 : -1})`
    walker.dataset['pose'] = scene === last ? 'sit' : 'walk'
    clock.textContent = clockLabel(scene, walk)
    night.style.opacity = String(
      scene === last ? 1 : scene === last - 1 ? clamp((walk - 0.4) / 0.25) : 0,
    )

    scenes.forEach(({ scene: element, media, photo, body }, index) => {
      const opacity = bodyOpacity(index, scene, walk)
      element.dataset['current'] = String(opacity > 0.5)
      if (media) media.style.clipPath = mediaClip(index, { scene, walk, dogX, width })
      if (photo) {
        const passed = clamp((scene + walk - index + 1) / 2)
        photo.style.transform = `translateY(${-9 * passed}%)`
      }
      if (body) body.style.opacity = String(opacity)
    })

    const railProgress = clamp((view - railRect.top) / (view + railRect.height))
    if (!railTaken) rail.scrollLeft = railRoom * railProgress
    count.textContent = String(
      Math.round(total * smooth(clamp((view - railRect.top + 120) / (view * 0.55)))),
    )

    if (!flashed && shotTop < view * 0.35 && shotTop > -view) {
      flashed = true
      flash.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' })
    }
  }

  const schedule = () => {
    if (frame === 0) frame = requestAnimationFrame(draw)
  }
  /** 사람이 장소 줄을 직접 넘기면 스크롤이 더 끌고 가지 않는다 */
  const takeRail = (event: Event) => {
    if (event instanceof WheelEvent && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
    railTaken = true
  }
  /** 겹쳐 선 장면의 링크에 초점이 가면 그 장면으로 옮긴다 — 안 보이는 링크에 초점이 머물지 않게 */
  const revealFocused = (event: FocusEvent) => {
    const index = scenes.findIndex(({ scene }) => scene.contains(event.target as Node))
    if (index < 0 || scenes[index]?.scene.dataset['current'] === 'true') return
    const room = day.offsetHeight - stage.offsetHeight
    const stageTop = parseFloat(getComputedStyle(stage).top) || 0
    const dayTop = window.scrollY + day.getBoundingClientRect().top - stageTop
    window.scrollTo({ top: dayTop + room * sceneProgress(index), behavior: 'instant' })
  }

  draw()
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  stage.addEventListener('focusin', revealFocused)
  const railEvents = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const
  for (const name of railEvents) rail.addEventListener(name, takeRail, { passive: true })

  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    stage.removeEventListener('focusin', revealFocused)
    for (const name of railEvents) rail.removeEventListener(name, takeRail)

    for (const { scene, media, photo, body } of scenes) {
      delete scene.dataset['current']
      for (const element of [media, photo, body]) if (element) touched.add(element)
    }
    for (const element of touched) element.removeAttribute('style')
    count.textContent = String(total)
  }
}
