import Link from 'next/link'

import { EmergencyIcon, HelpIcon, PawIcon, PlanIcon } from '@/components/icons'
import { Surface } from '@/components/surface'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

/**
 * 바로 가기 — AI 일정 · 제주올레 · 병원 · 서비스 소개.
 *
 * 모바일은 한 줄씩, 768 부터 두 칸, 1024 부터 네 칸이다. 병원 칸의 설명은 위치를 이미 허용한
 * 사람에게만 실제 거리로 바뀐다 (`hospitalShortcutCaption`).
 */
export function HomeShortcuts({
  aiPlanHref,
  hospitalCaption,
  className,
}: {
  aiPlanHref: string
  hospitalCaption: string
  className?: string
}) {
  const items = [
    {
      href: aiPlanHref,
      Icon: PlanIcon,
      title: messages.home.aiPlanBannerTitle,
      caption: messages.home.aiPlanBannerDescription,
    },
    {
      href: '/olle',
      Icon: PawIcon,
      title: messages.walkCourse.bannerTitle,
      caption: messages.walkCourse.bannerDescription,
    },
    {
      href: '/emergency',
      Icon: EmergencyIcon,
      title: messages.home.emergencyTitle,
      caption: hospitalCaption,
    },
    {
      href: '/about',
      Icon: HelpIcon,
      title: messages.about.title,
      caption: messages.home.aboutShortcutDescription,
    },
  ]

  return (
    <Surface
      titleId="shortcuts-heading"
      title={messages.home.shortcutsHeading}
      className={cn(className)}
    >
      <ul
        aria-label={messages.home.shortcutsLabel}
        className="grid grid-cols-2 gap-3 px-6 pt-1 md:gap-5 md:px-0 lg:grid-cols-4"
      >
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="bg-band hover:bg-border focus-visible:ring-brand-500 flex h-full flex-col gap-4 rounded-lg p-4 focus-visible:ring-2 focus-visible:outline-none md:p-5"
            >
              <span
                aria-hidden
                className="bg-bg text-fg flex size-11 items-center justify-center rounded-full"
              >
                <item.Icon size={22} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-title-2 text-fg font-semibold break-keep">{item.title}</span>
                <span className="text-body-2 text-fg-muted break-keep tabular-nums">
                  {item.caption}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Surface>
  )
}
