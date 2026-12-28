import Link from 'next/link'

import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ChevronRightIcon } from '@/components/icons'
import { PlaceCardList } from '@/features/place/place-card'
import { PLACE_PRIORITY_ROW_COUNT } from '@/features/place/place-list-section'
import {
  PlacePageBack,
  PlacePageNote,
  PlacePageSection,
  PlacePageTitle,
} from '@/features/place/place-page-frame'
import { PlaceSummaryCard } from '@/features/place/place-row'
import { messages } from '@/lib/messages'
import type { PlaceSummary } from '@/types/place'

export type LandingLink = { href: string; label: string }

export type LandingViewProps = {
  heading: string
  intro: readonly string[]
  places: readonly PlaceSummary[]
  /** 다음 페이지 주소. 마지막 페이지면 `null` */
  nextHref: string | null
  /** 첫 페이지가 아니면 첫 페이지 주소 — "처음부터 보기" */
  firstHref: string | null
  explorerHref: string
  related: readonly LandingLink[]
}

/**
 * 검색어 랜딩 — `/jeju/[topic]` (#1134). 정본 `docs/features/landing/검색랜딩-세부명세.md`.
 *
 * **props 만 받는 서버 컴포넌트다.** 조회는 라우트가 하고 여기는 그리기만 한다 — 테스트가
 * `renderToStaticMarkup` 으로 이 파일을 통째로 본다 (`testing-guide.md` §1).
 *
 * **칸은 장소 찾기와 같은 `PlaceSummaryCard` 다.** 여기서 본 장소가 목록에서도 같은 모양으로
 * 보인다. 저장 버튼은 두지 않는다 — 검색으로 처음 온 사람이 보는 화면이라 로그인 상태를 묻지
 * 않고 그린다. 앞 몇 칸만 먼저 받는 수(`PLACE_PRIORITY_ROW_COUNT`, #1132)도 목록과 같다.
 *
 * 안내 첫 문단은 제목 아래에, 나머지(예약 전 확인할 것)는 회색 면에 따로 세운다.
 */
export function LandingView({
  heading,
  intro,
  places,
  nextHref,
  firstHref,
  explorerHref,
  related,
}: LandingViewProps) {
  const copy = messages.landing
  const [lead, ...notes] = intro
  const paged = places.length > 0 && (nextHref !== null || firstHref !== null)

  return (
    <>
      <PlacePageBack href="/" label={copy.backToHome} />
      <PlacePageTitle title={heading} {...(lead !== undefined && { lead: <p>{lead}</p> })} />

      <div data-page-footer="" className="flex flex-col items-start gap-4 px-6 pt-4 md:px-0">
        {notes.map((paragraph) => (
          <div key={paragraph} className="w-full">
            <PlacePageNote>{paragraph}</PlacePageNote>
          </div>
        ))}
        <ButtonLink href={explorerHref} variant="outline">
          {copy.explorerLink}
        </ButtonLink>
      </div>

      <PlacePageSection title={copy.listTitle} titleId="landing-list-heading">
        {places.length === 0 ? (
          <EmptyState
            headingLevel={3}
            inset="card"
            title={copy.emptyTitle}
            description={copy.emptyDescription}
            action={
              firstHref === null ? undefined : (
                <ButtonLink href={firstHref} variant="secondary">
                  {copy.firstPage}
                </ButtonLink>
              )
            }
          />
        ) : (
          <div className="md:pt-3">
            <PlaceCardList aria-label={copy.listTitle}>
              {places.map((place, index) => (
                <PlaceSummaryCard
                  key={place.placeId}
                  place={place}
                  priority={index < PLACE_PRIORITY_ROW_COUNT}
                />
              ))}
            </PlaceCardList>
          </div>
        )}
        {paged && (
          <nav aria-label={copy.listTitle} className="flex flex-wrap gap-2 px-6 pt-4 md:px-0">
            {firstHref !== null && (
              <ButtonLink href={firstHref} variant="secondary">
                {copy.firstPage}
              </ButtonLink>
            )}
            {nextHref !== null && (
              <ButtonLink href={nextHref} variant="secondary">
                {copy.nextPage}
              </ButtonLink>
            )}
          </nav>
        )}
        <p className="text-caption text-fg-muted px-6 pt-4 break-keep md:px-0">{copy.listSource}</p>
      </PlacePageSection>

      <PlacePageSection title={copy.faqTitle} titleId="landing-faq-heading">
        <dl className="divide-border divide-y px-6 md:px-0">
          {copy.faq.map((item) => (
            <div key={item.question} className="py-4">
              <dt className="text-title-2 text-fg font-bold break-keep">{item.question}</dt>
              <dd className="text-body-2 text-fg-muted break-keep">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </PlacePageSection>

      <PlacePageSection title={copy.relatedTitle} titleId="landing-related-heading">
        <ul className="grid grid-cols-1 px-6 md:grid-cols-2 md:gap-x-10 md:px-0">
          {related.map((link) => (
            <li
              key={link.href}
              className="border-border border-t first:border-t-0 md:nth-2:border-t-0"
            >
              <Link
                href={link.href}
                className="text-title-2 text-fg focus-visible:ring-brand-500 flex min-h-11 items-center justify-between gap-4 py-4 font-bold break-keep hover:underline focus-visible:ring-2 focus-visible:outline-none"
              >
                {link.label}
                <ChevronRightIcon size={20} className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </PlacePageSection>
    </>
  )
}
