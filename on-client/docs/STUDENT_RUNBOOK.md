# 케셰브(KESHEV) — 21단계 학생 실행 설명서 및 시스템 구성도

> 범위: 저장소 `graypork/choi-bujang-secret-vault`의 `on-client/` 보안 Agent. 기존 1~12단계 자료실 프로젝트의 루트 `README.md`는 과거 기록이므로 이 문서로 덮어쓰지 않는다. 이 문서는 코드 및 앞 단계의 실제 화면 확인에 근거하며, 미확인 항목을 성공으로 간주하지 않는다.

## 1. 목적·기능·지원 환경

케셰브는 사용자가 자신의 로그인 신원·기기·세션, 업무 앱 접근 판정, 접속 기록과 XDR 경보, AI 연결·사건 설명·조치 상태, 설치 패키지의 OSV 공개 취약점 조회 결과를 확인하는 로컬 보안 Agent 앱이다. **제공 화면과 학생 구현 표시를 구분**한다. 예제 자료(demo)는 실제 SDP/XDR 또는 AI 연결 성공이 아니다.

| 항목 | 코드/문서에서 확인한 값 | 확인 범위 |
|---|---|---|
| 앱 패키지 | `on-client/package.json`: `alekov-client-starter` 0.2.21 | 저장소 파일 확인 |
| Node.js | `package.json` engines: `24.19.0`; `tools/start-alekov.ps1`은 22~24 허용, 24.19.0 권장 | 저장소 파일 확인. 사용자 PowerShell에서 `v24.19.0` 확인 |
| 운영 환경 | Windows PowerShell, Node.js, Git(버전 관리·제출용), PC 브라우저 | 제공 실행 도구 및 기존 Windows 실행 기록 |
| npm 외부 의존성 | `on-client/package.json`에 dependencies/devDependencies 없음 | 코드 확인. 다른 폴더의 의존성과 혼동하지 않음 |
| 앱 서버 | `on-client/src/server.mjs` | 코드 확인 |
| 기본 포트 | `ON_PORT` 미설정 시 5189 | 서버 코드 확인 |
| 기본 주소 | `http://127.0.0.1:5189/` | 이전 로컬 데모 화면 확인 |
| 비밀 설정 | 코드·문서·커밋에 기록하지 않음. `.env.example`은 비밀 없는 견본 | 파일 확인 |

이 문서의 실행 절차는 **Windows 로컬 개발용 앱**을 대상으로 한다. 설치형 전체 앱은 별도의 승인된 바로가기/실행 호스트를 사용하며, 아래 명령으로 대신 실행하지 않는다. macOS/Linux에서 `start-alekov.ps1` 실행은 확인하지 않았다.

## 2. 실제 폴더 구조와 담당 경계

아래는 저장소에서 직접 확인한 경로다. `on-client`가 앱 폴더이며 Git 최상위 폴더는 그 상위다.

```text
케셰브-방어전/                     ← Git 저장소 최상위
├─ README.md                      ← 기존 1~12단계 기록, 수정하지 않음
├─ aleph.config.json              ← 기존 단계 설정, 이번 단계 수정하지 않음
└─ on-client/                     ← 케셰브 앱 폴더
   ├─ README.md                   ← 제공된 앱 안내
   ├─ package.json                ← start/demo/check 명령 및 Node 버전
   ├─ .env.example                ← 비밀 없는 설정 견본
   ├─ tools/start-alekov.ps1      ← 제공된 Windows 실행 도구
   ├─ src/server.mjs              ← 제공된 로컬 HTTP 서버
   ├─ src/engine.mjs              ← 제공된 엔진 연결/데모 진입
   ├─ src/vulnerabilities/project-scan.mjs  ← 제공된 패키지 조회 모듈
   ├─ public/index.html           ← 제공된 화면
   ├─ public/app.js               ← 제공된 화면 제어·요청
   ├─ student/extension.mjs       ← 학생 작성 표시 함수
   └─ docs/
      ├─ STUDENT_LAUNCH_GUIDE.md  ← 제공된 기존 실행 안내
      ├─ CONNECTION_TROUBLESHOOT.md ← 제공된 장애 안내
      └─ STUDENT_RUNBOOK.md       ← 21단계 학생 작성 문서(현재 파일)
```

학생 표시 함수는 `createStudentView()`가 반환하는 `renderIdentity`, `renderDecision`, `renderEvents`, `renderStatus`, `renderAiConnection`, `renderExplanation`, `renderAction`, `renderVulnerabilities`다. 함수는 제공된 데이터의 표시를 담당하며 서버의 접근 판정·AI 호출·보안 조치 집행·OSV 조회를 직접 수행하지 않는다. `renderEvents` 내부 `renderList` 등은 구현 보조 함수다.

## 3. 새 PowerShell에서 실행하기

**프로젝트 Git 최상위 경로**(이전에 사용자가 확인한 Windows 경로):

```text
C:\Users\User\AppData\Local\ALEPH\Workbench\projects\케셰브-방어전
```

1. **새 PowerShell 창**을 열고 아래 명령으로 실제 프로젝트 위치와 실행 환경을 확인한다. 경로가 다른 PC에서는 본인의 실제 경로로 바꾼다.

```powershell
cd "$env:LOCALAPPDATA\ALEPH\Workbench\projects\케셰브-방어전"
git status --short
git rev-parse --show-toplevel
node --version
npm.cmd --version
cd on-client
```

`git status --short`가 변경 파일을 보여 주면 내용을 확인하고 보존한다. `git reset --hard`, 강제 정리, 무단 덮어쓰기를 하지 않는다. `node --version`은 사용자 PowerShell에서 `v24.19.0`, `npm.cmd --version`은 `11.17.0`으로 확인했다.

2. **기본 실행**: 앱 폴더(`on-client`)에서 제공 실행 스크립트를 실행한다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

기대 시작 신호: `케셰브가 켜졌습니다. 브라우저에서 http://127.0.0.1:5189/ 을 여세요.`와 `서버가 응답한 것만 확인했습니다. AI 연결 상태는 화면에서 따로 확인해 주세요.`. 이는 **로컬 HTTP 서버 응답 확인**이지 SDP/XDR·AI 연결 성공이 아니다. 브라우저에서 `http://127.0.0.1:5189/`에 접속하여 `보호 현황`과 `보안 기록`을 확인한다.

3. **예제 자료로 화면 확인**: 기본 실행과 **동시에 같은 포트로 켜지 않는다**. 실행 중인 서버를 먼저 종료한 뒤 앱 폴더에서 아래를 실행한다.

```powershell
npm.cmd run demo
```

`package.json`의 `demo`는 `node src/server.mjs --demo`다. 브라우저 주소는 동일하다. 화면의 `예제 데이터(demo) · 실제 연결 아님`을 확인한다. 이전 실제 데모 확인에서는 로그인·기기·세션, `renderAction`의 `아직 미실행(idle)`, `renderVulnerabilities`의 `not_configured`가 표시됐다. 이 결과는 운영 연결 검증이 아니다.

4. **문법 확인**(별도 PowerShell 또는 서버 종료 후 앱 폴더에서):

```powershell
npm.cmd run check
```

`check`는 `node --check student/extension.mjs`만 실행한다. 이전 20단계에서 오류 없이 완료했지만 서버·AI·OSV 통합 시험은 아니다. `npm start`는 `node src/server.mjs`이며 제공 실행 도구의 환경·포트 사전 점검을 대신하지 않는다.

5. **종료**: 실행 중인 PowerShell 창에서 `Ctrl+C`. **재실행**: 종료 후 같은 앱 폴더에서 2번 명령을 다시 실행. 포트 충돌 시 기존 프로세스를 임의 종료하지 말고 `start-alekov.ps1 -Port 5190`을 사용하고 주소를 `http://127.0.0.1:5190/`으로 바꾼다.

## 4. 시스템 구성도 — 실제 모듈·데이터 흐름

```mermaid
flowchart TD
  B["사용자 브라우저<br/>127.0.0.1:5189"] -->|HTTP 요청/화면 수신| S["로컬 Node HTTP 서버<br/>on-client/src/server.mjs"]
  S --> P["제공 화면/클라이언트<br/>public/index.html · public/app.js"]
  P --> V["학생 표시 계층<br/>student/extension.mjs"]
  S --> E["엔진 어댑터/SDP 호스트 연결<br/>src/engine.mjs · src/engine/sdp-host-config.mjs"]
  E -.->|운영자 연결·검증 시에만| X["외부 접근 제어·XDR 시스템"]
  S --> A["제공 AI 연결/서비스<br/>src/ai/service.mjs · src/connection/manager.mjs"]
  A -.->|계정·앱 승인·권한 확인 시에만| G["AI 게이트웨이(CLCO)"]
  S --> O["제공 패키지 조회<br/>src/vulnerabilities/project-scan.mjs"]
  O -.->|승인된 공개 패키지만| D["OSV 공개 취약점 정보"]
```

**글로 쓴 동일 구성**: 브라우저는 로컬 서버의 `/`, `/app.js`, `/student/extension.mjs` 등 정적 리소스와 `/api/*` 요청을 사용한다. 로컬 서버는 제공 엔진/연결 모듈을 통해 신원·업무 앱 접근 판정·접속 기록·XDR 자료를 요청한다. 외부 SDP/XDR 시스템과의 연결은 별도 설정·검증이 필요하다. AI 연결은 제공 서버의 AI/연결 서비스와 승인된 AI 게이트웨이 경유이며, 브라우저에서 비밀 키를 입력하지 않는다. 설치 패키지 조회는 제공 스캐너가 승인된 공개 대상에 대해 OSV 결과를 확인한다. **학생 `extension.mjs`는 이 결과를 화면에 표현할 뿐 서버 연결이나 OSV 조회를 대신하지 않는다.** 화살표는 코드상의 관계이며 실제 운영 연결이 성공했다는 뜻이 아니다.

관련 코드에서 확인한 서버 경로에는 `GET /api/me`, `GET /api/apps`, `GET /api/events`, `GET /api/devices`, `GET /api/sessions`, `POST /api/access`, `POST /api/ai/check`, `POST /api/ai/explain`, `GET /api/vulnerabilities`가 있다. 각 API의 정상 응답은 운영 연결과 현재 권한에 따라 달라진다.

## 5. 제공 기능과 학생 작성 기능 구분

| 기능 | 제공 부분(변경하지 않음) | 학생 작성 부분 | 확인 상태 |
|---|---|---|---|
| 사용자·기기·세션 | `src/server.mjs`, `public/app.js`의 조회·화면 | `renderIdentity`, `renderStatus` | 예제 화면 표시 확인; 실제 신원 연결 미확인 |
| 업무 앱 접근 판정 | 제공 엔진·`/api/access` | `renderDecision` | 코드 확인; 실제 외부 판정 미확인 |
| 접속 기록·XDR 경보 | 제공 엔진·`/api/events` | `renderEvents` | 코드 확인; 실제 운영 기록 미확인 |
| AI 앱 연결/점검 | 제공 연결 서비스·`/api/ai/check` | `renderAiConnection` | 연결 전 화면 확인; 실제 AI 응답 미확인 |
| 사건 설명 | 제공 AI 서비스·`/api/ai/explain` | `renderExplanation` | 코드 확인; 실제 유료 AI 호출 미실행 |
| 조치 제안/실행 결과 | 제공 조치 서비스·`/api/actions/*` | `renderAction` | 19단계 `idle` 실제 화면 확인, 모의 상태 검사; 실제 조치 미실행 |
| 패키지·OSV 조회 | 제공 `project-scan.mjs`·`/api/vulnerabilities` | `renderVulnerabilities` | 20단계 `not_configured`·재조회 시각 실제 화면 확인, 모의 렌더링 11/11; 정확한 설치 버전 및 취약점 실조회 미확인 |
| 로컬 실행/메뉴 | `tools/start-alekov.ps1`, `src/server.mjs`, `public/app.js` | 학생 변경 없음 | 이전 데모 접속 확인; 새 PowerShell 실행·HTTP 응답 확인, 동일 명령 재실행 성공 메시지 확인; 종료 과정 미확인 |

`renderVulnerabilities`의 `not_configured`는 `PROJECT_NOT_CONFIGURED`에 따른 **조회 대상 프로젝트 설정 필요**를 뜻한다. `not_checked`는 미조회, `partial`은 일부 실패, `none_found`는 **조회 범위에서 알려진 항목 없음**이다. 어느 것도 앱 전체의 안전을 보장하지 않는다. 설정·승인 목록은 담당자 소관이며 학생이 임의로 바꾸지 않는다.

## 6. 오류·장애별 확인과 복구 순서

| 관측 메시지/상태 | 먼저 확인할 것 | 복구/다음 행동 |
|---|---|---|
| `Node.js 가 없습니다`, 버전 경고 | 새 PowerShell의 `node --version` | 지원 버전(22~24, 기준 24.19.0) 확인 후 재실행 |
| `앱 폴더가 아닙니다` | `Get-Location`, `on-client/package.json` 존재 여부 | 실제 `on-client`로 이동하여 재실행 |
| `포트 5189 를 다른 프로그램이 쓰고 있습니다` | 이미 켜진 로컬 서버/포트 | 실행 중 서버 확인, 임의 종료하지 않고 `-Port 5190` 사용 |
| 서버가 지정 시간 안에 시작되지 않음 | PowerShell 출력·서버 실행 위치 | 제공 실행 안내의 오류 절차 확인 후 재시도; AI 연결 성공으로 해석 금지 |
| `ENGINE_NOT_CONNECTED`, `SUBJECT_SCOPE_UNVERIFIED` | SDP 연결 설정 및 현재 신원 검증 여부 | 운영자에게 연결·등록 확인 요청; 예제 자료로 실제 연결을 대체하지 않음 |
| `CONTRACT_MISMATCH`, `ENGINE_RESULT_UNVERIFIED` | 응답 형식·조회 범위·확인 시각 | 화면에서 직접 `다시 불러오기`, 반복되면 안전한 도움정보로 담당자 문의 |
| `ON_AI_PROVISIONING_PENDING`, `WB_CLCO_AUTH_REQUIRED` | 계정 연결·AI 앱 승인 상태 | 제공 화면의 승인/점검 절차와 운영자 안내 확인; 키를 입력·복사하지 않음 |
| `WB_CLCO_RATE_LIMITED`, `WB_CLCO_TIMEOUT` | 요청 제한·시간 초과 | 잠시 후 제공 화면의 점검 버튼을 직접 다시 사용; 자동 성공 처리 금지 |
| `PROJECT_NOT_CONFIGURED` / `not_configured` | 공개 조회 대상 프로젝트 설정 여부 | 담당자 설정 대기. `취약점 없음`으로 표시하지 않음 |
| `not_checked`, `partial`, `unverifiable` | 조회 여부·부분 결과·lock 파일 확인 가능 여부 | 받은 취약점 ID 보존, 미조회/실패를 `none_found`와 구분; 담당자에게 범위 확인 |
| 조치 `unknown`, `pending` | 제공 서버의 접수증·관측 결과 | ACK만으로 효과 성공 판단 금지. 제공 화면의 결과 재조회 사용 |

상세 오류 코드는 제공된 `on-client/docs/CONNECTION_TROUBLESHOOT.md`와 `STUDENT_LAUNCH_GUIDE.md`를 따른다. `Ctrl+C`는 로컬 앱 프로세스 종료이며 이미 서버에 전달된 보안 조치의 취소가 아니다.

## 7. 확인 기록·미확인 범위

- **저장소 코드 직접 확인**: `package.json`의 버전/스크립트, `src/server.mjs`의 진입·라우트, `tools/start-alekov.ps1`의 버전/포트/시작 메시지, `student/extension.mjs`의 학생 표시 함수, 기존 안내 문서. 이 확인은 명령 실행이나 운영 연결을 뜻하지 않는다.
- **이전 사용자 PowerShell 실행 결과**: `git pull --ff-only origin main`으로 20단계 변경 반영, `npm.cmd run check`가 오류 없이 종료됨. 새 PowerShell에서 제공 실행 도구로 로컬 서버 시작 및 HTTP 응답 메시지를 확인했다.
- **실제 사용자 브라우저 결과**: `renderAction`의 `idle` 표시·재확인, `renderVulnerabilities`의 `ok / not_configured` 및 갱신된 `checkedAt` 확인. 예제 데이터와 설정 미완료 상태이므로 실제 외부 시스템의 성공을 증명하지 않는다.
- **이전 모의 렌더링**: 20단계 상태/부분 결과 테스트 11/11, 19단계 상태 모의 검사 13/13. 실제 서버·브라우저의 모든 상태에 대한 통합 검사는 아니다.
- **미확인**: 사용자 PC의 Git 버전 출력, `Ctrl+C` 종료 과정 자체의 출력 및 종료 후 접속 불가 확인, SDP/XDR 실연동, AI 게이트웨이 실연동, 실제 보안 조치 효과, 설치 패키지의 정확한 OSV 결과, 패키지 조회 중 취소/늦은 응답 차단, 공식 21단계 판정.
- **21단계 실행 검증(2026-11-24, 사용자 제공 출력)**: 새 PowerShell에서 `start-alekov.ps1` 실행 시 `계정 연결 준비가 끝났습니다`, `케셰브가 켜졌습니다`, `서버가 응답한 것만 확인했습니다`가 표시됐다. 실제 브라우저에서 `보호 현황`·`업무 앱`·`보안 기록`, 학생 `renderIdentity`·`renderStatus`·`renderAiConnection`·`renderVulnerabilities`가 표시됐다. 엔진은 `ENGINE_NOT_CONNECTED`, AI는 점검 전, OSV는 `idle`로 표시됐다. 이후 동일 실행 명령의 서버 시작 메시지를 다시 확인했다. 이전 서버를 `Ctrl+C`로 종료한 과정은 별도 출력이 없어 미확인이다. PC 상태의 CPU·메모리·디스크 등도 `이번 조회 확인 불가`였으므로 측정 성공으로 기록하지 않는다.
- **제출**: 21단계는 과제 화면에서 저장소 URL·40자리 커밋을 직접 입력하고, 비공개 저장소이면 공식 원문 전달 도구의 JSON을 해당 커밋으로 생성해 첨부한다. 제출 및 공식 판정은 학생이 직접 수행한다. 이 문서 작성만으로 통과를 주장하지 않는다.
