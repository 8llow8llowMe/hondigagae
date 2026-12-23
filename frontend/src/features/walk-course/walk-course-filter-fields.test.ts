import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it, vi } from 'vitest'

import {
  WalkCourseActivityField,
  WalkCourseSortField,
} from '@/features/walk-course/walk-course-filter-fields'
import { messages } from '@/lib/messages'
import { expectSingleTabStop } from '@/test/radio-group'
import type { WalkCourseActivityParam, WalkCourseSort } from '@/types/walk-course'

const menuProps = vi.hoisted(() => ({
  label: '',
  items: [] as { label: string; onSelect?: () => void }[],
}))

vi.mock('@/components/menu', () => ({
  MenuAnchor: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  Menu: (props: { label: string; items: { label: string; onSelect?: () => void }[] }) => {
    menuProps.label = props.label
    menuProps.items = props.items
    return null
  },
}))

function renderActivity(applied: WalkCourseActivityParam | null): string {
  return renderToStaticMarkup(
    createElement(WalkCourseActivityField, { applied, onChange: vi.fn() }),
  )
}

function renderSort(sort: WalkCourseSort | null): string {
  return renderToStaticMarkup(createElement(WalkCourseSortField, { sort, onChange: vi.fn() }))
}

/** 여는 버튼 */
function trigger(sort: WalkCourseSort | null): string {
  return /<button[^>]*>/.exec(renderSort(sort))?.[0] ?? ''
}

describe('WalkCourseActivityField — 활동량', () => {
  it('전체와 활동량 둘을 그린다', () => {
    const markup = renderActivity(null)

    expect(markup).toContain(messages.walkCourse.activityAll)
    expect(markup).toContain('낮음')
    expect(markup).toContain('보통')
  })

  /**
   * **상한 숫자를 컨트롤이 말하지 않는다** (#735). 응답은 *적용된* 상한 하나만 내려주므로
   * (`appliedPetActivityLevel`) 아직 고르지 않은 칸의 `4시간`·`6시간` 은 FE 복제본일 수밖에
   * 없었다. 고른 뒤 기준 줄이 서버 값으로 말한다.
   */
  it('선택지에 상한 시간을 적지 않는다', () => {
    const markup = renderActivity(null)

    expect(markup).not.toContain('4시간')
    expect(markup).not.toContain('6시간')
  })

  /** 라벨은 등록 폼과 **같은 목록**에서 온다 — 표를 두 벌 두면 화면마다 다른 말을 한다 */
  it('활동량 이름을 반려견 등록 폼과 같은 목록에서 가져온다', () => {
    const markup = renderActivity(null)
    const low = messages.pet.options.activityLevel.find((option) => option.code === 'LOW')?.name

    expect(low).toBeDefined()
    expect(markup).toContain(low)
  })

  /**
   * **`HIGH` 칸이 없다.** 결과가 필터 없음과 같은데(실측 29/29) 보내면
   * `appliedPetActivityLevel` 이 채워져 화면이 좁히지도 않은 것을 좁혔다고 말한다.
   * 그 뜻을 갖는 칸은 `전체` 하나뿐이다 (공통명세 S4-1 규칙 3).
   */
  it('HIGH 칸을 두지 않는다 — 전체가 그 자리다', () => {
    const markup = renderActivity(null)

    expect(markup).not.toContain('HIGH')
    expect(markup).not.toContain('높음')
  })

  /**
   * **URL 값이 아니라 적용된 값을 가리킨다.** URL 이 비면 서버가 대표견으로 채우므로,
   * URL 만 보면 실제로 좁혀진 화면에서 아무 칸도 선택돼 있지 않다.
   */
  it('적용된 값이 없으면 전체가 선택된다', () => {
    const markup = renderActivity(null)
    const [first] = markup.split('</button>')

    expect(first).toContain('aria-checked="true"')
    expect(first).toContain(messages.walkCourse.activityAll)
  })

  it('LOW 가 적용됐으면 낮음이 선택된다', () => {
    const markup = renderActivity('LOW')
    const selected = markup.split('</button>').find((part) => part.includes('aria-checked="true"'))

    expect(selected).toContain('낮음')
  })

  it('MEDIUM 이 적용됐으면 보통이 선택된다', () => {
    const markup = renderActivity('MEDIUM')
    const selected = markup.split('</button>').find((part) => part.includes('aria-checked="true"'))

    expect(selected).toContain('보통')
  })
})

/*
  정렬은 메뉴다. 닫힌 메뉴는 정적 렌더에 없어 항목은 `Menu` 를 흉내 낸 것으로 받아 본다.
*/
describe('WalkCourseSortField — 정렬', () => {
  it('지금 순서를 글자로 보여 주고 이름에 축과 값을 함께 말한다', () => {
    expect(renderSort(null)).toContain(`>${messages.walkCourse.sortCourseNo}<`)
    expect(trigger(null)).toContain(
      `aria-label="${messages.walkCourse.sortGroupLabel} ${messages.walkCourse.sortCourseNo}"`,
    )
    expect(trigger('DISTANCE_ASC')).toContain(
      `aria-label="${messages.walkCourse.sortGroupLabel} ${messages.walkCourse.sortDistanceAsc}"`,
    )
  })

  it('메뉴를 여는 버튼이고 닫힌 상태를 알린다', () => {
    expect(trigger(null)).toContain('aria-haspopup="menu"')
    expect(trigger(null)).toContain('aria-expanded="false"')
  })

  it('누르는 자리가 44 다', () => {
    expect(trigger(null)).toContain('h-11')
  })

  it('계약 4종 중 둘만 메뉴에 넣고, 고르면 그 값을 넘긴다 (D8-4)', () => {
    const onChange = vi.fn()
    renderToStaticMarkup(createElement(WalkCourseSortField, { sort: null, onChange }))
    const items = menuProps.items

    expect(menuProps.label).toBe(messages.walkCourse.sortGroupLabel)
    expect(items.map((item) => item.label)).toEqual([
      messages.walkCourse.sortCourseNo,
      messages.walkCourse.sortDistanceAsc,
    ])
    for (const item of items) item.onSelect?.()
    expect(onChange.mock.calls).toEqual([[null], ['DISTANCE_ASC']])
  })

  /* #798. `짧은 순` 만으로는 무엇이 짧은지 말하지 않는다 */
  it('정렬 라벨이 무엇 기준인지 말한다', () => {
    expect(messages.walkCourse.sortDistanceAsc).toBe('거리 짧은 순')
  })
})

describe('활동량 칩 접근성 계약 (D6)', () => {
  it('축 이름을 그룹에 적는다', () => {
    expect(renderActivity(null)).toContain(`aria-label="${messages.walkCourse.activityGroupLabel}"`)
  })

  /** 배타 축이라 라디오다 — 토글로 두면 여러 개를 켤 수 있다고 읽힌다 */
  it('배타 축이라 radiogroup 이다', () => {
    expect(renderActivity(null)).toContain('role="radiogroup"')
  })

  it('선택을 색 class 만으로 표시하지 않는다', () => {
    const selected = renderActivity('LOW')
      .split('</button>')
      .find((part) => part.includes('aria-checked="true"'))

    expect(selected).toContain('font-semibold')
  })

  /** 44px — 모바일 최소 터치 영역 (DESIGN.md §7) */
  it('칸이 최소 터치 높이를 갖는다', () => {
    for (const tag of renderActivity(null).match(/<button[^>]*>/g) ?? []) {
      expect(tag).toContain('h-11')
    }
  })
})

/* 묶음 하나가 탭 스톱 하나다 (#825) */
describe('활동량 칩 — 탭 스톱', () => {
  it('고른 칸만 탭 스톱이다', () => {
    expectSingleTabStop(renderActivity(null))
  })

  it('고른 칸이 바뀌면 탭 스톱도 따라간다', () => {
    expectSingleTabStop(renderActivity('LOW'))
  })
})
