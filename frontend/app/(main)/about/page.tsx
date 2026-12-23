import { Canvas } from '@/components/surface'
import { AboutView } from '@/features/about/about-view'
import { messages } from '@/lib/messages'
import { pageMetadata } from '@/lib/seo/page-metadata'

export const metadata = pageMetadata({
  title: `${messages.about.title} · 혼디가개`,
  description: messages.about.description,
  path: '/about',
})

/**
 * 서비스 소개 — `/about` (#611 → #635).
 *
 * **보호 경로가 아니다.** `proxy.ts` `PROTECTED_PATHS` 에 넣지 않는다 — 심사자가 로그인 없이
 * 모바일로 둘러본다.
 *
 * **프리페치도 세션 조회도 없다.** 백엔드를 부르지 않는 정적 화면이라 `HydrationBoundary` 를
 * 두지 않는다.
 *
 * 폭과 구획 간격은 `AboutView` 가 갖는다. 다른 화면과 같은 1200 칸이고 전폭 띠는 없다.
 */
export default function AboutPage() {
  return (
    <Canvas as="main" id="main-content">
      <AboutView />
    </Canvas>
  )
}
