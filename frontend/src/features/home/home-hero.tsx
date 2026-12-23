import Image from 'next/image'
import Link from 'next/link'

import { DayLine } from '@/components/day-line'
import { Dog, type DogPose } from '@/components/dog'
import { SearchIcon } from '@/components/icons'
import { METRIC_WORD_TONE } from '@/components/metric'
import { Skeleton } from '@/components/skeleton'
import { homeHeadline, type HomeHeadlineMood } from '@/lib/insight/home-headline'
import { weatherWarningTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'
import type { WalkTimesResponse, WeatherWarningItem } from '@/types/insight'

/**
 * 첫 화면 사진. **비는 날이 없다** — 추천 결과와 무관하게 늘 이 중 하나가 선다.
 *
 * 글자를 사진 위에 얹지 않으므로 어떤 사진으로 바꿔도 문장 자리는 그대로다. 사진에는 출처만
 * 어두운 칩 위에 적는다.
 *
 * **공공누리 제1유형만 쓴다** (DESIGN.md §7-3). 칸에 맞춰 잘라 쓰므로 변경을 금지하는 제3유형은 넣지 않는다.
 */
const HOME_PHOTO: Record<HomeHeadlineMood, { src: string; credit: string; position: string }> = {
  go: {
    src: 'https://tong.visitkorea.or.kr/cms/resource/00/4098400_image2_1.JPG',
    credit: '광치기해변',
    position: '62% 50%',
  },
  rest: {
    src: 'https://tong.visitkorea.or.kr/cms/resource/83/3553983_image2_1.jpg',
    credit: '한림공원',
    position: '50% 60%',
  },
  unknown: {
    src: 'https://tong.visitkorea.or.kr/cms/resource/00/4098400_image2_1.JPG',
    credit: '광치기해변',
    position: '62% 50%',
  },
}

const DOG_POSE: Record<HomeHeadlineMood, DogPose> = { go: 'idle', rest: 'pant', unknown: 'idle' }

export function HomeHero({
  walkTimes,
  loading,
  warning,
  feelsLike,
  advice,
  dayLabel,
}: {
  walkTimes: WalkTimesResponse | null
  loading: boolean
  warning: WeatherWarningItem | null
  /** 이미 꾸민 체감온도 글자 (`33`). 없으면 말하지 않는다 */
  feelsLike: string | null
  /** 문장 아래 한 줄 — 서버가 준 행동 문장 */
  advice: string | null
  dayLabel: string
}) {
  const headline = homeHeadline(walkTimes)
  const photo = HOME_PHOTO[headline.mood]
  const warningText =
    warning === null
      ? null
      : [
          `${warning.type.name} ${warning.level.name}`,
          feelsLike === null
            ? null
            : messages.home.heroFeelsLike.replace('{temperature}', feelsLike),
        ]
          .filter((part): part is string => part !== null)
          .join(', ')
  const lead = warning?.level.description ?? advice

  return (
    <section
      aria-label={messages.home.walkTodayLabel}
      className="content-container home-hero-grid md:gap-x-8 md:px-10 md:pt-3 lg:gap-x-12 lg:pt-5"
    >
      <div className="relative flex min-h-32 flex-col px-6 pt-2 pb-6 md:px-0 md:pt-2 md:pb-0">
        {loading ? (
          <>
            <h1 className="sr-only">{messages.home.walkTodayLabel}</h1>
            <div aria-hidden className="flex flex-col gap-2 pe-28 md:pe-0">
              <Skeleton className="h-9 w-36 md:h-12 md:w-48" />
              <Skeleton className="h-9 w-44 md:h-12 md:w-60" />
            </div>
          </>
        ) : (
          <h1 className="text-page text-fg pe-20 font-extrabold tracking-tighter break-keep md:pe-0">
            {headline.lines[0]}
            <br />
            {headline.lines[1]}
          </h1>
        )}

        {warning !== null && warningText !== null && (
          <p
            className={cn(
              'text-body-2 mt-2 pe-28 font-semibold tabular-nums md:mt-3 md:pe-0',
              METRIC_WORD_TONE[weatherWarningTone(warning.level.code)],
            )}
          >
            {warningText}
          </p>
        )}
        {lead !== null && (
          <p
            className={cn(
              'text-body-2 text-fg-muted md:text-body-1 pe-28 break-keep md:pe-0 md:font-normal',
              warningText === null ? 'mt-2 md:mt-3' : 'mt-1',
            )}
          >
            {lead}
          </p>
        )}

        <HomeSearchLink className="mt-6 mb-5 hidden md:flex" />

        <Dog
          pose={DOG_POSE[headline.mood]}
          className="absolute end-4 -bottom-0.5 z-10 h-24 md:static md:-ms-3 md:mt-auto md:h-26 md:self-start lg:h-32"
        />
      </div>

      <div className="bg-band relative h-54 overflow-hidden md:h-auto md:min-h-90 md:rounded-t-xl lg:min-h-100">
        <Image
          src={photo.src}
          alt=""
          fill
          preload
          sizes="(min-width: 1200px) 672px, (min-width: 768px) 55vw, 100vw"
          className="object-cover"
          style={{ objectPosition: photo.position }}
        />
        <span className="text-caption text-fg-inverse bg-fg/62 absolute end-2.5 bottom-2.5 rounded-sm px-2 py-1">
          {messages.home.photoCredit.replace('{name}', photo.credit)}
        </span>
      </div>

      {walkTimes !== null && (
        <DayLine hourly={walkTimes.hourly} label={dayLabel} className="md:col-span-2" />
      )}
    </section>
  )
}

/** 검색으로 가는 문. 입력은 장소 화면의 검색 칸이 맡는다 — 같은 상태를 두 곳에 두지 않는다 */
export function HomeSearchLink({ className }: { className?: string }) {
  return (
    <Link
      href="/places?view=list"
      className={cn(
        'bg-band text-body-1 text-fg-muted hover:bg-border focus-visible:ring-brand-500 flex h-13 items-center gap-2 rounded-md px-4 font-normal focus-visible:ring-2 focus-visible:outline-none',
        className,
      )}
    >
      <SearchIcon size={20} />
      {messages.home.searchPlaceholder}
    </Link>
  )
}
