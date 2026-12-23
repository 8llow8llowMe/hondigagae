import { ButtonLink } from '@/components/button'
import { messages } from '@/lib/messages'
import { pickBriefingDate } from '@/lib/plan/briefing'
import { INSET_CLASS } from '@/lib/ui/inset'

/** 출발 전날과 여행 중에만 서는 브리핑 입구. 띠 하나에 무엇을 볼 수 있는지와 단추만 둔다 */
export function PlanBriefingBanner({
  planId,
  startDate,
  endDate,
  today,
}: {
  planId: string
  startDate: string
  endDate: string
  today: string
}) {
  const target = pickBriefingDate(startDate, endDate, today)
  if (target === null) return null
  const eve = target.kind === 'EVE'

  return (
    <div className={INSET_CLASS.card}>
      <div className="bg-band flex items-center justify-between gap-4 rounded-md px-4 py-4">
        <div className="min-w-0">
          <p className="text-body-1 text-fg font-semibold">
            {eve ? messages.plan.briefingBannerEveTitle : messages.plan.briefingBannerTodayTitle}
          </p>
          <p className="text-body-2 text-fg-muted break-keep">
            {eve
              ? messages.plan.briefingBannerEveDescription
              : messages.plan.briefingBannerTodayDescription}
          </p>
        </div>
        <ButtonLink href={`/plans/${planId}/briefing`} size="md" className="shrink-0">
          {messages.plan.briefingBannerAction}
        </ButtonLink>
      </div>
    </div>
  )
}
