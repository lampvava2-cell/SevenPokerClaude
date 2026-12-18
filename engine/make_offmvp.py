# 장외 샷 3D 맛보기(MVP) 페이지 만들기: docs/3d맛보기_장외.json + engine/replay3d.js → web/mvp3d_off.html
import json, os
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..')
d = json.load(open(os.path.join(R, 'docs', '3d맛보기_장외.json'), encoding='utf-8'))
js = open(os.path.join(H, 'replay3d.js'), encoding='utf-8').read()
sh = d['shot']; elev = round(sh['elev'] * 180 / 3.14159265)
hop = round((d['offZ'] - d['R']) * 100)
ev = [e for e in d['events'] if e['t'] < d['offT']]
hb = next((e for e in ev if e['type'] == 'ball' and 0 in (e['i'], e['j'])), None)
hit = d['names'][hb['j'] if hb['i'] == 0 else hb['i']] if hb else '공'
nc = sum(1 for e in ev if e['type'] == 'cushion' and e['i'] == 0)
page = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>장외 샷 3D 맛보기</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600;700&family=Barlow+Condensed:wght@600;700&display=swap">
<style>
:root{{--bg:#0d1116;--card:#161c24;--line:#2c3642;--ink:#e9eef4;--muted:#9aa6b2;--gold:#e2b04a;--hi:#ffd77a;--red:#ff7a6a;--f-num:"Barlow Condensed",sans-serif}}
*{{box-sizing:border-box;-webkit-tap-highlight-color:transparent}}
body{{margin:0;background:var(--bg);color:var(--ink);font:400 14px/1.55 "IBM Plex Sans KR",sans-serif;padding:14px 16px 30px;max-width:620px;margin:auto}}
h1{{font-size:19px;margin:4px 0 2px}}.sub{{color:var(--muted);font-size:13px;margin:0 0 12px}}
.mvp{{display:inline-block;font:700 11px/1 var(--f-num);letter-spacing:.06em;color:#1b1203;background:var(--hi);border-radius:5px;padding:3px 5px;vertical-align:3px;margin-right:4px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:10px 0}}
.stats{{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}}.st{{background:#0f141a;border:1px solid var(--line);border-radius:10px;padding:8px 6px;text-align:center}}
.st b{{display:block;font:700 22px/1.1 var(--f-num);color:var(--hi)}}.st span{{font-size:11.5px;color:var(--muted)}}
ol{{margin:6px 0 0;padding-left:20px}}li{{margin:3px 0}}
#go{{display:block;width:100%;margin:14px 0 6px;padding:15px;border:0;border-radius:14px;background:linear-gradient(135deg,#e2b04a,#ffd77a);color:#1b1203;font:800 18px "IBM Plex Sans KR",sans-serif;box-shadow:0 6px 20px rgba(226,176,74,.25)}}
#go:disabled{{opacity:.6}}#msg{{min-height:20px;font-size:13px;color:var(--muted);text-align:center}}
.note{{font-size:12.5px;color:var(--muted)}}.red{{color:var(--red);font-weight:700}}
</style></head><body>
<h1><span class="mvp">MVP</span>🚀 장외 샷 3D 맛보기</h1>
<p class="sub">물리엔진으로 직접 쳐 본 실제 샷이에요. 수구가 적구를 세게 맞고 튀어 올라 <span class="red">다이 밖으로</span> 날아가요.</p>
<div class="card"><div class="stats">
<div class="st"><b>100%</b><span>힘</span></div><div class="st"><b>{elev}°</b><span>큐 기울기</span></div><div class="st"><b>{d['offT']:.2f}초</b><span>장외 순간</span></div>
<div class="st"><b>{d['offSpeed']:.1f}</b><span>그때 속도 m/s</span></div><div class="st"><b>{hop}cm</b><span>천 위로 뜬 높이</span></div><div class="st"><b>제9판</b><span>물리엔진</span></div>
</div></div>
<div class="card"><b>이렇게 보여요</b><ol>
<li>수구가 {hit}{'' if hit.endswith('공') else ' 공'}을 세게 맞히고 위로 튀어 올라 그대로 날아가요 (여기까지 물리엔진 계산 그대로)</li>
<li>쿠션을 넘는 순간 <b>🚀 장외!</b> — 그 순간 속도로 포물선을 그리며 날아가요</li>
<li>레일·당구장 바닥에 떨어져 <b>💥</b> 몇 번 튀다가 굴러 멈춰요</li></ol></div>
<button type="button" id="go">🎬 3D로 보기</button><div id="msg"></div>
<p class="note">· 처음엔 <b>🚀 장외</b> 카메라(공이 나간 자리 뒤·위)로 시작해요. 위쪽 버튼으로 큐 뒤·따라가기·옆 낮게·위에서·비스듬히 전체로 바꿔 보세요.<br>· 한 손가락으로 끌면 돌려 보기, 두 손가락으로 확대/축소, 아래에서 속도(1배~⅒배)와 반복을 고를 수 있어요.<br>· 쿠션을 넘은 뒤 비행 장면은 3D 화면에서만 이어 그린 거예요. 장외 판정과 물리엔진 계산은 그대로예요.</p>
<script>
{js}
</script>
<script>
const D = {json.dumps(d, ensure_ascii=False, separators=(',', ':'))};
const go = document.getElementById('go'), msg = document.getElementById('msg');
go.onclick = () => {{ go.disabled = true; msg.textContent = '3D 그림 도구를 불러오는 중…';
  Replay3D.open({{ frames: D.frames, hz: D.hz, duration: D.duration, events: D.events, colors: D.colors, names: D.names, theme: D.theme, L: D.L, W: D.W, R: D.R, RAIL: D.RAIL, CUSH: D.CUSH, s: 0, e: D.duration, title: '장외 맛보기' }})
    .then(() => {{ msg.textContent = ''; }}).catch(() => {{ msg.textContent = '⚠ 3D 그림 도구를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; }}).finally(() => {{ go.disabled = false; }}); }};
</script>
</body></html>
'''
open(os.path.join(R, 'web', 'mvp3d_off.html'), 'w', encoding='utf-8').write(page)
print('ok', len(page))
