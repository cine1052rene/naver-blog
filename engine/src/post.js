// ────────────────────────────────────────────────
// 3층 진입점: 포스팅 JSON 파일을 받아 실제로 작성/저장한다.
// 사용법:
//   node src/post.js samples/sample-post.json
//   node src/post.js samples/sample-post.json --publish   (발행 강제)
// ────────────────────────────────────────────────

import fs from 'fs';
import { launchBrowser, detectBlogId, openWriteEditor } from './editor.js';
import { renderPost } from './render.js';
import { validatePost } from './validate.js';

const file = process.argv[2];
const forcePublish = process.argv.includes('--publish');
if (!file) {
  console.error('사용법: node src/post.js <포스팅.json> [--publish]');
  process.exit(1);
}

const post = JSON.parse(fs.readFileSync(file, 'utf-8'));
if (forcePublish) post.publish = true;

// 블로그를 건드리기 전에 데이터 검증
try {
  validatePost(post);
  console.log('✅ 데이터 검증 통과');
} catch (err) {
  console.error('❌', err.message);
  process.exit(1);
}

console.log('포스팅:', post.title);
console.log('블록수:', (post.blocks || []).length, '/ 모드:', post.publish ? '발행' : '임시저장');

const ctx = await launchBrowser({ headless: false });
const page = ctx.pages()[0] || await ctx.newPage();

try {
  const blogId = (await detectBlogId(page));
  const frame = await openWriteEditor(page, blogId);
  console.log('에디터 열림 ✅');

  const publishedUrl = await renderPost(page, frame, post);
  if (publishedUrl) console.log('PUBLISHED_URL:', publishedUrl);

  await page.screenshot({ path: '/tmp/post_result.png' });
  console.log('결과 스크린샷: /tmp/post_result.png');

  await new Promise((r) => setTimeout(r, 2000));
  await ctx.close();
  console.log('DONE');
  process.exit(0);
} catch (err) {
  // 실패 시: 원인 스크린샷 + 명확한 로그 남기고 안전 종료 (발행 시도 중단)
  console.error('❌ 실패:', err.message);
  try {
    await page.screenshot({ path: '/tmp/post_error.png' });
    console.error('실패 시점 스크린샷: /tmp/post_error.png');
  } catch {}
  try { await ctx.close(); } catch {}
  console.error('FAILED');
  process.exit(1);
}
