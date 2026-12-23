import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'

/**
 * `시흥리정류장-광치기해변` 을 말로 푼다. 이름 안에 `-` 가 더 있어 어디서 갈리는지
 * 모르면 서버가 준 글자를 그대로 쓴다. 틀린 출발지를 지어내지 않는다.
 */
export function spokenRoute(startEndPoint: string): string {
  const parts = startEndPoint.split('-').map((part) => part.trim())
  const [start, end] = parts
  if (parts.length !== 2 || !start || !end) return startEndPoint
  if (start === end) return fillTemplate(messages.walkCourse.routeLoop, { start })
  return fillTemplate(messages.walkCourse.route, { start, end })
}

/** `미정` 만 적으면 무엇이 미정인지 모른다 */
export function spokenDuration(durationText: string): string {
  return durationText === '미정' ? messages.walkCourse.durationUnknown : durationText
}

/** 서버가 ` · ` 로 이어 준 출처 이름을 쉼표로 읽는다 */
export function spokenList(text: string): string {
  return text.split(' · ').join(', ')
}

const LEVEL_ENDING: Record<string, { last: string; or: string }> = {
  낮음: { last: '낮은', or: '낮거나' },
  보통: { last: '보통인', or: '보통이거나' },
  높음: { last: '높은', or: '높거나' },
}

/** `보통, 높음` → `보통이거나 높은`. 모르는 이름이 섞이면 받은 이름에 `인` 만 붙인다 */
export function spokenLevels(levels: string): string {
  const names = levels.split(', ')
  const endings = names.map((name) => LEVEL_ENDING[name])
  if (endings.some((ending) => ending === undefined)) return `${levels}인`
  return endings
    .map((ending, index) => (index === endings.length - 1 ? ending?.last : ending?.or))
    .join(' ')
}
