#!/bin/sh
# GitHub Pages(gh-pages 브랜치)에 올릴 파일 만들기: 메인 메뉴(index.html) + 혼자 연습하기(practice.html)
cd "$(dirname "$0")"
../engine/build2d.sh >/dev/null
mkdir -p out && cp index.html out/index.html && cp ../engine/index.html out/practice.html && ./make_simulator.sh out/simulator.html && ./make_vs.sh out/vs.html && ./make_analyzer.sh out/analyzer.html && touch out/.nojekyll && cp guide.html out/guide.html && mkdir -p out/sfx && cp sfx/*.mp3 out/sfx/ && mkdir -p out/guide && cp guide/*.jpg out/guide/ && cp sw.js manifest.webmanifest preview.html out/ && mkdir -p out/bg && cp bg/README.md out/bg/ && mkdir -p out/icons && cp icons/*.png icons/*.jpg out/icons/ && mkdir -p out/icons/logo && cp icons/logo/*.webp out/icons/logo/
