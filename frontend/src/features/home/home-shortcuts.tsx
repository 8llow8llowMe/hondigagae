import Link from 'next/link'

import { ChevronRightIcon } from '@/components/icons'
import { Surface } from '@/components/surface'
import { messages } from '@/lib/messages'

/**
 * 바로 가기 — AI 일정 · 제주올레 · 병원 · 서비스 소개.
 *
 * 모바일은 한 줄씩, 768 부터 두 칸, 1024 부터 네 칸이다. 병원 칸의 설명은 위치를 이미 허용한
 * 사람에게만 실제 거리로 바뀐다 (`hospitalShortcutCaption`).
 */
export function HomeShortcuts({
  aiPlanHref,
  hospitalCaption,
}: {
  aiPlanHref: string
  hospitalCaption: string
}) {
  const items = [
    {
      href: aiPlanHref,
      title: messages.home.aiPlanBannerTitle,
      caption: messages.home.aiPlanBannerDescription,
    },
    {
      href: '/olle',
      title: messages.walkCourse.bannerTitle,
      caption: messages.walkCourse.bannerDescription,
    },
    { href: '/emergency', title: messages.home.emergencyTitle, caption: hospitalCaption },
    {
      href: '/about',
      title: messages.about.title,
      caption: messages.home.aboutShortcutDescription,
    },
  ]

  return (
    <Surface titleId="shortcuts-heading" title={messages.home.shortcutsHeading}>
      <ul
        aria-label={messages.home.shortcutsLabel}
        className="grid px-6 md:grid-cols-2 md:gap-x-8 md:px-0 lg:grid-cols-4"
      >
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="border-border focus-visible:ring-brand-500 flex items-center gap-3 border-b py-4 focus-visible:ring-2 focus-visible:outline-none md:border-b-0"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-title-2 text-fg font-semibold break-keep">{item.title}</span>
                <span className="text-body-2 text-fg-muted break-keep tabular-nums">
                  {item.caption}
                </span>
              </span>
              <ChevronRightIcon size={20} aria-hidden className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </Surface>
  )
}
