'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

import { Skeleton } from '@/components/skeleton'
import { planDayAnchorId } from '@/features/plan/plan-day-section'
import { messages } from '@/lib/messages'
import { clampRouteDay } from '@/lib/plan/route-day'
import { cn } from '@/lib/utils/cn'
import type { PlanDayWeatherItem } from '@/types/plan'

/**
 * 일자 칩 한 줄. 누르면 그 날로 내려가고 지도도 그 날 동선으로 바뀐다.
 *
 * 전에는 "일자별 적합도" 목차와 지도의 일자 칩이 따로 있어 같은 날을 두 군데서 골랐다.
 * 등급은 글자로 붙이고, 판정이 없는 날은 일차만 적는다. 고른 날은 `?day=` 에 있다.
 */
export function PlanDayJump({
  totalDays,
  verdicts,
  verdictsPending = false,
}: {
  totalDays: number
  verdicts: readonly PlanDayWeatherItem[]
  verdictsPending?: boolean
}) {
  const pathname = usePathname()
  const selected = clampRouteDay(useSearchParams().get('day'), totalDays)
  const levels = new Map(
    verdicts.flatMap((verdict) =>
      verdict.suitabilityLevel === null ? [] : [[verdict.day, verdict.suitabilityLevel.name]],
    ),
  )
  const currentRef = useRef<HTMLAnchorElement>(null)
  // 긴 여행을 뒷날로 열면 고른 칩이 줄 밖에 있다. 가로로만 데려온다
  useEffect(() => {
    const chip = currentRef.current
    const rail = chip?.closest('ul')
    if (chip === null || rail === null || rail === undefined) return
    const overflow = chip.offsetLeft + chip.offsetWidth - rail.clientWidth
    if (overflow > 0) rail.scrollLeft = overflow + 24
  }, [selected])

  return (
    <nav aria-label={messages.plan.verdictTocTitle}>
      <ul className="relative flex [scrollbar-width:none] gap-2 overflow-x-auto px-6 py-1 md:flex-wrap md:overflow-visible md:px-0">
        {Array.from({ length: totalDays }, (_, index) => index + 1).map((day) => {
          const level = levels.get(day)
          const current = day === selected
          return (
            <li key={day} className="shrink-0">
              <Link
                ref={current ? currentRef : undefined}
                href={`${pathname}?day=${String(day)}#${planDayAnchorId(day)}`}
                replace
                scroll={false}
                aria-current={current ? 'true' : undefined}
                onClick={() => {
                  document.getElementById(planDayAnchorId(day))?.scrollIntoView({ block: 'start' })
                }}
                className={cn(
                  'text-body-2 inline-flex h-11 items-center gap-1.5 rounded-full border px-4 font-semibold whitespace-nowrap tabular-nums transition-colors',
                  'focus-visible:ring-brand-500 focus-visible:ring-2 focus-visible:outline-none',
                  current
                    ? 'border-fg bg-fg text-fg-inverse'
                    : 'bg-bg border-border-strong text-fg hover:bg-band',
                )}
              >
                {messages.plan.dayLabel.replace('{day}', String(day))}
                {level !== undefined && (
                  <span>
                    <span className="sr-only">{`${messages.common.metricAxisSuitability} `}</span>
                    {level}
                  </span>
                )}
                {level === undefined && verdictsPending && (
                  <Skeleton className="h-4 w-8 rounded-full" />
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
