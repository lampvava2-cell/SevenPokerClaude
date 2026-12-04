#!/bin/sh
# 혼자연습하기-개발자모드 페이지 만들기: practice.html 과 같은 화면 + '개발자모드' 표시
# 시험할 변경은 engine/index_dev.html 로 따로 빌드해 두면 그걸 씀 (없으면 지금 practice 와 똑같음)
cd "$(dirname "$0")"
SRC=../engine/index.html; [ -f ../engine/index_dev.html ] && SRC=../engine/index_dev.html
sed -e 's#<title>[^<]*</title>#<title>혼자연습하기-개발자모드</title><script>window.DEV_MODE=1</script>#' \
    -e 's#</body>#<div id="devTag" aria-hidden="true">🛠 개발자모드</div><style>\#devTag{position:fixed;right:max(8px,env(safe-area-inset-right,0px));bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:200;pointer-events:none;font:700 11px/1 system-ui,sans-serif;color:\#2a1a02;background:\#f2c14e;border-radius:999px;padding:4px 9px;box-shadow:0 2px 8px rgba(0,0,0,.4);opacity:.9}</style></body>#' \
    "$SRC" > "$1"
