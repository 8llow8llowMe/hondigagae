# 점검과 배정

모든 회차는 `ledger.json` 을 먼저 읽고, 바꾼 내용이 있을 때만 다시 쓰고 `log.md` 에 한 줄 남긴다.
이슈·PR 규칙의 정본은 [docs/git-workflow.md](../../../../docs/git-workflow.md) 다.

## 1분 PR 점검

### 1. 조회

```bash
gh pr list -R 8llow8llowMe/hondigagae --state open \
  --json number,title,headRefName,headRefOid,baseRefName,isDraft,mergeable,mergeStateStatus,labels,body,author
```

열린 PR 도 장부 변화도 없으면 `변화 없음` 으로 끝낸다. PR 은 브랜치명의 이슈 번호와 장부의 `branch` 로 슬롯과 잇는다.
**장부에 없는 PR(사람이나 다른 세션이 올린 것)은 건드리지 않고 자동 머지하지 않는다.**

### 2. 머지 게이트 — 모두 만족해야 한다

| 항목 | 확인 |
|------|------|
| 대상 | `baseRefName == develop`, draft 아님 |
| 충돌 | `mergeable == MERGEABLE`. `UNKNOWN` 은 다음 회차에 다시 본다 |
| CI | `gh pr checks <N>` 의 모든 체크가 `pass`(또는 `skipping`). `pending` 은 대기, `fail`·`cancel` 은 실패 |
| **필요한 체크가 실제로 돌았는가** | `label` 초록불은 검증이 아니다. `backend/**` 가 바뀌면 backend-ci 의 `check`, `frontend/**` 가 바뀌면 `verify` 가 목록에 있어야 한다. 없으면 대기. 다른 경로만 바뀌어 `label` 만 돈 PR 은 본문의 검증 내역을 확인한다 |
| HEAD | 확인한 `headRefOid` 와 체크가 돈 커밋이 같다 |
| **배포 라벨** | 바뀐 경로의 서비스 라벨이 다 붙어 있다(없으면 머지돼도 배포되지 않는다). `backend/core/**` 가 바뀌었는데 서비스 라벨이 없으면 자동 머지하지 않고 어느 서비스를 배포할지 사용자에게 묻는다 |
| 금지 파일 | `gh pr diff <N> --name-only` 에 `.env`, 키·인증서, `HANDOFF*`, `tmp/`·`.tmp/`·패치 파일이 없다 |
| 커밋 | `gh pr view <N> --json commits` 에 `WIP`·`작업 중 저장`·머지 커밋이 없다 |
| 본문 | `Issue Number: #N` 이 채워져 있고 `Closes`·`Fixes` 가 없다. 시크릿·개인정보가 없다 |
| 특수 경로 | `.github/workflows/**`, `Jenkinsfile*`, `.githooks/**`, 공용 빌드 설정(`*.gradle`·`gradle/**`·lockfile)이 바뀌면 자동 머지하지 않고 사용자에게 올린다 |

### 3. 머지

- 게이트를 통과한 PR 중 **번호가 가장 낮은 하나**만 이번 회차에 머지한다.
- 직전에 HEAD 를 다시 읽고 [SKILL.md](../SKILL.md) 의 머지 명령을 쓴다. 실패하면 메시지를 장부에 적고 다음 회차에 상태를 다시 조회한다.
- 보고에 **dev 배포 대상 라벨**을 적는다. 엔티티·스키마가 바뀐 PR 은 "운영 배포 전 수동 DDL 필요"를 따로 적는다(dev 는 `ddl-auto: update`, prod 는 `none`).

### 4. 실패·충돌 알림 (PR·HEAD·사유당 한 번)

키 `<PR>:<HEAD>:<사유>` 가 슬롯의 `notified` 에 있으면 다시 보내지 않는다. 없으면 담당 세션에 [지시 보내기](setup.md#4-지시-보내기)로 보낸다.

```text
[감독] PR #<N> (<HEAD 7자리>) <CI 실패|충돌|develop 뒤처짐|게이트 미충족> — 같은 PR 에서 고쳐 주세요.
- 실패 체크: <이름> · 로그: <gh run 링크>
- 원인 요약: <로그에서 확인한 첫 실패 1~3줄>
- 기준: origin/develop <SHA>. 충돌이면 develop 으로 rebase 후 force-with-lease push.
- 권한은 첫 배정과 같다. 확인을 기다리지 말고 고쳐서 push 까지 한다.
- 새 PR 을 만들지 말고, 새 HEAD·실행한 검증 명령과 결과를 PR 댓글로 남겨 주세요.
```

- 원인은 `gh run view <run-id> --log-failed` 에서 직접 확인한 줄만 쓴다. Jenkins 체크가 실패했으면 체크 링크만 전한다.
- 전송이 실패하면 슬롯을 `BLOCKED` 로 두고 알림 전문을 사용자에게 건넨다.

### 5. 머지 후 정리

1. `git fetch origin develop` 후 PR 이 `MERGED` 이고 그 `mergeCommit` 이 `origin/develop` 에 있는지 확인한다.
2. 연결된 이슈의 체크박스를 **PR 변경과 CI 로 증명되는 것만** `[x]` 로 바꾼다(`gh issue edit --body-file`). 이 저장소는 자동 닫기를 쓰지 않는다.
   - 전부 끝났으면 `gh issue close <번호> --comment "PR #<N> 로 머지됐습니다."`
   - 남았으면 닫지 않고 무엇이 왜 남았는지 한국어 댓글로 남긴다.
3. 원격 브랜치는 저장소 설정이 지운다. 사용자의 로컬 브랜치·워크트리는 건드리지 않는다.
4. 슬롯을 `DONE` → `IDLE` 로 바꾸고 `log.md` 에 적는다.
5. `stop` 할 때 `sh scripts/check-issue-sync.sh` 로 정리 누락을 한 번 더 본다.

## 5분 배정

`assign.enabled` 가 `false` 면 아무것도 보내지 않고 끝낸다.

### 빈 슬롯 판정

`IDLE` 이고, 마지막 배정 PR 이 머지·종료됐거나 사용자가 배정을 거둔 경우만 빈 슬롯이다.
`WAITING` 이 15분 넘도록 이슈 번호가 든 원격 브랜치·PR·이슈 댓글이 없으면 재발송하지 말고 사용자에게 세션 화면 확인을 요청한다.
배정 뒤 이슈에 차단 댓글이 달렸으면 확인한다. `권한` 절의 예외면 `BLOCKED` 로 바꿔 사용자에게 묻고 답을 그 세션에 보낸다. 예외가 아니면 "권장안대로 진행" 을 보낸다.

### 이슈 고르기

```bash
gh issue list -R 8llow8llowMe/hondigagae --state open --limit 100 \
  --json number,title,labels,assignees,body
```

1. 순서: 사용자 지정 우선 이슈 → 제목이 `fix` 인 이슈 → 오래된 순.
2. 영역: 장부의 `assign.areas` 안에서만 고른다. `[FE]` 는 사용자가 고른 경우에만 들어간다.
3. 제외: 열린 PR 이 있는 이슈, 다른 사람이 맡은 이슈, 사용자 결정이 미정으로 남은 이슈, 운영 DDL·데이터 이관·수동 배치·릴리스가 주 작업인 이슈, 선정되지 않은 AI 기능.
4. 소유 경로가 겹치지 않게 한다. 같은 서비스의 같은 컨텍스트, `backend/core/**`, 공용 빌드 설정, 같은 문서 파일을 바꿀 이슈는 한 번에 한 슬롯만 맡는다.
5. 이슈 하나는 PR 하나(30파일 이내)가 기준이다. 넘길 이슈면 나누는 안을 사용자에게 먼저 묻는다.

### 배정 기록

보내기 **전에** 장부에 `key`(`S<n>-<이슈>-<회차>`)·이슈·`baseSha`·`status: WAITING` 을 적고 [지시 보내기](setup.md#4-지시-보내기)로 보낸다.
원격 브랜치가 보이면 `RUNNING`, PR 이 보이면 `PR_OPEN` 으로 바꾼다. 세션이 더 필요하면 먼저 사용자에게 묻는다.

## 배정 메시지

변수만 채워 전문을 보낸다. 작업자는 클라우드 VM 에 있어 감독 PC 의 파일을 읽지 못하므로 **로컬 경로를 넣지 않는다.**

```text
[감독 배정] S<n> · 이슈 #<번호> · 배정 키 <키>
저장소 8llow8llowMe/hondigagae · 기준 origin/develop <SHA>

목표: <이슈 제목 한 줄>
범위·완료 기준: 이슈 본문의 작업 상세를 따른다. <추가 범위가 있으면>
소유 경로: <예: backend/service/tour-service/**/place/**> · 건드리지 말 것: <겹치는 다른 슬롯의 경로>
선행: <선행 이슈·PR 또는 없음>

권한 — 이 배정에서 아래를 모두 허용한다. 해도 되는지 묻거나 확인을 기다리지 말고 진행한다.
- 저장소 파일 읽기 · 생성 · 수정 · 삭제. 소유 경로 밖은 이 작업에 꼭 필요한 파일만 바꾸고 PR 본문에 적는다.
- 셸 명령, 빌드 · 시험, 의존성 설치, 하위 에이전트와 스킬 사용.
- 자기 작업 브랜치의 커밋 · push · rebase · force-with-lease push, develop PR 생성 · 수정, 담당 이슈 댓글.
- 설계나 구현에서 선택이 필요하면 권장안을 골라 진행하고 PR 본문 "참고 사항" 에 고른 안 · 이유 · 바꾸는 방법을 적는다.
아래만 하지 않고 이슈 댓글에 이유와 선택지를 남긴다. 답을 기다리는 동안 나머지 작업은 계속한다.
- DB 에 SQL 적용, 데이터 이관 · 삭제, 수동 배치 실행, 배포, main 대상 PR
- 비밀값 · 외부 API 키 발급과 변경, 외부 API 쿼터를 크게 쓰는 호출
- .github/workflows · Jenkinsfile · .githooks 변경, 이슈를 새로 나누기, 다른 사람이나 다른 슬롯의 브랜치 · PR 변경
- 선정되지 않은 AI 기능 후보 구현

순서 (스킬을 건너뛰지 않는다)
1. git config core.hooksPath .githooks 를 한 번 실행하고, /issue-start <번호> 로 브랜치를 만들어 바로 push 해 착수를 알린다(git push -u origin HEAD).
2. /orchestrator 로 작업을 분류하고 안내대로 탐색 → 구현 → 검증 → 검토한다. BE 는 /hexagonal-guard · /backend-api-check, FE 는 /fe-boundary-guard · /fe-api-check 중 해당하는 것을 돌린다.
3. 검증 명령을 실제로 돌린다.
   BE: cd backend && ./gradlew :service:<svc>:cleanTest :service:<svc>:check --no-build-cache
   FE: cd frontend && pnpm format:check && pnpm verify
4. 커밋하고 /pr 로 본문을 써서 develop PR 을 실제로 생성한다(--assignee @me, 바뀐 서비스 라벨). PR 이 만들어져야 배정이 끝난다.

지킬 것
- 공개 저장소다. 시크릿 · 서버 주소 · 개인정보를 코드 · 커밋 · PR 에 쓰지 않는다.
- git add -A / git add . / git stash 금지. 경로를 하나씩 스테이징한다.
- develop 동기화는 merge 가 아니라 rebase. 머지는 감독이 한다.
- PR 본문에 Issue Number: #<번호> 를 채우고 Closes 는 쓰지 않는다. PR 은 30파일 이내를 목표로 하고 넘으면 이유를 적는다.
- 엔티티 · 스키마가 바뀌면 운영용 DDL 을 PR 본문 "참고 사항" 에 적는다(dev 는 ddl-auto: update, prod 는 none). backend/core 를 바꾸면 배포가 필요한 서비스를 적고 그 라벨을 붙인다.
- BE 작업에서 화면 변경이 필요하면 FE 코드를 고치지 말고 필요한 내용을 이슈 댓글로 남긴다.
- 파일은 UTF-8 no BOM. 규칙의 정본은 CLAUDE.md 와 각 워크스페이스 docs/ 다.

보고 (한국어) — 감독은 이 대화를 읽지 못하고 GitHub 만 본다.
- 막혔을 때: 이슈 댓글로 차단 사유와 필요한 결정을 남긴다. 세션 링크는 적지 않는다.
- 완료 시: 실행한 검증 명령과 결과, 실행하지 못한 검증, 남은 조건을 PR 본문에 남긴다.
```
