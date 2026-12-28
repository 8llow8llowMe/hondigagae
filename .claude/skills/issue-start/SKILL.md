---
name: issue-start
description: "혼디가개(hondigagae) GitHub 이슈 번호로 작업을 시작한다. 이슈를 읽어 규칙대로 브랜치명을 만들고 최신 origin/develop 에서 분기(또는 워크트리 생성)한 뒤 작업 계획을 정리한다. /issue-start 12, '12번 이슈 시작하자', '이슈 브랜치 따줘', '워크트리 파줘' 요청이 트리거다."
argument-hint: "<이슈 번호> [--worktree]"
context: fork
agent: git-ops
model: haiku
effort: low
background: false
---

# Issue Start

이슈 하나의 작업을 규칙대로 시작한다. 대화 기록 없이 실행될 수 있으므로 필요한 정보는 인자와 저장소에서만 얻는다.
이슈가 아직 없으면 `/issue` 로 먼저 만든다.

## Read First

- [docs/git-workflow.md](../../../docs/git-workflow.md) §3 브랜치, §4-1 작업 트리 공유

## 절차

1. **이슈 읽기** — `gh issue view <번호> --json number,title,state,assignees,labels,body`
   - 닫힌 이슈면 멈추고 알린다. 담당자가 다른 사람이거나 비어 있으면 보고에 적는다.

2. **브랜치명 만들기** — `<type>/<영역>/<번호>-<요약>`

   | 제목 | 값 |
   |------|-----|
   | `feat` → `feature`, 그 외 타입은 그대로 | `type` |
   | `[BE]` → `be`, `[FE]` → `fe`, `[INFRA]` → `infra`, `[DOCS]`·양쪽 → `common` | `영역` |
   | 제목 요약을 영문 kebab-case 2~4단어로 | `요약` |

   예: `[FE] feat: 장소 상세 화면 구현` (#12) → `feature/fe/12-place-detail`

3. **모드 결정** — `git status --short`
   - `--worktree` 가 있거나 커밋되지 않은 변경이 있으면 **워크트리 모드**다. `git stash` 로 치우지 않는다.
   - 그 외에는 현재 작업 트리에서 분기한다.

4. **분기**

   ```bash
   git fetch origin
   # 기본
   git switch --no-track -c <브랜치명> origin/develop
   # 워크트리 모드 — 저장소 밖 hondigagae-wt/<번호>-<요약>
   MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
   git worktree add --no-track -b <브랜치명> "$MAIN/../hondigagae-wt/<번호>-<요약>" origin/develop
   ```

   - `--no-track` 을 빼면 upstream 이 `origin/develop` 으로 잡혀 맨 `git push` 가 develop 을 향할 수 있다. upstream 은 첫 푸시 `git push -u origin HEAD` 가 잡는다.
   - 같은 이름의 브랜치나 워크트리가 이미 있으면 새로 만들지 않고 멈춰서 보고한다.

5. **작업 계획 출력** — 이슈의 `작업 상세 내용` 을 그대로 가져와 순서를 매긴다. 없는 요구사항을 지어내지 않는다.
   - 새 컨텍스트·서비스면 `/backend-feature-bootstrap`, 새 화면이면 `/fe-feature-bootstrap` 을 권한다.
   - 비단순 작업이면 `/orchestrator` 로 분류를 권한다.

## 출력

```text
ISSUE START
===========
Issue:    #12 [FE] feat: 장소 상세 화면 구현
Branch:   feature/fe/12-place-detail (from origin/develop @ <short sha>)
Worktree: <절대 경로>   (워크트리 모드일 때만 — 이후 작업은 이 경로에서)
Assignee: <로그인>   Labels: frontend-web

Read First:
- frontend/CLAUDE.md
- ...

Plan:
1. ...

Done When:
- ...
```

## Rules

- 커밋·푸시는 하지 않는다. 브랜치(워크트리) 생성과 계획까지만 한다.
- 커밋 제목에는 `(#번호)` 를 붙이도록 안내한다: `[FE] feat: 장소 상세 화면 구현 (#12)`.
