import type { ReactNode } from 'react'

import { Badge } from '@/components/badge'
import { DayLine } from '@/components/day-line'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { SurfaceStack } from '@/components/surface'
import {
  PlaceCongestionPanel,
  type PlaceCongestionPanelProps,
} from '@/features/place/place-congestion-panel'
import {
  PlaceDetailActionBar,
  type PlaceDetailActions,
} from '@/features/place/place-detail-action-bar'
import { PlaceDetailHead, telHref } from '@/features/place/place-detail-head'
import {
  PlaceHeroPhoto,
  PlacePhotoPair,
  viewablePhotoCount,
} from '@/features/place/place-detail-photos'
import { PlaceDetailSkeleton } from '@/features/place/place-detail-skeleton'
import { placeDayLabel } from '@/features/place/place-detail-summary'
import { PlaceListButton } from '@/features/place/place-list-button'
import { PlaceMiniMap } from '@/features/place/place-mini-map'
import { PlaceOverview } from '@/features/place/place-overview'
import { PlacePageNote, PlacePageSection } from '@/features/place/place-page-frame'
import { PlacePetInfoSection } from '@/features/place/place-pet-info'
import {
  PlaceSuitabilityPanel,
  type PlaceSuitabilityPanelProps,
} from '@/features/place/place-suitability-panel'
import { VERDICT_ANCHOR } from '@/features/place/place-verdict-summary-lines'
import {
  PlaceWalkSafetyPanel,
  type PlaceWalkSafetyPanelProps,
} from '@/features/place/place-walk-safety-panel'
import { classify } from '@/lib/api/error'
import { toMessage } from '@/lib/api/response'
import { toLatLng } from '@/lib/geo/coord'
import { messages } from '@/lib/messages'
import { copyrightLabel } from '@/lib/place/copyright'
import { galleryImages } from '@/lib/place/gallery'
import { parseHomepage } from '@/lib/place/homepage'
import { meaningfulOverview } from '@/lib/place/overview'
import { toPlainText } from '@/lib/place/text'
import { fillTemplate } from '@/lib/text/template'
import type { HourlyWalkSafetyItem } from '@/types/insight'
import type { PlaceDetail } from '@/types/place'

export type PlaceDetailSectionProps = {
  place: PlaceDetail | null
  loading: boolean
  /** 실패한 요청의 HTTP 상태. 성공이면 null */
  errorStatus: number | null
  /** 서버가 준 resultMessage (문자열이 아닐 수 있다) */
  errorMessage?: unknown
  onRetry: () => void
  /** 적합도 패널이 쓰는 것 전부. **장소 조회와 판정 조회는 따로 실패한다** */
  suitability: PlaceSuitabilityPanelProps
  /**
   * 산책 위험도 패널이 쓰는 것 전부 (#197).
   *
   * **적합도와 별개 prop 이다.** 엔드포인트가 다르고 한쪽만 실패할 수 있어, 하나로 묶으면
   * 적합도가 죽을 때 노면 온도까지 함께 사라진다.
   */
  walkSafety: PlaceWalkSafetyPanelProps
  /** 기간 혼잡도 (#430). 판정 둘과 **따로 실패한다** — 엔드포인트가 다르다 */
  congestion: PlaceCongestionPanelProps
  /** 선택된 반려견 — 동반 정보에 대입한다 */
  petName: string | null
  petSizeCode: string | null
  petSizeName: string | null
  /** 하단 바(담기 + 저장)가 쓰는 것 전부 — #118 */
  actions: PlaceDetailActions
  /** 오늘 앞으로의 시간대. 사진 아래 띠와 시간 막대가 쓴다 */
  hourly?: readonly HourlyWalkSafetyItem[]
  hourlyLoading?: boolean
  /** 사진 위 뒤로 · 공유 버튼 */
  photoActions?: ReactNode
}

/**
 * 장소 상세 — 4차 디자인. 사진 → 제목 → 판정 → 혼잡도 → 방문 정보 순서로 쌓는다.
 *
 * **모바일에서 판정이 기본 정보보다 앞이다** (#909). DOM 순서가 모든 폭에서 보이는 순서다.
 *
 * 4개 상태를 **배타적으로** 렌더한다. props 로만 데이터를 받는 presentational 컴포넌트다
 * — node 환경에서 테스트하기 위해서다 (docs/testing-guide.md §1).
 *
 * **404 의 정상 경로는 여기가 아니다.** 서버 컴포넌트가 `notFound()` 로 보낸다.
 * 여기서 404 를 다루는 것은 클라이언트 재조회에서 리소스가 사라진 경우다.
 *
 * "지도 보기"·"길찾기"는 방문 정보의 `PlaceMiniMap` 이 맡는다
 * ([#14](https://github.com/8llow8llowMe/hondigagae/issues/14) 로 미뤄 뒀던 자리다).
 *
 * 아트보드에 있으나 **여전히 구현하지 않은 것**: 메타의 거리(상세는 기준점이 없다) ·
 * 입장료. **없는 값을 지어내지 않는다.**
 *
 * 하단 바(담기 + 저장)는 #118 로 붙었다 — 막고 있던 사유가 둘 다 소멸했다 (일정 화면은
 * #80·#82, 즐겨찾기 API 는 `/api/v1/favorites/places`).
 *
 * **담기 · 저장 줄만 폭마다 두 곳에 그린다** — 모바일은 바닥 고정, 데스크톱은 본문 안이라 위치가 아예 다르다. `hidden`(`display:none`) 으로 갈라 **어느 폭에서든
 * a11y 트리에 하나만 남는다** — 본문 트리를 둘로 나누지 않는 이유(중복 낭독)가 여기에는
 * 걸리지 않는다.
 *
 * `실내` 와 정보 출처명은 #16 으로 상세 응답에 들어와 붙였다 (#112).
 */
export function PlaceDetailSection({
  place,
  loading,
  errorStatus,
  errorMessage,
  onRetry,
  suitability,
  walkSafety,
  congestion,
  petName,
  petSizeCode,
  petSizeName,
  actions,
  hourly = [],
  hourlyLoading = false,
  photoActions,
}: PlaceDetailSectionProps) {
  if (loading) return <PlaceDetailSkeleton />

  if (errorStatus !== null) {
    const kind = classify(errorStatus)

    // 데이터 부재다. 재시도 버튼을 붙이지 않고 서버 문구를 그대로 노출한다
    if (kind === 'not-found') {
      return (
        <DetailStateShell heading={messages.place.detailNotFoundTitle}>
          <EmptyState
            title={toMessage(errorMessage, messages.place.detailNotFoundTitle)}
            description={messages.place.detailNotFoundDescription}
            inset="card"
            character="sitLookup"
            action={<PlaceListButton />}
          />
        </DetailStateShell>
      )
    }

    // 컨트롤러가 @PathVariable long 이라 숫자가 아닌 placeId 는 404 가 아니라 400 이다.
    // 주소 자체가 잘못된 것이므로 재시도해도 같은 400 이다 — 재시도를 주지 않는다
    if (kind === 'validation') return <PlaceDetailInvalidId errorMessage={errorMessage} />

    // 5xx · 무응답 — 재시도를 제공한다
    return (
      <DetailStateShell heading={messages.place.detailErrorTitle}>
        <ErrorState
          full
          title={messages.place.detailErrorTitle}
          description={messages.common.temporaryErrorDescription}
          inset="card"
          onRetry={onRetry}
        />
      </DetailStateShell>
    )
  }

  if (place === null) return <PlaceDetailSkeleton />

  // 분류 낱말뿐인 원천 개요(`관광지` · `박물관`)는 소개가 아니다 — 메타 줄이 이미 말한다 (#1226)
  const overview = meaningfulOverview(place.overview, [
    place.contentType.name,
    place.sourceCategory,
  ])
  const copyright = copyrightLabel(place.cpyrhtDivCd)
  const sourceLine = infoSourceLine(place, copyright)
  const images = galleryImages(place.images, place.firstImage, place.cpyrhtDivCd)
  const photoCount = viewablePhotoCount(images)
  const trip = suitability.trip === true || (walkSafety.tripDate ?? null) !== null
  // 여행일을 보고 있을 때 오늘의 시간대를 섞지 않는다
  const hours = trip ? [] : hourly
  const banded = hours.length > 0 || (hourlyLoading && !trip)

  return (
    <article className="content-container pb-11 md:pb-16 lg:px-10 lg:pt-5">
      <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-16">
        <div className="min-w-0">
          <PlaceHeroPhoto
            images={images}
            title={place.title}
            contentTypeCode={place.contentType.code}
            banded={banded}
          >
            {photoActions}
          </PlaceHeroPhoto>
          {hours.length > 0 ? (
            <DayLine
              hourly={hours}
              label={placeDayLabel({
                addr1: place.addr1,
                walk: walkSafety.data,
                hourly: hours,
                warning: walkSafety.data?.weatherWarning ?? null,
              })}
              className="md:[&>div:last-child]:mx-10 lg:[&>div:last-child]:mx-0"
            />
          ) : (
            banded && <DayLineSkeleton />
          )}
          {/* 두 장부터는 아래 사진 구획이 출처를 적는다 */}
          {photoCount === 1 && (
            <p className="text-body-2 text-fg-muted px-6 pt-2 md:px-10 lg:px-0">
              {messages.place.photoSource}
            </p>
          )}
        </div>

        <div className="min-w-0 pt-6 md:px-10 lg:px-0 lg:pt-0">
          {place.delisted && <DelistedNotice />}
          <PlaceDetailHead
            place={place}
            petName={petName}
            petSizeCode={petSizeCode}
            suitability={suitability.data}
            walk={walkSafety.data}
            hourly={hours}
            congestion={congestion.data}
            leadLoading={suitability.loading || walkSafety.loading}
            trip={trip}
          >
            <PlaceDetailActionBar {...actions} inline className="hidden pt-6 md:block" />
          </PlaceDetailHead>
        </div>

        <div className="min-w-0 md:px-10 lg:px-0">
          {(overview !== null || photoCount > 1) && (
            <PlacePageSection
              title={
                overview === null
                  ? messages.place.detailSectionPhotos
                  : messages.place.detailSectionOverview
              }
              titleId="place-overview-heading"
            >
              {overview !== null && (
                <div className="px-6 pb-2 md:px-0">
                  <PlaceOverview text={overview} />
                </div>
              )}
              <PlacePhotoPair images={images} title={place.title} />
            </PlacePageSection>
          )}

          <PlacePageSection title={messages.place.detailSectionPet} titleId={VERDICT_ANCHOR.pet}>
            <div className="px-6 md:px-0">
              <PlacePetInfoSection
                petInfo={place.petInfo}
                allowance={place.petAllowanceType}
                sourceText={place.intro?.chkPet ?? null}
                restriction={place.petRestriction ?? null}
                petName={petName}
                petSizeCode={petSizeCode}
                petSizeName={petSizeName}
              />
            </div>
          </PlacePageSection>

          <PlaceSuitabilityPanel {...suitability} />
          <VisitSection place={place} />
        </div>

        <div className="min-w-0 md:px-10 lg:px-0">
          <PlaceWalkSafetyPanel {...walkSafety} hourly={hours} />
          <PlaceCongestionPanel {...congestion} />
        </div>
      </div>

      {sourceLine !== null && (
        <p className="text-body-2 text-fg-muted px-6 pt-8 break-keep md:px-10 lg:px-0">
          {sourceLine}
        </p>
      )}

      {/* 좁은 화면에서만 바닥에 붙는다. 태블릿부터는 첫 줄 옆의 버튼이 같은 일을 한다 */}
      <PlaceDetailActionBar
        {...actions}
        className="bg-bg pb-safe sticky bottom-0 z-30 mt-8 md:hidden"
      />
    </article>
  )
}

function DayLineSkeleton() {
  return (
    <div aria-hidden>
      <div className="bg-border h-1.5 md:h-2" />
      <div className="px-6 pt-3 md:px-10 lg:px-0">
        <Skeleton variant="text" className="h-5 w-40" />
      </div>
    </div>
  )
}

/** 시간표 · 주소 · 주차처럼 첫 줄에 다 적지 못한 정보와 작은 지도 */
function VisitSection({ place }: { place: PlaceDetail }) {
  const homepage = parseHomepage(place.homepage)
  const intro = place.intro
  const rows: { label: string; value: string | null; children?: ReactNode }[] = [
    {
      label: messages.place.detailUseTime,
      value: intro?.useTime ?? null,
      children: (
        <PlaceOpenStatus
          open24={intro?.open24 ?? null}
          openNow={intro?.openNow ?? null}
          useTime={intro?.useTime ?? null}
        />
      ),
    },
    { label: messages.place.detailRestDate, value: intro?.restDate ?? null },
    {
      label: messages.place.detailTel,
      value: place.tel,
      children: place.tel === null ? undefined : <TelLink tel={place.tel} />,
    },
    {
      label: messages.place.detailHomepage,
      value: homepage?.label ?? null,
      children:
        homepage === null ? undefined : (
          <HomepageLink href={homepage.href} label={homepage.label} />
        ),
    },
    { label: messages.place.detailAddress, value: fullAddress(place) },
    { label: messages.place.detailSourceCategory, value: place.sourceCategory },
    { label: messages.place.detailParking, value: intro?.parking ?? null },
    { label: messages.place.detailBabyCarriage, value: intro?.chkBabyCarriage ?? null },
    { label: messages.place.detailCreditCard, value: intro?.chkCreditCard ?? null },
    {
      label: messages.place.detailInfoCenter,
      value: distinctInfoCenter(intro?.infoCenter ?? null, place.tel),
    },
  ]
  const hasMap = toLatLng({ lat: place.lat, lng: place.lng }) !== null
  if (!hasMap && rows.every((row) => toPlainText(row.value) === null)) return null

  return (
    <PlacePageSection title={messages.place.detailSectionVisit} titleId="place-visit-heading">
      <div className="px-6 md:px-0">
        <PlaceMiniMap
          placeId={place.placeId}
          title={place.title}
          lat={place.lat}
          lng={place.lng}
          directions={false}
        />
        <dl className="divide-border divide-y">
          {rows.map((row) => (
            <InfoRow key={row.label} label={row.label} value={row.value}>
              {row.children}
            </InfoRow>
          ))}
        </dl>
      </div>
    </PlacePageSection>
  )
}

/**
 * 상태 갈래의 껍데기 — **서버 경계와 같은 축에 세운다** (#480).
 *
 * 같은 404·오류가 "누가 잡았는가" 에 따라 다른 자리에 서 있었다. 서버가 404 를 잡으면
 * `app/(main)/places/[placeId]/not-found.tsx` 가 뜨는데 거기는 `content-container`(1440 캡)
 * 안에서 인셋이 `card` 라 md 이상에서 글줄이 44 다. 화면 안 재조회가 404 를 잡으면 여기가
 * 뜨는데 **캡도 없고 인셋도 기본값 `main`(40)** 이었다 — 1920 에서 글줄이 화면 왼쪽 끝에
 * 붙고, 서버가 잡았을 때와 눈에 띄게 달랐다.
 *
 * `error-state.tsx` 의 `inset` 주석이 막으려던 모양 그대로다 — *"로딩(24) → 오류(40) →
 * 성공(24) 이 서로 다른 인셋을 썼다"*.
 *
 * **경계 쪽으로 맞췄다.** 캡 없는 40 은 넓은 화면에서 글줄이 갈 데까지 가고, #475 가
 * 라우트 상태 파일을 옮길 때 이미 캡 + 44 를 고른 판단이 있다.
 *
 * **`h1` 도 경계와 같은 키를 쓴다.** 이 갈래들은 `<article>` 에 닿기 전에 반환하므로
 * 예전에는 **문서에 `h1` 이 하나도 없었다** — 서버가 잡았을 때는 경계가 `sr-only h1` 을
 * 그렸다. 보이는 제목은 상태 컴포넌트의 제목이 이미 그리므로 여기서도 `sr-only` 다.
 */
/**
 * 주소의 `placeId` 자체가 잘못됐다 — 400(`PLACE_113`).
 *
 * **두 곳이 같은 화면을 그린다** (#496). 서버가 형식을 먼저 보고 요청 없이 여기로 오는
 * 길(`app/(main)/places/[placeId]/page.tsx`)과, 어떤 이유로든 400 을 받아 화면 안에서
 * 잡는 길이다. **한 벌로 두지 않으면 "누가 잡았는가" 에 따라 문구가 갈린다** — #480 이
 * 인셋에서 잡은 것과 같은 축이다.
 *
 * **재시도를 주지 않는다.** 주소가 잘못된 것이라 다시 물어도 같은 400 이다
 * (`api-integration-guide.md` §3 · `EmptyState` 에 `onRetry` 슬롯이 없다).
 *
 * `errorMessage` 는 **서버가 실제로 답했을 때만** 온다. 요청 없이 가른 길에는 없고,
 * 그때는 기본 문구로 떨어진다 — 이슈가 실측한 화면 그대로다.
 */
export function PlaceDetailInvalidId({ errorMessage }: { errorMessage?: unknown }) {
  return (
    <DetailStateShell heading={messages.common.validationErrorTitle}>
      <EmptyState
        title={messages.common.validationErrorTitle}
        description={toMessage(errorMessage, messages.place.detailNotFoundDescription)}
        inset="card"
        character="sitLookup"
        action={<PlaceListButton />}
      />
    </DetailStateShell>
  )
}

function DetailStateShell({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <SurfaceStack className="content-container">
      <h1 className="sr-only">{heading}</h1>
      {children}
    </SurfaceStack>
  )
}

/** 원천에서 내려간 장소. 볼 수는 있지만 새로 담을 수 없다 */
function DelistedNotice() {
  return (
    <div className="px-6 pb-6 md:px-0">
      <PlacePageNote>
        <strong className="block font-semibold">{messages.place.detailDelistedTitle}</strong>
        {messages.place.detailDelistedDescription}
      </PlacePageNote>
    </div>
  )
}

/**
 * 값이 없으면 줄 자체를 렌더하지 않는다.
 * `children` 을 주면 값 대신 그것을 렌더한다 (링크가 필요한 줄).
 */
function InfoRow({
  label,
  value,
  children,
}: {
  label: string
  value: string | null
  children?: ReactNode | undefined
}) {
  const text = toPlainText(value)
  if (text === null) return null

  return (
    <div className="text-body-1 flex items-baseline gap-4 py-3 font-normal">
      <dt className="text-fg-muted w-24 shrink-0">{label}</dt>
      {/* 개행이 있는 원문이 한 줄로 뭉치지 않게 한다 */}
      <dd className="text-fg min-w-0 flex-1 break-keep whitespace-pre-line">{children ?? text}</dd>
    </div>
  )
}

/**
 * 영업 상태 — `운영시간` 원문 위의 판정값 (#294).
 *
 * **등급 색을 쓰지 않는다.** 초록·주황은 산책 위험도 전용이고(DESIGN.md) 영업 여부는
 * 판정 축이 아니다. 긴급 시설 `OpenStatus`(`features/emergency/facility-row.tsx`)와 같은
 * 규칙으로 **색이 아니라 무게로 가른다.**
 *
 * **그 선례와 갈리는 곳이 하나 있다 — `null` 을 드러내지 않는다.** 긴급 시설은 원문조차
 * 없는 곳이 있어 "영업 여부 확인 필요" 가 정보였지만, 여기는 바로 아래 `useTime` 원문이
 * 항상 있어(계약상) 정보가 아니라 노이즈다. dev 실측 2026-09-08 로는 장소 200곳의
 * `openNow` 가 **전부 `null`** 이라, 드러냈다면 131곳 전부가 그 배지 하나만 달고 있었다.
 *
 * 문구가 다르고(`진료중` vs `영업 중`) 이 갈래가 갈리므로 두 컴포넌트를 합치지 않는다 —
 * 프롭으로 분기를 실으면 양쪽 다 읽기 어려워진다.
 */
function PlaceOpenStatus({
  open24,
  openNow,
  useTime,
}: {
  open24: boolean | null
  openNow: boolean | null
  useTime: string | null
}) {
  const text = toPlainText(useTime)

  return (
    <>
      {/*
        **`open24` 면 `openNow` 를 말하지 않는다.** 24시간인 곳에 "지금 영업 중" 은
        동어반복이고 "영업 시간 아님" 은 모순이다 — 그 모순이 실제로 온다 (긴급 시설 dev 응답의
        청사약국이 `10:00~24:00` 인데 `open24: true`/`openNow: false` 다). 모순을 나란히
        두면 사용자가 판단할 수 없고, 원문이 바로 아래 있으니 확인할 수 있다.
      */}
      {open24 === true ? (
        <Badge tone="neutral">{messages.place.detailOpen24}</Badge>
      ) : (
        openNow !== null && (
          // 영업 중은 무게를 주고, 영업 시간 아님은 그대로 둔다
          <Badge tone="neutral" strong={openNow}>
            {openNow ? messages.place.detailOpenNow : messages.place.detailOpenClosed}
          </Badge>
        )
      )}
      {/* 판정값이 있으면 줄을 바꿔 원문을 아래에 둔다 — 위계가 이 순서로 드러난다 */}
      {text !== null && <span className="block">{text}</span>}
    </>
  )
}

function TelLink({ tel }: { tel: string }) {
  return (
    <a
      href={telHref(tel)}
      // 높이 44 — **상세에서 전화가 주요 행동이라** 준다 (§7 하한이 아니다 · #883).
      // 문장 속 인라인 링크가 아니라 독립 타깃으로 다룬다
      className="text-link hover:text-link-hover focus-visible:ring-brand-500 inline-flex min-h-11 items-center rounded-sm font-semibold tabular-nums focus-visible:ring-2 focus-visible:outline-none"
    >
      {tel}
    </a>
  )
}

function HomepageLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      // 원문이 외부 링크다. opener 를 넘기지 않는다
      rel="noopener noreferrer"
      // 전화와 같은 이유로 44px 히트 영역을 준다
      className="text-link hover:text-link-hover focus-visible:ring-brand-500 inline-flex min-h-11 items-center rounded-sm font-semibold break-all focus-visible:ring-2 focus-visible:outline-none"
    >
      {label}
    </a>
  )
}

/**
 * 본문 끝 정보 출처 줄.
 *
 * **두 원천을 겹쳐 쓰지 않는다.** `cpyrhtDivCd` 가 있으면 원천이 TourAPI 라는 뜻이고
 * (배치의 `TourApiPlaceCatalogAdapter` 에서만 채워진다) 그때는 **공공누리 출처 표시 의무**가
 * 있어 기관명 "한국관광공사" 와 유형을 함께 적는다 (세부명세 D5-2). `sourceName` 의
 * "관광정보 API" 로 바꾸면 표기 의무를 만족하지 못한다.
 *
 * 그 값이 없는 원천(문화정보원·식약처)은 지금까지 **출처 줄이 아예 없었다.** #16 으로
 * `sourceName` 이 들어와 그 자리를 채운다 (#112).
 */
function infoSourceLine(place: PlaceDetail, copyright: string | null): string | null {
  if (copyright !== null) {
    return fillTemplate(messages.place.detailCopyrightLine, { copyright })
  }

  const source = place.sourceName?.trim()
  if (source === undefined || source === '') return null

  return fillTemplate(messages.place.detailSourcePrefix, { source })
}

/** `addr2` 는 `addr1` 이 있을 때만 뒤에 붙인다 */
function fullAddress(place: PlaceDetail): string | null {
  if (place.addr1 === null) return null
  return place.addr2 === null ? place.addr1 : `${place.addr1} ${place.addr2}`
}

/**
 * 문의처가 전화와 **같은 번호**면 뺀다 — 같은 번호가 한 카드에 두 번 선다.
 *
 * 숫자만 비교한다 (`064-772-3701` 과 `064)772-3701` 은 같은 번호다). 문의처에 번호 말고도
 * 무언가 적혀 있으면(`관리사무소 064-…`) 숫자열이 같아도 정보가 더 있으니 남긴다.
 */
function distinctInfoCenter(infoCenter: string | null, tel: string | null): string | null {
  const text = toPlainText(infoCenter)
  if (text === null || tel === null) return text

  const digits = (value: string) => value.replace(/\D/g, '')
  const onlyNumber = /^[\d\s()+-]+$/.test(text)
  return onlyNumber && digits(text) === digits(tel) ? null : text
}
