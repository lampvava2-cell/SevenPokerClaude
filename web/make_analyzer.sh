#!/bin/sh
# 샷 분석기 페이지 만들기: 나 혼자 치기(practice) 화면 그대로 + engine/analyzer.js (멀티 경기 샷 #번호 → 다시 치기 + 분석)
cd "$(dirname "$0")"
{ sed -e "s#<title>[^<]*</title>#<title>샷 분석기</title><script>window.ANA_MODE=1</script>#" -e 's#</body>##' -e 's#</html>##' ../engine/index.html
  echo '<script>'; cat ../engine/referee3d.js ../engine/replay3d.js ../engine/analyzer.js; echo '</script></body></html>'; } > "$1"
