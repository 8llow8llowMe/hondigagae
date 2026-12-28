/**
 * 모바일 하단 탭바를 숨기는 경로인가 (#1369, 2026-12-23 개편에서 넓혔다).
 *
 * **탭 첫 화면과 거기서 훑는 목록에만 탭바를 둔다.** 한 대상을 보거나 무언가를 적는 화면에서는 행동 버튼
 * 하나만 바닥에 남긴다. 돌아가는 길은 왼쪽 위 뒤로 가기가 맡는다.
 *
 * | 경로                                          | 숨김 | 이유                          |
 * | --------------------------------------------- | ---- | ----------------------------- |
 * | `/places/{id}` · `/olle/{id}`                 | ○    | 상세                          |
 * | `/plans/…` · `/ai-plans/…` · `/pets/…`        | ○    | 상세 · 만들기 · 수정          |
 * | `/mypage/…` · `/shared-plans/…`               | ○    | 하위 화면 · 받은 링크         |
 * | `/about` · `/terms` · `/privacy`              | ○    | 읽는 글                       |
 * | 목록 · 홈 · 내 정보 · `/jeju/…` · 그 밖       | ×    | 탭 사이를 오가는 화면         |
 *
 * **경로 모양만 본다** — 세그먼트가 유효한 id 인지는 화면이 판단한다(404 · 400 화면도 그 갈래라
 * 탭바가 없어도 뒤로 가기가 있다).
 */
const READING_PAGES = new Set(['about', 'terms', 'privacy'])
const SUB_PAGES = new Set(['plans', 'ai-plans', 'pets', 'mypage', 'shared-plans'])

export function hidesTabBar(pathname: string): boolean {
  const segments = pathname.split('/').filter((segment) => segment.length > 0)
  const [first, second] = segments
  if (first === undefined) return false
  if (READING_PAGES.has(first)) return true
  if (second === undefined) return false

  if (first === 'places' || first === 'olle') return segments.length === 2
  return SUB_PAGES.has(first)
}
