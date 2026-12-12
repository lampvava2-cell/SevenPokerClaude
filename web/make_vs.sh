#!/bin/sh
# 컴터와 1대1 매치 페이지 만들기: 나 혼자 치기(practice) 화면 그대로 + 컴터 두뇌(cpu.js)·멘트(talk.js)·경기 진행(vs_app.js)
# 컴터는 일꾼(Worker)에서 생각 → 물리엔진+두뇌 원문을 <script type="text/plain" id="vsLib"> 에 넣어 둠
cd "$(dirname "$0")"
{ sed -e "s#<title>[^<]*</title>#<title>컴터와 1대1 매치</title><script>window.VS_MODE=1</script>#" -e 's#</body>##' -e 's#</html>##' ../engine/index.html
  echo '<script type="text/plain" id="vsLib">'; cat ../engine/physics3d.js ../engine/cpu/cpu.js | sed 's#</script#<\\/script#g'; echo '</script>'
  echo '<script>'; cat ../engine/cpu/cpu.js ../engine/cpu/talk.js ../engine/cpu/quotes.js ../engine/cpu/avatars.js ../engine/cpu/vs_app.js; echo '</script></body></html>'; } > "$1"
