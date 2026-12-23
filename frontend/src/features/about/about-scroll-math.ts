import { SCENE_HOURS } from '@/features/about/about-specimen-data'

/**
 * 하루 장면의 스크롤 계산. **전부 위치의 함수라 되돌리면 되돌아간다.** DOM 을 모르므로 숫자로만
 * 시험한다.
 */

/** 장면이 겹쳐 서는 조건. `app/globals.css` 의 `.about-day` 블록이 같은 식을 쓴다(테스트가 잠근다) */
export const ABOUT_STAGE_QUERY =
  '(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 30rem)'

/** 장면 셋을 넘기고 마지막 장면에 조금 머문다 */
export const DAY_SPAN = SCENE_HOURS.length - 1 + 0.45
/** 한 장면에서 머무는 몫. 나머지 동안 강아지가 걷는다 */
const HOLD = 0.42

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

export const smooth = (t: number) => t * t * (3 - 2 * t)

/** 0–1 진행 → 지금 장면과 다음 장면까지 걸어온 몫 */
export function dayState(progress: number): { scene: number; walk: number } {
  const position = clamp(progress) * DAY_SPAN
  const last = SCENE_HOURS.length - 1
  const scene = Math.min(last, Math.floor(position))

  return {
    scene,
    walk: scene === last ? 0 : smooth(clamp((position - scene - HOLD) / (1 - HOLD))),
  }
}

/** 장면 `scene` 이 멈춰 서 있는 진행값 — 초점이 옮겨 갈 때 그리로 스크롤한다 */
export const sceneProgress = (scene: number) => (scene + HOLD / 2) / DAY_SPAN

/** 큰 시계 글자. 10분 단위로 흐른다 */
export function clockLabel(scene: number, walk: number): string {
  const from = SCENE_HOURS[scene] ?? SCENE_HOURS[0]
  const to = SCENE_HOURS[scene + 1] ?? from
  const minutes = Math.round((from + (to - from) * walk) * 6) * 10

  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

/** 글은 반쪽으로 잘리지 않는다. 앞 장면이 다 사라진 뒤 다음 글이 선다 */
export function bodyOpacity(index: number, scene: number, walk: number): number {
  if (index === scene) return 1 - clamp((walk - 0.34) / 0.14)
  if (index === scene + 1) return clamp((walk - 0.52) / 0.14)
  return 0
}

/**
 * 다음 사진이 드러난 만큼의 `clip-path`. 강아지 가운데(`dogX`)가 경계다. 오른쪽으로 걸으면
 * 왼쪽부터, 왼쪽으로 걸으면 오른쪽부터 드러난다.
 */
export function mediaClip(
  index: number,
  { scene, walk, dogX, width }: { scene: number; walk: number; dogX: number; width: number },
): string {
  if (index <= scene) return 'none'
  if (index !== scene + 1 || walk === 0) return 'inset(0 100% 0 0)'
  if (walk > 0.98) return 'none'

  const opened = smooth(clamp(walk * 5))
  return scene % 2 === 0
    ? `inset(0 ${width - dogX * opened}px 0 0)`
    : `inset(0 0 0 ${width - (width - dogX) * opened}px)`
}
