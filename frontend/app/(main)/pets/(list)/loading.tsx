import { Skeleton } from '@/components/skeleton'
import { Canvas, Surface, SurfaceStack } from '@/components/surface'
import { MyAreaHead } from '@/features/member/my-area-head'
import { PET_LIST_CLASS, PET_SKELETON_COUNT, PetRowSkeleton } from '@/features/pet/pet-row-skeleton'
import { messages } from '@/lib/messages'

/**
 * 최초 진입 로딩. 섹션 내부 재조회 로딩은 `PetListSection` 이 담당한다.
 *
 * **실화면과 같은 자리에 그린다** — 뒤로 가기와 제목은 응답 없이도 아는 값이라 그대로 두고
 * 안내 한 줄과 목록만 골격이다.
 *
 * **`main` 이자 `h1` 이다** — `(main)/layout.tsx` 는 `div#main` 만 주므로 `main`
 * 랜드마크를 내는 것은 페이지뿐이다. 폴백이 떠 있는 동안 랜드마크가 0개가 되면 안 된다.
 */
export default function PetsLoading() {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.pet.listTitle}</h1>

        <Surface aria-label={messages.pet.listTitle}>
          <MyAreaHead
            back={{ href: '/mypage', label: messages.pet.backToMyPage }}
            title={messages.pet.listTitle}
            description={<Skeleton variant="text" className="h-6 w-64" />}
          />

          <ul className={`mt-3 md:mt-5 ${PET_LIST_CLASS}`} aria-busy>
            {Array.from({ length: PET_SKELETON_COUNT }, (_, index) => (
              <PetRowSkeleton key={index} index={index} />
            ))}
          </ul>
        </Surface>
      </SurfaceStack>
    </Canvas>
  )
}
