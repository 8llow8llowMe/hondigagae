---
name: cloud-supervisor
description: "Claude Code 전용. 로컬 세션이 감독이 되어 `claude --cloud` 로 연 클라우드 세션(HG S1~S10)에 혼디가개 이슈를 맡기고 PR 까지 받는다. 세션 수·맡길 이슈·자동 머지를 먼저 묻고, 1분 PR 점검·rebase 머지와 5분 배정을 맡는다. /cloud-supervisor [start · status · pause · resume · stop] 요청이 트리거다."
argument-hint: "(없음 = 물어보고 시작) | start [세션 수] [#이슈,#이슈] [자동 머지: on|off] | status | pause [assign|merge] | resume | stop | tick pr | tick assign"
disable-model-invocation: true
---

# Cloud Supervisor

> **Claude Code 에서만 실행한다.** `.agents/skills/` 에도 같은 파일이 있는 것은 미러 규칙 때문이다.
> Codex·Cursor 에서 이 스킬을 읽었으면 실행하지 말고 Claude Code 로 호출하라고 알린다.

## 한눈에 보기

| 항목 | 내용 |
|------|------|
| **작업자** | `claude --cloud` 로 여는 Claude Code 클라우드 세션. 이름은 `HG S1`~`HG S10`, 세션 하나가 이슈 하나를 맡는다 |
| **감독** | 이 스킬을 호출한 로컬 세션 |
| **작업자 모델** | Opus 5.6 · effort high (`--model claude-opus-5-6 --effort high`). 작업자가 부르는 하위 에이전트는 `/orchestrator` 표를 따른다 |
| **작업자 권한** | 저장소 읽기·쓰기·명령 실행·자기 브랜치 push·PR 생성을 묻지 않고 진행한다([권한 절](references/operations.md#배정-메시지)). 세션은 `--permission-mode acceptEdits` 로 연다 |
| **작업자 순서** | `/issue-start` → `/orchestrator` → 검증 → `/pr` |
| **감독이 하는 일** | 묻기 → 세션 열기 → 배정 → PR 점검·머지 → 이슈 정리 |
| **진행 확인** | GitHub 의 브랜치·PR·체크·이슈 댓글. 감독은 작업자의 대화를 읽지 않는다 |

| 하려는 일 | 명령 |
|-----------|------|
| 새 세션 열기 | `scripts/open-slot.ps1 -Name 'HG S1' -Message '<첫 메시지>'` ([방법](references/setup.md#3-세션-열기)). 숨긴 콘솔에서 실행하고 세션 ID 를 돌려준다 |
| 지시 보내기 | `claude -p --cloud <세션 ID> < <메시지 파일>` ([방법](references/setup.md#4-지시-보내기)) |
| 세션 화면 보기 | 사용자가 claude.ai/code 링크로 본다 |

## 호출하면 먼저 묻는다 (필수)

인자가 없거나 `start` 에 빠진 값이 있으면 **AskUserQuestion 한 번으로 빠진 것만** 묻는다.
묻기 전에 열린 PR·열린 이슈·기존 장부를 조회해 선택지에 실제 값을 넣는다.

| 질문 | 선택지 |
|------|--------|
| 클라우드 세션을 몇 개 쓸까요? | 1개(처음이면 추천) · 3개 · 5개 · 10개 |
| 새로 열까요, 열어 둔 세션을 쓸까요? | 새로 열기 · 기존 세션 쓰기(세션 ID 나 링크를 받는다) |
| 어떤 이슈를 맡길까요? | [이슈 고르기](references/operations.md#이슈-고르기) 로 고른 묶음 2~3개. 묶음마다 영역(`[BE]`·`[FE]`·`[INFRA]`)을 적는다 |
| CI 를 통과한 PR 을 자동으로 머지할까요? | 보고만 · 자동 머지 (**머지하면 라벨이 가리키는 서비스가 dev 에 배포된다**고 설명에 적는다) |

- **`[FE]` 이슈는 사용자가 이번 시작에서 고른 경우에만 맡긴다.** 프론트 담당자가 따로 있어 기본 후보에 넣지 않는다.
- 열린 이슈가 세션 수보다 적으면 그 사실을 알리고 세션 수를 줄이도록 권한다.
- 장부가 이미 있으면 먼저 "이어서 할까요, 새로 시작할까요?"를 묻는다.
- 답을 받으면 슬롯별 배정표(슬롯·이슈·소유 경로)를 짧게 보여 주고 [시작 순서](references/setup.md)로 들어간다. 이미 답한 것은 다시 묻지 않는다.

## 실행 모드

| 호출 | 동작 |
|------|------|
| `/cloud-supervisor` · `start …` | 위 질문 → [시작 순서](references/setup.md) → 예약 두 개 |
| `status` | 조회만 한다. 슬롯별 상태, 열린 PR 과 머지 대기 사유, 다음 예약, 사용자 결정 대기 |
| `pause [assign\|merge]` | 해당 예약만(생략하면 둘 다) 멈춘다. 배정과 PR 은 그대로 둔다 |
| `resume` | 장부와 GitHub 를 다시 맞추고 예약을 다시 건다. 자동 머지는 다시 확인한다 |
| `stop` | 예약을 지우고 최종 상태를 보고한다. 클라우드 세션은 끄지 않는다 |
| `tick pr` · `tick assign` | 예약이 부르는 한 회차: [PR 점검](references/operations.md#1분-pr-점검) · [배정](references/operations.md#5분-배정) |

## 지킬 것 (필수)

**작업자**
- 로컬 하위 에이전트로 슬롯을 대신하지 않는다. 세션을 열 수 없으면 실제 오류와 실행할 명령을 사용자에게 건넨다.
- 배정 메시지의 `권한` 절을 빼거나 늘리지 않고 그대로 보낸다. 그 절의 예외만 사용자에게 올린다.

**감독**
- 사용자 화면에 터미널 창을 띄우지 않는다.
- 코드를 직접 고치지 않는다. 조회·배정·머지·이슈 정리·장부 기록만 한다.
- 자동 머지는 사용자가 이번 시작에서 승인한 범위에서만 한다. 명령은 아래 하나이고 `--admin` 은 쓰지 않는다.

  ```bash
  gh pr merge <N> -R 8llow8llowMe/hondigagae --rebase --match-head-commit <확인한 HEAD>
  ```

- **릴리스(develop → main)는 이 스킬이 다루지 않는다.** 운영 배포이고 머지 방식도 다르다([docs/git-workflow.md](../../../docs/git-workflow.md) §7).
- 운영 DDL·데이터 이관·수동 배치 실행은 배정하지도 실행하지도 않는다.
- 선정되지 않은 AI 기능 후보는 이슈가 있어도 배정하지 않고 사용자에게 묻는다(루트 `CLAUDE.md`).
- 보고는 한국어로, 변화가 있을 때만 한다. 없으면 `변화 없음` 한 줄.

**장부**는 저장소 밖 `../hondigagae-wt/.tmp/cloud-supervisor/` 에 둔다([형식](references/setup.md#장부)). 저장소가 공개라 세션 ID·링크를 이슈·PR 에 옮기지 않는다. 토큰·개인정보는 장부에도 쓰지 않는다.
