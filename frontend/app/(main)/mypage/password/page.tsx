import { dehydrate, HydrationBoundary } from '@tanstack/react-query'

import { Canvas, SurfaceStack } from '@/components/surface'
import { PasswordView } from '@/features/member/password-view'
import { memberKeys } from '@/features/member/queries'
import { myInfoPath } from '@/lib/api/member'
import { serverFetch } from '@/lib/api/server'
import { readSession } from '@/lib/auth/session'
import { messages } from '@/lib/messages'
import { getServerQueryClient } from '@/lib/query/query-client'
import type { MemberMyInfo } from '@/types/member'

export const metadata = { title: `${messages.member.passwordTitle} · 혼디가개` }

export default async function PasswordPage() {
  /*
    폼 화면이지만 **계정 상태를 알아야 어떤 폼을 그릴지 정해진다** (공통명세 S2).
    그래서 `/members/me` 를 함께 프리페치한다 — 없으면 화면이 스켈레톤부터 시작한다.
    `/mypage` 와 같은 key 를 쓰므로 목록에서 넘어온 경우 캐시가 그대로 재사용된다.
  */
  const session = await readSession()
  const queryClient = getServerQueryClient()

  if (session !== null) {
    const accessToken = session.accessToken
    await queryClient
      .prefetchQuery({
        queryKey: memberKeys.me(),
        queryFn: () => serverFetch<MemberMyInfo>(myInfoPath(), { accessToken }),
        retry: false,
      })
      .catch(() => undefined)
  }

  return (
    /*
      뒤로 가기 · 보이는 제목 · 폼은 `PasswordView` 가 한 칸(`FormColumn`)에 쌓는다 — 제목이
      계정 상태에 따라 `비밀번호 변경` / `비밀번호 만들기` 로 갈리고 그 값이 응답에서 온다.
    */
    <Canvas as="main" id="main-content">
      <SurfaceStack className="mx-auto w-full max-w-2xl">
        <h1 className="sr-only">{messages.member.passwordTitle}</h1>

        <HydrationBoundary state={dehydrate(queryClient)}>
          <PasswordView />
        </HydrationBoundary>
      </SurfaceStack>
    </Canvas>
  )
}
