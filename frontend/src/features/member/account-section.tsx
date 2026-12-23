import { SurfaceList } from '@/components/surface'
import { MyPageRow } from '@/features/member/my-page-row'
import { LEGAL_LINKS } from '@/lib/legal/links'
import { type AccountState, canSetupPassword } from '@/lib/member/account-state'
import { providerName } from '@/lib/member/provider'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/** 로그아웃 · 회원탈퇴 — 누르면 확인창이 뜨는 글자 버튼. 누름 영역은 44 다 */
const TEXT_ACTION_CLASS =
  'text-body-1 focus-visible:ring-brand-500 inline-flex min-h-11 items-center rounded-md px-2 focus-visible:ring-2 focus-visible:outline-none'

/**
 * 계정 구획의 내용 — 이동 행, 버전, 로그아웃 · 회원탈퇴. 구획 제목은 부르는 쪽이 갖는다.
 *
 * 상태별로 갈리는 것은 비밀번호 행과 연결 표시 둘뿐이다 (마이페이지-세부명세 D5).
 * 판별 불가(`unknown`)면 비밀번호 행을 내지 않는다 — 어느 쪽인지 모르는 채로 보내면
 * 서버가 거절하는 화면에 닿는다.
 *
 * **로그아웃과 탈퇴는 이동이 아니라 동작이라 `button` 이고 꺾쇠가 없다.** 목록 아래 나란히
 * 서고, 자주 쓰는 로그아웃만 진한 글자다. 탈퇴를 붉게 칠하지 않는다 — 위험은 확인창이 말하고
 * 여기서는 눈에 띄지 않는 편이 맞다.
 */
export function AccountSection({
  state,
  provider,
  onLogout,
  onWithdraw,
}: {
  state: AccountState
  provider: string | null
  onLogout: () => void
  onWithdraw: () => void
}) {
  const name = providerName(provider)

  return (
    <>
      <SurfaceList className={INSET_CLASS.card}>
        {name !== null && (
          <li className="flex min-h-14 items-center py-4">
            <span className="text-title-2 text-fg font-semibold">
              {messages.member.linkedWith(name)}
            </span>
          </li>
        )}

        {state !== 'unknown' && (
          <MyPageRow
            href="/mypage/password"
            label={
              canSetupPassword(state)
                ? messages.member.passwordSetup
                : messages.member.passwordChange
            }
          />
        )}

        {/* 모바일에는 푸터가 접혀 있어 약관과 소개로 가는 길을 여기도 둔다 */}
        {LEGAL_LINKS.map((link) => (
          <MyPageRow key={link.href} href={link.href} label={link.label} />
        ))}
        <MyPageRow href="/about" label={messages.member.aboutService} />
      </SurfaceList>

      {/* 버전은 고를 수 있는 항목이 아니라 이름과 값이다 — 목록에 넣지 않고 `dl` 로 낸다 */}
      <dl className={INSET_CLASS.card}>
        <div className="border-border flex min-h-14 items-center gap-3 border-t py-4">
          <dt className="text-title-2 text-fg flex-1 font-semibold">{messages.member.version}</dt>
          <dd className="text-body-2 text-fg-muted tabular-nums">{messages.member.versionValue}</dd>
        </div>
      </dl>

      <div className={cn('mt-4', INSET_CLASS.card)}>
        {/* 글자의 왼쪽 선을 위 행들과 맞춘다 — 누름 여백만큼 되민다 */}
        <div className="-ms-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onLogout}
            className={cn(TEXT_ACTION_CLASS, 'text-fg font-semibold')}
          >
            {messages.member.logout}
          </button>
          <button
            type="button"
            onClick={onWithdraw}
            className={cn(TEXT_ACTION_CLASS, 'text-fg-muted font-medium')}
          >
            {messages.member.withdraw}
          </button>
        </div>
      </div>
    </>
  )
}
