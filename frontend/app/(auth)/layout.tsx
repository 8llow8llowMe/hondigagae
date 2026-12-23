import type { Metadata } from 'next'

import { GlobalHeader } from '@/features/nav/global-header'
import { NOINDEX_FOLLOW } from '@/lib/seo/page-metadata'

/** 로그인 · 가입은 검색에 싣지 않는다 */
export const metadata: Metadata = { robots: NOINDEX_FOLLOW }

/**
 * 로그인 · 회원가입 · 비밀번호 찾기의 틀 — 흰 바탕에 한 단(태블릿 480 · 웹 560).
 *
 * 768 부터 다른 화면과 같은 헤더가 선다. 모바일에는 헤더를 두지 않고 화면마다 뒤로 가기만 둔다 —
 * 좁은 화면에서 입력 칸이 키보드 위에 남아야 한다. 로그인한 사람은 각 페이지가 돌려보내므로 헤더는
 * 늘 비로그인 모양이다.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col">
      <div className="hidden md:block">
        <GlobalHeader authed={false} />
      </div>
      <main
        id="main-content"
        className="mx-auto w-full max-w-140 px-6 pb-12 md:px-10 md:pt-6 lg:max-w-160"
      >
        {children}
      </main>
    </div>
  )
}
