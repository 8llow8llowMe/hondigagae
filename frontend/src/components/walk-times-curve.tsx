'use client'

import { useRef, useState } from 'react'

import { Chip, ChipGroup } from '@/components/chip'
import { METRIC_BAR_TONE, METRIC_WORD_TONE } from '@/components/metric'
import { type ScrollRail, ScrollRailArrows, useScrollRail } from '@/components/scroll-rail'
import { formatCelsius } from '@/lib/format/celsius'
import { markGoldenWindow } from '@/lib/insight/golden-window'
import { walkSafetyTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'
import type { HourlyWalkSafetyItem } from '@/types/insight'

type CurveMode = 'pavement' | 'temperature'

/**
 * 시각별 막대 — 추정 노면 온도(기본)와 기온을 칩으로 바꿔 본다.
 *
 * 높이는 그날 값의 최저와 최고 사이 비율이고 색은 서버가 준 시각별 등급이다. 색만으로 말하지
 * 않게 막대 위에 온도를, 칸마다 낭독기용 등급 이름을 둔다. 추천 구간에 드는 시각은 굵게 쓴다.
 */
export function WalkTimesCurve({
  hourly,
  goldenStart,
  goldenEnd,
  rail: hoisted,
}: {
  hourly: readonly HourlyWalkSafetyItem[]
  /** 추천 구간. **호출부 응답의 값이다** — 이 컴포넌트가 다시 판정하지 않는다 */
  goldenStart: string | null
  goldenEnd: string | null
  /**
   * 호출부가 스크롤 상태를 들고 있을 때 ([#730](https://github.com/8llow8llowMe/hondigagae/issues/730)).
   *
   * **주면 화살표를 여기서 그리지 않는다** — 호출부가 자기 제목 줄에 그린다. 오버레이
   * 화살표가 칸의 온도 값을 덮는 것이 이 이슈의 제보였고, 그 자리를 벗어나려면 **레일
   * 바깥**에 서야 하는데 그 바깥이 이 컴포넌트에도 바깥이다.
   *
   * **훅을 여기서 조건부로 부르지 않는다** — 안 쓰더라도 `useScrollRail` 은 늘 부른다
   * (ref 가 비면 측정이 즉시 빠져나가 아무 일도 하지 않는다). 훅 순서는 갈리면 안 된다.
   */
  rail?: ScrollRail & { ref: React.RefObject<HTMLUListElement | null> }
}) {
  /*
    **추천 구간이 시작하는 칸.** 레일의 초기 위치가 여기로 맞춰진다
    ([#671](https://github.com/8llow8llowMe/hondigagae/issues/671) **F-1**) — 여태는 언제나
    `scrollLeft: 0`, 곧 **가장 이른 = 가장 나쁜 시각**에서 시작했다. 창이 없는 날에는
    아무 칸에도 붙지 않아 예전 그대로다.

    **`hoisted` 를 받은 날에는 옮기지 않는다** — 그때 스크롤러에 붙는 ref 는 호출부의
    것이고 `own.ref` 는 비어 있어, 훅이 잴 스크롤러가 없다. 지금 두 소비처(홈·브리핑)는
    모두 레일을 넘기지 않는다.
  */
  const goldenStartRef = useRef<HTMLLIElement>(null)

  // 훅은 early return 보다 위다 — 곡선이 비는 날과 아닌 날의 훅 순서가 달라지면 안 된다
  const own = useScrollRail<HTMLUListElement>({ focusRef: goldenStartRef })
  const rail = hoisted ?? own

  /*
    추천 구간 표시 (#312). **문장이 가리키는 시각을 곡선에서도 짚는다** — 위에서
    `17:00 – 23:00` 을 추천해 놓고 아래 셀 중 어느 것이 그 구간인지 표시가 없어,
    시각을 하나씩 대조해야 문장과 그림이 이어졌다.

    **면의 색은 이제 칸마다의 등급이다** ([#656](https://github.com/8llow8llowMe/hondigagae/issues/656)).
    #312 는 구간 전체를 `goldenLevel` 한 톤으로 칠하면서 *"칸마다 색이 갈리면 면이 아니라
    줄무늬가 된다"* 고 적었는데, 그 판단이 틀린 것으로 드러났다 — `11:00 – 23:00` 창 안에서
    14 · 15시만 주의였던 날(2026-09-15 dev 실측) 면은 그 사실을 한 번도 말하지 못했다.
    **한 톤이 감춘 것은 줄무늬가 아니라 구간 안의 차이였다.**

    #637 이 같은 사실을 헤드라인 아래 문장으로 옮겼다. 면도 같은 말을 해야 문장과 그림이
    어긋나지 않는다 — 문장이 `14–15시는 … 주의` 라고 적는데 면이 내내 한 색이면, 이 섹션이
    두 번 겪은 실패(곡선과 문장이 서로 다른 말을 한다, #270)가 다시 난다.

    **줄무늬 걱정은 칸 간격이 이미 막는다.** 칸 사이를 `gap` 이 아니라 셀 안쪽 padding 으로
    주므로 같은 등급이 이어지는 칸은 tint 가 정확히 맞닿아 한 면이 된다 — 색이 갈리는 자리에만
    경계가 생기고, 그 경계가 곧 "여기서 등급이 바뀐다" 는 정보다.

    `goldenLevel` 은 이제 **어느 화면도 렌더하지 않는다** (#671 A-3 · A-4). 마지막 소비처였던
    홈·브리핑의 헤드라인 시각 색까지 걷혔다 — 같은 이유다. 창 하나에 등급 하나를 붙인 값이라
    창 안의 차이를 말하지 못한다. 응답 필드는 그대로 받는다.
  */
  const marks = markGoldenWindow(hourly, goldenStart, goldenEnd)

  const [mode, setMode] = useState<CurveMode>('pavement')
  // 회색 막대는 구간 밖에도 선다 — 하나라도 있으면 뜻을 적는다
  const hasUnknown = hourly.some((hour) => walkSafetyTone(hour.walkSafetyLevel.code) === 'unknown')
  const values = hourly.map((hour) =>
    mode === 'pavement' ? hour.estimatedPavementCelsius : hour.temperature,
  )
  const lowest = Math.min(...values)
  const span = Math.max(1, Math.max(...values) - lowest)

  if (hourly.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      <div className="scroll-rail min-w-0">
        <ul
          ref={rail.ref}
          onScroll={rail.onScroll}
          className={cn('flex items-end overflow-x-auto', 'scrollbar-none', rail.fadeClassName)}
        >
          {hourly.map((hour, index) => (
            <HourCell
              key={hour.at}
              hour={hour}
              mode={mode}
              height={BAR_MIN + (((values[index] ?? lowest) - lowest) / span) * (BAR_MAX - BAR_MIN)}
              inGoldenWindow={marks[index]?.inWindow ?? false}
              ref={marks[index]?.windowStart === true ? goldenStartRef : undefined}
            />
          ))}
        </ul>
        {hoisted === undefined && (
          <ScrollRailArrows
            rail={rail}
            prevLabel={messages.home.goldenCurvePrev}
            nextLabel={messages.home.goldenCurveNext}
          />
        )}
      </div>

      {hasUnknown && (
        <p className="text-caption text-fg-muted break-keep">
          {messages.home.goldenCurveUnknownNote}
        </p>
      )}

      <ChipGroup label={messages.home.curveModeLabel} exclusive className="flex gap-2">
        <Chip exclusive selected={mode === 'pavement'} onSelect={() => setMode('pavement')}>
          {messages.home.goldenCurveRowPavement}
        </Chip>
        <Chip exclusive selected={mode === 'temperature'} onSelect={() => setMode('temperature')}>
          {messages.home.goldenCurveRowTemperature}
        </Chip>
      </ChipGroup>
    </div>
  )
}

/** 막대 높이의 바닥과 천장. 값의 비율만 쓰면 낮은 날에 막대가 사라진다 */
const BAR_MIN = 20
const BAR_MAX = 80

function HourCell({
  hour,
  mode,
  height,
  inGoldenWindow,
  ref,
}: {
  hour: HourlyWalkSafetyItem
  mode: CurveMode
  height: number
  inGoldenWindow: boolean
  ref?: React.Ref<HTMLLIElement> | undefined
}) {
  const tone = walkSafetyTone(hour.walkSafetyLevel.code)
  const temperature = formatCelsius(hour.temperature)
  const pavement = formatCelsius(hour.estimatedPavementCelsius)
  const shown = mode === 'pavement' ? hour.estimatedPavementCelsius : hour.temperature

  return (
    <li
      ref={ref}
      className="text-caption flex min-w-10 flex-1 shrink-0 flex-col items-center justify-end font-medium tabular-nums"
    >
      <span aria-hidden className="text-fg-muted">
        {Math.round(shown)}°
      </span>
      <span
        aria-hidden
        className={cn('mt-1 mb-1.5 block w-2.5 rounded-full', METRIC_BAR_TONE[tone])}
        style={{ height }}
      />
      <span className={inGoldenWindow ? 'text-fg font-semibold' : 'text-fg-muted'}>
        {hourOnly(hour.at)}
      </span>
      {/* 좋은 시각은 비우고 나머지만 등급을 적는다 — 막대 색을 못 봐도 갈린다. 자리는 늘 잡는다 */}
      <span aria-hidden className={cn('h-4.5 whitespace-nowrap', METRIC_WORD_TONE[tone])}>
        {tone === 'high' ? '' : hour.walkSafetyLevel.name}
      </span>
      <span className="sr-only">
        {messages.home.temperatureLabel} {temperature === null ? '—' : `${temperature}℃`}{' '}
        {messages.home.pavementLabel} {pavement === null ? '—' : `${pavement}℃`}{' '}
        {hour.walkSafetyLevel.name}
      </span>
    </li>
  )
}

/** `2026-08-29T18:00:00` → `18시` */
function hourOnly(at: string): string {
  return `${at.slice(11, 13)}시`
}
