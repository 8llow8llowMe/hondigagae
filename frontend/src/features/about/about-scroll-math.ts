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
const HOLD = 0.3
/** 스크롤을 따라잡는 빠르기(ms). 크면 부드럽지만 손보다 늦다 */
const FOLLOW_MS = 110

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

export const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * 화면이 그릴 위치를 실제 스크롤 위치로 한 프레임만큼 옮긴다. 휠은 한 칸씩 뛰므로 그대로 그리면
 * 끊긴다. 지난 시간으로 계산해 60Hz 와 120Hz 의 빠르기가 같다.
 */
export function follow(current: number, target: number, elapsed: number): number {
  const next = target + (current - target) * Math.exp(-elapsed / FOLLOW_MS)
  return Math.abs(target - next) < 0.5 ? target : next
}

/** 0–1 진행 → 멈춤 없이 이어지는 장면 위치. 사진이 천천히 밀리는 데 쓴다 */
export const dayPosition = (progress: number) => clamp(progress) * DAY_SPAN

/** 0–1 진행 → 지금 장면과 다음 장면까지 걸어온 몫 */
export function dayState(progress: number): { scene: number; walk: number } {
  const position = dayPosition(progress)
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
  if (index === scene) return 1 - smooth(clamp((walk - 0.16) / 0.3))
  if (index === scene + 1) return smooth(clamp((walk - 0.5) / 0.3))
  return 0
}

/**
 * 밤이 번진 정도. 사진 자리와 글 바닥이 이 값 하나로 함께 물든다 — 밤에는 사진 경계를 쓰지 않는다.
 * 병원 목록(`card`)은 바탕이 거의 물든 뒤에 선다.
 */
export function nightBlend(scene: number, walk: number): { floor: number; card: number } {
  const last = SCENE_HOURS.length - 1
  if (scene === last) return { floor: 1, card: 1 }
  if (scene < last - 1) return { floor: 0, card: 0 }

  return {
    floor: smooth(clamp((walk - 0.08) / 0.77)),
    card: smooth(clamp((walk - 0.6) / 0.35)),
  }
}

/**
 * 다음 사진이 드러난 만큼의 `clip-path`. 강아지 가운데(`dogX`)가 경계다. 오른쪽으로 걸으면
 * 왼쪽부터, 왼쪽으로 걸으면 오른쪽부터 드러난다. 강아지는 화면 끝까지 가지 않으므로 걸음의 처음과
 * 끝에서 경계가 강아지와 화면 끝 사이를 이어 달린다.
 */
export function mediaClip(
  index: number,
  { scene, walk, dogX, width }: { scene: number; walk: number; dogX: number; width: number },
): string {
  if (index <= scene) return 'none'
  if (index !== scene + 1 || walk === 0) return 'inset(0 100% 0 0)'
  if (walk === 1) return 'none'

  const ahead = scene % 2 === 0 ? dogX : width - dogX
  const opened = smooth(clamp(walk * 5))
  const closing = smooth(clamp((walk - 0.75) / 0.25))
  const hidden = width - (ahead * opened + (width - ahead) * closing)
  return scene % 2 === 0 ? `inset(0 ${hidden}px 0 0)` : `inset(0 0 0 ${hidden}px)`
}
