import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { Canvas, Surface, SurfaceStack } from '@/components/surface'
import { messages } from '@/lib/messages'

/**
 * 경로가 가리키는 반려견이 없다. **타인 소유도 같은 404 다** — 백엔드가 존재
 * 자체를 노출하지 않는다 (공통명세 S4).
 *
 * **중립 톤이다.** 데이터 부재에 danger 톤이나 재시도 버튼을 쓰지 않는다 —
 * `EmptyState` 에는 `onRetry` 슬롯 자체가 없다 (`component-guide.md` §10).
 *
 * **화면 전체가 비었으므로 강아지와 문장이 가운데 선다** (`EmptyState` 의 `character`).
 * 이름표(`aria-label`)는 `error.tsx` · `PetEditView` 의 조회 실패와 같다 — `h1` 과 다른 질문에
 * 답하므로 함께 바꾸지 않는다 (#980).
 *
 * **`h1` 이 상태 자체를 말한다 (#980)** — 장소·일정 상세의 `not-found.tsx` 와 같다.
 * 예전에는 화면의 이름(`editTitle`)이었다. #481 의 "경계가 화면 이름을 바꾸면 안 된다" 를
 * 따른 것인데, 그 규칙은 **화면이 살아 있다가 예외로 죽은** `error.tsx` 의 것이다 — 지금
 * 어느 화면에서 실패했는지를 알려야 해서다(`error.tsx` 는 그대로 `editTitle` 이다). 없는
 * 반려견에는 수정할 화면이 없고, 탭은 #676 부터 이미 `notFoundTitle` 을 말한다
 * (`petEditPageTitle`). 스크린리더가 문서 제목과 최상위 제목을 연달아 읽을 때 둘이 다른
 * 화면을 가리키지 않게 한다 — `app/resource-state-title.test.ts` 가 짝을 잠근다.
 * `sr-only` 인 것은 보이는 제목을 `EmptyState` 의 `h2` 가 이미 그리기 때문이다.
 *
 * **`export const metadata` 를 여기 두지 않는다 — 이슈 #676.** `page.tsx` 가 비동기
 * 조회 뒤 조건부로 `notFound()` 를 던지는 세그먼트라, Next 16 은 이 파일의 `metadata` 로
 * 되돌리지 않고 `page.tsx` 가 이미 확정해 둔(정상 화면용) 메타데이터를 그대로 쓴다
 * (실측, `docs/architecture-guide.md` §7) — 예전엔 그래서 탭이 항상 "반려견 정보 수정"
 * 이었다. 탭 제목은 `page.tsx` 의 `generateMetadata` 가
 * `petEditPageTitle`(`src/lib/pet/detail-title.ts`)로 정한다.
 */
export default function PetNotFound() {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="mx-auto w-full max-w-2xl">
        <h1 className="sr-only">{messages.pet.notFoundTitle}</h1>

        <Surface aria-label={messages.pet.editTitle}>
          <EmptyState
            title={messages.pet.notFoundTitle}
            character="sitLookup"
            description={messages.pet.notFoundDescription}
            inset="card"
            /* `<Link>` 안에 `<Button>` 을 넣지 않는다 — 탭 정지가 둘이 되고 Space 가 안쪽
               버튼을 누른다. 버튼 외형의 이동은 `ButtonLink` 다 (styling-guide §2, #464) */
            action={
              <ButtonLink href="/pets" variant="secondary">
                {messages.pet.backToList}
              </ButtonLink>
            }
          />
        </Surface>
      </SurfaceStack>
    </Canvas>
  )
}
