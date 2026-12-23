import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { Canvas, SurfaceStack } from '@/components/surface'
import { PetListView } from '@/features/pet/pet-list-view'
import { petKeys } from '@/features/pet/queries'
import { petListPath } from '@/lib/api/pet'
import { serverFetch } from '@/lib/api/server'
import { readSession } from '@/lib/auth/session'
import { messages } from '@/lib/messages'
import { REGISTERED_PET_PARAM } from '@/lib/pet/next-step'
import { getServerQueryClient } from '@/lib/query/query-client'
import type { PetList } from '@/types/pet'

export const metadata = {
  title: `${messages.pet.listTitle} · 혼디가개`,
  description: messages.pet.listDescription,
}

export default async function PetsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  /*
    방금 등록한 반려견 (#1430) — 등록 화면이 `/pets?registered=<id>` 로 돌려보낸다. 목록에 있는
    id 인지는 섹션이 판정한다(`registeredPet`). 배열 값은 받지 않는다.
  */
  const registeredParam = (await searchParams)[REGISTERED_PET_PARAM]
  const registeredPetId = typeof registeredParam === 'string' ? registeredParam : null

  // 보호 리소스다. proxy.ts 가 세션 쿠키 존재를 이미 확인했지만, 프리페치에는
  // access token 이 필요하다 — 없으면 프리페치를 건너뛰고 클라이언트가 조회한다
  // (BFF 가 401 → 재발급 흐름을 처리한다).
  const session = await readSession()

  const queryClient = getServerQueryClient()

  if (session !== null) {
    // 프리페치 실패를 화면 전체 실패로 만들지 않는다. retry: false 인 이유는
    // architecture-guide.md §9 — 서버 렌더가 재시도 백오프만큼 블로킹된다.
    await queryClient
      .prefetchQuery({
        queryKey: petKeys.list(),
        queryFn: () => serverFetch<PetList>(petListPath(), { accessToken: session.accessToken }),
        retry: false,
      })
      .catch(() => undefined)
  }

  return (
    /*
      두 열까지 서는 목록이라 홈과 같은 폭(`content-container`)을 쓴다 — 한 마리당 세 줄인데
      한 열로 세우면 넓은 화면의 오른쪽이 빈다. 보이는 제목과 등록 버튼은 `PetListSection` 이
      그린다: 버튼이 상한에 따라 갈리고 그 값이 응답에서 온다.
    */
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.pet.listTitle}</h1>

        <HydrationBoundary state={dehydrate(queryClient)}>
          <PetListView registeredPetId={registeredPetId} />
        </HydrationBoundary>
      </SurfaceStack>
    </Canvas>
  )
}
