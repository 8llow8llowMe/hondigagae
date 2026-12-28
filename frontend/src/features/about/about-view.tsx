import Image from 'next/image'
import Link from 'next/link'

import type { ReactNode } from 'react'

import { BackLink } from '@/components/back-link'
import { Badge } from '@/components/badge'
import { ButtonLink } from '@/components/button'
import { Dog } from '@/components/dog'
import { ChevronRightIcon } from '@/components/icons'
import { AboutScroll } from '@/features/about/about-scroll'
import {
  type AboutPhoto,
  EMERGENCY_ROWS_SPECIMEN,
  FRAME_PHOTO,
  HERO_PHOTO,
  MORNING_PHOTO,
  PARK_FACTS,
  PARK_PHOTO,
  PAVEMENT_SPECIMEN,
  RAIL_PLACES,
  RAIN_PHOTO,
  RAIN_SWAP,
  SCALE_SPECIMEN,
  SCENE_HOURS,
} from '@/features/about/about-specimen-data'
import { PavementBars } from '@/features/about/pavement-bars'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

const copy = messages.about

const CONTAINER_CLASS = cn('content-container', INSET_CLASS.main)
const HEADING_CLASS = 'about-heading text-fg font-bold tracking-tighter break-keep'
const LEAD_CLASS = 'text-body-1 text-fg-muted mt-1 text-pretty break-keep md:mt-2'

/**
 * 서비스 소개 (`/about`).
 *
 * **스크롤이 곧 제주에서 보내는 하루다.** 큰 시계가 07시에서 23시로 흐르고 강아지가 사진 아래를
 * 걸어 지나가면 그 자리부터 다음 장소로 바뀐다. 장면마다 보호자의 질문 하나에 답한다.
 *
 * **글자는 사진 위에 얹지 않는다.** 사진에는 출처만 적는다. 연출은 `AboutScroll` 이 얹고, 연출이
 * 없는 환경에서는 네 장면이 세로로 늘어서 같은 내용이 읽힌다.
 *
 * **정적 화면이다.** 세션도 조회도 없다. 값은 `about-specimen-data.ts`, 문장은 `messages.about`,
 * 출처 · 한계 안내 · 공모전 표기는 `messages.footer` 를 그대로 읽는다.
 */
export function AboutView() {
  return (
    <AboutScroll>
      <section data-page-footer="" aria-labelledby="about-hero-heading">
        <div className={CONTAINER_CLASS}>
          <div className="flex h-12 items-center">
            <BackLink href="/" label={copy.backToHome} variant="titleRow" />
          </div>
          <div className="flex flex-col gap-6 pb-8 lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:pt-2 lg:pb-11">
            <h1
              id="about-hero-heading"
              className="about-title text-fg font-extrabold tracking-tighter break-keep whitespace-pre-line"
            >
              {copy.hero.heading}
            </h1>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/">{copy.hero.ctaPrimary}</ButtonLink>
              <ButtonLink href="/places" variant="secondary">
                {copy.hero.ctaSecondary}
              </ButtonLink>
            </div>
          </div>
        </div>
        <div data-about="hero" className="about-open bg-band relative">
          <Photo photo={HERO_PHOTO} preload />
          <Credit photo={HERO_PHOTO} />
        </div>
      </section>

      <div data-about="day" role="group" aria-label={copy.day.label} className="about-day">
        <div data-about="stage" className="about-stage">
          <div data-about="night" aria-hidden className="about-night-floor bg-intro-tint" />

          <Scene
            id="morning"
            hour={SCENE_HOURS[0]}
            href="/"
            copy={copy.day.morning}
            media={<SceneMedia photo={MORNING_PHOTO} />}
          >
            <Badge tone="brand" strong>
              {fillTemplate(copy.day.morning.grade, {
                pavement:
                  PAVEMENT_SPECIMEN.values[
                    PAVEMENT_SPECIMEN.currentHour - PAVEMENT_SPECIMEN.startHour
                  ] ?? '',
              })}
            </Badge>
            <p className="text-title-2 text-fg font-semibold">{copy.day.morning.best}</p>
            <PavementBars className="mt-2" />
          </Scene>

          <Scene
            id="park"
            hour={SCENE_HOURS[1]}
            href="/places"
            copy={copy.day.park}
            media={<SceneMedia photo={PARK_PHOTO} />}
          >
            <p className="text-title-2 text-fg font-semibold">{PARK_FACTS.name}</p>
            <ul className="mt-1 flex flex-col gap-1">
              <li>
                <Badge tone="brand" strong>
                  {PARK_FACTS.allowed}
                </Badge>
              </li>
              <li>
                <Badge>{PARK_FACTS.leash}</Badge>
              </li>
              <li>
                <Badge>{PARK_FACTS.bring}</Badge>
              </li>
            </ul>
          </Scene>

          <Scene
            id="rain"
            hour={SCENE_HOURS[2]}
            href="/ai-plans/new"
            copy={copy.day.rain}
            media={<SceneMedia photo={RAIN_PHOTO} />}
          >
            <ol className="divide-border divide-y">
              <li className="flex gap-3 pb-2">
                <span className="text-body-2 text-fg-muted font-semibold tabular-nums">
                  {RAIN_SWAP.time}
                </span>
                <div>
                  <p className="text-body-1 text-fg-muted">
                    <s>{RAIN_SWAP.from}</s>
                  </p>
                  <p className="text-body-2 text-fg-muted">{copy.day.rain.before}</p>
                </div>
              </li>
              <li className="flex gap-3 pt-2">
                <span className="text-body-2 text-fg font-semibold tabular-nums">
                  {RAIN_SWAP.time}
                </span>
                <div>
                  <p className="text-body-1 text-fg font-semibold">{RAIN_SWAP.to}</p>
                  <Badge tone="brand" strong>
                    {copy.day.rain.after}
                  </Badge>
                </div>
              </li>
            </ol>
          </Scene>

          <Scene
            id="night"
            hour={SCENE_HOURS[3]}
            href="/emergency"
            copy={copy.day.night}
            media={<NightMedia />}
            night
          />

          <p aria-hidden className={cn('about-stage-clock', CONTAINER_CLASS)}>
            <span data-about="clock" className="about-clock text-fg">
              {clockText(SCENE_HOURS[0])}
            </span>
          </p>
          <div data-about="walker" data-pose="walk" aria-hidden className="about-walker">
            <Dog pose="walk" className="h-full" />
            <Dog pose="sit" className="h-full" />
          </div>
        </div>
      </div>

      <section aria-labelledby="about-places-heading" className="about-gap overflow-hidden">
        <div
          className={cn(
            'flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-10',
            CONTAINER_CLASS,
          )}
        >
          <p className="about-count text-fg">
            <span className="sr-only">{SCALE_SPECIMEN.places}</span>
            <span aria-hidden data-about="count" data-value={SCALE_SPECIMEN.places}>
              {SCALE_SPECIMEN.places}
            </span>
            <span className="about-count-unit">{copy.places.unit}</span>
          </p>
          <div>
            <h2 id="about-places-heading" className={HEADING_CLASS}>
              {copy.places.heading}
            </h2>
            <p className={LEAD_CLASS}>
              {fillTemplate(copy.places.lead, { emergency: SCALE_SPECIMEN.emergency })}
            </p>
          </div>
        </div>
        <ul data-about="rail" aria-label={copy.places.listLabel} className="about-rail">
          {RAIL_PLACES.map((place) => (
            <li key={place.name}>
              <div className="about-rail-photo bg-band relative overflow-hidden rounded-xl">
                <Photo photo={place.photo} />
              </div>
              <p className="text-title-2 text-fg mt-3 font-semibold">{place.name}</p>
              <p className="text-body-2 text-fg-muted">{place.area}</p>
              <Badge tone="brand">{place.pets}</Badge>
            </li>
          ))}
        </ul>
        <p className={cn('text-caption text-fg-muted mt-6 break-keep', CONTAINER_CLASS)}>
          {copy.places.note}
        </p>
      </section>

      <div className={cn('about-gap grid gap-16 lg:grid-cols-2 lg:gap-16', CONTAINER_CLASS)}>
        <section aria-labelledby="about-data-heading">
          <h2 id="about-data-heading" className={HEADING_CLASS}>
            {copy.data.heading}
          </h2>
          {/* 768 미만에서도 출처를 이 자리에서 읽는다 */}
          <ul aria-label={messages.footer.sourcesLabel} className="divide-border mt-4 divide-y">
            {messages.footer.sources.map((source, index) => (
              <li key={source} className="flex items-baseline justify-between gap-4 py-4">
                <p className="text-body-1 text-fg font-semibold">{source}</p>
                <p className="text-body-2 text-fg-muted text-right">
                  {copy.data.sourceUses[index]}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="about-rules-heading">
          <h2 id="about-rules-heading" className={HEADING_CLASS}>
            {copy.data.rulesTitle}
          </h2>
          <ul className="divide-border mt-4 divide-y">
            {copy.data.rules.map((rule) => (
              <li key={rule} className="text-body-1 text-fg py-4 font-semibold break-keep">
                {rule}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="about-cta-heading" className="about-gap">
        {/* 억새밭 액자 안의 기념사진. 강아지 자리는 사진 좌표에 묶여 있다 */}
        <div data-about="shot" className="about-shot">
          <div className="about-shot-frame">
            <Photo photo={FRAME_PHOTO} />
            <Dog pose="pant" className="about-shot-dog" />
          </div>
          <Credit photo={FRAME_PHOTO} />
          <div data-about="flash" aria-hidden className="about-shot-flash bg-bg" />
        </div>
        <div className={cn('pt-8 pb-16 md:pt-11', CONTAINER_CLASS)}>
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:gap-10">
            <div>
              <h2
                id="about-cta-heading"
                className="about-closing text-fg font-bold tracking-tighter break-keep"
              >
                {copy.cta.heading}
              </h2>
              <p className={LEAD_CLASS}>{copy.cta.sub}</p>
            </div>
            <div className="flex flex-col gap-2 md:flex-row">
              <ButtonLink href="/">{copy.cta.primary}</ButtonLink>
              <ButtonLink href="/pets/new" variant="secondary">
                {copy.cta.secondary}
              </ButtonLink>
            </div>
          </div>
          <p className="text-body-2 text-fg-muted mt-12 break-keep">
            {copy.data.scaleNote}
            {/* 768 이상은 바로 아래 푸터가 같은 두 문장을 적는다 */}
            <span className="md:hidden">
              {' '}
              {messages.footer.disclaimer} {messages.footer.contest}
            </span>
          </p>
        </div>
      </section>
    </AboutScroll>
  )
}

const clockText = (hour: number) => `${String(hour).padStart(2, '0')}:00`

/** 하루의 한 장면 — 위는 사진, 아래는 시각 · 질문 · 예시 세 칸이다 */
function Scene({
  id,
  hour,
  href,
  copy: { heading, lead, link, note },
  night = false,
  media,
  children,
}: {
  id: string
  hour: number
  href: string
  copy: { heading: string; lead: string; link: string; note: string }
  night?: boolean
  /** 위쪽 사진 자리 */
  media: ReactNode
  /** 오른쪽 예시 칸 */
  children?: ReactNode
}) {
  const headingId = `about-${id}-heading`

  return (
    <section
      data-about-scene={id}
      aria-labelledby={headingId}
      className={cn('about-scene', night && 'is-night')}
    >
      {media}
      <div data-about-body="" className={cn('about-scene-body', CONTAINER_CLASS)}>
        <p className="about-scene-time">
          <time dateTime={clockText(hour)} className="about-clock text-fg">
            {clockText(hour)}
          </time>
        </p>
        <div>
          <h2 id={headingId} className={HEADING_CLASS}>
            {heading}
          </h2>
          <p className={LEAD_CLASS}>{lead}</p>
          <Link
            href={href}
            className="text-body-1 text-fg hover:text-link-hover focus-visible:ring-brand-500 inline-flex h-11 items-center gap-1 rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            {link}
            <ChevronRightIcon size={16} aria-hidden />
          </Link>
        </div>
        <div>
          {children}
          <p className="text-caption text-fg-muted mt-2 break-keep">{note}</p>
        </div>
      </div>
    </section>
  )
}

/** 밤 장면은 사진 대신 모래색 바닥에 병원 목록이 선다 */
function NightMedia() {
  return (
    <div data-about-media="" className="about-scene-media bg-intro-tint">
      <div
        data-about="night-card"
        className={cn('flex h-full items-start md:items-center', CONTAINER_CLASS)}
      >
        <ul aria-label={copy.day.night.listLabel} className="about-night-card bg-bg">
          {EMERGENCY_ROWS_SPECIMEN.map((row, index) => (
            <li
              key={row.name}
              className={cn(
                'items-center justify-between gap-4 py-2 md:py-4',
                index > 0 && 'border-border border-t',
                // 좁은 화면은 두 곳까지만 — 강아지가 앉을 자리를 남긴다
                index === 2 ? 'hidden md:flex' : 'flex',
              )}
            >
              <div>
                <p className="text-title-2 text-fg font-semibold">{row.name}</p>
                <p className="flex gap-2">
                  <Badge tone={row.open ? 'status-open' : 'neutral'} strong>
                    {row.status}
                  </Badge>
                  <span className="text-body-2 text-fg-muted tabular-nums">{row.distance}</span>
                </p>
              </div>
              {/* 버튼 그림이다. 누르는 자리는 아래 링크 하나다 */}
              <span
                aria-hidden
                className={cn(
                  'text-body-1 h-11 items-center rounded-md px-4 font-semibold',
                  // 좁은 화면에서는 둘째 줄 버튼 자리에 강아지 귀가 온다
                  index === 0 ? 'bg-fg text-fg-inverse flex' : 'bg-band text-fg hidden md:flex',
                )}
              >
                {copy.day.night.call}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function SceneMedia({ photo }: { photo: AboutPhoto }) {
  return (
    <div data-about-media="" className="about-scene-media bg-band">
      <div data-about-photo="" className="about-scene-photo">
        <Photo photo={photo} />
      </div>
      <Credit photo={photo} />
    </div>
  )
}

function Photo({ photo, preload = false }: { photo: AboutPhoto; preload?: boolean }) {
  return (
    <Image
      src={photo.src}
      alt=""
      fill
      preload={preload}
      sizes="100vw"
      className="object-cover"
      style={{ objectPosition: photo.position }}
    />
  )
}

/** 사진 위에 얹는 유일한 글자 — 공공누리 제1유형의 출처 표시다 */
function Credit({ photo }: { photo: AboutPhoto }) {
  return (
    <span className="about-credit text-caption text-fg-inverse bg-fg/62 rounded-sm px-2 py-1">
      {fillTemplate(copy.photoCredit, { name: photo.credit })}
    </span>
  )
}
