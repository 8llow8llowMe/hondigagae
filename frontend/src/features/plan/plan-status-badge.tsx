import { Badge, type BadgeTone } from '@/components/badge'
import type { CodeNameMetadata } from '@/types/api'

/**
 * 일정 상태 — 점과 이름. 이름은 서버가 준 것을 그대로 쓴다.
 * 확정만 초록이다. 초안과 완료는 지금 할 일이 아니라 눈에 띄지 않게 둔다.
 */
const TONE: Record<string, BadgeTone> = {
  CONFIRMED: 'brand',
}

export function PlanStatusBadge({
  status,
  className,
}: {
  status: CodeNameMetadata
  className?: string
}) {
  return (
    <Badge tone={TONE[status.code] ?? 'neutral'} strong {...(className && { className })}>
      {status.name}
    </Badge>
  )
}
