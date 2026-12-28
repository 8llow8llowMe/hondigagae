import { ChevronRightIcon } from '@/components/icons'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { PlanPackingListResponse } from '@/types/plan'

/**
 * 출발 직전 준비물로 내려가는 한 줄. 좁은 화면에서는 준비물이 일정 아래에 있어 이 줄이 길을
 * 낸다. lg 부터는 준비물이 오른쪽 열 위쪽에 보이므로 서지 않는다.
 */
export function PlanPackingStrip({
  targetId,
  list = null,
}: {
  targetId: string
  list?: PlanPackingListResponse | null
}) {
  return (
    <a
      href={`#${targetId}`}
      className={cn(
        'focus-visible:ring-brand-500 flex min-h-11 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:outline-none lg:hidden',
        INSET_CLASS.card,
      )}
    >
      <span className="text-body-2 text-fg min-w-0 flex-1 font-semibold break-keep">
        {list === null || list.items.length === 0
          ? messages.plan.packingPromptTitle
          : fillTemplate(messages.plan.packingPromptProgress, {
              total: String(list.items.length),
              checked: String(list.checkedCount),
            })}
      </span>
      <ChevronRightIcon size={20} aria-hidden className="text-fg shrink-0" />
    </a>
  )
}
