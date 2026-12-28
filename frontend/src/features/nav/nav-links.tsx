'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { DESKTOP_NAV_ITEMS, type NavItem, toLoginHref } from '@/features/nav/menu-items'
import { isActiveNav } from '@/lib/nav/active'
import { cn } from '@/lib/utils/cn'

/**
 * 데스크톱 헤더 메뉴 — 아트보드 `03 전역 nav · B` 그대로.
 *
 * 링크는 16/500 `--fg`, padding 8/12, radius 8. 항목 사이 gap 4.
 * 활성은 **배경 + weight 600 + `aria-current` 3중**이다 (색만으로 표시하지 않는다).
 *
 * **`내 반려견` 은 여기 없다.** nav 의 셋(장소 찾기·여행 일정·AI 일정 생성)은 *할 일*이고,
 * 내 반려견·마이페이지·로그아웃은 *내 설정*이라 우측 아바타 팝오버가 맡는다.
 * 같은 줄에 섞으면 nav 의 기준이 흐려져 항목이 계속 늘어난다.
 *
 * **미로그인에도 셋 다 그린다** (#116). 보호 항목은 `toLoginHref` 로 우회시킨다 — 모바일
 * 탭이 이미 쓰는 방식이다. 아트보드는 숨기기를 지정했지만 그대로 두면 미로그인 헤더에
 * `장소 찾기` 하나만 남아 AI 일정 생성의 존재가 드러나지 않는다 (명세 D4-2).
 */
export function NavLinks({ authed }: { authed: boolean }) {
  const pathname = usePathname()

  return (
    <nav aria-label="주요" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {DESKTOP_NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <DesktopLink item={item} active={isActiveNav(pathname, item.href)} authed={authed} />
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** 보호 항목은 비로그인이면 로그인으로 우회한다 */
function navHref(item: NavItem, authed: boolean): string {
  return item.protected && !authed ? toLoginHref(item.href) : item.href
}

function DesktopLink({
  item,
  active,
  authed,
}: {
  item: NavItem
  active: boolean
  authed: boolean
}) {
  const href = navHref(item, authed)

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'text-body-1 focus-visible:ring-brand-500 flex items-center gap-1.5 rounded-md px-3 py-2 focus-visible:ring-2 focus-visible:outline-none',
        active ? 'text-fg font-semibold' : 'text-fg-muted hover:text-fg font-medium',
      )}
    >
      {item.label}
      {/*
        accent 는 "AI 가 생성·판단한 것" 표시 전용이다 (DESIGN.md §2-5).

        **높이를 padding 이 아니라 `h-5` 로 말한다** — `Badge size="sm"` 과 같은 20px 이다.
        예전 `py-0.5`(2) 는 스케일 밖 값이었고(§4) 22px 이라 다른 배지들과 2px 어긋났다.
      */}
      {item.ai === true && (
        <span className="text-caption text-accent-700 inline-flex items-center font-semibold">
          AI
        </span>
      )}
    </Link>
  )
}
