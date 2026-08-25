---
name: naverblog-post
description: This skill should be used when the user asks to write, publish, draft, or schedule a post on their Naver Blog (네이버 블로그) — e.g. "네이버 블로그에 ○○ 주제로 글 써줘", "블로그에 발행해줘", "블로그 글 예약 발행해줘". It designs the post content (title, paragraphs, images, tags) as JSON, optionally generates images via the together-image MCP, and executes the Playwright automation engine at <ENGINE_DIR> to type the post like a human and publish it. Works from any project on this Mac.
---

# Naver Blog Auto-Posting (네이버 블로그 자동 포스팅)

## Overview

Naver Blog has no official write API (discontinued 2020). This skill uses a pre-built
Playwright automation engine that types posts **like a human** into SmartEditor ONE,
using a persistent logged-in Chrome profile.

- **Engine location (fixed)**: `<ENGINE_DIR>`
- **Login session**: stored in `profile/` folder there — already logged in as `<YOUR_ID>` (<YOUR_BLOG_NAME>). Never commit or copy this folder.
- **Division of labor**: Claude designs *what* to write (JSON); the engine handles *how* to type/publish it.

## Prerequisites

- This Mac only (engine + login profile live here). The blog owner's PC must be on.
- If login expired (engine errors with login page): run `node src/login.js` in the engine dir and ask the user to log in once manually.

## Workflow

### 1. Design the post as JSON

Write a JSON file (e.g. `<ENGINE_DIR>/posts/<slug>.json`):

```json
{
  "title": "제목 (100자 이하)",
  "blocks": [
    { "type": "text",    "text": "문단 내용. 한 문단 = 한 블록." },
    { "type": "image",   "path": "assets/이름.png" },
    { "type": "divider" },
    { "type": "quote",   "text": "인용/강조 한 문장." }
  ],
  "tags": ["태그1", "태그2"],
  "publish": true,
  "visibility": "public",
  "category": "카테고리명",
  "publishAt": "YYYY-MM-DD HH:MM"
}
```

| Field | Required | Notes |
|---|---|---|
| `title` | ✅ | ≤100 chars |
| `blocks` | ✅ | Rendered in order. Types: `text`, `divider`, `quote`, `image` |
| `tags` | ⬜ | ≤30, only closely related, 3–7 recommended |
| `publish` | ⬜ | `true`=실제 발행 (**default**) / `false`=임시저장 |
| `visibility` | ⬜ | `public`(default) / `neighbor` / `both_neighbor` / `private` |
| `category` | ⬜ | Must exactly match an existing blog category name |
| `publishAt` | ⬜ | Scheduled publish. Minutes must be a multiple of 10, future time only |

**Content principles** (Naver filters AI-spam aggressively since 2025):
- Natural, human, experience-based writing. No keyword stuffing, no ad-speak.
- Split into many short `text` blocks (mobile readability). Intro → body with divider/quote rhythm → closing.
- Quotes sparingly (1–2 max). Full details: `<ENGINE_DIR>/AI_POSTING_GUIDE.md`

### 2. (Optional) Generate images

Use `mcp__together-image__generate_image` (FLUX.1-schnell, ~$0.003/img):
- `prompt`: English, scene matching the paragraph, consistent style, **must include "no text"**
- `output_path`: `<ENGINE_DIR>/assets/<name>.png`
- `width: 1024, height: 576` (16:9 fits blog body)
- 1–3 images per post. On 429 rate limit, wait a few seconds and retry.
- Reference the file in an `image` block: `{ "type": "image", "path": "assets/<name>.png" }`

### 3. Execute the engine

The run takes 1–5+ minutes (human-speed typing), so always use nohup + polling:

```bash
cd <ENGINE_DIR>
nohup node src/post.js posts/<slug>.json > /tmp/naverblog_post.log 2>&1 &
echo "PID=$!"
# then wait:
until ! ps -p <PID> > /dev/null 2>&1; do sleep 5; done; cat /tmp/naverblog_post.log
```

- JSON is validated automatically before touching the blog (schema errors abort safely).
- Success output: `PUBLISHED_URL: https://blog.naver.com/<YOUR_ID>/<logNo>` (or `scheduled` for reserved posts, nothing for drafts).
- Result screenshot: `/tmp/post_result.png` — read it to visually confirm, and report the URL to the user.
- On failure: exit 1 + `/tmp/post_error.png` screenshot. Read it to diagnose (common: login expired, popup change).

## Safety rules

- ⭐ **DEFAULT = `"publish": true, "visibility": "public"` (즉시 전체공개 발행).**
  사용자 지시(2026-07-29): 별말 없으면 **글 작성 후 바로 공개 발행**하는 것이 기본 동작이다.
  임시저장을 원하면 사용자가 "임시저장으로", "초안만" 이라고 명시했을 때만 `publish: false`.
- 발행 후에는 반드시 `PUBLISHED_URL` 과 `/tmp/post_result.png` 를 확인하고 사용자에게 URL을 보고할 것.
- 엔진 테스트 목적일 때만 `"publish": true, "visibility": "private"` — 발행되지만 남에게 안 보임.
- ⚠️ 사진에 **타인의 얼굴이 식별 가능하게** 나오면 그 컷은 빼거나 뒷모습 컷으로 대체할 것 (공개 발행이 기본이므로).
- Do not run two engine instances at once (single Chrome profile).
- Never touch/copy/commit the `profile/` folder (login credentials).

## Existing blog categories (as of 2026-07)

일삼을 담자(default) / <YOUR_BLOG_NAME> / <YOUR_BLOG_NAME>하우스cafe / 만들어보기 / 오픈마켓지식 / 사진찍기
