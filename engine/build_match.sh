#!/bin/sh
# 멀티플레이 1단계 시험판(샷 채팅창): 실험실 화면 + 샷 채팅창. artifact 본문(match.html)과 단독 페이지(match_index.html)
cd "$(dirname "$0")"
HEAD=$(mktemp); BODY=$(mktemp)
sed 's#<title>[^<]*</title>#<title>샷 채팅 당구</title>#' lab2d_head.html > "$HEAD"
sed '$d' lab2d_body.html > "$BODY"   # 마지막 줄 <script> 빼고
{ cat "$HEAD" "$BODY" match_body.html; echo '<script>'; cat physics3d.js sound_clacks.js lab2d_app.js match_app.js; echo '</script>'; } > match.html
{ echo '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'; cat "$HEAD"; echo '</head><body>'; cat "$BODY" match_body.html; echo '<script>'; cat physics3d.js sound_clacks.js lab2d_app.js match_app.js; echo '</script></body></html>'; } > match_index.html
rm -f "$HEAD" "$BODY"
cp match.html ../server/shotchat_game.html   # 서버(구글 드라이브)에 올릴 게임 파일
