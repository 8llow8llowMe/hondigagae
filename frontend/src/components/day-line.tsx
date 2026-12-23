import { METRIC_BAR_TONE, METRIC_WORD_TONE, type MetricTone } from '@/components/metric'
import { walkSafetyTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'
import type { HourlyWalkSafetyItem } from '@/types/insight'

type Run = { tone: MetricTone; code: string; name: string; at: string; cells: number }

/** 같은 등급이 이어지는 시각을 한 토막으로 묶는다 */
export function toDayRuns(hourly: readonly HourlyWalkSafetyItem[]): Run[] {
  const runs: Run[] = []
  for (const hour of hourly) {
    const last = runs[runs.length - 1]
    if (last !== undefined && last.code === hour.walkSafetyLevel.code) {
      last.cells += 1
      continue
    }
    runs.push({
      tone: walkSafetyTone(hour.walkSafetyLevel.code),
      code: hour.walkSafetyLevel.code,
      name: hour.walkSafetyLevel.name,
      at: hour.at,
      cells: 1,
    })
  }
  return runs
}

/**
 * 하루 띠 — 오늘 남은 시간이 언제 바뀌는지를 사진 아래 한 줄로 보여 준다.
 *
 * 색만으로 말하지 않는다. 바뀌는 첫 시각을 띠 아래에 글자로 적고(`18시부터 안전`), 전체 흐름은
 * 화면 낭독기용 문장으로 남긴다.
 */
export function DayLine({
  hourly,
  label,
  className,
}: {
  hourly: readonly HourlyWalkSafetyItem[]
  /** 왼쪽 글 — 누구 기준 · 어디 기준 */
  label: string
  className?: string
}) {
  const runs = toDayRuns(hourly)
  if (runs.length === 0) return null

  const total = hourly.length
  const change = runs[1]
  const offset = change === undefined ? 0 : ((runs[0]?.cells ?? 0) / total) * 100
  const changeText = change === undefined ? (runs[0]?.name ?? '') : sentence(change.at, change.name)
  const tone = (change ?? runs[0])?.tone ?? 'unknown'

  return (
    <div className={className}>
      <div aria-hidden className="flex h-1.5 w-full md:h-2">
        {runs.map((run) => (
          <span
            key={run.at}
            className={cn('block h-full', METRIC_BAR_TONE[run.tone])}
            style={{ width: `${(run.cells / total) * 100}%` }}
          />
        ))}
      </div>
      <p className="sr-only">{runs.map((run) => sentence(run.at, run.name)).join(', ')}</p>
      <div className="text-body-2 flex justify-between gap-4 px-6 pt-3 font-semibold tabular-nums md:relative md:block md:min-h-9 md:px-0">
        <span className="text-fg">{label}</span>
        <span
          aria-hidden
          className={cn('shrink-0 md:absolute md:top-3', METRIC_WORD_TONE[tone])}
          // 바뀌는 자리 바로 아래. 왼쪽 글을 덮지 않게 40%, 오른쪽을 넘지 않게 84% 로 묶는다
          style={{ left: `${Math.min(84, Math.max(40, offset))}%` }}
        >
          {changeText}
        </span>
      </div>
    </div>
  )
}

function sentence(at: string, name: string): string {
  return messages.home.dayLineFrom
    .replace('{hour}', String(Number.parseInt(at.slice(11, 13), 10)))
    .replace('{level}', name)
}
