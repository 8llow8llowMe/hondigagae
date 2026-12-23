import { notFound } from 'next/navigation'

import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { placeKeys } from '@/features/place/queries'
import { PlanAddPlaceView } from '@/features/plan/plan-add-place-view'
import { planKeys } from '@/features/plan/queries'
import { ApiError } from '@/lib/api/error'
import { placeListPath, type PlaceSlice } from '@/lib/api/place'
import { planDetailPath } from '@/lib/api/plan'
import { serverFetch } from '@/lib/api/server'
import { readSession } from '@/lib/auth/session'
import { messages } from '@/lib/messages'
import { addPlaceListOrigin } from '@/lib/plan/add-place-focus'
import { getServerQueryClient } from '@/lib/query/query-client'
import {
  parsePlaceFilters,
  PLACES_DEFAULT_FILTERS,
  toPlaceFilterQuery,
} from '@/lib/url/place-filters'
import { parseViewMode, PLAN_ADD_DEFAULT_VIEW, viewModeHref } from '@/lib/url/view-mode'
import type { PlanDetail } from '@/types/plan'

/**
 * 일자에 담을 장소를 고르는 화면 — 세부명세 F2.
 *
 * **`loading.tsx` 를 두지 않는다.** 아래 `notFound()` 가 HTTP 상태를 바꿔야 하는데,
 * Suspense 경계가 있으면 응답이 먼저 스트리밍돼 soft 404 가 된다
 * (`plans/[planId]/page.tsx` 와 같은 이유, architecture-guide.md §7).
 *
 * 프리페치가 둘이다 — **일정 상세**(어느 일자에 무엇이 담겼는지)와 **장소 목록 첫 장**(목록 보기는
 * 그 상세에서 낸 기준점의 거리순, #1217).
 * 상세는 `fetchQuery` + try/catch 라 404 를 404 로 낼 수 있고, 목록은 실패해도 화면을
 * 세우고 클라이언트가 다시 조회한다.
 */
/**
 * 보호 화면이라 크롤러가 못 들어오지만 **탭 제목은 필요하다** — `(main)` 의 다른 라우트가
 * 전부 갖고 있고, 없으면 이 화면만 `혼디가개` 로 뜬다. 일정 제목을 넣으려면 백엔드를 한 번
 * 더 불러야 해서 정적 문구로 둔다.
 */
export const metadata = {
  title: `${messages.plan.addPlacePageTitle} · 혼디가개`,
}

type Params = Promise<{ planId: string; day: string }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function PlanAddPlacePage({
  params,
  searchParams,
}: {
  params: Params
  searchParams: SearchParams
}) {
  const { planId, day: rawDay } = await params

  /*
    **경로의 `day` 를 여기서 막는다.** 백엔드 `@PathVariable int` 라 숫자가 아니면 400 인데,
    그건 요청을 보내야 알 수 있다. 형식이 틀린 주소는 없는 페이지다.
    `1` 미만도 막는다 — `@Min(1)` 이다 (E1 규칙 5). 기간 상한은 `totalDays` 를 알아야
    해서 화면이 판단한다.
  */
  if (!/^\d+$/.test(rawDay)) notFound()
  const day = Number(rawDay)
  if (day < 1) notFound()

  const resolved = await searchParams
  /*
    **기본은 `동반 가능만` 이다** (#1383 · 일정상세-세부명세 D24-4) — 반려견 일정에 담는 화면이다.
    필터 컨트롤은 `placeFilterDefaults(pathname)` 로 같은 값을 본다. 어긋나면 칩이 가리키는 조건과
    페이지가 조회한 조건이 갈린다.
  */
  const filters = parsePlaceFilters(resolved, PLACES_DEFAULT_FILTERS)

  /*
    **이 화면의 기본 보기도 지도다** (`PLAN_ADD_DEFAULT_VIEW`, #370). 링크를 만드는 쪽과
    파싱하는 쪽에 **같은 기본값**을 넘겨야 한다 — 어긋나면 토글이 가리키는 보기와
    페이지가 그리는 보기가 달라진다.
  */
  const view = parseViewMode(resolved, PLAN_ADD_DEFAULT_VIEW)
  const basePath = `/plans/${planId}/days/${rawDay}/add`
  const filterQuery = toPlaceFilterQuery(filters, PLACES_DEFAULT_FILTERS)
  const listHref = viewModeHref(basePath, filterQuery, 'list', PLAN_ADD_DEFAULT_VIEW)
  const mapHref = viewModeHref(basePath, filterQuery, 'map', PLAN_ADD_DEFAULT_VIEW)

  // 보호 경로다 — `proxy.ts` 의 PROTECTED_PATHS 에 '/plans' 가 이미 있다
  const session = await readSession()

  // 요청마다 새 인스턴스 — 모듈 스코프 공유는 요청 간 데이터 유출이다
  const queryClient = getServerQueryClient()

  let detail: PlanDetail | undefined
  try {
    detail = await queryClient.fetchQuery({
      queryKey: planKeys.detail(planId),
      queryFn: () =>
        serverFetch<PlanDetail>(planDetailPath(planId), { accessToken: session?.accessToken }),
      // 전역 기본값(5xx 2회)을 상속하면 서버 렌더가 재시도 백오프만큼 블로킹된다
      retry: false,
    })
  } catch (error) {
    // 백엔드는 **본인 소유가 아니어도 404** 다 — 화면도 존재 여부를 흘리지 않는다
    if (error instanceof ApiError && error.kind === 'not-found') notFound()
  }

  /*
    **목록 보기는 그날 기준점에서 거리순이다** (#1217). 클라이언트(`PlanAddPlaceView`)와 **같은 함수**
    (`addPlaceListOrigin`)로 같은 상세에서 점을 내야 key 가 맞아 하이드레이션이 성립한다. 상세를 못 받았으면
    (5xx 등 — 위 catch) 클라이언트도 조회를 미루므로 목록을 프리페치하지 않는다.

    **지도 보기는 좌표 없는 key 그대로다** — `PlaceMapView` 의 목록이 그 key 를 쓴다.
  */
  const origin = view === 'list' ? addPlaceListOrigin(detail, day) : null
  if (origin !== undefined) {
    await queryClient
      .prefetchInfiniteQuery({
        queryKey: placeKeys.list(filters, origin),
        queryFn: () => serverFetch<PlaceSlice>(placeListPath(filters, null, origin)),
        initialPageParam: null as string | null,
        retry: false,
      })
      .catch(() => undefined)
  }

  /*
    **지도 보기는 레일 2단을 쓰지 않는다.** 280 레일을 함께 두면 지도가 세 번 접힌다
    (`places/(list)/page.tsx` 와 같은 판단). 필터는 패널·시트 머리가 맡고 URL 에 남아
    있으므로 목록으로 돌아가면 레일에 다시 보인다.
  */
  if (view === 'map') {
    return (
      <main id="main-content">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <PlanAddPlaceView
            planId={planId}
            day={day}
            filters={filters}
            view="map"
            listHref={listHref}
            mapHref={mapHref}
          />
        </HydrationBoundary>
      </main>
    )
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PlanAddPlaceView
        planId={planId}
        day={day}
        filters={filters}
        view="list"
        listHref={listHref}
        mapHref={mapHref}
      />
    </HydrationBoundary>
  )
}
