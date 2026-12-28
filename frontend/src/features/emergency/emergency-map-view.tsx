'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'

import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { ChevronLeftIcon, ChevronRightIcon, ListIcon } from '@/components/icons'
import { EmergencyFilterChips } from '@/features/emergency/emergency-filter-chips'
import { EmergencyMapPanel } from '@/features/emergency/emergency-map-panel'
import { EmergencyMapSkeleton } from '@/features/emergency/emergency-map-skeleton'
import { EmergencySearchField } from '@/features/emergency/emergency-search-field'
import {
  arrangeFacilities,
  EmergencySource,
  EmptyResult,
  facilityListTitle,
  WidenButton,
} from '@/features/emergency/emergency-section'
import { FeatureSkeleton } from '@/features/emergency/emergency-skeleton'
import {
  emergencyBasisLabel,
  emergencyBasisPlace,
  emergencyTitle,
} from '@/features/emergency/emergency-summary-line'
import {
  applyFilters,
  countsAreComplete,
  facilityCounts,
  narrowByKeyword,
  open24Note,
} from '@/features/emergency/facility-filters'
import { laterFacilities } from '@/features/emergency/facility-order'
import { FacilityFeature, FEATURE_BOX_CLASS } from '@/features/emergency/facility-row'
import { LaterFacilityGroups } from '@/features/emergency/later-facilities'
import { PositionFallbackHead } from '@/features/emergency/position-fallback-head'
import { useEmergencyBoard } from '@/features/emergency/use-emergency-board'
import type { MapPin } from '@/features/map/map-canvas'
import { MapLocateButton } from '@/features/map/map-locate-button'
import { ResearchHereButton } from '@/features/map/research-here-button'
import { useMapFailureFallback } from '@/features/map/use-map-failure-fallback'
import { PageHead } from '@/features/plan/page-shell'
import { toFacilityPin } from '@/lib/emergency/facility-pin'
import { formatDistance } from '@/lib/format/distance'
import { type LatLng, SELECTED_FACILITY_MAP_LEVEL, toLatLng } from '@/lib/geo/coord'
import type { PositionResult } from '@/lib/geo/current-position'
import { shouldOfferResearch } from '@/lib/map/research-offer'
import type { MapSdkFailure } from '@/lib/map/sdk'
import { boundsCenter, isWithinBounds, type MapBounds } from '@/lib/map/viewport'
import { visibleCountLabel } from '@/lib/map/visible-count'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'
import type { NearbyFacilityItem } from '@/types/emergency'

/**
 * **`ssr: false` 가 필수다.** SDK 가 `window` 를 읽어 서버 렌더에서 깨진다
 * (docs/external-api-guide.md §1).
 */
const MapCanvas = dynamic(
  () => import('@/features/map/map-canvas').then((module) => module.MapCanvas),
  { ssr: false },
)

/**
 * 병원·약국 지도 보기. 지도는 하나이고 자리만 폭마다 다르다.
 *
 * - 모바일: 머리(제목·탭·칩) → 남은 높이를 채우는 지도 → 한 곳의 전화 카드. 목록은 `목록` 버튼으로 간다.
 * - 태블릿: 머리 → 지도 460 → 그 아래 목록.
 * - 1024 이상: 왼쪽 480 칸에 머리와 목록, 오른쪽에 화면 높이만큼 붙어 있는 지도.
 *
 * **지도를 옮겨도 재조회하지 않는다.** 재조회하면 `distanceMeters` 가 지도 중심 기준이
 * 되어 거리가 거짓이 된다. 이동은 이미 받은 배열을 거를 뿐이고, 반경 밖으로 나가면
 * `이 지역에서 찾기` 를 권한다.
 */
// 높이는 `globals.css` 가 정한다 — 화면을 채우는 것은 모바일, 붙어 있는 지도는 1024 이상이다
const MAP_PAGE_CLASS = 'map-page-height flex flex-col'
const MAP_AREA_CLASS =
  'map-side-height order-2 flex min-h-0 flex-1 flex-col md:relative md:block md:h-115 md:flex-none lg:sticky lg:top-(--header-h) lg:mt-0'

export function EmergencyMapView({ listHref }: { listHref: string }) {
  const board = useEmergencyBoard()

  const [bounds, setBounds] = useState<MapBounds | null>(null)
  /*
    **카메라가 마지막으로 놓은 지도 중심** (#578). 재검색을 권할지는 `board.anchor` 가
    아니라 이것과 비교해 정한다.

    `camera` 는 기준점을 화면 위쪽 35%(`JEJU_MAP_SEA_RATIO`) 지점에 놓으므로 **지도
    중심은 기준점보다 남쪽**이고, 그 거리는 확대 단계에 비례해 커진다(첫 화면 4~5.5km).
    기준점과 비교하면 그 의도된 오프셋이 "사용자가 옮겼다" 로 읽혀, 조작 0회에서
    버튼이 뜨고 누를 때마다 지도가 남하했다.

    **사용자가 끄는 동안에는 갱신되지 않는다** — `camera` 는 기준점·반경이 바뀔 때만
    다시 만들어진다(`useEmergencyBoard`). 그래서 이 값은 "우리가 놓은 자리" 로 남고,
    드래그가 벌린 거리가 그대로 잰다.
  */
  const [cameraCenter, setCameraCenter] = useState<LatLng | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  /*
    선택 순간의 `bounds` 를 얼려 둔다 (B1).

    **선택하면 지도가 `SELECTED_FACILITY_MAP_LEVEL`(4)까지 확대된다** — `setLevel(animate)
    + panTo` 로. 예전 관찰은 *"카카오 SDK 가 이 애니메이션 이동에서는 쓸 만한 `idle` 을
    내지 않는다(10초를 기다려도 `onIdle` 이 다시 안 온다)"* 였고, 그래서 `bounds` 가
    안 바뀌어 목록이 저절로 살아남았다.

    **그 "안 바뀜" 에 기대지 말라고 적어 둔 것이 맞았다.** 2026-09-23 브라우저 실측에서
    **카카오는 이 애니메이션 이동에서도 `idle` 을 낸다** — `bounds` 가 좁아진 레벨 4
    영역으로 실제로 갱신된다. 그래서 이 상태가 없으면 목록이 4곳 안팎으로 줄어 다음
    행을 이어 누를 수 없다(반경 10km 에 136곳 —
    `docs/.../emergency-map-unification-design.md` §4). **선택이 살아 있는 동안 쓸
    `inBounds` 를 선택 시점의 값으로 명시적으로 고정한다** — 이제는 예방이 아니라
    실제로 그 일을 막고 있는 코드다. 수동 드래그는 여전히 `bounds` 를 갱신하고(§5-2),
    얼림은 선택을 풀어도 남았다가 사용자가 지도를 옮기면 풀린다(아래 `userMovingRef`).
  */
  const [frozenBounds, setFrozenBounds] = useState<MapBounds | null>(null)
  /*
    `bounds` 가 지금 실제 지도 프레임과 맞는지 (B1 후속).

    선택 시 `MapCanvas` 가 `setLevel(animate) + panTo` 로 레벨 4 까지 확대한다.
    그 이동이 `idle` 을 내기까지 **한 박자가 빈다** — 그동안 `bounds` 는 확대 전
    프레임 그대로다 (예전 관찰은 그 `idle` 이 아예 안 온다는 것이었는데, 2026-09-23
    실측에서는 온다. 위 `frozenBounds` 설명 참고 — 어느 쪽이든 "아직 못 잰 구간" 이
    있다는 사실은 같다). `frozenBounds` 는 선택이 풀리면 비워지지만, 그렇다고
    `bounds` 가 갑자기 최신이 되는 것은 아니다: 지도는 여전히 확대된 채로 남아 있고
    (`MapCanvas` 는 `selectedId` 가 `null` 이 돼도 되돌아가지 않는다 — 그 효과는
    `selectedId === null` 이면 그냥 return 한다), 실제 팬/줌이 일어나 `onIdle` 이
    다시 올 때까지 `bounds` 는 선택 이전 값 그대로다. 그 상태에서 캡션이 "지도에
    보이는 136곳" 이라고 말하면 거짓이다 — 화면은 도로 단계인데 숫자는 반경
    10km 기준이기 때문이다. 그래서 **`selectedId` 와 별개로** 이 플래그를 둔다:
    선택하는 순간 켜고(`handleSelect`), 진짜 `idle` 이 올 때만 끈다(`handleBounds`).
  */
  const [boundsStale, setBoundsStale] = useState(false)
  const [panelOpen, setPanelOpen] = useState(true)
  /** 손잡이의 `aria-controls` — 접는 대상인 1024 이상의 왼쪽 칸 */
  const stackId = useId()
  const [failure, setFailure] = useState<MapSdkFailure | null>(null)
  // 실패하면 목록 보기로 옮긴다 — 안내 화면을 그리지 않는다 (#1289)
  useMapFailureFallback(failure, listHref)

  /*
    **선택을 풀어도 얼린 영역은 그대로 둔다** (#933).

    예전에는 선택이 풀리는 순간 `frozenBounds` 를 비웠다. 그런데 그때 `bounds` 는 이미
    선택-확대가 낸 `idle` 로 **레벨 4 프레임**이 돼 있다(위 `frozenBounds` 설명의
    2026-09-23 실측) — 그래서 고른 행을 다시 눌러 해제하면 목록이 114곳에서 "지도에
    보이는 12곳" 으로, 밀도가 낮은 곳에서는 **고른 그 한 곳만** 남았다(2026-09-25 실측).
    해제는 "그만 볼게" 지 "지금 확대된 프레임만 보여줘" 가 아니다.

    얼림은 이제 **사용자가 지도를 직접 옮긴 뒤**에 풀린다 — `MapCanvas.onUserMove`
    (끌기·휠·핀치·더블클릭) 가 온 뒤의 첫 `idle` 에서(`handleBounds`), 또는 고른 동안
    옮겼다면 해제하는 그 순간(`handleSelect`). `idle` 만으로는 가를 수 없다: 선택-확대가
    내는 `idle` 은 이동 거리에 따라 300ms ~ 1.3s 뒤에 와서(2026-09-25 실측), 시간으로
    잘라 두면 멀리 이어 고른 행에서 그 `idle` 이 사용자의 이동으로 세어졌다.

    반경·위치가 바뀌면 여전히 즉시 푼다 — 아래 해제 effect.
  */
  /** 사용자가 옮기기 시작했다 — 다음 `idle` 이 그 이동이 끝난 영역이다 */
  const userMovingRef = useRef(false)
  /** 얼린 뒤 사용자가 지도를 옮겼는가 — 해제·다음 선택이 새 `bounds` 를 쓸지 정한다 */
  const frameMovedRef = useRef(false)
  /** `handleBounds` 는 `[]` 의존성이라 지금 선택을 ref 로 읽는다 */
  const selectedIdRef = useRef(selectedId)
  selectedIdRef.current = selectedId

  /*
    선택이 딛고 선 전제 — `handleSelect` 가 고를 때의 `radius`·`position` 를
    담아 둔다 (review #353, Finding 1 + 2).

    렌더에 쓰이지 않아 `useState` 가 아니라 `ref` 다 — 여기 값이 바뀐다고 다시
    그릴 것이 없다. 아래 해제 effect 만 읽는다.
  */
  const selectionAnchorRef = useRef<{ radius: number; position: PositionResult | null } | null>(
    null,
  )

  const inRadius = board.query.data?.facilities ?? []

  /*
    ── 파이프라인 ───────────────────────────────────────────────────────────

    `inRadius` → `inBounds` → `visible`. **순서가 개수의 정확성을 정한다** —
    칩 개수는 `inBounds`(필터 적용 전)를 세고, 목록과 핀은 `visible` 을 쓴다.

    **좌표가 없는 시설은 영역 필터에서 살린다.** 지도가 판단할 수 없다는 이유로 병원을
    숨기면 안 된다 (`/places` 와 같은 규칙).

    **선택 중에는 `frozenBounds` 를 우선한다** — 바로 위 설명대로다.
  */
  const inBounds = useMemo(() => {
    const effectiveBounds = frozenBounds ?? bounds
    if (effectiveBounds === null) return inRadius

    return inRadius.filter((entry) => {
      const coord = toLatLng(entry)
      return coord === null || isWithinBounds(effectiveBounds, coord)
    })
  }, [inRadius, bounds, frozenBounds])

  const visible = useMemo(() => applyFilters(inBounds, board.filters), [inBounds, board.filters])

  /*
    **선택은 그것이 딛고 있던 전제가 깨지면 놓아준다** — 하나의 규칙으로 두 리뷰
    발견(review #353 Finding 1 · 2)을 함께 고친다.

    - **Finding 1**: 재조회(60초 `staleTime`)나 칩(필터)이 바뀌어 고른 시설이
      `visible` 에서 사라지면, 패널·핀·`aria-pressed` 어디에도 그 행이 없어
      다시 눌러 해제할 방법이 사라진다 — 세션이 끝날 때까지 `frozenBounds` 가
      풀리지 않는 영구 고착이었다.
    - **Finding 2**: `반경 넓히기`/반경 시트나 `내 위치` 는 "다른 영역을 보여줘"
      라는 명시적 조작이다. `radius`·`position` 이 바뀌면 카메라도(§ `camera`
      memo) 실제로 움직이는데, `frozenBounds` 가 옛 프레임을 붙들고 있으면
      목록·칩 개수가 늘지 않는다 — "넓히기" 를 눌렀는데 아무것도 안 넓어진
      것처럼 보인다.

    두 갈래 모두 "선택을 고른 순간의 전제(anchor)가 지금도 참인가" 로 통합된다:
    `handleSelect` 가 채우는 `selectionAnchorRef` 의 `radius`·`position` 이
    지금 값과 같고, 고른 시설이 여전히 `visible` 안에 있어야 유효하다
    (`isSelectionStillValid` — 순수 함수라 `emergency-map-view.test.ts` 가
    표로 고정한다). 셋 중 하나라도 깨지면 선택을 푼다. **얼림은 반경·위치가 바뀐
    갈래에서만 같이 푼다** (#933) — 필터로 고른 시설이 빠진 것은 영역이 바뀐 것이
    아니라서, 거기서 얼림을 풀면 목록이 확대된 프레임으로 줄어드는 결함이 재발한다.
    선택을 푼 뒤에도 얼림이 남아 있을 수 있으므로(위 `userMovingRef` 설명)
    반경·위치 검사는 `frozenBounds` 가 살아 있는 동안에도 돈다.

    **`idle` 을 트리거로 쓰지 않는다.** 선택-확대(`setLevel(animate) + panTo`)
    가 카카오 SDK 에서 쓸 만한 `idle` 을 내지 않는다는 사실은 위 `frozenBounds`
    doc-comment 가 설명하는 SDK 타이밍 사고다 — 그것이 바뀌어 `idle` 이 오기
    시작해도 이 effect 는 여전히 `visible` 멤버십과 anchor 로만 판단하므로
    영향받지 않는다. `idle` 로 풀도록 바꾸면 오히려 그 사고에 기대는 것이 되어
    좁아진 레벨 4 프레임으로 목록이 즉시 몇 곳까지 줄어드는, `frozenBounds` 를
    만든 이유 그 자체가 재발한다.

    **클러스터 클릭 확대는 일부러 그대로 얼어 있다.** `map-canvas.tsx` 의 클러스터
    오버레이는 두 단계 확대 + 팬으로 실제 `idle` 을 낸다(`bounds` 가 갱신된다).
    하지만 그때도 `frozenBounds` 가 우선이라 목록은 그대로다 — 이 effect 가
    고치는 두 발견과 달리 **고착이 아니다**: 고른 시설은 여전히 `visible` 안에
    있으므로(그 행을 다시 누르면) 언제든 풀 수 있다. `radius`/`position` 처럼
    "다른 영역을 보여줘" 로 볼 명시적 신호도 아니다. 그래서 anchor 에 클러스터
    확대는 넣지 않는다 — 알려진 잔존 동작이지 결함이 아니다.

    **무한 루프가 안 나는 이유.** 가드가 "선택도 얼림도 없으면 return" 이다 — 반경·위치
    갈래는 둘을 함께 비우므로 다음 렌더에서 즉시 return 하고, 시설이 빠진 갈래는
    `selectedId` 만 비워 다음 렌더부터는 반경·위치 검사만 남는다(그 값이 anchor 와
    같으면 아무것도 안 한다). 새로 고르면 `handleSelect` 가 anchor 를 다시 채우므로
    같은 판정이 그 새 선택에 대해 처음부터 다시 시작된다.

    **지도를 움직이지 않는다.** 여기서 하는 일은 상태를 하나 지우는 것뿐이다
    — `MapCanvas` 는 `selectedId` 가 `null` 이 되어도 카메라를 되돌리지 않고
    (아래 `handleSelect` doc-comment 참고). 수동 재클릭 해제와 동일한 보장이다.
  */
  useEffect(() => {
    // 선택도 얼림도 없으면 검사할 전제가 없다 — 루프 방지
    if (selectedId === null && frozenBounds === null) return

    const anchor = selectionAnchorRef.current
    if (anchor === null) return

    const areaChanged = anchor.radius !== board.radius || anchor.position !== board.position
    if (areaChanged) {
      setSelectedId(null)
      setFrozenBounds(null)
      return
    }

    if (selectedId === null) return

    const stillValid = isSelectionStillValid({
      anchorRadius: anchor.radius,
      anchorPosition: anchor.position,
      currentRadius: board.radius,
      currentPosition: board.position,
      selectedId,
      visible,
    })

    if (!stillValid) setSelectedId(null)
  }, [selectedId, frozenBounds, board.radius, board.position, visible])

  const pins: MapPin[] = useMemo(
    () =>
      /*
        **시설은 둥근 사각이다** (#1286 D7-2) — `/places` 의 병원 · 약국 층과 같은 모양이라 한 서비스에서 같은
        것은 같은 모양이다. 병원 십자 · 약국 알약 + 낮춤 채움은 `toFacilityPin` 이 정한다 — 등급 색을 마커에
        쓰지 않는다. 선택 모델은 그대로 `facilityId` 이고, 거리 캡션도 그대로다.
      */
      visible.map((entry) =>
        toFacilityPin(entry, {
          id: entry.facilityId,
          caption: board.showDistance ? formatDistance(entry.distanceMeters) : null,
        }),
      ),
    [visible, board.showDistance],
  )

  /*
    **고른 시설의 좌표** — 고른 동안 재검색 판정의 기준점이 된다 (`offerResearch`, 아래).

    `visible` 에서 찾는다: 선택이 살아 있는 한 그 행은 `frozenBounds` 덕분에 목록에
    남아 있고, 사라지면 해제 effect 가 선택을 놓아준다(위 `isSelectionStillValid`).
    좌표가 없는 시설이면 `null` 이다 — 그런 시설은 핀이 없어 카메라도 움직이지 않으므로
    기준점을 바꿀 이유가 없다.

    **쓰는 자리가 아니라 여기서 만든다.** 아래 `if (failure !== null)` 이 조기 반환이라,
    그 뒤에 두면 SDK 가 실패하는 순간 훅 개수가 줄어 React 가 터진다 — 폴백 목록이
    통째로 안 그려진다. e2e 가 잡았다 (`emergency-search.spec.ts` 의 지도 갈래 검색 2건:
    `MOCK_API=true` 라 카카오 키가 없어 **항상** 이 갈래로 온다).
  */
  const selectedCoord = useMemo(() => {
    if (selectedId === null) return null

    const entry = visible.find((item) => item.facilityId === selectedId)
    return entry === undefined ? null : toLatLng(entry)
  }, [selectedId, visible])

  const handleBounds = useCallback((next: MapBounds) => {
    // **`userMoved` 를 쓰지 않는다.** 재조회가 없으니 첫 `idle` 과 사용자 이동을
    // 가를 이유가 없다 — 어느 쪽이든 "지금 보이는 영역" 이 답이다
    setBounds(next)
    // 진짜 `idle` 이 왔다 — 지금부터 `bounds` 는 현재 지도 프레임을 신뢰할 수 있다
    setBoundsStale(false)

    // 우리가 건 이동(선택-확대 등)의 `idle` 은 얼림을 건드리지 않는다
    if (!userMovingRef.current) return
    userMovingRef.current = false

    // 사용자가 옮겼다. 고른 동안이면 표시만 해 두고(해제·다음 선택이 읽는다), 풀린 뒤면 얼림을 푼다
    if (selectedIdRef.current === null) setFrozenBounds(null)
    else frameMovedRef.current = true
  }, [])

  const handleUserMove = useCallback(() => {
    userMovingRef.current = true
  }, [])

  /*
    핀·행·제목 세 경로가 모두 이것을 부른다.

    **선택을 토글로 만든다 — 이미 고른 것을 다시 누르면 해제한다.** 닫기 버튼이 있던
    플로팅 선택 카드는 이미 삭제됐다 — 토글이 없으면 한 번 고른 뒤로는 세션 내내
    목록이 얼어붙는다(브라우저 실측 — 캡션이 `목록 136곳` 에 그대로 머무름).
    **해제가 얼림을 곧장 풀지는 않는다** (위 `userMovingRef` 설명) — 해제 뒤
    사용자가 지도를 옮겨야 풀린다. `MapCanvas.onBoundsChange` 의 `userMoved` 로 그
    "옮겼다" 를 가를 수 없는 것은, 그 값이 선택-확대가 낸 idle 을 포함해 **첫 idle 이후
    전부** `true` 이기 때문이다 — 그래서 입력 쪽 신호(`onUserMove`)를 따로 받는다.

    **해제는 어디로도 가지 않는다.** `frozenBounds` 를 다시 얼리는
    것은 **새로 고를 때**만이다 — 해제는 "그만 볼게" 라는 뜻이지 "다른 곳을 보여줘"
    가 아니다. 지도가 그 순간 움직이면 사용자가 두 번째 탭에서 화면이
    다시 튀는 것으로 느낀다.

    **`bounds` 를 이 순간 그대로 얼린다(새 선택에 한해).** 이후 지도가 확대되며
    `bounds` 가 바뀌어도(또는 안 바뀌어도) 목록은 지금 이 영역 기준으로 남는다.
    다른 행을 이어 고르면 그 시점의 `bounds` 로 다시 얼린다 — 그사이 수동 드래그가
    있었다면 그 갱신된 영역을 반영해야 하기 때문이다.

    **`boundsStale` 도 이 순간 켠다(새 선택에 한해).** 지금부터 `MapCanvas` 가
    보고 없이 지도를 확대한다는 것을 아는 유일한 지점이 여기다 — 해제 분기에서는
    켜지 않는다: 해제는 지도를 전혀 움직이지 않으므로(위 설명) 새로 켤 이유가
    없고, 그렇다고 여기서 끄지도 않는다 — 지도는 해제된 뒤에도 여전히 확대된
    채이므로 `bounds` 는 그대로 stale 이다. 끄는 것은 오직 `handleBounds` 뿐이다.

    **`selectionAnchorRef` 도 이 순간 채운다(새 선택에 한해).** 위 `visible` 아래
    해제 effect 가 "지금 `radius`·`position` 이 고를 때와 같은가" 를 판단할 때
    쓰는 기준값이다 — `frozenBounds` 와 같은 순간에 같이 얼려 둔다.
  */
  const handleSelect = useCallback(
    (id: string) => {
      if (selectedId === id) {
        // 해제 — 얼림은 남긴다. 고른 동안 사용자가 지도를 옮겼을 때만 여기서 푼다:
        // 그때 `bounds` 는 사용자가 맞춘 프레임이다 (위 `userMovingRef` 설명).
        // `boundsStale` 은 여기서 건드리지 않는다 — 지도가 실제로는 안 움직였으니
        // (바로 위 설명) `bounds` 가 그 사이 최신이 됐을 리 없다.
        setSelectedId(null)
        if (frameMovedRef.current) setFrozenBounds(null)
        frameMovedRef.current = false
        return
      }

      setSelectedId(id)
      // 이어 고르면 앞 선택이 얼린 영역을 물려받는다 — 지금 `bounds` 는 앞 선택이 확대한
      // 레벨 4 프레임이라, 그걸로 다시 얼리면 목록이 거기서 줄어든다. 사용자가 그사이
      // 옮겼으면 옮긴 프레임으로 얼린다.
      setFrozenBounds((frozen) => (frozen === null || frameMovedRef.current ? bounds : frozen))
      frameMovedRef.current = false
      setBoundsStale(true)
      selectionAnchorRef.current = { radius: board.radius, position: board.position }
      // 접어 둔 왼쪽 칸을 편다 — 고른 곳의 전화·길찾기와 앞뒤 목록이 거기 있다

      setPanelOpen(true)
    },
    [selectedId, bounds, board.radius, board.position],
  )

  /*
    ── SDK 실패 → 목록 보기로 옮기는 중 (#1289) ──────────────────────────────
    이동은 `useMapFailureFallback` 이 한다. 예전에는 여기서 안내 한 줄 + 위치 안내 + 검색 + 칩 + 보드를 다시
    세웠는데, 목록 보기(`EmergencyListView`)가 같은 일을 이미 한다 — 두 벌을 맞춰 두는 대신 그리로 보낸다.
  */
  if (failure !== null) return null

  const result = board.query.data ?? null
  const now = new Date()
  const waiting = board.position === null || board.query.isPending
  const { featured, rest } = arrangeFacilities(inBounds, board.filters, board.basis, now)
  const picked = visible.find((entry) => entry.facilityId === selectedId) ?? null
  /** 카드에 세울 한 곳 — 고른 곳이 먼저고, 고르기 전에는 지금 전화할 만한 곳이다 */
  const carded = picked ?? featured ?? visible[0] ?? null

  // 화면에 보이는 영역을 못 믿는 동안에는 "지도에 보이는" 이라고 말하지 않는다
  const hideViewportClaim = selectedId !== null || frozenBounds !== null || boundsStale
  const searched = narrowByKeyword(inBounds, board.filters.keyword)
  const counts = facilityCounts(searched, board.filters.type)
  const later = waiting ? null : laterFacilities(inBounds, board.filters, now)
  const showCounts = result !== null && countsAreComplete(result)

  const offerResearch = shouldOfferResearch({
    bounds,
    // 고른 동안에는 고른 시설이 기준이다 — 확대가 옮긴 자리를 사용자의 이동으로 읽지 않는다
    origin: selectedCoord ?? cameraCenter,
    radius: board.radius,
    suppressed: boundsStale,
  })

  const problem =
    waiting || visible.length > 0 ? null : (
      <PanelProblem board={board} inBounds={inBounds} radius={board.radius} />
    )

  return (
    <div
      className={cn(MAP_PAGE_CLASS, panelOpen && 'lg:grid lg:grid-cols-[480px_1fr] lg:items-start')}
    >
      {/* 1024 미만에서는 상자가 사라져 머리 → 지도 → 목록 순으로 한 줄로 선다 */}
      <div id={stackId} className={cn('contents lg:pb-10', panelOpen ? 'lg:block' : 'lg:hidden')}>
        <div className="md:border-border order-1 pt-1 pb-3 md:border-b md:px-10 md:pb-5 lg:pe-6">
          <PageHead
            back={{ href: '/', label: messages.emergency.backHome }}
            titleId="emergency-heading"
            title={emergencyTitle(board.filters)}
            trailing={
              <ButtonLink href={listHref} variant="secondary" leading={<ListIcon size={20} />}>
                {messages.emergency.viewList}
              </ButtonLink>
            }
          />
          <EmergencyFilterChips
            className="mt-2"
            filters={board.filters}
            onFiltersChange={board.setFilters}
            radius={board.radius}
            onRadiusChange={board.setRadius}
            regionCode={board.regionCode}
            onRegionChange={board.researchAtRegion}
            basisLabel={emergencyBasisPlace(board.basis, board.regionCode)}
            regionNoneLabel={
              board.inJeju ? messages.emergency.regionNoneCurrent : messages.emergency.regionNone
            }
            counts={counts}
            showCounts={showCounts}
          />
        </div>

        <div className="order-3 hidden md:block md:px-10 md:pt-5 md:pb-12 lg:pe-6">
          {/* 찾는 이름이 있는 사람이 긴 목록을 다 지나야 검색을 만나지 않게 맨 앞에 둔다 */}
          <EmergencySearchField
            filters={board.filters}
            onFiltersChange={board.setFilters}
            id="emergency-keyword-panel"
          />
          {waiting ? (
            <div className={cn(FEATURE_BOX_CLASS, 'mt-4')}>
              <FeatureSkeleton />
            </div>
          ) : (
            featured !== null && (
              <div className={cn(FEATURE_BOX_CLASS, 'mt-4')}>
                <FacilityFeature facility={featured} showDistance={board.showDistance} now={now} />
              </div>
            )
          )}
          <div className="border-border mt-6 border-t pt-6">
            {waiting ? (
              <EmergencyMapSkeleton />
            ) : (
              (problem ?? (
                <>
                  <h2 className="text-title-2 text-fg font-bold break-keep">
                    {facilityListTitle(board.basis, board.filters)}
                  </h2>
                  <p className="text-body-2 text-fg-muted flex flex-wrap gap-x-3 tabular-nums">
                    <span>{visibleCountLabel(visible.length, hideViewportClaim)}</span>
                    <span>{emergencyBasisLabel(board.basis, board.regionCode)}</span>
                  </p>
                  {rest.length === 0 ? (
                    <p className="text-body-1 text-fg-muted py-5 break-keep">
                      {messages.emergency.listOnlyOne}
                    </p>
                  ) : (
                    <EmergencyMapPanel
                      facilities={rest}
                      selectedId={selectedId}
                      onSelect={handleSelect}
                      showDistance={board.showDistance}
                      openImplied={board.filters.openNowOnly}
                      typeImplied={board.filters.type !== null}
                      className="mt-1"
                    />
                  )}
                </>
              ))
            )}
          </div>
          {later !== null && (
            <LaterFacilityGroups
              later={later}
              type={board.filters.type}
              showDistance={board.showDistance}
              now={now}
            />
          )}
          {board.fallback !== null && (
            <div className="border-border mt-6 border-t pt-6">
              <PositionFallbackHead
                reason={board.fallback}
                regionCode={board.regionCode}
                onLocate={board.locate}
              />
            </div>
          )}
          {result !== null && (
            <EmergencySource
              className="border-border mt-6 border-t pt-4"
              providerName={result.providerName}
              open24Note={open24Note(facilityCounts(searched, null).open24, showCounts)}
            />
          )}
        </div>
      </div>

      <div className={cn(MAP_AREA_CLASS, panelOpen && 'lg:border-border lg:border-l')}>
        {/* 지도가 있는 화면에서 푸터를 걷는 훅이다 (`app/globals.css` 의 `.map-canvas-height`) */}
        <span hidden className="map-canvas-height" />
        <div className="relative min-h-40 flex-1 md:absolute md:inset-0">
          <MapCanvas
            pins={pins}
            selectedId={selectedId}
            onSelect={handleSelect}
            onBoundsChange={handleBounds}
            onUserMove={handleUserMove}
            onCameraApplied={setCameraCenter}
            camera={board.camera}
            selectedLevel={SELECTED_FACILITY_MAP_LEVEL}
            squareClusterLabel={messages.map.facilityClusterCount}
            copyrightPosition="right"
            onFailure={setFailure}
            className="h-full w-full"
          />

          <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex flex-col items-center gap-2 px-4">
            <div className="flex w-full items-start gap-2">
              <EmergencySearchField
                filters={board.filters}
                onFiltersChange={board.setFilters}
                floating
                id="emergency-keyword-map"
                className="pointer-events-auto min-w-0 flex-1 md:hidden"
              />
              {/* 미지원·제주 밖은 눌러도 답이 같아 버튼을 두지 않는다 */}
              {(board.inJeju || board.fallback === 'denied' || board.fallback === 'timeout') && (
                <MapLocateButton onLocate={board.locate} className="pointer-events-auto ms-auto" />
              )}
            </div>
            {offerResearch && bounds !== null && (
              <ResearchHereButton onClick={() => board.researchAt(boundsCenter(bounds))} />
            )}
          </div>

          <button
            type="button"
            onClick={() => setPanelOpen((open) => !open)}
            aria-expanded={panelOpen}
            aria-controls={stackId}
            aria-label={panelOpen ? messages.map.collapsePanel : messages.map.expandPanel}
            title={panelOpen ? messages.map.collapsePanel : messages.map.expandPanel}
            className="bg-bg border-border text-fg-muted hover:text-fg focus-visible:ring-brand-500 absolute top-1/2 left-0 z-30 hidden h-12 w-6 -translate-y-1/2 items-center justify-center rounded-r-md border border-l-0 before:absolute before:inset-y-0 before:left-0 before:w-11 before:content-[''] focus-visible:ring-2 focus-visible:outline-none lg:flex"
          >
            {panelOpen ? <ChevronLeftIcon size={16} /> : <ChevronRightIcon size={16} />}
          </button>
        </div>

        {/* 한 곳의 전화 카드 — 모바일은 지도 아래에 붙고 768 부터 지도 왼쪽 아래에 뜬다 */}
        {(waiting || problem !== null || carded !== null) && (
          <div
            className={cn(
              'bg-bg max-h-[45dvh] shrink-0 overflow-y-auto px-5 pt-4 pb-5 md:absolute md:bottom-10 md:left-10 md:z-30 md:max-h-none md:w-100 md:rounded-xl',
              // 768 부터는 로딩·빈 화면을 목록 칸이 말한다
              carded === null && 'md:hidden',
              // 목록 칸에 같은 곳이 이미 크게 서 있다. 핀을 고른 뒤나 목록을 접었을 때만 띄운다 (#1547)
              picked === null && (panelOpen ? 'md:hidden' : 'md:max-lg:hidden'),
            )}
          >
            {waiting ? (
              <FeatureSkeleton />
            ) : carded === null ? (
              problem
            ) : (
              <FacilityFeature
                facility={carded}
                showDistance={board.showDistance}
                compact
                now={now}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * 목록을 그릴 수 없는 네 갈래: 조회 실패 · 지도 안에 없음 · 조건에 걸려 없음.
 * 셋을 가르는 까닭은 할 일이 다르기 때문이다 — 다시 시도, 넓히기, 조건 풀기.
 */
function PanelProblem({
  board,
  inBounds,
  radius,
}: {
  board: ReturnType<typeof useEmergencyBoard>
  inBounds: NearbyFacilityItem[]
  radius: number
}) {
  if (board.query.error !== null || board.query.data === undefined) {
    return (
      <ErrorState
        title={messages.emergency.errorTitle}
        description={messages.common.temporaryErrorDescription}
        onRetry={() => void board.query.refetch()}
        flush
      />
    )
  }

  if (inBounds.length === 0) {
    return (
      <EmptyState
        title={messages.map.emptyInView}
        description={messages.emergency.emptyInViewDescription}
        action={
          board.canWiden ? <WidenButton radius={radius} onClick={board.widenRadius} /> : undefined
        }
        flush
      />
    )
  }

  return (
    <div className="-mx-6 md:mx-0">
      <EmptyResult
        all={inBounds}
        filters={board.filters}
        radius={radius}
        truncated={!countsAreComplete(board.query.data)}
        onFiltersChange={board.setFilters}
        onWidenRadius={board.widenRadius}
        canWiden={board.canWiden}
        inset="card"
        headingLevel={2}
      />
    </div>
  )
}

/**
 * 선택이 지금도 유효한가 (review #353 Finding 1 + 2) — `EmergencyMapView` 의
 * 해제 effect 가 매 렌더 판단에 쓰는 순수 predicate. 세 조건을 모두 만족해야
 * 유효하다:
 *  1. 고를 때의 `radius`(anchor)가 지금 `radius` 와 같다 — 다르면 반경을
 *     넓히거나 좁힌 것이다(Finding 2)
 *  2. 고를 때의 `position`(anchor)이 지금 `position` 과 같은 참조다 — 다르면
 *     `내 위치` 를 다시 눌러 새 좌표를 받은 것이다(Finding 2). 좌표값이 우연히
 *     같아도 `locate()` 는 매번 새 `PositionResult` 객체를 만들므로 참조
 *     비교로 충분하다 — "다시 눌렀다" 는 사실 자체가 신호다
 *  3. 고른 시설이 지금 `visible` 안에 있다 — 없으면 필터·재조회로 목록에서
 *     빠진 것이다(Finding 1)
 *
 * 지도·좌표·SDK 를 몰라도 되는 순수 로직이라 여기 분리해 표로 고정한다
 * (`emergency-map-view.test.ts`) — effect 자체는 상태 전이라 브라우저로만
 * 검증한다.
 */
export function isSelectionStillValid(params: {
  anchorRadius: number
  anchorPosition: PositionResult | null
  currentRadius: number
  currentPosition: PositionResult | null
  selectedId: string
  visible: NearbyFacilityItem[]
}): boolean {
  if (params.anchorRadius !== params.currentRadius) return false
  if (params.anchorPosition !== params.currentPosition) return false
  return params.visible.some((entry) => entry.facilityId === params.selectedId)
}
