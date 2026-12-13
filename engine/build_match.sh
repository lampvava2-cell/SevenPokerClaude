#!/bin/sh
# 멀티플레이 1단계 시험판(샷 채팅창): 실험실 화면 + 샷 채팅창. artifact 본문(match.html)과 단독 페이지(match_index.html)
cd "$(dirname "$0")"
HEAD=$(mktemp); BODY=$(mktemp)
sed 's#<title>[^<]*</title>#<title>탑 당구장</title>#' lab2d_head.html > "$HEAD"
sed '$d' lab2d_body.html > "$BODY"   # 마지막 줄 <script> 빼고
{ cat "$HEAD" "$BODY" match_body.html; echo '<script>'; cat physics3d.js sound_clacks.js lab2d_app.js win_chars.js match_app.js; echo '</script>'; } > match.html
{ echo '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'; cat "$HEAD"; echo '</head><body>'; cat "$BODY" match_body.html; echo '<script>'; cat physics3d.js sound_clacks.js lab2d_app.js win_chars.js match_app.js; echo '</script></body></html>'; } > match_index.html
rm -f "$HEAD" "$BODY"
cp match.html ../server/shotchat_game.html   # 서버(구글 드라이브)에 올릴 게임 파일
# v1.73: Apps Script 는 내려줄 때 주석을 지우는데, 그림 data URI 안의 "//" 를 주석으로 오인해 줄 뒤를 잘라먹은 적이 있음 → 그림 base64 의 "/" 는 "\/" 로 써야 함
if grep -qE 'data:image/[a-z]+;base64,[^"'"'"']*//' ../server/shotchat_game.html; then echo '⚠ 경고: 그림 data URI 안에 // 가 있음 — Apps Script 에서 잘려 게임이 멈출 수 있음 ("/" 를 "\/" 로)'; exit 1; fi
