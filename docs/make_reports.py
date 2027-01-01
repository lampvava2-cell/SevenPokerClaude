#!/usr/bin/env python3
"""플레이어용 보고서 빌드
 원본 조각(docs/*_원본.html 등) + 데이터(json) → 배포용 단독 페이지 web/report_*.html (데이터 내장, 저장 버튼)
 + 보고서 모음 web/reports.html + 한꺼번에 받기 web/reports_all.zip
 원본 자리표시: /*CSS*/ → 보고서_공통.css, /*COMMON*/ → 보고서_공통.js, /*DATA*/null → 데이터
 사용: python3 docs/make_reports.py  (그 뒤 sh web/make_pages.sh + gh-pages 게시)"""
import json, re, os, zipfile, html
H = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(H, '..', 'web')
SITE = 'https://lampvava2-cell.github.io/SevenPokerClaude/'
# (원본, 데이터, 내보낼 이름, 제목, 한 줄 설명, 아이콘)
REPORTS = [
  ('분리각_시뮬레이션_보고서.html', '분리각_궤적.json', 'report_split.html', '수구 분리 궤적 비교', '세게 칠수록 수구는 벌어진다, 그런데 중간 힘을 넘기면? 끊어·보통·밀어 궤적을 직접 움직여 보세요.', '↗️'),
  ('거리분리각_보고서_원본.html', '거리분리각_결과.json', 'report_gap.html', '수구–1적구 거리별 분리각', '1적구가 멀면 당점이 안 먹는다? 거리 15cm~150cm, 두께·당점·힘별로 두 공이 갈라지는 각도를 비교해 보세요.', '📐'),
  ('회전_쿠션_보고서_원본.html', '회전_쿠션_궤적.json', 'report_spin.html', '회전과 힘, 쿠션 길 비교', '당점 20이면 쿠션 길이 얼마나 길어질까? 회전과 힘에 따라 바뀌는 수구 길을 직접 움직여 보세요.', '🌀'),
  ('두께_보고서_원본.html', '두께_궤적.json', 'report_thick.html', '두께에 따른 두 공의 길', '두께 1/8 차이로 1적구와 수구는 어디로 갈까? 두께와 힘을 움직여 두 공의 길을 비교해 보세요.', '🟡'),
  ('밀기끌기_보고서_원본.html', '밀기끌기_결과.json', 'report_draw.html', '상하 당점, 밀기와 끌기', '하단을 줘도 안 끌리는 이유는? 당점·힘·스트로크별로 수구가 몇 개 따라가고 끌려오는지 한 장에.', '↕️'),
  ('이동거리_보고서_원본.html', '이동거리_결과.json', 'report_dist.html', '힘별 수구 이동거리', '힘 50%면 몇 m를 갈까? 힘을 두 배로 주면 두 배로 갈까? 힘 조절 감을 잡는 거리표.', '📏'),
  ('컴터_보고서_원본.html', '컴터_결과.json', 'report_cpu.html', '컴터는 어떻게 치는가', '컴터와 1대1 매치의 컴터는 무엇을 보고 어떻게 샷을 고를까? 미리 쳐 보기·여섯 가지 성향·단계별 비율과 실측 득점률.', '🖥'),
]
# v4.12 따로 만든 단독 보고서 (원본 조각 없이 web/ 에 바로 있음): (파일, 제목, 설명, 아이콘)
PREBUILT = [('report_tip.html', '당점, 게임과 현실은 어떻게 다른가', '파란 점은 팁 중심일까, 공에 닿는 한 점일까? 팁 크기와 공의 곡면 때문에 생기는 차이를 물리엔진 코드와 계산으로 비교.', '🎯')]
CSS = open(os.path.join(H, '보고서_공통.css')).read(); JS = open(os.path.join(H, '보고서_공통.js')).read()
DL_JS = ("<script>document.getElementById('dl').onclick=function(){var n=this.dataset.n;function go(t){var u=URL.createObjectURL(new Blob([t],{type:'text/html'})),x=document.createElement('a');x.href=u;x.download=n;document.body.appendChild(x);x.click();setTimeout(function(){URL.revokeObjectURL(u);x.remove()},2000)}"
         "fetch(location.href).then(function(r){if(!r.ok)throw 0;return r.text()}).then(go).catch(function(){go('<!doctype html>\\n'+document.documentElement.outerHTML)})};</script>\n")
def head(title, desc):
  return (f'<!doctype html>\n<html lang="ko"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
          f'<meta property="og:title" content="{title} · 탑 당구장">\n<meta property="og:description" content="{desc}">\n<meta name="description" content="{desc}">\n')
def fill(s, data):
  s = s.replace('/*CSS*/', CSS).replace('/*COMMON*/', JS)
  return s.replace('/*DATA*/null', data)
for src, dfile, name, title, desc, ic in REPORTS:
  s = open(os.path.join(H, src)).read()
  d = json.dumps(json.load(open(os.path.join(H, dfile))), separators=(',', ':')).replace('</', '<\\/')
  s = re.sub(r'<meta name="claude:[^>]*>\n', '', s)
  s = s.replace("fetch('paths.json').then(r => r.json()).then(j => {", "Promise.resolve(window.RPT_DATA).then(j => {")
  s = fill(s, 'window.RPT_DATA')
  foot = ('<footer class="band" style="padding-top:0"><div class="in note" style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">'
          f'<span>🎱 탑 당구장 · 게임 물리엔진 시뮬레이션 보고서 · 2026.12<br>📚 <a href="{SITE}reports.html">보고서 모음 (다른 보고서 보기)</a></span>'
          f'<button type="button" id="dl" data-n="tbg_{name}" style="font:inherit;font-size:15px;font-weight:700;min-height:44px;padding:0 18px;border-radius:99px;border:0;background:#0f6a40;color:#fff;cursor:pointer">⬇ 이 보고서 파일로 저장</button></div></footer>\n')
  i = s.index('<script>'); s = s[:i] + foot + f'<script>window.RPT_DATA={d};</script>\n' + s[i:]
  s = s.replace('<title>' + title + '</title>', f'<title>{title} · 탑 당구장</title>', 1)
  open(os.path.join(WEB, name), 'w').write(head(title, desc) + s + DL_JS + '</html>\n')
  # 미리보기용 조각(데이터 내장)
  if src.endswith('_원본.html'):
    p = fill(open(os.path.join(H, src)).read(), d)
    open(os.path.join(H, src.replace('_원본.html', '.html')), 'w').write(p)
  print(name, os.path.getsize(os.path.join(WEB, name)))
# 보고서 모음
exec(open(os.path.join(H, '보고서_모음_꾸밈.py')).read())
ALL = REPORTS + [(None, None) + p for p in PREBUILT]
cards = ''.join((lambda d: f'''<article style="--ac:{d[0]}"><div class="th"><svg viewBox="0 0 300 120" aria-hidden="true">{RAIL}{d[3]}</svg><div class="ic">{ic}</div><span class="no">{i + 1:02d}</span></div><div class="bd"><h2>{html.escape(t)}</h2>
<div class="kp"><b>{d[1]}</b><span>{html.escape(d[2])}</span></div><p>{html.escape(ds)}</p>
<div class="bt"><a class="go" href="{n}">열어 보기</a><a class="dl" href="{n}" download="tbg_{n}">⬇ 다운로드</a></div></div></article>''')(DECO[n]) for i, (_, _, n, t, ds, ic) in enumerate(ALL))
cards = '<div class="list">' + cards + '</div>'
CARDS = open(os.path.join(H, '보고서_카드_조각.html')).read()   # v4.60 첫 화면 = 한 장 요약 카드
DCSS = CSS_D
idx = head('탑 당구장 보고서 모음', '게임 물리엔진을 직접 돌려 얻은 플레이어용 당구 보고서 모음. 모두 다운로드할 수 있어요.') + f'''<title>보고서 모음 · 탑 당구장</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;600;800&display=swap" rel="stylesheet">
<style>{CSS}
.hero{{position:relative;isolation:isolate;overflow:hidden;background:linear-gradient(#0f6a40,#0b4f30);color:#fff}}
/* v4.00 머리 영역 꾸미기: 만화 그림을 초록 위에 반투명으로 (글씨 쪽은 더 진한 초록으로 덮어 잘 읽히게) */
.hero::before{{content:"";position:absolute;inset:0;z-index:-2;background:url(icons/reports_hero.jpg) 70% 40%/cover no-repeat;opacity:.55;filter:contrast(1.15)}}
.hero::after{{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(100deg,rgba(6,58,34,.93) 0%,rgba(8,70,40,.82) 45%,rgba(10,90,52,.45) 100%),linear-gradient(0deg,rgba(5,40,24,.55),transparent 45%)}}
.hero h1{{color:#fff;text-shadow:0 2px 0 #06301c,0 0 14px rgba(0,0,0,.55)}}
.hero .lead{{color:#f4fbf6;font-weight:500;text-shadow:0 1px 2px rgba(0,0,0,.85),0 0 10px rgba(0,0,0,.5)}}
.hero a:first-child{{color:#ffe08a!important;text-shadow:0 1px 2px rgba(0,0,0,.8)}}
.hero .all{{box-shadow:0 4px 14px rgba(0,0,0,.45)}}
@media (max-width:640px){{.hero::before{{background-position:100% 100%;background-size:auto 100%;opacity:.62}}.hero::after{{background:linear-gradient(180deg,rgba(6,58,34,.86) 0%,rgba(8,70,40,.74) 55%,rgba(8,70,40,.55) 100%)}}}}
.list{{display:grid;gap:12px}}
article{{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;display:grid;grid-template-columns:2.6em minmax(0,1fr);gap:12px}}
article .ic{{font-size:30px;line-height:1.1}}
article h2{{font-size:20px;margin:0 0 4px}}
article p{{margin:0 0 10px;color:var(--dim);font-size:15px;word-break:keep-all}}
.bt{{display:flex;gap:8px;flex-wrap:wrap}}
.bt a{{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:99px;font-weight:700;text-decoration:none;font-size:15px}}
.go{{background:#0f6a40;color:#fff}} .dl{{border:2px solid var(--line);color:var(--ink)}}
.all{{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:99px;font-weight:800;text-decoration:none;background:#f2b632;color:#17201a;margin-top:6px}}
{DCSS}</style></head><body>
<section class="band hero"><div class="in">
 <a href="index.html" style="display:inline-flex;align-items:center;min-height:44px;color:#d5e8db;font-weight:700;text-decoration:none">← 탑 당구장 메인으로</a>
 <h1>📚 보고서 모음</h1>
 <p class="lead">게임 물리엔진을 직접 돌려 얻은 당구 요점입니다. 먼저 카드로 결론만 훑고, 궁금한 건 [자세히 보기]로 들어가세요.</p>
 <a class="all" href="reports_all.zip" download>📦 전체 한꺼번에 받기 (zip)</a>
</div></section>
@@BODY@@
<footer class="band np"><div class="in note">🎱 탑 당구장 · 2026.12 · 폰에서 받은 파일은 파일 앱 → 다운로드 → 파일 누르고 크롬으로 여세요.</div></footer>
</body></html>
'''
# v4.61 첫 화면(reports.html) = 요약 카드만 + '자세히' 링크 · 자세한 보고서 목록은 reports_list.html 따로
MORE = ('<section class="band np"><div class="in"><a class="more" href="reports_list.html"><span class="mi">📚</span><span><b>보고서 자세히 보기</b><small>다이 위 궤적을 직접 움직여 보는 원래 보고서 ' + str(len(ALL)) + '개</small></span><span class="ma">›</span></a></div></section>'
        '<style>.more{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px 16px;border-radius:16px;text-decoration:none;color:var(--ink);background:var(--card);border:2px solid var(--line)}.more:hover{border-color:#0f6a40}.more .mi{font-size:28px}.more b{display:block;font-size:17px}.more small{color:var(--dim);font-size:14px}.more .ma{font-size:24px;font-weight:800;color:#0f8a52}</style>')
open(os.path.join(WEB, 'reports.html'), 'w').write(idx.replace('@@BODY@@', CARDS + MORE).replace('<a class="all" href="reports_all.zip" download>📦 전체 한꺼번에 받기 (zip)</a>', '<a class="all" href="reports_list.html">📚 보고서 자세히 보기 ›</a>', 1))   # 첫 화면 위쪽 버튼도 자세히 보기로 (zip 은 자세히 페이지에)
lst = idx.replace('<title>보고서 모음 · 탑 당구장</title>', '<title>보고서 자세히 보기 · 탑 당구장</title>').replace('@@BODY@@', '<section class="band" id="list"><div class="in">' + cards + '</div></section>')
lst = lst.replace('href="index.html" style="display:inline-flex;align-items:center;min-height:44px;color:#d5e8db;font-weight:700;text-decoration:none">← 탑 당구장 메인으로', 'href="reports.html" style="display:inline-flex;align-items:center;min-height:44px;color:#d5e8db;font-weight:700;text-decoration:none">← 한 장 요약으로', 1).replace('<h1>📚 보고서 모음</h1>', '<h1>📚 보고서 자세히 보기</h1>', 1).replace('먼저 카드로 결론만 훑고, 궁금한 건 [자세히 보기]로 들어가세요.', '다이 위 궤적을 직접 움직여 보는 보고서 원본입니다. 모든 보고서는 파일로 받아 인터넷 없이도 볼 수 있어요.', 1)
open(os.path.join(WEB, 'reports_list.html'), 'w').write(lst)
with zipfile.ZipFile(os.path.join(WEB, 'reports_all.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
  for _, _, n, t, _, _ in REPORTS + [(None, None) + p for p in PREBUILT]: z.write(os.path.join(WEB, n), f'탑당구장_보고서/{t}.html')
print('reports.html, reports_all.zip', os.path.getsize(os.path.join(WEB, 'reports_all.zip')))
