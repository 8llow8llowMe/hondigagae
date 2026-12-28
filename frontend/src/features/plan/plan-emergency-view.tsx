'use client'

import { useQuery } from '@tanstack/react-query'

import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { PlanEmergencySection } from '@/features/plan/plan-emergency-section'
import { PLAN_QUERY_OPTIONS, planKeys } from '@/features/plan/queries'
import { fetchPlanEmergency } from '@/lib/api/plan'
import { messages } from '@/lib/messages'

/**
 * 일정 응급 브리핑 화면 (#125).
 *
 * **서버 프리페치를 하지 않는다.** 라우트가 일정 상세만 프리페치해 404 를 가리고, 이
 * 조회는 반경 10km × 방문 장소 수만큼 외부 조회가 걸려 서버 렌더를 붙잡기 쉽다 —
 * 실패해도 화면 골격(제목·돌아가기)은 서 있어야 한다.
 *
 * **머리까지 이 뷰가 그린다** (#460). 반경 안내가 응답에서 오는데 머리는 `h1` 과 한 덩어리라,
 * 페이지(서버)가 머리를 그리면 안내 줄이 다른 스택 자식으로 떨어져 사이에 카드 간격(24)이
 * 생긴다. 이 뷰가 `SurfaceStack` 의 직접 자식 둘 — 머리와 카드(들) — 을 fragment 로 돌려준다.
 *
 * **로딩·오류는 `Surface aria-label` 하나 안이다.** 데이터가 오면 일자 카드 N장으로 바뀌지만,
 * 그 전까지 카드 없는 바닥 위에 골격만 두면 응답 순간 표면이 통째로 생긴다 (#443 이 스켈레톤을
 * 카드 리듬에 맞춘 이유). 제목이 없는 카드라 `aria-label` 이다 (`Surface` 머리주석).
 */
export function PlanEmergencyView({ planId }: { planId: string }) {
  const emergency = useQuery({
    queryKey: planKeys.emergency(planId),
    queryFn: () => fetchPlanEmergency(planId),
    ...PLAN_QUERY_OPTIONS,
  })

  return (
    <PageShell>
      <PageHead
        back={{ label: messages.plan.emergencyBack, href: `/plans/${planId}` }}
        title={messages.plan.emergencyHeading}
        lead={
          emergency.data === undefined
            ? undefined
            : messages.plan.emergencyRadiusNote.replace(
                '{km}',
                String(Math.round(emergency.data.radiusMeters / 1000)),
              )
        }
      />
      <div className="mt-6" aria-busy={emergency.isPending || undefined}>
        {emergency.isPending ? (
          <PlanEmergencySkeleton />
        ) : emergency.isError || emergency.data === undefined ? (
          <ErrorState
            title={messages.plan.emergencyErrorTitle}
            onRetry={() => void emergency.refetch()}
            inset="main"
          />
        ) : (
          <PlanEmergencySection data={emergency.data} />
        )}
      </div>
    </PageShell>
  )
}

function PlanEmergencySkeleton() {
  return (
    <div aria-hidden className="grid gap-x-14 gap-y-11 px-6 md:grid-cols-2 md:px-0">
      {[0, 1].map((column) => (
        <div key={column} className="flex flex-col gap-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ))}
    </div>
  )
}
