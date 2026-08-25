// 로그인 세션이 유지되는지 검증하는 스크립트
// 브라우저를 새로 띄워서 (1)쿠키 (2)블로그 접근 (3)메인 로그인흔적 을 확인.
//
// 실행: node src/verify.js

import { launchBrowser } from './browser.js';

const ctx = await launchBrowser({ headless: true });
const page = ctx.pages()[0] || await ctx.newPage();

// 1) 쿠키 확인
const cookies = await ctx.cookies('https://www.naver.com');
const ses = cookies.find((c) => c.name === 'NID_SES');
const aut = cookies.find((c) => c.name === 'NID_AUT');
console.log('NID_SES 쿠키:', ses ? '있음 ✅' : '없음 ❌');
console.log('NID_AUT 쿠키:', aut ? '있음 ✅' : '없음 ❌');

// 2) 블로그 접근 (로그인 안돼있으면 로그인페이지로 튕김)
await page.goto('https://blog.naver.com', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const url = page.url();
console.log('blog.naver.com 접근 후 URL:', url);
const bounced = url.includes('nid.naver.com') || url.includes('nidlogin');
console.log('로그인 페이지로 튕겼나:', bounced ? '예 ❌(로그인 안됨)' : '아니오 ✅(로그인 유지됨)');

// 3) 메인 로그인 상태 흔적
try {
  await page.goto('https://www.naver.com', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 3000));
  const hasLogout = bodyText.includes('로그아웃') || bodyText.includes('MY');
  console.log('네이버 메인 로그인상태 흔적:', hasLogout ? '있음 ✅' : '불명확');
} catch (e) {
  console.log('메인확인 오류:', e.message);
}

await ctx.close();
console.log('\nVERIFY DONE');
process.exit(0);
