// 네이버 블로그 전용 브라우저 런처
// 시크릿모드가 아니라, 로그인/쿠키/세션을 profile 폴더에 영구 저장하는 방식.
// 한 번 로그인해두면 이후 실행 때 계속 로그인 상태로 뜬다.

import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// 기본(단일계정) 프로필 경로 — 기존 사용자 하위호환
export const PROFILE_DIR = join(ROOT, 'profile');

/**
 * 계정 이름에 해당하는 프로필 폴더 경로를 돌려준다.
 * 계정을 지정하지 않으면 기존 단일 프로필(profile/)을 그대로 쓴다.
 * 계정을 지정하면 profiles/<account>/ 에 계정별로 세션을 분리 저장한다.
 * → 카페/블로그를 여러 네이버 계정으로 나눠 운영할 때 사용.
 * @param {string} [account]
 * @returns {string} 절대경로
 */
export function profileDir(account) {
  if (!account || account === 'default') return PROFILE_DIR;
  if (!/^[A-Za-z0-9_-]+$/.test(account)) {
    throw new Error(`계정 이름은 영문/숫자/_/- 만 사용하세요: "${account}"`);
  }
  return join(ROOT, 'profiles', account);
}

/**
 * 영구 프로필로 크롬을 띄운다.
 * @param {object} opts
 * @param {boolean} opts.headless - true면 창 안 띄움(무인 자동실행용). 기본 false(사람이 봄).
 * @param {string}  [opts.account] - 계정 이름. 생략 시 기본 프로필(profile/).
 * @returns {Promise<import('playwright').BrowserContext>}
 */
export async function launchBrowser({ headless = false, account } = {}) {
  const dir = profileDir(account);
  const context = await chromium.launchPersistentContext(dir, {
    headless,
    channel: 'chrome', // Playwright 크로미움 대신 실제 설치된 크롬 사용 → 더 사람같음
    viewport: null,    // 실제 창 크기 사용
    args: [
      '--disable-blink-features=AutomationControlled', // navigator.webdriver 위장
      '--start-maximized',
    ],
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  // '로그인 상태 유지' 미체크 시 NID_SES/NID_AUT가 세션 쿠키라 창을 닫으면 사라진다.
  // login.js가 저장해 둔 session-cookies.json에서 현재 없는 쿠키만 복원한다.
  try {
    const { readFileSync, existsSync } = await import('fs');
    const f = join(dir, 'session-cookies.json');
    if (existsSync(f)) {
      const saved = JSON.parse(readFileSync(f, 'utf8'));
      const have = new Set((await context.cookies()).map((c) => c.name + '@' + c.domain));
      const now = Date.now() / 1000;
      const add = saved.filter((c) => !have.has(c.name + '@' + c.domain) && (c.expires === -1 || c.expires > now));
      if (add.length) await context.addCookies(add);
    }
  } catch (e) { console.warn('[browser] 세션 쿠키 복원 실패:', e.message); }

  // 자동화 탐지 지표 추가 은닉
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  return context;
}
