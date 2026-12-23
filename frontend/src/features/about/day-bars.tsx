import { DAY_BARS_SPECIMEN, HOURLY_GRADE_EDGES } from '@/features/about/about-specimen-data'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'

/** 노면 온도 → 등급. 경계는 서버 기본값과 같다 (`HOURLY_GRADE_EDGES`) */
export function dayBarGrade(pavement: number): 'SAFE' | 'CAUTION' | 'DANGER' {
  if (pavement >= HOURLY_GRADE_EDGES.danger) return 'DANGER'
  if (pavement >= HOURLY_GRADE_EDGES.caution) return 'CAUTION'
  return 'SAFE'
}

const BAR_TONE = {
  SAFE: 'bg-metric-high-500',
  CAUTION: 'bg-day-caution',
  DANGER: 'bg-metric-critical-500',
} as const

/**
 * 오늘 남은 시간의 노면 온도 막대 — 소개 화면의 고정 예시다 (실제 화면은 `WalkTimesCurve`).
 *
 * 그림이라 `role="img"` 하나로 읽히고, 색으로만 말하지 않게 이름이 언제부터 안전한지를
 * 문장으로 갖는다.
 */
export function DayBars({ className }: { className?: string }) {
  const max = Math.max(...DAY_BARS_SPECIMEN.map((bar) => bar.pavement))
  const firstSafe = DAY_BARS_SPECIMEN.find((bar) => dayBarGrade(bar.pavement) === 'SAFE')

  return (
    <div
      role="img"
      aria-label={fillTemplate(messages.about.example.barsAria, {
        from: DAY_BARS_SPECIMEN[0].hour,
        to: DAY_BARS_SPECIMEN[DAY_BARS_SPECIMEN.length - 1]?.hour ?? '',
        safe: firstSafe?.hour ?? '',
      })}
      className={cn('grid grid-cols-8 gap-2', className)}
    >
      {DAY_BARS_SPECIMEN.map((bar) => (
        <div key={bar.hour} className="flex flex-col items-center gap-2">
          <div className="flex h-20 items-end">
            <span
              className={cn('block w-2.5 rounded-full', BAR_TONE[dayBarGrade(bar.pavement)])}
              style={{ height: `${(bar.pavement / max) * 100}%` }}
            />
          </div>
          <span className="text-caption text-fg-muted tabular-nums">
            {fillTemplate(messages.about.example.barHour, { hour: bar.hour })}
          </span>
        </div>
      ))}
    </div>
  )
}
