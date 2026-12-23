import { Skeleton } from '@/components/skeleton'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { PlanListSkeleton } from '@/features/plan/plan-list-skeleton'
import { messages } from '@/lib/messages'

/** 일정 목록의 자리 */
export default function PlansLoading() {
  return (
    <PageShell aria-busy>
      <PageHead
        className="pt-3"
        title={messages.plan.pageTitle}
        trailing={<Skeleton className="h-11 w-28 rounded-md" />}
      />
      <div aria-hidden className="mt-2 flex gap-2 overflow-hidden px-6 py-1 md:px-0">
        {['w-18', 'w-18', 'w-18', 'w-18', 'w-20'].map((width, index) => (
          <Skeleton key={index} className={`h-11 shrink-0 rounded-full ${width}`} />
        ))}
      </div>
      <div className="mt-10">
        <PlanListSkeleton />
      </div>
    </PageShell>
  )
}
