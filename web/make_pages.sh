#!/bin/sh
# GitHub Pages(gh-pages 브랜치)에 올릴 파일 만들기: 메인 메뉴(index.html) + 혼자 연습하기(practice.html)
cd "$(dirname "$0")"
../engine/build2d.sh >/dev/null
mkdir -p out && cp index.html out/index.html && cp ../engine/index.html out/practice.html && ./make_simulator.sh out/simulator.html && ./make_vs.sh out/vs.html && ./make_analyzer.sh out/analyzer.html && touch out/.nojekyll && cp guide.html out/guide.html && cp archive.html out/archive.html && cp bgstats.html out/bgstats.html && cp mvp3d.html out/mvp3d.html && python3 ../engine/make_offmvp.py >/dev/null && cp mvp3d_off.html out/mvp3d_off.html && cp report_*.html reports.html reports_all.zip out/ && mkdir -p out/arch && cp arch/*.webp out/arch/ && mkdir -p out/sfx && cp sfx/*.mp3 out/sfx/ && mkdir -p out/guide && cp guide/*.jpg guide/*.mp4 out/guide/ && cp sw.js manifest.webmanifest preview.html referee_drafts.html smoke_drafts.html prop_drafts.html tab_drafts.html shotfx_preview.html sfx_preview.html shotbtn_preview.html hitfx_preview.html shotdial_preview.html dialmotion_preview.html mechbtn_preview.html out/ && cp ../engine/referee3d.js out/ && mkdir -p out/bg && cp bg/README.md out/bg/ && mkdir -p out/icons && cp icons/*.png icons/*.jpg out/icons/ && mkdir -p out/icons/logo && cp icons/logo/*.webp out/icons/logo/ && mkdir -p out/icons/tab && cp icons/tab/*.png out/icons/tab/
# v2.28 메인 날짜 띠 뒷면 = 게임 버전: docs/DESIGN.md 마지막 'vN.NN' 줄 번호 + 올린 날짜(한국 시간)
VER=$(grep -oE '^- v[0-9]+\.[0-9]+' ../docs/DESIGN.md | tail -1 | sed 's/^- //'); DAY=$(TZ=Asia/Seoul date +'%-m월%-d일')
[ -n "$VER" ] && for f in out/index.html out/preview.html; do sed -i "s/const TB_VER = 'dev', TB_DATE = ''/const TB_VER = '$VER', TB_DATE = '$DAY'/" "$f"; done
# v2.78 깻잎 미리보기: 혼자 연습하기 화면 + engine/kkdemo.js (실제 쿠폰 없음)
{ sed -e "s#<title>[^<]*</title>#<title>깻잎 미리보기</title><script>window.KK_DEMO=1</script>#" -e 's#</body>##' -e 's#</html>##' ../engine/index.html; echo '<script>'; cat ../engine/kkdemo.js; echo '</script></body></html>'; } > out/kkdemo.html
