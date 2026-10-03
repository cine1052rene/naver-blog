// ────────────────────────────────────────────────
// 1층: 조작 엔진 (스마트에디터 ONE 제어 부품 모음)
// 사람처럼 타이핑하고, 제목/본문 입력, 임시저장/발행을 담당한다.
// 2층·3층은 이 부품들을 조합해서 쓴다.
// ────────────────────────────────────────────────

import { launchBrowser } from './browser.js';

// 사람같은 랜덤 지연 (ms)
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * 내 블로그 ID 알아내기 (MyBlog.naver 리다이렉트)
 */
export async function detectBlogId(page) {
  try {
    await page.goto('https://blog.naver.com/MyBlog.naver', { waitUntil: 'networkidle' });
    const m = page.url().match(/blog\.naver\.com\/([A-Za-z0-9_-]+)/);
    if (m && !['MyBlog', 'BlogHome'].includes(m[1])) return m[1];
  } catch {}
  return null;
}

/**
 * 글쓰기 에디터를 열고, 에디터가 들어있는 iframe(frame)을 반환한다.
 * 첫 방문 도움말/이전 글 복구 팝업 등을 정리한다.
 */
export async function openWriteEditor(page, blogId) {
  await page.goto(`https://blog.naver.com/${blogId}?Redirect=Write&`, { waitUntil: 'domcontentloaded' });
  await sleep(4000); // 에디터 로딩

  const frame = page.frames().find((f) => f.url().includes('PostWriteForm'));
  if (!frame) throw new Error('에디터 프레임(PostWriteForm)을 찾지 못했습니다.');

  // "작성 중이던 글이 있습니다" 불러오기 팝업 → 취소(=새로 쓰기)
  // 팝업이 뜰 때까지 확실히 기다렸다가 취소 클릭 (없으면 그냥 통과)
  try {
    const cancelBtn = frame.locator('.se-popup-button-cancel').first();
    await cancelBtn.waitFor({ state: 'visible', timeout: 7000 });
    await cancelBtn.click();
    await sleep(1200); // 팝업 닫힘 대기
  } catch {
    // 팝업 없음 (임시저장된 글이 없을 때)
  }

  await dismissHelp(frame);
  return frame;
}

/**
 * 에디터 오른쪽 "도움말" 패널이 상단 저장/발행 버튼을 가려 클릭이 막히는 경우가 있어 닫는다.
 * (닫기 버튼 후보를 차례로 시도 → 안 되면 패널을 화면에서 숨김)
 */
export async function dismissHelp(frame) {
  try {
    const title = frame.locator('.se-help-title').first();
    if (!(await title.isVisible({ timeout: 1500 }).catch(() => false))) return;
    const cands = ['.se-help-panel-close-button', 'button.se-help-close', '[class*="help"] button[class*="close"]', '[class*="container__"] button[class*="close"]'];
    for (const sel of cands) {
      const b = frame.locator(sel).first();
      if (await b.isVisible({ timeout: 500 }).catch(() => false)) {
        await b.click().catch(() => {});
        await sleep(800);
        if (!(await title.isVisible().catch(() => false))) return;
      }
    }
    await frame.evaluate(() => {
      const h = document.querySelector('.se-help-title');
      const box = h && (h.closest('[class*="container__"]') || (h.parentElement && h.parentElement.parentElement));
      if (box) box.style.display = 'none';
    });
    await sleep(500);
  } catch { /* 도움말 없음 */ }
}

/**
 * 사람처럼 한 글자씩 랜덤 지연으로 타이핑
 */
export async function humanType(page, text) {
  for (const ch of text) {
    await page.keyboard.type(ch);
    await sleep(rand(45, 160)); // 글자당 지연
    if (ch === ' ' && Math.random() < 0.15) await sleep(rand(150, 400)); // 단어 사이 가끔 멈칫
    if ('.!?。\n'.includes(ch)) await sleep(rand(300, 700)); // 문장 끝 쉼
  }
}

/**
 * 제목 입력
 */
export async function typeTitle(page, frame, title) {
  const titlePara = frame.locator('.se-documentTitle .se-text-paragraph').first();
  await titlePara.click();
  await sleep(rand(400, 900));
  await humanType(page, title);
  await sleep(rand(500, 1000));
}

/**
 * 본문 입력 (여러 줄 지원: \n 은 Enter)
 */
export async function typeBody(page, frame, body) {
  const bodyPara = frame.locator('.se-component.se-text .se-text-paragraph').first();
  await bodyPara.click();
  await sleep(rand(400, 900));

  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    await humanType(page, lines[i]);
    if (i < lines.length - 1) {
      await page.keyboard.press('Enter');
      await sleep(rand(200, 500));
    }
  }
  await sleep(rand(500, 1000));
}

/**
 * 본문 영역에 커서 두기
 */
export async function focusBody(frame) {
  const bodyPara = frame.locator('.se-component.se-text .se-text-paragraph').first();
  await bodyPara.click();
  await sleep(rand(300, 700));
}

/**
 * 현재 커서 위치에 텍스트 한 문단 입력 (Enter는 호출측에서 관리)
 */
export async function typeText(page, text) {
  await humanType(page, text);
  await sleep(rand(200, 500));
}

/**
 * 새 문단으로 이동 (Enter)
 */
export async function newParagraph(page) {
  await page.keyboard.press('Enter');
  await sleep(rand(200, 450));
}

/**
 * 구분선 삽입
 */
export async function insertDivider(frame) {
  const btn = frame.locator('button[data-name="horizontal-line"]').first();
  await btn.click();
  await sleep(rand(600, 1000));
}

/**
 * 문서 맨 끝에 새 본문 문단을 추가하고 커서를 그리로 옮긴다.
 * ("본문 추가" edge 버튼 사용 — 컴포넌트(인용구/구분선) 뒤로 확실히 빠져나오는 안정적 방법)
 */
export async function appendBodyParagraph(page, frame) {
  // "본문 추가" 버튼은 평소 display:none → 문서 하단에 실제 마우스를 호버해서 노출시킨 뒤 클릭
  const beforeCount = await frame.locator('.se-component').count();
  const last = frame.locator('.se-component').last();
  const box = await last.boundingBox().catch(() => null);
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 12);
    await sleep(rand(400, 700));
  }
  const btn = frame.locator('.se-canvas-bottom-button').first();
  try {
    await btn.click({ timeout: 3000 });
  } catch {
    await frame.evaluate(() => document.querySelector('.se-canvas-bottom-button')?.click());
  }
  await sleep(rand(500, 800));

  // 검증: 새 문단이 실제로 생기고 그 안에 커서(포커스)가 있는지 확인 → 아니면 명시적으로 클릭해서 포커스 강제
  // (버튼 클릭만으로 포커스가 안 잡히는 경우가 있어, 다음 타이핑이 유실되는 버그 방지)
  const afterCount = await frame.locator('.se-component').count();
  const newPara = frame.locator('.se-component.se-text .se-text-paragraph').last();
  const focused = await frame.evaluate(() => {
    const el = document.activeElement;
    return !!el && el.closest('.se-text-paragraph') != null;
  }).catch(() => false);

  if (afterCount <= beforeCount || !focused) {
    // 새 문단이 안 생겼거나 포커스가 안 잡힘 → 새 문단을 직접 클릭해서 강제 포커스
    try {
      await newPara.click({ timeout: 3000 });
      await sleep(rand(300, 500));
    } catch {
      // 그래도 실패하면 마지막 컴포넌트 안의 contenteditable을 직접 클릭
      await frame.locator('.se-component').last().locator('[contenteditable="true"]').first()
        .click({ timeout: 3000 }).catch(() => {});
      await sleep(rand(300, 500));
    }
  }
}

/**
 * 인용구 삽입 (텍스트 입력만; 탈출은 호출측이 appendBodyParagraph로 처리)
 */
export async function insertQuote(page, frame, text) {
  const btn = frame.locator('button[data-name="quotation"]').first();
  await btn.click();
  await sleep(rand(500, 900));
  await humanType(page, text);
  await sleep(rand(300, 600));
}

/**
 * 이미지 삽입 (사진 버튼 → 파일선택창 → 파일 업로드)
 * @param {string} imagePath  절대경로 이미지 파일
 */
export async function insertImage(page, frame, imagePath) {
  const before = await frame.locator('.se-component.se-image').count();

  const chooserPromise = page.waitForEvent('filechooser', { timeout: 15000 });
  await frame.locator('.se-image-toolbar-button').first().click();
  const chooser = await chooserPromise;
  await chooser.setFiles(imagePath);

  // 업로드 완료 대기: 이미지 컴포넌트 개수가 늘어날 때까지 폴링(최대 30초)
  const start = Date.now();
  while (Date.now() - start < 30000) {
    const now = await frame.locator('.se-component.se-image').count();
    if (now > before) break;
    await sleep(500);
  }
  await sleep(rand(1500, 2500)); // 렌더/썸네일 여유

  // 이미지 업로드 시 열리는 '라이브러리' 패널 닫기 (있으면)
  try {
    const closeBtn = frame.locator('button[class*="close"]').first();
    if (await closeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await closeBtn.click();
      await sleep(400);
    }
  } catch {}
}

/**
 * 임시저장 (발행 아님 — 안전)
 */
export async function saveDraft(frame) {
  await dismissHelp(frame);
  const saveBtn = frame.locator('button:has-text("저장")').first();
  await saveBtn.click();
  await sleep(2500);
}

/**
 * 발행 (실제 게시 — 주의!)
 * 상단 발행 버튼(.publish_btn__m9KHH) → 설정 레이어(공개설정/태그) → 최종 발행(.confirm_btn__WEaBq)
 *
 * @param {object} opts
 * @param {string[]} [opts.tags]  태그 목록 (최대 30개)
 * @param {'public'|'neighbor'|'both_neighbor'|'private'} [opts.visibility='public'] 공개 설정
 * @param {string} [opts.category]  카테고리명 (정확히 일치, 미지정 시 기본 카테고리)
 * @param {string} [opts.publishAt]  예약 발행 시각 "YYYY-MM-DD HH:MM" (분은 10분 단위)
 * @returns {Promise<string|null>} 발행된 글 URL (예약 발행은 'scheduled', 감지 실패 시 null)
 */
export async function publish(page, frame, opts = {}) {
  const { tags = [], visibility = 'public', category, publishAt } = opts;

  await dismissHelp(frame);
  // 1) 상단 발행 버튼 → 설정 레이어 열기
  await frame.locator('button[class*="publish_btn"]').first().click();
  await frame.locator('button[class*="confirm_btn"]').first().waitFor({ state: 'visible', timeout: 10000 });
  await sleep(rand(800, 1400));

  // 1.5) 카테고리 선택 (드롭다운 열기 → 정확히 일치하는 항목 클릭)
  if (category) {
    const catBtn = frame.locator('button[class*="selectbox_button"]').first();
    await catBtn.click();
    await sleep(rand(700, 1100));
    const esc = category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const item = frame.locator('li[class*="item"]').filter({ hasText: new RegExp(`^\\s*${esc}\\s*$`) }).first();
    try {
      await item.click({ timeout: 5000 });
    } catch {
      // 정확 일치 실패 시 부분 일치 폴백
      await frame.locator(`li[class*="item"]:has-text("${category}")`).first().click({ timeout: 5000 });
    }
    await sleep(rand(500, 900));
    // 선택 결과 확인
    const nowCat = (await catBtn.textContent().catch(() => '')) || '';
    if (!nowCat.includes(category)) console.warn(`  ⚠️ 카테고리 확인 실패 (현재: ${nowCat.trim()})`);
    else console.log(`  📂 카테고리: ${nowCat.trim()}`);
  }

  // 2) 공개 설정 (라디오는 label 클릭이 안정적)
  const radioId = { public: 'open_public', neighbor: 'open_neighbor', both_neighbor: 'open_both_neighbor', private: 'open_private' }[visibility];
  if (radioId && radioId !== 'open_public') {
    await frame.locator(`label[for="${radioId}"]`).click();
    await sleep(rand(400, 800));
  }

  // 3) 태그 입력 (#tag-input: 태그 타이핑 → Enter 반복)
  if (tags.length) {
    const tagInput = frame.locator('#tag-input');
    await tagInput.click();
    await sleep(rand(300, 600));
    for (const tag of tags.slice(0, 30)) {
      await humanType(page, tag.replace(/^#/, ''));
      await page.keyboard.press('Enter');
      await sleep(rand(300, 700));
    }
  }

  // 3.5) 예약 발행 설정 (publishAt: "YYYY-MM-DD HH:MM")
  if (publishAt) {
    const m = publishAt.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
    if (!m) throw new Error(`publishAt 형식 오류: "${publishAt}" (YYYY-MM-DD HH:MM)`);
    const [, y, mo, d, hh, mm] = m;

    await frame.locator('label[for="radio_time2"]').click();
    await sleep(rand(700, 1100));

    // 날짜 선택 (오늘과 다르면 달력에서 클릭)
    const dateInput = frame.locator('input[class*="input_date"]').first();
    const curVal = ((await dateInput.inputValue().catch(() => '')) || '').replace(/\D/g, ''); // "20260712"
    const targetVal = `${y}${mo}${d}`;
    if (curVal !== targetVal) {
      await dateInput.click();
      await frame.locator('.ui-datepicker').waitFor({ state: 'visible', timeout: 5000 });
      await sleep(rand(400, 700));
      // 목표 연·월까지 다음 달 이동 (최대 24회)
      for (let i = 0; i < 24; i++) {
        const label = await frame.locator('.ui-datepicker-title').textContent();
        const lm = label.match(/(\d{4})년\s*(\d{1,2})월/);
        if (lm && lm[1] === y && Number(lm[2]) === Number(mo)) break;
        await frame.locator('.ui-datepicker-next').click();
        await sleep(rand(300, 600));
      }
      await frame.locator('.ui-datepicker button.ui-state-default')
        .filter({ hasText: new RegExp(`^${Number(d)}$`) }).first().click();
      await sleep(rand(400, 800));
    }

    // 시/분 선택 (분은 10분 단위 옵션만 존재)
    await frame.locator('select[class*="hour_option"]').selectOption(hh);
    await sleep(rand(200, 400));
    await frame.locator('select[class*="minute_option"]').selectOption(mm);
    await sleep(rand(300, 600));
    console.log(`  ⏰ 예약 설정: ${y}-${mo}-${d} ${hh}:${mm}`);
  }

  // 4) 최종 발행
  await sleep(rand(500, 1000));
  await frame.locator('button[class*="confirm_btn"]').first().click();

  // 5) 발행 완료 대기
  if (publishAt) {
    // 예약 발행: 글 URL로 이동하지 않음 — 에디터가 닫히거나 목록으로 이동하면 성공
    try {
      await page.waitForURL((u) => !String(u).includes('Redirect=Write'), { timeout: 20000 });
    } catch {
      await sleep(3000);
    }
    return 'scheduled';
  }
  try {
    await page.waitForURL(/blog\.naver\.com\/.*(logNo=|\/\d{10,})/, { timeout: 20000 });
  } catch {
    await sleep(3000);
  }
  const url = page.url();
  return /logNo=|\/\d{10,}/.test(url) ? url : null;
}

// 공용 런처 재노출
export { launchBrowser };
