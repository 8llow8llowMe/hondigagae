import { ButtonLink } from '@/components/button'
import { Surface } from '@/components/surface'
import { SparkIcon } from '@/features/favorite/spark-icon'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { PlanStatusBadge } from '@/features/plan/plan-status-badge'
import { SharedPlanItemRow } from '@/features/plan/shared-plan-item-row'
import { messages } from '@/lib/messages'
import { addPlanDays } from '@/lib/plan/date'
import { groupItemsByDay } from '@/lib/plan/detail'
import { spokenDateRange, spokenDay } from '@/lib/plan/spoken-date'
import { INSET_CLASS } from '@/lib/ui/inset'
import type { SharedPlan, SharedPlanItem } from '@/types/plan'

/**
 * 공유 링크로 연 일정. **읽기 전용이다** — 체크 · 편집 · 메모가 없고, 응답에도 없다.
 *
 * 함께 간 반려견과 링크 만료일은 응답(`SharedPlan`)에 없어 적지 않는다.
 */
export function SharedPlanSection({ plan }: { plan: SharedPlan }) {
  const { days, outOfRange } = groupItemsByDay(plan.items, plan.totalDays)

  return (
    <PageShell>
      <PageHead
        back={{ label: messages.common.notFoundHomeAction, href: '/' }}
        status={<PlanStatusBadge status={plan.status} />}
        title={plan.title}
        lead={`${spokenDateRange(plan.startDate, plan.endDate, new Date().getFullYear())}, ${messages.plan.totalDays.replace('{days}', String(plan.totalDays))}`}
      />
      <p
        data-page-footer=""
        className="bg-band text-body-2 text-fg mx-6 mt-5 rounded-md px-4 py-4 break-keep md:mx-0"
      >
        {messages.plan.sharedReadOnlyNote}
      </p>

      <div className="mt-8 grid gap-y-11 md:gap-y-14 lg:grid-cols-[1fr_340px] lg:items-start lg:gap-x-16">
        <div className="flex min-w-0 flex-col gap-11 md:gap-14">
          {days.map((group) => {
            const date = addPlanDays(plan.startDate, group.day - 1)
            const dayText = date === null ? null : spokenDay(date)
            return (
              <Surface
                key={group.day}
                title={messages.plan.dayLabel.replace('{day}', String(group.day))}
                description={
                  <>
                    {dayText !== null && (
                      <p className="text-body-1 text-fg-muted tabular-nums">{dayText}</p>
                    )}
                    {group.items.length === 0 && (
                      <p className="text-body-1 text-fg-muted break-keep">
                        {messages.plan.sharedDayEmpty}
                      </p>
                    )}
                  </>
                }
              >
                {group.items.length > 0 && <Items items={group.items} />}
              </Surface>
            )
          })}
          {outOfRange.length > 0 && (
            <Surface title={messages.plan.outOfRangeTitle}>
              <Items items={outOfRange} />
            </Surface>
          )}
        </div>

        <Surface
          title={messages.plan.sharedMakeTitle}
          description={
            <p className="text-body-1 text-fg-muted break-keep">
              {messages.plan.sharedMakeDescription}
            </p>
          }
        >
          <div className={INSET_CLASS.card}>
            <ButtonLink
              href="/ai-plans/new"
              size="lg"
              leading={<SparkIcon size={20} />}
              className="mt-2 w-full"
            >
              {messages.plan.sharedMakeAction}
            </ButtonLink>
          </div>
        </Surface>
      </div>
    </PageShell>
  )
}

function Items({ items }: { items: readonly SharedPlanItem[] }) {
  return (
    <ol className={`mt-3 ${INSET_CLASS.card}`}>
      {items.map((item) => (
        <SharedPlanItemRow key={`${item.day}-${item.sequence}`} item={item} />
      ))}
    </ol>
  )
}
