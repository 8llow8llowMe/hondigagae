import type { ReactNode } from 'react'

import { Badge } from '@/components/badge'
import { ChevronDownIcon } from '@/components/icons'
import { METRIC_BADGE_TONE, type MetricTone } from '@/components/metric'

export function LevelBadge({ tone, children }: { tone: MetricTone; children: ReactNode }) {
  return (
    <Badge tone={METRIC_BADGE_TONE[tone]} strong>
      {children}
    </Badge>
  )
}

/** 글자 버튼 — "더 보기 v". 누름 높이 44 */
export const TEXT_BUTTON_CLASS =
  'text-body-1 text-fg focus-visible:ring-brand-500 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none'

/** 근거를 접어 두는 자리. `details` 라 스크립트 없이도 열린다 */
export function Disclosure({
  label,
  openLabel = label,
  children,
}: {
  label: string
  openLabel?: string
  children: ReactNode
}) {
  return (
    <details className="group">
      <summary
        className={`${TEXT_BUTTON_CLASS} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        <span className="group-open:hidden">{label}</span>
        <span className="hidden group-open:inline">{openLabel}</span>
        <ChevronDownIcon
          size={18}
          aria-hidden
          className="shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>
      {children}
    </details>
  )
}

export function RetryLine({
  message,
  retryLabel,
  onRetry,
}: {
  message: string
  retryLabel: string
  onRetry: () => void
}) {
  return (
    <div className="flex flex-col items-start px-6 md:px-0">
      <p className="text-body-1 text-fg-muted font-normal">{message}</p>
      <button type="button" onClick={onRetry} className={TEXT_BUTTON_CLASS}>
        {retryLabel}
      </button>
    </div>
  )
}

/** 글머리표 목록. 항목이 없으면 자리도 없다 */
export function BulletList({ items }: { items: readonly string[] }) {
  if (items.length === 0) return null
  return (
    <ul className="text-body-1 text-fg list-disc pl-5 font-normal break-keep">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  )
}
