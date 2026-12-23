import { EmergencyListView } from '@/features/emergency/emergency-list-view'
import { EmergencyMapView } from '@/features/emergency/emergency-map-view'
import { messages } from '@/lib/messages'
import { pageMetadata } from '@/lib/seo/page-metadata'
import { parseEmergencyBoardParams, toEmergencyBoardQuery } from '@/lib/url/emergency-filters'
import { EMERGENCY_DEFAULT_VIEW, parseViewMode, viewModeHref } from '@/lib/url/view-mode'

/** 정규 주소는 쿼리(권역·필터·보기) 없는 `/emergency` 다 (#1130) */
export const metadata = pageMetadata({
  title: `${messages.seo.emergencyTitle} · 혼디가개`,
  description: messages.seo.emergencyDescription,
  path: '/emergency',
})

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * 주변 병원 · 약국.
 *
 * **서버 프리페치가 없다.** 조회에 `lat`/`lng` 가 필수인데 좌표는 브라우저에만 있어
 * 서버가 무엇을 조회할지 모른다 (`architecture-guide.md` §9 확정표에 이 화면 행이 있다).
 *
 * 제목·탭·칩은 두 보기가 같은 것을 쓴다. 지도 보기는 1024 부터 왼쪽 480 칸과 지도로 갈린다.
 *
 * **`searchParams` 를 프리페치가 아니라 토글 링크를 만들려고 읽는다.** 조건은 클라이언트
 * 훅(`useEmergencyNav`)이 다시 읽지만, 보기 전환 링크는 서버에서 조립되므로 조건을 여기서
 * 한 번 더 붙여야 한다 — 비워 두면 목록↔지도 전환이 좁힌 조건을 통째로 버린다.
 * parse → serialize 왕복이라 손으로 고친 값도 여기서 정규화된다.
 */
export default async function EmergencyPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const view = parseViewMode(params, EMERGENCY_DEFAULT_VIEW)
  const query = toEmergencyBoardQuery(parseEmergencyBoardParams(params))
  const listHref = viewModeHref('/emergency', query, 'list', EMERGENCY_DEFAULT_VIEW)
  const mapHref = viewModeHref('/emergency', query, 'map', EMERGENCY_DEFAULT_VIEW)

  if (view === 'map') {
    return (
      <main id="main-content">
        <EmergencyMapView listHref={listHref} />
      </main>
    )
  }

  // 폭·바닥·제목은 목록 보기가 갖는다 — 제목이 고른 조건을 읽어 바뀌고 조건은 클라이언트가 쥔다
  return <EmergencyListView mapHref={mapHref} />
}
