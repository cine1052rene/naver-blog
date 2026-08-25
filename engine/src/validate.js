// 포스팅 데이터(JSON) 검증기
// AI가 만든 데이터가 규격에 맞는지 확인 → 블로그를 건드리기 전에 오류를 잡는다.

const ALLOWED_TYPES = ['text', 'divider', 'quote', 'image'];

/**
 * @param {object} post
 * @returns {true}  통과 시 true, 실패 시 Error throw
 */
export function validatePost(post) {
  const e = [];

  if (!post || typeof post !== 'object') e.push('post는 객체여야 합니다.');
  if (!post || typeof post.title !== 'string' || !post.title.trim()) e.push('title(문자열)은 필수입니다.');
  if (post && typeof post.title === 'string' && post.title.length > 100) e.push('title은 100자 이하를 권장합니다.');

  if (!post || !Array.isArray(post.blocks) || post.blocks.length === 0) {
    e.push('blocks(배열)는 최소 1개 이상이어야 합니다.');
  } else {
    post.blocks.forEach((b, i) => {
      if (!b || typeof b !== 'object') { e.push(`blocks[${i}]: 객체여야 합니다.`); return; }
      if (!ALLOWED_TYPES.includes(b.type)) e.push(`blocks[${i}].type은 ${ALLOWED_TYPES.join('/')} 중 하나여야 합니다. (받은값: ${b.type})`);
      if ((b.type === 'text' || b.type === 'quote') && (!b.text || !String(b.text).trim())) e.push(`blocks[${i}](${b.type}): text가 비어있습니다.`);
      if (b.type === 'image' && !b.path) e.push(`blocks[${i}](image): path가 없습니다.`);
    });
  }

  if (post && post.tags !== undefined && !Array.isArray(post.tags)) e.push('tags는 배열이어야 합니다.');
  if (post && post.publish !== undefined && typeof post.publish !== 'boolean') e.push('publish는 true/false여야 합니다.');
  const VISIBILITIES = ['public', 'neighbor', 'both_neighbor', 'private'];
  if (post && post.visibility !== undefined && !VISIBILITIES.includes(post.visibility)) e.push(`visibility는 ${VISIBILITIES.join('/')} 중 하나여야 합니다.`);
  if (post && post.category !== undefined && (typeof post.category !== 'string' || !post.category.trim())) e.push('category는 비어있지 않은 문자열이어야 합니다.');
  if (post && post.publishAt !== undefined) {
    const m = typeof post.publishAt === 'string' && post.publishAt.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
    if (!m) e.push('publishAt은 "YYYY-MM-DD HH:MM" 형식이어야 합니다.');
    else if (Number(m[5]) % 10 !== 0) e.push('publishAt의 분은 10분 단위여야 합니다 (00,10,20,30,40,50).');
    else if (new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00`) <= new Date()) e.push('publishAt은 미래 시각이어야 합니다.');
  }

  if (e.length) throw new Error('포스팅 데이터 검증 실패:\n - ' + e.join('\n - '));
  return true;
}

// ────────────────────────────────────────────────
// CLI 진입점: 브라우저를 띄우지 않고 JSON만 검사한다.
//   node src/validate.js posts/글.json
// (직접 실행했을 때만 동작 — import 시에는 아무 일도 하지 않는다)
// ────────────────────────────────────────────────
if (import.meta.url === `file://${process.argv[1]}` ||
    import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const file = process.argv[2];
  if (!file) {
    console.error('사용법: node src/validate.js <포스팅.json>');
    process.exit(1);
  }
  const fs = await import('fs');
  try {
    const post = JSON.parse(fs.readFileSync(file, 'utf-8'));
    validatePost(post);
    console.log('✅ 검증 통과:', post.title);
    console.log('   블록수:', (post.blocks || []).length,
                '/ 모드:', post.publish === false ? '임시저장' : '발행',
                '/ 공개범위:', post.visibility || 'public');
  } catch (err) {
    console.error('❌', err.message);
    process.exit(1);
  }
}
