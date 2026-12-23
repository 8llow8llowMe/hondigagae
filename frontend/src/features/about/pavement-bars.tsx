import {
  PAVEMENT_SPECIMEN,
  type PavementGrade,
  pavementGrade,
} from '@/features/about/about-specimen-data'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

const BAR_TONE: Record<PavementGrade, string> = {
  SAFE: 'bg-metric-high-500',
  CAUTION: 'bg-day-caution',
  DANGER: 'bg-metric-critical-500',
}

/**
 * 하루 아스팔트 온도 막대 — 고정 예시다. 지금 시각만 진하다.
 *
 * 그림이라 `role="img"` 하나로 읽히고, 색으로만 말하지 않게 이름이 언제 안전한지 말한다.
 */
export function PavementBars({ className }: { className?: string }) {
  const max = Math.max(...PAVEMENT_SPECIMEN.values)

  return (
    <div
      role="img"
      aria-label={messages.about.day.morning.barsAria}
      className={cn('flex h-11 items-end justify-between md:h-16', className)}
    >
      {PAVEMENT_SPECIMEN.values.map((pavement, index) => {
        const hour = PAVEMENT_SPECIMEN.startHour + index
        return (
          <span
            key={hour}
            className={cn(
              'block w-2.5 rounded-full',
              BAR_TONE[pavementGrade(pavement)],
              hour !== PAVEMENT_SPECIMEN.currentHour && 'opacity-40',
            )}
            style={{ height: `${(pavement / max) * 100}%` }}
          />
        )
      })}
    </div>
  )
}
