# 장소 데이터 최신화 가이드

> 장소 데이터가 낡으면 서비스가 거짓말을 한다. 없어진 식당으로 안내하고, 문 닫은 병원을
> 응급 상황에 추천한다. 무엇을 얼마나 자주, 어떻게 갱신할지 정한 문서다.
> 소스별 성격은 `place-data-integration.md`, 배치 실행은 `deploy-guide.md` 참고.

## 1. 소스별 갱신 성격

| 소스 | 변경 속도 | 자동 수집 | 폐업·해제 발생 | 주기 |
| --- | --- | --- | --- | --- |
| 식약처 동반출입 음식점 | **빠름** — 제도 시행 5개월에 전국 2,610곳 | 가능 (POST) | **있음** (등록 철회) | **주 1회** |
| 관광정보 GW (TourAPI) | 느림 | 가능 (API) | 있음 | 주 1회 |
| 문화정보원 문화시설 | 느림 (파일 부정기 갱신) | 가능 (포털 파일 URL, 키 불필요) | 있음 | 월 1회 점검 |
| 제주올레 코스현황 | 느림 (파일 부정기 갱신) | 가능 (포털 파일 URL, 키 불필요) | 거의 없음 | 주 1회 점검, 같으면 건너뜀 |
| VWorld 지오코더 | — | 배치 중 호출 | — | — |

장소 원천과 올레 CSV 모두 자동 수집이 된다. 갈리는 것은 **무엇을 키로 갱신을 감지하느냐**다 —
식약처와 TourAPI 는 매번 전량을 다시 받아 upsert 로 덮지만, 문화정보원·올레는 파일 하나라
"바뀌었는지"를 먼저 판정하는 편이 훨씬 싸다.

### 문화정보원 파일이 갱신됐는지 아는 법 (#379)

**포털 상세 페이지의 다운로드 버튼을 따라간다.** `https://www.data.go.kr/data/15111389/fileData.do` 의
버튼 인자로 티켓을 받아 파일 주소를 만든다. 로그인도 인증키도 없이 200 으로 CSV 를 준다. 올레와 같은
경로이고 코드도 하나다(`DataGoKrFileLocator`, 5절 "포털 파일 주소").

처음에는 페이지 JSON-LD 의 `DataDownload.contentUrl` 을 읽었다(#379). 포털이 그 항목을 없애 #1581 에서 바꿨다.
공개된 오픈 API 는 아니다 — 끊길 수 있다는 전제로 실패 처리를 아래 5절에 적어 둔다.

갱신 판정 키는 `import_source_snapshot` 테이블에 남긴다.

| 키 | 쓰임 |
| --- | --- |
| `file_id` (`atchFileId`) | **주 키.** 제공기관이 새 파일을 올리면 바뀐다. 상세 페이지만 보고 알 수 있어 30MB 를 받기 전에 판정한다 |
| `content_length` | **보조 키.** 실제로 받은 바이트 수. `atchFileId` 규칙이 장기적으로 유지된다는 보장이 없어 함께 남긴다 |
| `source_modified_max` | 교차 확인용. CSV `최종작성일` 컬럼의 최대값. 사람이 "언제 판본인가"를 되짚을 때 본다 |

판정은 두 단계다. 상세 페이지에서 `atchFileId` 만 확인해 직전과 같으면 **내려받지 않고** 끝내고,
받은 뒤에는 바이트 수까지 맞춰 한 번 더 본다. 다르면 적재하고 새 스냅샷을 남긴다.

**건너뛴 실행도 `place_import_last_success_timestamp` 를 갱신한다.** 원천을 실제로 확인해
최신임을 안 것이므로 성공이다. 갱신하지 않으면 파일이 몇 달 안 바뀌는 정상 상황에서 14일 경보가
울리고, 아무 문제 없이 울리는 경보는 곧 무시당한다 (`observability-guide.md`).

파서를 고쳐 같은 파일을 다시 적재해야 하면 `forceImport=true` 를 준다. 올레도 같다 — 예: #960(종점 좌표) ·
#987(소요시간 표기 정규화)은 코드만 바뀌고 포털 파일은 그대로라, 배포 뒤 `olleCourseImportJob forceImport=true` 를 1회 돌린다.

```bash
--spring.batch.job.name=cultureFacilityImportJob sido=제주특별자치도 forceImport=true runAt=<ISO 시각>
```

스냅샷 테이블 DDL 은 `service/batch-service/src/main/resources/db/import-source-snapshot-mysql.sql`
하나가 정본이다. local·dev·test 는 `spring.sql.init` 이 기동 시 적용하고, prod 는 런북으로 사람이
적용한다 (`deploy-guide.md`).

## 2. 사라진 것을 지우지 못하던 결함 — 해소됨

**(구현 완료)** 아래 설계대로 들어갔다. `DelistProcessor` + `DelistGuard`, 파사드 세 곳 연결.

한때 모든 적재가 upsert 뿐이라 DELETE 가 없었다.

식약처에서 등록을 철회한 식당, 문화정보원 파일에서 빠진 시설은 한 번 들어오면 **영원히 남는다.**
`place`에 `synced_at`은 있지만 그 값을 읽어 판단하는 코드가 없다. 조회에서 제외하는 장치도
`merged_into_id`(중복 병합) 하나뿐이라 이 경우를 덮지 못한다.

등록 철회가 실제로 일어나는 원천이라 방치할 수 없다. 폐업한 식당을 "동반 가능 확인됨"으로
안내하는 것은 검증되지 않은 후보를 보여주는 것보다 나쁘다.

### 해법: `synced_at` 기반 delisting

```
1. 배치 시작 시각을 runStartedAt 으로 고정한다
2. 이번 원천에 있던 행만 synced_at = runStartedAt 으로 upsert 한다
3. 실행 후: source = ? AND synced_at < runStartedAt  →  이번 원천에서 사라진 행
4. 그 행에 delisted_at 을 찍는다. 조회는 delisted_at IS NULL 만 본다
```

**DELETE 하지 않고 표시만 하는 이유가 셋이다.**

- 사용자의 일정(`plan_item`)이 그 장소를 참조하고 있다. 지우면 남의 여행 계획이 깨진다
- 원천의 일시적 오류로 대량 소실될 수 있다. 되돌릴 수 있어야 한다
- 다시 등록되는 경우가 있다. `delisted_at`을 NULL 로 되돌리면 그만이다

### 안전장치: 급감 가드 (필수)

**delisting 은 잘못 돌면 데이터를 통째로 날린다.** 식약처 다운로드 경로는 비공식이라
빈 파일이나 오류 페이지가 올 수 있고, 그대로 delisting 을 돌리면 102곳이 전부 사라진다.

```
이번 실행 건수 < 직전 성공 실행 건수 × 0.7  →  delisting 을 건너뛰고 경고 로그
```

임계치 30%는 원천 특성에 맞춘 값이다. 식약처는 등록이 늘기만 하는 국면이라 감소 자체가
이상 신호고, 문화정보원은 파일이 통째로 바뀌므로 소폭 감소는 정상이다. 원천별로 따로 둔다.

또 하나 — **원천을 못 읽으면 delisting 을 아예 시작하지 않는다.** 적재 0건과 "원천이 빈 목록"은
구분해야 한다. 전자는 실패이고 후자만 delisting 대상이다.

## 3. 지오코딩 재호출 최소화

지금은 실행할 때마다 102건을 전부 다시 지오코딩한다. VWorld 한도가 하루 40,000건이라
지금은 문제가 없지만, 전국 2,610곳으로 넓히면 매주 2,610번을 헛되이 부른다.

**주소가 바뀌지 않은 행은 건너뛴다.** `source_key`는 시설명+주소 해시이므로 주소가 바뀌면
`source_key`도 바뀐다. 즉 **이미 좌표를 가진 `source_key`가 DB 에 있으면 그 좌표를 재사용**하면
된다. 새 `source_key`만 지오코딩한다.

주소 변경 없이 이전한 업소는 옛 좌표를 유지하게 되는데, 그런 경우는 이름·주소 중 하나가
바뀌므로 새 행으로 들어온다. 실질적 문제가 되지 않는다.

## 4. 갱신 주기와 실행

**스케줄러가 직접 부르는 잡은 셋이다.**

| 잡 | 주기 | 실행 시각 | 근거 |
| --- | --- | --- | --- |
| `placeDataPipelineJob` | 주 1회 | **월 03:00 KST** | 적재 3종 → 병합 → 이미지 백필을 순서대로 잇는다(#377). 새벽이라 공공 API 쿼터 경쟁이 적다 |
| `olleCourseImportJob` | 주 1회 | **월 05:00 KST** | 제주올레 CSV 를 포털에서 받고 갱신됐을 때만 적재한다(#441). `walk_course` 테이블이라 장소 파이프라인 밖에 있다 |
| `congestionImportJob` | 일 1회 | **매일 06:00 KST** | 30일 rolling 원천. 주기가 달라 파이프라인 밖에 있다. 파이프라인이 길어져도 겹치지 않게 떨어뜨렸다 |

파이프라인 안 자식 잡들의 주기는 부모를 따른다. 단독 실행할 때 참고할 성격만 적는다.

| 자식 잡 | 성격 |
| --- | --- |
| `placeImportJob` | TourAPI. 목록은 변경이 느리지만 **장소당 상세 호출이 붙어 쿼터가 빠듯하다** — 운영시간 상한 300콜이 먼저, 남은 예산으로 이미지가 돌다 한도에서 멈춘다 (#361) |
| `cultureFacilityImportJob` | 포털에서 내려받고 갱신됐을 때만 적재(#379). 원천 파일 자체는 월 1회쯤 바뀐다 |
| `petRestaurantImportJob` | 등록이 계속 느는 원천이라 가장 자주 갱신할 값어치가 있다 |
| `placeMergeJob` | 모든 원천이 들어온 상태에서 한 번 판정 (#363) |
| `placeImageBackfillJob` | 흡수된 행은 대상에서 빠지므로 병합 뒤가 맞다 |
| `petTourImportJob` | 반려동물 동반 조건(`place_pet_info`). 쿼터가 KorService2 와 따로라 앞 단계와 다투지 않는다. 절차·확인은 §10 (#877) |

순서가 중요하다. **중복 병합은 모든 적재가 끝난 뒤 한 번만 돌아야 한다.** 병합은
`placeMergeJob` 으로 독립됐다(#363) — 예전처럼 각 적재 파사드가 자기 적재 뒤에 부르면
아직 다른 원천이 들어오지 않은 중간 상태를 기준으로 판정한다. **적재 잡을 단독으로 돌렸으면
이 잡을 이어 돌린다.** 그러지 않으면 중복이 목록에 그대로 남는다.

이 순서는 이제 `placeDataPipelineJob` 이 코드로 보장한다(#377) — 적재 3종 → 병합 → 이미지 백필을
한 flow job 으로 이어 붙였으므로 사람이 다섯 줄을 차례로 치다 한 줄을 빠뜨릴 여지가 없다.
주기가 다른 `congestionImportJob` 만 파이프라인 밖에 남아 따로 돈다.

`olleCourseImportJob`(#383, #441)은 장소 파이프라인에 넣지 않는다. 적재 대상이 `place` 가 아니라
`walk_course` 테이블이라 병합·delisting 어디에도 걸리지 않는다. 문화정보원과 같이 포털에서
CSV 를 받고 `atchFileId`+바이트 수로 갱신을 감지한다(5절 "포털 파일 주소"). 스케줄만 따로 월 05:00 에 둔다.

### 스케줄러 — batch-service 프로세스 안 Quartz (#378)

주기 실행은 배포 호스트 cron 이 아니라 **batch-service 프로세스 안 Quartz** 가 맡는다
(`domainlayer/schedule/adapter/in/scheduler`). 컨테이너가 `restart: unless-stopped` 로 상시 떠
있으므로, 그 프로세스가 스스로 시각을 지키면 스케줄이 배포 단위와 함께 움직인다 — 어느 호스트의
crontab 에 무엇이 걸려 있는지가 저장소 밖에 흩어지지 않고, 컨테이너를 옮겨도 따라간다.

| 항목 | 값 |
| --- | --- |
| `placeDataPipelineJob` | `0 0 3 ? * MON` — 월 03:00 KST |
| `olleCourseImportJob` | `0 0 5 ? * MON` — 월 05:00 KST |
| `congestionImportJob` | `0 0 6 * * ?` — 매일 06:00 KST |
| 스위치 | `batch.schedule.enabled` (`BATCH_SCHEDULE_ENABLED`). **dev 기본 true, local·CI·prod 기본 false** |
| 잡 스토어 | 메모리. 인스턴스가 하나고 트리거가 코드에 있어 영속할 상태가 없다 — tour 스키마에 `QRTZ_*` 를 더하지 않는다 |
| 스레드 | 1개. 파이프라인과 혼잡도가 절대 동시에 돌지 않는다 (JobKey 가 달라 `@DisallowConcurrentExecution` 만으로는 안 막힌다). **전부 데몬**이다 — `SchedulerFactoryBean` 은 auto-startup 과 무관하게 스레드를 만들어서, non-daemon 이면 수동 실행 JVM 이 잡을 끝내고도 죽지 않는다 |
| misfire | `FireAndProceed`. 재기동으로 발화를 놓쳤으면 늦게라도 한 번 돌고 다음 주기로 간다 — 주 1회 잡을 건너뛰면 데이터가 한 주 더 낡는다 |

**수동 실행 JVM 에서는 트리거가 등록되지 않고 스케줄러도 시작되지 않는다.** 조건은
`batch.schedule.enabled=true` **그리고** `spring.batch.job.enabled=false` 둘 다이고, `docker exec` 로
잡 하나만 돌리려 띄운 두 번째 JVM 은 후자가 true 라 걸린다. 스케줄러 시작(`auto-startup`)도 같은
조건에 묶여 있다 — `application.yml` 은 고정 false 이고, 조건을 통과한 컨텍스트에서만
`SchedulerFactoryBeanCustomizer` 가 true 로 되돌린다.

판정은 SpEL(`@ConditionalOnExpression`)이 아니라 `@ConditionalOnProperty` 조합
(`ScheduleEnabledCondition`)이다. SpEL 조건식은 값을 치환한 **문자열을 파싱**하므로 값이 불리언
리터럴이 아니면(빈 문자열·`yes`·`1`) 기동 자체가 죽는다. compose 의 `${VAR:-}` 는 변수를 부재가
아니라 **빈 문자열**로 만들기 때문에 이것은 가상의 사고가 아니다. 그래서 compose 는 dev/prod
서비스별로 `BATCH_SCHEDULE_ENABLED` 에 실제 값(`true`/`false`)을 준다. **`true` 가 아닌 값은 전부
꺼짐**으로 본다 — 스위치 오타로 배치 컨테이너가 crash-loop 에 빠지는 것보다 낫다.

**실행 중 가드.** 발화 시각에 겹치면 안 되는 잡이 돌고 있으면 이번 주기를 건너뛰고
`schedule fire skipped ...` 를 WARN 으로 남긴다. 판정 근거는 Quartz 상태가 아니라 **배치 메타데이터**다
— 수동으로 띄운 두 번째 JVM 의 실행은 Quartz 가 모르기 때문이다. 장소 파이프라인과 혼잡도는
둘 다 **place 를 건드리는 잡 7개 전부**(파이프라인·자식 다섯·혼잡도)를 본다. 혼잡도까지 같은
목록인 이유는, 사람이 자식 잡 하나만 단독으로 돌리는 중에도 장소가 반쯤 들어온 상태가 되어
혼잡도가 UNMATCHED 를 대량으로 남기기 때문이다. 올레는 `walk_course` 만 건드리므로 자기 자신만
본다.
단 **6시간을 넘긴 STARTED 실행은 무시한다.** OOM 으로 죽은 JVM 이 남긴 행 하나에 스케줄이 영원히
막히는 쪽이 더 나쁘다 — 대신 `abandoned running execution ignored ...` 를 ERROR 로 남겨 사람이
그 행을 정리하게 한다.

**`runAt`.** 발화 시각을 `Asia/Seoul` 초 단위로 자른 `2026-09-14T03:00:00` 꼴을 잡의 증분
JobParameter 로 넘긴다. 시간대를 트리거가 직접 못박는 이유는 `-Duser.timezone` 이 배포 환경변수
(`TIME_ZONE`)라 그 값 하나로 03:00 이 다른 나라 새벽이 될 수 있기 때문이다.

발화 자체는 `batch_schedule_fire_total{job,result}` 와
`batch_schedule_last_fire_timestamp{job}` 로 드러난다 (`observability-guide.md`).

## 5. 실패했을 때

원천 하나가 실패해도 나머지는 계속 간다. 잡이 분리돼 있고 재실행이 멱등이라 가능하다.

| 실패 | 동작 | 사용자 영향 |
| --- | --- | --- |
| 식약처 경로 404 | 잡 실패, 기존 데이터 유지, delisting 없음 | 없음 (데이터가 낡을 뿐) |
| VWorld 키 만료 | 잡 실패 (`GEOCODING_KEY_MISSING`) | 없음 |
| 일부 주소 지오코딩 실패 | 그 행만 제외하고 계속. 건수·업소명 로그 | 몇 곳이 빠짐 |
| 문화정보원 포털 페이지/다운로드 실패 | **로컬 우회 파일로 적재**하고 계속. `culture facility source fallback=local` WARN. 스냅샷에는 **우회 행**(`file_id='LOCAL_FALLBACK'`)을 남긴다 — 포털이 되살아난 첫 실행이 반드시 다시 적재한다 (#887). 지표 `result=fallback` 으로 드러난다 | 없음 |
| 받은 파일이 CSV 가 아님 (점검 안내 HTML 등) | 위와 같음 (`CULTURE_DOWNLOAD_INVALID` → 우회) | 없음 |
| 전송이 끊겨 파일이 잘림 | `Content-Length` 와 실제 바이트 수를 대조해 거부. 위와 같이 우회 | 없음 |
| 스냅샷 테이블 조회 실패 (미생성 등) | "모른다"로 접고 그냥 내려받아 적재. `culture facility snapshot unavailable` WARN | 없음 (30MB 를 한 번 더 받을 뿐) |
| 스냅샷 기록 실패 (테이블 없음 등) | 적재는 끝났지만 기록 INSERT 가 예외를 올려 **잡이 FAILED** 다 (삼키지 않는다). 우회였다면 우회 행이 없으므로, 포털 복귀 첫 실행이 `skipped=true` 로 끝나면 그 잡만 `forceImport=true` 1회 | 없음 (적재된 값은 남는다) |
| 포털도 막히고 로컬 우회 파일도 없음 | 잡 실패 (`CULTURE_CSV_NOT_FOUND`) | 없음 |
| 올레 포털 페이지·다운로드 티켓·CSV 어느 단계든 실패 (`SOURCE_PAGE_FAILED` 받기 실패 · `SOURCE_PAGE_INVALID` 버튼/티켓 이상 · `SOURCE_CIRCUIT_OPEN` · `DOWNLOAD_*`) | **로컬 우회 파일로 적재**하고 계속. `olle course source fallback=local` WARN + 완료 로그 `fallback=true`. 스냅샷에는 **우회 행**을 남긴다 (#887). 지표 `walk_course_import_rows{result="fallback"}` 으로 드러난다 (#876) | 없음 (데이터가 낡을 뿐) |
| 올레 포털도 막히고 로컬 우회 파일도 없음 | 잡 실패 (`CSV_NOT_FOUND`) | 없음 |

공통 원칙은 **낡은 데이터가 빈 데이터보다 낫다**는 것이다. 실패 시 기존 값을 지우지 않는다.

**다만 우회가 오래 이어지는 것은 조용한 고장이다.** 우회 적재도 행이 들어오니
`last_success` 는 갱신되고, 그러면 스크레이핑이 몇 주째 끊겨 있어도 신선도 경보가 침묵한다.
그래서 파사드가 매 실행 `place_import_rows{source="CULTURE_PORTAL",result="fallback"}` 에
1/0 을 쓴다 — 1 이면 경고다 (`observability-guide.md`).

**전송이 끊긴 파일을 걸러 내는 이유**는 스냅샷 때문이다. 30MB 중 5MB 만 받아도 스트리밍은
정상 종료로 보이고, 잘린 본문은 1MB 하한도 첫 줄 `시설명` 검사도 통과한다. 그대로 적재하면
잘린 판본이 스냅샷으로 굳고 **다음 실행부터 같은 `atchFileId` 로 영구 SKIP** 된다. 그래서
헤더 `Content-Length` 가 있으면 디스크에 쓰인 바이트 수와 정확히 같을 때만 통과시킨다.

### 우회 적재가 남기는 것 — 우회 행 (#887)

우회 적재는 **포털 스냅샷이 아니라 우회 행을 남긴다.** 문화정보원·올레 둘 다 같다. 판정 규칙은
`SourceFileSnapshotRule` 한 곳에 있고 두 잡이 같이 쓴다.

| 컬럼 | 우회 행의 값 |
| --- | --- |
| `file_id` | `LOCAL_FALLBACK` (포털 `atchFileId` 는 `FILE_…` 형식이라 겹치지 않는다) |
| `content_length` | `0` (포털에서 받은 바이트가 없다. 컬럼이 `NOT NULL` 이라 0 을 쓴다) |
| `file_name` | 우회 파일 이름 (`pet_culture.csv` · `olle_course.csv`) |
| `source_modified_max` · `imported_count` · `run_started_at` | 포털 행과 같은 뜻 — 적재한 행에서 낸다 |

**직전 행이 우회 행이면 어떤 포털 파일과도 "같은 파일" 이 아니다.** 그래서 포털이 되살아난 첫 실행은
파일이 그대로여도 받아서 적재하고(`… previous import was fallback. reimporting portal file` INFO), 그 적재가
남긴 포털 행부터 다시 건너뛰기가 돈다.

| 직전 행 | 이번 실행 | 결과 |
| --- | --- | --- |
| 포털 (`FILE_A`) | 포털 `FILE_A` | 건너뜀 (`skipped=true`) |
| 포털 (`FILE_A`) | 포털 막힘 | 우회 적재 → 우회 행 |
| 우회 행 | 포털 `FILE_A` (그대로) | **적재** → 포털 행 `FILE_A` |
| 우회 행 | 포털 막힘 | 우회 적재 → 우회 행 |

왜 이렇게 됐나. 예전에는 우회 적재가 **아무 행도 남기지 않았다.** 우회 파일이 포털에 지금 올라와 있는
것과 같다는 보장이 없으니 포털 판본처럼 기록하면 안 된다는 판단은 맞았는데, 그러면 스냅샷이
**마지막 포털 적재분**을 가리킨다. 포털이 되살아나고 파일이 그때와 같으면 복귀 첫 실행이 `sameFileAs`
로 곧바로 건너뛰어 DB 에 우회 파일의 값이 남았다 — 우회 파일이 포털 판본보다 낡았으면 제공기관이 새 파일을
올릴 때까지, 로그는 `skipped=true` 라 조용히. 그 틈을 "복귀 때 `forceImport=true` 1회" 라는 운영 절차로
덮었는데, 사람이 기억해야 하는 절차라 코드로 없앴다. **이제 복귀 뒤 `forceImport` 는 필요 없다.**

스키마는 바꾸지 않았다 — 기존 컬럼에 마커 값을 싣는다. prod DDL 이 런북 적용이라 컬럼을 늘리는 비용이 크다.

남는 틈. 우회 적재가 **도중에 실패하면**(행 일부만 upsert 된 채 예외) 우회 행이 남지 않는다 — 스냅샷은
마지막 포털 적재분을 가리킨 채 DB 일부만 우회 값으로 바뀌었을 수 있다. 이 경우는 잡 실패로 드러난다.
그 뒤 첫 포털 실행이 `skipped=true` 로 끝났다면 그 잡만 `forceImport=true` 로 한 번 돌린다.
우회 적재는 끝났는데 **우회 행 기록 INSERT 가 실패한 경우**(테이블 없음·DB 순단)도 같다 — 잡은 FAILED 로 드러나고
우회 행은 없으니 같은 절차를 따른다. 또 문화정보원 우회 파일에서 **장소가 0건이고 긴급 시설만 적재되면** 우회 행을
남기지 않는다(`imported > 0` 일 때만 기록). 우회 파일이 장소 없이 동물병원·약국만 담을 일은 드물어 그대로 둔다.

확인 쿼리 — 최신 행이 `LOCAL_FALLBACK` 이면 지금 DB 에는 우회 파일 값이 들어 있고, 다음 포털 실행이 다시 적재한다.

```sql
SELECT source, area_code, file_id, file_name, content_length, source_modified_max, imported_count, created_at
  FROM import_source_snapshot
 WHERE source IN ('CULTURE_PORTAL', 'OLLE_COURSE')
 ORDER BY created_at DESC, id DESC
 LIMIT 10;
```

### 스냅샷 `file_name` — 포털 헤더의 UTF-8 바이트를 되읽는다 (#888)

포털(`fileDownload.do`)은 `filename*` 없이 plain `filename="…"` 에 **UTF-8 바이트를 그대로** 싣는다(2026-09-29
응답 헤더 원문 hex `…66696c656e616d653d22 eca09ceca3bced8ab9…` = `filename="제주특…`). HTTP 클라이언트는 헤더를
ISO-8859-1 로 읽으므로 바이트 하나가 글자 하나가 되어 `ì ì£¼í¹ë³…` 로 저장됐다. 문화정보원·올레 둘 다다.

규칙은 `ContentDispositionFileName` 한 곳이다(batch-service `global.support`, 두 어댑터 공용). `filename*`(RFC 5987)이
있으면 그것을 우선하고, plain `filename` 은 **모든 글자가 U+00FF 이하이고 그 latin1 바이트가 UTF-8 로 엄격 디코딩될 때만**
UTF-8 로 되읽는다. 아니면 받은 그대로 둔다 — 진짜 latin1 이름(`café`)이나 이미 올바른 유니코드 이름을 망치지 않는다.

**#888 이전 행은 표시만 깨져 있고 판정에 영향이 없다 — 재적재는 필요 없다.** `import_source_snapshot` 은 append-only
라 옛 행은 깨진 채 남지만, "같은 파일인가" 판정(`SourceFileSnapshotRule.sameFile`)은 `file_id`·`content_length` 만 본다.
`file_name` 은 사람이 판본을 알아보는 기록용이다. 다음 포털 적재가 남기는 행부터 이름이 바로 나온다.

### 포털 파일 주소 — JSON-LD 를 버리고 다운로드 버튼 경로로 갈아탔다 (#876 올레 · #1581 문화정보원)

두 원천이 `DataGoKrFileLocator` 하나를 같이 쓴다. 올레가 먼저 끊겨 #876 에서 바꿨고, 문화정보원은 #1581 에서 합쳤다.

**문화정보원(#1581).** 2026-12-28 페이지의 JSON-LD 는 정상 JSON 이지만 `distribution` 이 없다. 운영은 우회 파일도 없어
`cultureFacilityImportJob` 이 2026-11-03 부터 매주 `PLACE_IMPORT_018` 로 실패했고, dev 는 우회 파일로 돌았다. 버튼 경로가 주는
`atchFileId`(`FILE_000000003214426`)와 크기(30,633,222바이트)는 옛 경로로 적재한 값과 같아 스냅샷 키가 이어진다. 우회 행이
마지막인 환경은 배포 뒤 첫 실행이 같은 파일을 한 번 다시 적재하고, 그다음부터 건너뛴다.

아래는 올레를 바꿀 때의 기록이다.

2026-09-21 dev 재적재에서 `olleCourseImportJob` 이 포털 파싱에 실패해 **로컬 우회 파일로 돌았다.**

```text
olle course source fallback=local reason=DataDownload contentUrl 없음 (jsonLdBlocks=0)
```

일시적 장애가 아니었다. 옛 어댑터는 상세 페이지의 JSON-LD `DataDownload.contentUrl` 을 읽었는데,
그 경로가 두 번 연달아 다른 이유로 막혔다.

| 실측일 | JSON-LD | 옛 어댑터 |
| --- | --- | --- |
| 2026-09-21 | 블록 **0개** (`fn_fileDataDown(...)` 버튼만 있음) | `DataDownload` 0개 → 우회 |
| 2026-09-23 | 블록 1개, `contentUrl` 도 있음. 그런데 **JSON 으로 읽히지 않는다** — 제공기관이 쓴 `description` 에 이스케이프 안 된 따옴표(`""…""`)가 들어 있다 | 블록을 통째로 건너뜀 → `DataDownload` 0개 → 우회 |

제공기관 설명 문구 한 줄에 원천이 끊기는 경로라 **버튼이 하는 요청을 그대로 따라 하도록** 바꿨다.
경로는 브라우저 스크립트(`script_fileDetail.js` · `script_cmmFunction.js`)를 읽고 실제로 불러 확정했다
(`data-api-analysis.md` 10절).

```text
GET  /data/15043496/fileData.do                  → onclick="fn_fileDataDown('15043496','uddi:…','','1','1')"
POST /tcs/dss/selectFileDataDownload.do          → {"status":true,"atchFileId":"FILE_…","fileDetailSn":"1",…}
GET  /cmm/cmm/fileDownload.do?atchFileId=…&fileDetailSn=1 → CSV (CP949)
```

**스냅샷 키는 바꾸지 않았다 — 여전히 `atchFileId` + 바이트 수다.** 티켓이 돌려주는 `atchFileId`
(`FILE_000000007665534`)가 09-23 JSON-LD `contentUrl` 에 박힌 값과 같다 — 옛 경로가 뽑던 바로 그
식별자다. `uddi:` 상세 PK 는 파일 단위가 아니라 데이터셋 상세 단위라 파일이 바뀌어도 같을 수 있어
비교 키로 부적합하다. 키가 이어지므로 기존 스냅샷이 그대로 비교 기준으로 쓰인다.

#876 배포 때는 우회로 돌던 동안 스냅샷이 **마지막 포털 적재분**을 가리키고 있어(그때는 우회 적재가 행을
남기지 않았다) 배포 직후 `forceImport=true` 1회를 운영 절차로 두었다. 포털 → 우회 → 포털로 돌아온 날
파일이 안 바뀌었으면 우회 데이터가 남는 같은 틈이 앞으로도 생길 수 있었는데, **#887 에서 우회 행으로 닫았다**
(위 "우회 적재가 남기는 것"). 이제 복귀 뒤 `forceImport` 절차는 없다.

단, #887 배포 **전에** 우회로 적재된 환경은 우회 행이 없다 — 그 상태에서 포털이 살아나면 옛 동작대로
건너뛴다. 배포 전 마지막 실행의 완료 로그가 `fallback=true` 였다면(게이지는 재기동하면 사라지므로 로그로 본다)
그 잡만 한 번 `forceImport=true` 로 돌린다. 배포 뒤 우회가 한 번이라도 돌면 우회 행이 남아 이 절차는 필요 없어진다.

**우회는 이제 지표로 드러난다.** 파사드가 매 실행 `walk_course_import_rows{source="OLLE",result="fallback"}`
에 1/0 을 쓴다 (`observability-guide.md`). 문화정보원의 `place_import_rows{result="fallback"}` 과 같은
모양이지만 따로 둔다 — `place_import_rows` 는 장소 마스터 기준이다.

남는 것.

- 우회 파일(`OLLE_COURSE_CSV_PATH`, 기본 `data/olle_course.csv`)은 **저장소에 없다.** 배포 호스트의
  `BATCH_DATA_DIR` 에 사람이 둔 파일이라, 그것이 언제 판본인지 저장소만 봐서는 알 수 없다. 포털
  경로가 되살아났으니 평소에는 읽히지 않지만, 우회 게이지가 1 이 되면 그 파일이 낡았을 수 있음을 함께 의심한다.
- `check-limit.json`(다운로드 횟수 제한 → 캡차) 은 부르지 않는다. 주 1회 한 파일이라 제한에 걸릴 일이 없고,
  걸리면 `fileDownload.do` 가 CSV 가 아닌 것을 줄 텐데 그것은 첫 줄 `코스별` 검사가 거른다(→ 우회).
- 버튼 경로도 포털이 화면을 바꾸면 끊긴다. 두 원천이 같은 코드를 쓰므로 **함께 끊긴다.** 우회 파일이 있으면
  `result="fallback"` 게이지가, 없으면 잡 실패와 `last_success` 정체가 알려 준다 (`observability-guide.md`).

## 6. 갱신 상태를 드러내기

배치가 조용히 실패하면 아무도 모른 채 데이터가 몇 주씩 낡는다. 두 곳에서 드러낸다.

**로그·메트릭** (`observability-guide.md` 연계)

```
place_import_rows{source="MFDS", result="upserted|delisted|geocode_failed"}
place_import_last_success_timestamp{source="MFDS"}
```

`last_success_timestamp`가 기준 주기의 2배를 넘으면 경보. 실패 알림보다 이쪽이 중요하다 —
잡이 아예 안 돌기 시작한 경우는 실패 로그조차 남지 않는다.

**API 응답**

장소 상세 응답에 `syncedAt`을 실어 "이 정보는 언제 기준"인지 화면이 보여줄 수 있게 한다.
운영시간처럼 자주 바뀌는 값은 특히 필요하다.

## 7. 작업 순서

1. ~~`place` / `emergency_facility` 에 `delisted_at` 추가, 조회에서 제외~~ — 완료.
   상세 조회만 예외로 계속 응답한다(기존 일정 보호), 응답에 `delisted` 플래그
2. ~~적재 잡에 `runStartedAt` 기반 delisting 스텝 + 급감 가드~~ — 완료.
   TourAPI 는 부분 실행(contentType 지정) 시 delist 를 건너뛴다
3. 지오코딩 재사용 (`source_key`로 기존 좌표 조회)
4. ~~병합을 독립 잡으로 분리~~ — 완료(#363). `placeMergeJob` 을 적재 잡들 뒤에 이어 돌린다
5. ~~스케줄 등록 (cron 또는 scheduler 어댑터)~~ — 완료(#378, 프로세스 안 Quartz).
   dev 만 켜져 있다. prod 전환은 dev 관찰 뒤 결정
6. ~~배치 메트릭 노출~~ — 완료 (`observability-guide.md` 배치 지표 절).
   `last_success` 경보 등록은 Prometheus rule 작업으로 남아 있다

1~2 가 없으면 데이터가 한 방향으로만 늘어난다. 나머지보다 먼저 해야 한다.

## 8. 잘못 적재된 값을 되돌릴 때 — `indoor` / `outdoor` (#753)

관광 API 적재가 `indoor` / `outdoor` 에 리터럴 `false` 를 박고 있었다. 원천이 실내외를 말해 주지
않는데 "실외다"로 단정한 것이다. 코드는 고쳤지만(**모르는 값은 INSERT 컬럼에서 뺀다**)
**이미 적재된 행은 그대로 `false` 로 남아 있다.** 적재 잡이 UPDATE 절에서 이 컬럼을 건드리지
않으므로(병합이 채운 값을 지우지 않기 위해서다) **재적재해도 저절로 고쳐지지 않는다.**

### 왜 되돌려야 하나

- `place.indoor = false` 인 행은 비 오는 날 실내 대안 조회(`indoor=true` 필터)에서 **근거 없이
  배제**된다. 실제로 실내인 문화시설·쇼핑도 마찬가지다.
- 병합의 `COALESCE(survivor.indoor, absorbed.indoor)` 가 survivor 값이 NULL 이 아니라
  **영구 no-op** 이었다. 되돌려 NULL 로 두어야 문화정보원이 아는 실내외가 비로소 옮겨 온다.
- AI 일정 생성의 LLM 프롬프트가 이 값을 문장으로 싣는다 — `PlaceCandidate.indoorText()` 는
  null 을 `"실내외 정보없음"` 으로 내는데, `false` 가 박혀 있어 **모델에게 "실외"라고 말하고**
  있었다. 되돌리면 모르는 것을 모른다고 말하게 된다.

**소비처는 전부 NULL 의미로 이미 맞춰져 있었다 — 깨진 것은 쓰는 쪽 하나였다.**
tour-service 조회(`PlaceCustomRepositoryImpl.commonFilters`: *"indoor 가 null 인 장소는 어느 쪽으로도
잡히지 않는다 — 정보 없음과 실외는 다르다"*), ai-service 프롬프트(위), FE(`lib/place/indoor.ts` —
*"`false`(야외)로 단정하지도 않는다"*, #112) 가 모두 3항 논리로 쓰고 있다. **그래서 이 수정에
따라붙는 FE 변경은 없다.** 화면은 지금까지 잘못된 입력을 정직하게 렌더하고 있었을 뿐이다.

### 되돌린 뒤 달라지는 것

| 조회 | 전 | 후 |
|------|----|----|
| `indoor=true` (비 오는 날 실내 대안) | TOUR_API 장소 **전부 배제** | 병합이 실내로 채운 장소가 **들어온다** |
| `indoor=false` | TOUR_API 장소 **전부 포함**(근거 없음) | 실외로 **확인된** 장소만 |
| 필터 없음 | 변화 없음 | 변화 없음 |

`indoor=false` 결과가 줄어드는 것은 회귀가 아니라 **근거 없는 포함이 빠지는 것**이다.

### 절차

```sql
-- 1) 영향 범위를 먼저 센다 (읽기 전용)
SELECT COUNT(*) FROM place
 WHERE source = 'TOUR_API' AND (indoor IS NOT NULL OR outdoor IS NOT NULL);

-- 1-1) 이미 병합된 쌍이 있는지도 센다 — 3) 이 필요한지를 가른다 (읽기 전용)
SELECT COUNT(*) FROM place WHERE merged_into_id IS NOT NULL;

-- 2) 되돌린다
UPDATE place
   SET indoor = NULL, outdoor = NULL
 WHERE source = 'TOUR_API';

-- 3) 이미 병합된 쌍의 값을 옮긴다 ★ placeMergeJob 재실행으로는 안 된다 (아래 설명)
UPDATE place survivor
  JOIN place absorbed ON absorbed.merged_into_id = survivor.id
   SET survivor.indoor  = COALESCE(survivor.indoor,  absorbed.indoor),
       survivor.outdoor = COALESCE(survivor.outdoor, absorbed.outdoor),
       survivor.updated_at = NOW()
 WHERE survivor.source = 'TOUR_API';

-- 4) 아직 병합되지 않은 쌍은 placeMergeJob 이 처리한다 (§7-4). 3) 과 함께 돌린다
```

> ⚠ **3) 을 `placeMergeJob` 재실행으로 대신할 수 없다.** 병합 후보 조회가
> `merged_into_id IS NULL` 로 거르기 때문에(`JdbcPlaceMergeAdapter.SELECT_CANDIDATES_SQL`)
> **이미 병합된 문화정보원 행은 다시 후보가 되지 않는다.** 2) 로 survivor 를 NULL 로 되돌려도
> 잡을 다시 돌리는 것만으로는 값이 옮겨 오지 않는다. 1-1) 이 0이면 3) 은 건너뛰어도 된다.
>
> 같은 이유로 **병합은 1회성 복사다** — 나중에 문화정보원 CSV 가 실내외를 정정해도 survivor
> 에는 반영되지 않는다. 별도 이슈로 다룬다.

- **`source = 'TOUR_API'` 로 반드시 한정한다.** 문화정보원(`CULTURE_PORTAL`) 행은 이 컬럼을
  원천에서 실제로 받아 오므로 같이 지우면 아는 값을 잃는다.
- **`#726` 재적재보다 먼저 한다.** 재적재는 약 1,200행을 새로 넣는데, 코드 수정이 먼저 배포돼
  있으면 새 행은 처음부터 NULL 로 들어온다. 순서가 뒤집히면 잘못된 값이 2배로 늘고 사후
  UPDATE 범위만 커진다.
- prod 는 §1 과 같이 **런북으로 사람이 적용**한다. dev 에서 1)·2)·3) 을 돌려 건수와 병합 결과를
  확인한 뒤 옮긴다.

### 확인 — **단계마다 기대값이 다르다**

`indoor = false` 는 이 절차 안에서 **두 가지를 뜻한다.** 적재가 박아 둔 **근거 없는 `false`** 와,
문화정보원이 실제로 "실외" 라고 말해 3) 이 옮겨 온 **근거 있는 `false`** 는 값이 같고 의미가 다르다.
그래서 같은 쿼리가 2) 직후에는 0 이어야 하고 3) 뒤에는 0 이 아니어도 정상이다 — **단계를 적지 않은
확인 쿼리는 성공을 실패로 읽게 만든다** (2026-09-21 dev 재적재에서 실제로 겪었다).

**2) 직후** — 근거 없는 `false` 는 하나도 남으면 안 된다.

```sql
SELECT COUNT(*) FROM place WHERE source = 'TOUR_API' AND indoor = false;   -- 0 이어야 한다
```

**3) 뒤** — 문화정보원이 "실외" 라고 말한 만큼은 `false` 로 돌아온다. **0 이 정답이 아니다.**

```sql
-- 얼마나 돌아왔는지 (dev 2026-09-21 실측: 86)
SELECT COUNT(*) FROM place WHERE source = 'TOUR_API' AND indoor = false;

-- 돌아온 false 가 전부 '근거 있는' 것인지 — 이 쿼리가 0 이어야 한다.
-- 흡수된 행에 false 가 없는데 survivor 만 false 면 2) 가 덜 돌았거나 그 뒤에 다시 박힌 것이다
SELECT COUNT(*)
  FROM place survivor
 WHERE survivor.source = 'TOUR_API'
   AND survivor.indoor = false
   AND NOT EXISTS (SELECT 1 FROM place absorbed
                    WHERE absorbed.merged_into_id = survivor.id AND absorbed.indoor = false);

-- 병합이 옮겨 온 값이 생겼는지 (실내·실외를 합쳐서 본다)
SELECT COUNT(*) FROM place WHERE source = 'TOUR_API' AND indoor IS NOT NULL;  -- 0 보다 커야 한다
```

마지막 쿼리가 계속 0 이면 **먼저 3) 을 돌렸는지 확인한다.** 잡 재실행만으로는 이미 병합된 쌍의
값이 옮겨 오지 않는다(위 경고). 3) 까지 돌렸는데도 0 이면 그때 병합 후보가 안 잡히는지를 본다
(`place-data-integration.md` §4).

> **확인은 SQL 로 한다.** 장소 검색은 Redis 캐시를 TTL 로 갈아타고(기본 300초,
> `place.search-cache-seconds`) 캐시 키에 `indoor` 가 들어간다. 백필 직후 API 로 보면 최대 5분간
> 옛 결과가 온다 — 그걸 실패로 오진하지 않는다.

## 9. 병합이 옮긴 값을 재적재가 지울 때 — `tel` (#763)

§8 의 `indoor` 와 **같은 구조인데 증상이 다르다.** 병합은 survivor(관광 API 행)의 `tel` 이 비었을
때만 흡수되는 문화정보원 행의 번호를 옮기는데(`COALESCE(survivor.tel, absorbed.tel)`), 관광 API
재적재가 `tel = VALUES(tel)` 로 무조건 덮고 있었다. **원천이 번호를 안 주는 장소는 그 값이 NULL 이라,
옮겨 온 번호가 다음 `placeImportJob` 에서 사라진다.**

- `indoor` 는 **영구 no-op** 이었다 — 병합이 한 번도 성공하지 못했다.
- `tel` 은 **적재 주기마다 깜빡인다** — 병합 직후에는 값이 있으니 그때 확인하면 정상으로 보인다.
  그래서 더 잡기 어렵다.

**코드는 `tel = COALESCE(VALUES(tel), tel)` 로 고쳤다** — 원천이 줄 때만 덮는다. `indoor` 처럼
컬럼을 빼지 않은 이유는 **관광 API 가 이 값을 실제로 소유하기 때문**이다. 대신 원천이 번호를
**지운** 것은 따라가지 못하고 옛 번호가 남는다. 병합이 옮긴 번호와 구분할 수 없어서다.

### 이미 사라진 값은 코드 수정으로 돌아오지 않는다

§8 과 같은 이유다 — 병합 후보 조회가 `merged_into_id IS NULL` 로 걸러 **이미 병합된 쌍은 다시
후보가 되지 않는다.** `placeMergeJob` 을 다시 돌려도 그 쌍의 `tel` 은 채워지지 않는다.

```sql
-- 1) 영향 범위를 먼저 센다 (읽기 전용)
SELECT COUNT(*) AS lost
  FROM place survivor
  JOIN place absorbed ON absorbed.merged_into_id = survivor.id
 WHERE survivor.source = 'TOUR_API'
   AND survivor.tel IS NULL
   AND absorbed.tel IS NOT NULL;

-- 2) 옮겨 온 번호를 되살린다 ★ placeMergeJob 재실행으로는 안 된다
UPDATE place survivor
  JOIN place absorbed ON absorbed.merged_into_id = survivor.id
   SET survivor.tel = COALESCE(survivor.tel, absorbed.tel),
       survivor.updated_at = NOW()
 WHERE survivor.source = 'TOUR_API';
```

> **dev 실측 (2026-09-21)**: 병합 쌍 54건 **전부**가 이 상태였다 — 흡수된 행에는 번호가 있고
> survivor 는 NULL 이다. 즉 이 결함은 가정이 아니라 이미 일어난 일이고, 한 번도 남아 있지 못했다.

**순서는 §8 과 같다** — 코드 수정이 먼저 배포돼 있어야 한다. 아니면 다음 적재가 2) 의 결과를
다시 지운다.

### 병합은 1회성 스냅샷이다 — 그대로 둔다

`MERGE_FIELDS_SQL` 은 `markMerged` 직전 **1회만** 돌고, 그 뒤로는 후보에서 빠진다. 그래서
문화정보원 CSV 가 나중에 실내외를 정정해도 **survivor 는 옛 값을 계속 들고 있다.**

주기적 재동기화도, 조회 시 survivor+absorbed 합성도 하지 않기로 했다 — 전자는 "원천 정정" 과
"사람이 고친 값" 을 구분할 수단이 없어 사람 손을 덮을 수 있고, 후자는 tour-service 의 모든 조회
경로에 조인을 하나 더 얹는다. **정정이 필요해지면 위와 같은 일회성 `UPDATE JOIN` 이 그 자리를
메운다.** 이 성질은 `JdbcPlaceMergeAdapter.MERGE_FIELDS_SQL` javadoc 에도 적어 두었다.

**동반 가능 여부 · 크기 제한 · `pet_available` 은 예외다** — 병합이 옮기지 않고, §10 재계산 스텝이 흡수 행을 근거로
매 실행 다시 계산한다(#886). 원천 값만의 함수라 사람이 고친 값을 덮을 걱정이 없는 칸이다.

### 다음에 같은 결함이 생기지 않게

병합이 채우는 컬럼과 각 원천 UPSERT 의 UPDATE 절이 겹치는지는 **더 이상 사람이 기억하지 않는다** —
`JdbcPlaceBulkAdapterSqlTest` 가 두 SQL 을 실제로 파싱해 대조한다. 병합에 컬럼을 하나 더하면서
적재 쪽을 안 보면 그 테스트가 먼저 빨개진다.

## 10. 반려동물 동반 조건 — `petTourImportJob` (#877 · #886)

`place_pet_info` 를 채우고, 이어서 TourAPI 장소의 `place.pet_allowance_type` · `allowed_pet_size` · `pet_available` 을 다시 계산한다.
장소 상세의 `petInfo` 가 이 테이블에서 오고, 목록 필터 · 적합도 · AI 후보가 place 의 두 칸을 본다.
파이프라인의 마지막 자식이라 주 1회 자동으로 돌고, 단독 실행도 된다.

### 무엇을 얼마나 부르나 (2026-09-23 실측)

| 단계 | 호출 | 제주 실측 |
| --- | --- | --- |
| `petTourSyncList2` (`lDongRegnCd=50`) | 1콜 (1,000행 한 페이지) | **336건** — 노출(`showflag=1`) 330 · 내림(`0`) 6 |
| `detailPetTour2` | 노출 ∩ place 마스터, 장소당 1콜 | ≤ 330 (상한 `PET_TOUR_MAX_CALLS_PER_RUN`, 기본 350) |

- **쿼터는 KorService2 와 따로다.** 공공데이터포털은 활용신청한 API 마다 일 1,000건을 센다.
  `placeImportJob` 의 704 와 겹치지 않으므로 한 실행 `1 + 330 = 331` 콜로 **매 실행 전량을 돈다.**
  상한 350 은 원천이 갑자기 불어났을 때(전국 10,152건이 오는 경우 등)의 천장이다.
- **지역은 `lDongRegnCd` 로 묻는다.** `areaCode=39` 로 물으면 목록 23건 · 동기화 31건뿐이다 (#726 과 같은 함정).
- 2,099곳 전부에 상세를 부르지 않는다. 동반 정보가 없는 곳은 `items=""` 로 오므로(실측 1839477) 부르는 만큼 버린다.

### 무엇을 쓰고 무엇을 지우나

- **원문 아홉 칸은 그대로** 적재한다. NOT NULL 가공 세 칸(`allowance_scope` · `allowed_pet_size` ·
  `leash_required`)은 `PetFieldParser` 의 기존 규칙으로만 채운다 — 모르면 `UNKNOWN` / `false`.
- 적재 스텝은 `place` 행을 건드리지 않는다. `place` 의 두 칸은 아래 재계산 스텝이 쓴다.
- **지우는 것은 원천이 `showflag=0` 으로 내렸다고 말한 contentId 뿐이다.** 목록에 없다는 이유로는
  지우지 않는다 — 부재는 지역 키 오류나 부분 응답에서도 생긴다. 그래서 건수 가드(`ImportVolumeGuard`)가
  필요 없다: 목록이 줄면 부르는 수가 줄 뿐 지워지는 행은 없고, 불어나도 place 마스터와의 교집합과 상한이
  호출 수를 묶는다.
- 상세가 비어 오거나 실패한 곳은 **이미 행이 있으면** `synced_at` 만 민다. 행이 없으면 만들지 않는다 —
  빈 행은 장소 상세에 "동반 정보 있음" 으로 읽힌다.

### place 의 동반 가능 여부 · 크기 제한 · `pet_available` — 재계산 스텝 (#886)

`petTourImportJob` 은 적재 스텝 뒤에, `placeMergeJob` 은 병합 스텝 뒤에 **같은 스텝** `placePetAllowanceReflectStep`
을 돈다. 파이프라인에서는 두 번 돌지만(병합 → … → 반려동물) 근거 읽기 한 번 + 바뀐 행만 갱신이라 싸고,
둘 중 한 잡만 손으로 돌려도 반영된다.

- **대상은 TourAPI 노출 행뿐이다** (`source='TOUR_API' AND merged_into_id IS NULL AND delisted_at IS NULL`).
  문화정보원 · 식약처 노출 행은 자기 적재가 두 칸을 소유한다 — 건드리지 않는다.
- **보정이 이긴다** (#1434, `services/batch-service.md` "장소 보정"). 보정 파일(`place-overrides.yml`)에 `petAllowanceType` 이 적힌 행은
  읽은 근거에서 **프로세서가 걸러 낸다** — 세 칸을 쓰지 않고 본 시설 후보도 되지 않는다. 판정은 보정 스텝과 같은 `PlaceOverride.appliesTo`
  (id 와 정확한 제목)다. 제목이 다른 항목은 보정 스텝이 건너뛰므로 재계산도 빼지 않는다 — 둘 다 받지 못한 채 굳는 행이 없다. SQL 에서
  빼지 않는 것은 MySQL 콜레이션(대소문자 · 뒤 공백 무시)과 `String.equals` 가 갈라지지 않게 하기 위해서다. 보정 파일이 깨졌으면 이 스텝도
  `PLACE_IMPORT_024` 로 실패한다 — 깨진 파일로 보정된 행을 원천 값으로 되돌리는 것보다 낫다.
- **근거 셋** — `place_pet_info`(`allowance_scope` FULL_AREA → ALLOWED, PARTIAL · OUTDOOR_ONLY → PARTIALLY_ALLOWED),
  이 행으로 **흡수된 행**(`merged_into_id = 이 행`, delisted 아닌 것)의 값, 그리고 하위 시설이면 **본 시설의 결과 중 제한**
  (아래 "하위 시설", #1340). UNKNOWN 은 근거가 아니다.
- **결과는 가장 제한적인 값** — NOT_ALLOWED > PARTIALLY_ALLOWED > ALLOWED, SMALL_ONLY > SMALL_MEDIUM > ALL.
  근거가 없으면 UNKNOWN. `place_pet_info` 가 없는 곳을 NOT_ALLOWED 로 만들지 않는다.
- **하위 시설은 본 시설의 제한을 받는다** (#1340). 문화정보원 행은 TourAPI 행 **하나에만** 흡수되므로, 본 시설이 흡수 행으로
  받은 "야외만" 이 같은 곳의 매장 행에는 닿지 않았다 — `생각하는 정원`(125445)은 PARTIALLY_ALLOWED 인데 28m 옆
  `생각하는 정원[면세점(TAX REFUND SHOP)]`(4054291, 쇼핑)은 자기 근거 FULL_AREA 뿐이라 ALLOWED 로 보였다. 그래서 두 단계로 계산한다.
  1. 모든 대상 행을 자기 근거(동반 정보 · 흡수 행)로 계산한다.
  2. 하위 시설 행은 본 시설의 1단계 결과가 PARTIALLY_ALLOWED · NOT_ALLOWED 일 때 그것을 근거로 더해 동반 구분을 다시 고른다.
     본 시설 후보가 여럿이면 모두 본다(가장 제한적인 값). 자기 근거가 없는 하위 시설도 받는다 — `생각하는정원(청원)`
     (2907434, 58m)은 UNKNOWN → PARTIALLY_ALLOWED.
  - **하위 시설 판정**(`PlaceIdentityPolicy.isSubFacilityOf`) — 본 시설 이름에는 `(` · `[` 가 없고 하위 시설 이름에는 있으며,
    수식어를 걷은 정규화 이름(`PlaceNameMatcher.normalize`)이 같고, **100m**(`SUB_FACILITY_RADIUS_M`) 안이다. prod 실측 쌍 4개가
    모두 0~58m 였다. 둘 다 수식어가 없으면 같은 이름의 두 행(병합이 볼 일)이고, 둘 다 있으면 형제 하위 시설이라 서로 물려주지 않는다.
    좌표 없는 행은 판정하지 않는다. 대상은 위와 같은 TourAPI 노출 행끼리다.
  - **방향은 본 시설 → 하위 시설 하나뿐**이고 **근거가 있는 구분은 좁히기만 한다.** 하위 시설이 더 제한적이어도 본 시설은 그대로다. 본 시설이
    UNKNOWN 이면 영향이 없고, **본 시설의 ALLOWED 도 물려주지 않는다** — 근거 없는 실내 매장이 본 시설 덕에 "동반 가능" 으로
    보이면 같은 오해가 반대 경로로 생긴다. 1단계 결과만 물려주므로 상속이 이어지지 않는다.
  - **동반 구분만 물려준다.** 크기 제한(`allowed_pet_size`)과 `place_pet_info` 의 제한 문구는 하위 시설 자기 근거 그대로다 —
    본 시설의 크기 제한이 매장에도 맞는다는 근거가 없다(범위 최소화).
  - **한계.** 괄호가 시설이 아니라 지역 표기(`관덕정(제주)` 꼴)여도 100m 안에 같은 이름의 본 시설이 있으면 하위 시설로 본다 —
    거리로만 거른다. 이름 정규화는 SQL 이 아니라 Java 가 한다(병합 판정과 같은 구현, MySQL 정규식과 동작이 다르다).
  - **근거 없는 하위 시설은 `pet_available` 이 true 가 된다.** UNKNOWN → PARTIALLY_ALLOWED 라 아래 규칙대로 `pet_available` 도
    false → true 다. 그래서 `실내 = true` 인 하위 시설이면 비 오는 날 실내 대안 · `PARTIALLY_ALLOWED` 필터에 새로 나올 수 있다.
    본 시설이 "야외만" 이면 실내 매장은 실제로 동반이 안 되는 곳일 수 있으므로, 구분은 맞지만 실내 대안으로는 느슨하다.
    prod 기준 해당 행은 `생각하는정원(청원)` 하나이고 `indoor` 가 비어 있어 실내 대안에는 나오지 않는다. 본 시설 제한 범위
    (야외만 등)를 실내 대안 판정에 넣는 것은 이 절 범위 밖이다.
  - **본 시설이 다른 이름의 행에 흡수되면** 그 제한은 하위 시설에 닿지 않는다 — 본 시설 후보는 살아 있는 행에서만 고른다.
  - **상세의 원문은 구분과 다를 수 있다.** 장소 상세 `petInfo` 는 `place_pet_info` 원문을 그대로 내므로 면세점은 여전히 "전 구역" 으로
    보이고, 동반 구분만 PARTIALLY_ALLOWED 가 된다. 본 시설 125445 가 이미 그런 모양(원문 FULL_AREA · 구분 PARTIALLY_ALLOWED)이다.
- **`pet_available` 은 결과 동반 구분을 따른다** — ALLOWED · PARTIALLY_ALLOWED 면 true, NOT_ALLOWED · UNKNOWN 이면 false.
  TourAPI 적재가 이 칸을 INSERT 리터럴 false 로만 넣어서, 비 오는 날 실내 대안(`petAvailable = true`)이 동반이 확인된
  TourAPI 장소를 고르지 못하고 상세에 `petAvailable=false` 와 `ALLOWED` 가 함께 나가던 것을 맞춘다.
- **매 실행 처음부터 다시 계산한다.** 입력이 같으면 두 번째 실행은 0행을 갱신하고, 동반 정보가 지워지거나 흡수 행이
  delist 되면 값이 UNKNOWN 쪽으로 돌아간다. 급변 가드는 없다 — 입력이 이미 가드를 거친 두 테이블이다.
  보정한 행(지금 다이소 9곳)은 위 규칙대로 대상에서 빠져 `changed` 에 잡히지 않고, 뒤따르는 `placeOverrideStep` 도 쓸 것이 없다 —
  두 스텝이 서로 되돌리지 않는다. 그 행의 `allowed_pet_size` 는 보정이 쓴다 — 동반 구분을 `UNKNOWN` · `NOT_ALLOWED` 로 보정하면
  `UNKNOWN` 이다(그대로 두면 이력의 `ALL` 이 남아 `allowedPetSize=ALL` 필터에 잡힌다). 손으로 UPDATE 한 값은 살아남지 못한다 —
  고칠 값은 보정 파일에 근거와 함께 적는다.
- **재적재 · 재병합이 결과를 지우지 않는다.** TourAPI upsert 는 세 칸을 INSERT 리터럴로만 쓰고 UPDATE 절에 두지 않으며,
  병합은 세 칸을 옮기지 않는다(`JdbcPlaceBulkAdapterSqlTest` 가 둘 다 고정). 병합이 예전에 하던
  `allowed_pet_size` 채우기(survivor 가 UNKNOWN 일 때만)는 재계산이 흡수 행을 근거로 쓰므로 걷었다.

완료 로그(재계산 뒤 대상 전체의 분포와 이번에 바뀐 행 수):
`pet allowance reflected. targets=…, changed=…, ALLOWED=…, PARTIALLY_ALLOWED=…, NOT_ALLOWED=…, UNKNOWN=…, sizeRestricted=…, inherited=…, overridden=…`.
`overridden` 은 동반 구분 보정이 걸려 걸러 낸 행 수다(#1434). `targets` 는 걸러 낸 뒤의 수다.
`inherited` 는 본 시설의 제한을 받아 자기 근거만의 값보다 좁아진 하위 시설 수다(#1340) — 매 실행 다시 판정하므로 두 번째 실행에서도
같은 값이고, 그때 `changed` 는 0 이다. 그런 행마다 한 줄씩 `pet allowance inherited from parent facility. placeId=…, parentIds=[…],
own=…, inherited=…` 도 남는다.

**코드 수정이 dev/prod 값에 반영되는 시점** — 이 스텝이 다음에 돌 때다. dev 는 스케줄러가 켜져 있어 다음 월요일 03:00 KST
`placeDataPipelineJob` 이 두 번(병합 뒤 · 반려동물 뒤) 돌린다. **prod 는 `BATCH_SCHEDULE_ENABLED` 기본 false 라(compose `:-false`) 켜 두지 않았다면 저절로 돌지 않는다.**
기다리지 않으려면 `placeMergeJob` 을 손으로 돌린다 — 공공 API 를 부르지 않고(병합은 DB 만 본다, 이미 병합된 행은 후보에서 빠져 멱등)
마지막 단계로 이 스텝을 돈다. `petTourImportJob` 도 같은 스텝을 돌지만 동반여행 API 를 330콜 부른다.

```powershell
java -jar $jar `
  --spring.main.web-application-type=none `
  --spring.batch.job.enabled=true `
  --spring.batch.job.name=placeMergeJob `
  areaCode=39 runAt=$runAt
```

2026-09-28 dev 모의(설계 명세 §1, 같은 규칙의 SQL)로는 ALLOWED 342 · PARTIALLY_ALLOWED 39 · NOT_ALLOWED 29 ·
UNKNOWN 1,685 가 나와야 한다. 모의는 흡수 행의 `delisted_at` 을 거르지 않았으므로 실제 값이 조금 작을 수 있다.

### 단독 실행

```powershell
java -jar $jar `
  --spring.main.web-application-type=none `
  --spring.batch.job.enabled=true `
  --spring.batch.job.name=petTourImportJob `
  areaCode=39 runAt=$runAt
```

완료 로그 한 줄에 전부 있다:
`pet tour import finished. areaCode=39, syncPages=1, shown=330, withdrawn=6, removed=…, targets=…, upserted=…, emptyInfo=…, failedPlaces=…`.
`shown - targets` 는 원천에는 있는데 place 마스터에 없는(또는 병합·delisted) contentId 수다.

### 확인 SQL

```sql
-- 채워진 장소 수 (노출 중인 TourAPI 장소 기준)
SELECT COUNT(*) pet_info_rows
  FROM place p JOIN place_pet_info ppi ON ppi.place_id = p.id
 WHERE p.source = 'TOUR_API' AND p.delisted_at IS NULL AND p.merged_into_id IS NULL;

-- 가공 세 칸의 분포 — UNKNOWN 이 대부분이면 원문 분포가 바뀐 것이다
SELECT allowance_scope, allowed_pet_size, leash_required, COUNT(*)
  FROM place_pet_info GROUP BY allowance_scope, allowed_pet_size, leash_required ORDER BY 4 DESC;

-- 마지막 적재 시각
SELECT MIN(synced_at), MAX(synced_at) FROM place_pet_info;

-- 재계산 결과 — TourAPI 노출 행의 동반 가능 여부 · 크기 제한 분포 (#886). 완료 로그의 분포와 같아야 한다
SELECT pet_allowance_type, allowed_pet_size, pet_available, COUNT(*)
  FROM place
 WHERE source = 'TOUR_API' AND merged_into_id IS NULL AND delisted_at IS NULL
 GROUP BY pet_allowance_type, allowed_pet_size, pet_available ORDER BY 4 DESC;

-- 하위 시설 상속 확인 (#1340) — 생각하는 정원 세 행이 모두 PARTIALLY_ALLOWED 여야 한다
SELECT id, title, pet_allowance_type, allowed_pet_size, pet_available
  FROM place WHERE id IN (125445, 4054291, 2907434);

-- 근거가 있는데 UNKNOWN 으로 남은 행 — 0 이어야 한다 (재계산이 안 돌았거나 규칙이 어긋난 것이다)
SELECT COUNT(*) unreflected
  FROM place p JOIN place_pet_info ppi ON ppi.place_id = p.id
 WHERE p.source = 'TOUR_API' AND p.merged_into_id IS NULL AND p.delisted_at IS NULL
   AND ppi.allowance_scope <> 'UNKNOWN' AND p.pet_allowance_type = 'UNKNOWN';
```

## 11. 개요에 유형 표기가 실려 있을 때 — `overview` (#1216)

문화정보원 CSV 의 `기본 정보_장소설명` 은 설명문이 아니라 "유형 표기[, 이용 메모…]" 다
(`place-data-integration.md` §2 컬럼 매핑). 그대로 싣던 동안 장소 상세에 `관광지` · `공원` 한 낱말이 떴고,
병합이 관광 API 장소의 빈 개요까지 그 낱말로 채웠다. **코드는 표기를 버리고 메모만 싣도록 고쳤다**
(`CultureDescriptionParser`). 원본 기준 제주 여행 장소 230행 중 메모가 남는 것은 21행(`악천후 시 휴장`,
`13세 이상 입장 가능` …)이고 209행은 `NULL` 이 된다.

이미 적재된 값은 코드 배포만으로 바뀌지 않는다. 이유는 두 가지다.

- 파일이 그대로라 다음 실행이 `atchFileId` 비교로 **건너뛴다**(§1). `forceImport=true` 가 필요하다.
- 관광 API 행에 옮겨 간 값은 §8 · §9 와 같은 이유로 **`placeMergeJob` 재실행으로 고쳐지지 않는다.**

### 절차

```sql
-- 1) 영향 범위를 먼저 센다 (읽기 전용). 배포 전에 세어 두면 4) 와 비교된다
SELECT COUNT(*) FROM place
 WHERE overview IN ('관광지', '공원', '애견 동반 펜션', '펜션', '애견카페', '박물관', '미술관', '문예회관');
SELECT COUNT(*) FROM place WHERE source = 'TOUR_API' AND overview IS NOT NULL;
```

2) 코드를 배포한 뒤 문화정보원 잡을 **한 번** 강제로 다시 돌린다. 문화정보원 행의 `overview` 가 메모 또는 `NULL` 로 바뀐다.

```
--spring.batch.job.name=cultureFacilityImportJob sido=제주특별자치도 forceImport=true runAt=<ISO 시각>
```

```sql
-- 3) 이미 병합된 쌍 — 관광 API 행의 개요를 비우고 흡수 행의 고친 값으로 다시 옮긴다
--    ★ 2) 뒤에 돌린다. 앞에 돌리면 흡수 행의 옛 낱말을 다시 옮겨 온다
UPDATE place SET overview = NULL, updated_at = NOW()
 WHERE source = 'TOUR_API' AND overview IS NOT NULL;

UPDATE place survivor
  JOIN place absorbed ON absorbed.merged_into_id = survivor.id
   SET survivor.overview = COALESCE(survivor.overview, absorbed.overview),
       survivor.updated_at = NOW()
 WHERE survivor.source = 'TOUR_API';
```

- **관광 API 행의 `overview` 를 통째로 비워도 되는 근거** — 관광 API 적재(`JdbcPlaceBulkAdapter.UPSERT_SQL`)는
  이 컬럼을 쓰지 않는다(개요를 수집하지 않는다, `place-data-integration.md` §4). 그래서 관광 API 행의 값은
  전부 병합이 옮긴 것이다. 관광 API 개요를 수집하게 되거나 사람이 개요를 고치는 경로가 생기면 이 절차는
  그대로 쓸 수 없다.
- `source_category`(`여행지` 등)는 되돌리지 않는다. 흡수 행의 실제 분류이고, `sourceCategory=카페` 검색
  (AI 일정의 카페 후보, #1170)이 이 값으로 관광 API 카페를 찾는다.
- prod 는 §8 과 같이 **런북으로 사람이 적용**한다. dev 에서 1)~4) 를 돌려 건수를 확인한 뒤 옮긴다.

### 확인

```sql
-- 4-1) 유형 표기만 남은 개요 — 0 이어야 한다
SELECT COUNT(*) FROM place
 WHERE overview IN ('관광지', '공원', '애견 동반 펜션', '펜션', '애견카페', '박물관', '미술관', '문예회관');

-- 4-2) 메모는 남아 있다 — 0 보다 커야 한다 (원본 기준 제주 문화정보원 21행, 중복 제거로 조금 적을 수 있다)
SELECT COUNT(*) FROM place WHERE source = 'CULTURE_PORTAL' AND overview IS NOT NULL;
```

> 장소 상세 API 로 보면 캐시 때문에 잠시 옛 값이 올 수 있다 — §8 과 같이 **확인은 SQL 로 한다.**

## 12. 잘못 병합된 쌍을 풀 때 — 코스 · 숙박 엇갈림 (#1282)

#1282 로 병합에 종류 가드를 넣었다. 관광 API 의 코스 행(`[제주올레 18코스] …`)과는 합치지 않고, 숙박은 숙박하고만
합친다(`place-data-integration.md` §4). 이 가드가 생기기 전에 합쳐진 쌍은 그대로 남는다. 한 번 병합된 행은 다시 후보가
되지 않기 때문이다(§8 · §9 와 같은 이유). dev(2026-10-08)에서는 기존 병합 101쌍 중 셋이 여기 걸렸다.

| 흡수된 문화정보원 행 | 붙은 관광 API 행 | 풀린 뒤 `placeMergeJob` 이 붙이는 곳 |
|---|---|---|
| `김만덕기념관`(박물관) | `[제주올레 18코스] 김만덕기념관-조천 올레`(28) | `김만덕기념관`(14), 1m — 이름 완전일치 행이 있었는데 조회 순서의 첫 행(코스)에 붙었다 |
| `에코랜드`(박물관 분류의 테마파크) | `에코랜드 호텔`(32) | `에코랜드테마파크`(12), 0m |
| `제주양떼목장펜션`(펜션) | `제주양떼목장`(12) | 붙지 않는다 — 펜션이 따로 남는다 |

잘못 붙은 survivor 는 흡수 행의 값을 빈 칸에 받아 들고 있다(`MERGE_FIELDS_SQL`). 예를 들어 올레 코스가 기념관의
실내 여부 · 개요 · 분류(`박물관`)를 들고 있다. 그래서 병합 표시만 풀면 안 되고, 그 값도 걷어 낸다.

### 절차

**코드를 먼저 배포한다.** 옛 코드가 도는 동안 풀면 다음 `placeMergeJob`(매주 월 03:00)이 같은 쌍을 다시 합친다.

**1) · 2) 는 한 연결(세션)에서 이어 실행한다.** `TEMPORARY TABLE` 과 트랜잭션은 세션 범위다. 문장마다 연결을 새로 여는
도구(문장별 `mysql -e` 등)로 돌리면 `wrong_merge` 가 사라지고 트랜잭션도 끊긴다.

대상 판별은 `PlaceIdentityPolicy.isMergeableKind` 를 SQL 로 옮긴 것이다. 아래 셋 중 하나에 걸리면 대상이다.

- 코스 행에 붙었다 — 이름이 `[` 로 시작하거나 여행코스(25)
- 한쪽만 숙박(32)인데, 숙박이 아닌 쪽이 레포츠(28)도 아니다

```sql
-- 1) 대상을 센다 (읽기 전용)
SELECT a.id AS absorbed_id, a.title AS absorbed_title, a.content_type_id AS absorbed_type,
       s.id AS survivor_id, s.title AS survivor_title, s.content_type_id AS survivor_type
  FROM place a
  JOIN place s ON s.id = a.merged_into_id
 WHERE a.source = 'CULTURE_PORTAL'
   AND s.source = 'TOUR_API'
   AND (TRIM(s.title) LIKE '[%'
        OR COALESCE(s.content_type_id, '') = '25'
        OR ((COALESCE(a.content_type_id, '') = '32') <> (COALESCE(s.content_type_id, '') = '32')
            AND COALESCE(a.content_type_id, '') <> '28' AND COALESCE(s.content_type_id, '') <> '28'));
```

```sql
-- 2) 푼다 — 한 트랜잭션으로
START TRANSACTION;

CREATE TEMPORARY TABLE wrong_merge AS
SELECT a.id AS absorbed_id, s.id AS survivor_id, a.tel AS absorbed_tel
  FROM place a
  JOIN place s ON s.id = a.merged_into_id
 WHERE a.source = 'CULTURE_PORTAL'
   AND s.source = 'TOUR_API'
   AND (TRIM(s.title) LIKE '[%'
        OR COALESCE(s.content_type_id, '') = '25'
        OR ((COALESCE(a.content_type_id, '') = '32') <> (COALESCE(s.content_type_id, '') = '32')
            AND COALESCE(a.content_type_id, '') <> '28' AND COALESCE(s.content_type_id, '') <> '28'));

-- 2-1) survivor 에서 병합만 채우는 칸을 비운다
UPDATE place s
  JOIN (SELECT DISTINCT survivor_id FROM wrong_merge) w ON w.survivor_id = s.id
   SET s.indoor = NULL, s.outdoor = NULL, s.pet_restriction = NULL, s.pet_extra_fee = NULL,
       s.source_category = NULL, s.homepage = NULL, s.overview = NULL, s.pet_only = FALSE,
       s.updated_at = NOW();

-- 2-2) 전화는 흡수 행에서 온 것만 비운다 — 관광 API 가 주는 번호는 다음 placeImportJob 이 다시 채운다
UPDATE place s
  JOIN wrong_merge w ON w.survivor_id = s.id
   SET s.tel = NULL, s.updated_at = NOW()
 WHERE s.tel = w.absorbed_tel;

-- 2-3) 흡수 표시를 푼다
UPDATE place a
  JOIN wrong_merge w ON w.absorbed_id = a.id
   SET a.merged_into_id = NULL, a.updated_at = NOW();

-- 2-4 전에) 올바른 흡수 행이 둘 이상 남은 survivor 를 센다 (읽기 전용) — 0행이어야 아래 2-4 를 그대로 돌린다.
--   MySQL 다중 테이블 UPDATE 는 대상 행을 한 번만 갱신해, 흡수 행이 둘이면 한 행의 값만 옮긴다.
--   행이 나오면 2-4 의 마지막 JOIN 에 `AND a.id = <흡수 행 id>` 를 붙여 흡수 행마다 따로 돌린다 (dev 2026-10-08 은 0행)
SELECT s.id, COUNT(*) AS remaining
  FROM place s
  JOIN (SELECT DISTINCT survivor_id FROM wrong_merge) w ON w.survivor_id = s.id
  JOIN place a ON a.merged_into_id = s.id
 GROUP BY s.id
HAVING COUNT(*) > 1;

-- 2-4) survivor 에 남은(올바른) 흡수 행이 있으면 그 값을 다시 옮긴다 — MERGE_FIELDS_SQL 과 같은 컬럼 · 규칙
UPDATE place s
  JOIN (SELECT DISTINCT survivor_id FROM wrong_merge) w ON w.survivor_id = s.id
  JOIN place a ON a.merged_into_id = s.id
   SET s.indoor = COALESCE(s.indoor, a.indoor),
       s.outdoor = COALESCE(s.outdoor, a.outdoor),
       s.pet_restriction = COALESCE(s.pet_restriction, a.pet_restriction),
       s.pet_extra_fee = COALESCE(s.pet_extra_fee, a.pet_extra_fee),
       s.source_category = COALESCE(s.source_category, a.source_category),
       s.homepage = COALESCE(s.homepage, a.homepage),
       s.tel = COALESCE(s.tel, a.tel),
       s.overview = COALESCE(s.overview, a.overview),
       s.pet_only = (s.pet_only OR a.pet_only),
       s.updated_at = NOW();

DROP TEMPORARY TABLE wrong_merge;
COMMIT;
```

3) `placeMergeJob` 을 한 번 돌린다. 풀린 행과 공통 부분 일치로 새로 잡히는 쌍이 병합된다. 같은 잡의 동반 가능 여부 재계산
스텝(#886)이 survivor 의 `pet_available` · `pet_allowance_type` · `allowed_pet_size` 도 다시 계산한다.

```
--spring.batch.job.name=placeMergeJob areaCode=39 runAt=<ISO 시각>
```

- **2-1 에서 통째로 비워도 되는 근거** — 관광 API 적재(`JdbcPlaceBulkAdapter.UPSERT_SQL`)는 이 칸들을 쓰지 않는다.
  `pet_only` 는 넣을 때 `false` 로 넣고 바꾸지 않는다. 그래서 관광 API 행의 이 칸 값은 전부 병합이 옮긴 것이다.
  2-4 가 올바른 흡수 행의 값은 다시 채운다. 관광 API 가 이 칸을 수집하게 되면 이 절차는 그대로 쓸 수 없다.
- `tel` 은 관광 API 가 소유한다(`COALESCE(VALUES(tel), tel)`, §9). 흡수 행 번호와 같은 것만 비운다. 관광 API 자신의
  번호가 우연히 같았다면 다음 `placeImportJob` 이 다시 채운다.
- AI 일정 후보 풀이 바뀐다(풀린 행이 다시 보이고 새 병합 쌍이 하나로 줄어든다). dev 실측 중인 작업이 있으면 실행 시각을 알린다.
- prod 는 §8 과 같이 **런북으로 사람이 적용**한다. dev 에서 1)~4) 를 돌려 건수를 확인한 뒤 옮긴다.

### 확인

```sql
-- 4-1) 1) 을 다시 돌리면 0행이어야 한다

-- 4-2) 병합된 문화정보원 행 수 — dev 2026-10-08 기준 예상 110
--      = 기존 101 − 풀린 3 + 공통 부분 일치 10곳 + 풀린 행의 재병합 2곳(김만덕기념관 · 에코랜드)
SELECT COUNT(*) FROM place WHERE source = 'CULTURE_PORTAL' AND merged_into_id IS NOT NULL;

-- 4-3) 코스 행에 옮겨 붙은 분류가 남아 있지 않다 — 0 이어야 한다
SELECT COUNT(*) FROM place
 WHERE source = 'TOUR_API' AND (TRIM(title) LIKE '[%' OR content_type_id = '25') AND source_category IS NOT NULL;
```

## 13. 동반 불가 행의 실내외 · 식약처 카페 분류 — `indoor` / `outdoor` · `source_category` (#1434)

#1434 로 적재 규칙 둘을 고쳤다.

- 문화정보원 실내 · 실외 열은 시설 형태가 아니라 **반려견이 머물 수 있는 구역**이다. 동반 불가 행은 실내외를 모름(`NULL`)으로 싣는다
  (`place-data-integration.md` §2 "실내 · 실외 열 실측", 규칙 `PetStayArea`). 예전에는 `false` / `false` 로 실어 실내 박물관이 '야외' 로 보였다.
- 식약처 휴게음식점 중 이름이 카페인 곳은 `source_category = 카페` 로 싣는다 (`place-data-integration.md` §6-6, 규칙 `CafeNamePolicy`).

코드 배포만으로는 이미 적재된 값이 다 바뀌지 않는다.

- **문화정보원** — 파일이 그대로라 다음 실행이 `atchFileId` 비교로 건너뛴다(§1). `forceImport=true` 가 필요하다.
- **관광 API 행** — 병합이 흡수 행의 `false` / `false` 를 옮겨 두었다. 병합은 1회성 스냅샷이라(§9) `placeMergeJob` 재실행으로 고쳐지지 않는다.
  일회성 `UPDATE JOIN` 이 필요하다.
- **식약처** — 스냅샷 비교 없이 매주 전량을 upsert 하고 UPDATE 절이 `source_category` 를 덮는다. 다음 `petRestaurantImportJob`(파이프라인 주 1회)이
  반영한다. 기다리지 않으려면 손으로 한 번 돌린다 — VWorld 지오코딩 약 100콜이다(일 한도 40,000).

### 대상 판정 — 관광 API 행의 `false` / `false` 는 동반 불가 행에서만 온다

- 관광 API 적재는 `indoor` / `outdoor` 를 쓰지 않는다(§8). 관광 API 행의 값은 병합(`MERGE_FIELDS_SQL`)과 그것을 옮긴 런북(§8 3) · §12 2-4)이
  흡수 행에서 `COALESCE` 로 옮긴 것, 그리고 보정 파일(`placeOverrideStep`)이 덮은 것뿐이다.
- 옛 규칙에서 동반 불가 행은 전부 `false` / `false` 였다(실측 59곳 모두 실내 N · 실외 N). 동반 가능 행 중 두 칸이 모두 N 인 곳은 0곳이다.
- 그래서 조건은 **"관광 API 행이 `false` / `false` 이고, 동반 불가 문화정보원 행을 흡수했다"** 다. 흡수 행이 여럿이면 실내외를 아는 다른 흡수 행
  (동반 가능)의 값을 다시 옮긴다.
- 동반 가능 흡수 행에서 온 값은 건드리지 않는다. 제주항일기념관(실내 N · 실외 Y · "야외만")의 '야외' 는 반려견 기준으로 맞아 그대로 둔다.
- 보정 파일에 `false` / `false` 항목이 있으면 이 조건에 걸린다. 지금 파일에는 없다(한림공원은 `false` / `true`). 걸려도 다음 `placeOverrideStep` 이
  다시 덮는다.

### 절차

**코드를 먼저 배포한다.** 옛 코드가 도는 동안 강제 재적재하면 동반 불가 행에 `false` / `false` 가 다시 박힌다.

```sql
-- 1) 영향 범위를 센다 (읽기 전용). 배포 전에 세어 두면 확인 단계와 비교된다
-- 1-1) 문화정보원 동반 불가 노출 행 중 실내외가 박힌 행 — 2) 뒤에는 0
SELECT COUNT(*) FROM place
 WHERE source = 'CULTURE_PORTAL' AND pet_available = FALSE AND delisted_at IS NULL
   AND (indoor IS NOT NULL OR outdoor IS NOT NULL);

-- 1-2) 그 값을 옮겨 받은 관광 API 행 (흡수 행이 delist 됐어도 survivor 의 값은 거기서 왔으므로 delist 를 거르지 않는다)
SELECT s.id, s.title, s.indoor, s.outdoor, a.id AS absorbed_id, a.title AS absorbed_title, a.source_category
  FROM place s
  JOIN place a ON a.merged_into_id = s.id
 WHERE s.source = 'TOUR_API'
   AND s.indoor = FALSE AND s.outdoor = FALSE
   AND a.source = 'CULTURE_PORTAL' AND a.pet_available = FALSE;
```

2) 문화정보원 잡을 **한 번** 강제로 다시 돌린다. 동반 불가 행의 `indoor` / `outdoor` 가 `NULL` 로 바뀌고, 잡 끝의 `placeOverrideStep` 이 보정을 얹는다.
**forceImport 는 파일에 있는 행만 upsert 한다** — delist 된 동반 불가 행은 옛 `false` / `false` 를 그대로 들고 있다. 노출되지 않는 행이라 1-1 · 5-1 은
`delisted_at IS NULL` 로 거르고(5-3 과 같은 조건), 3-2 는 동반 가능 흡수 행만 보아 그 값을 다시 옮기지 않는다. 다시 노출되면 그 실행의 upsert 가
`NULL` 로 덮는다.

```
--spring.batch.job.name=cultureFacilityImportJob sido=제주특별자치도 forceImport=true runAt=<ISO 시각>
```

3) 관광 API 행을 바로잡는다. **2) 뒤에 돌린다** — 3-2 는 동반 가능 흡수 행의 값을 옮기는데, 2) 전에는 그 행들도 옛 규칙의 값이다(동반 가능인데
두 칸이 모두 N 인 행은 옛 규칙에서 `false` / `false`, 새 규칙에서 모름 — 실측 0건이지만 순서로 막는다). `TEMPORARY TABLE` 과 트랜잭션은
세션 범위라 **한 연결에서 이어 실행한다**(§12 와 같다).

```sql
START TRANSACTION;

CREATE TEMPORARY TABLE stay_area_fix AS
SELECT DISTINCT s.id AS survivor_id
  FROM place s
  JOIN place a ON a.merged_into_id = s.id
 WHERE s.source = 'TOUR_API'
   AND s.indoor = FALSE AND s.outdoor = FALSE
   AND a.source = 'CULTURE_PORTAL' AND a.pet_available = FALSE;

-- 3-0) 되돌리기용 — 결과(survivor_id 목록)를 저장해 둔다. 모두 지금 false / false 인 행이라 아래 "되돌리기" 한 줄로 원래 값이 돌아온다
SELECT survivor_id FROM stay_area_fix ORDER BY survivor_id;

-- 3-1) 모름으로 되돌린다
UPDATE place s
  JOIN stay_area_fix f ON f.survivor_id = s.id
   SET s.indoor = NULL, s.outdoor = NULL, s.updated_at = NOW();

-- 3-2 전에) 실내외를 아는 흡수 행이 둘 이상인 survivor 를 센다 (읽기 전용) — 0행이어야 3-2 를 그대로 돌린다.
--   MySQL 다중 테이블 UPDATE 는 대상 행을 한 번만 갱신해, 흡수 행이 둘이면 한 행의 값만 옮긴다.
--   행이 나오면 3-2 의 마지막 JOIN 에 `AND a.id = <흡수 행 id>` 를 붙여 흡수 행마다 따로 돌린다
SELECT s.id, COUNT(*) AS known
  FROM place s
  JOIN stay_area_fix f ON f.survivor_id = s.id
  JOIN place a ON a.merged_into_id = s.id
 WHERE a.pet_available = TRUE
   AND (a.indoor IS NOT NULL OR a.outdoor IS NOT NULL)
 GROUP BY s.id
HAVING COUNT(*) > 1;

-- 3-2) 다른 동반 가능 흡수 행이 아는 실내외를 다시 옮긴다 — MERGE_FIELDS_SQL 과 같은 규칙.
--      a.pet_available = TRUE 가 "동반 가능" 이다. 빼면 delist 된 동반 불가 행의 옛 false / false 를 다시 옮겨 온다(2) 설명)
UPDATE place s
  JOIN stay_area_fix f ON f.survivor_id = s.id
  JOIN place a ON a.merged_into_id = s.id
   SET s.indoor = COALESCE(s.indoor, a.indoor),
       s.outdoor = COALESCE(s.outdoor, a.outdoor),
       s.updated_at = NOW()
 WHERE a.pet_available = TRUE
   AND (a.indoor IS NOT NULL OR a.outdoor IS NOT NULL);

-- 3-3) COMMIT 전에 5-2(= 1-2 를 다시 돌린 것)를 이 트랜잭션 안에서 돌린다 — 0행이어야 한다
SELECT s.id, s.title, s.indoor, s.outdoor, a.id AS absorbed_id, a.title AS absorbed_title
  FROM place s
  JOIN place a ON a.merged_into_id = s.id
 WHERE s.source = 'TOUR_API'
   AND s.indoor = FALSE AND s.outdoor = FALSE
   AND a.source = 'CULTURE_PORTAL' AND a.pet_available = FALSE;

DROP TEMPORARY TABLE stay_area_fix;
COMMIT;   -- 3-3 이 0행일 때만. 행이 나오면 COMMIT 대신 ROLLBACK; 하고 원인을 본다
```

**되돌리기** — COMMIT 뒤에 되돌려야 하면 3-0 에서 저장한 id 로 원래 값을 돌려놓는다. 3) 의 대상은 모두 `false` / `false` 였다.

```sql
UPDATE place SET indoor = FALSE, outdoor = FALSE, updated_at = NOW() WHERE id IN (<3-0 결과>);
```

4) **보정을 다시 얹는다 (필수).** 3-1 이 survivor 의 `indoor` / `outdoor` 를 지우므로, 그 행에 실내외 보정이 있었다면 다음 보정 스텝까지 비어 있다.
`placeMergeJob` 을 한 번 돌린다 — 공공 API 를 부르지 않고(DB 만 본다) 마지막 단계가 `placeOverrideStep` 이다. 병합 · 재계산도 함께 돌지만 둘 다 멱등이고
매주 파이프라인이 하는 일과 같다.

```
--spring.batch.job.name=placeMergeJob areaCode=39 runAt=<ISO 시각>
```

`cultureFacilityImportJob` 을 `forceImport` 없이 돌려도 끝에 보정 스텝이 돌고, 포털이 같은 파일을 주면 적재는 건너뛴다. 그러나 포털 상세 페이지를
한 번 부르고, **다운로드가 꺼져 있거나(`CULTURE_FACILITY_DOWNLOAD_ENABLED=false`) 포털이 막히면 우회 파일로 실제 적재를 한다** — 보정만 다시 얹으려는
자리에는 `placeMergeJob` 이 맞다.

식약처 카페 분류를 다음 주 스케줄 전에 보려면 `petRestaurantImportJob` 도 한 번 돌린다(선택). 이 잡도 끝에서 `placeOverrideStep` 이 돈다.

```
--spring.batch.job.name=petRestaurantImportJob region=제주 runAt=<ISO 시각>
```

- **3-1 에서 `false` / `false` 를 통째로 비워도 되는 근거** — 위 "대상 판정". 관광 API 적재가 이 칸을 수집하게 되면 이 절차는 그대로 쓸 수 없다.
- 실내 대안(`indoor = true`) 결과는 바뀌지 않는다. `indoor = false`(실외) 결과에서 동반 불가 박물관 · 미술관에 붙은 관광 API 행이 빠진다 —
  §8 과 같이 회귀가 아니라 근거 없는 포함이 빠지는 것이다.
- prod 는 §8 과 같이 **런북으로 사람이 적용**한다. dev 에서 1)~4) 와 확인 5-x 를 돌려 건수를 확인한 뒤 옮긴다.

### 확인

```sql
-- 5-1) 문화정보원 동반 불가 노출 행에 실내외가 남지 않았다 — 0 이어야 한다
SELECT COUNT(*) FROM place
 WHERE source = 'CULTURE_PORTAL' AND pet_available = FALSE AND delisted_at IS NULL
   AND (indoor IS NOT NULL OR outdoor IS NOT NULL);

-- 5-2) 1-2) 를 다시 돌리면 0행이어야 한다 (3-3 에서 COMMIT 전에 이미 봤다)

-- 5-3) 문화정보원 동반 가능 행의 실내외 — 20250324 원본 기준 (false, true) 83 · (true, false) 9 · (true, true) 77 근처.
--      (NULL, NULL) 은 0 근처여야 한다. 크게 다르면 원천 판본이 바뀐 것이다
SELECT indoor, outdoor, COUNT(*) FROM place
 WHERE source = 'CULTURE_PORTAL' AND pet_available = TRUE AND delisted_at IS NULL
 GROUP BY indoor, outdoor;

-- 5-4) 식약처 카페 분류 — 2026-08 원본 기준 9곳. 커피빈제주애월DT점이 들어 있어야 한다
SELECT id, title, source_category FROM place
 WHERE source = 'MFDS' AND source_category = '카페' AND delisted_at IS NULL ORDER BY title;
SELECT source_category, COUNT(*) FROM place WHERE source = 'MFDS' AND delisted_at IS NULL GROUP BY source_category;

-- 5-5) 보정이 얹혔다 — 한림공원 false / true, 다이소 9곳 UNKNOWN · allowed_pet_size UNKNOWN · pet_available false
SELECT id, title, indoor, outdoor, pet_allowance_type, allowed_pet_size, pet_available FROM place
 WHERE id IN (126455, 2907285, 4026812, 4026821, 4026823, 4026862, 4026870, 4026810, 4026871, 4026872);
```

5-5 의 `title` 이 `place-overrides.yml` 의 `expectedTitle` 과 다르면 그 항목은 적용되지 않는다. 잡 로그
`place overrides finished. entries=10, applied=…, changed=…, skippedNotFound=…, skippedTitleMismatch=…` 에서 건너뛴 수를 보고,
`place override skipped. reason=title_mismatch` 줄의 `actualTitle` 로 같은 장소인지 확인한 뒤 파일을 고쳐 배포한다.

재계산 스텝의 완료 로그에는 `overridden=9` 가 찍힌다(제목이 다른 항목은 걸러지지 않아 9 보다 작다). 보정이 처음 들어간 실행 뒤로는 보정 스텝의 `changed` 가 0 이어야 한다 —
재계산이 보정된 동반 칸을 쓰지 않으므로(§10 "보정이 이긴다") 다시 덮을 것이 없다. 0 이 아니면 그사이 다른 경로가 그 칸을 바꾼 것이다.

> 장소 API 로 보면 캐시 때문에 잠시 옛 값이 올 수 있다 — §8 과 같이 **확인은 SQL 로 한다.**

## 14. 관광정보 카페 분류 — `source_category` (#1473)

#1473 으로 관광 API 적재가 `source_category` 를 싣는다. 신분류 `lcls_systm2 = 'FD05'` 면 `카페`이고, **신분류가 없을 때만** 구분류
`cat3 = 'A05020900'` 으로 대신 판정한다. 그 밖은 싣지 않는다(`place-data-integration.md` §6-7, 규칙 `TourApiCafeClassPolicy`). 구분류가 이기게 두면
구분류 카페 · 신분류 제과(`FD030100`)인 베이커리 6곳이 카페로 실린다(dev 실측). 재적재의 UPDATE 절은
`COALESCE(VALUES(source_category), source_category)` 라 카페일 때만 덮고, 아닐 때는 병합이 옮긴 값을 그대로 둔다.

**코드 배포만으로도 기존 행이 바뀐다.** `placeImportJob` 은 변경 여부로 건너뛰지 않는다 — `PlaceImportProcessor` 가 `areaBasedList2` 를 전량
페이징해 매번 upsert 하고, `modifiedtime` 은 `source_modified_at` 으로 싣기만 할 뿐 비교하지 않는다(문화정보원의 `atchFileId` 같은 스냅샷 비교도
없다, §1). 그래서 다음 파이프라인(월요일 03:00 KST)이 반영한다. 그 전에 보이게 하려면 아래 SQL 을 한 번 돌린다. 잡을 손으로 돌려도 되지만
`contentTypeIds=39` 로 좁혀도 뒤의 상세 단계 둘이 일 1,000건 예산을 쓴다(실행당 상한 300 + 380, `place-data-integration.md` §5) — SQL 은
공공 API 를 부르지 않는다.

### 대상 판정 — 다음 적재가 쓸 값과 같게

- 조건은 아래 두 줄의 AND 다. 이 절의 SQL 은 **모두 같은 조건**을 쓴다(1-1 · 1-2 · 2-0 · 2-2, 3-4 는 그 부정).

  ```sql
  source = 'TOUR_API' AND (source_category IS NULL OR source_category <> '카페')
  AND (lcls_systm2 = 'FD05' OR ((lcls_systm2 IS NULL OR lcls_systm2 = '') AND cat3 = 'A05020900'))
  ```

  새 `UPSERT_SQL` 이 이 행들에 쓰는 값이 정확히 `카페` 이고(COALESCE 의 첫 인자가 NULL 이 아니다), 나머지 관광 API 행에는 아무것도 쓰지 않는다
  (첫 인자가 NULL 이라 기존 값을 둔다). 그래서 이 UPDATE 와 다음 적재의 결과가 같다.
- `cat3 = 'A05020900' OR ...` 처럼 구분류를 신분류와 나란히 두지 않는다 — 구분류 카페 · 신분류 제과 6곳(`베카신` · `봉주르마담` · `블루메베이글` ·
  `수와래베이커리` · `시스터필드` · `아베베베이커리`)이 카페가 되고, 다음 적재도 그 값을 지우지 못한다(COALESCE). 신분류 없이 구분류만 카페인 행은
  dev 0곳이라 뒤 괄호는 방어용이다.
- **원래 값이 NULL 이 아닌 행도 있다** — 병합이 문화정보원 흡수 행에서 옮긴 분류다. 새 적재도 그 값을 `카페` 로 덮으므로 여기서도 덮고,
  되돌리기를 위해 id 와 원래 값을 함께 남긴다(2-0).
- delist 된 행도 함께 바꾼다. 노출되지 않는 행이라 영향이 없고, 다시 노출되면 그 실행의 upsert 가 같은 값을 쓴다. 관광 API 행은 병합에서
  흡수되지 않는다(흡수 행은 문화정보원이다, `place-data-integration.md` §4).
- 규칙은 코드 앞뒤 공백 · 대소문자를 무시한다. 위 조건의 대소문자는 콜레이션(`_ci`)이 무시하지만 공백은 콜레이션에 따라 다르게 본다(`= ''` 가
  공백만 든 값을 잡는지도 그렇다). 1-3 이 0 이면 둘의 결과가 같다.

### 절차

**순서 제약은 없다 — 코드 배포 전에 돌려도 된다.** 옛 `UPSERT_SQL` 은 UPDATE 절에서 `source_category` 를 쓰지 않아 여기서 쓴 `카페` 를 지우지
않고, 새 코드는 같은 행에 같은 값을 쓴다. 병합(`COALESCE(survivor.source_category, absorbed.source_category)`)도 이미 `카페` 인 행을 바꾸지 않는다.
배포 전에 돌렸다면 그사이 옛 코드가 **새로 INSERT 한** 카페 행만 NULL 로 남는다 — 배포 뒤 첫 `placeImportJob` 이 채운다. 기다리지 않으려면 1) 부터
다시 돌린다(멱등이다. 2-0 의 표 이름은 바꾼다).

```sql
-- 0) 스키마를 고른다 — 한 MySQL 에 dev 와 prod 스키마가 같이 있다. 2-0 의 영구 표(place_cafe_fix_1473)를 만들고 지우는 것도 이 스키마에서다.
--    연결을 새로 열면(2) 의 트랜잭션 · 되돌리기 · DROP) 이 두 줄부터 다시 돌린다
USE hondigagae_tour_dev;  -- prod 는 hondigagae_tour_prod
SELECT DATABASE();

-- 1) 영향 범위를 센다 (읽기 전용)
-- 1-1) 바뀔 행 — 원래 값별로. NULL 이 아닌 값이 있으면 병합이 옮긴 분류다. 이미 카페인 행은 세지 않는다.
--      dev 2026-10-14: 224행, 전부 원래 NULL (NULL 한 줄)
SELECT source_category, COUNT(*) FROM place
 WHERE source = 'TOUR_API'
   AND (lcls_systm2 = 'FD05' OR ((lcls_systm2 IS NULL OR lcls_systm2 = '') AND cat3 = 'A05020900'))
   AND (source_category IS NULL OR source_category <> '카페')
 GROUP BY source_category;

-- 1-2) 그중 지금 노출되는 행 — 카페 칩 · 핀 · sourceCategory=카페 검색에 새로 잡힐 수. dev 2026-10-14: 205
SELECT COUNT(*) FROM place
 WHERE source = 'TOUR_API'
   AND (lcls_systm2 = 'FD05' OR ((lcls_systm2 IS NULL OR lcls_systm2 = '') AND cat3 = 'A05020900'))
   AND (source_category IS NULL OR source_category <> '카페')
   AND delisted_at IS NULL AND merged_into_id IS NULL;

-- 1-3) 코드 앞뒤에 공백이 붙은 관광 API 행 — 0 이어야 한다. 0 이 아니면 이 절의 조건을 모두 TRIM(lcls_systm2) · TRIM(cat3) 로 바꾼다
SELECT COUNT(*) FROM place
 WHERE source = 'TOUR_API'
   AND (CHAR_LENGTH(lcls_systm2) <> CHAR_LENGTH(TRIM(lcls_systm2)) OR CHAR_LENGTH(cat3) <> CHAR_LENGTH(TRIM(cat3)));

-- 1-4) 지금 노출 중인 관광 API 카페 — 병합이 옮긴 값이다. 확인 3-2 의 기준이다. dev 2026-10-14: 6
SELECT COUNT(*) FROM place
 WHERE source = 'TOUR_API' AND source_category = '카페' AND delisted_at IS NULL AND merged_into_id IS NULL;
```

2) 되돌리기 표를 만들고 한 트랜잭션에서 바꾼다. **되돌리기 표는 `TEMPORARY` 가 아닌 보통 표다** — 임시 테이블은 세션이 끝나면 사라져 COMMIT 뒤
되돌리기에 쓸 수 없다. `CREATE TABLE` 은 암묵적으로 커밋하므로 트랜잭션 밖에서 먼저 만든다. `START TRANSACTION` 부터 `COMMIT` 까지는 **한
연결에서 이어 실행한다.** 표는 0) 에서 고른 스키마에 생긴다 — 만들기 · 되돌리기 · 지우기를 모두 같은 스키마에서 한다.

```sql
-- 2-0) 되돌리기 표 — 바뀔 행의 id 와 원래 값(NULL 포함)을 남긴다. 컬럼 길이는 place.source_category 와 같다. dev 기대 224행
SELECT DATABASE();   -- 0) 에서 고른 스키마인지 다시 본다
CREATE TABLE place_cafe_fix_1473 (
    id BIGINT NOT NULL PRIMARY KEY,
    original_source_category VARCHAR(50) NULL
);
INSERT INTO place_cafe_fix_1473 (id, original_source_category)
SELECT id, source_category FROM place
 WHERE source = 'TOUR_API'
   AND (lcls_systm2 = 'FD05' OR ((lcls_systm2 IS NULL OR lcls_systm2 = '') AND cat3 = 'A05020900'))
   AND (source_category IS NULL OR source_category <> '카페');

START TRANSACTION;

-- 2-1) 카페로 싣는다 — 다음 placeImportJob 의 UPSERT_SQL 이 이 행들에 쓸 값과 같다
UPDATE place p
  JOIN place_cafe_fix_1473 f ON f.id = p.id
   SET p.source_category = '카페', p.updated_at = NOW();

-- 2-2) COMMIT 전에 1-1 을 이 트랜잭션 안에서 다시 돌린다 — 0행이어야 한다
SELECT source_category, COUNT(*) FROM place
 WHERE source = 'TOUR_API'
   AND (lcls_systm2 = 'FD05' OR ((lcls_systm2 IS NULL OR lcls_systm2 = '') AND cat3 = 'A05020900'))
   AND (source_category IS NULL OR source_category <> '카페')
 GROUP BY source_category;

-- 2-3) 되돌리기 표의 행이 모두 카페가 됐다 — 두 값이 같아야 한다
SELECT COUNT(*) FROM place_cafe_fix_1473;
SELECT COUNT(*) FROM place p JOIN place_cafe_fix_1473 f ON f.id = p.id WHERE p.source_category = '카페';

COMMIT;   -- 2-2 가 0행이고 2-3 의 두 값이 같을 때만. 아니면 ROLLBACK; 하고 원인을 본다
```

- 화면에서 달라지는 것 — 이름에 단서가 없는 관광정보 카페가 카페 칩 · 카페 핀 · 배지로 보이고, `sourceCategory=카페` 검색과 AI 카페 요청
  (`RequestNoteConstraints`)에 잡힌다. 동반 가능 여부 · 크기 조건은 바뀌지 않는다.
- prod 는 §8 · §13 과 같이 **런북으로 사람이 적용**한다. dev 에서 1) · 2) 와 확인 3-x 를 돌려 건수를 확인한 뒤 옮긴다.

### 확인

```sql
-- 3-1) 바꿀 행이 남지 않았다 — 1-1 을 다시 돌리면 0행이다 (2-2 에서 COMMIT 전에 이미 봤다)

-- 3-2) 노출 중인 관광 API 카페 수 — 1-4 + 1-2 와 같다. dev 2026-10-14: 6 + 205 = 211
SELECT COUNT(*) FROM place
 WHERE source = 'TOUR_API' AND source_category = '카페' AND delisted_at IS NULL AND merged_into_id IS NULL;

-- 3-3) 이름에 단서가 없던 카페가 카페다 (#1472 의 예)
SELECT id, title, source_category, lcls_systm2, cat3 FROM place
 WHERE source = 'TOUR_API'
   AND (title LIKE '%델문도%' OR title LIKE '%우유부단%' OR title LIKE '%나비정원%' OR title LIKE '%와랑와랑%');

-- 3-4) 분류 코드는 카페가 아닌데 카페인 관광 API 행 — 이 절차가 만든 값이 아니라 원래 있던 값이다. absorbed_categories 에 '카페' 가 있으면
--      병합이 옮긴 값이고, 없으면 관광정보가 카페에서 다른 업종으로 바꾼 행이다(COALESCE 의 한계, place-data-integration.md §6-7).
--      조건은 대상 판정 조건의 NULL 안전한 부정이다. 구분류 카페 · 신분류 제과 6곳은 여기 나오면 안 된다(병합 값이 아니면)
SELECT s.id, s.title, s.lcls_systm2, s.lcls_systm3, s.cat3,
       (SELECT GROUP_CONCAT(a.source_category) FROM place a WHERE a.merged_into_id = s.id) AS absorbed_categories
  FROM place s
 WHERE s.source = 'TOUR_API' AND s.source_category = '카페'
   AND NOT (COALESCE(s.lcls_systm2, '') = 'FD05' OR (COALESCE(s.lcls_systm2, '') = '' AND COALESCE(s.cat3, '') = 'A05020900'));
```

> 장소 API 로 보면 검색 캐시(`RedisPlaceSearchCacheAdapter`, TTL 기본 300초 `place.search-cache-seconds`) 때문에 최대 5분간 옛 값이 올 수 있다 —
> §8 과 같이 **확인은 SQL 로 한다.**

### 되돌리기

COMMIT 뒤에 되돌려야 하면 2-0 의 표로 원래 값(NULL 포함)을 돌려놓는다. 표가 있는 스키마(0) 에서 고른 곳)에서 돌린다.

```sql
SELECT DATABASE();   -- 2-0 에서 표를 만든 스키마여야 한다
UPDATE place p
  JOIN place_cafe_fix_1473 f ON f.id = p.id
   SET p.source_category = f.original_source_category, p.updated_at = NOW();
```

- **코드가 배포돼 있으면 다음 `placeImportJob` 이 같은 행을 다시 `카페` 로 덮는다.** 되돌린 값이 남으려면 코드(`UPSERT_SQL` ·
  `TourApiCafeClassPolicy`)를 먼저 되돌리고 이 SQL 을 돌린다. 옛 코드는 UPDATE 절에서 이 칸을 쓰지 않아 되돌린 값이 남는다. 2-0 뒤에 새 코드가
  INSERT 한 행은 표에 없어 `카페` 로 남는다.
- 되돌리기 표는 배포 뒤 첫 `placeImportJob` 이 돌고 확인이 끝나면 **만든 스키마에서** 지운다 — `SELECT DATABASE();` 로 확인한 뒤
  `DROP TABLE place_cafe_fix_1473;`
