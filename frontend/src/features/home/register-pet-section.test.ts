import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { RegisterPetSection } from '@/features/home/register-pet-section'
import { messages } from '@/lib/messages'
import { readSourceWithoutComments } from '@/test/source'

const markup = renderToStaticMarkup(createElement(RegisterPetSection))

describe('RegisterPetSection', () => {
  it('h2 제목이 섹션 이름이 된다', () => {
    expect(markup).toContain('aria-labelledby="register-pet-heading"')
    expect(markup).toMatch(
      new RegExp(`<h2 id="register-pet-heading"[^>]*>${messages.home.guestProfileTitle}</h2>`),
    )
  })

  /* 미로그인은 `proxy.ts` 가 로그인으로 보낸다 — 여기서 세션을 보고 분기하지 않는다 */
  it('줄 전체가 반려견 등록 링크 하나다', () => {
    const link = /<a[^>]*>.*<\/a>/.exec(markup)?.[0] ?? ''

    expect(markup.split('<a ').length - 1).toBe(1)
    expect(link).toContain('href="/pets/new"')
    expect(link).toContain(messages.home.registerPet)
    expect(link).toContain(messages.home.guestProfileDesc)
  })

  /* 좁은 폭에서도 왜 등록하는지가 남는다 */
  it('설명을 폭으로 숨기지 않는다', () => {
    expect(markup).not.toMatch(/(?<![\w-])(?:\w+:)?hidden(?![\w="-])/)
  })

  it('포커스 링이 있고 꺾쇠는 읽히지 않는다', () => {
    expect(markup).toContain('focus-visible:ring-2')
    expect(markup).toMatch(/<svg[^>]*aria-hidden="true"/)
  })

  /* 반려견이 있는 사람에게 다시 권하지 않는다. 목록을 받기 전에는 세우지 않는다 */
  it('홈은 비로그인이거나 반려견이 0마리일 때만 세운다', () => {
    const home = readSourceWithoutComments('src/features/home/home-view.tsx')

    expect(home).toContain(
      'const showsRegisterPet = !authed || (!petList.isPending && pets.length === 0)',
    )
    expect(home).toContain('{showsRegisterPet && <RegisterPetSection className={PANEL_CLASS} />}')
  })
})
