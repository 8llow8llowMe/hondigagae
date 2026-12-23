import type { ReactNode } from 'react'

import { BackLink } from '@/components/back-link'
import { ButtonLink } from '@/components/button'
import { Dog } from '@/components/dog'
import { Surface, SurfaceList, SurfaceStack } from '@/components/surface'
import {
  EMERGENCY_ROWS_SPECIMEN,
  PLACE_ROWS_SPECIMEN,
  SCALE_SPECIMEN,
  SUITABILITY_SPECIMEN,
  VERDICT_SPECIMEN,
} from '@/features/about/about-specimen-data'
import { DayBars } from '@/features/about/day-bars'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

const copy = messages.about

/** 넓은 화면에서 왼쪽 설명 · 오른쪽 예시로 반반 나뉘는 자리 */
const SPLIT_CLASS = 'grid gap-8 md:grid-cols-2 md:items-center md:gap-x-10 lg:gap-x-16'

/** 화면 제목과 질문 제목이 같은 크기다 — 질문이 이 화면의 뼈대다 */
const DISPLAY_CLASS = 'text-display text-fg font-bold tracking-tight break-keep'

/**
 * 서비스 소개 (`/about`).
 *
 * **보호자의 질문 순서로 내려간다** — 데려가도 돼요? → 지금 나가도 돼요? → 오늘 어디 가요? →
 * 위급하면? → 무엇을 보고 판단하나요. 왼쪽은 답, 오른쪽은 그 답이 화면에서 어떻게 보이는지다.
 *
 * **흰 바탕에 글이 먼저다.** 색은 등급(막대)에만 쓰고 강아지는 마지막 권유에 한 번만 선다.
 * 스크롤 연출 · 탭 · 카운트업은 쓰지 않는다 — 움직임이 없어도 같은 내용이 읽혀야 한다.
 *
 * **정적 화면이다.** 세션도 조회도 없다. 예시 값은 `about-specimen-data.ts`, 문장은
 * `messages.about` 이 갖고 출처 · 한계 안내 · 공모전 표기는 `messages.footer` 를 그대로 읽는다.
 */
export function AboutView() {
  return (
    <SurfaceStack className="content-container">
      <section
        data-page-footer=""
        aria-labelledby="about-hero-heading"
        className={INSET_CLASS.card}
      >
        <div className="flex h-12 items-center">
          <BackLink href="/" label={copy.backToHome} variant="titleRow" />
        </div>

        <div className={SPLIT_CLASS}>
          <div>
            <h1 id="about-hero-heading" className={DISPLAY_CLASS}>
              {copy.hero.heading}
            </h1>
            <p className="text-body-1 text-fg-muted mt-2 break-keep">{copy.hero.lead}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <ButtonLink href="/">{copy.hero.ctaPrimary}</ButtonLink>
              <ButtonLink href="/places" variant="secondary">
                {copy.hero.ctaSecondary}
              </ButtonLink>
            </div>
          </div>

          <div>
            <p className="text-title-2 text-fg font-bold break-keep">{copy.example.verdictTitle}</p>
            <p className="text-body-1 text-fg-muted mt-1 break-keep tabular-nums">
              {fillTemplate(copy.example.verdictDetail, {
                temperature: VERDICT_SPECIMEN.temperature,
                feelsLike: VERDICT_SPECIMEN.feelsLike,
                pavement: VERDICT_SPECIMEN.pavement,
              })}
            </p>
            <DayBars className="mt-4" />
            <p className="text-body-2 text-fg-muted mt-3 break-keep">{copy.example.note}</p>
          </div>
        </div>
      </section>

      <Question id="q1" copy={copy.q1} href="/places">
        <ExampleList
          items={PLACE_ROWS_SPECIMEN.map((place) => ({
            name: place.name,
            detail: [
              'unknown' in place ? copy.example.unknown : place.tags.join(', '),
              place.setting,
            ].join(', '),
          }))}
        />
      </Question>

      <Question id="q2" copy={copy.q2} href="/">
        <DayBars />
      </Question>

      <Question id="q3" copy={copy.q3} href="/ai-plans/new">
        <ExampleList
          items={[
            {
              name: SUITABILITY_SPECIMEN.place,
              detail: fillTemplate(copy.example.suitabilityDetail, {
                feelsLike: SUITABILITY_SPECIMEN.feelsLike,
                rain: SUITABILITY_SPECIMEN.rain,
                congestion: SUITABILITY_SPECIMEN.congestion,
              }),
            },
          ]}
        />
      </Question>

      <Question id="q4" copy={copy.q4} href="/emergency">
        <ExampleList
          items={EMERGENCY_ROWS_SPECIMEN.map((facility) => ({
            name: facility.name,
            detail: `${facility.status}, ${facility.distance}`,
          }))}
        />
      </Question>

      <Surface
        titleId="about-data-heading"
        title={copy.data.heading}
        description={
          <p className="text-body-1 text-fg-muted break-keep tabular-nums">
            {fillTemplate(copy.data.scale, {
              places: SCALE_SPECIMEN.places,
              emergency: SCALE_SPECIMEN.emergency,
              sources: SCALE_SPECIMEN.sources,
            })}
          </p>
        }
      >
        {/* 768 미만에서는 푸터가 접혀 출처를 볼 자리가 여기뿐이다 */}
        <ul
          aria-label={messages.footer.sourcesLabel}
          className={cn('grid md:grid-cols-2 md:gap-x-10', INSET_CLASS.card)}
        >
          {messages.footer.sources.map((source, index) => (
            <li
              key={source}
              className={cn(
                'py-4',
                index > 0 && 'border-border border-t',
                index === 1 && 'md:border-t-0',
              )}
            >
              <p className="text-title-2 text-fg font-semibold">{source}</p>
              <p className="text-body-2 text-fg-muted">{copy.data.sourceUses[index]}</p>
            </li>
          ))}
        </ul>
      </Surface>

      <Surface titleId="about-rules-heading" title={copy.data.rulesTitle}>
        <div className={INSET_CLASS.card}>
          <ol className="text-body-1 text-fg flex list-decimal flex-col gap-1 pl-5 break-keep">
            {copy.data.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
          <p className="bg-band text-body-2 text-fg mt-4 rounded-md p-4 break-keep">
            {messages.footer.disclaimer}
          </p>
        </div>
      </Surface>

      <section
        aria-labelledby="about-cta-heading"
        className={cn('flex items-end justify-between gap-4', INSET_CLASS.card)}
      >
        <div className="min-w-0">
          <h2
            id="about-cta-heading"
            className="text-title-2 md:text-title-1 text-fg font-bold break-keep"
          >
            {copy.cta.heading}
          </h2>
          <p className="text-body-1 text-fg-muted mt-2 break-keep">{copy.cta.sub}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink href="/">{copy.cta.primary}</ButtonLink>
            <ButtonLink href="/pets/new" variant="secondary">
              {copy.cta.secondary}
            </ButtonLink>
          </div>
          <p className="text-body-2 text-fg-muted mt-5">{messages.footer.contest}</p>
        </div>

        <Dog pose="sit" className="hidden h-40 shrink-0 md:block" />
      </section>
    </SurfaceStack>
  )
}

type QuestionCopy = {
  kicker: string
  heading: string
  lead: string
  points: readonly string[]
  link: string
}

/** 질문 하나 — 왼쪽에 답과 바로가기, 오른쪽에 화면 예시 */
function Question({
  id,
  copy: { kicker, heading, lead, points, link },
  href,
  children,
}: {
  id: string
  copy: QuestionCopy
  href: string
  children: ReactNode
}) {
  const headingId = `about-${id}-heading`

  return (
    <section aria-labelledby={headingId} className={cn(SPLIT_CLASS, INSET_CLASS.card)}>
      <div>
        <p className="text-body-2 text-fg-muted font-semibold">{kicker}</p>
        <h2 id={headingId} className={DISPLAY_CLASS}>
          {heading}
        </h2>
        <p className="text-body-1 text-fg-muted mt-2 break-keep">{lead}</p>
        <ul className="text-body-1 text-fg mt-4 flex list-disc flex-col gap-1 pl-5 break-keep">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <ButtonLink href={href} variant="outline" className="mt-4 w-full md:w-auto">
          {link}
        </ButtonLink>
      </div>
      <div>{children}</div>
    </section>
  )
}

/** 예시 목록 — 실제 화면의 행과 같은 문법(이름 + 한 줄)이다. 누를 곳이 아니라 꺾쇠가 없다 */
function ExampleList({ items }: { items: readonly { name: string; detail: string }[] }) {
  return (
    <SurfaceList aria-label={copy.example.listLabel}>
      {items.map((item) => (
        <li key={item.name} className="py-4">
          <p className="text-title-2 text-fg font-semibold">{item.name}</p>
          <p className="text-body-2 text-fg-muted tabular-nums">{item.detail}</p>
        </li>
      ))}
    </SurfaceList>
  )
}
