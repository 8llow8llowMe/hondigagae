'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Canvas, Surface, SurfaceList } from '@/components/surface'
import { useNearbyFacilities } from '@/features/emergency/use-nearby-facilities'
import { HomeHero, HomeSearchLink } from '@/features/home/home-hero'
import { HomeShortcuts } from '@/features/home/home-shortcuts'
import { IndoorAlternativesSection } from '@/features/home/indoor-alternatives-section'
import {
  PlaceCardsEndCard,
  PlaceInsightCard,
  PlaceInsightCardList,
} from '@/features/home/place-insight-card'
import { RegionalWeatherSection } from '@/features/home/regional-weather-section'
import { RegisterPetSection } from '@/features/home/register-pet-section'
import { SuitabilityListSkeleton } from '@/features/home/suitability-list-skeleton'
import { TripBannerCard } from '@/features/home/trip-banner'
import { UpcomingPlanRow } from '@/features/home/upcoming-plan-row'
import {
  useRecommendations,
  useRegionalWeather,
  useWalkSafety,
} from '@/features/home/use-home-insight'
import { WalkVerdict } from '@/features/home/walk-verdict'
import { WalkVerdictSkeleton } from '@/features/home/walk-verdict-skeleton'
import { useWalkTimes } from '@/features/insight/use-walk-times'
import { WalkTimesSection } from '@/features/insight/walk-times-section'
import { toLoginHref } from '@/features/nav/menu-items'
import { useSelectedPetStore } from '@/features/nav/selected-pet-store'
import { usePetList } from '@/features/pet/use-pet-list'
import { DEFAULT_RADIUS_METERS } from '@/lib/api/emergency'
import { toPetCondition } from '@/lib/api/insight'
import { dayToLocalNoon } from '@/lib/date/day'
import { hospitalShortcutCaption, pickNearestHospital } from '@/lib/emergency/nearest'
import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { getPositionIfGranted, type PositionResult } from '@/lib/geo/current-position'
import { DEFAULT_BASIS_PLACE_ID, isDefaultBasis } from '@/lib/insight/basis-place'
import { collectIndoorAlternatives } from '@/lib/insight/indoor'
import { appliedFactorsOf, resolveBasisPlaceId } from '@/lib/insight/reasons'
import { clearRecentPlaceId, isBasisPlaceGone, readRecentPlaceId } from '@/lib/insight/recent-place'
import {
  allCardsCautious,
  emptyRecommendationNotice,
  recommendationFailure,
  toRecommendationCards,
} from '@/lib/insight/recommendation'
import { walkTimesBasis, walkTimesQueryPosition } from '@/lib/insight/walk-times-position'
import { pickWeatherWarning } from '@/lib/insight/weather-warning'
import { messages } from '@/lib/messages'
import { resolveSelectedPet } from '@/lib/nav/selected-pet'
import { tripPhaseOf } from '@/lib/plan/date'
import { pickHomePlans } from '@/lib/plan/trip-banner'
import { withCompanionParticle } from '@/lib/text/korean'
import { fillTemplate } from '@/lib/text/template'
import type { PlanSummaryItem } from '@/types/plan'

/**
 * 장소 추천의 `limit` — **서버 상한(10)까지 받는다** (#1400). 예전에는 "홈은 요약 화면" 이라 3장이었는데
 * (공통명세 S5-2), 고를 폭이 좁았다. 세로로 늘리지 않고 가로 레일로 넘기므로(`PlaceInsightCardList`) 요약의
 * 첫 화면은 그대로다. 서버 기본값(3)과 다르므로 경로가 늘 명시한다(`recommendationsPath`).
 */
const TOP_PLACE_COUNT = 10

/** 실내 대안도 같은 이유로 3곳이다 — 홈-세부명세 D1 의 "3열" */
const INDOOR_ALTERNATIVE_COUNT = 3

/** 다가오는 일정은 한 건만 — 나머지는 `/plans` 가 센다 */
const UPCOMING_PLAN_COUNT = 1

/**
 * 회색 띠 위의 흰 판 (DESIGN.md §0). 768 미만은 화면 폭을 다 써서 글줄이 24 기준선을 지키고, 판 사이
 * 8 의 회색 틈이 구획을 가른다. 768 이상은 모서리를 가진 카드다.
 */
const PANEL_CLASS = 'py-8 md:rounded-lg md:p-6'

/** 판 두 장이 나란히 서는 줄. 한 장만 남으면 줄을 다 쓴다 */
const PANEL_PAIR_CLASS = 'home-panel-pair grid gap-2 md:gap-5 lg:grid-cols-2'

/** 일정이 없는 날의 한 칸 — 일정 카드와 같은 테두리라 자리가 비어 보이지 않는다 */
const PLAN_EMPTY_CLASS = 'pt-2 pb-0 md:border-border md:rounded-lg md:border md:p-6'

/** AI 일정 생성 — 보호 경로라 게스트는 `toLoginHref` 로 감싼다 (#905 R1) */
const AI_PLAN_HREF = '/ai-plans/new'

/**
 * 홈 — 세 층으로 나눈다 (DESIGN.md §0). 흰 바닥의 **고르는 구획**(머리 · 추천), 회색 띠의 **읽는
 * 구획**(시간대 · 근거 · 권역 · 실내), 다시 흰 바닥의 **이어 가는 구획**(일정 · 바로 가기)이다.
 *
 * **한 줄로 쌓고 DOM 순서가 곧 보이는 순서다.** 머리(오늘 언제 나갈까) → 오늘 갈 만한 곳 → 시간대 →
 * 근거 → 권역 → 실내 → 일정 → 바로 가기 순서이고, 넓은 화면에서도 순서는 같다.
 *
 * **최소 골격**: 최악에도 nav + 적합도 영역 + 바로가기 줄(병원 칸)은 남는다. 홈 전체를 `ErrorState` 로
 * 덮지 않는다 — 진입점이 죽으면 아무 데도 갈 수 없다.
 */
export function HomeView({
  authed,
  plans,
  todayIso,
  todayLabel,
}: {
  authed: boolean
  plans: PlanSummaryItem[]
  /**
   * `2026-09-07` — **오늘도 서버가 정한다.** 클라이언트에서 `new Date()` 를 부르면
   * 자정을 걸칠 때 서버와 브라우저가 서로 다른 일정을 고른다 (`dayToLocalNoon`).
   */
  todayIso: string
  /** `2026-08-29 (금) · 제주시` — 서버에서 만들어 넘긴다 (하이드레이션 불일치 방지) */
  todayLabel: string
}) {
  const [recentPlaceId, setRecentPlaceId] = useState<string | null>(null)

  const storedPetId = useSelectedPetStore((state) => state.selectedPetId)
  const restore = useSelectedPetStore((state) => state.restore)

  useEffect(() => {
    restore()
    setRecentPlaceId(readRecentPlaceId())
  }, [restore])

  const petList = usePetList(authed)
  /*
    **`authed ?` 삼항을 걷었다** (#200). 예전에는 조회를 막지 못해 게스트도 응답(403)을
    받았고 그 결과를 여기서 버렸다. 이제 `usePetList` 가 미로그인에 조회하지 않으므로
    `data` 가 `undefined` 이고, 삼항은 같은 답을 두 번 말하는 줄이 된다.
  */
  const pets = petList.data?.pets ?? []
  const selectedPet = resolveSelectedPet(pets, storedPetId ?? null)
  const condition = toPetCondition(selectedPet)

  /*
    **대표 지점 자체가 404 였는가** (#636 · 명세 D5-3). 운영 DB 에 그 id 가 없으면 몇 번을
    물어도 같은 404 다 — 한 번 겪으면 기준을 `null` 로 굳혀 예전(기준 없음) 화면으로
    떨어뜨린다. `useState` 인 이유는 **이 방문 동안만** 유효한 판정이어서다. 저장소에
    남기면 배치가 장소를 되살려도 그 브라우저만 영원히 판정을 못 본다.
  */
  const [defaultBasisGone, setDefaultBasisGone] = useState(false)

  /** 사용자가 **고른** 기준. 셋째 인자를 생략하면 대표 지점 이전의 판정 그대로다 */
  const pickedBasisPlaceId = resolveBasisPlaceId(recentPlaceId, null)
  /*
    고른 것이 없으면 대표 지점으로 떨어진다 (#636 · 명세 D3-1). 첫 방문 · 새 기기 ·
    시크릿 모드에서 판정 섹션이 통째로 빠지던 자리다.

    **`useWalkSafety` 의 `enabled: placeId !== null` 은 남는다** — 아래 404 폴백이 `null` 을
    다시 만든다.
  */
  const storedBasisPlaceId = resolveBasisPlaceId(
    recentPlaceId,
    null,
    defaultBasisGone ? null : DEFAULT_BASIS_PLACE_ID,
  )
  const walkSafety = useWalkSafety(storedBasisPlaceId, condition)

  /*
    **죽은 기준 장소를 스스로 버린다** (#530). `localStorage` 의 id 가 가리키는 장소가
    서버에서 사라지면 이 조회는 영원히 404 이고, 홈은 `오늘 판정을 불러오지 못했어요` 로
    굳는다 — 404 에는 재시도 버튼도 없으니(`api-integration-guide.md` §3) 사용자가
    빠져나갈 길이 화면에 없다.

    **이제 한 단 더 좋아진다** (#636). 저장된 id 를 버리면 기준이 `null` 이 되는데, 그
    `null` 을 대표 지점이 다시 받는다 — 미렌더로 떨어지지 않고 판정이 그대로 선다.

    **렌더에서도 같이 끊는다.** effect 만 두면 저장소를 비우기 전 한 프레임 동안
    `ErrorState` 가 번쩍인다 — 지워질 것이 정해진 오류를 한 번 보여 주는 셈이다.
  */
  const basisGone = isBasisPlaceGone(walkSafety.error)
  const basisPlaceId = basisGone ? null : storedBasisPlaceId

  useEffect(() => {
    if (!basisGone) return

    /*
      **고른 기준을 먼저 버린다.** 저장된 id 가 마침 대표 지점과 같을 수도 있어(그 장소를
      본 적이 있다) 순서가 뒤집히면 저장소가 안 지워진 채 대표 지점만 포기하게 된다.
    */
    if (pickedBasisPlaceId !== null) {
      clearRecentPlaceId()
      setRecentPlaceId(null)
      return
    }

    // 대표 지점이 404 다 — 다시 시도하지 않는다 (D5-3). 개발자에게만 남기는 한 줄이다
    console.warn(
      `[home] 대표 기준 장소(${DEFAULT_BASIS_PLACE_ID})를 찾을 수 없어 오늘 판정을 그리지 않습니다. NEXT_PUBLIC_DEFAULT_BASIS_PLACE_ID 를 확인하세요.`,
    )
    setDefaultBasisGone(true)
  }, [basisGone, pickedBasisPlaceId])
  /*
    골든타임 좌표 (#180). **`/emergency` 와 같은 모듈(`lib/geo/current-position`)을 쓴다** —
    거부·타임아웃·미지원을 그 모듈이 이미 구분해 처리하고, 어느 경우에도 제주 중심 좌표를
    돌려준다. 여기서 위치 로직을 새로 짜면 두 화면이 다르게 굴게 된다.

    **진입에서 권한을 묻지 않는다** (#1133) — `getPositionIfGranted()` 는 이미 허용된
    경우에만 좌표를 읽고, 아니면 묻지 않고 제주 중심으로 내린다. 홈은 검색으로 처음
    들어오는 화면이라 첫 화면 권한 팝업이 이탈 요인이다(Lighthouse `geolocation-on-start`).
    골든타임은 제주 기준으로도 답이 서고, 바로가기 병원 칸은 `granted` 일 때만 실제 시설을 쓴다.

    예전에는 제주시청 좌표를 상수로 박아 뒀는데, **그 값이 `JEJU_QUERY_CENTER` 의 폴백과
    같은 값이었다** — 같은 뜻의 상수가 둘이면 반드시 갈라진다.

    **기준 장소가 없어도 조회한다.** 산책 위험도는 장소가 있어야 성립하지만 골든타임은
    좌표만 있으면 되고, 첫 방문자에게도 "오늘 언제 나가면 좋은지" 는 답할 수 있다.
  */
  const [position, setPosition] = useState<PositionResult | null>(null)

  useEffect(() => {
    void getPositionIfGranted().then(setPosition)
  }, [])

  /*
    **위치를 알기 전에도 조회한다** (#1142) — 서버가 같은 좌표로 미리 받아 둔 캐시를 그대로 써서
    LCP 문장이 첫 HTML 에 들어간다. 판정은 `lib/insight/walk-times-position.ts`.
  */
  const walkTimes = useWalkTimes(walkTimesQueryPosition(position), condition)
  const regionalWeather = useRegionalWeather(condition)

  /*
    바로가기 병원 칸에 실제 시설을 넣는다. **`granted` 일 때만 조회한다** — 폴백 좌표(제주 중심)
    로 잰 거리를 "480m" 라고 쓰면 거짓말이고(`getCurrentPosition` 머리주석), 거리를 못 쓰면
    이 조회로 화면에 보탤 것이 없다. 그때 칸은 고정 문구로 남는다.
  */
  const grantedPosition = position !== null && position.kind === 'granted' ? position : null
  const facilities = useNearbyFacilities(grantedPosition, DEFAULT_RADIUS_METERS)
  const nearestHospital = pickNearestHospital(facilities.data)

  /*
    **장소 추천 한 번이다** (#1380 · 홈-세부명세 D10-1). 예전에는 서버가 목록(`GET /places`)을 받아
    두고 여기서 앞 3곳의 적합도를 하나씩 불렀다 — 추천이 "장소 ID 앞 3곳" 이었고 동반 미확인 장소가
    섰다. 서버 프리페치하지 않는 이유는 `useRecommendations` 머리주석(콜드 18초).
  */
  /*
    **조건이 정해진 뒤에 부른다** (`useRecommendations` 의 `enabled`). 로그인 사용자는 반려견 목록이 오고
    (`isPending` 거짓 — 실패도 정해진 것이다, 조건 없음으로 간다) 고른 반려견이 복원돼야(`undefined` 가
    아니다 — `selected-pet-store.ts`) 조건이 선다. 게스트는 조건이 늘 없음이라 기다리지 않는다.
  */
  const conditionReady = !authed || (!petList.isPending && storedPetId !== undefined)
  const recommendations = useRecommendations(condition, TOP_PLACE_COUNT, conditionReady)

  /*
    **기준 장소는 렌더에서만 뺀다** (#428, `toRecommendationCards`). `basisPlaceId` 는 `localStorage`
    를 읽는 effect 뒤에야 정해져, 질의에 묶으면 하이드레이션 뒤 key 가 바뀌어 재조회가 한 번 더 돈다.

    **서버 순서 그대로다** (D10-2). 예전 `orderByScore` 는 목록 앞 3곳을 도착 순서대로 받던 때의
    처방이었다 — 이제 점수 · 동반 · 혼잡 · 다양성까지 서버가 정해 준다. 점수 없는 곳도 서버가 뺀다.
  */
  const cards =
    recommendations.data === undefined
      ? []
      : toRecommendationCards(recommendations.data, basisPlaceId)
  const loaded = cards.map((card) => card.data)
  /*
    **받은 것이 있으면 그린다.** 백그라운드 재조회만 실패한 경우 카드를 걷고 오류로 덮으면, 방금 보던
    카드가 이유 없이 사라진다 (`facility-layer-status.ts` 와 같은 규칙).
  */
  const failure =
    recommendations.isError && recommendations.data === undefined
      ? recommendationFailure(recommendations.error)
      : null
  /* 빈 상태의 문구 — 4xx 실패는 서버 문구, 빈 목록은 경보 날과 그 밖을 가른다 (#1513) */
  const emptyNotice =
    failure === null
      ? emptyRecommendationNotice(recommendations.data?.weatherWarning ?? null)
      : { title: failure.title, description: messages.home.emptyPlacesDesc }
  const refetching = recommendations.isFetching && recommendations.data !== undefined

  /*
    **카드가 전부 `주의 필요` 이하면 제목을 낮춘다** (#1380 · D10-3, `allCardsCautious`). 추천은 가장
    나은 곳을 고를 뿐이라 비 · 특보 날에는 1위도 `주의 필요` 다 — 그 위에 `갈 만한 곳` 이 서면 제목과
    카드가 서로를 부정한다.
  */
  const heading = allCardsCautious(loaded)
    ? messages.home.suitabilityCautiousHeading
    : selectedPet === null
      ? messages.home.suitabilityFallback
      : // 동반격 조사(와/과)는 이름의 받침에 따라 갈린다 — 고정하면 한쪽이 반드시 틀린다
        fillTemplate(messages.home.suitabilityHeading, {
          name: withCompanionParticle(selectedPet.name),
        })

  /*
    캡션이 말할 축을 응답에서 읽는다 (`appliedFactorsOf`). **고정 문구가 아니다** — 예전에는
    "오늘 날씨와 혼잡도 반영" 이 늘 나가서, 장소 세 장이 전부 `혼잡도 정보 없음` 인 화면에서
    캡션과 배지가 서로를 부정했다.
  */
  const applied = appliedFactorsOf(loaded)
  const sortNote = messages.home.sortNote[applied]

  /*
    비 예보일 때의 실내 대안. **추가 호출이 없다** — 위 추천 항목에 이미 들어 있다.
    카드로 선 장소는 제외한다 (`collectIndoorAlternatives`).
  */
  // 거리의 기준은 카드로 선 장소다 — 줄마다 `{장소}에서` 라고 적으므로(#1356) 화면에 없는 장소를 부르지 않는다
  const indoorAlternatives = collectIndoorAlternatives(
    loaded,
    loaded.map((data) => data.placeId),
    INDOOR_ALTERNATIVE_COUNT,
  )

  /*
    **`GET /plans` 는 날짜순이 아니다** — 최근 생성순이다. 그대로 첫 건을 집으면 지나간
    일정이 "다가오는 일정" 으로 뜬다 (`pickUpcomingPlans`).
  */
  const today = dayToLocalNoon(todayIso)

  /*
    **첫 화면 여행 배너와 맨 아래 일정 섹션** (#1113 · 명세 D5-1c). 배너는 출발 7일 안쪽 ·
    여행 중인 일정 하나이고, 그 일정은 아래 섹션에서 빠진다 — 같은 목적지가 두 번 서지 않는다.
    빼고 남는 것이 없으면 섹션째 숨는다 (`pickHomePlans`). 게스트는 배너도 섹션도 없다.
  */
  const homePlans =
    today === null ? null : pickHomePlans(plans, today, todayIso, UPCOMING_PLAN_COUNT)
  const tripBanner = authed ? (homePlans?.banner ?? null) : null
  const upcomingPlans = homePlans?.upcoming ?? []
  const planSectionShown = authed && (homePlans?.sectionShown ?? true)

  /*
    섹션 제목은 **고른 일정을 따라간다** (#561). `UPCOMING_PLAN_COUNT === 1` 이라 이 섹션에
    서는 일정은 하나인데, 그게 여행 중이면 제목이 `다가오는 일정` 인 채로는 행의 `여행 중`
    배지와 정면으로 어긋난다 — 행만 고치고 제목을 두면 모순이 제목으로 옮겨갈 뿐이다.

    **여러 건을 세우게 되면 이 규칙을 다시 봐야 한다** — 여행 중과 다가오는 것이 한 섹션에
    섞이면 어느 쪽도 제목이 될 수 없다. 그때는 일정 목록처럼 묶음을 갈라야 한다.

    **판정은 행과 같은 `tripPhaseOf` 다** (#1458) — 출발 당일을 여행 중(1일차)으로 접는다. 행이
    그날을 `여행 중` 으로 부르는데 제목이 `planPhaseOf`(당일 = 다가옴)를 보면 `다가오는 일정` 아래
    `여행 중` 이 서 #561 의 모순이 출발 당일에 되살아난다. 출발 당일 일정이 이 섹션에 오는 것은
    배너가 더 이른 여행 중 일정을 가져간 날뿐이고, 그날 두 일정은 모두 진행 중이다.
  */
  const showsOngoingPlan =
    today !== null &&
    upcomingPlans.some(
      (plan) => tripPhaseOf(plan.startDate, plan.endDate, today)?.kind === 'ongoing',
    )

  const warning = pickWeatherWarning([
    regionalWeather.data?.weatherWarning,
    walkSafety.data?.weatherWarning,
    walkTimes.data?.weatherWarning,
    recommendations.data?.weatherWarning,
  ])
  // 반려견이 있으면 헤더의 전환 메뉴가 누구 기준인지를 맡는다. 없는 사람에게만 등록을 권한다
  const showsRegisterPet = !authed || (!petList.isPending && pets.length === 0)
  const dayLabel = messages.home.dayLineBasis
    .replace('{name}', selectedPet?.name ?? messages.home.dayLineAnyone)
    .replace('{place}', walkTimesPlace(position))

  return (
    <Canvas as="main" id="main-content">
      {/* 특보는 이 자리 한 번뿐이다 (#349) — 첫 문장 아래 한 줄이 등급 색으로 말한다 */}
      <HomeHero
        walkTimes={walkTimes.data ?? null}
        loading={walkTimes.isPending}
        warning={warning}
        feelsLike={formatStandaloneCelsius(walkSafety.data?.feelsLikeCelsius ?? null)}
        advice={walkSafety.data?.walkSafetyLevel.description ?? null}
        dayLabel={dayLabel}
      />

      <div className="content-container flex flex-col gap-11 pt-6 pb-8 md:gap-14 md:px-10 md:pt-8 md:pb-14">
        <HomeSearchLink className="mx-6 -mb-3 md:hidden" />

        {tripBanner !== null && <TripBannerCard banner={tripBanner} className="mx-6 md:mx-0" />}

        <Surface
          titleId="suitability-heading"
          title={heading}
          trailingBeside
          trailing={
            <Link
              href="/places"
              className="text-body-2 text-link focus-visible:ring-brand-500 -my-2 inline-flex min-h-11 shrink-0 items-center font-semibold focus-visible:ring-2 focus-visible:outline-none"
            >
              {messages.home.allPlacesShort}
            </Link>
          }
        >
          {recommendations.isPending ? (
            <SuitabilityListSkeleton />
          ) : failure?.retry === true ? (
            <ErrorState
              headingLevel={3}
              inset="card"
              title={failure.title}
              onRetry={() => void recommendations.refetch()}
            />
          ) : failure !== null || cards.length === 0 ? (
            /*
              **재시도할 수 없는 실패(404 · 4xx)도 빈 상태 모양이다** (`recommendationFailure`). 다시
              눌러도 같은 답이라 버튼을 달지 않고 서버 문구를 제목으로 낸다 — 길은 `장소 찾기` 다.

              **빈 목록은 경보 날과 그 밖을 갈라 말한다** (#1513, `emptyRecommendationNotice`). '주의
              필요' 가 추천에서 빠지면서(#1434) 빈 목록이 실패가 아니라 그날의 답이 됐다.
            */
            <EmptyState
              headingLevel={3}
              inset="card"
              title={emptyNotice.title}
              description={emptyNotice.description}
              action={
                <Link
                  href="/places"
                  className="text-body-2 text-link inline-flex h-11 items-center font-semibold"
                >
                  {messages.home.findPlaces} ›
                </Link>
              }
            />
          ) : (
            /*
              **순위로 접지 않는다** (#1069). 행 시절에는 1등만 펼치고 2·3등을 접었는데(#307),
              카드는 크기가 같고 위계는 **순서**가 만든다 — 1위가 캐러셀의 첫 장, 그리드의
              왼쪽 칸이다. 접으면 동반 여부까지 접혀 2위 이하의 첫 질문이 비었다.

              **카드 구성이 바뀌면 틀을 새로 세운다(`key`).** 스냅 컨테이너는 배치가 바뀌면
              **직전에 붙어 있던 항목을 따라 다시 스냅한다** — 적합도 세 건이 따로 도착하던 때 768
              실측에서 먼저 선 끝 카드를 따라가 scrollLeft 가 0 → 1014 → 446 으로 밀렸다. 추천은 한
              번에 오지만 반려견을 바꾸거나 기준 장소가 정해지면(effect 뒤) 구성이 바뀐다. 새로 세우면
              스크롤이 0 에서 시작해 **1위가 항상 첫 장이다.** 같은 구성의 재조회(`refetching`)는
              key 가 같아 스크롤을 건드리지 않는다.
            */
            <PlaceInsightCardList
              key={cards.map((card) => card.data.placeId).join(',')}
              busy={refetching}
            >
              {cards.map(({ data, place }, index) => (
                <PlaceInsightCard
                  key={data.placeId}
                  data={data}
                  place={place}
                  // 첫 카드 사진은 모바일 첫 화면의 LCP 다 — 지연 로딩하지 않는다 (#1358)
                  preload={index === 0}
                />
              ))}
              {/* 레일의 마지막 장 — 늘 선다(#1400). 수를 싣지 않는다(#1380 · D10-4) */}
              <PlaceCardsEndCard />
            </PlaceInsightCardList>
          )}
          {sortNote !== null && cards.length > 0 && (
            <p className="text-caption text-fg-muted px-6 md:px-0">{sortNote}</p>
          )}
        </Surface>
      </div>

      {/* 오늘의 판단 근거 — 회색 띠 위 흰 판. 고르는 구획(위)과 읽는 구획을 면으로 가른다 */}
      <div className="bg-band">
        <div className="content-container flex flex-col gap-2 pt-2 md:gap-5 md:px-10 md:py-14">
          <WalkTimesSection
            inset="panel"
            data={walkTimes.data ?? null}
            loading={walkTimes.isPending}
            basis={walkTimesBasis(position, walkTimes.isPlaceholderData)}
            onRetry={() => void walkTimes.refetch()}
          />
          {/* 넓은 화면에서는 근거와 권역이 반씩 나란히 선다 — 하나만 남으면 두 칸을 다 쓴다 */}
          <div className={PANEL_PAIR_CLASS}>
            <Surface titleId="why-heading" title={messages.home.whyHeading} className={PANEL_CLASS}>
              {basisPlaceId !== null && walkSafety.isPending && (
                <WalkVerdictSkeleton todayLabel={todayLabel} />
              )}
              {/* 판정이 없으면 날짜를 말할 줄이 없다 — 여기서 대신 적는다 */}
              {(basisPlaceId === null || walkSafety.isError) && (
                <p className="text-caption text-fg-muted px-6 font-medium tabular-nums md:px-0">
                  {todayLabel}
                </p>
              )}
              {basisPlaceId !== null && walkSafety.isError && (
                <ErrorState
                  headingLevel={3}
                  title={messages.home.verdictErrorTitle}
                  inset="card"
                  onRetry={() => void walkSafety.refetch()}
                />
              )}
              {basisPlaceId !== null && walkSafety.data !== undefined && (
                <WalkVerdict
                  data={walkSafety.data}
                  petName={selectedPet?.name ?? null}
                  todayLabel={todayLabel}
                  basisIsDefault={pickedBasisPlaceId === null && isDefaultBasis(basisPlaceId)}
                  busy={walkSafety.isFetching && !walkSafety.isPending}
                />
              )}
            </Surface>

            <RegionalWeatherSection
              data={regionalWeather.data ?? null}
              loading={regionalWeather.isPending}
              className={PANEL_CLASS}
            />
          </div>

          {(indoorAlternatives.length > 0 || showsRegisterPet) && (
            <div className={PANEL_PAIR_CLASS}>
              {indoorAlternatives.length > 0 && (
                <IndoorAlternativesSection
                  alternatives={indoorAlternatives}
                  className={PANEL_CLASS}
                />
              )}
              {showsRegisterPet && <RegisterPetSection className={PANEL_CLASS} />}
            </div>
          )}
        </div>
      </div>

      <div className="bg-band md:bg-bg">
        <div className="content-container flex flex-col gap-2 pt-2 md:gap-14 md:px-10 md:py-14">
          {planSectionShown && (
            <Surface
              titleId="plan-heading"
              className="py-8 md:py-0"
              title={
                showsOngoingPlan ? messages.home.ongoingHeading : messages.home.upcomingHeading
              }
              trailing={
                plans.length > 0 ? (
                  <Link
                    href="/plans"
                    className="text-body-2 text-link focus-visible:ring-brand-500 inline-flex min-h-11 items-center font-semibold focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {messages.home.allPlans}
                  </Link>
                ) : undefined
              }
            >
              {/*
              **빈 상태가 두 갈래다.** 일정이 아예 없는 것과, 있지만 전부 지나간 것은
              다음 행동이 다르다 — 앞은 만들라는 유도이고 뒤는 목록으로 보내는 안내다.
              넷 다 지난 계정에 "아직 일정이 없어요" 라고 말하면 사용자는 자기 일정이
              사라졌다고 읽는다.

              768 이상은 일정 하나가 카드 한 장이다 — 넓은 화면에서 글 한 줄만 떠 있으면 비어 보인다.
            */}
              {upcomingPlans.length > 0 ? (
                <SurfaceList className="md:border-border md:rounded-lg md:border md:px-6">
                  {upcomingPlans.map((plan) => (
                    <UpcomingPlanRow key={plan.planId} plan={plan} today={today as Date} />
                  ))}
                </SurfaceList>
              ) : plans.length === 0 ? (
                <EmptyState
                  headingLevel={3}
                  inset="card"
                  className={PLAN_EMPTY_CLASS}
                  title={messages.home.noPlanTitle}
                  description={messages.home.noPlanDesc}
                />
              ) : (
                <EmptyState
                  headingLevel={3}
                  inset="card"
                  className={PLAN_EMPTY_CLASS}
                  title={messages.home.noUpcomingPlanTitle}
                  description={messages.home.noUpcomingPlanDesc}
                />
              )}
            </Surface>
          )}

          <HomeShortcuts
            aiPlanHref={authed ? AI_PLAN_HREF : toLoginHref(AI_PLAN_HREF)}
            hospitalCaption={hospitalShortcutCaption(nearestHospital)}
            className="py-8 md:py-0"
          />
        </div>
      </div>
    </Canvas>
  )
}

/** 띠 왼쪽 글의 장소 — 골든타임 막대와 같은 좌표를 말한다 */
function walkTimesPlace(position: PositionResult | null): string {
  return position?.kind === 'granted' ? messages.home.dayLineHere : messages.home.jejuCity
}
