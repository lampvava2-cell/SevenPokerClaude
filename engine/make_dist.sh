#!/bin/sh
# 친구 배포용 단일 파일 만들기 — 제작자가 요청할 때만 실행: dist/carom_practice_<버전>.html
cd "$(dirname "$0")"
./build2d.sh
V=$(grep -o "APP_VERSION = '[^']*'" lab2d_app.js | cut -d"'" -f2)
mkdir -p ../dist && cp index.html "../dist/carom_practice_${V}.html" && echo "../dist/carom_practice_${V}.html"
