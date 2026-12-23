#!/usr/bin/env python3
"""v4.09 컴터와 1대1 매치만 따로 떼어 낸 독립 게임 만들기 (TopBilliardsCPU 리포지토리용)
사용: python3 web/cpu_solo.py <vs.html> <gh-pages 폴더(bg 그림·소리)> <내보낼 폴더>
- 서버(Apps Script)에 아무것도 보내거나 받지 않음 → 기록은 그 기기 브라우저에만 저장
- 저장 이름(localStorage·sessionStorage)에 'tbcpu:' 를 앞에 붙여, 같은 주소(github.io)의 본 게임 기록과 섞이지 않음
- 본 게임 gh-pages 주소로 불러오던 그림·소리는 내 폴더 안 파일(./bg, ./icons, ./sfx)로 바꿈
"""
import os, re, shutil, sys, json

src, ghp, out = sys.argv[1:4]
s = open(src, encoding='utf-8').read()

def rep(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (a[:80], c)
    s = s.replace(a, b)

# 1) 저장 이름 분리 (맨 앞에서 Storage 를 감쌈)
guard = ("<script>/* 독립 게임: 저장 이름 앞에 tbcpu: (본 게임과 기록 안 섞임) */(()=>{const P='tbcpu:',S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem,k=S.key;"
         "S.getItem=function(x){return g.call(this,P+x)};S.setItem=function(x,v){return s.call(this,P+x,v)};S.removeItem=function(x){return r.call(this,P+x)};"
         "S.key=function(i){const a=[];for(let j=0;j<this.length;j++){const n=k.call(this,j);if(n&&n.startsWith(P))a.push(n.slice(P.length))}return a[i]??null};"
         "S.clear=function(){for(let j=this.length-1;j>=0;j--){const n=k.call(this,j);if(n&&n.startsWith(P))r.call(this,n)}}})()</script>")
rep('<script>window.VS_MODE=1</script>', '<script>window.VS_MODE=1;window.CPU_SOLO=1</script>' + guard)

# 2) 서버 끊기
s = re.sub(r"const MULTI_URL = 'https://script\.google\.com/[^']*';", "const MULTI_URL = '';   // 독립 게임: 서버 없음", s)
rep("function jsonp(params, ms) { return new Promise((ok, no) => {", "function jsonp(params, ms) { if (!MULTI_URL) return Promise.reject(new Error('solo')); return new Promise((ok, no) => {")
s = re.sub(r"const URL_ = 'https://script\.google\.com/[^']*'", "const URL_ = ''", s)
rep("서버 기록을 못 불러왔어요 — 이 폰에 남은 기록으로 진행돼요 (다음 저장 때 서버로 올라가요)", "기록은 이 기기에만 저장돼요")
rep("vsBusy('서버에서 기록 불러오는 중…', '세 사람의 단계·진행 중 경기를 가져와요');", "vsBusy('기록 불러오는 중…', '');")
assert 'script.google.com' not in s

# 3) 본 게임 주소 → 내 폴더
s = s.replace('https://lampvava2-cell.github.io/SevenPokerClaude/', './')
sfx = []
for d in ('yes', 'no'):
    for f in sorted(os.listdir(os.path.join(ghp, 'bg/sfx', d))):
        sfx.append({'path': d + '/' + f, 'type': 'blob'})
s = re.sub(r"fetch\('https://api\.github\.com/repos/lampvava2-cell/sevenpokerclaude/git/trees/gh-pages:bg/sfx\?recursive=1', \{ signal: ctl\.signal, cache: 'no-store' \}\)",
           "Promise.resolve({ ok: true, json: () => (" + json.dumps({'tree': sfx}) + ") })", s)
assert 'api.github.com' not in s and 'SevenPokerClaude' not in s

# 4) 탭 글자
s = s.replace("document.title='탑 당구장 🟠'", "document.title='탑 당구장 · 컴터 1대1'")
s = re.sub(r"<title>[^<]*</title>", "<title>탑 당구장 · 컴터 1대1</title>", s, count=1)

os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s)
here = os.path.dirname(os.path.abspath(__file__))
for rel in ['icons/quit-photo.jpg', 'icons/quit-sim.jpg', 'icons/tab/db_16.png', 'icons/tab/db_32.png', 'sfx/vs_hado.mp3', 'sfx/vs_kick.mp3', 'sfx/vs_shoryu.mp3']:
    os.makedirs(os.path.join(out, os.path.dirname(rel)), exist_ok=True); shutil.copy(os.path.join(here, rel), os.path.join(out, rel))
for rel in ['bg/tea-cassia.jpg', 'bg/tea-ginseng.jpg', 'bg/tea-orbit.jpg', 'bg/kkaennip-event.jpg', 'bg/hak-event.jpg'] + ['bg/sfx/' + x['path'] for x in sfx]:
    os.makedirs(os.path.join(out, os.path.dirname(rel)), exist_ok=True); shutil.copy(os.path.join(ghp, rel), os.path.join(out, rel))
open(os.path.join(out, '.nojekyll'), 'w').close()
print('ok', len(s))
