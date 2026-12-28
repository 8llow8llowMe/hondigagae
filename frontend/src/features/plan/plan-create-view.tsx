'use client'

import { useRouter } from 'next/navigation'

import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { currentSelectedPetId } from '@/features/nav/selected-pet-store'
import { usePetList } from '@/features/pet/use-pet-list'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { PlanCreateForm } from '@/features/plan/plan-create-form'
import { planKeys } from '@/features/plan/queries'
import { planFormSchema } from '@/features/plan/schemas'
import { defaultAiPlanPetIds } from '@/lib/ai-plan/default-pets'
import { createPlan } from '@/lib/api/plan'
import { useForm } from '@/lib/form/use-form'
import { messages } from '@/lib/messages'
import { petCreateHref } from '@/lib/pet/return-to'
import { toPlanCreatePayload } from '@/lib/plan/form'
import type { Pet } from '@/types/pet'
import { EMPTY_PLAN_FORM_VALUES, type PlanDetail, type PlanFormValues } from '@/types/plan'

/** 새 일정 만들기. 조회 중, 오류, 반려견 없음, 폼이 같은 머리 아래 선다 */
export function PlanCreateView({
  /** `'YYYY-MM-DD'`. 서버가 만들어 내려보낸 오늘 — 달력의 오늘 표시에 쓴다 */
  today,
}: {
  today: string
}) {
  const petsQuery = usePetList(true)
  // `/plans` 는 proxy.ts `PROTECTED_PATHS` 라 미로그인이 여기 닿지 않는다 (#200)

  if (petsQuery.isPending) {
    return (
      /* `PlanListSkeleton` 은 이미 `SurfaceList` + `INSET_CLASS.card` 다 (#445) */
      <PlanCreateSurface>
        <PlanFormSkeleton />
      </PlanCreateSurface>
    )
  }

  if (petsQuery.error !== null) {
    return (
      <PlanCreateSurface>
        <ErrorState
          full
          flush
          headingLevel={2}
          title={messages.plan.errorTitle}
          description={messages.plan.errorDescription}
          onRetry={() => void petsQuery.refetch()}
        />
      </PlanCreateSurface>
    )
  }

  const pets = petsQuery.data?.pets ?? []

  if (pets.length === 0) {
    return (
      <PlanCreateSurface>
        <EmptyState
          flush
          headingLevel={2}
          title={messages.plan.noPetTitle}
          description={messages.plan.noPetDescription}
          // 등록을 마치면 이 폼으로 돌아온다 (#1153)
          action={
            <ButtonLink href={petCreateHref('/plans/new')}>{messages.plan.noPetAction}</ButtonLink>
          }
        />
      </PlanCreateSurface>
    )
  }

  return (
    <PlanCreateSurface>
      <PlanCreateFormContainer pets={pets} today={today} />
    </PlanCreateSurface>
  )
}

/** 네 상태가 공유하는 머리와 폭 */
function PlanCreateSurface({ children }: { children: ReactNode }) {
  return (
    <PageShell narrow>
      <PageHead
        back={{ label: messages.plan.backToList, href: '/plans' }}
        title={messages.plan.createTitle}
        lead={messages.plan.createDescription}
      />
      <div className="mt-6 px-6 md:px-0">{children}</div>
    </PageShell>
  )
}

/**
 * 폼 상태를 갖는 안쪽. **반려견을 다 받은 뒤에 마운트된다** — `useForm` 은 첫 렌더의
 * `initialValues` 만 취하므로, 조회 중에 만들면 한 마리뿐일 때의 미리 고르기가 영영
 * 반영되지 않는다.
 */
function PlanCreateFormContainer({ pets, today }: { pets: Pet[]; today: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()

  const form = useForm<PlanFormValues, PlanDetail>({
    schema: planFormSchema,
    initialValues: {
      ...EMPTY_PLAN_FORM_VALUES,
      // 헤더에서 고른 아이를 먼저 골라 둔다. AI 만들기와 같은 규칙이다
      petId: defaultAiPlanPetIds(pets, currentSelectedPetId())[0] ?? '',
    },
    onSubmit: (values) => createPlan(toPlanCreatePayload(values)),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: planKeys.all })
      /*
        **만든 일정의 상세로 보낸다** (#80 에서 상세가 생겼다. 공통명세 S9 예고 이행).
        빈 일정을 만든 직후이므로 다음 할 일은 "장소를 담는 것" 이고, 그 자리가 상세다.

        `replace` 를 쓴다. `push` 면 뒤로가기로 폼에 돌아와 같은 일정을 두 번 만들 수 있다
        (`PetCreateView` 와 같은 판단).
      */
      router.replace(`/plans/${created.planId}`)
    },
  })

  return (
    <PlanCreateForm
      values={form.values}
      errors={form.errors}
      pets={pets}
      submitting={form.isSubmitting}
      submitCount={form.submitCount}
      today={today}
      cancelHref="/plans"
      onValueChange={form.setValue}
      onSubmit={() => void form.submit()}
    />
  )
}

/** 양식이 뜰 자리와 같은 높이의 칸 — 날짜 두 칸, 반려견 두 칸, 이름, 예산 */
export function PlanFormSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  )
}
