import { describe, expect, it } from 'vitest'

import { readSourceWithoutComments } from '@/test/source'

/**
 * 일정 목록의 **읽는 순서** — 이슈 #536.
 *
 * 1024 미만에서 상태 필터·반려견 칩이 페이지 제목 `여행 일정` **위**에 섰다. 필터가 제목보다
 * 먼저 읽혀, 이 화면이 무엇인지 알기 전에 조건부터 지나게 됐다 (375 · 768 실측).
 *
 * 순서는 **제목(`PageHead`) → 칩 → 목록**이다. 좌측 레일이 없어져 칩 한 벌이 모든 폭에 선다.
 *
 * **소스의 등장 순서를 본다.** `PlanListView` 는 `usePlanList` · `usePetList` · `useRouter`
 * 를 부르는 client 컴포넌트라 `environment: 'node'` 에서 렌더할 수 없다
 * (`docs/testing-guide.md` §1, `src/test/source.ts`). 지키려는 것도 픽셀이 아니라 **자리**다.
 *
 * **주석을 걷고 본다** — 걷지 않으면 단언이 주석 문자열에 속아 통과한다 (#451 에서 실제로 났다).
 */

const view = readSourceWithoutComments('src/features/plan/plan-list-view.tsx')

/** `needle` 이 소스에 처음 나오는 자리. 없으면 -1 */
function at(needle: string): number {
  return view.indexOf(needle)
}

describe('일정 목록의 제목·필터·목록 순서 (#536)', () => {
  it('필터가 제목 뒤에 선다', () => {
    expect(at('<PageHead'), '제목을 그리는 `PageHead` 가 있어야 한다').toBeGreaterThanOrEqual(0)
    expect(at('<PlanFilterChips')).toBeGreaterThan(at('<PageHead'))
  })

  it('필터가 목록보다 먼저다', () => {
    expect(at('<PlanFilterChips'), '칩이 있어야 한다').toBeGreaterThanOrEqual(0)
    expect(at('<PlanFilterChips'), '칩은 목록을 좁히는 도구라 결과보다 앞에 선다').toBeLessThan(
      at('{section}'),
    )
  })

  /* 같은 축을 두 번 보여주지 않는다 — 칩은 한 벌이고 폭으로 숨기지 않는다 */
  it('필터는 한 벌이고 모든 폭에 선다', () => {
    expect(view.match(/<PlanFilterChips/g)).toHaveLength(1)
    expect(view).not.toContain('PlanFilterRail')
    expect(view).not.toContain('lg:hidden')
  })
})
