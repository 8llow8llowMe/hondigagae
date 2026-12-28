import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { WalkCourseCardGrid, WalkCourseRow } from '@/features/walk-course/walk-course-row'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import {
  WALK_COURSE_MIXED_START_END,
  WALK_COURSE_PLAIN,
  WALK_COURSE_ROUND_DISTANCE,
  WALK_COURSE_WITH_COORDS,
} from '@/test/fixtures/walk-course'
import type { WalkCourseFilters, WalkCourseSummary } from '@/types/walk-course'

function render(course: WalkCourseSummary, filters?: WalkCourseFilters): string {
  return renderToStaticMarkup(
    createElement(WalkCourseRow, { course, ...(filters === undefined ? {} : { filters }) }),
  )
}

function renderGrid(): string {
  return renderToStaticMarkup(
    createElement(WalkCourseCardGrid, {
      children: createElement(WalkCourseRow, { course: WALK_COURSE_PLAIN }),
    }),
  )
}

/** 행 링크의 여는 태그만 잘라 낸다 — 마크업 전체에 건 단언은 다른 요소가 통과시켜 준다 */
function linkTag(markup: string): string {
  const start = markup.indexOf('<a')

  return markup.slice(start, markup.indexOf('>', start))
}

describe('WalkCourseRow — 코스를 고르는 데 쓰는 값 셋', () => {
  it('이름표 · 구간명 · 거리 · 소요시간 · 시종점을 그린다', () => {
    const markup = render(WALK_COURSE_PLAIN)

    expect(markup).toContain('1코스')
    expect(markup).toContain('시흥-광치기')
    expect(markup).toContain('15.1km')
    expect(markup).toContain('4~5시간')
    expect(markup).toContain(
      fillTemplate(messages.walkCourse.route, { start: '시흥리정류장', end: '광치기해변' }),
    )
  })

  it('상세로 가는 링크다 — id 를 문자열 그대로 쓴다', () => {
    expect(render(WALK_COURSE_PLAIN)).toContain('/olle/6911167100216303301')
  })

  /*
    #783. **상세 URL 에는 필터가 없어 상세 혼자서는 복원할 근거가 없다.** 목록이 지금
    보고 있는 조건을 링크에 실어 보내야 `코스 목록으로` 가 같은 목록으로 돌아간다.

    조립은 `walkCourseFilterHref` 가 한다 — 조건이 바뀐 뒤의 주소를 만드는 그 함수와
    같은 규칙이라, 기본값 생략 규칙이 한쪽에서만 바뀌는 일이 없다.
  */
  it('보고 있는 필터를 상세 링크에 실어 보낸다', () => {
    const markup = render(WALK_COURSE_PLAIN, { activity: 'LOW', sort: 'DISTANCE_ASC' })

    expect(markup).toContain('href="/olle/6911167100216303301?activity=LOW&amp;sort=DISTANCE_ASC"')
  })

  it('필터가 기본값이면 쿼리를 붙이지 않는다 — 빈 주소가 기본 상태다', () => {
    const markup = render(WALK_COURSE_PLAIN, { activity: null, sort: null })

    expect(markup).toContain('href="/olle/6911167100216303301"')
  })

  /** `19` 를 `19km` 로 줄이면 같은 열의 `19.1` 과 자릿수가 어긋난다 (공통명세 S3) */
  it('정수 거리도 소수 1자리로 그린다', () => {
    expect(render(WALK_COURSE_ROUND_DISTANCE)).toContain('19.0km')
  })

  /** `-` 가 하나라 갈리는 자리가 분명하면 말로 푼다. 이름 안의 공백은 그대로다 */
  it('시종점을 출발·도착으로 읽되 지명을 바꾸지 않는다', () => {
    expect(render(WALK_COURSE_MIXED_START_END)).toContain(
      fillTemplate(messages.walkCourse.route, {
        start: '제주민속촌주차장 입구',
        end: '남원포구',
      }),
    )
  })

  it('어디서 갈리는지 모르면 서버 글자를 그대로 쓴다 — 출발지를 지어내지 않는다', () => {
    const markup = render({ ...WALK_COURSE_PLAIN, startEndPoint: '가-나-다' })

    expect(markup).toContain('가-나-다')
  })
})

/* 행은 구분선으로 나눈 한 줄이다. 사진은 상세에만 있다 */
describe('WalkCourseRow — 행 골격', () => {
  it('항목이 구분선을 긋고 링크가 항목 높이를 다 쓴다', () => {
    const markup = render(WALK_COURSE_PLAIN)

    expect(markup.slice(0, markup.indexOf('>'))).toContain('border-b')
    expect(linkTag(markup)).toContain('h-full')
  })

  it('번호와 구간명이 같은 글자 덩어리에 선다', () => {
    expect(render(WALK_COURSE_PLAIN)).toContain('>1코스 시흥-광치기</span>')
  })

  it('사진이 있는 코스도 목록에는 사진을 그리지 않는다', () => {
    expect(WALK_COURSE_WITH_COORDS.firstImage).not.toBeNull()
    expect(render(WALK_COURSE_WITH_COORDS)).not.toContain('<img')
  })

  it('chevron 을 그리지 않는다', () => {
    expect(render(WALK_COURSE_PLAIN)).not.toContain('<svg')
  })

  it('거리·소요시간을 한 번만 그린다', () => {
    const markup = render(WALK_COURSE_PLAIN)

    expect(markup.split('15.1km')).toHaveLength(2)
    expect(markup.split('4~5시간')).toHaveLength(2)
  })
})

describe('WalkCourseRow — 목록은 좌표 유무를 말하지 않는다 (D5-1)', () => {
  /**
   * 좌표는 *골든타임을 이어 볼 수 있는가*만 정한다. 카드에 그 사실을 적으면 코스를 고르는
   * 축과 무관한 정보가 화면을 덮는다 — 그 말은 코스 상세가 한 줄로 한다.
   *
   * **종점 좌표로 선을 그리지도 않는다** (인계 명세 §2-3). 응답에 경로 좌표열이 없어
   * 두 점을 이으면 실제 올레길과 다른 직선이 된다.
   */
  it('좌표가 없는 카드에 골든타임·날씨 낱말이 없다', () => {
    const markup = render(WALK_COURSE_PLAIN)

    expect(markup).not.toContain('골든타임')
    expect(markup).not.toContain('날씨')
  })

  it('좌표가 있는 카드에도 그 사실을 적지 않는다 — 두 카드가 같은 모양이다', () => {
    const markup = render(WALK_COURSE_WITH_COORDS)

    expect(markup).not.toContain('골든타임')
    expect(markup).not.toContain('날씨')
  })
})

/*
  #798. 29개가 전부 링크인데 마우스 신호가 chevron 하나뿐이었다.

  **카드에서는 `<a>` 가 곧 카드 전체다.** 표에서 `<li>` 의 `has-[a:hover]` 를 썼던 이유는
  좌우 인셋이 `<li>` 의 패딩이라 `<a>` 에 걸면 강조가 카드 끝까지 닿지 않아서였는데,
  인셋이 그리드 컨테이너로 올라가면서 그 이유가 사라졌다 — 누를 수 있는 자리와 칠해지는
  자리가 정확히 같아진다.
*/
describe('WalkCourseRow — 누를 수 있다는 신호 (#798)', () => {
  it('마우스를 올리면 카드가 채움으로 반응한다', () => {
    expect(linkTag(render(WALK_COURSE_PLAIN))).toContain('hover:bg-band')
  })

  /** 누를 수 없는 여백이 칠해지면 거짓 신호다 — 채움은 링크 자신에게만 건다 */
  it('채움을 링크 바깥에 걸지 않는다', () => {
    const markup = render(WALK_COURSE_PLAIN)
    const outside = markup.slice(0, markup.indexOf('<a'))

    expect(outside).not.toContain('bg-band')
  })

  /** 키보드 포커스 링은 그대로다 — 둘은 다른 채널이고 서로를 대신하지 않는다 */
  it('포커스 링을 대신하지 않는다', () => {
    expect(render(WALK_COURSE_PLAIN)).toContain('focus-visible:ring-brand-500')
  })
})

describe('WalkCourseRow — 접근성 계약 (D6)', () => {
  /** 이름표만이면 `1코스` 가 29개라 구분되지 않고, 구간명만이면 사용자가 아는 번호가 사라진다 */
  it('링크의 접근 이름에 이름표와 구간명이 둘 다 들어 있다', () => {
    expect(render(WALK_COURSE_PLAIN)).toContain('aria-label="1코스 시흥-광치기"')
  })

  /** 이름에는 없지만 카드 안의 텍스트로는 읽혀야 한다 */
  it('거리·소요시간을 aria-hidden 으로 감추지 않는다', () => {
    const markup = render(WALK_COURSE_PLAIN)

    expect(markup).not.toMatch(/aria-hidden[^>]*>[^<]*15\.1km/)
  })

  /** 44px — 모바일 최소 터치 영역 (DESIGN.md §7) */
  it('카드 링크가 최소 터치 높이를 갖는다', () => {
    expect(linkTag(render(WALK_COURSE_PLAIN))).toContain('min-h-11')
  })
})

describe('WalkCourseCardGrid — 열 수', () => {
  const gridTag = () => {
    const markup = renderGrid()
    return markup.slice(0, markup.indexOf('>'))
  }

  it('모바일 1열, 768 부터 2열이다', () => {
    expect(gridTag()).toContain('grid-cols-1')
    expect(gridTag()).toContain('md:grid-cols-2')
  })

  /** 스크린리더가 개수를 읽는다 — 목록 시맨틱을 잃지 않는다 */
  it('ul/li 로 내보낸다', () => {
    const markup = renderGrid()

    expect(markup.startsWith('<ul')).toBe(true)
    expect(markup).toContain('<li')
  })

  it('좌우 인셋을 컨테이너가 쥔다', () => {
    expect(gridTag()).toContain('px-6 md:px-0')
  })
})
