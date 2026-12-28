import Image from 'next/image'

import { imageLoadingProps } from '@/lib/image/loading'
import { photoFitClass } from '@/lib/place/copyright'
import { cn } from '@/lib/utils/cn'

/**
 * 목록에 서는 장소 사진 한 칸.
 *
 * - `row` — 좁은 화면 92, 넓은 화면 112 정사각
 * - `panel` — 지도 옆 목록. 웹에서 84 로 줄어 한 화면에 더 많이 선다
 * - `card` — 좁은 화면에서는 `row` 와 같고, 웹에서는 칸을 가득 채우는 230 높이 사진이 된다
 *
 * 칸 크기는 사진 비율과 무관하게 고정한다. 사진이 없으면 유형 일러스트, 그것도 없으면
 * 유형 이름을, 유형도 모르면 "사진 없음" 을 글로 적는다.
 */
export type PlacePhotoSize = 'row' | 'panel' | 'card'

const SIZE_CLASS: Record<PlacePhotoSize, string> = {
  row: 'size-23 md:size-28',
  panel: 'size-23 md:size-28 lg:size-21',
  card: 'size-23 md:size-28 lg:h-57.5 lg:w-full lg:rounded-md',
}

const SIZES: Record<PlacePhotoSize, string> = {
  row: '(min-width: 768px) 112px, 92px',
  panel: '(min-width: 1024px) 84px, (min-width: 768px) 112px, 92px',
  card: '(min-width: 1024px) 360px, (min-width: 768px) 112px, 92px',
}

export function PlacePhoto({
  src,
  cpyrhtDivCd,
  illustration = null,
  typeName = null,
  emptyLabel,
  size = 'row',
  priority = false,
}: {
  src: string | null
  /** 이 사진의 이용 조건. 변경 금지면 자르지 않는다 (`photoFitClass`) */
  cpyrhtDivCd: string | null | undefined
  illustration?: string | null
  typeName?: string | null
  emptyLabel: string
  size?: PlacePhotoSize
  priority?: boolean
}) {
  return (
    <div className={cn('bg-band relative shrink-0 overflow-hidden rounded-sm', SIZE_CLASS[size])}>
      {src !== null ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={SIZES[size]}
          className={photoFitClass(cpyrhtDivCd)}
          {...imageLoadingProps(priority)}
        />
      ) : illustration !== null ? (
        // eslint-disable-next-line @next/next/no-img-element -- 이미 작은 정적 webp 라 최적화 경로를 태우지 않는다
        <img src={illustration} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="text-caption text-fg-muted absolute inset-0 flex items-center justify-center px-1 text-center font-medium">
          {typeName ?? emptyLabel}
        </span>
      )}
    </div>
  )
}
