# 케셰브 22단계 — 새 환경 재현 및 릴리스 기록

## 릴리스 식별
- 저장소: https://github.com/graypork/choi-bujang-secret-vault.git
- 브랜치: main
- 실제 재현 기준 커밋: ce4487ae2f92598c86a0809ab71f21630d813a07
- 패키지 버전: 0.2.21 (alekov-client-starter), 변경 없음.
- 릴리스 상태: **검증 중인 버전**. 운영 인증 또는 공식 통과가 아니다.
- 이 문서를 추가한 커밋은 위 실행 기준 커밋과 구분한다. 최종 제출 SHA는 문서 커밋 이후 Git으로 확인하고 별도 재현 기록 및 제출 JSON과 일치시킨다. 이 문서 자체는 후속 커밋의 실행 성공을 주장하지 않는다.
- 21단계 실행 및 구성도: [STUDENT_RUNBOOK.md](STUDENT_RUNBOOK.md). 제공/학생 경계: [IMPLEMENTATION_CONTRACT.md](IMPLEMENTATION_CONTRACT.md).

## 1. 학생 직접 재현 기록 (student_statement)
2026-11-24 한국시간, Windows PowerShell, Git 2.56.0.windows.1, Node v24.19.0, npm 11.17.0. 원본은 Workbench의 케셰브-방어전 폴더, 별도 복제는 사용자 홈의 keshev-stage22-repro. 동일 PC의 새 폴더 검증이며 다른 PC나 OS 검증은 아니다. 기존 인증이나 설정 파일을 수동 복사하지 않았다.

| 절차 | 관찰 증거 | 결과 |
|---|---|---|
| 원본 식별 | origin URL, main, 위 40자리 SHA; 미추적 on-client/package-lock.json | 확인 |
| 별도 clone 및 detached checkout | 동일 SHA, 최초 git status --short 빈 출력 | 확인 |
| 설치 | npm.cmd install --no-audit --no-fund: up to date in 668ms | 성공 |
| 문법 검사 | npm.cmd run check: node --check student/extension.mjs, 오류 없음 | 성공 |
| 기본 시작 | 제공 스크립트, 5190, NoNativeHost; 서버 응답 확인 메시지 | 성공 |
| 브라우저 16:10:44 | 연결 없음, ENGINE_NOT_CONNECTED, 학생 표시 영역 | 화면 확인 |
| 종료 16:11:18 | Ctrl+C 후 Test-NetConnection 127.0.0.1 -Port 5190 -InformationLevel Quiet: False | TCP 연결 불가 확인 |
| 재실행 16:11:51 | 브라우저 재접속 및 동일 상태; 재시작 터미널 출력 미제공 | 화면 확인 |
| demo 16:12:38 | 예제 데이터 · 실제 연결 아님, 세 메뉴의 학생 표시 | 화면 확인 |
| 원본/복제 비교 16:15:42 | 양쪽 동일 SHA, 각각 ?? on-client/package-lock.json만 표시 | 추적 파일 변경 없음 |

설치·초기 시작의 정확한 시각은 미기록. 최초 시작 시 홈 폴더에서 상대 스크립트 경로 오류가 발생했으며 on-client로 이동 후 해결했다. 코드 수정 없음. 마지막 demo 종료의 TCP 확인은 별도로 기록되지 않았다.

## 2. 재현 절차
새로운 빈 목적 경로를 사용한다. 아래 예시는 기준 커밋용이며 최종 검증 때는 확인된 최종 SHA로 대체한다. 원본 폴더에서 실행하거나 기존 폴더를 덮어쓰지 않는다.

```powershell
git clone https://github.com/graypork/choi-bujang-secret-vault.git "$env:USERPROFILE\keshev-stage22-repro"
cd "$env:USERPROFILE\keshev-stage22-repro"
git checkout --detach ce4487ae2f92598c86a0809ab71f21630d813a07
git rev-parse HEAD
git status --short
git --version
node --version
npm.cmd --version
cd on-client
npm.cmd install --no-audit --no-fund
npm.cmd run check
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5190 -NoNativeHost
```

브라우저 http://127.0.0.1:5190/에서 보호 현황·업무 앱·보안 기록 확인. Ctrl+C 후 TCP 연결 확인, 같은 시작 명령으로 재실행. 다시 종료하고 아래 명령으로 예제 화면 확인.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5190 -Demo -NoNativeHost
```

종료 후 git status --short 및 SHA 확인. 기존 5189 서버를 임의 종료하지 않는다. 비공개 저장소 접근에는 본인의 승인된 Git 인증을 사용한다.

## 3. 13~21단계 누적 검증표
아래 시각은 화면에 표시된 확인 시각이며 메뉴 전환 자체의 별도 시각은 미기록. 모든 이번 브라우저 관찰은 위 기준 커밋의 실제 로컬 브라우저에서 수행했으나 demo 데이터는 실제 외부 시스템 데이터가 아니다.

| 단계 / 학생 기능 | 이번 확인 시각 및 증거 | 결과 및 미검증 이유 |
|---|---|---|
| 13 renderIdentity | 16:10:44 연결 실패; 16:12:38 practice-user, practice-pc, practice-session | 두 표시 상태 확인; 실제 신원 연결 없음 |
| 14 renderDecision | demo 화면 기준 16:12:38, 업무 앱 3개, 요청 전 | 초기 표시 확인; 판정 요청 미실행 |
| 15 renderEvents | demo 화면 기준 16:12:38, event-01, denied, 필터 3종 | 예제 기록 표시 확인; 필터 조작 및 실제 XDR 미검증 |
| 16 renderStatus | 16:10:44 ENGINE_NOT_CONNECTED 5종; 16:12:38 기기·세션 각 1건, unknown/access 알림 | 실패 및 예제 표시 확인; 운영 상태 미검증 |
| 17 renderAiConnection | 16:10:44 및 16:12:38 AI 연결 점검 전 | 초기 표시 확인; 계정 승인 및 AI 점검 미실행 |
| 18 renderExplanation | demo 화면 기준 16:12:38 사건 선택 대기, 제안 미실행 안내 | 초기 표시 확인; 실제 설명 생성·근거 검증 미실행 |
| 19 renderAction | demo 화면 기준 16:12:38 idle, 취소 한계 안내 | 초기 표시 확인; 실제 조치 및 효과 미검증 |
| 20 renderVulnerabilities | 16:10:44 및 16:12:38 idle | 초기 표시 확인; 실제 OSV 조회 미실행 |
| 21 실행 설명서 | 설치·문법 검사·시작·종료·재실행, 위 시간표 | 절차 재현 확인; 설치형 앱 및 타 OS 미검증 |

이전 21단계 설명서에 기록된 별도 증거: 19단계 모의 렌더링 13/13, 20단계 모의 렌더링 11/11, 이전 브라우저에서 idle 및 not_configured/checkedAt 확인. 이전 검사 결과를 이번 커밋에서 재실행한 결과로 합산하지 않는다. 모의 DOM 검사는 운영 통합 시험이 아니다. 13~18의 과거 상세 테스트 시각·결과는 별도 증거 없이는 확정하지 않는다.

## 4. 설정·이식성
package.json에 외부 npm 의존성 선언 없음. 설치 중 생성된 미추적 package-lock.json은 이번 문서 변경에 포함하지 않는다. .env.example은 비밀 없는 견본: ON_PORT=5189, ON_ENGINE_ADAPTER=./student/engine-adapter.mjs, ON_AI_MODEL=aleph/auto, ON_PROJECT_DIRECTORY 빈 값, ON_APPROVED_PUBLIC_PACKAGES=[]. 실제 연결 설정을 자동 활성화하지 않는다. 앱 폴더 기준 상대 경로를 사용하며 위 사용자 홈 경로는 실행 예시일 뿐 필수 경로가 아니다. 호스트 신원 매핑·승인·보관함은 제공 계약에 따라 담당자가 구성한다. 비밀 키나 기존 Workbench 인증을 복사하지 않는다.

## 5. 데이터 보존·복원 계획
- 학생 소스 및 문서: Git 커밋과 승인된 비공개 원격 저장소로 보존. 변경 전 status/diff를 확인하고 미추적 사용자 파일은 필요한 경우 별도 안전한 로컬 백업으로 보존한다. 복원은 원본을 덮어쓰지 않고 새 폴더에 지정 SHA를 clone/checkout하여 설치·문법·화면을 확인한다. 이번 clone은 추적 소스 복원의 실제 증거다.
- 미추적 lock 파일 및 로컬 설정: 원본을 삭제하지 않는다. 설정 견본과 실제 비밀 설정을 분리하고 실제 설정은 Git/제출 JSON에 넣지 않는다. 생성 lock 파일은 이번 실행의 부수 산출물이며 동일 내용 여부는 확인하지 않았다.
- 실제 로그인·AI 앱 자격: 제공 계약상 앱 전용 보관함 및 신뢰된 호스트 관리 대상이다. 보관함의 임의 복제·이관·삭제를 하지 않는다. 승인된 호스트 복구/재연결 절차를 담당자에게 확인한다. 실제 자격 복원 시험은 하지 않았다.
- SDP/XDR 원천 기록·조치 결과: 외부 원천 관리 데이터이며 Git clone으로 복원되지 않는다. 담당자의 승인된 백업·복원 정책을 따르고 학생이 임의 변경하지 않는다. 실제 원천 백업/복원 및 보존 기간은 미확인.
- 예제 자료는 운영 기록의 백업이 아니다. 화면 취소나 서버 종료는 이미 전달된 조치를 되돌리지 않는다.

## 6. 지원 및 남은 검증
지원 확인 범위는 Windows 로컬 브라우저, Node 24.19.0, 기본 연결 없음 및 demo 화면이다. 실제 PC 측정, SDP/XDR 연동, 접근 판정 실행, AI 승인·응답, 보안 조치 효과, 정확한 OSV 결과와 취소 경합, 설치형 배포, 다른 OS는 미검증. 오류별 안내는 21단계 실행 설명서 참조. 실제 운영 연결은 담당자에게 문의한다.

공식 21·22 원문 검토는 실제 실행 인증이 아니며 actualExecutionVerified=false, 본 재현 기록은 student_statement로 구분한다. 최종 제출은 최종 SHA 및 해당 SHA의 비공개 원문 JSON을 일치시켜 학생이 직접 진행한다. 공식 점수·통과는 미확인이다.
