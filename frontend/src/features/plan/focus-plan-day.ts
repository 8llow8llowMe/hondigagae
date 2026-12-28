import { planDayAnchorId } from '@/features/plan/plan-day-section'

/** 그 일자 제목으로 화면과 포커스를 함께 옮긴다. 제목은 원래 포커스를 받지 않아 그때만 연다 */
export function focusPlanDay(day: number): void {
  const heading = document.getElementById(planDayAnchorId(day))
  if (heading === null) return
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
  heading.scrollIntoView({ block: 'start' })
  heading.focus({ preventScroll: true })
}
