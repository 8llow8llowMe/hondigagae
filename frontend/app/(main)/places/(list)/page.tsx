import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { ButtonLink } from '@/components/button'
import { MapIcon } from '@/components/icons'
import { SkipLink } from '@/components/skip-link'
import { PlaceFilterChips } from '@/features/place/place-filter-chips'
import { PlaceFilterPetSync } from '@/features/place/place-filter-pet-sync'
import { PlaceListBasis } from '@/features/place/place-list-basis'
import { PlaceListView } from '@/features/place/place-list-view'
import { PlaceMapView } from '@/features/place/place-map-view'
import { PlacePageFrame, PlacePageTitle } from '@/features/place/place-page-frame'
import { PlaceSearchField } from '@/features/place/place-search-field'
import { placeKeys } from '@/features/place/queries'
import { placeDetailPath, placeListPath, type PlaceSlice } from '@/lib/api/place'
import { serverFetch } from '@/lib/api/server'
import { readSession } from '@/lib/auth/session'
import { messages } from '@/lib/messages'
import { getServerQueryClient } from '@/lib/query/query-client'
import { pageMetadata } from '@/lib/seo/page-metadata'
import {
  parsePlaceFilters,
  PLACES_DEFAULT_FILTERS,
  toPlaceFilterQuery,
} from '@/lib/url/place-filters'
import { PLACE_PREVIEW_KEY, readPlacePreviewParam } from '@/lib/url/place-preview'
import { parseViewMode, PLACES_DEFAULT_VIEW, viewModeHref } from '@/lib/url/view-mode'
import type { PlaceDetail } from '@/types/place'

/**
 * **정규 주소는 필터 없는 `/places` 다** (#1130). 필터·보기 쿼리 조합마다 같은 목록이 다른
 * URL 로 색인되지 않게 한다. 조합별 검색어 페이지는 랜딩(#1134)이 맡는다.
 */
export const metadata = pageMetadata({
  title: `${messages.seo.placesTitle} · 혼디가개`,
  description: messages.seo.placesDescription,
  path: '/places',
})

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function PlacesPage({ searchParams }: { searchParams: SearchParams }) {
  const resolved = await searchParams
  /* **이 화면의 기본 조건은 `동반 가능만`이다** (#1379) — 빈 URL 이 그 상태다. `ALL` 이 끈 상태 */
  const filters = parsePlaceFilters(resolved, PLACES_DEFAULT_FILTERS)
  /*
    **공개 화면인데 로그인 여부가 필요하다** (#200). 필터의 반려견 크기 축이 내 반려견을
    기준으로 걸러서, 필터 컴포넌트가 보호 리소스(`GET /members/me/pets`)를 조회한다.
    미로그인에는 그 요청을 내지 않아야 하므로 여기서 판정해 내려보낸다 —
    `(main)/layout.tsx` 가 프리페치를 `session !== null` 로 막는 것과 같은 규칙이다.
  */
  const authed = (await readSession()) !== null
  /*
    **이 화면의 기본 보기는 지도다** (`PLACES_DEFAULT_VIEW`). 그래서 `/places` 가 지도이고
    목록이 `?view=list` 로 붙는다 — 링크를 만드는 쪽과 파싱하는 쪽에 **같은 기본값**을
    넘겨야 한다. 어긋나면 토글이 가리키는 보기와 페이지가 그리는 보기가 달라진다.
  */
  const view = parseViewMode(resolved, PLACES_DEFAULT_VIEW)
  const filterQuery = toPlaceFilterQuery(filters, PLACES_DEFAULT_FILTERS)
  const listHref = viewModeHref('/places', filterQuery, 'list', PLACES_DEFAULT_VIEW)
  const mapHref = viewModeHref('/places', filterQuery, 'map', PLACES_DEFAULT_VIEW)

  // 요청마다 새 인스턴스 — 모듈 스코프 공유는 요청 간 데이터 유출이다
  const queryClient = getServerQueryClient()

  // 프리페치 실패를 화면 전체 실패로 만들지 않는다. 실패하면 클라이언트가 재조회한다.
  //
  // retry: false 가 중요하다. 전역 기본값(5xx 2회 재시도)을 그대로 쓰면 백엔드가
  // 느리거나 죽었을 때 **서버 렌더가 재시도 백오프만큼 통째로 블로킹된다**
  // (실측: 게이트웨이 다운 시 GET /places 가 3.1초). 서버는 한 번만 시도하고
  // 실패하면 즉시 넘긴다 — 재시도는 클라이언트가 사용자 조작으로 수행한다.
  /*
    **고른 장소(`?place=`)도 서버가 받는다** (#1227 · architecture-guide.md §9 "첫 화면은 별도 조회
    금지"). 공유 링크로 들어오면 미리보기가 첫 화면에 서는데, 받지 않으면 이름 자리가 골격으로
    비었다가 채워진다. 키는 상세 화면과 같다 — `상세 보기` 로 넘어가도 그대로 쓰인다.
    **판정 둘(적합도 · 산책)은 받지 않는다** — 반려견 조건이 클라이언트 스토어에 있어 서버가 같은 키를
    만들 수 없다. 실패는 삼킨다 — 미리보기가 클라이언트에서 다시 묻고, 목록은 그대로 서야 한다.
  */
  const previewId = view === 'map' ? readPlacePreviewParam(resolved[PLACE_PREVIEW_KEY]) : null

  await Promise.all([
    queryClient
      .prefetchInfiniteQuery({
        queryKey: placeKeys.list(filters),
        queryFn: () => serverFetch<PlaceSlice>(placeListPath(filters, null)),
        initialPageParam: null as string | null,
        retry: false,
      })
      .catch(() => undefined),
    previewId === null
      ? undefined
      : queryClient
          .prefetchQuery({
            queryKey: placeKeys.detail(previewId),
            queryFn: () => serverFetch<PlaceDetail>(placeDetailPath(previewId)),
            retry: false,
          })
          .catch(() => undefined),
  ])

  /*
    지도 보기는 **레일 2단 레이아웃을 쓰지 않는다.** 아트보드 05 는 지도가 바탕이고
    목록이 그 위에 얹히는 구조라, 필터 레일을 함께 두면 지도가 세 번 접힌다.
    필터는 목록과 공유하므로 URL 에 그대로 남아 있고 목록으로 돌아가면 다시 보인다.
  */
  if (view === 'map') {
    return (
      <main id="main-content">
        <HydrationBoundary state={dehydrate(queryClient)}>
          {/* 보기 전환 링크를 페이지가 만든다 — 지도 컴포넌트가 '/places' 를 알 이유가 없다 */}
          <PlaceMapView
            filters={filters}
            authed={authed}
            searchable
            listHref={listHref}
            mapHref={mapHref}
            // 지도를 못 띄우면 이 목록 보기로 옮긴다 (#1289)
            fallbackHref={listHref}
            /* 고른 장소를 미리보기로 보이고 `?place=` 에 남긴다 (#1227) — 담기 지도는 켜지 않는다 */
            preview
            /* 병원 · 약국 함께 보기 토글 (#1286) — 누르기 전에는 시설 조회가 나가지 않는다 */
            facilityLayer
            /* 제목 · 목록이 지도와 나란히 서는 한 화면 배치 */
            board
            /* 첫 화면을 첫 결과에 맞춘다 — 기본 시야는 모바일에서 핀 몇 개만 보였다 (#1379) */
            fitResults
          />
        </HydrationBoundary>
      </main>
    )
  }

  return (
    <PlacePageFrame>
      {/*
        반려견이 바뀌면(헤더 스위처 · 삭제 폴백) 체구 필터 URL 을 맞춘다 (#1301 D1-2 ②). 필터 칩이
        아니라 보기에 한 번 둔다. 지도 갈래는 `PlaceMapView` 가 자기 것을 둔다
      */}
      <PlaceFilterPetSync filters={filters} authed={authed} />

      {/* 제목보다 앞에 둔다. 숨은 자리가 헤더 뒤라 화면에 비치지 않는다 */}
      <div className="relative">
        <SkipLink href="#place-list">{messages.common.skipToList}</SkipLink>
      </div>
      <PlacePageTitle
        title={messages.place.pageTitle}
        trailing={
          <ButtonLink href={mapHref} variant="secondary" leading={<MapIcon size={18} />}>
            {messages.place.showMap}
          </ButtonLink>
        }
      />

      {/* 검색과 칩을 건너뛰고 바로 목록으로 가는 링크 (#472). `relative` 는 링크가 뜰 자리다 */}
      <div className="relative">
        <PlaceSearchField filters={filters} />
        <PlaceFilterChips filters={filters} authed={authed} />
      </div>

      <div id="place-list" tabIndex={-1} className="outline-none">
        <div className="px-6 pt-1 pb-2 md:px-0 lg:pb-5">
          <PlaceListBasis filters={filters} authed={authed} />
        </div>
        <HydrationBoundary state={dehydrate(queryClient)}>
          <PlaceListView filters={filters} authed={authed} />
        </HydrationBoundary>
      </div>
    </PlacePageFrame>
  )
}
