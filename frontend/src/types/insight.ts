import type { CodeNameMetadata } from '@/types/api'

/**
 * 장소 인사이트 (적합도 · 산책 위험도).
 *
 * 근거: backend tour-service `insight` 컨텍스트 **소스 실측** — `PlaceInsightWebController` /
 * `PlaceSuitabilityResponse` / `WalkSafetyResponse` 및 shared-travel 의 등급 enum.
 * 게이트웨이 기동 후 `/fe-api-check` 로 재대조한다.
 *
 * **명세(`docs/features/home/공통명세.md` S3)와 다른 점이 세 가지 있다** — 명세는 Swagger 를
 * 부르지 못한 상태로 작성됐다. 실측이 정본이다.
 *  1. 실내 대안 필드명은 `alternativePlaces` 가 아니라 **`indoorAlternatives`** 다.
 *  2. 적합도 등급에 **`INSUFFICIENT`** 가 있다 (명세의 4단 표에 없다).
 *  3. 산책 위험도 등급은 `HIGH/MEDIUM/LOW` 가 아니라 **`SAFE/CAUTION/DANGER/UNKNOWN`** 이다.
 */

/**
 * 점수 지표 metadata. `EnumMetadata` 와 **일부러 분리한다** (공통명세 S3-1).
 * `scoreDescription` 이 이 타입에만 있고, 앞으로 더 붙을 수 있다.
 */
export type ScoreMetricMetadata = {
  code: string
  name: string
  description: string | null
  /** 점수를 어떻게 읽어야 하는지에 대한 설명 */
  scoreDescription: string | null
}

/**
 * 적합도 등급 코드 — shared-travel `SuitabilityLevel`.
 *
 * **`INSUFFICIENT` 은 "나쁨" 이 아니라 "모름" 이다.** 예보가 닿지 않는 날짜이거나 날씨를
 * 가져오지 못하면 점수를 만들지 않는다. 0점으로 렌더하면 "여기는 별로다" 로 읽힌다.
 */
export const SUITABILITY_LEVEL_CODES = ['HIGH', 'MEDIUM', 'LOW', 'INSUFFICIENT'] as const

/**
 * 산책 위험도 등급 코드 — shared-travel `WalkSafetyLevel`.
 * 적합도와 **코드 체계가 다르다.** 하나로 합치면 둘 중 하나가 희석된다.
 */
export const WALK_SAFETY_LEVEL_CODES = ['SAFE', 'CAUTION', 'DANGER', 'UNKNOWN'] as const

/**
 * 혼잡도 등급 코드 — tour-service `CongestionLevel`.
 *
 * **의미가 적합도와 반대다.** 여기서 `LOW` 는 "한산"(좋음)이고 `HIGH` 는 "혼잡"(나쁨)이다.
 * 그래서 톤 매핑을 축마다 따로 둔다 (`src/lib/insight/tone.ts`).
 */
export const CONGESTION_LEVEL_CODES = ['LOW', 'MODERATE', 'HIGH', 'UNKNOWN'] as const

/** 적합도 판정 근거. `scoreDelta` 가 음수면 감점, `0` 이면 정보성이다 */
export type SuitabilityReasonItem = {
  code: string
  name: string
  /** 데이터 근거를 담은 완성 문장. FE 가 조립하지 않는다 */
  description: string
  /** **화면에 숫자로 노출하지 않는다** — 산식이 공개되지 않았다 (홈-세부명세 D8-2) */
  scoreDelta: number
}

/** 산책 위험도 판정 근거. **적합도와 달리 `scoreDelta` 가 없다** */
export type WalkSafetyReasonItem = {
  code: string
  name: string
  description: string
}

export type DailyWeatherItem = {
  date: string
  /** `MID_TERM` 이면 오전/오후 단위라 습도·바람이 없다 */
  forecastSource: CodeNameMetadata
  minTemperature: number | null
  maxTemperature: number | null
  /**
   * 하루 최고 체감온도(℃) — #253 · [PR #235](https://github.com/8llow8llowMe/hondigagae/pull/235).
   *
   * 시각별 기온·습도로 낸 열지수의 하루 **최대**라 `maxTemperature` 와 다른 시각에서
   * 나온다. **중기예보에는 시각별 데이터가 없어 null 이고, 서버가 최고기온으로 대신
   * 채우지 않는다.**
   */
  maxFeelsLikeTemperature: number | null
  maxPrecipitationProbability: number | null
  precipitationType: CodeNameMetadata | null
  skyState: CodeNameMetadata | null
  /** 중기예보에는 없어 null 이다 */
  maxWindSpeed: number | null
  /** 중기예보에는 없어 null 이다 */
  maxHumidity: number | null
  totalPrecipitationMm: number
}

export type CongestionItem = {
  level: CodeNameMetadata
  /**
   * 관광지 집중률(0~100). 등급이 `UNKNOWN` 이면 null 이다.
   * **null 은 "한산" 이 아니라 "데이터 없음" 이다.**
   */
  concentrationRate: number | null
}

/**
 * 일자별 혼잡도 — `CongestionItem` 에 날짜가 붙은 모양이다.
 *
 * **데이터가 없는 날짜도 목록에서 빠지지 않는다.** 서버가 `UNKNOWN` 으로 자리를 지켜
 * 보낸다 — 빠뜨리면 날짜 축에 구멍이 생겨 사용자가 그 날을 "한산한 날" 로 읽는다.
 */
export type DailyCongestionItem = CongestionItem & {
  /** 예측 일자 (`yyyy-MM-dd`) */
  date: string
}

/**
 * `GET /places/{placeId}/congestions` — 기간 혼잡도 (#430).
 *
 * **적합도의 `congestion`(그 날 하나)과 시간 축이 다르다.** 이쪽은 기간이고, 혼잡도 예측은
 * 30일 rolling 이라 예보(약 11일)보다 멀리 답한다 — 적합도가 `INSUFFICIENT` 로 비는
 * 날짜도 여기서는 붐빔 정도를 말할 수 있다.
 */
export type PlaceCongestionResponse = {
  /** Snowflake 라 문자열이다. `Number()` 를 거치지 않는다 */
  placeId: string
  /**
   * 조회 시작일 · 종료일. **화면의 기간 표기는 이 두 값을 쓴다** — FE 가 `days` 로
   * 계산하면 서버가 자른 기간과 어긋난다.
   */
  fromDate: string
  toDate: string
  dailyCongestions: DailyCongestionItem[]
  /**
   * 기간 중 가장 덜 붐비는 날. 규칙(`UNKNOWN` 제외 최저 집중률, 동률이면 가장 이른 날짜)은
   * BE `CongestionSnapshot.leastCrowded` **한 곳**이다 — **FE 가 다시 고르지 않는다.**
   * 같은 기간에 다른 날을 추천하게 된다.
   *
   * **`null` 이면 자리를 만들지 않는다.** 아는 날이 하나도 없다는 뜻이지 한산하다는
   * 뜻이 아니다.
   */
  leastCrowded: DailyCongestionItem | null
}

/** 실내 대안 장소. 장소명 필드가 `title` 이다 (`placeTitle` 이 아니다) */
export type AlternativePlaceItem = {
  placeId: string
  title: string
  lat: number
  lng: number
  distanceMeters: number
  petAllowanceType: CodeNameMetadata
  allowedPetSize: CodeNameMetadata
  /** 장소 유형 (#1461 BE). 장소 목록의 `contentType` 과 같은 값이다. **유형을 모르면 null** */
  contentType: CodeNameMetadata | null
  /** 원본 분류 (원천이 준 값 그대로 — `카페` 등). 없으면 null */
  sourceCategory: string | null
}

/**
 * 발효 중인 기상특보 (#158).
 *
 * **없으면 `null` 이다.** 여러 특보가 동시에 떠 있으면 서버가 **가장 무거운 것 하나만** 담는다 —
 * 판정이 그것으로 이뤄지고, 목록을 통째로 내리면 화면이 무엇을 강조할지 알 수 없다.
 *
 * **지역 단위다.** 같은 시각이면 제주의 모든 장소에 같은 특보가 뜬다. 장소별로 다를 것이라고
 * 가정하는 화면을 만들면 안 된다.
 */
export type WeatherWarningItem = {
  /**
   * 특보 종류. `TYPHOON`·`HEAVY_RAIN`·`STRONG_WIND`·`HEAT_WAVE`·`COLD_WAVE`·`HEAVY_SNOW`·
   * `TROPICAL_NIGHT`·`WIND_WAVE`·`DRY`, 그리고 못 알아본 문구는 `OTHER`("기타 특보") 다.
   *
   * **`OTHER` 를 감추지 않는다.** 원천이 코드가 아니라 문구로 주기 때문에 표기가 조금만
   * 바뀌어도 `OTHER` 가 된다 — 그때 배지를 숨기면 태풍이 떠 있는데 없다고 말하게 된다.
   */
  type: CodeNameMetadata
  /**
   * `ADVISORY`(주의보) · `WARNING`(경보) 둘뿐이다.
   *
   * **경보는 감점이 아니라 점수 0 이다** — 기상청이 위험을 경고한 단계라, 다른 조건이
   * 아무리 좋아도 점수가 남지 않는다 (`SuitabilityEvaluator`). 산책은 `DANGER` 로 끊긴다.
   */
  level: CodeNameMetadata
  /** 발효 시각. 원천이 주지 않으면 null */
  effectiveAt: string | null
}

/** `GET /places/{placeId}/suitability` */
export type PlaceSuitabilityResponse = {
  placeId: string
  placeTitle: string
  targetDate: string
  /** **null 은 0점이 아니라 "점수를 내지 않았다" 는 뜻이다.** 등급이 `INSUFFICIENT` 로 온다 */
  score: number | null
  suitabilityLevel: ScoreMetricMetadata
  /**
   * 오늘의 결론 한 문장(`오늘 가기 좋아요` 등) — **BE #1234 요청, 아직 계약에 없다.** 지도 미리보기
   * 판정 카드(#1233)가 크게 쓴다. 없거나 null 이면 등급 `name` 이 그 자리에 선다 — FE 가 등급 code 별
   * 문장을 만들지 않는다(enum 규칙). 계약 스냅샷에 들어오면 선택(`?`)을 걷는다.
   */
  headline?: string | null
  /** 점수 영향이 큰 순서다. **재정렬하지 않는다** */
  reasons: SuitabilityReasonItem[]
  /** 예보 범위 밖이면 null → 섹션을 숨긴다 */
  weather: DailyWeatherItem | null
  congestion: CongestionItem | null
  /** 비 예보일 때만 채워진다. 아니면 빈 배열 → 섹션을 숨긴다 */
  indoorAlternatives: AlternativePlaceItem[]
  petConditionApplied: boolean
  weatherApplied: boolean
  /** false 면 그 장소에 연결된 혼잡도 예측 데이터가 없다 */
  congestionApplied: boolean
  weatherProviderName: string | null
  /** 발효 중인 기상특보 (#158). 없으면 null */
  weatherWarning: WeatherWarningItem | null
}

/**
 * 추천 장소 한 곳 — `GET /places/recommendations` 의 `items[]` (#1368 · #1380).
 *
 * 근거: tour-service `PlaceRecommendationItem` **origin/develop 소스 실측** · dev 실호출(2026-10-11, 200).
 * 앞쪽 요약 필드는 장소 목록 항목(`PlaceSummary`)과, 뒤쪽 판정 필드는 적합도 응답
 * (`PlaceSuitabilityResponse`)과 **같은 뜻 · 같은 표현**이다 — 하위 조각(날씨 · 혼잡도 · 근거 ·
 * 실내 대안)은 적합도의 Item 을 그대로 쓴다. 홈 카드가 받는 모양으로 옮기는 것은
 * `lib/insight/recommendation.ts` `toRecommendationCards` 다.
 *
 * **후보는 서버가 이미 걸렀다** (`backend/docs/weather-insight-integration.md` §6-5) — 동반
 * `ALLOWED` · `PARTIALLY_ALLOWED` 만, 대표 사진 · 좌표가 있는 곳만, 점수를 낸 곳만 온다.
 */
export type PlaceRecommendationItem = {
  /** Snowflake 라 문자열이다. `Number()` 를 거치지 않는다 */
  placeId: string
  contentType: CodeNameMetadata
  title: string
  addr1: string | null
  sigunguCode: string | null
  lat: number
  lng: number
  /** 추천 후보는 사진이 있는 장소뿐이라 비지 않는다 (서버 후보 조건) */
  firstImage: string
  firstImage2: string | null
  /** 대표 사진의 이용 조건. 상세의 `cpyrhtDivCd` 와 같은 값이다. 옛 응답에는 이 칸이 없다 (#1546) */
  cpyrhtDivCd?: string | null
  /** `ALLOWED` · `PARTIALLY_ALLOWED` 만 온다. 동반 미확인(`UNKNOWN`)은 후보에서 빠졌다 */
  petAllowanceType: CodeNameMetadata
  /** 입장 가능 체중 상한(kg). 원문에 숫자가 있을 때만 온다 — null 은 "제한 없음" 이 아니라 "모름" 이다 */
  maxPetWeightKg: number | null
  /** 실내 여부. null 이면 원천에 정보가 없다 */
  indoor: boolean | null
  /**
   * 적합도 점수(0~100). **추천에 오른 장소는 점수가 있다** — 점수를 못 낸 곳(`INSUFFICIENT`)은
   * 서버가 추천하지 않는다. 그래서 적합도 응답과 달리 `null` 이 아니다.
   */
  score: number
  suitabilityLevel: ScoreMetricMetadata
  /** 결론 한 문장. 적합도 응답의 `headline` 과 같은 규칙(`SuitabilityHeadline`)이다 */
  headline: string | null
  /** 점수 영향이 큰 순서다. **재정렬하지 않는다** */
  reasons: SuitabilityReasonItem[]
  /**
   * 이 장소 격자의 그날 날씨. 스키마는 nullable 을 적지 않았지만(점수가 있으면 날씨가 있다)
   * 적합도와 같은 조각이라 **받는 쪽을 적합도와 같은 폭으로 둔다** — null 이면 섹션을 숨긴다.
   */
  weather: DailyWeatherItem | null
  /** 연결된 예측이 없으면 `level` 이 `UNKNOWN` 이다 */
  congestion: CongestionItem
  /** 비 예보이고 이 장소에 실내 공간이 없을 때만 채워진다. 아니면 빈 배열 */
  indoorAlternatives: AlternativePlaceItem[]
  petConditionApplied: boolean
  weatherApplied: boolean
  congestionApplied: boolean
}

/**
 * `GET /places/recommendations` — 오늘(그 날) 반려견과 가기 좋은 곳 (#1368 · #1380).
 *
 * 근거: tour-service `PlaceRecommendationResponse` · `PlaceInsightWebController#getRecommendations`
 * **origin/develop 소스 실측** · dev 실호출(2026-10-11 — 200, **캐시 미스 콜드 18초**, 캐시 600초).
 *
 * **순서가 곧 서버 판정이다** — 점수 desc → 동반 `ALLOWED` 먼저 → 덜 붐비는 곳 → `placeId` asc,
 * 같은 유형은 `limit` 의 절반(올림)까지 먼저 담는다(다양성). FE 가 다시 세우지 않는다.
 */
export type PlaceRecommendationResponse = {
  /** 판정 기준 일자 (`yyyy-MM-dd`) */
  targetDate: string
  /** 날씨 정보 출처 — 지역 공통이라 목록 머리에 한 번 온다 */
  weatherProviderName: string | null
  /**
   * 발효 중인 기상특보. **기준 일자가 오늘일 때만 붙고**, 없으면 null 이다. 적합도 · 산책 위험도와
   * 같은 단일 지점 특보다 (`WeatherWarningItem` 머리주석). 경보면 각 장소 점수가 0 이 된다.
   */
  weatherWarning: WeatherWarningItem | null
  /** 추천 장소. 추천할 곳이 없으면 빈 배열(200)이다 — 예보 범위 밖 날짜도 빈 배열이다 */
  items: PlaceRecommendationItem[]
}

/** `GET /places/{placeId}/walk-safety` */
export type WalkSafetyResponse = {
  placeId: string
  placeTitle: string
  /** 적합도는 **일자**(`targetDate`), 이쪽은 **시각** 기준이다 (공통명세 S3-2) */
  targetDateTime: string
  walkSafetyLevel: ScoreMetricMetadata
  reasons: WalkSafetyReasonItem[]
  /** 실측이 아니라 추정치다. 단정하는 문구를 붙이지 않는다 */
  estimatedPavementCelsius: number | null
  /**
   * **기상청 여름철 체감온도 — 등급 판정의 기준값이다** (BE `46f35e4`).
   * 폭염특보(주의보 33℃·경보 35℃)와 같은 척도라 화면의 큰 숫자 자리는 이 값이 갖는다.
   */
  feelsLikeCelsius: number | null
  /** 산식·입력·임계의 출처를 담은 **완성형 문장**이다. FE 가 다시 쓰지 않는다 */
  feelsLikeBasis: string | null
  /**
   * **참고용 NOAA 열지수 — 판정에는 쓰이지 않는다.** 예전에는 이 값이 판정 기준이었고
   * 화면도 이것을 `체감온도` 로 불렀다. 고온다습에서 기상청 체감온도보다 높게 나오는
   * 별도 지표이므로(33℃/85% 에서 48 vs 35.5) **`feelsLikeCelsius` 자리에 세우지 않는다.**
   */
  heatIndexCelsius: number | null
  /** 위 `feelsLikeBasis` 와 같이 완성형 문장이다. **판정에 쓰지 않는다는 것을 여기서 말한다** */
  heatIndexBasis: string | null
  /** 같은 날 안에 안전 구간이 없으면 null → 줄을 숨긴다 */
  saferWindowStart: string | null
  saferWindowEnd: string | null
  temperature: number | null
  humidity: number | null
  skyState: CodeNameMetadata | null
  precipitationType: CodeNameMetadata | null
  petConditionApplied: boolean
  weatherProviderName: string | null
  /** 발효 중인 기상특보 (#158). 없으면 null */
  weatherWarning: WeatherWarningItem | null
}

/**
 * 한 시각의 산책 안전 등급 (#158).
 *
 * **등급만으로 색 막대를 그리면 "왜 그 색인지" 를 말하지 못한다.** 서버가 기온과 추정
 * 노면온도를 함께 주는 이유가 그것이고, 화면도 색 옆에 숫자를 둔다 (DESIGN.md §2-3 —
 * 색만으로 정보를 전달하지 않는다).
 */
export type HourlyWalkSafetyItem = {
  /** 예보 시각. `2026-09-02T15:00:00` */
  at: string
  walkSafetyLevel: ScoreMetricMetadata
  temperature: number
  /**
   * **추정치다.** 기온에 일사와 시간대를 더해 계산한 값이고 실측이 아니다 —
   * 단정하는 문구를 붙이지 않는다 (장소 상세의 `estimatedPavementCelsius` 와 같은 규칙).
   */
  estimatedPavementCelsius: number
  /** 원천에 없는 시각은 null */
  precipitationProbability: number | null
}

/**
 * `GET /insights/walk-times` — 오늘의 산책 골든타임 (#158).
 *
 * **장소 산책 위험도와 답하는 질문이 다르다.** 저쪽은 "지금 나가도 되나"(`targetDateTime`
 * 한 시점)이고 이쪽은 "오늘 언제 나가야 하나"다. 판정 규칙은 같다.
 *
 * **곡선이 비는 이유가 하나가 아니다** — `forecastCoverage` 참고 (#262).
 *
 * **`goldenStart` 가 null 인 날이 정상 응답이다.** 남은 시간이 전부 위험 등급이거나 특보
 * 경보가 발효 중이면 서버가 추천을 내지 않는다 — 아무 구간이나 골라 주면 사용자가 그것을
 * **허락으로 읽기** 때문이다. 화면도 같은 태도를 지켜 대체 구간을 지어내지 않는다.
 */
export type WalkTimesResponse = {
  /** 기준 시각. 이 시각 이후만 담긴다 */
  from: string
  /** 오늘 남은 예보 시각만. **비어 있을 수 있다** (늦은 밤) */
  hourly: HourlyWalkSafetyItem[]
  /**
   * 곡선이 빈 이유 ([#262](https://github.com/8llow8llowMe/hondigagae/issues/262)).
   *
   * **"예보가 없다" 에 성질이 다른 것들이 섞여 있다.** 서버 `ForecastCoverage` 는 넷을
   * 가른다 — `AVAILABLE`(곡선 있음) · `DAY_ENDED`(그 날짜 예보 시간대가 지남, **정상**이고
   * 자정 이후 다시 채워진다) · `OUT_OF_RANGE`(아직 안 온 날짜) · `UNAVAILABLE`(**목록 자체를
   * 못 받았다 — 이것만 장애다**).
   *
   * 이 화면은 늘 오늘을 묻지만 **코드를 좁혀 타이핑하지 않는다.** 서버가 하나를 더 내면
   * 화면이 그 값을 모른 채 렌더해야 하고, 그게 이 저장소가 metadata 를 그대로 그리는 이유다.
   *
   * **`null` 을 허용한다** — 스키마에 `required` 가 없고, 이 필드는 나중에 생겼다.
   */
  forecastCoverage: CodeNameMetadata | null
  /** 추천할 구간이 없으면 null. `goldenEnd`·`goldenLevel` 과 항상 함께 움직인다 */
  goldenStart: string | null
  goldenEnd: string | null
  goldenLevel: ScoreMetricMetadata | null
  /**
   * 구간을 줬는지, 안 줬다면 **왜** ([#270](https://github.com/8llow8llowMe/hondigagae/issues/270)).
   *
   * **`goldenStart: null` 에 성질이 다른 셋이 섞여 있었다.** 그것 하나로는 이유를 고를 수
   * 없어 화면이 셋 중 하나의 문구를 나머지에도 썼다 — 풍랑경보 날 곡선에는 저녁 안전
   * 구간이 초록으로 그려져 있는데 "남은 시간이 모두 위험 등급이에요" 가 나갔다.
   *
   * `AVAILABLE` · `SUPPRESSED_BY_WARNING`(경보라 보류 — **곡선이 좋아도 이 값**) ·
   * `ALL_HOURS_RISKY`(전부 위험 — **이때만 그 문구가 참이다**) · `NO_FORECAST`(예보 없음,
   * 왜 없는지는 `forecastCoverage` 가 답한다).
   *
   * **판정 순서를 화면이 다시 짜지 않는다.** 서버 `GoldenWindowStatus.of` 가
   * 예보 → 경보 → 구간 순으로 정하고, 호출부마다 `if` 를 세우면 한쪽만 고쳐져 같은
   * 상태에 다른 문구가 나간다.
   *
   * **`null` 을 허용한다** — 나중에 생긴 필드다. 그때는 예전 세 갈래로 떨어진다.
   */
  goldenWindowStatus: CodeNameMetadata | null
  /** 경보면 골든타임을 주지 않는다 */
  weatherWarning: WeatherWarningItem | null
  petConditionApplied: boolean
}

/**
 * 한 권역의 날씨와 점수 (#158).
 *
 * **예보를 못 받은 권역도 목록에 남는다.** 그때 `weatherScore` 가 null 이고 `reasons` 에
 * 그 사실이 담긴다 — 목록에서 지우면 사용자는 그 권역이 조회되지 않았다는 것조차 모른 채
 * "비교 대상이 넷" 이라고 읽는다. **0 점이 아니라 판단 근거가 없는 것이다.**
 */
export type RegionWeatherItem = {
  /** `NORTH`(제주시권) · `SOUTH`(서귀포권) · `EAST`(동부권) · `WEST`(서부권) · `HALLA`(한라산권) */
  region: CodeNameMetadata
  /**
   * 날씨만으로 매긴 점수(0~100). null 이면 예보를 못 받아 판정하지 않았다.
   *
   * **장소 적합도 점수가 아니다.** 같은 날씨 규칙을 쓰지만 장소·혼잡도 항목이 없어
   * "이 권역이 나가기 좋은가" 이지 "이 장소가 갈 만한가" 가 아니다.
   */
  weatherScore: number | null
  /** 예보가 없으면 null */
  skyState: CodeNameMetadata | null
  precipitationType: CodeNameMetadata | null
  maxPrecipitationProbability: number | null
  minTemperature: number | null
  maxTemperature: number | null
  /** 중기예보 기반 날짜는 null */
  maxWindSpeed: number | null
  /** 판정 근거. 데이터 사실만 담는다 */
  reasons: SuitabilityReasonItem[]
}

/**
 * `GET /insights/regional-weather` — 제주 권역 날씨 비교 (#158).
 *
 * **한라산이 섬을 기후로 갈라 놓는다는 것이 이 기능의 전제다.** 같은 시각에 북부는 비가 오고
 * 남부는 개어 있는 일이 흔해, "제주 날씨" 를 한 값으로 말하면 그 차이가 통째로 사라진다.
 *
 * **`recommendedRegion` 이 null 인 경우가 둘이다.** ① 어느 권역도 예보를 못 받았다
 * ② **특보 경보가 발효 중이다** — 적합도는 0점, 산책은 위험이라고 말하는 같은 서비스가
 * 여기서만 "여기 가세요" 라고 하면 안 된다. 그때도 **비교표는 그대로 보여 준다**(여전히 정보다).
 */
export type RegionalWeatherResponse = {
  date: string
  /** 다섯 권역. 예보를 못 받은 권역도 점수 없이 남는다 */
  regions: RegionWeatherItem[]
  /** 판정할 수 있는 권역이 없으면 null */
  recommendedRegion: CodeNameMetadata | null
  /** 추천 이유. 그 권역의 판정 근거를 그대로 옮긴 **문장 배열**이다 (객체가 아니다) */
  recommendationReasons: string[]
  weatherWarning: WeatherWarningItem | null
}

/**
 * 판정에 반영할 반려견 조건.
 *
 * **`petId` 를 보내는 것이 아니다.** 백엔드가 속성을 개별 쿼리 파라미터로 받는다
 * (`PlaceInsightWebController`). 공개 API 라 서버가 반려견을 조회할 수 없기 때문이다.
 */
export type PetCondition = {
  petSizeType: string | null
  heatSensitive: boolean
  coldSensitive: boolean
  noiseSensitive: boolean
  activityLevel: string | null
  breed: string | null
  /**
   * 사회성 (`LOW` · `MEDIUM` · `HIGH`) — **적합도만 읽는다** (#430 · BE #425).
   *
   * 혼잡 `HIGH` 인 날 `LOW` 인 아이의 감점이 커지고 근거 문장이 함께 내려온다. 산책
   * 위험도 · 골든타임 · 권역 비교는 **혼잡을 보지 않아** 서버가 이 파라미터를 받지 않는다
   * (dev Swagger 실측: `petSociality` 를 선언하는 경로는 `suitability` 하나뿐이다).
   */
  petSociality: string | null
}
