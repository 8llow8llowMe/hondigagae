/**
 * 일정 만들기 화면의 틀 — 이슈 #453.
 *
 * **소스를 문자열로 읽는다.** `PlanCreateView` 는 `usePetList` · `useForm` · `useRouter` 가
 * 걸려 있어 상태 갈래를 하나씩 렌더할 수 없다 (`testing-guide.md` §1).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlanFormSkeleton } from '@/features/plan/plan-create-view'
import { readSourceWithoutComments as code } from '@/test/source'

const page = code('app/(main)/plans/new/page.tsx')
const view = code('src/features/plan/plan-create-view.tsx')

describe('틀은 뷰의 PageShell · PageHead 가 맡는다 (#453)', () => {
  it('페이지는 뷰만 그린다 — 자기 main · h1 · 폭을 두지 않는다', () => {
    expect(page).toContain('<PlanCreateView today={today} />')
    expect(page).not.toMatch(/<(main|h1|Canvas|PageShell)\b/)
  })

  it('좁은 폼 틀이다', () => {
    expect(view).toContain('<PageShell narrow>')
  })

  it('머리가 보이는 h1 · 설명 · 일정 목록으로 돌아가기를 갖는다', () => {
    const head = /<PageHead\b[\s\S]*?\/>/.exec(view)?.[0] ?? ''

    expect(head).toContain('title={messages.plan.createTitle}')
    expect(head).toContain('lead={messages.plan.createDescription}')
    expect(head).toContain("href: '/plans'")
    expect(view).not.toContain('<h1')
  })
})

describe('네 상태가 한 틀에 든다 (#453)', () => {
  it('조회 중 · 오류 · 0마리 · 폼 넷이 모두 같은 껍데기를 거친다', () => {
    expect(view.match(/<PlanCreateSurface>/g)).toHaveLength(4)
  })

  /* 화면 h1 아래 한 단계다 */
  it('상태 컴포넌트의 제목은 h2 다', () => {
    expect(view).toMatch(/<ErrorState[^/]*headingLevel=\{2\}/)
    expect(view).toMatch(/<EmptyState[^/]*headingLevel=\{2\}/)
  })

  it('조회 오류에는 재시도가 있다', () => {
    expect(view).toContain('onRetry={() => void petsQuery.refetch()}')
  })

  it('조회 중 골격은 보조기기에서 감춘다', () => {
    expect(view).toContain('<PlanFormSkeleton />')
    expect(renderToStaticMarkup(createElement(PlanFormSkeleton))).toMatch(
      /^<div aria-hidden="true"/,
    )
  })
})
