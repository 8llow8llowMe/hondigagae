import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it, vi } from 'vitest'

import {
  WalkCourseDetailSection,
  type WalkCourseDetailSectionProps,
} from '@/features/walk-course/walk-course-detail-section'
import { messages } from '@/lib/messages'
import {
  WALK_COURSE_PLAIN,
  WALK_COURSE_WITH_COORDS,
  walkCourseDetail,
} from '@/test/fixtures/walk-course'
import { readSourceWithoutComments } from '@/test/source'

/** 코스 상세가 넓은 화면에서 본문을 한 줄로 늘이지 않는다 (#781) */

/*
  코스 상세는 1024 부터 본문과 340 옆단으로 나뉜다. 1200 컨테이너에서 여백 80 · 옆단 340 ·
  간격 64 를 빼면 본문은 716 이라 읽는 폭 안이다. 사진 유무로 갈리지 않는다.

  **소스 문자열이 아니라 마크업을 본다** (`@/test/source` 머리주석의 #451).
*/
function renderDetail(overrides: Partial<WalkCourseDetailSectionProps> = {}): string {
  return renderToStaticMarkup(
    createElement(WalkCourseDetailSection, {
      course: walkCourseDetail(WALK_COURSE_PLAIN),
      loading: false,
      errorStatus: null,
      onRetry: vi.fn(),
      walkTimes: null,
      walkTimesLoading: false,
      nearbyPlaces: [],
      nearbyPlacesLoading: false,
      onWalkTimesRetry: vi.fn(),
      authed: false,
      petRegistered: false,
      ...overrides,
    }),
  )
}

describe('읽는 폭 — 코스 상세 본문은 옆단과 나뉜다 (#781)', () => {
  it('사진이 있든 없든 본문과 340 옆단이다 — 본문이 컨테이너를 다 쓰지 않는다', () => {
    for (const course of [WALK_COURSE_PLAIN, WALK_COURSE_WITH_COORDS]) {
      const markup = renderDetail({ course: walkCourseDetail(course) })

      expect(markup).toContain('content-container')
      expect(markup).toContain('lg:grid-cols-[1fr_340px]')
    }
  })

  it('Tailwind arbitrary 로 캡하지 않는다 — eslint noComplexArbitrary', () => {
    const section = readSourceWithoutComments(
      'src/features/walk-course/walk-course-detail-section.tsx',
    )

    expect(section).not.toContain('max-w-[var(')
  })
})

/*
  담기 버튼은 `w-full` 이고 폭은 서는 자리가 정한다 — 1024 부터 340 옆단, 모바일은 탭바 위 줄.
*/
describe('읽는 폭 — 주 버튼 (#781)', () => {
  const action = readSourceWithoutComments('src/features/walk-course/walk-course-add-action.tsx')

  it('1024 부터 버튼이 340 옆단 안에 선다 — 화면 한 줄을 가로지르지 않는다', () => {
    const markup = renderDetail({ authed: true })
    const grid = markup.indexOf('lg:grid-cols-[1fr_340px]')

    expect(markup.indexOf(messages.plan.addToPlanAction)).toBeGreaterThan(grid)
    expect(markup.indexOf('lg:sticky')).toBeGreaterThan(grid)
    expect(markup.indexOf(messages.plan.addToPlanAction)).toBeGreaterThan(
      markup.indexOf('lg:sticky'),
    )
  })

  it('arbitrary 폭을 쓰지 않는다', () => {
    expect(action).toContain('w-full')
    expect(action).not.toContain('max-w-[')
  })
})
