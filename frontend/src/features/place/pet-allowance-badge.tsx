import { Badge, type BadgeTone } from '@/components/badge'
import { MetricBadge } from '@/components/metric'
import { messages } from '@/lib/messages'

/**
 * 동반 여부 한 줄. **글자는 서버가 준 이름 그대로고 색만 여기서 고른다.**
 *
 * 초록은 "갈 수 있다" 가 확정된 곳에만 쓴다. 일부만 되는 곳은 모래색, 안 되는 곳은
 * 붉은색이다. 등록된 정보가 없는 곳은 점 대신 점선 테두리로 "모름" 을 말한다.
 */
export type PetAllowanceTone = 'allowed' | 'partial' | 'blocked' | 'unknown' | 'other'

const TONE: Record<Exclude<PetAllowanceTone, 'unknown'>, BadgeTone> = {
  allowed: 'brand',
  partial: 'accent',
  blocked: 'danger',
  other: 'neutral',
}

export function petAllowanceTone(code: string | null | undefined): PetAllowanceTone {
  switch (code) {
    case 'ALLOWED':
      return 'allowed'
    case 'PARTIALLY_ALLOWED':
      return 'partial'
    case 'NOT_ALLOWED':
      return 'blocked'
    case 'UNKNOWN':
      return 'unknown'
    default:
      return 'other'
  }
}

export function PetAllowanceBadge({ tone, name }: { tone: PetAllowanceTone; name: string }) {
  if (tone === 'unknown') {
    return (
      <MetricBadge tone="unknown" size="sm">
        {messages.place.petAllowanceUnknown}
      </MetricBadge>
    )
  }
  return (
    <Badge tone={TONE[tone]} strong>
      {name}
    </Badge>
  )
}
