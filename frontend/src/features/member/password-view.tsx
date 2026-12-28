'use client'

import type { ReactNode } from 'react'

import { ErrorState } from '@/components/error-state'
import { FormNotice } from '@/components/form-notice'
import { Skeleton } from '@/components/skeleton'
import { Surface } from '@/components/surface'
import { FormColumn, MyAreaHead } from '@/features/member/my-area-head'
import { PasswordForm } from '@/features/member/password-form'
import { RemovePasswordSection } from '@/features/member/remove-password-section'
import { useMyInfo } from '@/features/member/use-my-info'
import { canRemovePassword, canSetupPassword, toAccountState } from '@/lib/member/account-state'
import { providerName } from '@/lib/member/provider'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/**
 * `/mypage/password` — **계정 상태 3종을 한 화면이 분기로 처리한다** (공통명세 S2).
 *
 * | `provider` | `hasPassword` | 상태      | 화면                        |
 * | ---------- | ------------- | --------- | --------------------------- |
 * | `null`     | `true`        | 일반      | 변경 폼                     |
 * | `KAKAO` 등 | `false`       | 소셜 전용 | 최초 설정 폼                |
 * | `KAKAO` 등 | `true`        | 연결됨    | 변경 폼 + 소셜 전용 전환    |
 * | `null`     | `false`       | **판별 불가** | 안내만 — 동작 버튼 0개  |
 *
 * 화면을 셋으로 쪼개지 않는 이유는 같은 폼이 세 벌이 되기 때문이다. 쪼개면 새 비밀번호
 * 검증 규칙이 세 곳에 복제된다.
 *
 * **보이는 제목을 여기서 그린다.** 계정 상태에 따라 `비밀번호 변경` / `비밀번호 만들기` 로
 * 갈리는데 그 값이 응답에서 온다. 로딩·오류·판별 불가에서는 어느 폼인지 단정할 수 없어
 * 뒤로 가기만 두고, 화면 이름은 페이지의 `h1`(`sr-only`)이 말한다.
 */
export function PasswordView() {
  const query = useMyInfo()

  if (query.isPending) {
    return (
      <PasswordColumn>
        <Surface aria-busy>
          <div aria-hidden className={cn('flex flex-col gap-6', INSET_CLASS.card)}>
            <Skeleton className="h-9 w-44 lg:h-11" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-13 w-full" />
          </div>
        </Surface>
      </PasswordColumn>
    )
  }

  // 404 가 나올 수 없는 리소스다. 남는 것은 일시 장애뿐이라 재시도를 준다
  if (query.isError || query.data === undefined) {
    return (
      <PasswordColumn>
        <Surface>
          <ErrorState
            full
            inset="card"
            title={messages.member.loadFailedTitle}
            description={messages.member.loadFailedDescription}
            onRetry={() => void query.refetch()}
          />
        </Surface>
      </PasswordColumn>
    )
  }

  const member = query.data
  const state = toAccountState(member)

  if (state === 'unknown') {
    return (
      <PasswordColumn>
        <Surface>
          <div className={cn('py-5', INSET_CLASS.card)}>
            <FormNotice message={messages.member.accountStateUnknown} />
          </div>
        </Surface>
      </PasswordColumn>
    )
  }

  const label = providerName(member.provider)
  const setup = canSetupPassword(state)

  return (
    <PasswordColumn
      title={setup ? messages.member.passwordSetup : messages.member.passwordChange}
      description={label === null ? undefined : <p>{messages.member.linkedWith(label)}</p>}
    >
      <Surface titleId="password-heading" className="mt-6">
        <div className={INSET_CLASS.card}>
          <PasswordForm mode={setup ? 'setup' : 'change'} />
        </div>
      </Surface>

      {/* 소셜 전용으로 전환은 폼과 다른 일이라 아래에 떨어져 선다 */}
      {canRemovePassword(state) && label !== null && (
        <RemovePasswordSection providerLabel={label} />
      )}
    </PasswordColumn>
  )
}

/** 뒤로 가기 · (알면) 제목 · 내용을 한 칸에 쌓는다 */
function PasswordColumn({
  title,
  description,
  children,
}: {
  title?: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <FormColumn>
      <MyAreaHead
        back={{ href: '/mypage', label: messages.member.backToMyPage }}
        titleId="password-heading"
        title={title}
        description={description}
      />
      {children}
    </FormColumn>
  )
}
