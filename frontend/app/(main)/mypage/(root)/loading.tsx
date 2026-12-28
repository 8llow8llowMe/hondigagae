import { Canvas, Surface, SurfaceList, SurfaceStack } from '@/components/surface'
import {
  MY_PAGE_GRID_CLASS,
  MyPageAccountSkeleton,
  MyPageProfileSkeleton,
  MyPageRowSkeleton,
} from '@/features/member/my-page-sections'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'

/**
 * 최초 진입 로딩. **실화면의 로딩 갈래(`MyPageSections`)와 같은 조각을 같은 자리에 놓는다** —
 * 구획 제목은 응답 없이도 아는 값이라 그대로 서 있고 몸통만 골격이다.
 *
 * **`main` 이자 `h1` 이다** — `(main)/layout.tsx` 는 `div#main` 만 주므로 `main`
 * 랜드마크를 내는 것은 페이지뿐이다. 폴백이 떠 있는 동안 랜드마크가 0개가 되면 안 된다.
 */
export default function MyPageLoading() {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.member.myPageTitle}</h1>

        <Surface aria-label={messages.member.myPageTitle} aria-busy>
          <MyPageProfileSkeleton />
        </Surface>

        <div className={MY_PAGE_GRID_CLASS}>
          <Surface title={messages.member.myThingsSection} aria-busy>
            <SurfaceList className={INSET_CLASS.card}>
              <MyPageRowSkeleton />
              <MyPageRowSkeleton />
            </SurfaceList>
          </Surface>

          <Surface title={messages.member.accountSection} aria-busy>
            <MyPageAccountSkeleton />
          </Surface>
        </div>
      </SurfaceStack>
    </Canvas>
  )
}
