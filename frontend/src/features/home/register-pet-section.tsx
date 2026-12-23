import Link from 'next/link'

import { ChevronRightIcon } from '@/components/icons'
import { Surface } from '@/components/surface'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

/** 반려견이 없는 사람(비로그인 포함)에게 등록을 권하는 한 줄. 등록하면 사라진다 */
export function RegisterPetSection({ className }: { className?: string }) {
  return (
    <Surface
      titleId="register-pet-heading"
      title={messages.home.guestProfileTitle}
      className={cn(className)}
    >
      <Link
        href="/pets/new"
        className="focus-visible:ring-brand-500 flex items-center gap-3 px-6 py-3 focus-visible:ring-2 focus-visible:-outline-offset-2 focus-visible:outline-none md:px-0"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-title-2 text-fg font-semibold">{messages.home.registerPet}</span>
          <span className="text-body-2 text-fg-muted break-keep">
            {messages.home.guestProfileDesc}
          </span>
        </span>
        <ChevronRightIcon size={20} aria-hidden className="shrink-0" />
      </Link>
    </Surface>
  )
}
