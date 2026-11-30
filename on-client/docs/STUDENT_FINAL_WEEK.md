# 케셰브 추가 제작 기록 — final-week

## 범위 및 기준
- 기존 제출 기준: `a75deb667bc445af9c533c2dabfd96f3324ba346` (main, 22단계). 기존 원본 및 제출 자료 변경 금지.
- 추가 개발 브랜치: `final-week`, 패키지 버전 0.2.21 유지. 검증 중인 버전이며 운영·공식 성취 판정 아님.
- 기능 변경 저장점: `82085d44e3f42bfe4ded5b2da60205b51fd0824f`. 이 문서 추가 커밋과 구분한다.
- 학생 구현 표시와 제공 기능은 별개. 제공 서버, 공통 UI, 실행 스크립트 및 권한·인증·AI 설정은 수정하지 않았다.
- 로컬 작업 폴더에서 먼저 만든 꾸밈 커밋 `1571f51`은 원격에 없었다. 동일한 꾸밈 설정을 원격 추가 개발 브랜치에 별도 커밋으로 기록했다. 로컬·원격 커밋 ID는 서로 다를 수 있다.

## 세 가지 핵심 작업

| 작업 | 구현 및 증거 | 남은 검증 |
|---|---|---|
| PC 모니터링 | 제공 PC 조회 로직 유지. 학생 appearance 설정 적용(compact, accent #2456a6, background #eef2f6, surface #ffffff). 사용자 로컬 서버 5191의 설정 응답 state=applied, corrected=[], problem=null 확인 | 추가 개발 최종 커밋의 브라우저 스타일 및 실측 재검증 |
| OSV 결과 표시 | 상태 코드·담당자 안내·제외 수·결과 패키지별 요약(발견/미발견/확인 불가) 및 demo 연결 구분. 기존 상세와 취약점 ID 유지 | 승인된 대상 프로젝트 및 공개 패키지 확보 후 실제 OSV 조회; 외부 전송은 이번에 하지 않음 |
| 보안 사건 설명 | 선택한 원천 사건의 요약·시각·앱·상태·근거·규칙을 AI 생성 결과와 분리. AI 실패/실행 전에도 원천 기록 표시(사건 선택된 경우). 기존 근거 및 실행 조건 검사 유지 | 실제 SDP/XDR 연결 및 AI 권한 발급 뒤 승인된 AI 설명 검증. 보안 조치 미실행 |

## 증거 — 사용자 PC와 모의 검사 구분

### 사용자 실제 조회 (2026-11-30, KST)
- 14:06:34: CPU 17.0%, 메모리 8.0 / 15.8 GB, 디스크 385.0 / 464.7 GB 여유, 네트워크 인터페이스 1개 및 IPv4 구성 1개, Windows 방화벽 Domain/Private/Public 모두 켜짐, 최근 24시간 Windows 경고 5건·오류 4건. 당시 사용자 제공 브라우저 출력; 현재 PC 수치로 고정하지 않음. 이 집계만으로 침해 여부나 PC 전체 안전을 판단하지 않는다.
- 10초 자동 갱신: 사용자 확인. 정확한 갱신 시각 및 탭 전환 후 동작은 미확인.
- 14:12:01 (서버 UTC 05:12:01.065Z): OSV `PROJECT_NOT_CONFIGURED`. 실제 외부 조회 결과가 아니다.
- AI: `ON_AI_PROVISIONING_PENDING`, 사용자 제공 화면. 실제 모델 응답/사건 설명은 미검증.
- 추가 개발 폴더: `npm.cmd install --no-audit --no-fund` 성공(382ms), `npm.cmd run check` 성공(초기 코드). `npm.cmd ls --depth=0 --offline` 결과 empty. 케셰브 자체의 외부 의존성 0개.
- 꾸밈 설정: 사용자 PC의 `parseStudentAppearance` 결과 ok=true, 그리고 5191의 HTTP 설정 응답 applied. 로컬 커밋 1571f51. 브라우저의 최종 스타일은 별도 확인 필요.
- 위 기록은 원격 최종 변경 커밋을 Windows에서 직접 실행한 증거가 아니다.

### 코드 검사 및 모의 테스트 (원격 변경 전후)
격리된 JavaScript 환경에서 저장소 원본/개선본을 각각 컴파일하고, 간단한 DOM 대역에 실제 학생 렌더 함수를 호출했다. 신규 요구사항 9개는 원본에서 실패, 개선본에서 성공. 전체 검사 16/16 성공. 외부 OSV/AI 요청 없음.
- OSV: 미설정 코드, 안내, 미설정 요약 없음, 부분 조회 집계, demo 구분, 미발견 범위, 승인 없음, 로딩 시 이전 결과 배제, 오류 시 이전 결과 배제, 기존 취약점 ID 유지.
- 사건: AI 전 원천 근거, AI 실패 시 원천 규칙, 선택 사건 없음, 근거 불일치 거부, 유효한 AI 설명과 원천 기록 구분, 실행 완료 주장 거부.
- 사용한 fixture 패키지와 사건, 취약점 ID, AI 설명은 모두 가상 테스트 입력이다. 실제 취약점이나 보안 사고로 간주하지 않는다. 저장소 재조회로 지정된 두 렌더 함수 외 소스가 동일함을 확인했다.
- Windows PowerShell에서 앞서 시행한 수정 스크립트 2회 실패(모의 DOM 공백, 삽입 위치 검색); 당시 `git diff --stat` 비어 있었고 파일 저장되지 않았다. 이번에는 원격 저장소 원본을 직접 변환하여 모의 검증 뒤 추가 브랜치에 반영했다.
- Node 문법 검사와 실제 브라우저 통합 시험은 원격 추가 변경의 사용자 PC 재실행 후 확인해야 한다. 위 JavaScript 컴파일·모의 시험은 이를 대체하지 않는다.

## 재현 방법 (Windows PowerShell)
기존 로컬 22단계/제출물을 삭제·이동하지 않는다. 아래 새 복제본 방법은 기존 local final-week 브랜치의 이력과 독립적이다. 새 경로가 존재한다면 다른 비어 있는 경로를 선택한다. 기존 운영·승인 설정이나 토큰을 복사하지 않는다.

```powershell
$target = "$env:USERPROFILE\keshev-final-week-verified"
if (Test-Path $target) { throw "Choose a new folder" }
git clone --branch final-week --single-branch https://github.com/graypork/choi-bujang-secret-vault.git "$target"
cd "$target\on-client"
git rev-parse HEAD
git status --short
node -v
npm.cmd install --no-audit --no-fund
npm.cmd run check
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5191 -NoNativeHost
```

저장소 접근 권한이 필요하다. 포트가 사용 중이면 기존 서버를 임의 종료하지 말고 다른 빈 포트를 사용한다. 브라우저에서 해당 주소를 연다. 다른 PowerShell에서 `Invoke-RestMethod http://127.0.0.1:5191/student/appearance.json`으로 applied 확인. 보호 현황에서 내 PC 확인을 눌러 실제 측정 시각/값 확인. 패키지 조회는 미설정 상태에서 코드와 안내 확인(외부 조회 승인 설정은 담당자 소관). 일반 모드 종료 후 같은 실행 명령에 -Demo를 추가하고 보안 기록에서 예제 사건 표시를 확인한다. 제공 AI 설명 버튼은 별도 승인 없이 호출하지 않는다. AI 설명 선택 상태의 일부 검증은 모의 테스트 결과로만 남긴다.

서버 종료: 실행 창 Ctrl+C. 재실행: 동일 명령. `git status --short`에서 설치로 생성된 미추적 package-lock.json이 있을 수 있다. 추적 파일은 변경되지 않아야 한다.

## 보존 및 제한
기존 Git 기록, 22단계 제출 파일, 계정·AI 권한, 제공 코드 유지. 승인 전 외부 패키지 조회·유료 AI 호출·보안 조치 금지. 변경사항은 추가 브랜치에서만 관리하고 main에 병합하지 않는다. 운영/공식 통과 주장 없음.


## 추가 기능 — 학생 PC 자원 변화 비교 (2026-11-30)
- 제공 기능: `src/pc-status.mjs` CPU 200ms 표본, 메모리 사용/전체 바이트, 앱 디스크 여유/전체 바이트. `src/server.mjs` GET /api/pc/status, `public/pc-status-view.mjs` 수동/자동 조회, `public/app.js` 학생용 읽기 전용 api.get 허용 경로를 그대로 사용한다. 제공 파일 수정 없음.
- 학생 기능: `student/extension.mjs` renderStatus에 비교 영역 추가. 비교 버튼으로 제공 API를 호출한다. 이전과 최근 두 조회 시도만 브라우저 메모리에 보관하며 새로고침 시 초기화. 기존 카드 조회와 독립적이다. 자동 조회·OS 측정 재구현·관리자 권한·외부 전송·AI 호출 없음.
- 단위와 시각: source=local-pc, schema, UTC measuredAt(전체 조회 완료 시각), 값 범위 확인. 실패 시 확인 불가와 사유·조회 시도 시각·단위 표시. CPU % 및 차이 %p, 메모리/디스크 GiB 및 차이 GiB(1 GiB=1024^3 bytes). 소수 1자리 CPU, 소수 2자리 GiB. 동일/역순 시각, 용량 변경, 미확인 값은 비교 불가. 이전 값을 현재로 대체하지 않는다. demo 연결과 로컬 PC 실측은 별개.
- 과거 실제 사용자 PC 결과: 2026-11-30 14:06:34 KST(05:06:34 UTC), CPU 17.0%, 메모리 8.0 GiB / 15.8 GiB, 디스크 여유 385.0 GiB / 464.7 GiB. 기존 화면 GB 표기는 코드상 GiB 환산이다. 기존 제공 기능 실측이며 새 비교 기능의 실측이 아니다. 현재 비교값 미측정.
- 모의 테스트: `test/student-pc-comparison.test.mjs`의 수치·시각·응답은 가상 데이터. 실제 화면 기본값이 아니다. 격리 JavaScript 실행 환경에서 동일 테스트 본문과 DOM/API 대역 및 assertion 러너로 기존 소스 15/15 실패(비교 UI 없음), 개선 후보 15/15 성공. 실제 Node CLI 및 Windows 브라우저 통합 테스트는 아직 미실행.
- 기능 변경 커밋: `5acafc5065590096b6da9ce6e107b796477aca37`. 문서 추가 커밋과 구분한다.

### 재현 방법 (일반 PowerShell)
기존 폴더·제출물을 보존하려면 신규 폴더로 복제한다. 기존 로컬 final-week의 별도 이력을 강제 덮어쓰지 않는다. 포트가 사용 중이면 빈 포트를 선택한다.
```powershell
$target = "$env:USERPROFILE\keshev-pc-comparison"
if (Test-Path $target) { throw "Choose a new folder" }
git clone --branch final-week --single-branch https://github.com/graypork/choi-bujang-secret-vault.git "$target"
cd "$target\on-client"
git rev-parse HEAD
npm.cmd install --no-audit --no-fund
npm.cmd run check
node --test test/student-pc-comparison.test.mjs
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5192 -NoNativeHost
```
1. http://127.0.0.1:5192/ 보호 현황에서 제공 내 PC 확인으로 실제 값 조회.
2. 학생 PC 자원 변화 비교 영역의 초기 미측정 상태 확인. 비교용 PC 측정 버튼을 각 요청 완료 후 두 번 눌러 이전·최근 시각과 단위, 변화량 확인.
3. 실패/부분 실패/순서 불일치/중복 클릭은 모의 테스트로 확인. 관리자 권한 변경이나 장애 유도 금지.
4. 새로고침 후 초기화 확인, Ctrl+C 종료 및 동일 명령 재실행. 실제 사용자 PC 재측정과 최종 Windows 브라우저 검증은 미실행.


## 추가 기능 — 로컬 PC 보호 설정·Windows 기록 및 SDP 분리 (2026-11-30)
- 제공 기능: src/pc-status.mjs의 비내부 네트워크 인터페이스 수·IPv4 구성 수, Windows Get-NetFirewallProfile의 Domain/Private/Public 켜짐 여부, Get-WinEvent의 System·Application 최근 24시간 Level 2(오류)·3(경고) 합산. 최대 5,000건 표본이며 초과 시 일부 집계. 로그 본문, IP 주소, 계정 정보는 학생 표시에서 수집하지 않는다. 제공 PC 조회 및 서버·공통 UI 코드는 수정하지 않았다.
- 학생 기능: 기존 비교용 PC 측정 버튼의 한 API 응답을 자원 비교 및 보호 설정·기록 표시에서 공유한다. 새 조회 요청·자동 조회·OS 명령은 추가하지 않았다. 출처/시각 검증 실패 또는 항목 오류는 확인 불가와 이유, 단위, 조회 시도 시각을 표시. 기록 집계의 조회 시작과 전체 조회 완료 시각(UTC)을 표시한다. 유효한 0건과 실패를 구분하고 5,000건 초과 시 전체 건수 확인 불가로 표시한다. 이전 결과를 현재 값으로 대체하지 않는다.
- SDP는 기존 학생 status의 mode와 제공 기기·세션 응답으로 독립 표시: disconnected=SDP 미연결, demo=실제 연결 아님, connected에서 두 응답 모두 ok/connected일 때 연결 확인됨, 그 외 확인 불가. PC 응답만으로 SDP 연결을 추론하지 않는다.
- 고정 문구: Windows 기록의 경고·오류 건수는 침해나 공격 탐지 결과가 아닙니다. 방화벽 상태 역시 PC 전체 안전을 보장하지 않습니다. 보안 설정 읽기만 수행하며 권한 부족 시 관리자 권한으로 전환하지 않는다. 공격·침투 모의 시험, 외부 전송, AI 호출 없음.
- 과거 실제 사용자 PC 측정(2026-11-30 14:06:34 KST, 전체 조회 완료 시각 기준): 네트워크 인터페이스 1개, IPv4 구성 1개, 방화벽 Domain/Private/Public 각각 켜짐, 최근 24시간 System·Application 합산 경고 5건·오류 4건. 당시 SDP 미연결 관측은 별개이며 새 구현에서 실제 재조회한 결과가 아니다. 당시 개별 채취 시각과 정확한 기록 조회 시작 시각·부분 집계 플래그는 별도 원문 미확인.
- 모의 테스트: test/student-pc-security-status.test.mjs의 응답·시각·수치는 실제 PC 결과가 아닌 합성 데이터. 격리 JS 환경에서 신규 테스트 본문 16/16 기존 구현 실패(패널 미존재), 개선 후보 16/16 통과, 기존 자원 비교 15/15 통과. 실제 Node CLI 및 사용자 Windows 브라우저 실행은 미검증.
- 기능 커밋: 4ee2524c9ceacf5233a847716bd0b540c64d273f. 기존 main 및 제출 커밋 보존.

### 재현 순서 (일반 PowerShell, 관리자 권한 불필요)
기존 폴더를 삭제하거나 이동하지 않고 새 경로를 사용한다.
```powershell
$target = "$env:USERPROFILE\keshev-pc-security-status"
if (Test-Path $target) { throw "Choose a new folder" }
git clone --branch final-week --single-branch https://github.com/graypork/choi-bujang-secret-vault.git "$target"
cd "$target\on-client"
git rev-parse HEAD
npm.cmd install --no-audit --no-fund
npm.cmd run check
node --test test/student-pc-comparison.test.mjs test/student-pc-security-status.test.mjs
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5193 -NoNativeHost
```
1. http://127.0.0.1:5193/ 보호 현황의 기존 내 PC 확인 카드 및 학생 구현 영역을 확인한다. 포트 사용 중이면 다른 빈 포트를 사용한다.
2. 학생 비교용 PC 측정 버튼을 한 번 눌러 완료된 실제 네트워크 개수, 방화벽 프로필, 경고·오류 건수 및 시각을 기록한다. 두 번 누르면 자원 비교도 확인한다.
3. SDP 표시가 PC 조회 성공과 독립인지, 기록이 침해·공격 탐지 결과가 아니라는 문구가 있는지 확인한다.
4. 실패/부분 집계/예제/연결 불명확은 모의 테스트로 검증한다. 실제 장애 유도, 관리자 전환, 방화벽 변경, 공격 시험 금지.
5. 새로고침 초기화 및 Ctrl+C 종료·동일 명령 재실행 확인. 실측 결과가 없으면 확인 불가로 남긴다.
