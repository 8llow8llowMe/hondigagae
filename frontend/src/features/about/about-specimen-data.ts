/**
 * 소개 페이지의 고정 값. 서버를 부르지 않는 정적 화면이라 여기 값이 그대로 그려진다.
 *
 * **실제 장소에는 실제 정보만 붙인다.** `PARK_FACTS` · `RAIL_PLACES` 의 조건은 2026-12-23 에
 * 서비스의 장소 상세가 보여 준 값이다. 지어낸 값(온도 · 비 · 병원)은 특정 업체 이름 없이 쓰고
 * 그 장면에 예시라고 적는다.
 *
 * **사진은 공공누리 제1유형만 쓴다** (`cpyrhtDivCd: Type1`). 이 화면은 사진을 잘라 쓰므로 변경을
 * 금지하는 제3유형은 넣지 않는다. 원본 폭이 940 이라 큰 화면에서는 조금 부드럽게 보인다.
 */

const PHOTO_BASE = 'https://tong.visitkorea.or.kr/cms/'

export type AboutPhoto = {
  src: string
  credit: string
  /** `object-position` — 잘려도 남아야 하는 자리 */
  position: string
}

const photo = (path: string, credit: string, position = '50% 50%'): AboutPhoto => ({
  src: `${PHOTO_BASE}${path}`,
  credit,
  position,
})

export const HERO_PHOTO = photo('resource/66/3096066_image2_1.jpg', '협재해수욕장', '50% 62%')
export const MORNING_PHOTO = photo('resource/02/3550002_image2_1.jpg', '제주올레 2코스', '50% 58%')
export const PARK_PHOTO = photo('resource/83/3553983_image2_1.jpg', '한림공원', '50% 58%')
export const INDOOR_PHOTO = photo(
  'resource/67/3548667_image2_1.jpg',
  '테디베어뮤지엄 제주',
  '50% 58%',
)
/** 억새밭의 기념사진 액자. 강아지 자리가 이 그림의 좌표(940×626)에 맞춰져 있다 */
export const FRAME_PHOTO = photo('resource/86/3549886_image2_1.jpg', '제주올레 10-1코스 가파도')

/** 장면 넷의 시각(시). 큰 시계가 이 값 사이를 흐른다 */
export const SCENE_HOURS = [7, 10, 14, 23] as const

/** 06시부터 21시까지 아스팔트 추정 온도 예시. 07시 값이 첫 장면의 문장과 같다 */
export const PAVEMENT_SPECIMEN = {
  startHour: 6,
  currentHour: 7,
  values: [22, 25, 28, 34, 40, 46, 53, 55, 56, 55, 53, 46, 39, 33, 29, 26],
} as const

/** 등급 경계. 서버 기본값과 같다 — tour-service `WalkSafetyEvaluator`(42 이상 주의 · 52 이상 위험) */
export const PAVEMENT_GRADE_EDGES = { caution: 42, danger: 52 } as const

export type PavementGrade = 'SAFE' | 'CAUTION' | 'DANGER'

export function pavementGrade(pavement: number): PavementGrade {
  if (pavement >= PAVEMENT_GRADE_EDGES.danger) return 'DANGER'
  if (pavement >= PAVEMENT_GRADE_EDGES.caution) return 'CAUTION'
  return 'SAFE'
}

/** 한림공원의 실제 동반 조건 */
export const PARK_FACTS = {
  name: '한림공원',
  allowed: '7kg 이하 동반 가능',
  leash: '목줄 착용',
  indoor: '식당에서는 이동장 필수',
} as const

/** 비가 오면 바뀌는 일정. 두 곳 모두 동반 가능이고 뒤쪽이 실내다 */
export const RAIN_SWAP = { time: '14:00', from: '수월봉', to: '테디베어뮤지엄 제주' } as const

export const EMERGENCY_ROWS_SPECIMEN = [
  { name: '24시 동물병원', status: '진료 중', open: true, distance: '1.8km' },
  { name: '동네 동물병원', status: '진료 종료', open: false, distance: '2.4km' },
  { name: '동네 동물약국', status: '영업 종료', open: false, distance: '3.1km' },
] as const

/** 같이 갈 수 있는 곳 — 전부 `동반 가능` 또는 `부분 동반 가능` 인 장소다 */
export const RAIL_PLACES = [
  {
    name: '새별오름',
    area: '제주시 애월읍',
    pets: '전 견종 동반 가능',
    photo: photo('resource/28/4088628_image2_1.jpg', '새별오름'),
  },
  {
    name: '쇠소깍',
    area: '서귀포시 하효동',
    pets: '전 견종, 일부 구역 동반 가능',
    photo: photo('resource/33/4120333_image2_1.jpg', '쇠소깍'),
  },
  {
    name: '카멜리아힐',
    area: '서귀포시 안덕면',
    pets: '8kg 이하 동반 가능',
    photo: photo('resource/85/4064285_image2_1.jpg', '카멜리아힐'),
  },
  {
    name: '광치기해변',
    area: '서귀포시 성산읍',
    pets: '전 견종 동반 가능',
    photo: photo('resource/00/4098400_image2_1.JPG', '광치기해변', '62% 50%'),
  },
  {
    name: '휴애리자연생활공원',
    area: '서귀포시 남원읍',
    pets: '7kg 이하, 일부 구역 동반 가능',
    photo: photo('resource/87/4066987_image2_1.jpg', '휴애리자연생활공원'),
  },
] as const

/**
 * 규모 — `README.md` 의 설계 규모다. **실측치와 갈리면 README 도 함께 고친다.** 공개 API 가 총
 * 개수를 주지 않아 실시간으로 셀 수 없다. 기준 시점은 `messages.about.data.scaleNote` 가 밝힌다.
 */
export const SCALE_SPECIMEN = { places: 315, emergency: 214 } as const
