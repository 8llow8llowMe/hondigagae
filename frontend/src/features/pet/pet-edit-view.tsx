'use client'

import { useRouter } from 'next/navigation'

import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { Surface } from '@/components/surface'
import { FormColumn, MyAreaHead } from '@/features/member/my-area-head'
import { PetDeleteSection } from '@/features/pet/pet-delete-section'
import { PetForm } from '@/features/pet/pet-form'
import { PetPhotoSection } from '@/features/pet/pet-photo-section'
import { PET_INVALIDATE_KEY } from '@/features/pet/queries'
import { usePetDetail } from '@/features/pet/use-pet-detail'
import { invalidateAllPlanBriefings } from '@/features/plan/plan-briefing-invalidation'
import { planKeys } from '@/features/plan/queries'
import { classify, toErrorStatus } from '@/lib/api/error'
import { updatePet } from '@/lib/api/pet'
import { messages } from '@/lib/messages'
import { toPetFormValues } from '@/lib/pet/form'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/**
 * 반려견 정보 수정 — `사진과 대표` 와 폼, 두 구획이다 (#464).
 *
 * **구획 경계가 "바로 반영" 과 "저장해야 반영" 을 가른다.** 사진 · 대표는 전용 엔드포인트라 저장
 * 버튼과 생명주기가 다르다. 삭제는 입력이 끝난 자리, 저장 버튼 앞에 선다.
 */
export function PetEditView({ petId }: { petId: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const query = usePetDetail(petId)

  /*
    로딩·오류도 **카드 안**이다 — 카드가 생겼다 사라지지 않아야 화면이 뒤집히지 않는다
    (긴급 브리핑 #461 과 같은 처리).
  */
  if (query.isPending) {
    return (
      <EditColumn title={messages.pet.editTitle}>
        <PhotoCard busy>
          {/* `PetPhotoSection` 과 같은 칸 — 사진 84 + [버튼 · 안내], 대표 줄 · 안내 */}
          <div aria-hidden className={cn('flex flex-col gap-4 pt-2', INSET_CLASS.card)}>
            <div className="flex items-center gap-4">
              <Skeleton className="size-21 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-11 w-32 rounded-md" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-full" />
          </div>
        </PhotoCard>

        <FormCard busy>
          <div aria-hidden className={cn('flex flex-col gap-5', INSET_CLASS.card)}>
            <Skeleton variant="text" className="h-7 w-24" />
            <Skeleton variant="text" className="h-13 w-full" />
            <Skeleton variant="text" className="h-13 w-full" />
            <Skeleton variant="text" className="h-13 w-full" />
          </div>
        </FormCard>
      </EditColumn>
    )
  }

  // 진입 시점의 조회 실패. 404 는 서버 컴포넌트가 notFound() 로 이미 걸렀으므로
  // 여기 도달하는 것은 대개 일시 장애다 — 재시도를 준다.
  if (query.data === undefined) {
    const status = toErrorStatus(query.error)
    const kind = status === null ? 'temporary' : classify(status)
    return (
      <EditColumn>
        <Surface aria-label={messages.pet.editTitle}>
          <ErrorState
            full
            inset="card"
            title={kind === 'not-found' ? messages.pet.notFoundTitle : messages.pet.loadFailedTitle}
            description={
              kind === 'not-found'
                ? messages.pet.notFoundDescription
                : messages.pet.loadFailedDescription
            }
            onRetry={() => void query.refetch()}
          />
        </Surface>
      </EditColumn>
    )
  }

  const pet = query.data

  return (
    <EditColumn title={fillTemplate(messages.pet.editFormTitle, { name: pet.name })}>
      {/* 사진·대표가 먼저다 — 누구의 화면인지부터 말한다 */}
      <PhotoCard>
        <PetPhotoSection pet={pet} />
      </PhotoCard>

      <FormCard>
        <div className={INSET_CLASS.card}>
          <PetForm
            // 응답의 metadata 객체에서 code 를 꺼낸다. 이 변환을 놓치면 수정 저장이
            // 조용히 깨진다 (공통명세 S3-5)
            initialValues={toPetFormValues(pet)}
            submitLabel={messages.pet.save}
            onSave={(payload) => updatePet(pet.petId, payload)}
            onSaved={() => {
              void queryClient.invalidateQueries({ queryKey: PET_INVALIDATE_KEY })
              // 진행 중인 일정의 브리핑은 이 아이의 특성으로 판정한다 (#1055)
              void invalidateAllPlanBriefings(queryClient)
              /*
                판정 · 산책 위험도도 같은 특성을 읽는다 (#1058, `PlanWeatherProcessor.loadConditions`).
                그 아이와 동행하는 일정을 가려내려면 일정 캐시를 뒤져야 하고 캐시에 없는 일정의
                key 도 남아 있을 수 있어, 브리핑처럼 prefix 로 통째로 버린다. 곧바로 목록으로
                떠나 관찰자가 없으니 낡음 표시뿐이다 — 다시 열 때 받는다.
              */
              void queryClient.invalidateQueries({ queryKey: planKeys.weatherAll() })
              void queryClient.invalidateQueries({ queryKey: planKeys.walkSafetyAll() })
              router.replace('/pets')
            }}
            // 삭제는 입력 끝, 저장 바 앞이다 — 저장 바는 늘 화면 바닥에 있어 손이 엇갈리지 않는다
            beforeSubmit={<PetDeleteSection petId={pet.petId} petName={pet.name} />}
          />
        </div>
      </FormCard>
    </EditColumn>
  )
}

/**
 * 수정 화면의 칸 — 뒤로 가기와 제목 아래로 구획을 쌓는다. 이름은 응답에서 오므로 로딩에는
 * 이름 없는 제목이 서고, 조회 실패에는 제목 없이 뒤로 가기만 남는다(오류 문구가 제목이다).
 */
function EditColumn({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <FormColumn>
      <MyAreaHead
        back={{ href: '/pets', label: messages.pet.backToList }}
        titleId="pet-edit-heading"
        title={title}
      />
      <div className="mt-8 flex flex-col gap-11">{children}</div>
    </FormColumn>
  )
}

/** 사진과 대표 지정 — 저장 버튼과 상관없이 바로 반영되는 구획이라 폼 밖이다 */
function PhotoCard({ busy = false, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <Surface
      titleId="pet-photo-heading"
      title={messages.pet.photoSectionTitle}
      aria-busy={busy || undefined}
    >
      {children}
    </Surface>
  )
}

/** 등록 화면과 같은 폼. 구획 제목은 폼 안 `h3` 가 갖고 이 면의 이름은 화면 제목을 빌린다 */
function FormCard({ busy = false, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <Surface titleId="pet-edit-heading" aria-busy={busy || undefined}>
      {children}
    </Surface>
  )
}
