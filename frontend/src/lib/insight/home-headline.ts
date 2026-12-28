import {
  describeGoldenWindow,
  headlineGoldenSpan,
  lacksSafeHour,
} from '@/lib/insight/golden-window'
import { walkSafetyTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import type { WalkTimesResponse } from '@/types/insight'

/** 홈 첫 문장의 갈래. 사진과 강아지 동작이 이 값을 따라간다 */
export type HomeHeadlineMood = 'go' | 'rest' | 'unknown'

export type HomeHeadline = {
  mood: HomeHeadlineMood
  /** 두 줄로 나눠 그린다. 줄이 바뀌는 자리를 문구가 정해 어절이 끊기지 않는다 */
  lines: readonly [string, string]
}

/**
 * 홈 첫 문장 — "지금 나가도 되나, 언제 나가나" 를 한 문장으로 답한다.
 *
 * 새 판정을 만들지 않는다. 골든타임 응답(`headlineGoldenSpan`)을 문장으로 옮길 뿐이라 아래
 * 시간 막대와 어긋날 수 없다.
 *
 * - 추천 구간이 지금부터면 끝을 말한다 — "저녁 7시 전에 나가요"
 * - 나중에 시작하면 시작을 말한다 — "저녁 6시부터 나가요"
 * - 안전한 시각이 없는 구간이면 권하지 않고 낫다고만 한다
 * - 경보 · 전 시간 위험이면 쉬라고 한다
 */
export function homeHeadline(data: WalkTimesResponse | null): HomeHeadline {
  if (data === null) return UNKNOWN

  const status = data.goldenWindowStatus?.code
  if (status === 'SUPPRESSED_BY_WARNING' || status === 'ALL_HOURS_RISKY') return REST

  const span = headlineGoldenSpan(data.hourly, data.goldenStart, data.goldenEnd)
  const first = data.hourly[0]
  if (first === undefined) return UNKNOWN
  if (span === null) return status === undefined ? REST : UNKNOWN

  const start = hourOf(span.start)
  const relative = lacksSafeHour(
    describeGoldenWindow(data.hourly, data.goldenStart, data.goldenEnd),
  )
  // 구간 안에 판단된 시각이 하나도 없으면 권할 근거가 없다
  if (
    !data.hourly.some(
      (hour) =>
        hour.at >= span.start &&
        hour.at <= span.end &&
        ['high', 'mid'].includes(walkSafetyTone(hour.walkSafetyLevel.code)),
    )
  ) {
    return UNKNOWN
  }
  if (relative) {
    return { mood: 'go', lines: withTime(messages.home.headlineRelative, start) }
  }

  // 마지막 칸이 21시면 21시대까지 좋다는 뜻이라, 문장은 그다음 시각을 끝으로 말한다
  const end = hourOf(span.end) + 1
  const last = data.hourly[data.hourly.length - 1]
  if (span.start === first.at && last !== undefined && span.end !== last.at && end < 24) {
    return { mood: 'go', lines: withTime(messages.home.headlineBefore, end) }
  }
  if (span.start === first.at) return { mood: 'go', lines: messages.home.headlineNow }

  return { mood: 'go', lines: withTime(messages.home.headlineFrom, start) }
}

const UNKNOWN: HomeHeadline = { mood: 'unknown', lines: messages.home.headlineUnknown }
const REST: HomeHeadline = { mood: 'rest', lines: messages.home.headlineRest }

/** 조사는 시각과 같은 줄에 붙인다 — `저녁 6시부터 / 나가요` */
function withTime(lines: readonly [string, string], hour: number): readonly [string, string] {
  return [lines[0].replace('{time}', hourWord(hour)), lines[1]]
}

function hourOf(at: string): number {
  return Number.parseInt(at.slice(11, 13), 10)
}

/** 18 → `저녁 6시`. 때를 붙여야 "6시" 가 아침인지 저녁인지 한 번에 읽힌다 */
export function hourWord(hour: number): string {
  const part =
    hour < 6 ? '새벽' : hour < 12 ? '오전' : hour < 18 ? '오후' : hour < 21 ? '저녁' : '밤'
  const clock = hour % 12 === 0 ? 12 : hour % 12

  return `${part} ${clock}시`
}
