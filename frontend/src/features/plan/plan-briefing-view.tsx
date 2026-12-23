'use client'

import { useMemo } from 'react'

import { useQuery } from '@tanstack/react-query'

import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { usePetList } from '@/features/pet/use-pet-list'
import type { BriefingDayPlan } from '@/features/plan/briefing-day-timeline'
import { PageBack, PageShell } from '@/features/plan/page-shell'
import { BriefingHospital, BriefingPacking } from '@/features/plan/plan-briefing-extras'
import {
  PlanBriefingHeader,
  PlanBriefingLayout,
  PlanBriefingSection,
} from '@/features/plan/plan-briefing-section'
import { PLAN_QUERY_OPTIONS, planKeys } from '@/features/plan/queries'
import { usePlanDetail } from '@/features/plan/use-plan-detail'
import { usePackingCheck, usePlanPackingList } from '@/features/plan/use-plan-packing'
import { usePlanVisit } from '@/features/plan/use-plan-visit'
import { clientFetch } from '@/lib/api/client'
import { ApiError } from '@/lib/api/error'
import { toPetCondition, walkTimesPath } from '@/lib/api/insight'
import { fetchPlanBriefing, fetchPlanEmergency } from '@/lib/api/plan'
import { toLatLng } from '@/lib/geo/coord'
import { conditionKey, INSIGHT_QUERY_OPTIONS, insightKeys } from '@/lib/insight/queries'
import { messages } from '@/lib/messages'
import { basisPetNameOf } from '@/lib/plan/basis-pet'
import { BRIEFING_REASON_LOOKUP_FAILED, type BriefingTarget } from '@/lib/plan/briefing'
import { nearestHospital } from '@/lib/plan/briefing-extras'
import { groupItemsByDay, lodgingBasisFor } from '@/lib/plan/detail'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { WalkTimesResponse } from '@/types/insight'

/**
 * 출발 전 여행 브리핑 화면 (#626) — 조회를 든 쪽.
 *
 * **서버에서 프리페치하지 않는다.** 응답 하나가 auth 특성 1 + tour 적합도 최대 5 + 장소
 * 요약 1 + 특보 1 + 골든타임 1 의 원격 호출을 묶는다(`PlanBriefingProcessor` 머리주석) —
 * 서버 렌더가 그만큼 붙잡힌다. **응급 브리핑이 같은 이유로 자기 응답을 프리페치하지 않는다.**
 * 404 가드에 필요한 것은 일정 상세뿐이고 그것은 페이지가 이미 데웠다.
 *
 * **상세는 page 가 하이드레이트한다 — 새 요청이 나가지 않는다** (#1415 D15-2). 그날 일정
 * 전체 카드는 그 캐시에서 브리핑 응답의 `day` 를 골라 그린다.
 *
 * **배치까지 이 뷰가 그린다** (D14-2). 대기 · 정상은 두 열(`PlanBriefingLayout`)이고 머리
 * 카드가 좌측 맨 위에 선다 — 정상 갈래의 머리는 `PlanBriefingSection` 이 응답 값으로 그린다.
 * **오류 · 기간 밖은 한 줄 가운데**다(`StateColumn`). 우측에 세울 것이 없어 두 열로 두면
 * 400 레일 하나에 카드가 몰리고 오른쪽이 통째로 빈다.
 */
export function PlanBriefingView({ planId, target }: { planId: string; target: BriefingTarget }) {
  const briefing = useQuery({
    queryKey: planKeys.briefing(planId, target.date),
    queryFn: () => fetchPlanBriefing(planId, target.date),
    // 내용이 예보 판정이라 일정(30초)이 아니라 인사이트(5분)다 (`queries.ts` 주석)
    ...INSIGHT_QUERY_OPTIONS,
  })

  // `/plans` 는 `proxy.ts` PROTECTED_PATHS 라 미로그인이 여기 닿지 않는다
  const pets = usePetList(true)

  const data = briefing.data

  const detail = usePlanDetail(planId)

  /*
    **그날을 상세 캐시에서 고른다** (#1415 D15-2). 일정 상세 화면과 같은 `groupItemsByDay` ·
    `lodgingBasisFor` 를 쓴다 — 같은 날을 두 화면이 다르게 묶지 않는다.

    **메모한다** — `BriefingDayTimeline` 이 동선 모델을 이 객체의 동일성으로 메모하므로,
    렌더마다 새로 만들면 지도 핀이 매번 다시 계산된다. 상세가 없으면(캐시 부재) `null` 이고
    섹션은 예전 요약 카드로 선다 (D15-6). 날은 **응답의 `day`** 다 — 화면이 고른 날짜와
    자정 전후에 갈릴 수 있다 (`tripOf` 주석).
  */
  const detailData = detail.data
  const dayPlan = useMemo<BriefingDayPlan | null>(() => {
    if (detailData === undefined || data === undefined) return null
    const { days } = groupItemsByDay(detailData.items, detailData.totalDays)
    const group = days.find((candidate) => candidate.day === data.day)
    return {
      items: group?.items ?? [],
      lodgingBasis: lodgingBasisFor(data.day, days),
    }
  }, [detailData, data])

  /*
    **곡선을 부를 좌표** (#716 · 명세 D9-3).

    예전에는 `walkTimes.lat/lng` 하나뿐이라 골든타임을 못 낸 날에는 곡선도 없었다. 이제
    `schedule.representativeLat/Lng` 가 **골든타임과 무관하게** 오므로 판정이 없는 날에도
    곡선을 근거로 세울 수 있다.

    **그렇다고 아무 날에나 부르지 않는다.** tour 의 `/insights/walk-times` 는 "오늘 남은
    시간" 전용이라(서버 `PlanBriefingWalkTimesUnavailableReason.NOT_TODAY` 가 그 이유를
    적어 둔다) 사유 넷 중 실제로 부를 값어치가 있는 것은 `LOOKUP_FAILED` 하나다 —
    `NOT_TODAY` 는 오늘이 아니고, 나머지 둘은 애초에 좌표가 없다.
  */
  const walkTimes = data?.walkTimes ?? null
  const schedule = data?.schedule ?? null

  /*
    **`toLatLng` 을 반드시 거친다.** 백엔드는 좌표를 못 구한 장소에 `0` 을 내릴 수 있고
    (`lib/geo/coord.ts` 머리주석), `!= null` 로만 거르면 `/insights/walk-times?lat=0&lng=0`
    을 불러 **기니 만 앞바다 예보**를 이 화면의 곡선으로 그린다. 같은 좌표를 받는 지도
    (`PlaceMiniMap`)는 이 관문을 통과하므로, 관문을 건너뛰면 지도는 사라지고 곡선만 서는
    모순이 한 화면에 생긴다 — 둘이 같은 관문을 보게 한다.
  */
  const fallbackPoint =
    data?.walkTimesUnavailableReasonCode === BRIEFING_REASON_LOOKUP_FAILED
      ? toLatLng({ lat: schedule?.representativeLat, lng: schedule?.representativeLng })
      : null

  const curvePoint = walkTimes !== null ? { lat: walkTimes.lat, lng: walkTimes.lng } : fallbackPoint

  /*
    **판정 기준 반려견의 조건으로 곡선을 부른다.** 못 찾으면 `null` 을 보낸다 — 서버가
    일반 조건으로 판정하고, 그 사실은 브리핑 응답의 `petConditionApplied` 가 말한다.
  */
  const basisPet = pets.data?.pets.find((pet) => pet.petId === data?.basisPetId) ?? null
  const condition = toPetCondition(basisPet)

  /*
    **곡선은 좌표가 있을 때만 부른다** (명세 D3-3). 어느 좌표를 쓰는지는 `curvePoint` 가
    갖는다 — 일정 상세의 `item.place.lat/lng` 로 메우지 않는 것은 그대로다 (명세 D8-1).

    **key 는 홈·장소 상세와 같은 `insightKeys.walkTimes` 다** — 좌표·조건이 같으면 이미
    받아 둔 곡선을 그대로 쓴다.
  */
  const curve = useQuery({
    queryKey: insightKeys.walkTimes(
      curvePoint?.lat ?? null,
      curvePoint?.lng ?? null,
      conditionKey(condition),
    ),
    // `enabled` 가 거짓인 동안 실행되지 않는다 — 좌표 단언은 그 뒤에만 닿는다
    queryFn: () =>
      clientFetch<WalkTimesResponse>(
        walkTimesPath(
          (curvePoint as { lat: number; lng: number }).lat,
          (curvePoint as { lat: number; lng: number }).lng,
          condition,
        ),
      ),
    enabled: curvePoint !== null,
    ...INSIGHT_QUERY_OPTIONS,
  })

  const visit = usePlanVisit({ planId })
  const packing = usePlanPackingList(planId)
  const packingCheck = usePackingCheck(planId)
  const emergency = useQuery({
    queryKey: planKeys.emergency(planId),
    queryFn: () => fetchPlanEmergency(planId),
    ...PLAN_QUERY_OPTIONS,
  })

  if (briefing.isPending) {
    return (
      <PageShell aria-busy>
        <PlanBriefingHeader planId={planId} kind={target.kind} />
        <PlanBriefingLayout main={<PlanBriefingSkeleton />} side={<PlanBriefingSkeleton />} />
      </PageShell>
    )
  }

  if (briefing.isError || data === undefined) {
    return (
      <PageShell>
        <PlanBriefingHeader planId={planId} kind={target.kind} />
        <div className="mt-6">
          <BriefingError
            planId={planId}
            error={briefing.error}
            onRetry={() => void briefing.refetch()}
          />
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <PlanBriefingSection
        briefing={data}
        kind={target.kind}
        basisPetName={basisPetNameOf(
          data.basisPetId,
          data.petIds,
          new Map((pets.data?.pets ?? []).map((pet) => [pet.petId, pet.name])),
        )}
        curve={{
          hourly: curve.data?.hourly ?? null,
          failed: curve.isError,
          onRetry: () => void curve.refetch(),
        }}
        onRetry={() => void briefing.refetch()}
        dayPlan={dayPlan}
        visitOf={(planItemId) => ({
          pending: visit.pending.has(planItemId),
          error: visit.failures.get(planItemId) ?? null,
          onToggle: (next) => visit.toggle(planItemId, next),
          compact: true,
          // 전날에는 서버가 새 표시를 받지 않는다 (#983)
          canMark: target.kind === 'TODAY',
        })}
        extras={
          <>
            <BriefingPacking
              items={(packing.data?.items ?? []).filter((item) => !item.checked)}
              onCheck={(packingItemId) => packingCheck.check({ packingItemId, checked: true })}
              error={packingCheck.error}
            />
            <BriefingHospital
              planId={planId}
              hospital={nearestHospital(emergency.data, data.day)}
            />
          </>
        }
      />
    </PageShell>
  )
}

/** 400 은 기간이 바뀐 것이라 일정으로 돌려보내는 길을 함께 준다 */
function BriefingError({
  planId,
  error,
  onRetry,
}: {
  planId: string
  error: unknown
  onRetry: () => void
}) {
  const badRequest = error instanceof ApiError && error.status === 400

  return (
    <>
      <ErrorState
        full={!badRequest}
        title={badRequest ? error.message : messages.plan.briefingErrorTitle}
        description={badRequest ? messages.plan.briefingStaleRangeDescription : undefined}
        onRetry={onRetry}
        inset="main"
      />
      {badRequest && (
        <div className={INSET_CLASS.card}>
          <ButtonLink href={`/plans/${planId}`} variant="secondary">
            {messages.plan.briefingOutOfRangeAction}
          </ButtonLink>
        </div>
      )}
    </>
  )
}

function PlanBriefingSkeleton() {
  return (
    <div aria-hidden className={cn('flex flex-col gap-3', INSET_CLASS.card)}>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-5 w-64 max-w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  )
}

/** 브리핑할 날이 아닐 때 — 서버를 부르지 않는다. 되돌아갈 일정으로 보낸다 */
export function PlanBriefingOutOfRange({ planId }: { planId: string }) {
  return (
    <PageShell>
      <PageBack back={{ label: messages.plan.briefingBack, href: `/plans/${planId}` }} />
      <EmptyState
        headingLevel={1}
        character="sitLookup"
        title={messages.plan.briefingOutOfRangeTitle}
        description={messages.plan.briefingOutOfRangeDescription}
        inset="main"
        action={
          <ButtonLink href={`/plans/${planId}`} variant="secondary">
            {messages.plan.briefingOutOfRangeAction}
          </ButtonLink>
        }
      />
    </PageShell>
  )
}
