'use client'

import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

import { useQueryClient } from '@tanstack/react-query'

import { ButtonLink } from '@/components/button'
import { ConfirmModal } from '@/components/confirm-modal'
import { EmptyState } from '@/components/empty-state'
import { AiPlanCanceled } from '@/features/ai-plan/ai-plan-canceled'
import { AiPlanCommitBar } from '@/features/ai-plan/ai-plan-commit-bar'
import {
  AI_PLAN_COMMIT_FORM_ID,
  AiPlanCommitPanel,
  AiPlanCommittedPanel,
} from '@/features/ai-plan/ai-plan-commit-panel'
import { AiPlanDraftPreview } from '@/features/ai-plan/ai-plan-draft-preview'
import { AiPlanFailed } from '@/features/ai-plan/ai-plan-failed'
import { AiPlanJobError } from '@/features/ai-plan/ai-plan-job-error'
import { AiPlanProgress } from '@/features/ai-plan/ai-plan-progress'
import { aiPlanKeys } from '@/features/ai-plan/queries'
import { aiPlanCommitSchema } from '@/features/ai-plan/schemas'
import { useAiPlanJob } from '@/features/ai-plan/use-ai-plan-job'
import { useAiPlanResubmit } from '@/features/ai-plan/use-ai-plan-resubmit'
import { useDraftPlaces } from '@/features/ai-plan/use-draft-places'
import { usePetList } from '@/features/pet/use-pet-list'
import { SIGUNGU_LABEL } from '@/features/place/filter-labels'
import { PageBack, PageHead, PageShell } from '@/features/plan/page-shell'
import { planKeys } from '@/features/plan/queries'
import { formatBudget } from '@/lib/ai-plan/budget'
import { toAiPlanCommitErrors } from '@/lib/ai-plan/commit-error'
import { requestNoteOf, snapshotFromConditions } from '@/lib/ai-plan/conditions'
import { draftLead, tripDates } from '@/lib/ai-plan/draft-lead'
import type { DraftPhoto } from '@/lib/ai-plan/draft-thumbnail'
import { defaultPlanTitle } from '@/lib/ai-plan/draft-title'
import { draftToPlanPayload } from '@/lib/ai-plan/draft-to-plan'
import {
  isEmptyPlanFailure,
  isNarrowedRegionFailure,
  isShortenablePeriodTimeout,
} from '@/lib/ai-plan/failure-hint'
import { committedPlanIdOf, isJobCanceled, isJobFailed, jobStepProgress } from '@/lib/ai-plan/job'
import { petNamesLabel } from '@/lib/ai-plan/pet-names'
import { clearAiPlanRequest, readAiPlanRequest } from '@/lib/ai-plan/request-store'
import { ApiError } from '@/lib/api/error'
import { createPlan } from '@/lib/api/plan'
import { NO_FORM_ERRORS } from '@/lib/form/field-errors'
import { focusSubmitFailure } from '@/lib/form/submit-failure-focus'
import { useForm } from '@/lib/form/use-form'
import type { LatLng } from '@/lib/geo/coord'
import { messages } from '@/lib/messages'
import { totalDaysBetween } from '@/lib/plan/date'
import type { AiPlanDraft, AiPlanRequestSnapshot } from '@/types/ai-plan'
import type { PlanDetail } from '@/types/plan'

/** 담기가 `PLAN_004` 로 막혔는가 — delisting 된 장소가 초안에 있다 */
function isDelistedFailure(error: unknown): boolean {
  return error instanceof ApiError && error.resultCode === 'PLAN_004'
}

/**
 * 생성 대기 · 결과 — 명세 S0 · S4 · S6 · S7.
 *
 * 상태 여섯을 여기서 가른다:
 *  1. 조회 실패 404(`AIPLAN_002`) → `not-found` 성격, **재시도를 주지 않는다**
 *  2. 조회 실패 그 외 → `ErrorState` + 재시도
 *  3. `PENDING`/`RUNNING`(+ 상한) → 진행 표시 + 그만두기
 *  4. `FAILED` (**HTTP 200**) → `AiPlanFailed`
 *  5. `CANCELED` (#250) → `AiPlanCanceled` — **실패와 갈라 놓는다**
 *  6. `COMPLETED` → 미리보기 + 담기. **이미 담은 작업(`committedPlanId`)이면 담기 대신
 *     그 일정으로 보낸다** (#1041)
 *
 * **여섯 갈래가 전부 `AiPlanJobShell` 을 거친다** (`DESIGN.md §0`, #473) — 머리(`h1`)와
 * 카드 하나. 완료만 `bare` 로 빠져 자기 카드들을 그린다. 껍데기를 씌우는 자리가 여기인
 * 이유는 **어느 갈래가 카드를 스스로 그리는지 상태를 아는 쪽만 알기 때문**이다 (#451).
 */
export function AiPlanJobView({ jobId, authed }: { jobId: string; authed: boolean }) {
  const {
    query,
    phase,
    polling,
    recheck,
    cancel,
    canceling,
    cancelFailed,
    elapsedMs,
    stepElapsedMs,
  } = useAiPlanJob(jobId)

  /*
    **조건은 `sessionStorage` 에서 읽는다** (명세 S5 함정 1). 지연 초기화로 한 번만 읽어
    폴링 리렌더마다 파싱하지 않는다.

    **지연 초기화가 하이드레이션을 보장하지는 않는다** — client component 도 서버에서
    렌더되고 그때는 `sessionStorage` 가 없어 항상 `null` 이다. 지금 안전한 실제 이유는
    **첫 렌더 결과가 `snapshot` 에 의존하지 않는다**는 것이다: job 프리페치가 없어
    `query.data === undefined` 이고 반드시 진행 분기로 간다.

    **프리페치나 `HydrationBoundary` 를 붙이거나 진행 분기에서 조건을 그리기 시작하면
    그 순간 mismatch 가 된다.** 그때는 읽기를 effect 로 옮긴다.
  */
  const [stored] = useState<AiPlanRequestSnapshot | null>(() => readAiPlanRequest(jobId))

  const job = query.data ?? null
  const draft = job?.planDraft ?? null

  /*
    **이름은 회원의 반려견 목록에서 맞춘다** (#498). 서버 조건은 `petIds` 만 주는데, 이름이
    비면 일정 제목 기본값이 `제주 3일 여행` 으로 떨어져 **같은 초안을 어느 브라우저에서
    담느냐에 따라 제목이 갈린다.** 이 목록은 헤더 스위처가 쓰는 것과 **같은 key** 라
    `(main)` 레이아웃의 프리페치에 얹히고 새 요청이 나가지 않는다.
  */
  const petList = usePetList(authed)
  const petNameOf = useCallback(
    (petId: string) => petList.data?.pets.find((pet) => pet.petId === petId)?.name ?? '',
    [petList.data],
  )

  /*
    **조건은 두 곳에서 온다** (#498).

    `stored` 는 제출한 그 탭의 `sessionStorage` 보관본이라 `pinnedPlaces`·`preferFavorites`
    까지 안다. `restored` 는 서버가 함께 내린 생성 조건(#488)이라 **담는 데 필요한 것만**
    안다 — 대신 **다른 브라우저·기기에서도 있다.**

    담기는 둘 중 있는 쪽으로 하고(보관본 우선), 재제출은 보관본으로만 한다 — 아래
    `AiPlanFailedContainer` 주석 참고.
  */
  const restored = useMemo(
    () => snapshotFromConditions(job?.conditions ?? null, petNameOf),
    [job?.conditions, petNameOf],
  )
  const snapshot = stored ?? restored

  const { metaLines, coords, thumbnails, delistedPlaceIds } = useDraftPlaces(draft)

  const conditionSummary = useMemo(() => summarize(snapshot), [snapshot])
  /*
    **요청 문구는 작업 조회 응답에서만 읽는다** (#1431). 이 탭의 보관본(`stored`)에도 문구가 있지만
    대기 화면이 말하는 것은 "서버가 지금 이 조건으로 만들고 있다" 다 — 응답에 없으면 줄째 없다.
  */
  const requestNote = requestNoteOf(job?.conditions ?? null)

  // ── 1·2. 조회 실패 ─────────────────────────────────────────────────────

  /*
    **폴링 중 일시 실패로 진행 화면을 지우지 않는다.** `retry: false` 라 주기 하나가
    5xx·무응답이면 즉시 `query.error` 가 채워지는데, 다음 주기(2초)가 성공하면 되돌아온다
    — 전체를 `ErrorState` 로 바꾸면 그 사이 에러 화면이 깜빡인다. **한 번도 못 받았을
    때만** 전체 오류로 간다 (명세 S4 "폴링 요청 자체가 5xx 면 다음 주기에 자연히 다시
    시도한다").
  */
  if (query.error !== null && job === null) {
    const status = query.error instanceof ApiError ? query.error.status : null

    /*
      **404 에 재시도 버튼을 주지 않는다.** 타인·없는 `jobId` 는 다시 불러도 없다
      (`AIPLAN_002`). 새로 만들기로 보낸다.
    */
    if (status === 404) {
      return (
        <AiPlanJobShell>
          <EmptyState
            inset="main"
            headingLevel={1}
            character="sitLookup"
            title={messages.aiPlan.jobNotFoundTitle}
            description={messages.aiPlan.jobNotFoundDescription}
            action={
              <ButtonLink href="/ai-plans/new">{messages.aiPlan.jobNotFoundAction}</ButtonLink>
            }
          />
        </AiPlanJobShell>
      )
    }

    return (
      <AiPlanJobShell>
        <AiPlanJobError onRetry={() => void query.refetch()} />
      </AiPlanJobShell>
    )
  }

  // ── 4. 작업 실패 — HTTP 200 이다 ───────────────────────────────────────

  if (isJobFailed(job)) {
    return (
      <AiPlanJobShell>
        <AiPlanFailedContainer
          jobId={jobId}
          /*
            **재제출에는 보관본만 넘긴다** (#498). 서버 복원본에는 `pinnedPlaceIds`·
            `preferFavorites` 가 없어(계약에 아예 없다) 그대로 다시 내면 **꼭 넣으라고 고른
            장소가 조용히 빠진 초안**이 나온다 — 버튼이 말하는 "같은 조건" 이 거짓이 된다.
            `null` 이면 호출부가 버튼을 감추고 `조건 바꾸기` 로 폼에서 확인하게 한다.
          */
          snapshot={stored}
          conditionSummary={conditionSummary}
          errorMessage={job?.errorMessage ?? null}
          errorCode={job?.errorCode ?? null}
          /*
            **기간은 `snapshot` 에서 온다** (#710). 서버 복원본(#488)에도 날짜가 있으므로
            다른 기기에서 열어도 단서가 붙는다 — `stored` 만 아는 `pinnedPlaceIds` 와 달리
            기간은 재제출이 아니라 **읽기**에만 쓰여서 복원본으로 충분하다.
          */
          totalDays={
            snapshot === null ? null : totalDaysBetween(snapshot.startDate, snapshot.endDate)
          }
        />
      </AiPlanJobShell>
    )
  }

  // ── 5. 취소 — 실패가 아니다 (#250) ─────────────────────────────────────

  /*
    **`FAILED` 판정 뒤, 진행 판정 앞이다.** `CANCELED` 는 종결이라 `polling` 이 false 이고,
    이 분기가 없으면 완료 분기로 흘러 초안 없음(`emptyDraft`) 화면이 뜬다 — 사용자가
    그만둔 것을 "만들어진 일정이 없어요" 라고 말하게 된다.
  */
  if (isJobCanceled(job)) {
    return (
      <AiPlanJobShell>
        <AiPlanCanceledContainer
          jobId={jobId}
          // 실패 화면과 같은 이유로 보관본만이다 (#498)
          snapshot={stored}
          conditionSummary={conditionSummary}
        />
      </AiPlanJobShell>
    )
  }

  // ── 3. 진행 중 ─────────────────────────────────────────────────────────

  if (job === null || polling) {
    return (
      /* 진행 표시만 둔다 (#1401 · DESIGN.md §0) */
      <AiPlanJobShell>
        <AiPlanProgress
          status={job?.status ?? null}
          step={job?.step ?? null}
          stepProgress={jobStepProgress(job)}
          phase={phase}
          /*
            **기다리는 동안에도 조건을 보여 준다** (#710). 값은 이미 여기 있었고 실패·취소에만
            넘기고 있었다 — 정작 "지금 뭘 만들고 있나" 가 가장 궁금한 것은 이 화면이다.
          */
          conditionSummary={conditionSummary}
          requestNote={requestNote}
          elapsedMs={elapsedMs}
          stepElapsedMs={stepElapsedMs}
          onRecheck={recheck}
          rechecking={query.isFetching}
          /*
            **첫 응답 전에는 그만둘 수 없다.** 아직 서버가 이 `jobId` 를 아는지조차 확인되지
            않았고, 취소는 404 로 떨어질 뿐이다 — 누를 수 없는 버튼을 그리는 대신 뺀다.
          */
          onCancel={job === null ? null : cancel}
          canceling={canceling}
          cancelFailed={cancelFailed}
        />
      </AiPlanJobShell>
    )
  }

  // ── 6. 완료 ────────────────────────────────────────────────────────────

  if (draft === null) {
    // `COMPLETED` 인데 초안이 없다 — 계약상 오지 않아야 하지만 화면이 비어 죽지 않게 한다
    return (
      <AiPlanJobShell>
        <EmptyState
          headingLevel={1}
          character="sitLookup"
          title={messages.aiPlan.emptyDraftTitle}
          description={messages.aiPlan.emptyDraftDescription}
          action={<ButtonLink href="/ai-plans/new">{messages.aiPlan.jobNotFoundAction}</ButtonLink>}
        />
      </AiPlanJobShell>
    )
  }

  /*
    **이미 담은 작업이면 담기 대신 그 일정으로 보낸다** (#1041 · 백엔드 #970). 담은 뒤
    뒤로 가기 · 새로고침 · 알림 링크로 돌아오면 여기로 온다.

    **조건 판정보다 앞이다.** 담을 때 조건 보관본을 지우므로(`clearAiPlanRequest`) 서버
    복원본까지 비면 조건 분기가 "조건을 다시 알려 주세요" 를 띄우는데, 이미 담은 초안에는
    조건이 필요 없다 — 갈 곳은 담은 일정 하나다.

    **담은 일정을 지우면 서버가 null 로 되돌린다** — 그때는 아래 담기 화면으로 떨어지고,
    다시 담으면 새 일정이 생긴다.
  */
  const committedPlanId = committedPlanIdOf(job)
  if (committedPlanId !== null) {
    return (
      <DraftLayout
        title={messages.aiPlan.previewCommitted}
        lead={draftLead(snapshot, { committed: true })}
        preview={
          <AiPlanDraftPreview
            draft={draft}
            totalDays={
              snapshot === null ? null : totalDaysBetween(snapshot.startDate, snapshot.endDate)
            }
            metaLines={metaLines}
            coords={coords}
            thumbnails={thumbnails}
            delistedPlaceIds={delistedPlaceIds}
            excludedPlaceIds={EMPTY_SET}
            committed
          />
        }
        side={
          <AiPlanCommittedPanel
            planId={committedPlanId}
            againHref={`/ai-plans/new?from=${encodeURIComponent(jobId)}`}
          />
        }
      />
    )
  }

  if (snapshot === null) {
    /*
      **조건을 잃으면 담기를 막는다** (명세 S5 함정 1). 초안을 보여 주되 담을 수 없다고
      말한다 — 다른 기기에서 같은 URL 을 열면 실제로 이 상태가 된다.
    */
    return (
      <DraftLayout
        title={messages.aiPlan.reasonsTitle}
        lead={draftLead(null, { committed: false })}
        preview={
          <AiPlanDraftPreview
            draft={draft}
            totalDays={null}
            metaLines={metaLines}
            coords={coords}
            thumbnails={thumbnails}
            delistedPlaceIds={delistedPlaceIds}
            excludedPlaceIds={EMPTY_SET}
            committed={false}
          />
        }
        side={
          <div className="flex flex-col gap-4">
            <EmptyState
              flush
              title={messages.aiPlan.conditionLostTitle}
              description={messages.aiPlan.conditionLostDescription}
              action={
                <ButtonLink href="/ai-plans/new">{messages.aiPlan.conditionLostAction}</ButtonLink>
              }
            />
            <p className="bg-band text-body-2 text-fg rounded-md px-4 py-4 break-keep">
              {messages.aiPlan.previewVerifyNotice}
            </p>
          </div>
        }
      />
    )
  }

  return (
    <AiPlanCommitContainer
      jobId={jobId}
      draft={draft}
      snapshot={snapshot}
      stored={stored}
      metaLines={metaLines}
      coords={coords}
      thumbnails={thumbnails}
      delistedPlaceIds={delistedPlaceIds}
    />
  )
}

const EMPTY_SET: ReadonlySet<string> = new Set()

/** 뒤로 가기는 모든 상태에 있다. 제목은 상태마다 달라 자식이 그린다 */
function AiPlanJobShell({ children }: { children: ReactNode }) {
  return (
    <PageShell>
      <PageBack back={{ label: messages.plan.backToList, href: '/plans' }} />
      {children}
    </PageShell>
  )
}

/** 초안이 있는 화면. 왼쪽이 일자, 오른쪽이 담기다. 1024 미만에서는 담기가 일자 아래로 내려간다 */
function DraftLayout({
  title,
  lead,
  preview,
  side,
  bar,
}: {
  title: string
  lead: string | null
  preview: ReactNode
  side: ReactNode
  /** 화면 아래 행동 줄 (모바일) */
  bar?: ReactNode
}) {
  return (
    <PageShell>
      <PageHead
        back={{ label: messages.plan.backToList, href: '/plans' }}
        title={title}
        lead={lead}
      />
      <div className="mt-6 grid grid-cols-1 gap-11 md:gap-14 lg:mt-8 lg:grid-cols-[1fr_340px] lg:items-start lg:gap-16">
        <div className="min-w-0">{preview}</div>
        <div className="min-w-0 px-6 md:px-0">{side}</div>
      </div>
      {bar}
    </PageShell>
  )
}

/**
 * 좁힌 지역이 원인일 수 있다는 단서 (#251). 붙일 이유가 없으면 null 이다.
 *
 * **라벨은 장소 찾기와 같은 표에서 가져온다** — 같은 코드에 두 이름이 생기면 조건 입력에서
 * 고른 이름과 실패 화면이 말하는 이름이 달라진다. 표에 없는 코드(원천에 남은 폐지 시군구)면
 * 이름을 지어내지 않고 단서를 생략한다.
 */
function narrowedRegionHint(
  errorCode: string | null,
  snapshot: AiPlanRequestSnapshot | null,
): string | null {
  const sigunguCode = snapshot?.sigunguCode ?? null
  if (!isNarrowedRegionFailure(errorCode, sigunguCode)) return null

  const region = SIGUNGU_LABEL[sigunguCode ?? '']
  if (region === undefined) return null

  return messages.aiPlan.failedNarrowedRegion.replace('{region}', region)
}

/**
 * 실패 화면에 덧붙일 단서 하나 (#710).
 *
 * **둘을 함께 붙이지 않는다.** 실패 코드가 하나이므로 단서도 하나다 — `AIPLAN_012` 는
 * 지역을, `AIPLAN_006` 은 기간을, `AIPLAN_022` 는 같은 조건의 재시도를 가리키고 겹치지 않는다. 그래도 한 줄로 합쳐 두는 이유는
 * **코드가 늘 때 두 줄이 나란히 서는 것을 여기서 막기 위해서**다: 단서가 둘이면 어느 쪽을
 * 먼저 해야 하는지가 화면에 없고, 그때는 코드가 아니라 **우선순위**를 정해야 한다.
 */
function failureHint(
  errorCode: string | null,
  snapshot: AiPlanRequestSnapshot | null,
  totalDays: number | null,
): string | null {
  const region = narrowedRegionHint(errorCode, snapshot)
  if (region !== null) return region

  // 빈 초안(`AIPLAN_022`)은 조건 탓이 아니다 — 같은 조건으로 다시 누르면 된다 (#1270)
  if (isEmptyPlanFailure(errorCode)) return messages.aiPlan.failedEmptyPlanHint

  return isShortenablePeriodTimeout(errorCode, totalDays) ? messages.aiPlan.failedTimeoutHint : null
}

/** 실패 화면 — 같은 조건으로 재제출을 담당한다 */
function AiPlanFailedContainer({
  jobId,
  snapshot,
  conditionSummary,
  errorMessage,
  errorCode,
  totalDays,
}: {
  jobId: string
  snapshot: AiPlanRequestSnapshot | null
  conditionSummary: string | null
  errorMessage: string | null
  errorCode: string | null
  totalDays: number | null
}) {
  const { resubmit, retrying } = useAiPlanResubmit(snapshot)

  return (
    <AiPlanFailed
      errorMessage={errorMessage}
      hint={failureHint(errorCode, snapshot, totalDays)}
      conditionSummary={conditionSummary}
      onRetry={resubmit}
      retrying={retrying}
      changeHref={`/ai-plans/new?from=${encodeURIComponent(jobId)}`}
    />
  )
}

/**
 * 취소 화면 (#250) — 실패와 **같은 재제출**을 쓴다.
 *
 * 두 화면이 하는 일이 같기 때문이다: 보관한 조건으로 새 작업을 낸다. 다른 것은 **무엇을
 * 말하는가**뿐이라 문구와 갈래만 갈라 놓는다.
 */
function AiPlanCanceledContainer({
  jobId,
  snapshot,
  conditionSummary,
}: {
  jobId: string
  snapshot: AiPlanRequestSnapshot | null
  conditionSummary: string | null
}) {
  const { resubmit, retrying } = useAiPlanResubmit(snapshot)

  return (
    <AiPlanCanceled
      conditionSummary={conditionSummary}
      onRetry={resubmit}
      retrying={retrying}
      changeHref={`/ai-plans/new?from=${encodeURIComponent(jobId)}`}
    />
  )
}

/** 완료 — 미리보기 + 담기 */
function AiPlanCommitContainer({
  jobId,
  draft,
  snapshot,
  stored,
  metaLines,
  coords,
  thumbnails,
  delistedPlaceIds,
}: {
  jobId: string
  draft: AiPlanDraft
  snapshot: AiPlanRequestSnapshot
  /** 이 기기에 남은 요청 원본. 서버 조건에는 꼭 넣을 장소가 없어 다시 만들기는 이것으로만 한다 */
  stored: AiPlanRequestSnapshot | null
  metaLines: ReadonlyMap<string, string>
  coords: ReadonlyMap<string, LatLng>
  thumbnails: ReadonlyMap<string, DraftPhoto | null>
  delistedPlaceIds: ReadonlySet<string>
}) {
  const router = useRouter()
  const queryClient = useQueryClient()

  const totalDays = totalDaysBetween(snapshot.startDate, snapshot.endDate)

  /*
    **판정 기준 반려견 선택이 여기 있었다** (#128 · 다견선택-세부명세 D4). `PlanCreateRequest.petId`
    가 단일이라 여러 마리로 만든 초안이 저장되는 순간 한 마리가 되던 것을 숨기지 않으려는
    장치였는데, #152 가 `petIds` 를 받으면서 그 제약이 사라져 걷었다 (#174).

    이제 `draftToPlanPayload` 가 `snapshot.pets` 를 그대로 싣고 **첫 번째가 대표**가 된다 —
    조건 입력에서 체크한 순서가 저장까지 그대로 간다.
  */
  const [excludedPlaceIds, setExcludedPlaceIds] = useState<ReadonlySet<string>>(EMPTY_SET)
  const [delistedBlocked, setDelistedBlocked] = useState(false)
  const { resubmit, retrying } = useAiPlanResubmit(stored)
  const [discarding, setDiscarding] = useState(false)

  const form = useForm<{ title: string }, PlanDetail>({
    schema: aiPlanCommitSchema,
    initialValues: {
      // 기본값을 넣어 두고 담기 직전에 고칠 수 있게 한다 (명세 S8 미결 1)
      title: defaultPlanTitle(petNamesLabel(snapshot.pets), totalDays ?? draft.days.length),
    },
    /*
      **`PLAN_004` 를 여기서 잡는다.** `useForm` 은 오류를 `errors` 로만 남기고 원본
      예외를 돌려주지 않아, 호출부가 코드를 볼 수 있는 곳이 `onSubmit` 안뿐이다.
      잡은 뒤 **다시 던진다** — 폼도 실패를 알아야 제출 버튼이 풀린다.
    */
    onSubmit: async (values) => {
      setDelistedBlocked(false)

      try {
        return await createPlan(
          draftToPlanPayload({
            jobId,
            draft,
            snapshot,
            title: values.title.trim(),
            totalDays,
            excludedPlaceIds,
            // 미리보기가 이미 받은 좌표로 이동 시간을 잡는다 (#1424) — 별도 조회가 없다
            coords,
          }),
        )
      } catch (error) {
        if (isDelistedFailure(error)) setDelistedBlocked(true)
        throw error
      }
    },
    /*
      **항목 수 상한(`PLAN_136`)을 폼 전체 오류로 올린다** (#1251). 서버가 `items` 칸 오류로
      보내는데 이 폼에는 그 칸이 없어, 공용 매핑대로면 문구가 아무 데도 안 나온다.
    */
    toErrors: toAiPlanCommitErrors,
    onSuccess: (plan) => {
      /*
        담으면 초안이 되고 **소유권이 plan-service 로 넘어간다.** 조건 보관은 여기서
        끝이라 지운다 — 뒤로가기로 돌아와 같은 초안을 두 번 담는 것도 막는다.
      */
      clearAiPlanRequest(jobId)
      void queryClient.invalidateQueries({ queryKey: planKeys.all })
      /*
        **작업도 무효화한다** (#1041). 담으면 작업의 `committedPlanId` 가 바뀐다 — 예전에는
        "완료된 작업이라 무효화하지 않는다" 였지만 이제 작업 조회가 담은 일정을 싣는다.
        그대로 두면 `gcTime`(1분) 안에 돌아온 화면이 캐시의 null 로 담기 버튼을 먼저 그린다.
        값을 지어 넣지 않고(`setQueryData`) 서버에 다시 묻는다 — 정본은 plan-service 다.

        **이동 전 깜빡임은 감수한다.** 다시 받은 응답이 아래 `router.replace` 보다 먼저 오면
        담기 폼 → 이미 담은 패널 → 일정 상세로 한 번 더 바뀔 수 있다. 내용은 사실이라 해가
        없고, `refetchType: 'none'` 으로 막으면 돌아온 첫 화면이 낡은 값을 그리는 원래 문제로
        돌아간다.
      */
      void queryClient.invalidateQueries({ queryKey: aiPlanKeys.job(jobId) })

      /*
        **방금 담은 일정으로 보낸다.** 목록이 아니다 — 담기의 결과를 바로 확인해야
        일자·항목이 의도대로 들어갔는지 알 수 있고, 초안 상태라 확정·수정도 거기서 한다.
        직접 만들기(`PlanCreateFormContainer`)와 같은 목적지다 (plan 공통명세 S9).

        `#80`(일정 상세)이 머지되기 전에는 이 경로가 404 라 목록으로 보내고 있었다.
      */
      router.replace(`/plans/${plan.planId}`)
    },
  })
  /*
    **담기가 실패하면 포커스를 그 이유로 옮긴다** (#1381). 768 미만에서는 하단 고정 바(`AiPlanCommitBar`)로
    초안 맨 위를 읽다가도 담을 수 있는데, 실패 표시(제목 오류 · `FormAlert` · `PLAN_004` 블록)는 페이지 끝의
    담기 패널 안에 선다 — 옮기지 않으면 스피너만 멈추고 아무 일도 없는 것처럼 보인다. 순서는
    `focusSubmitFailure`(필드 → 알림 → 첫 입력)이고, 포커스가 그 자리로 스크롤도 옮긴다.
    트리거는 `submitCount` 하나다 — `errors` 를 넣으면 입력 중인 칸에서 포커스를 훔친다 (`use-form.ts`).
  */
  useEffect(() => {
    if (form.submitCount === 0) return
    focusSubmitFailure(document.getElementById(AI_PLAN_COMMIT_FORM_ID), form.errors)
  }, [form.submitCount])

  function toggleExcluded(placeId: string): void {
    setExcludedPlaceIds((prev) => {
      const next = new Set(prev)
      if (!next.delete(placeId)) next.add(placeId)
      return next
    })
    setDelistedBlocked(false)
    form.setErrors(NO_FORM_ERRORS)
  }

  return (
    <>
      <DraftLayout
        title={messages.aiPlan.reasonsTitle}
        lead={draftLead(snapshot, { committed: false })}
        preview={
          <AiPlanDraftPreview
            draft={draft}
            totalDays={totalDays}
            metaLines={metaLines}
            coords={coords}
            thumbnails={thumbnails}
            delistedPlaceIds={delistedPlaceIds}
            excludedPlaceIds={excludedPlaceIds}
            committed={false}
            onToggleExcluded={toggleExcluded}
          />
        }
        side={
          <AiPlanCommitPanel
            title={form.values.title}
            errors={form.errors}
            submitting={form.isSubmitting}
            delistedBlocked={delistedBlocked}
            hasDelisted={delistedPlaceIds.size > 0}
            excludedCount={excludedPlaceIds.size}
            onTitleChange={(title) => form.setValue('title', title)}
            onSubmit={() => void form.submit()}
            onExcludeDelisted={() => {
              setExcludedPlaceIds(new Set(delistedPlaceIds))
              setDelistedBlocked(false)
              /*
                **직전 실패의 서버 문구를 함께 지운다.** 안 지우면 사용자가 이미 조치한
                오류("일정에 포함된 장소를 찾을 수 없습니다")가 "N개 항목을 빼고 담아요"
                옆에 남아, 방금 고친 것이 아직 문제인 것처럼 보인다 (실렌더에서 잡았다).
              */
              form.setErrors(NO_FORM_ERRORS)
            }}
            onResetExcluded={() => setExcludedPlaceIds(EMPTY_SET)}
            onDiscard={() => setDiscarding(true)}
            onAgain={resubmit}
            againPending={retrying}
            changeHref={`/ai-plans/new?from=${encodeURIComponent(jobId)}`}
          />
        }
        bar={<AiPlanCommitBar submitting={form.isSubmitting} />}
      />

      <ConfirmModal
        open={discarding}
        onClose={() => setDiscarding(false)}
        onConfirm={() => {
          clearAiPlanRequest(jobId)
          router.replace('/ai-plans/new')
        }}
        title={messages.aiPlan.discardConfirmTitle}
        description={messages.aiPlan.discardConfirmDescription}
        confirmLabel={messages.aiPlan.discardConfirm}
        destructive
      />
    </>
  )
}

/** 실패 화면이 "그대로 남아 있는 조건" 으로 보여 줄 요약. 조건이 없으면 null */
function summarize(snapshot: AiPlanRequestSnapshot | null): string | null {
  if (snapshot === null) return null
  const names = petNamesLabel(snapshot.pets)
  const region =
    snapshot.sigunguCode === null || snapshot.sigunguCode === undefined
      ? messages.aiPlan.fieldRegionAll
      : SIGUNGU_LABEL[snapshot.sigunguCode]
  const budget = formatBudget(snapshot.budget)
  return [
    tripDates(snapshot),
    names,
    region,
    budget === null ? messages.aiPlan.detailsBudgetAny : `${messages.plan.budgetLabel} ${budget}`,
  ]
    .filter((part) => part !== undefined && part !== '')
    .join(', ')
}
