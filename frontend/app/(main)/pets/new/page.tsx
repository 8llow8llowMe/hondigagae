import { Canvas, SurfaceStack } from '@/components/surface'
import { PetCreateView } from '@/features/pet/pet-create-view'
import { messages } from '@/lib/messages'
import { petCreateReturnTo } from '@/lib/pet/return-to'

export const metadata = {
  title: `${messages.pet.newTitle} · 혼디가개`,
}

/**
 * 초기 데이터가 없는 폼이라 서버 프리페치를 하지 않는다.
 * `architecture-guide.md` §9 결정 트리 1번에서 아니오로 빠진다 — 로그인·회원가입과 같다.
 *
 * 뒤로 가기 · 보이는 제목 · 폼은 `PetCreateView` 가 한 칸(`FormColumn`)에 쌓는다. 페이지는
 * 화면 이름을 `sr-only` `h1` 로 갖는다 — 반려견 네 화면이 같은 방식이다.
 */
export default async function PetNewPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>
}) {
  // 하던 일로 돌아갈 곳 (#1153). 못 쓰는 값이면 null — 지금처럼 목록으로 간다
  const returnTo = petCreateReturnTo((await searchParams).returnTo)

  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="mx-auto w-full max-w-2xl">
        <h1 className="sr-only">{messages.pet.newTitle}</h1>

        <PetCreateView returnTo={returnTo} />
      </SurfaceStack>
    </Canvas>
  )
}
