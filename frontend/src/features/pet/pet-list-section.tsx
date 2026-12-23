import { Button, ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { PlusIcon } from '@/components/icons'
import { Surface } from '@/components/surface'
import { MyAreaHead } from '@/features/member/my-area-head'
import { PetRow } from '@/features/pet/pet-row'
import { PET_LIST_CLASS, PET_SKELETON_COUNT, PetRowSkeleton } from '@/features/pet/pet-row-skeleton'
import { MAX_PET_COUNT } from '@/lib/api/pet'
import { messages } from '@/lib/messages'
import { aiPlanForPetHref, petListDescription, registeredPet } from '@/lib/pet/next-step'
import { withCompanionParticle } from '@/lib/text/korean'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import type { Pet } from '@/types/pet'

export type PetListSectionProps = {
  pets: Pet[]
  totalCount: number
  loading: boolean
  errorStatus: number | null
  onRetry: () => void
  /**
   * 방금 등록한 반려견 id — 목록 주소의 `?registered=` (#1430). 목록에 있으면 그 아이로
   * AI 일정 만들기를 권하는 줄이 선다. 없거나 목록에 없으면 아무것도 그리지 않는다.
   */
  registeredPetId?: string | null
}

/**
 * 내 반려견 목록 — 머리(제목 · 몇 마리인지 · 등록 버튼)와 네 상태.
 *
 * **머리를 페이지가 아니라 여기서 그린다.** `등록하기` 가 상한(`totalCount >= 5`)에 따라
 * 눌리고 안 눌리는데 그 값이 응답에서 온다. 페이지는 화면 이름을 `sr-only` `h1` 로 갖는다.
 *
 * **`md` 부터 두 열이다.** 한 마리당 세 줄이라 한 열로 세우면 넓은 화면의 오른쪽이 빈다.
 *
 * 상태 분기는 목록-세부명세 D5 를 따른다 —
 * 빈 목록은 `EmptyState`(재시도 없음), 5xx 는 `ErrorState`(재시도 있음).
 */
export function PetListSection({
  pets,
  totalCount,
  loading,
  errorStatus,
  onRetry,
  registeredPetId = null,
}: PetListSectionProps) {
  const limitReached = totalCount >= MAX_PET_COUNT
  /**
   * **머리의 등록 버튼은 셀 수 있을 때만 낸다.** 로딩 중에는 `totalCount` 가 0 이라
   * 상한에 닿은 사람에게도 눌리는 버튼이 서고, 눌러 들어가면 필드 10개를 채운 뒤
   * `PET_002` 를 받는다 — 이 화면이 막으려던 바로 그 낭비다 (목록-세부명세 D4).
   * 오류에도 셀 수 없고, 0건에는 `EmptyState` 가 자기 등록 버튼을 이미 갖고 있다
   * (둘 다 내면 같은 화면에 등록 버튼이 둘이다).
   */
  const countable = !loading && errorStatus === null && pets.length > 0
  const empty = !loading && errorStatus === null && pets.length === 0

  return (
    <Surface titleId="pet-list-heading">
      <MyAreaHead
        back={{ href: '/mypage', label: messages.pet.backToMyPage }}
        titleId="pet-list-heading"
        title={messages.pet.listTitle}
        // 비어 있으면 `EmptyState` 가 같은 권유를 한다 — 두 번 말하지 않는다
        description={
          empty ? undefined : (
            <p className="tabular-nums">{petListDescription(countable ? totalCount : null)}</p>
          )
        }
        trailing={
          countable ? (
            limitReached ? (
              /*
                **이유를 버튼과 같은 덩어리에 둔다.** `disabled` 는 포커스를 받지 못해
                `aria-describedby` 로는 닿지 않는다 — 글자로 바로 아래에 적는다.
                **상한을 서버 오류로 알게 하지 않는다** (목록-세부명세 D4).
              */
              <div className="flex max-w-40 flex-col items-end gap-1">
                <Button variant="primary" disabled>
                  {messages.pet.register}
                </Button>
                <p className="text-caption text-fg-muted text-end break-keep">
                  {messages.pet.limitReached}
                </p>
              </div>
            ) : (
              /* `<Link>` 안에 `<Button>` 을 넣지 않는다 — 탭 정지가 둘이 되고 Space 가
                 안쪽 버튼을 누른다. 이 자리를 위한 것이 `ButtonLink` 다 (styling-guide §2) */
              <ButtonLink href="/pets/new">
                <PlusIcon size={20} aria-hidden />
                {messages.pet.register}
              </ButtonLink>
            )
          ) : undefined
        }
      />

      <div className="mt-3 md:mt-5">
        <PetListBody
          pets={pets}
          loading={loading}
          errorStatus={errorStatus}
          onRetry={onRetry}
          registeredPetId={registeredPetId}
        />
      </div>
    </Surface>
  )
}

/** 네 상태를 **배타적으로** 렌더한다 (목록-세부명세 D5). 넷이 같은 왼쪽 선에 선다 */
function PetListBody({
  pets,
  loading,
  errorStatus,
  onRetry,
  registeredPetId = null,
}: Omit<PetListSectionProps, 'totalCount'>) {
  if (loading) {
    return (
      <ul className={PET_LIST_CLASS} aria-busy>
        {Array.from({ length: PET_SKELETON_COUNT }, (_, index) => (
          <PetRowSkeleton key={index} index={index} />
        ))}
      </ul>
    )
  }

  // 404 는 목록에 없다 — /pets 는 항상 존재하는 컬렉션이다.
  // 남는 것은 일시 장애뿐이라 재시도를 준다.
  if (errorStatus !== null) {
    return (
      <ErrorState
        full
        inset="card"
        headingLevel={3}
        title={messages.pet.loadFailedTitle}
        description={messages.pet.loadFailedDescription}
        onRetry={onRetry}
      />
    )
  }

  if (pets.length === 0) {
    return (
      <EmptyState
        inset="card"
        headingLevel={3}
        title={messages.pet.emptyTitle}
        character="sitFront"
        description={messages.pet.emptyDescription}
        action={<ButtonLink href="/pets/new">{messages.pet.register}</ButtonLink>}
      />
    )
  }

  const registered = registeredPet(pets, registeredPetId ?? undefined)

  return (
    <>
      {registered !== null && <PetNextStep petId={registered.petId} name={registered.name} />}

      <ul className={PET_LIST_CLASS}>
        {pets.map((pet, index) => (
          <PetRow key={pet.petId} pet={pet} index={index} />
        ))}
      </ul>
    </>
  )
}

/**
 * 등록 직후의 다음 행동 (#1430). 등록하면 목록으로만 돌아가 할 일이 끊겼다.
 *
 * **토스트 액션이 아니라 목록 앞의 안내 면이다.** 토스트는 6초 뒤 사라지고 그 액션은 "결과를
 * 확인하는 링크만" 담는 자리다(`toast.tsx`) — 사라지는 UI 에 두면 읽기 느린 사람은 누를 수
 * 없다. 등록 알림은 토스트가 그대로 맡는다. 방금 한 일에 이어지는 행동이라 목록보다 먼저 선다.
 */
function PetNextStep({ petId, name }: { petId: string; name: string }) {
  return (
    <div className={INSET_CLASS.card}>
      <div className="bg-band mt-2 flex flex-col gap-3 rounded-md p-4 md:flex-row md:items-center md:justify-between">
        <p className="text-body-2 text-fg break-keep">{messages.pet.nextStepDescription}</p>
        {/* 이름은 20자까지라 375 에서 버튼 한 줄을 넘는다. 높이가 고정(44)이라 줄바꿈 대신 줄인다 */}
        <ButtonLink href={aiPlanForPetHref(petId)} className="max-w-full min-w-0">
          <span className="truncate">
            {fillTemplate(messages.pet.nextStepAction, { name: withCompanionParticle(name) })}
          </span>
        </ButtonLink>
      </div>
    </div>
  )
}
