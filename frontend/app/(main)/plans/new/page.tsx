import { PlanCreateView } from '@/features/plan/plan-create-view'
import { serviceTodayDay } from '@/lib/date/day'
import { messages } from '@/lib/messages'

export const metadata = {
  title: `${messages.plan.createTitle} · 혼디가개`,
  description: messages.plan.createDescription,
}

/**
 * 직접 만들기. 폼이라 서버에서 채울 값이 없다. 반려견 목록은 클라이언트가 조회한다
 * (`architecture-guide.md` §9 결정 트리 1번).
 */
export default function PlanCreatePage() {
  // KST 날짜다. `toISOString()` 으로 자르면 오전 9시 전에 어제가 된다 (#1396)
  const today = serviceTodayDay(new Date())

  return <PlanCreateView today={today} />
}
