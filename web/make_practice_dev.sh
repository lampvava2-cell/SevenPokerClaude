#!/bin/sh
# 혼자연습하기-개발자모드 페이지 만들기: practice.html 과 같은 화면 + '개발자모드' 표시
# 시험할 변경은 engine/index_dev.html 로 따로 빌드해 두면 그걸 씀 (없으면 지금 practice 와 똑같음)
cd "$(dirname "$0")"
SRC=../engine/index.html; [ -f ../engine/index_dev.html ] && SRC=../engine/index_dev.html
sed -e 's#<title>[^<]*</title>#<title>혼자연습하기-개발자모드</title><script>window.DEV_MODE=1</script>#' \
    -e 's#</body>#<script>(function(){var t=document.createElement("span");t.id="devTag";t.className="chip";t.setAttribute("aria-label","개발자모드");t.textContent="🛠 개발자모드";document.getElementById("topbar").appendChild(t);if(window.resize)resize();})();</script><style>\#devTag{color:\#2a1a02;background:\#f2c14e;border-color:\#f2c14e;font-weight:700;pointer-events:none}</style></body>#' \
    "$SRC" > "$1"
