'use client'

import Image from 'next/image'

import { PET_AVATAR_DEFAULT } from '@/components/pet-avatar'
import { useImageFallback } from '@/lib/hooks/use-image-fallback'
import { cn } from '@/lib/utils/cn'

/**
 * 반려견 프로필 사진. 없으면 **기본 그림**(`PET_AVATAR_DEFAULT`)으로 떨어진다.
 *
 * 폴백 순서는 **업로드 → 견종 일러스트**다 (목록-세부명세 D8-1 의 끝 단계였던 이니셜은
 * #1047 에서 걷혔다). 견종별 그림은 자료가 없어 **한 장의 기본 그림**이 그 단계를 맡는다
 * (#1022). 목록에서 둘째 아이는 `second` 로 다른 얼굴을 쓴다 — 사진 없는 두 아이가 같은
 * 얼굴이면 행이 구분되지 않는다. 사진이 없는 것은
 * 오류가 아니라 정상 상태라 **빈 원형을 남기지 않는다.**
 *
 * ### `next/image` 가 아니라 `<img>` 인 이유
 *
 * 회원 아바타(`features/member/profile-avatar.tsx`)와 **같은 이유**다. 업로드 호스트가
 * `MINIO_PUBLIC_URL` 이라 환경마다 다른데 `remote-host.ts` 는 고정 목록이다. 등록되지
 * 않은 호스트에서는 이미지가 조용히 사라진다.
 *
 * ### 로드 실패 폴백
 *
 * URL 은 저장돼 있는데 파일이 지워졌거나 호스트가 죽은 경우가 실제로 생긴다. `<img>` 는
 * 그때 **깨진 이미지 아이콘**을 그리므로, 기본 그림으로 떨어뜨린다 — 사진 없는 상태와 같은
 * 모습이라 사용자가 이해할 수 있다.
 */
/** 사진 없는 둘째 아이의 얼굴 — 첫째(`PET_AVATAR_DEFAULT`)와 크기가 같다 */
const SECOND_PET_AVATAR_SRC = '/illustrations/dog/face2.webp'

/** 원형 지름(px) — 사진과 폴백이 같은 크기를 써야 목록이 흔들리지 않는다 */
const PHOTO_SIZE = 84

export function PetPhoto({
  url,
  second = false,
  className,
}: {
  url: string | null
  /** 기본 그림을 둘째 얼굴로 — 사진이 있으면 아무 일도 하지 않는다 */
  second?: boolean
  className?: string
}) {
  // 서버 렌더된 사진이 하이드레이션 전에 깨진 경우까지 잡는다 (#1382)
  const { failed, imgRef, onError } = useImageFallback(url)

  const shape = cn('size-21 shrink-0 rounded-full', className)

  if (url === null || url.length === 0 || failed) {
    return (
      <Image
        src={second ? SECOND_PET_AVATAR_SRC : PET_AVATAR_DEFAULT.src}
        width={PET_AVATAR_DEFAULT.width}
        height={PET_AVATAR_DEFAULT.height}
        alt=""
        aria-hidden
        draggable={false}
        // 그림이 세로로 길어 `cover` 면 귀가 잘린다. 위로 4 만 비우고 목줄을 원 바닥에 앉힌다
        className={cn('bg-avatar object-contain object-bottom pt-1 select-none', shape)}
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- 위 주석: 업로드 호스트를 remotePatterns 에 등록할 수 없다
    <img
      src={url}
      // 이름은 항상 옆에 글자로 있다. alt 를 채우면 스크린리더가 이름을 두 번 읽는다
      alt=""
      width={PHOTO_SIZE}
      height={PHOTO_SIZE}
      ref={imgRef}
      onError={onError}
      className={cn('bg-avatar object-cover', shape)}
    />
  )
}
