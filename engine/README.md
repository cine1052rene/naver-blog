# 네이버 블로그 자동 글쓰기

JSON 파일 하나로 네이버 블로그에 글을 씁니다.
제목·문단·구분선·인용구·사진을 순서대로 넣어주고, 사람처럼 한 글자씩 타이핑합니다.
태그·카테고리·공개설정·예약발행까지 자동으로 처리합니다.

---

## ⚠️ 먼저 읽어주세요

**⭐ 기본 동작 = 작성 후 바로 실제 발행(전체공개)** 입니다.
올리지 않고 임시저장만 하려면 JSON에 `"publish": false` 를 명시하세요.

| 기능 | 상태 |
|---|---|
| 제목 / 문단 / 구분선 / 인용구 / 사진 | ✅ 검증 완료 |
| 태그 / 카테고리 / 공개설정 | ✅ 검증 완료 |
| 임시저장 (`publish: false`) | ✅ 검증 완료 |
| 실제 발행 (`publish: true`) | ✅ 검증 완료 |
| 예약발행 (`publishAt`) | ✅ 검증 완료 |

**처음 쓰신다면** `samples/sample-publish-private.json` 처럼
`"visibility": "비공개"` 로 1회 발행해 보세요. 블로그에 노출되지 않고
결과만 눈으로 확인할 수 있습니다.

---

## 설치 (처음 1회)

```bash
# 1) 압축을 푼 폴더에서
bash setup.sh          # 파일 확장자 복원 (.js.txt → .js)

# 2) 필요한 것 설치
npm install
npx playwright install chrome

# 3) 네이버 로그인 (본인 계정, 1회만)
node src/login.js
```

`node src/login.js` 를 실행하면 크롬 창이 뜹니다. **직접 로그인**하시면
그 세션이 `profile/` 폴더에 저장되어 다음부터는 자동 로그인됩니다.

> 🔒 `profile/` 폴더에는 로그인 정보가 들어있습니다.
> 다른 사람에게 주거나 GitHub에 올리지 마세요.

---

## 🤖 Claude Code / ttapp 에 스킬로 등록 (권장, 처음 1회)

이걸 해두면 JSON을 직접 안 쓰고 **"블로그에 ○○ 글 써줘"** 한마디로 됩니다.
Claude 가 내용을 설계해서 JSON을 만들고, 이 엔진을 알아서 실행합니다.

```bash
# 1) 스킬 폴더로 복사
mkdir -p ~/.claude/skills/naverblog-post
cp skill/SKILL.md ~/.claude/skills/naverblog-post/

# 2) 엔진 경로·본인 아이디를 실제 값으로 바꾸기
sed -i '' 's#<ENGINE_DIR>#<여기에_압축푼_폴더_절대경로>#g' ~/.claude/skills/naverblog-post/SKILL.md
sed -i '' 's#<YOUR_ID>#<본인_네이버_아이디>#g'              ~/.claude/skills/naverblog-post/SKILL.md
```

> Windows(Git Bash) 는 `sed -i ''` 대신 `sed -i` 를 쓰세요.
> 잘 모르겠으면 `~/.claude/skills/naverblog-post/SKILL.md` 를 메모장으로 열고
> `<ENGINE_DIR>` / `<YOUR_ID>` 를 전부 찾아 바꾸면 됩니다.

**가장 쉬운 방법**: Claude Code 를 켜고 이렇게 말하면 알아서 해줍니다.
```
이 폴더에 있는 skill/SKILL.md 를 ~/.claude/skills/naverblog-post/ 에 설치하고
<ENGINE_DIR> 을 이 폴더 절대경로로, <YOUR_ID> 를 내 네이버 아이디로 바꿔줘
```

등록 후에는 Claude 에게 이렇게 쓰면 됩니다.
```
네이버 블로그에 오늘 다녀온 카페 후기 써줘
```
(기본은 **바로 발행(전체공개)** 입니다. 올리지 않으려면 "임시저장으로" 라고 말씀하세요)

스킬을 안 쓰고 JSON 을 직접 써도 똑같이 동작합니다.

---

## 사용법

```bash
node src/validate.js posts/내글.json     # 실행 전 검사 (브라우저 안 띄움)
node src/post.js     posts/내글.json     # 글쓰기
```

---

## JSON 작성법

```json
{
  "title": "글 제목",
  "blocks": [
    { "type": "text",    "text": "문단 내용" },
    { "type": "divider" },
    { "type": "quote",   "text": "인용구 내용" },
    { "type": "image",   "path": "/절대/경로/사진.jpg" }
  ],
  "tags": ["태그1", "태그2"],
  "category": "카테고리명",
  "publish": true,
  "visibility": "public"
}
```

| 항목 | 필수 | 설명 |
|---|---|---|
| `title` | ✅ | 글 제목 (100자 이하) |
| `blocks` | ✅ | 본문. 아래 4가지 타입을 원하는 순서로 |
| `tags` | | 태그 목록 (최대 30개) |
| `category` | | 블로그 카테고리 이름. 없으면 기본 카테고리 |
| `publish` | | **`true`=발행(기본)** / `false`=임시저장 |
| `visibility` | | `public`(기본) / `neighbor` / `both_neighbor` / `private` |
| `publishAt` | | 예약발행 `"YYYY-MM-DD HH:MM"` (10분 단위) |

**블록 타입**

| type | 필요한 값 | 결과 |
|---|---|---|
| `text` | `text` | 일반 문단 |
| `divider` | — | 가로 구분선 |
| `quote` | `text` | 인용구 박스 |
| `image` | `path` | 사진 (컴퓨터에 있는 파일의 **절대경로**) |

샘플은 `samples/` 폴더를 참고하세요.

| 파일 | 내용 |
|---|---|
| `sample-post.json` | 가장 기본 (제목 + 문단) |
| `sample-image.json` | 사진 포함 |
| `sample-category.json` | 카테고리 지정 |
| `sample-publish-private.json` | 비공개 발행 (첫 테스트용) |
| `sample-reserve.json` | 예약발행 |

---

## 문서

| 파일 | 내용 |
|---|---|
| `AI_POSTING_GUIDE.md` | AI(Claude)에게 글을 설계시킬 때의 작성 규칙 |
| `DOCS.md` | 엔진 내부 구조 / 옵션 전체 레퍼런스 |

---

## 실행하면 이런 게 나옵니다

```
📄 내글.json
   블록 7개 / 태그 5개 / 모드: 🚀 발행(전체공개)
  🧱 렌더 결과 (7개 컴포넌트)
     [0] se-text            "첫 문단입니다..."
     [1] se-image           "사진.jpg"
     [2] se-horizontalLine  ""
  🚀 발행 완료 → https://blog.naver.com/아이디/123456789
```

`🧱 렌더 결과` 에 **블록이 의도한 순서대로 들어갔는지** 꼭 확인하세요.

---

## 문제가 생기면

| 증상 | 원인 / 해결 |
|---|---|
| 로그인 페이지가 뜸 | 세션 만료. `node src/login.js` 재실행 |
| `이미지 파일을 찾을 수 없습니다` | `path` 는 **절대경로**여야 합니다 |
| `카테고리를 찾지 못했습니다` | 블로그 관리에 있는 이름과 **정확히** 일치해야 합니다 |
| 글이 이상하게 들어감 | `🧱 렌더 결과` 로그를 제작자에게 보내주세요 |
| 예약발행 시간이 안 잡힘 | 네이버는 **10분 단위**만 허용합니다 (`14:35` ❌ / `14:30` ✅) |

실패하면 `/tmp/` 에 오류 화면이 저장됩니다.

---

## 덤 — 네이버 카페도 됩니다

이 패키지에는 블로그 엔진만 들어 있습니다.
카페 자동 글쓰기가 필요하시면 제작자에게 별도로 요청하세요.

---

## 주의사항

- **자동 글쓰기는 절제해서 쓰세요.** 짧은 시간에 글을 대량으로 올리면
  네이버 어뷰징 정책에 걸릴 수 있습니다.
- 이 프로그램은 **본인 계정·본인 권한 범위 안에서만** 동작합니다.
- 공개 발행이 기본이므로, **타인 얼굴이 식별되는 사진**은 넣지 마세요.
