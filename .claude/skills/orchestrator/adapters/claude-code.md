# Claude Code 어댑터

Claude Code에서 `orchestrator`를 실행할 때의 모델·추론 강도 선택이다. 작업 유형과 `T0`–`T3` 판정은 [SKILL.md](../SKILL.md)를 따른다. 역할 파일과 권한의 정본은 [docs/claude-agents.md](../../../../docs/claude-agents.md)다.

## 호출

- 명시 호출: `/orchestrator 작업 내용`
- **Agent 도구를 부를 때마다 아래 표의 `model`과 `effort` 인자를 지정한다.** 이 문장이 `effort`를 넘기라는 명시적 지시다. 호출 인자가 역할 파일보다 우선한다.
- 역할 파일의 frontmatter는 직접 호출할 때 쓰는 기본값이다.
- 하위 에이전트는 대화 기록을 보지 못한다. 경로·브랜치·이슈 번호·결정 사항·원하는 출력을 프롬프트에 담는다.

## 복잡도별 모델과 추론 강도

| 역할 | T0 | T1 | T2 | T3 |
|------|----|----|----|----|
| `explorer` | 생략 | `haiku` / `medium` | `haiku` / `medium` | `haiku` / `high` |
| `crud-implementer` | `sonnet` / `medium` | `sonnet` / `medium` | `implementer`로 재분류 | `implementer`로 재분류 |
| `implementer` · `be-executor` · `fe-implementer` | 메인이 직접 또는 `crud-implementer` | `opus` / `medium` | `opus` / `high` | `opus` / `xhigh` |
| `refactorer` | 호출하지 않음 | `opus` / `medium` | `opus` / `high` | `opus` / `xhigh` |
| `bug-investigator` | 호출하지 않음 | `opus` / `high` | `opus` / `high` | `opus` / `xhigh` |
| 검토 역할 (`reviewer` · `be-*-reviewer` · `fe-*-reviewer`) | 생략 가능 | `opus` / `medium` | `opus` / `high` | `opus` / `high`, 위험 신호가 걸린 영역은 `xhigh` |
| `fe-spec-writer` | 호출하지 않음 | `opus` / `medium` | `opus` / `high` | `opus` / `high` |
| `fe-api-contract` · `fe-test-author` | 생략 가능 | `sonnet` / `medium` | `sonnet` / `medium` | `sonnet` / `high` |
| `architect` | 호출하지 않음 | 호출하지 않음. 설계가 필요하면 `T2`로 올린다 | `fable` / `xhigh` | `fable` / `xhigh` |
| `git-ops` | 단일 명령은 메인이 직접 | `haiku` / `low` | `haiku` / `low` | `haiku` / `low` |

- 같은 일이 두 번 실패하면(검증 실패, 같은 지적 반복) `effort`를 먼저 한 단계 올리고, 그다음 `model`을 올린다.
- `max`는 표에 없다. `T3`에서 `xhigh`로도 풀리지 않은 원인 분석이나 반려된 설계의 재작성에만 쓰고 이유를 보고한다.
- 모델을 쓸 수 없는 계정이면 바로 아래 등급(`fable` → `opus` → `sonnet`)으로 내리고 보고에 적는다.

## 위임하지 않는 일

- 위치를 아는 파일 몇 개 읽기, `git status`, 커밋 한 번. 하위 에이전트는 새 컨텍스트로 시작해 띄우는 비용이 더 크다.
- 범위 결정, 검토 의견의 수용·반려, 완료 판단. 메인 세션이 직접 한다.

## 이슈부터 PR까지

- 착수는 `/issue-start <번호>`, PR 본문과 생성은 `/pr`을 쓴다.
- 서로 겹치지 않는 이슈 여러 개를 클라우드 세션에 나눠 맡길 때는 사용자가 `/cloud-supervisor`를 직접 호출한다.

## 예시

회원 닉네임 수정 API, 위치와 계약이 분명할 때:

- `TYPE: FEATURE`, `COMPLEXITY: T0`
- `crud-implementer` → `sonnet` / `medium`, 대상 테스트만 실행

소셜 로그인 토큰 재발급이 멀티 인스턴스에서 간헐적으로 실패할 때:

- `TYPE: BUG`, `COMPLEXITY: T3` (인증, 멀티 인스턴스 race, 원인 미상)
- `explorer` → `haiku` / `high`, `bug-investigator` → `opus` / `xhigh` (읽기 전용이라 병렬)
- 원인 확정 후 `be-executor` → `opus` / `xhigh`
- `be-security-reviewer` → `opus` / `xhigh`, `reviewer` → `opus` / `high` (병렬)
