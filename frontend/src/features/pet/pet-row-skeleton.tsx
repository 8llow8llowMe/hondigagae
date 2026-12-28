import { Skeleton } from '@/components/skeleton'
import { petItemDivider } from '@/features/pet/pet-row'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/** 로딩 중에 까는 항목 수 — 섹션과 라우트 `loading.tsx` 가 같은 값을 쓴다 */
export const PET_SKELETON_COUNT = 2

/**
 * 두 열 목록의 자리 — 정상 목록 · 스켈레톤 · 라우트 로딩이 함께 쓴다. 여백을 목록이 갖는다 —
 * 행이 가지면 행 사이 선이 화면 끝까지 간다.
 */
export const PET_LIST_CLASS = cn('grid grid-cols-1 md:grid-cols-2 md:gap-x-10', INSET_CLASS.card)

/** `PetRow` 와 같은 자리에 같은 크기로 선다 — 얼굴 84, 글 세 줄 */
export function PetRowSkeleton({ index = 0 }: { index?: number }) {
  return (
    <li className={petItemDivider(index)}>
      <div className="flex items-center gap-4 py-5">
        <Skeleton className="size-21 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-48" />
        </div>
      </div>
    </li>
  )
}
