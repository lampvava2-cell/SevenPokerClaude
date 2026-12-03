#!/bin/sh
# gh-pages 브랜치에 올리기: 제작자가 GitHub에서 직접 올린 bg/ 폴더(배경 사진)는 지우지 않고 그대로 둠
# 사용: web/publish_pages.sh <gh-pages 작업 폴더>
set -e
cd "$(dirname "$0")"; ./make_pages.sh; W="$1"
git -C "$W" fetch -q origin gh-pages && git -C "$W" reset -q --hard origin/gh-pages
find "$W" -mindepth 1 -maxdepth 1 ! -name .git ! -name bg -exec rm -rf {} +
mkdir -p "$W/bg"; cp -a out/. "$W/"
[ -f "$W/bg/README.md" ] || cp bg/README.md "$W/bg/"
