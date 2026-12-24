import { Skeleton } from '@/components/skeleton'
import { EmergencySkeleton, FeatureSkeleton } from '@/features/emergency/emergency-skeleton'
import { FEATURE_BOX_CLASS } from '@/features/emergency/facility-row'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { messages } from '@/lib/messages'

/**
 * `/emergency` 스켈레톤 — 기본 보기인 목록과 같은 자리에 선다.
 *
 * 제목은 기본 조건의 것을 그대로 쓴다. 조건을 실은 주소로 들어오면 데이터가 오면서
 * 제목만 바뀌고 자리는 움직이지 않는다.
 */
export default function EmergencyLoading() {
  return (
    <PageShell aria-busy>
      <PageHead
        back={{ href: '/', label: messages.emergency.backHome }}
        title={`${messages.emergency.titleOpenNow}${messages.emergency.titleNoun.ANIMAL_HOSPITAL}`}
        trailing={<Skeleton className="h-11 w-22 rounded-md" />}
      />
      <div
        aria-hidden
        className="border-border mx-6 mt-2 flex h-11.5 items-center gap-6 border-b md:mx-0"
      >
        <Skeleton variant="text" className="h-5 w-10" />
        <Skeleton variant="text" className="h-5 w-10" />
        <Skeleton variant="text" className="h-5 w-10" />
      </div>
      <div aria-hidden className="mt-4 flex gap-2 overflow-hidden px-6 md:px-0">
        {['w-28', 'w-20', 'w-16', 'w-24', 'w-28'].map((width, index) => (
          <Skeleton key={index} className={`h-11 shrink-0 rounded-full ${width}`} />
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-6 lg:mt-8 lg:grid lg:grid-cols-[320px_1fr] lg:gap-10">
        <div className="flex flex-col gap-6 px-6 md:px-0">
          <div className={FEATURE_BOX_CLASS}>
            <FeatureSkeleton />
          </div>
          <Skeleton className="h-13 rounded-md" />
        </div>
        <div className="border-border min-w-0 max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-10">
          <EmergencySkeleton />
        </div>
      </div>
    </PageShell>
  )
}
