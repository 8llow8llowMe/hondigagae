'use client'

import { useEffect, useState } from 'react'

import { cn } from '@/lib/utils/cn'

/** 3D 강아지의 동작. 원본은 Blender 파일이고 화면에는 투명 WebP 로 싣는다 (DESIGN.md §0-5) */
export type DogPose = 'idle' | 'pant' | 'walk' | 'sit' | 'tilt'

/** 정지 그림의 실제 크기 — 비율만 쓰고 높이는 사용처가 정한다 */
const DOG_SIZE = 480

/**
 * 움직이는 3D 강아지.
 *
 * **처음에는 정지 그림(약 9KB)을 그린다.** 움직이는 파일은 180~520KB 라 첫 화면의 LCP 와
 * 경쟁하면 안 된다. 창이 다 실린 뒤에 바꿔 끼우고, `prefers-reduced-motion` 이면 바꾸지 않는다.
 *
 * 장식이라 `alt` 가 비어 있다. 상태는 늘 옆의 글이 말한다.
 */
export function Dog({ pose, className }: { pose: DogPose; className?: string }) {
  const [animated, setAnimated] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const start = () => setAnimated(!reduced.matches)

    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    reduced.addEventListener('change', start)

    return () => {
      window.removeEventListener('load', start)
      reduced.removeEventListener('change', start)
    }
  }, [])

  const still = `/illustrations/dog/${pose}-still.webp`

  return (
    // eslint-disable-next-line @next/next/no-img-element -- 움직이는 WebP 는 next/image 가 다루지 않는다
    <img
      src={animated ? `/illustrations/dog/${pose}.webp` : still}
      width={DOG_SIZE}
      height={DOG_SIZE}
      alt=""
      draggable={false}
      data-dog={pose}
      className={cn('pointer-events-none block w-auto select-none', className)}
    />
  )
}
