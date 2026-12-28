'use client'

import { useRouter } from 'next/navigation'

import { useQueryClient } from '@tanstack/react-query'

import { Surface } from '@/components/surface'
import { useToast } from '@/components/toast'
import { FormColumn, MyAreaHead } from '@/features/member/my-area-head'
import { isPetLimitExceeded, PetForm } from '@/features/pet/pet-form'
import { PET_INVALIDATE_KEY } from '@/features/pet/queries'
import { createPet } from '@/lib/api/pet'
import { messages } from '@/lib/messages'
import { EMPTY_PET_FORM_VALUES } from '@/lib/pet/form'
import { registeredPetListHref } from '@/lib/pet/next-step'
import { petCreatedReturnHref } from '@/lib/pet/return-to'
import { withObjectParticle } from '@/lib/text/korean'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'

/**
 * 반려견 등록 — 뒤로 가기와 제목 아래 폼 하나. 폭은 폼 칸(`FormColumn`, 태블릿 480 · 웹 560)이다.
 *
 * 제목을 페이지가 아니라 뷰가 그린다 — 뒤로 가기 · 제목 · 폼이 같은 왼쪽 선에 서야 하고 그 여백
 * (`INSET_CLASS.card`)이 한 파일에 있어야 어긋나지 않는다. 페이지는 `sr-only` `h1` 만 갖는다.
 */
export function PetCreateView({
  returnTo = null,
}: {
  /**
   * 등록을 마치면 돌아갈 곳 (#1153). AI 일정 · 일정 만들기처럼 하던 일 도중에 빠져나온 경우다.
   * `null` 이면 지금처럼 반려견 목록이다. 검증은 페이지가 `petCreateReturnTo` 로 끝냈다.
   */
  returnTo?: string | null
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  // `ToastProvider` 는 `(main)` 레이아웃이고 이 화면도 `/pets/new` 라 그 안이다
  const { showToast } = useToast()

  return (
    <FormColumn>
      <MyAreaHead
        // 하던 일이 있으면 그 화면으로, 없으면 목록으로 (#1153)
        back={{
          href: returnTo ?? '/pets',
          label: returnTo === null ? messages.pet.backToList : messages.pet.backToPrevious,
        }}
        titleId="pet-create-heading"
        title={messages.pet.newTitle}
        description={<p>{messages.pet.newDescription}</p>}
      />

      <Surface titleId="pet-create-heading" className="mt-8">
        <div className={INSET_CLASS.card}>
          <PetForm
            initialValues={EMPTY_PET_FORM_VALUES}
            submitLabel={messages.pet.register}
            onSave={async (payload) => {
              let pet
              try {
                pet = await createPet(payload)
              } catch (error) {
                // PET_002 는 필드 오류가 아니다. 붙일 필드가 없고(상한은 요청 전체의
                // 성질이다), 목록에서 이미 막고 있으므로 여기까지 온 것은 다른 탭에서
                // 동시 등록한 경합이다 — 등록-세부명세 D4.
                if (isPetLimitExceeded(error)) {
                  // 목록 캐시를 무효화해 사용자가 목록으로 돌아가면 실제 건수를 본다
                  void queryClient.invalidateQueries({ queryKey: PET_INVALIDATE_KEY })
                }
                throw error
              }

              /*
                **재조회를 기다린 뒤 떠난다** (#1153). 돌아가는 화면(AI 일정 · 일정 만들기 ·
                장소 · 올레)은 반려견 여부를 프리페치 없이 캐시의 목록으로 판정한다 — 기다리지
                않으면 캐시에 남은 빈 목록으로 "먼저 반려견을 등록해 주세요" 가 잠깐 선다.
                목록 쿼리는 헤더 스위처가 늘 쥐고 있어 활성이다.

                **`onSaved` 가 아니라 여기서 기다린다** — 폼(`useForm`)은 `onSubmit` 만 기다리고
                `onSuccess` 는 기다리지 않는다. 여기서 기다리면 그동안 버튼도 제출 중으로 남는다.
                재조회가 실패해도 `invalidateQueries` 는 던지지 않아 등록 성공이 뒤집히지 않는다.
              */
              await queryClient.invalidateQueries({ queryKey: PET_INVALIDATE_KEY })
              return pet
            }}
            onSaved={(pet) => {
              /*
                **토스트가 맞는 자리다** — `styling-guide.md` §3-2 의 "이미 끝났다". 오류를
                토스트로 말하지 않는 규칙과 부딪히지 않는다: 이것은 성공 알림이다.

                **여기서 띄우고 이동한다.** provider 가 `(main)` 그룹 레이아웃이라 `/pets` 로
                옮겨도 살아 있고, 폼 화면은 곧 사라져 결과를 남길 자리가 없다.

                **`PetForm` 이 아니라 이 뷰가 문구를 갖는다.** 폼은 등록·수정 공용이라
                (공통명세 S2) "등록했어요" 를 그 안에 두면 수정에서도 그 말이 나온다.
              */
              showToast({
                message: fillTemplate(messages.pet.registeredToast, {
                  name: withObjectParticle(pet.name),
                }),
              })
              /*
                push 를 쓰면 뒤로가기로 폼에 돌아와 같은 반려견을 두 번 등록할 수 있다.
                **하던 일이 있으면 그리로 돌아간다** (#1153) — 목록에 멈추면 사용자가 AI 일정
                화면을 스스로 다시 찾아야 했다. 토스트는 `(main)` 레이아웃의 provider 라 돌아간
                화면에서도 보인다.
              */
              /*
                **목록으로 갈 때는 방금 등록한 아이를 주소에 싣는다** (#1430). 목록이 그 아이로
                AI 일정 만들기를 권한다 — 등록하고 나면 다음 할 일이 없던 자리다. `returnTo` 로
                돌아가는 갈래는 이미 하던 일이 있으므로 권하지 않는다.

                **AI 일정 만들기로 돌아가면 방금 등록한 아이를 싣는다** (#1449). 폼이 `?pet=` 으로
                그 아이를 미리 고른다 — 싣지 않으면 헤더 선택 · 대표견이 체크된다.
              */
              router.replace(
                returnTo === null
                  ? registeredPetListHref(pet.petId)
                  : petCreatedReturnHref(returnTo, pet.petId),
              )
            }}
          />
        </div>
      </Surface>
    </FormColumn>
  )
}
