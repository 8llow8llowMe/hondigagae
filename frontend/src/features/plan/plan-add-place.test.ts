import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '@/components/toast'
import { PlanAddPlaceRow } from '@/features/plan/plan-add-place-row'
import { PlanAddPlaceRows, PlanAddPlaceSkeleton } from '@/features/plan/plan-add-place-rows'
import { PlanAddPlaceView } from '@/features/plan/plan-add-place-view'
import { PlanDaySection } from '@/features/plan/plan-day-section'
import { PlanIndoorAlternatives } from '@/features/plan/plan-indoor-alts'
import { planKeys } from '@/features/plan/queries'
import { messages } from '@/lib/messages'
import { PLACES_DEFAULT_FILTERS } from '@/lib/url/place-filters'
import { placeDetail, placeSummary } from '@/test/fixtures/place'
import {
  planAlternative,
  planDayAdd,
  planDayItemTime,
  planDayVisit,
  planDayWalkSafety,
  planDetail,
  planVerdict,
} from '@/test/fixtures/plan'
import { readSource, stripComments } from '@/test/source'
import type { PlaceDetail } from '@/types/place'
import type { PlanDetail } from '@/types/plan'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: () => undefined, push: () => undefined }),
  usePathname: () => '/plans/1/days/1/add',
  useSearchParams: () => new URLSearchParams(),
}))

/** 명세: docs/features/plan/일자편집-세부명세.md F절 (이슈 #82) */

const ALTERNATIVE = planAlternative({ title: '김창열미술관', distanceMeters: 12_400 })

function renderAlternatives(overrides: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(PlanIndoorAlternatives, {
      alternatives: [ALTERNATIVE],
      places: new Map<string, PlaceDetail>(),
      addedPlaceIds: new Set<string>(),
      pendingPlaceId: null,
      disabled: false,
      error: null,
      onAdd: () => undefined,
      ...overrides,
    }),
  )
}

describe('PlanIndoorAlternatives — 실내 대안 담기', () => {
  it('대안이 비면 블록 자체를 렌더하지 않는다 — 빈 배열은 "대안 없음" 이 아니다', () => {
    expect(renderAlternatives({ alternatives: [] })).toBe('')
  })

  it('담기 버튼을 낸다', () => {
    expect(renderAlternatives()).toContain(messages.plan.addPlaceShort)
  })

  it('이미 담긴 장소는 담기 대신 이미 담았어요다 — 서버는 중복을 막지 않는다', () => {
    const markup = renderAlternatives({ addedPlaceIds: new Set([ALTERNATIVE.placeId]) })

    expect(markup).toContain(messages.plan.addPlaceAlready)
    expect(markup).not.toContain(`<button`)
  })

  it('담기 버튼이 어느 장소인지 말한다 — 여러 개가 전부 "담기" 로 읽히면 안 된다', () => {
    expect(renderAlternatives()).toContain(
      `aria-label="${messages.plan.addPlaceLabel.replace('{title}', ALTERNATIVE.title)}"`,
    )
  })

  it('보강이 오면 주소가 붙고, 없으면 제목만 남는다', () => {
    const places = new Map<string, PlaceDetail>([[ALTERNATIVE.placeId, placeDetail]])

    expect(renderAlternatives({ places })).toContain('제주시 한림읍')
    expect(renderAlternatives()).toContain(ALTERNATIVE.title)
  })

  /*
    서버가 `distanceMeters` 를 준다 — 그날 기준 장소로부터의 하버사인 거리다.
    화면이 재지 않고, **`직선` 을 반드시 붙인다** (D3).
  */
  it('서버가 준 거리를 직선거리로 밝혀 표시한다', () => {
    const markup = renderAlternatives()

    expect(markup).toContain('직선 12.4km')
  })

  it('거리는 보강을 기다리지 않는다 — 계약에서 바로 온다', () => {
    // places 가 비어 주소가 없어도 거리는 나온다
    expect(renderAlternatives()).toContain('직선 12.4km')
  })

  /* 링크는 제목 · 거리 두 줄이라 44 를 넘고, 담기는 `Button` md(44px)다 */
  it('보강 전에도 44px 터치 영역을 잃지 않는다', () => {
    const markup = renderAlternatives()
    const link = /<a\b.*?<\/a>/.exec(markup)?.[0] ?? ''

    expect(link.match(/<span class="[^"]*\bblock\b/g)).toHaveLength(2)
    expect(/<button\b[^>]*>/.exec(markup)?.[0]).toMatch(/\bh-11\b/)
  })

  it('담기 실패는 토스트가 아니라 이 자리에 남는다 — 재시도할 수 있어야 한다', () => {
    const markup = renderAlternatives({
      error: { message: messages.plan.addPlaceErrorDescription, retriable: true },
    })

    expect(markup).toContain('role="alert"')
    expect(markup).toContain(messages.plan.addPlaceErrorTitle)
  })

  it('PLAN_004 는 재시도 제목을 붙이지 않는다 — 같은 본문이 같은 400 을 받는다', () => {
    const markup = renderAlternatives({
      error: { message: messages.plan.editMissingPlaceError, retriable: false },
    })

    expect(markup).toContain(messages.plan.editMissingPlaceError)
    expect(markup).not.toContain(messages.plan.addPlaceErrorTitle)
  })

  it('다른 담기가 진행 중이면 버튼이 잠긴다 — 일괄 교체는 동시에 두 개를 보낼 수 없다', () => {
    // `disabled=""` 로 본다. `disabled` 만 보면 Button 의 `disabled:opacity-50` 클래스에
    // 걸려 **항상 통과한다**
    expect(renderAlternatives({ disabled: true })).toContain('disabled=""')
  })
})

function renderRow(overrides: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(PlanAddPlaceRow, {
      place: placeSummary,
      added: false,
      pending: false,
      disabled: false,
      error: null,
      onAdd: () => undefined,
      ...overrides,
    }),
  )
}

describe('PlanAddPlaceRow — 동반 불가 · 미확인의 한 번 더 확인 (#1383 · D24-4)', () => {
  it('확인을 기다리면 이유를 행 안에 한 줄로 말하고 스크린리더 라벨이 그래도 담기다', () => {
    const markup = renderRow({ confirmReason: 'NOT_ALLOWED' })

    expect(markup).toContain(messages.plan.addPlaceConfirmNotAllowed)
    expect(markup).toContain('role="status"')
    expect(markup).toContain(
      `aria-label="${messages.plan.addPlaceConfirmLabel.replace('{title}', placeSummary.title)}"`,
    )
    // 버튼 글자는 담기 그대로다 — 액션 열이 고정 폭이다
    expect(markup).toContain(`>${messages.plan.addPlaceShort}<`)
  })

  it('미확인은 출입 조건을 확인하라고 말한다', () => {
    expect(renderRow({ confirmReason: 'UNKNOWN' })).toContain(messages.plan.addPlaceConfirmUnknown)
  })

  it('기다리지 않으면 아무 줄도 없다', () => {
    const markup = renderRow()

    expect(markup).not.toContain(messages.plan.addPlaceConfirmNotAllowed)
    expect(markup).not.toContain(messages.plan.addPlaceConfirmUnknown)
    expect(markup).not.toContain('role="status"')
  })
})

describe('PlanAddPlaceRow — 거리순 목록의 거리 (#1217)', () => {
  it('거리가 오면 메타 줄 끝에 붙는다', () => {
    const markup = renderRow({ place: { ...placeSummary, distanceMeters: 1234 } })

    expect(markup).toContain(', 1.2km</p>')
  })

  it('거리가 없으면(좌표 없는 목록) 붙지 않는다', () => {
    const markup = renderRow({ place: { ...placeSummary, distanceMeters: null } })

    expect(markup).not.toMatch(/\d(m|km)</)
  })
})

describe('PlanAddPlaceRow — 고르는 목록의 행', () => {
  it('목록 화면과 같은 내용을 쓴다 — 제목·주소·태그', () => {
    const markup = renderRow()

    expect(markup).toContain(placeSummary.title)
    expect(markup).toContain(placeSummary.petAllowanceType.name)
  })

  it('행 전체가 아니라 제목만 링크다 — a 안에 button 을 넣을 수 없다', () => {
    const markup = renderRow()

    expect(markup).toContain('<button')
    // 링크는 하나뿐이고 제목에 걸려 있다
    expect(markup.match(/<a /g)).toHaveLength(1)
    expect(markup).toContain(`href="/places/${placeSummary.placeId}"`)
  })

  it('담기 실패를 그 행에 남긴다 — 헤더에 모으면 스크롤 아래에서 안 보인다', () => {
    const markup = renderRow({
      error: { message: messages.plan.addPlaceMissingPlaceError, retriable: false },
    })

    expect(markup).toContain('role="alert"')
    expect(markup).toContain(messages.plan.addPlaceMissingPlaceError)
  })

  it('긴 제목이 액션 열을 밀어내지 않는다 — 글 열이 줄어들고 액션 열은 그대로다', () => {
    for (const markup of [renderRow(), renderRow({ added: true })]) {
      expect(markup).toContain('<div class="min-w-0 flex-1">')
      expect(markup).toContain('<div class="shrink-0">')
    }
  })

  it('이미 담긴 장소는 버튼이 사라지지 않고 이유가 남는다', () => {
    const markup = renderRow({ added: true })

    expect(markup).toContain(messages.plan.addPlaceAlready)
    expect(markup).not.toContain('<button')
  })

  it('담는 중인 행만 진행 표시를 낸다', () => {
    expect(renderRow({ pending: true })).toContain('aria-busy="true"')
    expect(renderRow()).not.toContain('aria-busy="true"')
  })
})

describe('PlanDaySection — 장소 추가 진입', () => {
  function renderSection(overrides: Record<string, unknown> = {}) {
    return renderToStaticMarkup(
      createElement(PlanDaySection, {
        day: 1,
        date: '2026-09-12',
        rows: [{ item: planDetail.items[0]!, distanceMeters: null, distanceKind: null }],
        places: new Map<string, PlaceDetail>(),
        verdict: planVerdict,
        petConditionApplied: true,
        basisPetName: null,
        verdictFailed: false,
        onRetryVerdict: () => undefined,
        onStartEdit: () => undefined,
        add: planDayAdd,
        visit: planDayVisit,
        walkSafety: planDayWalkSafety,
        itemTime: planDayItemTime,
        regenerateHref: '/plans/1/days/1/regenerate',
        ...overrides,
      }),
    )
  }

  it('장소 추가는 모달이 아니라 라우트로 간다 (F5-1)', () => {
    expect(renderSection()).toContain(`href="${planDayAdd.href}"`)
  })

  it('항목이 0개여도 장소 추가는 남는다 — 담을 곳이 없는 날에 가장 필요하다', () => {
    const markup = renderSection({ rows: [] })

    expect(markup).toContain(messages.plan.addPlaceAction)
    expect(markup).not.toContain(messages.plan.editDayAction)
  })

  /* 편집 전환은 상세가 한다 — 편집 중에는 일자 섹션 자리에 편집기만 선다 */
  it('편집 중에는 장소 추가가 사라진다 — 순서를 정리하는 중에 조작을 섞지 않는다', () => {
    const detail = stripComments(readSource('src/features/plan/plan-detail-section.tsx'))
    const branch = detail.slice(detail.indexOf('{editingDay !== null ? ('))
    const [editing, viewing] = branch.split(') : (') as [string, string]
    const editor = stripComments(readSource('src/features/plan/plan-day-editor.tsx'))

    expect(editing).toContain('<PlanDayEditor')
    expect(editing).not.toContain('<PlanDaySection')
    expect(viewing).toContain('<PlanDaySection')
    expect(editor).not.toContain('addPlaceAction')
  })
})

describe('담기 성공 후 화면에 남는다 (#370)', () => {
  const source = readSource('src/features/plan/plan-add-place-view.tsx')

  /*
    일자편집 명세 F5(396행)는 원래 "그 일자로 replace 이동" 이었다. #370 이 뒤집었다 —
    지도에서 여러 곳을 연달아 담으려면 화면에 남아야 한다. 피드백은 토스트와
    "이미 담았어요" 이고, 돌아가기는 헤더의 BackLink 다.
  */
  /*
    **onAdded 는 확인 대기만 지운다** (#1383 · D24-4) — 이동하지 않는다. 담자마자 나가면 연달아 담을 수
    없다(#370). 예전에는 `onAdded` 를 아예 넘기지 않는 것으로 이것을 잠갔다.
  */
  it('onAdded 는 확인 대기를 지우는 것뿐이다 — 담자마자 나가면 연달아 담을 수 없다', () => {
    expect(source).toContain('usePlanAddPlace({ planId, onAdded: clearConfirming })')
    expect(source).toContain('const clearConfirming = useCallback(() => setConfirming(null), [])')
  })

  it('담기 경로에서 일정 상세로 replace 하지 않는다', () => {
    expect(source).not.toContain('router.replace(`/plans/${planId}#')
  })
})

/*
  **불변식은 "행과 목록이 같은 왼쪽 선에 선다" 다.** 인셋은 목록(`PlanAddPlaceRows`)이 한 번만
  주고 행은 좌우 여백을 갖지 않는다. 스켈레톤도 같은 목록을 써서 실데이터로 바뀔 때 뛰지 않는다.
*/
describe('행과 그 행을 담는 목록이 같은 인셋에 선다 (#451)', () => {
  const AXIS = /^<ul[^>]*class="[^"]*\bpx-6\b[^"]*\bmd:px-0\b/

  it('인셋은 목록이 준다 — 행은 좌우 여백을 갖지 않는다', () => {
    const list = renderToStaticMarkup(
      createElement(PlanAddPlaceRows, { children: createElement('li') }),
    )

    expect(list).toMatch(AXIS)
    expect(renderRow()).not.toMatch(/class="[^"]*\b(md:)?px-(5|6|10)\b[^"]*"><(div|li)/)
    expect(/^.*?<li class="[^"]*"/.exec(renderRow())?.[0]).not.toMatch(/\bpx-/)
  })

  it('골격도 같은 목록이라 같은 선에 서고 aria-busy 를 단다', () => {
    const markup = renderToStaticMarkup(createElement(PlanAddPlaceSkeleton, {}))

    expect(markup).toMatch(AXIS)
    expect(markup).toMatch(/^<ul aria-busy="true"/)
  })

  /* #1289 — 지도가 실패하면 축소판 폴백 행을 그리지 않고 **담기 목록 보기로 옮긴다** */
  it('지도가 실패하면 담기 목록 보기로 옮긴다 — 축소판 폴백 행을 넘기지 않는다', () => {
    const code = stripComments(readSource('src/features/plan/plan-add-place-view.tsx'))

    expect(code).toContain('fallbackHref={listHref}')
    expect(code).not.toContain('renderListRow=')
  })
})

/** 담기 목록 화면 전체. `detail` 을 주지 않으면 상세를 기다리는 상태다 */
function renderListView(detail?: PlanDetail) {
  const client = new QueryClient()
  if (detail !== undefined) client.setQueryData(planKeys.detail(planDetail.planId), detail)

  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        ToastProvider,
        null,
        createElement(PlanAddPlaceView, {
          planId: planDetail.planId,
          day: 1,
          filters: PLACES_DEFAULT_FILTERS,
          view: 'list',
          listHref: '/plans/1/days/1/add?view=list',
          mapHref: '/plans/1/days/1/add',
        }),
      ),
    ),
  )
}

describe('담기 목록 화면의 틀 (#451)', () => {
  it('main 하나 안에 h1 과 일정으로 돌아가는 링크, 지도 보기 링크가 선다', () => {
    const markup = renderListView(planDetail)

    expect(markup.match(/<main id="main-content"/g)).toHaveLength(1)
    expect(markup).toContain(`>${messages.plan.addPlaceTitle.replace('{day}', '1')}</h1>`)
    expect(markup).toContain(`href="/plans/${planDetail.planId}#day1"`)
    expect(markup).toContain('href="/plans/1/days/1/add"')
  })

  /* 건너뛰기 링크와 도착지는 함께 있거나 함께 없다. 링크만 서면 눌러도 아무 데도 못 간다 */
  it('목록이 선 상태에는 건너뛰기 링크와 도착지가 있다', () => {
    const markup = renderListView(planDetail)

    expect(markup).toContain('href="#plan-add-place-list"')
    expect(markup).toContain('id="plan-add-place-list" tabindex="-1"')
  })

  it('상세를 기다리는 상태에는 건너뛰기 링크도 도착지도 없다', () => {
    expect(renderListView(undefined)).not.toContain('plan-add-place-list')
  })

  it('페이지가 열 구분선을 그리지 않는다', () => {
    const page = readSource('app/(main)/plans/[planId]/days/[day]/add/page.tsx')

    expect(page).not.toContain('lg:border-l')
  })
})

const PHOTO = 'http://tong.visitkorea.or.kr/cms/resource/60/2666460_image2_1.jpg'

describe('장소 담기 사진 — 변경 금지면 자르지 않는다 (#1546)', () => {
  it.each([
    ['Type3', 'object-contain'],
    ['Type4', 'object-contain'],
    ['Type1', 'object-cover'],
    [null, 'object-cover'],
  ])('%s 는 %s 로 그린다', (cpyrhtDivCd, expected) => {
    expect(renderRow({ place: { ...placeSummary, firstImage: PHOTO, cpyrhtDivCd } })).toContain(
      expected,
    )
  })

  it('이 칸이 없는 옛 응답이면 지금처럼 칸을 채운다', () => {
    expect(renderRow({ place: { ...placeSummary, firstImage: PHOTO } })).toContain('object-cover')
  })
})
