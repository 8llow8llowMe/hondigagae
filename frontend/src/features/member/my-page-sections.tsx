import { Button } from '@/components/button'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { Surface, SurfaceList } from '@/components/surface'
import { AccountSection } from '@/features/member/account-section'
import { MyAreaHead } from '@/features/member/my-area-head'
import { MyFavoritesRow } from '@/features/member/my-favorites-row'
import { MyPetsRow } from '@/features/member/my-pets-row'
import { MyProfileSection } from '@/features/member/my-profile-section'
import { toAccountState } from '@/lib/member/account-state'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { MemberMyInfo } from '@/types/member'
import type { Pet } from '@/types/pet'

export type MyPageSectionsProps = {
  member: MemberMyInfo | null
  loading: boolean
  /** 회원 정보 조회 실패의 HTTP 상태. 성공했으면 null */
  errorStatus: number | null
  /**
   * **`null` 은 "조회 실패" 다** — 빈 배열(0마리)과 다르다. 실패면 항목을 통째로 숨기고,
   * 0마리면 항목은 남기고 문구만 바꾼다 (D5). 두 경우를 `[]` 하나로 합치면 실패가
   * "반려견 없음" 으로 잘못 읽힌다.
   */
  pets: Pet[] | null
  petsLoading: boolean
  /**
   * 저장한 장소 개수 (#127). **`null` 은 조회 실패**이고, 그때는 개수 줄만 빠지고
   * 진입점 자체는 남는다 — 목록이 안 열리는 것과 진입점이 사라지는 것은 다른 일이다.
   */
  favoritesTotalCount: number | null
  favoritesLoading: boolean
  onRetry: () => void
  onLogout: () => void
  /** 탈퇴 확인 모달을 연다 — 라우트 이동이 아니다 (`WithdrawModal`) */
  onWithdraw: () => void
  onEditProfile: () => void
}

/** 내 정보의 두 구획 자리 — 정상 화면 · 라우트 로딩이 함께 쓴다. 좁은 화면은 한 줄, `md` 부터 반반 */
export const MY_PAGE_GRID_CLASS = 'grid gap-11 md:grid-cols-2 md:gap-x-10 lg:gap-x-16'

/**
 * 표시 전용. 조회 상태는 `MyPageView` 가 props 로 변환해 넘긴다
 * — `PetListSection` 과 같은 구조이고, 이 분리가 렌더 테스트를 가능하게 한다
 * (docs/testing-guide.md §1).
 *
 * | 구획 | 담는 것 | 이야기 |
 * | ---- | ------- | ------ |
 * | 머리 | 닉네임 · 이메일 · 수정 | **나** |
 * | `나와 아이들` | 내 반려견 · 저장한 장소 | **내가 쌓은 것** |
 * | `계정` | 소셜 연결 · 비밀번호 · 약관 · 소개 · 버전 · 로그아웃 · 회원탈퇴 | **설정** |
 *
 * **두 구획은 `md` 부터 나란히 선다.** 행이 짧아 한 줄로 쌓으면 넓은 화면의 오른쪽이 빈다.
 *
 * 구획 제목은 로딩에서도 서 있고 몸통만 갈린다 — 제목까지 골격으로 지우면 조회가 끝나는
 * 순간 높이가 뛴다. 회원 정보 조회에 실패하면 구획을 내지 않는다: 누구의 것인지 모른다.
 */
export function MyPageSections({
  member,
  loading,
  errorStatus,
  pets,
  petsLoading,
  favoritesTotalCount,
  favoritesLoading,
  onRetry,
  onLogout,
  onWithdraw,
  onEditProfile,
}: MyPageSectionsProps) {
  // 캐시에 회원 정보가 남아 있어도 이번 조회가 실패했으면 오류를 낸다
  const failed = !loading && (errorStatus !== null || member === null)

  if (failed) {
    return (
      <Surface titleId="my-page-heading">
        <MyAreaHead titleId="my-page-heading" title={messages.member.myPageTitle} />
        <ErrorState
          full
          inset="card"
          headingLevel={3}
          title={messages.member.loadFailedTitle}
          description={messages.member.loadFailedDescription}
          onRetry={onRetry}
        />
      </Surface>
    )
  }

  const pending = loading || member === null

  return (
    <>
      <Surface
        {...(pending
          ? { 'aria-label': messages.member.myPageTitle, 'aria-busy': true }
          : { titleId: 'my-page-heading' })}
      >
        {pending ? (
          <MyPageProfileSkeleton />
        ) : (
          <MyProfileSection
            member={member}
            titleId="my-page-heading"
            trailing={
              <Button variant="secondary" className="shrink-0" onClick={onEditProfile}>
                {messages.member.edit}
              </Button>
            }
          />
        )}
      </Surface>

      <div className={MY_PAGE_GRID_CLASS}>
        <Surface
          titleId="my-things-heading"
          title={messages.member.myThingsSection}
          aria-busy={pending || petsLoading || favoritesLoading || undefined}
        >
          <SurfaceList className={INSET_CLASS.card}>
            {pending || petsLoading ? (
              <MyPageRowSkeleton />
            ) : (
              // 조회 실패면 이 항목만 빠지고 나머지는 그대로 보인다 (D5)
              pets !== null && <MyPetsRow pets={pets} />
            )}
            {pending || favoritesLoading ? (
              <MyPageRowSkeleton />
            ) : (
              <MyFavoritesRow totalCount={favoritesTotalCount} />
            )}
          </SurfaceList>
        </Surface>

        <Surface
          titleId="account-heading"
          title={messages.member.accountSection}
          aria-busy={pending || undefined}
        >
          {pending ? (
            <MyPageAccountSkeleton />
          ) : (
            <AccountSection
              state={toAccountState(member)}
              provider={member.provider}
              onLogout={onLogout}
              onWithdraw={onWithdraw}
            />
          )}
        </Surface>
      </div>
    </>
  )
}

/** 머리의 대기 모양 — 닉네임 한 줄과 이메일 한 줄. 라우트 `loading.tsx` 도 같은 것을 쓴다 */
export function MyPageProfileSkeleton() {
  return (
    <div aria-hidden className={cn('flex flex-col gap-2 pt-6 md:pt-3', INSET_CLASS.card)}>
      <Skeleton className="h-9 w-40 lg:h-11" />
      <Skeleton className="h-5 w-48" />
    </div>
  )
}

/** `MyPetsRow` · `MyFavoritesRow` 한 행과 같은 칸 — 이름 27 + 상태 22 */
export function MyPageRowSkeleton() {
  return (
    <li aria-hidden>
      <div className="flex min-h-14 flex-col gap-1 py-4">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-5 w-32" />
      </div>
    </li>
  )
}

/** 계정 행 다섯의 자리 — 비밀번호 · 약관 둘 · 소개 · 버전 */
export function MyPageAccountSkeleton() {
  return (
    <div aria-hidden className={cn('flex flex-col', INSET_CLASS.card)}>
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className="flex min-h-15 items-center">
          <Skeleton className="h-6 w-36" />
        </div>
      ))}
    </div>
  )
}
