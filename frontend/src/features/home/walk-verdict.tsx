'use client'

import { BasisFootnote } from '@/components/basis-footnote'
import { InfoTip } from '@/components/info-tip'
import { METRIC_WORD_TONE } from '@/components/metric'
import { ReasonList } from '@/components/reason-list'
import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { walkSafetyTone } from '@/lib/insight/tone'
import { withoutWarningReason } from '@/lib/insight/verdict-reasons'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'
import type { WalkSafetyResponse } from '@/types/insight'

/**
 * 지금 산책해도 되는지의 근거 — `왜 이렇게 봤나요` 의 첫 덩어리.
 *
 * 결론은 첫 화면 문장(`HomeHero`)이 이미 말했다. 여기는 지금 등급 · 체감온도 · 근거 문장을
 * 접지 않고 편다(#840). 특보는 첫 문장 아래 한 번만 선다(#349) — 근거의 특보 줄도 뺀다.
 *
 * 등급의 행동 문장(`description`)은 첫 화면이 특보 문장을 대신 보여 주는 날에도 읽을 수 있게
 * 여기 남긴다.
 */
export function WalkVerdict({
  data,
  petName,
  todayLabel,
  basisIsDefault,
  busy = false,
}: {
  data: WalkSafetyResponse
  petName: string | null
  todayLabel: string
  /** 고른 장소가 없어 대표 지점으로 판정한 것인가 (#636) */
  basisIsDefault: boolean
  busy?: boolean
}) {
  const tone = walkSafetyTone(data.walkSafetyLevel.code)
  const feelsLike = formatStandaloneCelsius(data.feelsLikeCelsius)

  return (
    <div
      aria-busy={busy || undefined}
      className={cn('flex flex-col gap-3 px-6 md:px-0', busy && 'opacity-55')}
    >
      <div>
        <p className="text-body-1 flex flex-wrap items-center gap-x-1.5 font-semibold tabular-nums">
          <span className={METRIC_WORD_TONE[tone]}>
            {messages.home.walkTodayLabel} {data.walkSafetyLevel.name}
          </span>
          {feelsLike !== null && (
            <span className="inline-flex items-center gap-1">
              {messages.home.feelsLikeLabel} {feelsLike}℃
              {data.feelsLikeBasis !== null && (
                <InfoTip label={messages.home.feelsLikeBasisLabel}>
                  {data.feelsLikeBasis}
                  <BasisFootnote
                    humidity={data.humidity}
                    providerName={data.weatherProviderName}
                    className="mt-2"
                  />
                </InfoTip>
              )}
            </span>
          )}
        </p>
        <p className="text-caption text-fg-muted mt-1 font-medium tabular-nums">
          {todayLabel} · {data.placeTitle} {messages.home.basisSuffix}
          {petName !== null && ` · ${petName} ${messages.home.basisSuffix}`}
        </p>
        {basisIsDefault && (
          <p className="text-caption text-fg-muted font-medium">{messages.home.basisDefaultNote}</p>
        )}
      </div>

      {data.walkSafetyLevel.description !== null && (
        <p className="text-body-2 text-fg break-keep">{data.walkSafetyLevel.description}</p>
      )}
      <ReasonList reasons={withoutWarningReason(data.reasons, data.weatherWarning)} />
    </div>
  )
}
