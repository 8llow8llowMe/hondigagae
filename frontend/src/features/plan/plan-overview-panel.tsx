import type { ReactNode } from 'react'

import { Skeleton } from '@/components/skeleton'
import { PageHead } from '@/features/plan/page-shell'
import { PlanStatusBadge } from '@/features/plan/plan-status-badge'
import { messages } from '@/lib/messages'
import type { PlanCompanions } from '@/lib/plan/companion-pets'
import { tripPhaseOf } from '@/lib/plan/date'
import { planOverviewLead } from '@/lib/plan/overview-lead'
import { planPhaseLabel, planPhaseNote } from '@/lib/plan/phase-text'
import type { PlanDetail } from '@/types/plan'

/**
 * 일정 상세 머리. 상태와 남은 날 → 이름 → 날짜 · 예산 · 동행을 한 문장으로 읽는다.
 *
 * 동행견을 아직 모르는 동안(`petPending`)에는 그 자리만 비워 둔다. 날짜와 예산은 이미 있다.
 */
export function PlanOverviewPanel({
  plan,
  companions,
  petPending,
  today,
  menu,
}: {
  plan: PlanDetail
  companions: PlanCompanions
  petPending: boolean
  today: Date
  menu?: ReactNode
}) {
  const phase = tripPhaseOf(plan.startDate, plan.endDate, today)
  const phaseText = planPhaseNote(phase) ?? planPhaseLabel(phase)
  const totalDays = messages.plan.totalDays.replace('{days}', String(plan.totalDays))

  return (
    <PageHead
      back={{ href: '/plans', label: messages.plan.backToList }}
      status={
        <p className="flex items-center gap-2">
          <PlanStatusBadge status={plan.status} />
          <span className="text-body-2 text-fg-muted font-medium tabular-nums">
            {phaseText === null ? totalDays : `${phaseText}, ${totalDays}`}
          </span>
        </p>
      }
      title={plan.title}
      trailing={menu}
      trailingBeside
      lead={
        <>
          <span className="tabular-nums">{planOverviewLead(plan, companions, today)}</span>
          {petPending && <Skeleton className="ml-2 inline-block h-4 w-20 align-middle" />}
        </>
      }
    />
  )
}
