#!/bin/bash
# Gmail이 .js 첨부를 zip 안에서도 차단하기 때문에 .js.txt 로 담아 보냈습니다.
# 이 스크립트가 원래 확장자(.js)로 되돌립니다.
set -e
cd "$(dirname "$0")"
n=0
for f in src/*.js.txt; do
  [ -e "$f" ] || continue
  mv "$f" "${f%.txt}"
  n=$((n+1))
done
echo "✅ 복원 완료: ${n}개 파일 (src/*.js)"
echo
echo "다음 순서로 진행하세요:"
echo "  1) npm install"
echo "  2) npx playwright install chrome"
echo "  3) node src/login.js      ← 본인 네이버 계정으로 1회 로그인"
echo "  4) node src/post.js samples/sample-post.json"
