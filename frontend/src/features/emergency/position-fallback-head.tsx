import { Button } from '@/components/button'
import { PinIcon } from '@/components/icons'
import type { PositionFailure } from '@/lib/geo/current-position'
import type { JejuRegionCode } from '@/lib/geo/jeju-regions'
import { messages } from '@/lib/messages'

const REASON_TEXT: Record<PositionFailure, string> = {
  denied: messages.emergency.positionDenied,
  // 아직 묻지 않은 상태 — 답을 못 받은 것과 할 일이 같다
  unasked: messages.emergency.positionTimeout,
  timeout: messages.emergency.positionTimeout,
  unsupported: messages.emergency.positionUnsupported,
  outside: messages.emergency.positionOutside,
}

/** 왜 내 위치가 아닌지와 지금 어디서 찾았는지. 지역을 골랐으면 그 지역을 말한다 */
export function positionFallbackText(
  reason: PositionFailure,
  regionCode: JejuRegionCode | null,
): string {
  return REASON_TEXT[reason].replace(
    '{where}',
    regionCode === null
      ? messages.emergency.regionNone
      : messages.emergency.regionLabel[regionCode],
  )
}

/** 다시 눌러 답이 달라지는 실패만 버튼을 준다. 미지원·제주 밖은 눌러도 같다 */
export function canRetryPosition(reason: PositionFailure): boolean {
  return reason !== 'unsupported' && reason !== 'outside'
}

/**
 * 위치를 못 받은 날의 안내 — 다시 찾는 버튼, 까닭, 대신 할 일(지역 고르기).
 * 지역은 위쪽 조건 칩에서 고른다.
 */
export function PositionFallbackHead({
  reason,
  regionCode,
  onLocate,
  className,
}: {
  reason: PositionFailure | null
  regionCode: JejuRegionCode | null
  onLocate: () => void
  className?: string
}) {
  if (reason === null) return null

  return (
    <div className={className}>
      {canRetryPosition(reason) && (
        <Button
          variant="outline"
          size="lg"
          onClick={onLocate}
          leading={<PinIcon size={20} aria-hidden />}
          className="mb-2 w-full"
        >
          {messages.emergency.locateCta}
        </Button>
      )}
      <p role="status" className="text-body-2 text-fg-muted break-keep">
        {`${positionFallbackText(reason, regionCode)} ${
          reason === 'denied'
            ? messages.emergency.regionPickHintDenied
            : messages.emergency.regionPickHint
        }`}
      </p>
    </div>
  )
}
