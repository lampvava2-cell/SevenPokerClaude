#!/usr/bin/env python3
"""플레이어용 보고서 → 배포용 단독 페이지(web/report_*.html, 데이터 내장) + 미리보기 조각(docs/*_보고서.html)"""
import json, re, os
H = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(H, '..', 'web')
REPORTS = [  # (원본 조각, 데이터, 내보낼 이름, 카톡 미리보기 설명)
  ('분리각_시뮬레이션_보고서.html', '분리각_궤적.json', 'report_split.html', '수구 분리 궤적 비교', '세게 칠수록 수구는 벌어진다, 그런데 중간 힘을 넘기면? 끊어·보통·밀어 궤적을 직접 움직여 보세요.'),
  ('회전_쿠션_보고서_원본.html', '회전_쿠션_궤적.json', 'report_spin.html', '회전과 힘, 쿠션 길 비교', '당점 20이면 쿠션 길이 얼마나 길어질까? 회전과 힘에 따라 바뀌는 수구 길을 직접 움직여 보세요.'),
]
def links(me):
  return ' · '.join(f'<a href="{n}">{t}</a>' for _, _, n, t, _ in REPORTS if n != me)
for src, data, name, title, desc in REPORTS:
  s = open(os.path.join(H, src)).read(); d = json.dumps(json.load(open(os.path.join(H, data))), separators=(',', ':')).replace('</', '<\\/')
  s = re.sub(r'<meta name="claude:[^>]*>\n', '', s)
  # 데이터 주입: 원본이 fetch 방식이면 내장 데이터로 바꿈
  s = s.replace("fetch('paths.json').then(r => r.json()).then(j => {", "Promise.resolve(window.RPT_DATA).then(j => {").replace('/*DATA*/null', 'window.RPT_DATA')
  foot = ('<footer class="band" style="padding-top:0"><div class="in note" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">'
          f'<span>🎱 탑 당구장 · 게임 물리엔진 시뮬레이션 보고서 · 2026.12<br>다른 보고서: {links(name)}</span>'
          '<button type="button" id="dl" style="font:inherit;font-size:15px;font-weight:700;min-height:44px;padding:0 18px;border-radius:99px;border:0;background:#0f6a40;color:#fff;cursor:pointer">⬇ 이 보고서 파일로 저장</button></div></footer>\n')
  i = s.index('<script>'); s = s[:i] + foot + f'<script>window.RPT_DATA={d};</script>\n' + s[i:]
  s = s.replace('<title>' + title + '</title>', f'<title>{title} · 탑 당구장</title>', 1)
  dl = ("<script>document.getElementById('dl').onclick=function(){var n='tbg_" + name + "';function go(t){var u=URL.createObjectURL(new Blob([t],{type:'text/html'})),x=document.createElement('a');x.href=u;x.download=n;document.body.appendChild(x);x.click();setTimeout(function(){URL.revokeObjectURL(u);x.remove()},2000)}"
        "fetch(location.href).then(function(r){if(!r.ok)throw 0;return r.text()}).then(go).catch(function(){go('<!doctype html>\\n'+document.documentElement.outerHTML)})};</script>\n")
  head = (f'<!doctype html>\n<html lang="ko"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
          f'<meta property="og:title" content="{title} · 탑 당구장">\n<meta property="og:description" content="{desc}">\n<meta name="description" content="{desc}">\n')
  open(os.path.join(WEB, name), 'w').write(head + s + dl + '</html>\n')
  print(name, os.path.getsize(os.path.join(WEB, name)))
# 미리보기(Artifact)용 회전 보고서: 데이터 내장 조각
s = open(os.path.join(H, '회전_쿠션_보고서_원본.html')).read().replace('/*DATA*/null', json.dumps(json.load(open(os.path.join(H, '회전_쿠션_궤적.json'))), separators=(',', ':')))
open(os.path.join(H, '회전_쿠션_보고서.html'), 'w').write(s)
