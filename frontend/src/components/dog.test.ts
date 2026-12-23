import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { StateCharacter } from '@/components/character'
import { Dog, type DogPose } from '@/components/dog'
import { readSourceWithoutComments } from '@/test/source'

const POSES: DogPose[] = ['idle', 'pant', 'walk', 'sit', 'tilt']

const render = (pose: DogPose, className?: string) =>
  renderToStaticMarkup(createElement(Dog, className === undefined ? { pose } : { pose, className }))

const publicFile = (path: string) =>
  fileURLToPath(new URL(`../../public/illustrations/dog/${path}`, import.meta.url))

describe('Dog — 첫 그림 (DESIGN.md §0-5)', () => {
  it.each(POSES)('%s 는 정지 그림부터 그린다 — 움직이는 파일을 첫 화면에 싣지 않는다', (pose) => {
    const markup = render(pose)

    expect(markup).toContain(`src="/illustrations/dog/${pose}-still.webp"`)
    expect(markup).not.toContain(`/illustrations/dog/${pose}.webp`)
    expect(markup).toContain(`data-dog="${pose}"`)
  })

  it.each(POSES)('%s 의 정지 · 움직이는 파일이 실제로 있다', (pose) => {
    expect(existsSync(publicFile(`${pose}-still.webp`))).toBe(true)
    expect(existsSync(publicFile(`${pose}.webp`))).toBe(true)
  })

  it('장식이라 읽어 줄 글이 없다 — alt 가 비어 있고 제목 · 라벨도 없다', () => {
    const markup = render('sit')

    expect(markup).toContain('alt=""')
    expect(markup).not.toMatch(/aria-label|title=/)
  })

  it('누름을 가로채지 않고, 높이는 사용처가 정한다', () => {
    const markup = render('idle', 'h-26')

    expect(markup).toContain('pointer-events-none')
    expect(markup).toContain('w-auto')
    expect(markup).toContain('h-26')
  })

  /* 효과는 node 에서 돌지 않는다. 움직임 줄이기 분기가 사라지지 않는지만 소스로 본다 */
  it('움직임 줄이기 설정을 읽고 창이 다 실린 뒤에 바꿔 끼운다', () => {
    const source = readSourceWithoutComments('src/components/dog.tsx')

    expect(source).toContain('(prefers-reduced-motion: reduce)')
    expect(source).toContain('setAnimated(!reduced.matches)')
    expect(source).toContain("addEventListener('load'")
  })
})

describe('StateCharacter — 상태 화면의 개', () => {
  it('래퍼가 aria-hidden 이다 — 뜻은 옆의 글이 말한다', () => {
    const markup = renderToStaticMarkup(createElement(StateCharacter, { pose: 'sitLookup' }))

    expect(markup).toMatch(/^(<link[^>]*>)?<span aria-hidden="true" data-character="sitLookup"/)
    expect(markup).toContain('data-dog="tilt"')
  })
})
