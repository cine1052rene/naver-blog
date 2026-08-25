// ────────────────────────────────────────────────
// 2층: 렌더러
// AI가 만든 "포스팅 데이터(JSON)"를 받아서, 1층 조작엔진 부품을 순서대로 실행한다.
// ────────────────────────────────────────────────
//
// 포스팅 데이터 규격 (Post Schema):
// {
//   "title": "제목 텍스트",
//   "blocks": [
//     { "type": "text",    "text": "문단 내용" },
//     { "type": "divider" },
//     { "type": "quote",   "text": "인용문 내용" },
//     { "type": "image",   "path": "/절대/경로.jpg" }   // ⬜ 다음 단계에서 구현
//   ],
//   "tags": ["태그1", "태그2"],       // 발행 시 태그 입력 (최대 30개)
//   "publish": false,                 // false=임시저장(안전), true=실제 발행
//   "visibility": "public"            // public(전체)|neighbor(이웃)|both_neighbor(서로이웃)|private(비공개)
// }

import {
  typeTitle, focusBody, typeText, newParagraph, appendBodyParagraph,
  insertDivider, insertQuote, insertImage, saveDraft, publish,
} from './editor.js';
import fs from 'fs';
import path from 'path';

/**
 * 포스팅 데이터를 에디터에 렌더링하고 저장/발행한다.
 * @param {import('playwright').Page} page
 * @param {import('playwright').Frame} frame  에디터 iframe
 * @param {object} post  위 스키마 형태의 포스팅 데이터
 */
export async function renderPost(page, frame, post) {
  // 1) 제목
  await typeTitle(page, frame, post.title);

  // 2) 본문 블록
  // prevComponent=true(직전이 인용구/구분선/이미지)면, 다음 블록 전에
  // "본문 추가"로 문서 끝 새 문단을 만들어 컴포넌트 밖으로 확실히 빠져나온다.
  await focusBody(frame);
  const blocks = post.blocks || [];
  let prevComponent = false;

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];

    if (prevComponent) {
      await appendBodyParagraph(page, frame); // 컴포넌트 탈출 → 끝에 빈 문단
    }

    switch (b.type) {
      case 'text':
        if (i > 0 && !prevComponent) await newParagraph(page); // 연속 텍스트는 Enter로 새 문단
        await typeText(page, b.text);
        prevComponent = false;
        break;
      case 'divider':
        await insertDivider(frame);
        prevComponent = true;
        break;
      case 'quote':
        await insertQuote(page, frame, b.text);
        prevComponent = true;
        break;
      case 'image': {
        const imgPath = path.resolve(b.path);
        if (!fs.existsSync(imgPath)) {
          console.warn('  ⚠️ 이미지 파일 없음 — 건너뜀:', imgPath);
        } else {
          await insertImage(page, frame, imgPath);
        }
        prevComponent = true;
        break;
      }
      default:
        console.warn('  ⚠️ 알 수 없는 블록 타입:', b.type);
    }
  }

  // 3) 저장 or 발행
  if (post.publish) {
    const visibility = post.visibility || 'public';
    console.log(`  🚀 발행 실행 (공개설정: ${visibility}, 태그 ${post.tags?.length || 0}개${post.category ? `, 카테고리: ${post.category}` : ''}${post.publishAt ? `, 예약: ${post.publishAt}` : ''})`);
    const url = await publish(page, frame, { tags: post.tags || [], visibility, category: post.category, publishAt: post.publishAt });
    if (url === 'scheduled') console.log('  ✅ 예약 발행 완료:', post.publishAt);
    else if (url) console.log('  ✅ 발행 완료:', url);
    else console.log('  ⚠️ 발행 후 URL 감지 실패 — 화면 확인 필요');
    return url;
  } else {
    console.log('  💾 임시저장 실행 (발행 안 함)');
    await saveDraft(frame);
    return null;
  }
}
