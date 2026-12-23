import type { ReactNode } from 'react'

import { ProfileAvatar } from '@/features/member/profile-avatar'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { MemberMyInfo } from '@/types/member'

/**
 * 내 정보의 머리 — 닉네임이 이 화면의 보이는 제목이다.
 *
 * **이름이 아니라 닉네임이다.** 고칠 수 있는 것이 닉네임이라(`수정` 창) 이름을 적으면 바꿔도
 * 이 줄이 그대로라 저장이 안 된 것처럼 읽힌다. 닉네임이 빈 계정만 이름으로 떨어진다.
 *
 * 사진은 **올린 사람에게만** 보인다. 기본 아이콘을 세우면 모두에게 같은 회색 원이 화면
 * 맨 앞을 차지한다. 올리는 자리는 수정 창이 갖는다.
 *
 * 이메일은 길면 말줄임한다. `trailing` 으로 수정 버튼을 받는다 — 이 컴포넌트가 창을 알지
 * 않아야 렌더 테스트가 이 블록만 확인할 수 있다.
 */
export function MyProfileSection({
  member,
  titleId,
  trailing,
}: {
  member: Pick<MemberMyInfo, 'name' | 'nickname' | 'email' | 'profileImageUrl'>
  titleId?: string
  trailing?: ReactNode
}) {
  const hasPhoto = member.profileImageUrl !== null && member.profileImageUrl.length > 0

  return (
    <div className={cn('flex items-center gap-4 pt-6 md:pt-0', INSET_CLASS.card)}>
      {hasPhoto && <ProfileAvatar url={member.profileImageUrl} />}
      <div className="min-w-0 flex-1">
        <h2
          id={titleId}
          className="text-display text-fg font-bold tracking-tight break-words break-keep"
        >
          {displayName(member)}
        </h2>
        <p className="text-body-1 text-fg-muted truncate">{member.email}</p>
      </div>
      {trailing}
    </div>
  )
}

/** 닉네임이 비어 있으면 이름으로 떨어진다 — 제목 자리를 비우지 않는다 */
function displayName({ nickname, name }: Pick<MemberMyInfo, 'name' | 'nickname'>): string {
  return nickname.trim().length > 0 ? nickname : name
}
