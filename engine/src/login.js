// 1회성 로그인 스크립트 (원격/무인 대응 버전)
// 실행하면 데스크탑에 크롬 창이 뜬다. 사용자가 그 창에서 직접 네이버 로그인.
// 이 스크립트는 로그인 쿠키(NID_SES)가 생기는지 몇 초마다 폴링하다가,
// 감지되면 자동으로 세션을 저장하고 브라우저를 닫는다. (터미널 입력 불필요)
//
// 실행: node src/login.js
// 상태 로그: /tmp/naverblog_login.log

import { launchBrowser, PROFILE_DIR } from './browser.js';
import { join } from 'path';
import fs from 'fs';

const STATUS = '/tmp/naverblog_login.status';
const TIMEOUT_MS = 15 * 60 * 1000; // 15분 안에 로그인하면 됨
const POLL_MS = 3000;

function setStatus(s) {
  fs.writeFileSync(STATUS, s + '\n');
  console.log('[status]', s);
}

setStatus('OPENING');

const context = await launchBrowser({ headless: false });
const page = context.pages()[0] || await context.newPage();
await page.goto('https://nid.naver.com/nidlogin.login', { waitUntil: 'domcontentloaded' });

setStatus('WAITING_LOGIN');
console.log('데스크탑 크롬 창에서 네이버에 로그인하세요. (자동 감지 중...)');

const start = Date.now();
let ok = false;

while (Date.now() - start < TIMEOUT_MS) {
  const cookies = await context.cookies('https://www.naver.com');
  const hasSes = cookies.some((c) => c.name === 'NID_SES' && c.value);
  const hasAut = cookies.some((c) => c.name === 'NID_AUT' && c.value);
  if (hasSes && hasAut) { ok = true; break; }
  await new Promise((r) => setTimeout(r, POLL_MS));
}

if (ok) {
  // 로그인 확실히 굳히기 위해 블로그 메인 한 번 방문
  try {
    await page.goto('https://blog.naver.com', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
  } catch {}
  // 세션 쿠키(창 닫으면 사라짐)까지 파일로 보관 → browser.js가 다음 실행 때 복원
  const keep = (await context.cookies()).filter((c) => /(^|.)naver.com$/.test(c.domain));
  fs.writeFileSync(join(PROFILE_DIR, 'session-cookies.json'), JSON.stringify(keep));
  console.log('쿠키 보관:', keep.length, '개 (NID_SES:', keep.some((c) => c.name === 'NID_SES'), ')');
  setStatus('LOGIN_OK');
  console.log('✅ 로그인 세션 저장 완료.');
} else {
  setStatus('TIMEOUT');
  console.log('⚠️ 시간 내 로그인 감지 실패.');
}

await context.close();
process.exit(0);
