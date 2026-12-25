# 시작 순서

## 1. 묻기

[SKILL.md](../SKILL.md) 의 질문으로 세션 수·새로/기존·이슈·자동 머지를 정한다.

## 2. 점검

1. `git fetch origin develop` 뒤 `claude --version` · `gh auth status` · `git rev-parse origin/develop` 을 확인한다. GitHub 쓰기 권한이 없으면 자동 머지를 끈다.
2. 다른 PC 의 감독은 여기서 보이지 않는다. 장부에 없는 배정·머지 흔적이 있으면 시작하기 전에 사용자에게 묻는다.
3. 클라우드 환경은 사용자의 기본 환경을 그대로 쓴다. 환경이 없다는 오류가 날 때만 `/remote-env` 를 안내한다. 비밀값은 사용자가 환경에 직접 넣고 감독은 키 **이름**만 다룬다.

## 3. 세션 열기

`claude --cloud "<설명>"` 은 대화형 터미널이 있어야 새 세션을 만든다. [`open-slot.ps1`](../scripts/open-slot.ps1) 이 숨긴 콘솔에서 실행하고 화면에서 세션 ID 를 읽는다. PowerShell 도구, 저장소 루트에서:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .claude\skills\cloud-supervisor\scripts\open-slot.ps1 -Name 'HG S1' -Message '너는 hondigagae 작업자 HG S1 이다. 곧 감독의 배정 메시지가 온다. 배정 메시지를 받기 전에는 작업하지 마라.' | Out-String
```

- **`| Out-String` 을 빼지 않는다.** 스크립트가 콘솔을 떼었다 붙이므로 출력을 파이프로 받지 않으면 세션 ID 가 화면에 나오지 않는다.
- 마지막 줄의 `SESSION_ID=session_…` 를 장부에 적는다. 메시지에 따옴표와 줄바꿈을 넣지 않는다.
- 세션을 만들지 않고 숨긴 콘솔 동작만 확인하려면 `-DryRun` 을 붙인다.
- **S1 을 먼저 열어 §4 로 배정하고, 이슈 번호가 든 원격 브랜치가 올라오는지 본다.** `git ls-remote --heads origin` 을 백그라운드 대기로 최대 15분 확인한다. 올라오면 환경·스킬·GitHub 권한이 정상이므로 나머지를 연다.
- 15분 안에 브랜치도 이슈 댓글도 없으면 나머지를 열지 말고 사용자에게 S1 화면의 오류 문구를 요청한다. `Setup script failed` 면 사용자가 claude.ai/code 환경 설정을 고친 뒤 **새 세션**을 열어야 한다.
- 클라우드 세션은 `bypassPermissions` 를 지원하지 않아 `acceptEdits` 로 연다. 그래도 허용을 물으면 사용자가 세션 화면에서 모드를 `Accept edits` 로 바꾼다.
- `NO_SESSION_ID` 로 끝나면 바로 다시 열지 않는다. 세션이 이미 만들어졌을 수 있으니 claude.ai/code 목록 확인을 요청한다.
- Windows 가 아니거나 스크립트가 실패하면 아래 명령을 사용자에게 건넨다.

  ```bash
  claude --cloud '<첫 메시지>' -n 'HG S1' --ref develop --model claude-opus-5-6 --effort high --permission-mode acceptEdits
  ```

- **기존 세션 쓰기**: 받은 ID·링크를 장부에 적고 §4 로 배정한다. 만들 때의 모델과 권한 모드를 유지할 수 있으므로, 바꿔야 하면 사용자에게 화면에서 바꿔 달라고 한다.

## 4. 지시 보내기

[배정 메시지](operations.md#배정-메시지)를 장부 폴더의 `messages/<배정 키>.txt`(UTF-8 no BOM)로 쓰고 Bash 도구에서 보낸다.

```bash
claude -p --cloud <세션 ID> < <메시지 파일>
```

- 성공은 **전달**을 뜻할 뿐 착수가 아니다. 착수는 원격 브랜치나 PR 로 확인한다.
- 실패하면 같은 메시지를 바로 다시 보내지 않는다. 이미 전달됐을 수 있으니 사용자에게 세션 화면 확인을 요청한다.

## 5. 예약 걸기

`CronList` 로 같은 예약이 없는지 보고 `CronCreate` 로 건다.

| 예약 | cron | prompt |
|------|------|--------|
| PR 점검 | `* * * * *` | `/cloud-supervisor tick pr` |
| 배정 | `*/5 * * * *` | `/cloud-supervisor tick assign` |

- 예약은 감독 세션이 켜져 있고 유휴일 때만 돈다. 회차 안에서 빌드·테스트를 돌리거나 오래 기다리지 않는다.
- `pause`·`stop` 은 `CronDelete` 로 지운다.

## 장부

경로: `../hondigagae-wt/.tmp/cloud-supervisor/`. `ledger.json` 은 현재 상태이며 쓰기 전에 다시 읽는다.

```json
{
  "repo": "8llow8llowMe/hondigagae",
  "base": "develop",
  "autoMerge": { "enabled": false, "approvedAt": null, "scope": "develop 대상 · CI 통과 · 장부에 등록된 PR" },
  "assign": { "enabled": true, "areas": ["BE", "INFRA"], "priority": ["#12", "#34"] },
  "crons": { "pr": "<job id>", "assign": "<job id>" },
  "slots": {
    "S1": {
      "session": "<session_… 또는 링크>", "name": "HG S1", "status": "RUNNING",
      "issue": 12, "key": "S1-12-1", "branch": "fix/be/12-...", "baseSha": "<develop SHA>",
      "pr": 345, "head": "<SHA>", "notified": ["345:<SHA>:CI_FAILED"], "updatedAt": "2026-12-25T10:05"
    }
  },
  "waitingUser": ["#34 결정"]
}
```

슬롯 상태: `IDLE` · `WAITING`(보냄, 착수 미확인) · `RUNNING`(브랜치 확인) · `PR_OPEN` · `BLOCKED`(사유 필수) · `DONE`(머지 확인).

`log.md` 에는 변화가 있던 회차만 한 줄씩 적는다: `2026-12-25 10:05 · S1 · #345 머지 a1b2c3d · #12 닫음`.
