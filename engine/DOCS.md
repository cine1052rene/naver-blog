# 네이버 블로그 자동 포스팅 — 기술 문서

> 이 문서는 지금까지 진행한 방식을 그대로 재현/재사용할 수 있도록 정리한 것이다.
> 최종 업데이트: 2026-07-11

---

## 1. 배경 — 왜 이 방식인가

네이버 블로그에 글을 자동으로 올리는 방법은 2026년 기준 사실상 하나뿐이다.

| 방법 | 가능 여부 | 비고 |
|------|-----------|------|
| 네이버 블로그 글쓰기 **공식 API** | ❌ 불가 | 2020년 5월 폐지. 재개 계획 없음 |
| 네이버 로그인(네아로) API | ⚠️ 로그인만 | 인증용일 뿐, 글쓰기 기능 없음 |
| **브라우저 자동화 (Playwright)** | ✅ 유일 경로 | 사람이 브라우저 쓰는 걸 그대로 흉내 |
| 세션쿠키 + 내부요청 직접 호출 | ⚠️ 비공식 변형 | 결국 최초 로그인은 브라우저 필요 |

→ **결론: Playwright로 실제 브라우저를 띄워 사람처럼 조작하는 것 외에 방법이 없다.**

### 넘어야 할 과제 3가지
1. **로그인/캡차** (1회성) — ✅ 해결됨 (아래 방식)
2. **에디터 조작** (기술 난이도) — 스마트에디터 ONE은 iframe + contenteditable 구조
3. **탐지 회피** (지속적 리스크) — 자연스러운 타이핑 속도·발행 패턴 필요. 매크로/도배로 잡히면 계정 저품질·제재

---

## 2. 핵심 아이디어 — 영구 프로필(Persistent Context)

Playwright는 기본적으로 **시크릿모드처럼 매번 초기화**된 상태로 뜬다.
대신 `launchPersistentContext(프로필폴더)`를 쓰면 **로그인/쿠키/세션이 폴더에 영구 저장**되어,
한 번 로그인하면 이후 실행 때 **계속 로그인된 상태**로 시작한다.

```
[최초 1회]  브라우저 띄움 → 사람이 직접 네이버 로그인(캡차도 직접) → 세션이 profile/ 에 저장
[그 이후]   같은 profile/ 로 띄우면 → 이미 로그인된 상태로 시작 ✅ (캡차 안 만남)
```

이 방식의 장점:
- 매번 로그인 안 하니 **캡차를 계속 만날 일이 없음** (로그인 시도가 가장 의심받는 행동인데 회피)
- 실제 시스템 크롬 프로필을 써서 더 자연스러움
- "로그인 1회성 문제"가 사실상 사라짐

---

## 3. 환경

- **OS**: macOS
- **Node.js**: v24.1.0
- **Playwright**: 1.59.0 (프로젝트 로컬 설치 — `npm install playwright`)
- **브라우저**: 시스템에 설치된 실제 Google Chrome 사용 (`channel: 'chrome'`)
- **프로젝트 경로**: `<ENGINE_DIR>`

### 폴더 구조
```
naverblog/
├── src/
│   ├── browser.js   # 영구 프로필 브라우저 런처
│   └── login.js     # 1회성 로그인 스크립트
├── profile/         # ⚠️ 로그인 세션 저장 폴더 (git 커밋 절대 금지)
├── .gitignore       # profile/, node_modules/, *.log 제외
├── DOCS.md          # (이 문서)
└── package.json     # "type": "module"
```

---

## 4. 핵심 코드

### src/browser.js — 영구 프로필 런처
```js
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PROFILE_DIR = join(__dirname, '..', 'profile');

export async function launchBrowser({ headless = false } = {}) {
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless,
    channel: 'chrome',   // 실제 크롬 사용 → 더 사람같음
    viewport: null,
    args: [
      '--disable-blink-features=AutomationControlled', // 자동화 탐지 위장
      '--start-maximized',
    ],
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  return context;
}
```

**탐지 회피 포인트:**
- `channel: 'chrome'` — Playwright 번들 크로미움 대신 실제 크롬
- `--disable-blink-features=AutomationControlled` + initScript로 `navigator.webdriver`를 `undefined`로 위장
- `locale`/`timezoneId`를 한국으로 고정

### src/login.js — 1회성 로그인 (원격 대응)
readline(엔터 대기) 대신 **로그인 쿠키(NID_SES / NID_AUT)가 생기는지 폴링**하다가
감지되면 자동 저장·종료한다. 터미널 입력이 필요 없어 원격(ttapp)에서도 동작.

핵심 로직:
1. `launchBrowser({ headless:false })` 로 크롬 창을 데스크탑에 띄움
2. `https://nid.naver.com/nidlogin.login` 이동
3. 상태를 `/tmp/naverblog_login.status` 파일에 기록 (OPENING → WAITING_LOGIN → LOGIN_OK/TIMEOUT)
4. 3초마다 `context.cookies()` 확인 → `NID_SES` + `NID_AUT` 둘 다 있으면 로그인 성공
5. 성공 시 blog.naver.com 한 번 방문해 세션 굳히고 종료 (최대 15분 대기)

---

## 5. 실행 절차 (재현 방법)

### 최초 1회 로그인
```bash
cd <ENGINE_DIR>

# 백그라운드로 크롬 창 띄움 (nohup — ttapp 세션 종료돼도 잠깐 유지)
rm -f /tmp/naverblog_login.status
nohup node src/login.js > /tmp/naverblog_login.log 2>&1 &

# 상태 확인
cat /tmp/naverblog_login.status   # WAITING_LOGIN 이면 대기중
```

그다음 **데스크탑에 뜬 크롬 창에서 직접 네이버 로그인** (아이디/비번, 캡차 직접 통과).
로그인하면 자동 감지되어 `LOGIN_OK` 로 바뀌고 창이 닫힌다.

### 로그인 유지 확인 (검증)
```bash
node /tmp/verify.mjs   # (아래 검증 스크립트)
```

검증 스크립트가 확인하는 것:
1. `NID_SES` / `NID_AUT` 쿠키 존재
2. `blog.naver.com` 접근 시 로그인 페이지로 안 튕기는지
3. 네이버 메인에 로그인 상태 흔적

> ✅ 2026-07-11 기준 위 3가지 모두 통과 확인함.

---

## 6. 로그인 방식 3가지 (선택지)

이번엔 **A**를 선택해서 진행함.

| 방식 | 방법 | 장단점 |
|------|------|--------|
| **A. 데스크탑 직접** ✅선택 | 맥 앞에서 로그인 스크립트 1회 실행 후 직접 로그인 | 가장 안전·자연스러움. 맥 앞에 한 번 앉아야 함 |
| B. 계정 위임 | ID/PW를 코드에 넣어 자동 입력 | 원격 가능하나 캡차 뜨면 막힘, 비번 노출 |
| C. 기존 크롬 세션 재활용 | 이미 로그인된 크롬 쿠키를 프로필로 복사 | 로그인 불필요하나 이미 로그인돼 있어야 함 |

---

## 7. 진행 상태 & 다음 단계

### 완료 ✅
- [x] 프로젝트 세팅 (npm, playwright 로컬)
- [x] 영구 프로필 런처 (src/browser.js)
- [x] 1회 로그인 + 세션 저장 (src/login.js)
- [x] 로그인 유지 검증 통과

### 다음 할 일 ⬜
- [ ] 스마트에디터 ONE 글쓰기 자동화 (iframe/contenteditable 파악)
  - 제목 입력, 본문 입력, 이미지 첨부(드래그앤드롭/클립보드)
- [ ] **임시저장까지만** 먼저 테스트 (실제 발행 X — 안전)
- [ ] 사람같은 타이핑 속도·랜덤 딜레이 적용 (탐지 회피)
- [ ] AI 본문 생성(Claude/GPT) → 자동 작성 파이프라인 연동
- [ ] 발행 스케줄링 (단, 도배/매크로 패턴 피할 것)

---

## 8. 주의사항 ⚠️

- **profile/ 폴더는 절대 git 커밋 금지** — 로그인 세션(쿠키)이 들어있음. `.gitignore` 처리됨.
- 완전 무인 대량 발행은 **저품질/계정 제재 위험**이 크다. 처음엔 임시저장·소량·검토형으로.
- 네이버는 2025년 7월부터 자동화(공감/댓글/서이추/매크로) 탐지를 강화함. 발행 패턴을 사람처럼.
- 세션이 만료되면(장기 미사용 등) 로그인이 풀릴 수 있음 → 그때 `src/login.js` 다시 1회 실행.
