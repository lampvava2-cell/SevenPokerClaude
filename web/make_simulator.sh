#!/bin/sh
# 당구엔진 시뮬레이터(튜닝 시뮬레이터) 페이지 만들기: practice 화면 + engine/sim_tune.js (물리 튜닝판·상세 설명·튜닝버전 저장)
# 저장·목록은 멀티플레이 서버(Apps Script)의 'tunes' 시트 — 주소는 메인 페이지(index.html)의 MULTI_URL 을 그대로 씀
cd "$(dirname "$0")"
API=$(grep -o "const MULTI_URL = '[^']*'" index.html | sed "s/const MULTI_URL = '//; s/'$//")
{ sed -e "s#<title>[^<]*</title>#<title>당구엔진 시뮬레이터</title><script>window.SIM_MODE=1;window.SIM_API='$API'</script>#" -e 's#</body>##' -e 's#</html>##' ../engine/index.html
  echo '<script>'; cat ../engine/sim_tune.js; echo '</script></body></html>'; } > "$1"
