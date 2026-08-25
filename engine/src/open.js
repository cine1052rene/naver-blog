// 로그인 상태 눈으로 확인용: 네이버를 화면에 띄우고 스크린샷 저장 후 잠시 유지
// 실행: node src/open.js
import { launchBrowser } from './browser.js';

const ctx = await launchBrowser({ headless: false });
const page = ctx.pages()[0] || await ctx.newPage();
await page.goto('https://www.naver.com', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);

const shot = '/tmp/naver_open.png';
await page.screenshot({ path: shot, fullPage: false });
console.log('SCREENSHOT:', shot);

// 창을 60초간 열어둠 (사용자가 직접 화면에서 확인)
await page.waitForTimeout(60000);
await ctx.close();
process.exit(0);
