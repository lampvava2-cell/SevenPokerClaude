/* =====================================================================
   컴터와 1대1 매치 (vs.html) — '나 혼자 치기' 화면(lab2d_app.js) 위에 얹는 경기 진행
   - 화면·다이·버튼·소리는 나 혼자 치기 그대로. 이 파일은 차례·점수·컴터·멘트·저장만 맡음
   - 규칙: 3쿠션, 목표 20점 먼저 (사람·컴터 같음). 배점 1·2·3점 (points3)
     사람: 샷마다 1회차/2회차 (1회차 실패 → 같은 배치로 2회차, 2회차 실패 → 컴터 차례)
     컴터: 샷 기회 1번 (실패하면 바로 사람 차례). 차례가 바뀔 때마다 수구 흰 공 ↔ 주황 공
   - 컴터 단계: 사람이 이길 때마다 +1 (최고 10). 10단계를 이기면 그때부터 단계를 골라서 칠 수 있음
   - 저장(이 폰): 사람별 단계·경기 번호·샷 번호·진행 중 경기 — 나갔다 들어오면 이어서
   ===================================================================== */
(() => {
if (!window.VS_MODE) return;
const VS_KEY = 'vs_cpu_v1', TARGET = 20, ME = ['이디렉', '박도령', '김피디'], ME_CLS = ['p0', 'p1', 'p2'];
const PIN_HASH = '57fc39d20eb8fd0c128d8522979fef0e3e2fc90e5753258e01b640c4e948f6d1';   // 김피디 (원문은 코드에 없음)
const IDS3 = ['w', 'o', 'r'], CUE_NM = ['흰 공', '주황 공'];
const cuePerm = cue => cue ? [1, 0, 2] : [0, 1, 2];   // 물리 순서 k ↔ 색 번호 (자기 자신이 역함수)
const permL = (arr, cue) => cuePerm(cue).map(c => arr[c]);
const CPU_LIST = (typeof AVATAR !== 'undefined' && AVATAR.cpuList) || [];
const cpuChar = () => (G && G.cpuAv != null && CPU_LIST[G.cpuAv]) || null;   // 이번 경기 컴터 캐릭터
const avHead = i => { if (i === 'cpu') { const c = cpuChar(); return c ? c.img : ''; } return (typeof AVATAR !== 'undefined' && AVATAR[i] && AVATAR[i].head) || ''; };
const avBody = i => { if (i === 'cpu') { const c = cpuChar(); return c ? c.img : ''; } return (typeof AVATAR !== 'undefined' && AVATAR[i] && AVATAR[i].body) || ''; };
const avImg = (i, cls) => { const u = avHead(i); return u ? `<img class="${cls}" src="${u}" alt="">` : (i === 'cpu' ? `<span class="${cls} cpuAv">🖥</span>` : ''); };
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
// ---------- 저장 ----------
let DB = {}; try { DB = JSON.parse(localStorage.getItem(VS_KEY) || '{}') || {}; } catch (e) { DB = {}; }
const saveDB = () => { try { localStorage.setItem(VS_KEY, JSON.stringify(DB)); } catch (e) {} };
const pl = name => (DB[name] = DB[name] || { level: 1, free: false, matchNo: 0, shotNo: 0, wins: 0, losses: 0, nt: 0, cur: null });
let who = null, P = null, G = null;   // 사람 이름 · 그 사람 기록 · 진행 중 경기
const saveG = () => { if (P) { P.cur = G; P.t = Date.now(); saveDB(); pushSoon(); } };
// ---------- 서버에 현황 요약 올리기/받기 (멀티게임과 같은 Apps Script 주소, <script> 방식) — 입장 화면에서 세 사람 현황을 보여주려고 ----------
const MULTI_URL = 'https://script.google.com/macros/s/AKfycbyrRQZmCfURNEv1Q-UX18yKZQfaDXUrxmAyKkS0nfBJgPGtPmqkaN6iFVL_yrnMyxillg/exec';
function jsonp(params, ms) { return new Promise((ok, no) => { const cb = '__vs' + Date.now() + Math.floor(Math.random() * 1e4), sc = document.createElement('script'); let done = false;
  const end = e => { if (done) return; done = true; clearTimeout(t); delete window[cb]; sc.remove(); if (e) no(e); };
  window[cb] = r => { end(); ok(r); }; sc.onerror = () => end(new Error('load')); const t = setTimeout(() => end(new Error('timeout')), ms || 12000);
  sc.src = MULTI_URL + '?' + new URLSearchParams(Object.assign({}, params, { cb, t: Date.now() })); document.head.appendChild(sc); }); }
const summ = p => ({ level: p.level, free: !!p.free, matchNo: p.matchNo, shotNo: p.shotNo, wins: p.wins, losses: p.losses, nt: p.nt || 0, t: p.t || Date.now(), cur: p.cur && !p.cur.winner ? { no: p.cur.no, level: p.cur.level, sc: p.cur.sc } : null });
let pushT = 0;
function pushNow() { clearTimeout(pushT); pushT = 0; if (!P || who == null) return; const i = ME.indexOf(who);
  /* v1.96: 요약이 아니라 전체 기록(진행 중 경기 배치까지)을 서버에 — 다른 기기에서도 이어서 */
  jsonp(Object.assign({ op: 'vsPut', who: i, s: JSON.stringify(Object.assign({}, P, { full: 1 })) }, i === 2 ? { k: PIN_HASH } : {}))
    .then(r => { if (r && r.older && typeof showBadge === 'function') showBadge('다른 기기에 더 최근 기록이 있어요 — 메인메뉴로 나갔다 다시 들어오면 그 기록으로 이어져요', 'bad', 4000); }).catch(() => {}); }
// v2.53 위로 쿠폰: 서버 coupons 탭에 저장(아카이브에서 보임). 못 보내면 이 폰에 모아 뒀다가 다음에 다시 보냄
window.tbGameKey = () => G ? 'V' + G.no + '_' + G.t0 : 'V0';   // v3.48 초크 자국·나무틀 소품은 경기마다 처음부터 (새 경기 = 깨끗한 다이)
const CPN_Q = 'vs_cpn_q';
function cpnSend() { let q = []; try { q = JSON.parse(localStorage.getItem(CPN_Q) || '[]'); } catch (e) {} if (!q.length) return;
  q.forEach(c => jsonp(Object.assign({ op: 'cpnAdd' }, c, c.who === 2 ? { k: PIN_HASH } : {})).then(r => { if (r && r.ok) { let q2 = []; try { q2 = JSON.parse(localStorage.getItem(CPN_Q) || '[]'); } catch (e) {} try { localStorage.setItem(CPN_Q, JSON.stringify(q2.filter(x => x.id !== c.id))); } catch (e) {} } }).catch(() => {})); }
/* v4.74 김피디 임시 규칙 (김피디가 풀라고 할 때까지 유지): 김피디(2)는 컴터 1대1에서 쿠폰 발행·누적 없음 — 이벤트 화면은 그대로, 멀티는 영향 없음. 풀 때는 KP_NO_CPN = false */
const KP_NO_CPN = true;
function cpnIssue(mm, kind, item) { if (who == null) return true; const i = ME.indexOf(who); if (KP_NO_CPN && i === 2) return null; if (window.CPN && CPN.full(i, kind || 'kkae', item)) return false; window.CPN && CPN.bump(i, kind || 'kkae', item); const c = { who: i, kind: kind || 'kkae', id: (kind === 'hak' ? 'vh' : kind === 'smi' ? 'vs' + item + '_' : 'v') + i + '_' + Date.now().toString(36), gap: mm, where: `컴터 1대1 ${G.level}단계 · ${P.matchNo}경기` }; if (item) c.item = item;
  let q = []; try { q = JSON.parse(localStorage.getItem(CPN_Q) || '[]'); } catch (e) {} q.push(c); try { localStorage.setItem(CPN_Q, JSON.stringify(q)); } catch (e) {} cpnSend(); return true; }   // v3.74 false = 같은 종류 10장 다 모아서 안 줌
setTimeout(cpnSend, 4000); jsonp({ op: 'cpnCnt' }).then(r => { if (r && r.ok && window.CPN) CPN.set(r.cnt); }).catch(() => {});
/* v2.91 사람 샷 기록: 컴터 샷 스타일 개선용 자료로 서버 vs_shots 탭에 한 샷씩 쌓음 (화면에는 안 쓰임). 못 보내면 이 폰에 모아 뒀다가 다음에 다시 보냄 */
const SHOT_Q = 'vs_shot_q', r4 = v => Math.round(v * 1e4) / 1e4;
function shotSend() { let q = []; try { q = JSON.parse(localStorage.getItem(SHOT_Q) || '[]'); } catch (e) {} if (!q.length) return;
  q.slice(0, 20).forEach(c => jsonp(Object.assign({ op: 'vsShot', who: c.who, d: JSON.stringify(c) }, c.who === 2 ? { k: PIN_HASH } : {})).then(r => { if (r && (r.ok || r.reason === 'bad')) { let q2 = []; try { q2 = JSON.parse(localStorage.getItem(SHOT_Q) || '[]'); } catch (e) {} try { localStorage.setItem(SHOT_Q, JSON.stringify(q2.filter(x => x.id !== c.id))); } catch (e) {} } }).catch(() => {})); }
function shotLog(res, j, ok, pts, off, kiss) { try { if (who == null || !res || !res.shot) return; const i = ME.indexOf(who), s1 = res.shot;
    let name = ''; if (ok && j.ok) { try { name = (classify3(res) || [])[0] || ''; } catch (e) {} }
    let pre = 0; for (const e of res.events) { if (e.type === 'cushion' && e.i === 0) pre++; if (e.type === 'ball' && (e.i === 0 || e.j === 0)) break; }
    const c = { id: 'h' + i + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), who: i, t: Date.now(), lv: G.level, mn: P.matchNo, sn: P.shotNo, ch: G.chance, sc: [G.sc.h, G.sc.c],
      before: (res.before || []).map(b => [r4(b.x), r4(b.y)]),   /* 0=수구 1=컴터 공 2=빨강 */
      shot: { phi: r4(s1.phi), V: r4(s1.V), a: r4(s1.a), b: r4(s1.b), elev: r4(s1.elev || 0), stroke: s1.stroke || '', roll: s1.roll != null ? r4(s1.roll) : null, tea: s1.tea || '' },
      res: { ok: ok ? 1 : 0, pts, name, off: off ? 1 : 0, kiss: kiss ? 1 : 0, first: j.first || '', hit: j.hit || [], cush: j.cush, at2: j.at2, pre, orbit: res.orbitHit ? 1 : 0 },
      after: balls.map(b => [r4(b.x), r4(b.y)]) };
    let q = []; try { q = JSON.parse(localStorage.getItem(SHOT_Q) || '[]'); } catch (e) {} q.push(c); if (q.length > 300) q = q.slice(-300); try { localStorage.setItem(SHOT_Q, JSON.stringify(q)); } catch (e) {} shotSend(); } catch (e) {} }
setTimeout(shotSend, 5000);
function pushSoon() { if (!pushT) pushT = setTimeout(pushNow, 3000); }
/* 서버 기록 받아서 이 폰 기록보다 최근이면 바꿔 끼움 (이 폰 저장은 서버가 안 될 때 쓰는 예비) */
function mergeSrv(r) { if (!r || !r.ok) return; if (r.st) SRV = r.st; const F = r.full || {};
  ME.forEach((n, i) => { const f = F[i]; if (f && typeof f === 'object' && f.level && (!DB[n] || (f.t || 0) > (DB[n].t || 0))) DB[n] = f; }); saveDB(); }
addEventListener('pagehide', () => { if (pushT) pushNow(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && pushT) pushNow(); });

// ---------- 스타일 (나 혼자 치기 화면 색·모양 그대로: 남색 바탕 + 황동색 테두리) ----------
const css = document.createElement('style'); css.textContent = `
#modeSeg,#chalkBtn,#teaBtn,#themeBtn,#total,#retry,#menu button[data-t="place"]{display:none!important}
#vsLv.chip,#vsScore.chip,#vsNo.chip{white-space:nowrap}
#vsLv.chip{border-color:var(--brass);color:var(--brass);font-weight:700}
#vsLv.chip.free{cursor:pointer}
#vsScore.chip b{color:var(--brass)}
#vsScore.chip .c{color:#9fd3ff}
body.vsCpu #panel,body.seatPick #panel{pointer-events:none;opacity:.55;filter:saturate(.6)}
body.vsCpu #cv,body.vsWait #cv,body.vsWait #panel{pointer-events:none}
#vsBadge{position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:6;pointer-events:none;padding:8px 16px;border-radius:12px;font-weight:800;font-size:17px;white-space:nowrap;background:rgba(16,21,28,.88);border:1px solid var(--brass);color:var(--brass);opacity:0;transition:opacity .3s}
#vsBadge.on{opacity:1}#vsBadge.cpu{color:#9fd3ff;border-color:#5f8fb8}#vsBadge.c2{color:#ff8f7f;border-color:#c0523f}#vsBadge.ok{color:#8fe39a;border-color:#4f9a5a}
.vsBox{position:fixed;inset:0;z-index:95;background:rgba(8,11,15,.78);display:grid;place-items:center;padding:20px}
.vsBox[hidden]{display:none}
.vsBox .box{background:#161d26;border:1px solid var(--brass);border-radius:14px;padding:16px;display:grid;gap:12px;max-width:360px;width:100%;max-height:calc(100svh - 40px);overflow:auto}
.vsBox h2{margin:0;font-size:19px;color:var(--brass);text-align:center}
.vsBox p{margin:0;font-size:14px;color:var(--fg);line-height:1.5;text-align:center}
.vsBox .sub{color:#9aa6b2;font-size:13px}
.vsBox button{font:inherit;font-weight:700;font-size:16px;padding:12px;border-radius:10px;border:1px solid var(--line);background:#1d2530;color:var(--fg);cursor:pointer}
.vsBox button.go{background:var(--brass);color:#1a1206;border-color:var(--brass)}
.vsRule .vsGoTop{margin:2px 0 12px}
.vsRules{margin:0;display:grid;grid-template-columns:auto 1fr;gap:8px 10px;font-size:13.5px;line-height:1.5}
.vsRules dt{font-weight:700;color:var(--brass);white-space:nowrap}
.vsRules dd{margin:0;color:var(--fg)}
.vsRules b{color:#fff}
#vsTurn{flex-basis:100%;pointer-events:none;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px;padding:4px 6px;border-radius:12px;border:1px solid var(--line);background:rgba(13,17,22,.72);color:var(--fg)}
#vsTurn[hidden]{display:none}
#vsTurn .vs{display:flex;align-items:center;gap:6px;min-width:0;padding:3px 6px;border-radius:10px;border:1px solid transparent;opacity:.5;filter:grayscale(.5);transition:opacity .3s,filter .3s,background .3s,border-color .3s}
#vsTurn .vsC{justify-content:flex-end;text-align:right}
#vsTurn .vs.on{opacity:1;filter:none}
#vsTurn .vsH.on{border-color:var(--brass);background:rgba(217,178,90,.18)}
#vsTurn .vsC.on{border-color:#5aa0e6;background:rgba(70,140,220,.2)}
#vsTurn .nm{display:grid;font-weight:700;font-size:13px;line-height:1.15;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#vsTurn .nm small{font-size:10.5px;font-weight:500;opacity:.8;overflow:hidden;text-overflow:ellipsis}
#vsTurn .sc{font-size:20px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}
#vsTurn .vsH .sc{margin-left:auto}#vsTurn .vsC .sc{margin-right:auto}
#vsTurn .mid{display:grid;justify-items:center;text-align:center;line-height:1.2}
#vsTurn .mid b{font-size:13px;color:#f3dc95;white-space:nowrap}#vsTurn.c .mid b{color:#b9dcff}#vsTurn.end .mid b{color:#fff}
#vsTurn .mid .inf{font-style:normal;font-size:10.5px;color:#c9b27a;white-space:nowrap;letter-spacing:-.2px;margin-bottom:1px}#vsTurn .mid .inf b{color:var(--brass);font-size:12px}
#vsLv[hidden],#vsScore[hidden],#vsNo[hidden]{display:none}
#vsTurn .mid small{display:flex;align-items:center;gap:4px;font-size:11px;opacity:.9;white-space:nowrap}
#vsTurn i{display:inline-block;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
#vsTurn i.tb0{background:radial-gradient(circle at 35% 30%,#fff,#c3c7cd)}#vsTurn i.tb1{background:radial-gradient(circle at 35% 30%,#ffb35c,#d65a0c)}
#vsTurn .vAv{width:40px;height:40px;border-radius:50%;object-fit:cover;object-position:50% 18%;background:#f6f1e6;border:2px solid rgba(255,255,255,.8);flex:none}
#vsTurn .cpuAv{display:inline-grid;place-items:center;background:#1d2b3c;font-size:20px}
.vsWho button.hasAv::before{display:none}
.vsWho .wAv{width:46px;height:46px;border-radius:50%;object-fit:cover;flex:none;background:#f6f1e6;border:2px solid rgba(255,255,255,.85);box-shadow:0 2px 6px rgba(0,0,0,.35);margin:-6px 0}
.vsBox .rAv{display:block;margin:0 auto -4px;height:120px;width:auto;border-radius:12px;background:#f6f1e6;border:2px solid var(--brass)}
#vsTea.on{border-color:#7fe0a8;color:#c8ffe0;box-shadow:0 0 10px rgba(127,224,168,.45)}
#vsTea{border-color:#e0a84a;color:#ffd68a;background:rgba(120,72,20,.45);font-weight:700}
#vsTea[hidden]{display:none}
#vsMute{white-space:nowrap;font-weight:700}#vsMute.off{opacity:.6;text-decoration:line-through}
#vsTea.has{animation:teaNeon 2.4s ease-in-out infinite;border-color:#ffc94a}
.vsNt{margin:6px 0 2px;font-weight:900;font-size:17px;color:#ffe27a;text-shadow:0 0 8px rgba(255,210,80,.55)}.vsNt small{font-size:12px;font-weight:600;color:#d9c79a;margin-left:6px}
@keyframes teaNeon{0%,100%{box-shadow:0 0 0 1px rgba(255,201,74,.55),0 0 6px rgba(255,190,60,.35);text-shadow:0 0 3px rgba(255,214,120,.5)}
45%{box-shadow:0 0 0 3.5px rgba(255,214,90,.95),0 0 18px rgba(255,190,60,.85),0 0 30px rgba(255,170,40,.4);text-shadow:0 0 8px rgba(255,226,140,.95),0 0 14px rgba(255,180,60,.7);color:#fff3c4}
55%{box-shadow:0 0 0 1px rgba(255,201,74,.4),0 0 4px rgba(255,190,60,.2);text-shadow:none;color:#d9b062}
62%{box-shadow:0 0 0 3px rgba(255,214,90,.9),0 0 16px rgba(255,190,60,.8);text-shadow:0 0 8px rgba(255,226,140,.9);color:#fff3c4}}
@media (prefers-reduced-motion: reduce){#vsTea.has{animation-duration:5s}}
.vsTeaList{display:grid;gap:10px}
.vsTeaList button{display:flex;gap:12px;align-items:center;text-align:left;padding:10px}
.vsTeaList button.on{border-color:#7fe0a8;box-shadow:0 0 0 1px #7fe0a8 inset}
.vsTeaList button:disabled{opacity:.4;filter:grayscale(1)}
.vsTeaList .tFace{width:56px;height:56px;border-radius:10px;object-fit:cover;flex:none;display:grid;place-items:center;font-size:30px;background:#2a2f36}
.vsTeaList b{display:block;font-size:16px}.vsTeaList em{font-style:normal;color:var(--brass);margin-left:4px}
.vsTeaList small{display:block;font-size:12.5px;font-weight:500;color:#c3ccd5;line-height:1.4;margin-top:2px}
#vsLoad{position:fixed;inset:0;z-index:300;display:grid;place-items:center;background:rgba(6,14,10,.55);backdrop-filter:blur(2px)}
#vsLoad[hidden]{display:none}
#vsLoad .lb{display:grid;justify-items:center;gap:14px;padding:22px 26px;border-radius:18px;background:rgba(14,24,20,.92);color:#fff;border:1px solid rgba(232,196,106,.4);box-shadow:0 12px 30px rgba(0,0,0,.45);text-align:center;max-width:80vw}
#vsLoad .lb small{color:#b9c6bf}
#vsLoad .vsSpin{width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#dcdfdb 55%,#a3aaa5);position:relative;animation:vsRoll .9s linear infinite}
#vsLoad .vsSpin::after{content:"";position:absolute;width:12px;height:12px;border-radius:50%;background:#d6332a;top:8px;left:8px}
@keyframes vsRoll{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#vsLoad .vsSpin{animation-duration:2.5s}}
.vsWho{display:grid;gap:10px}
.vsWho button{display:flex;align-items:center;gap:12px;text-align:left;color:#fff;border:0;padding:13px 14px}
.vsWho button::before{content:"";width:24px;height:24px;border-radius:50%;flex:none;background:radial-gradient(circle at 35% 30%,#fff,#d8dcd8 55%,#9aa29c)}
.vsWho button small{margin-left:auto;font-weight:500;font-size:12px;opacity:.92;text-align:right;display:grid;gap:1px;line-height:1.35}
.vsWho .p0{background:linear-gradient(180deg,#2f6fc0,#1d4a86)}.vsWho .p1{background:linear-gradient(180deg,#2f9a5c,#1d6a3d)}.vsWho .p2{background:linear-gradient(180deg,#8a56c4,#5d3590)}
.vsPin{display:grid;gap:8px}.vsPin[hidden]{display:none}
.vsPin input{font:inherit;font-size:22px;letter-spacing:.4em;text-align:center;padding:10px;border-radius:10px;border:1px solid var(--line);background:#0f141b;color:var(--fg)}
.vsPin .err{color:#ff8f7f;font-size:13px;text-align:center}.vsPin .err[hidden]{display:none}
/* v3.37 폰에서 안내창이 옆으로 넘쳐 잘리던 것: 비밀번호 칸의 기본 폭(글자 20개분)이 상자를 밀어냄 → 칸·줄을 상자 폭 안으로 */
.vsBox .box{grid-template-columns:minmax(0,1fr);box-sizing:border-box;overflow-x:hidden}.vsBox .box>*{min-width:0}
.vsPin input{width:100%;min-width:0;box-sizing:border-box}
.vsWho button{min-width:0;white-space:nowrap;gap:10px}.vsWho button small{min-width:0;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;font-size:11.5px}
@media (max-width:420px){.vsBox{padding:12px}.vsBox .box{padding:14px 12px}.vsWho button{padding:12px 10px}.vsWho .wAv{width:40px;height:40px}}
.vsSum{display:grid;grid-template-columns:1fr auto auto;gap:6px 12px;font-size:14px;align-items:center}
.vsSum span{color:#9aa6b2}.vsSum b{text-align:right;font-variant-numeric:tabular-nums}.vsSum .h{color:var(--brass);font-size:12px;text-align:right}
.vsWin{font-size:24px!important;font-weight:800;color:var(--brass)}
.vsLvGrid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.vsLvGrid button{padding:10px 0}
.vsLvGrid button.on{background:var(--brass);color:#1a1206;border-color:var(--brass)}
.vsBtns{display:grid;grid-template-columns:1fr 1fr;gap:10px}`;
document.head.appendChild(css);
document.body.classList.add('vs');

// ---------- 스테이지(=컴터 단계)마다 다이색 + 나무틀 오른쪽 위 "STAGE 04" 마크 ----------
// 연습 화면의 THEMES 뒤에 붙여 쓰고(저장된 연습 다이색 설정은 건드리지 않음), 단계가 바뀌면 그 색으로
const STAGE_TH = [
  { cloth: '#3a8c46', cushion: '#2e7438', edge: 'rgba(255,255,255,.38)', edgeW: 1, wood: '#6a4a2c', diamond: '#f4ecd8' }, // 1 새싹 그린
  { cloth: '#1f62b4', cushion: '#17508f', edge: 'rgba(255,255,255,.38)', edgeW: 1, wood: '#4e321d', diamond: '#efe6d2' }, // 2 대회 블루
  { cloth: '#16807b', cushion: '#106561', edge: 'rgba(255,255,255,.38)', edgeW: 1, wood: '#4a3322', diamond: '#f0e6cf' }, // 3 틸
  { cloth: '#5f6f2a', cushion: '#4c5a21', edge: 'rgba(255,255,255,.42)', edgeW: 1, wood: '#3e2b1a', diamond: '#efe7c8' }, // 4 올리브 카키
  { cloth: '#3f5b72', cushion: '#45627a', edge: 'rgba(225,238,250,.6)', edgeW: 1, wood: '#2c2420', diamond: '#d8e0e8' }, // 5 스틸 블루그레이
  { cloth: '#5b3a8c', cushion: '#614093', edge: 'rgba(240,228,255,.55)', edgeW: 1, wood: '#3b2a1f', diamond: '#eadfc2' }, // 6 로열 퍼플
  { cloth: '#1d3a6b', cushion: '#244476', edge: 'rgba(214,230,255,.7)', edgeW: 1, wood: '#2f2219', diamond: '#d9c9a3' }, // 7 딥 네이비
  { cloth: '#7e1f2e', cushion: '#872535', edge: 'rgba(255,224,214,.62)', edgeW: 1, wood: '#2a1a12', diamond: '#e8d9b8' }, // 8 버건디 와인
  { cloth: '#363c43', cushion: '#3f464e', edge: 'rgba(235,242,248,.72)', edgeW: 1, wood: '#1d1d20', diamond: '#cfd6dd' }, // 9 차콜
  { cloth: '#15181c', cushion: '#1f2328', edge: 'rgba(240,206,120,.85)', edgeW: 1, wood: '#5a3d22', diamond: '#e8c46a' }, // 10 블랙 & 골드
];
const STAGE0 = THEMES.length; THEMES.push(...STAGE_TH);
let stageNo = 1;
function setStage(lv) { stageNo = Math.max(1, Math.min(10, lv | 0)); themeIdx = STAGE0 + stageNo - 1; draw(); }
setStage(1);
// v1.62 위쪽 긴 레일(y = W)에 새긴 글씨: 맨 오른쪽 다이아 두 개 사이 '난이도', 가운데 '독립판' — 다이와 함께 돌아감 (화면에 맞춰 옮기거나 세우지 않음)
function stageMark() { if (!M) return; const RA = 0.125, CU = 0.045, dm = CU + (RA - CU) / 2, railPx = (RA - CU) * 1000, D8 = L / 8 * 1000, cx = 7.5 * D8, cy = 0, maxW = D8 * 0.84;
  const font = (w, px) => `${w} ${px}px Georgia, 'Times New Roman', 'Noto Serif KR', serif`;
  // "난이도 03/10" — 난이도·/10 은 작게, 지금 단계 숫자는 크게
  const seg = [{ t: '난이도', k: 0.62, w: 700, gap: 0.24 }, { t: String(stageNo).padStart(2, '0'), k: 1, w: 800, gap: 0.04 }, { t: '/10', k: 0.62, w: 700, gap: 0 }];
  let fs = railPx * 0.92; ctx.save(); ctx.setTransform(M); ctx.translate(0, W + dm); ctx.scale(0.001, -0.001); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const meas = f => seg.reduce((s, g) => { ctx.font = font(g.w, f * g.k); return s + ctx.measureText(g.t).width + f * g.gap; }, 0);
  let tw = meas(fs); if (tw > maxW) { fs *= maxW / tw; tw = meas(fs); }
  const g = ctx.createLinearGradient(0, cy - fs / 2, 0, cy + fs / 2); g.addColorStop(0, '#fff1bf'); g.addColorStop(0.5, '#e2b85a'); g.addColorStop(1, '#a8772c');
  let x = cx - tw / 2;
  for (const s of seg) { const f = fs * s.k; ctx.font = font(s.w, f); const by = cy + (s.k < 1 ? fs * 0.08 : 0);   // 작은 글자는 큰 숫자와 아래쪽 맞춤
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(s.t, x + Math.max(1, f * 0.06), by + Math.max(1, f * 0.07));   // 새긴 그림자
    ctx.fillStyle = g; ctx.fillText(s.t, x, by); x += ctx.measureText(s.t).width + fs * s.gap; }
  ctx.restore(); }

// ---------- 다이 바닥 멘트: 기존 안내 글씨처럼 천에 새긴 반투명 글자, 페이드인 → 유지 → 페이드아웃 ----------
let talkQ = [], talkCur = null, talkRAF = 0;
let callN = 0, callAt = 11 + Math.floor(Math.random() * 9);   /* 호칭 넣는 간격: 평균 15문장에 한 번 (11~19번째 사이에서 무작위) */
let talkOff = false; try { talkOff = localStorage.getItem('vs_talk_off') === '1'; } catch (e) {}   /* 다이 바닥 멘트 끄기 (사람마다 이 폰에 저장) */
function talk(text, kind, src) { if (!text || talkOff) return; if (!src && who && TALK.callName && ++callN >= callAt) { callN = 0; callAt = 11 + Math.floor(Math.random() * 9); text = TALK.callName(String(text), who); } if (kind === 'now') talkQ = []; talkQ.push({ text: String(text), src: src || '' }); if (talkQ.length > 2) talkQ.splice(0, talkQ.length - 2); if (!talkCur) nextTalk(); }
function nextTalk() { talkCur = talkQ.shift() || null; if (!talkCur) return; const n = talkCur.text.length; talkCur.t0 = performance.now(); talkCur.hold = talkCur.src ? Math.min(6500, 2600 + n * 80) : Math.min(4200, 1600 + n * 70); /* 명대사는 조금 더 오래 */ if (!talkRAF) talkRAF = requestAnimationFrame(talkTick); }
function talkTick() { talkRAF = 0; if (!talkCur) return; const t = performance.now() - talkCur.t0, end = 450 + talkCur.hold + 700;
  if (!play) draw(); if (t >= end) { talkCur = null; nextTalk(); if (!talkCur && !play) draw(); return; } talkRAF = requestAnimationFrame(talkTick); }
function wrapLines(text, maxW) { const words = text.split(' '), out = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = w; } } if (cur) out.push(cur);
  return out.flatMap(l => { if (ctx.measureText(l).width <= maxW) return [l]; const res = []; let s = ''; for (const ch of l) { if (ctx.measureText(s + ch).width > maxW && s) { res.push(s); s = ch; } else s += ch; } if (s) res.push(s); return res; }); }
window.feltText = () => { stageMark(); if (poseDraw()) return;   /* v4.38 기울기 스케치가 보이는 동안 멘트 글씨는 쉼 */ if (!talkCur || !M) return; const t = performance.now() - talkCur.t0, IN = 450, OUT = 700, H = talkCur.hold;
  const a = t < IN ? t / IN : t < IN + H ? 1 : Math.max(0, 1 - (t - IN - H) / OUT); if (a <= 0) return;
  const p = [[0, 0], [L, W]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M)), fx = Math.abs(p[1].x - p[0].x), fy = Math.abs(p[1].y - p[0].y), vert = fy > fx * 1.3, along = vert ? fy : fx, across = vert ? fx : fy;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); if (vert) ctx.rotate(-Math.PI / 2);
  let fs = Math.max(15 * dpr, Math.min(30 * dpr, across / 7)), lines; const font = s => `800 ${s}px 'IBM Plex Sans KR', system-ui, sans-serif`;
  for (let k = 0; k < 6; k++) { ctx.font = font(fs); lines = wrapLines(talkCur.text, along * 0.84); if (lines.length * fs * 1.3 <= across * 0.7 || fs <= 12 * dpr) break; fs *= 0.88; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.globalAlpha = a * 0.4; const lh = fs * 1.3, y0 = -(lines.length - 1) * lh / 2;
  lines.forEach((l, i) => ctx.fillText(l, 0, y0 + i * lh));
  ctx.font = font(Math.round(fs * 0.5)); ctx.globalAlpha = a * 0.3;
  if (talkCur.src) ctx.fillText('— ' + talkCur.src, 0, y0 + (lines.length - 1) * lh + lh * 0.95); else ctx.fillText('🖥 컴터', 0, y0 - lh * 0.95);
  ctx.restore(); };

// ---------- 위쪽 표시 (상단 메뉴 옆): 컴터 단계 · 점수 · 경기/샷 번호 ----------
const chip = (id, tag) => { const e = document.createElement(tag || 'span'); e.id = id; e.className = 'chip'; return e; };
const cLv = chip('vsLv', 'button'), cSc = chip('vsScore'), cNo = chip('vsNo'), cTea = chip('vsTea', 'button'), cMute = chip('vsMute', 'button'); cMute.type = 'button'; cLv.type = 'button'; cTea.type = 'button'; cTea.hidden = true;
const badge = document.createElement('div'); badge.id = 'vsBadge'; badge.setAttribute('aria-live', 'polite');
setTimeout(() => { const tb = $('topbar'), v = $('ver'); if (v && v.parentNode === tb) v.after(cLv, cSc, cNo, cMute, cTea); else tb.prepend(cLv, cSc, cNo, cMute, cTea); tb.appendChild(turnBar); $('view').appendChild(badge);
  chalks = []; pBoost = false; pTea = null; try { pChalkUI(); teaUI(); } catch (e) {} draw(); }, 0);
let badgeT = 0; function showBadge(text, cls, ms) { badge.textContent = text; badge.className = 'on ' + (cls || ''); clearTimeout(badgeT); badgeT = setTimeout(() => badge.classList.remove('on'), ms || 1400); }
// 누구 차례인지: 위쪽 메뉴 맨 아래 한 줄(=다이 바로 위)에 늘 표시. 사람=금색, 컴터=파랑
const turnBar = document.createElement('div'); turnBar.id = 'vsTurn'; turnBar.setAttribute('role', 'status'); turnBar.setAttribute('aria-live', 'polite'); turnBar.hidden = true;
// ---------- 다방커피 쿠폰 (7~10단계 사람에게만): 경기마다 지급, 사람 차례 언제든(1·2회차) 한 샷에 하나만 ----------
const TEA_BY_LV = { 7: { orbit: 1, cassia: 0 }, 8: { orbit: 1, cassia: 1 }, 9: { orbit: 2, cassia: 2 }, 10: { orbit: 3, cassia: 3 } };
const BONUS_AT = [4, 8, 12, 16];   // 9·10단계: 이 점수를 넘어설 때마다 결명자차 +1
const teaFor = lv => Object.assign({ orbit: 0, cassia: 0 }, TEA_BY_LV[lv] || {});
const TEA_K = ['cassia', 'orbit'], TEA_NM = { orbit: '둥굴레차', cassia: '결명자차' }, TEA_IC = { orbit: '🫖', cassia: '🍵' };
const TEA_EFF = { orbit: '수구 둘레에 큰 궤도 — 1적구를 맞히고 쿠션 3번 뒤 궤도가 2적구에 닿기만 해도 득점 · 점수는 일반 배점 그대로',
  cassia: '수구 예상 경로가 길게(4번째 컨택까지) 보여요 · 점수는 일반 배점 그대로' };
const teaLeft = () => G && G.cp ? G.cp.orbit + G.cp.cassia : 0;
function teaChip() { const on = typeof pTea !== 'undefined' && pTea && G && G.turn === 'h';
  cTea.hidden = !G || G.winner || (!teaLeft() && !on); if (cTea.hidden) return;
  cTea.classList.toggle('on', !!on); cTea.classList.toggle('has', !on && teaLeft() > 0);   /* 쿠폰이 남아 있으면 늘 반짝 (네온) */ cTea.textContent = on ? `${TEA_IC[pTea]} ${TEA_NM[pTea]} ON · 이번 샷` : `☕ 결명자 ${G.cp.cassia} · 둥굴레 ${G.cp.orbit}`; }
const teaBox = document.createElement('div'); teaBox.className = 'vsBox'; teaBox.hidden = true; teaBox.setAttribute('role', 'dialog'); teaBox.setAttribute('aria-modal', 'true'); document.body.appendChild(teaBox);
function muteUI() { cMute.textContent = talkOff ? '🔇 멘트' : '💬 멘트'; cMute.classList.toggle('off', talkOff); cMute.title = talkOff ? '다이 바닥 멘트 꺼짐 · 누르면 켜기' : '다이 바닥 멘트 켜짐 · 누르면 끄기'; cMute.setAttribute('aria-pressed', String(!talkOff)); }
muteUI();
cMute.onclick = () => { talkOff = !talkOff; try { localStorage.setItem('vs_talk_off', talkOff ? '1' : '0'); } catch (e) {} muteUI();
  if (talkOff) { talkQ = []; talkCur = null; if (!play) draw(); } showBadge(talkOff ? '🔇 다이 멘트 끔' : '💬 다이 멘트 켬', '', 1200); };
cTea.onclick = () => { if (!G || G.winner) return; if (G.turn !== 'h' || play || busyFlag) { showBadge('내 차례에 쓸 수 있어요', '', 1400); return; }
  const face = k => (typeof TEA_FACE !== 'undefined' && TEA_FACE[k]) ? `<img class="tFace" src="${TEA_FACE[k]}" alt="">` : `<span class="tFace">${TEA_IC[k]}</span>`;
  teaBox.innerHTML = `<div class="box"><h2>☕ 다방커피 쿠폰</h2><p class="sub">컴터 ${G.level}단계 특별 지급 · 내 차례 언제든 사용 · 한 샷에 하나만</p>
    <div class="vsTeaList">${TEA_K.map(k => `<button type="button" data-k="${k}"${G.cp[k] ? '' : ' disabled'}${pTea === k ? ' class="on"' : ''}>${face(k)}<span><b>${TEA_ICO[k]} ${TEA_NM[k]} <em>${G.cp[k]}개</em></b><small>${TEA_EFF[k]}</small></span></button>`).join('')}</div>
    <p class="sub">공통: 미스큐 0% · 공이 바닥에 붙어요 · 쳐서 <b>실패해도 쿠폰은 사용돼요</b></p>
    ${pTea ? '<button type="button" id="vsTeaOff">이번 샷은 안 마실래요 (취소)</button>' : ''}<button type="button" id="vsTeaNo">닫기</button></div>`;
  teaBox.hidden = false;
  teaBox.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; if (!G.cp[k]) return; teaBox.hidden = true; pTea = k; try { teaG = null; } catch (e) {} draw(); teaChip();
    showBadge(`${TEA_IC[k]} ${TEA_NM[k]} ON — 이번 샷에 적용 (배점은 일반과 같음)`, 'ok', 2000); });
  const off = $('vsTeaOff'); if (off) off.onclick = () => { teaBox.hidden = true; pTea = null; draw(); teaChip(); };
  $('vsTeaNo').onclick = () => { teaBox.hidden = true; }; };

// 다이 위 대결 띠: [내 캐릭터·이름·점수]  가운데 차례  [점수·컴터·컴터 캐릭터] — 칠 쪽이 밝게
function turnUI() { if (!G) { turnBar.hidden = true; return; } turnBar.hidden = false; const ball = `<i class="tb${G.cue}"></i>`, c = cpuChar();
  const hOn = !G.winner ? G.turn === 'h' : G.winner === 'h', cOn = !G.winner ? G.turn === 'c' : G.winner === 'c';
  const mid = G.winner ? `<b>🏆 ${G.winner === 'h' ? esc(who) : '컴터'} 승리</b><small>경기 끝</small>`
    : G.turn === 'h' ? `<b>◀ 칠 차례</b><small>${ball}${CUE_NM[G.cue]} · ${G.chance}회차${G.chance === 2 ? '(마지막)' : ''}</small>`
    : `<b>칠 차례 ▶</b><small>${ball}${CUE_NM[G.cue]}</small>`;
  const shotN = P.shotNo + (G.turn === 'h' && !G.winner ? 1 : 0);
  const info = `<em class="inf">컴터 <b>${G.level}</b>단계 · ${G.no}경기 · 샷#${shotN}</em>`;
  turnBar.className = G.winner ? 'end' : G.turn;
  turnBar.innerHTML = `<span class="vs vsH${hOn ? ' on' : ''}">${avImg(ME.indexOf(who), 'vAv')}<span class="nm">${esc(who)}</span><b class="sc">${G.sc.h}</b></span>
    <span class="mid">${info}${mid}</span>
    <span class="vs vsC${cOn ? ' on' : ''}"><b class="sc">${G.sc.c}</b><span class="nm">컴터${c ? `<small>${esc(c.n)}</small>` : ''}</span>${avImg('cpu', 'vAv')}</span>`; }
function topUI() { turnUI(); teaChip(); if (!G) return; cLv.textContent = `🖥 컴터 ${G.level}단계${P.free ? '▾' : ''}`; cLv.classList.toggle('free', !!P.free); cLv.hidden = !P.free; cSc.hidden = cNo.hidden = true;   /* 정보는 대결 띠로 옮김, 단계 칩은 자유 선택(▾)일 때만 */
  const tn = G.winner ? (G.winner === 'h' ? '🏆 승리' : '🖥 승리') : G.turn === 'h' ? `${G.chance}회차` : '컴터 차례';
  cSc.innerHTML = `나 <b>${G.sc.h}</b>:<b class="c">${G.sc.c}</b> 컴터 · ${tn}`; cSc.title = `${TARGET}점 먼저 · 수구 ${CUE_NM[G.cue]}`;
  cNo.textContent = `${G.no}경기 · 샷#${P.shotNo + (G.turn === 'h' && !G.winner ? 1 : 0)}`; cNo.title = `${G.no}번째 경기 · 내 샷 고유번호 (지금까지 친 샷 ${P.shotNo}개)`; }

// ---------- 다이 배치 (색 순서 [흰, 주황, 빨강] ↔ 물리 순서: 수구가 0번) ----------
function applyLayout(lay, cue) { if (mode !== 'three') setMode('three'); const cm = cuePerm(cue); if (G) setStage(G.level);
  COLORS = permL(MODES.three.colors, cue); NAMES = permL(MODES.three.names, cue); DOTCOL = permL(DOTS.three, cue); traceCache = null;
  balls = cm.map(c => BP.makeBall(IDS3[c], lay[c][0], lay[c][1], params)); last = prev = before = null; aimAt(2); buildPos(); ui(); draw(); }
function layoutNow() { const cm = cuePerm(G.cue), lay = [null, null, null]; balls.forEach((b, k) => { lay[cm[k]] = [b.x, b.y]; }); return lay; }
function resetAim() { st.a = 0; st.b = 0; tbElevApply(); st.power = 0.6; const pw = $('pow');   /* v4.44 기울기는 원복 안 함 */ if (pw) pw.value = Math.round(st.power * 1000);
  const nb = document.querySelector('#strokeSeg button[data-s="normal"]'); if (nb && st.stroke !== 'normal') nb.click(); st.stroke = 'normal'; aimAt(2); drawSpin(); ui(); draw(); }

// ---------- 컴터 두뇌: 일꾼(Worker)에서 생각 — 생각하는 동안 화면이 멈추지 않게. 안 되면 화면 쪽에서 직접 ----------
const LIB = ($('vsLib') || {}).textContent || '';
const WCODE = LIB + `
self.onmessage = e => { const m = e.data; try { CPU.setBase(m.params); const d = CPU.decideMix(m.pos, m.level, m.seed);
  self.postMessage({ plan: d.plan, shot: d.shot, style: d.style, ms: d.ms, okPlan: d.ok }); } catch (err) { self.postMessage({ err: String(err && err.message || err) }); } };`;
let worker = null; const mkWorker = () => { try { worker = LIB ? new Worker(URL.createObjectURL(new Blob([WCODE], { type: 'text/javascript' }))) : null; } catch (e) { worker = null; } };
mkWorker();
const numParams = () => { const o = {}; for (const k in params) if (typeof params[k] === 'number') o[k] = params[k]; return o; };
function think(m) { return new Promise((ok, no) => {
  const local = () => setTimeout(() => { try { CPU.setBase(m.params); const d = CPU.decideMix(m.pos, m.level, m.seed); ok({ plan: d.plan, shot: d.shot, style: d.style, ms: d.ms }); } catch (e) { no(e); } }, 30);
  if (!worker) return local();
  const to = setTimeout(() => { worker.terminate(); worker = null; local(); }, 40000);
  worker.onmessage = e => { clearTimeout(to); if (e.data && e.data.err) { worker = null; local(); } else ok(e.data); };
  worker.onerror = () => { clearTimeout(to); worker = null; local(); };
  worker.postMessage(m); }); }

// ---------- 경기 진행 ----------
let busyFlag = false, cpuShooting = false, runId = 0;
window.tbHandWho = () => who == null ? null : ME.indexOf(who);   /* v4.76 장갑 커서 색 */
window.canShoot = () => !!G && !G.winner && !busyFlag && ((G.turn === 'h' && !(window.seatPicking && seatPicking())) || cpuShooting);   /* 자리 고르는 동안 내 샷은 잠금 */
window.tbGateMy = () => !!G && !G.winner && G.turn === 'h' && inBox.hidden;   /* v4.50 샷버튼버전2: 내 차례 동안 기믹 유지·셔터 (독립판 humanTurn·cpuTurn 의 gatePick·gateShut) */
window.tbGateKey = () => 'v' + (window.__tbTurnN || 0);
const setMode2 = () => { document.body.classList.toggle('vsCpu', !!G && G.turn === 'c' && !G.winner); document.body.classList.toggle('vsWait', busyFlag); };
const pickCpuAv = () => CPU_LIST.length ? Math.floor(Math.random() * CPU_LIST.length) : null;
function newMatch(level) { P.matchNo++; const bb = breakBalls(true);
  G = { no: P.matchNo, level, sc: { h: 0, c: 0 }, turn: 'h', chance: 1, cue: 0, lay: [0, 1, 2].map(i => [bb[i].x, bb[i].y]), n: { h: 0, c: 0 }, ok: { h: 0, c: 0 }, run: 0, best: { h: 0, c: 0 }, big: { h: 0, c: 0 }, kiss: 0, t0: Date.now(), cpuAv: pickCpuAv(), cp: teaFor(level) };
  saveG(); }
async function start(resume) { const id = ++runId; pTea = null; if (!G.cp) { G.cp = teaFor(G.level); saveG(); } if (G.cpuAv == null && CPU_LIST.length) { G.cpuAv = pickCpuAv(); saveG(); } applyLayout(G.lay, G.cue); topUI();
  showBadge(resume ? `${G.no}번째 경기 이어서 · 컴터 ${G.level}단계` : `${G.no}번째 경기 · 컴터 ${G.level}단계`, '', 2000);
  await wait(900); if (id !== runId) return;
  if (G.turn === 'c') cpuTurn(); else humanTurn(true); }
// 명대사: 컴터가 득점 실패한 뒤 사람 차례로 넘어갈 때 (섞은 주머니에서 하나씩, 다 쓰면 다시 섞음)
let quoteBag = [];
function nextQuote() { if (typeof QUOTES === 'undefined' || !QUOTES.length) return null; if (!quoteBag.length) { quoteBag = QUOTES.map((q, i) => i); for (let i = quoteBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [quoteBag[i], quoteBag[j]] = [quoteBag[j], quoteBag[i]]; } } return QUOTES[quoteBag.pop()]; }
function humanTurn(first, afterCpuMiss) { if (window.__oriMine) __oriMine(); setMode2(); topUI(); tbElevApply();   /* v4.44 컴터 샷(5°) 뒤에도 내 기울기로 */ if (first) resetAim(); if (window.setRefShot) setRefShot(G.chance === 2 ? G.ref : null);   /* v2.52 실패 뒤 같은 배치로 다시 칠 때(2회차)만 1회차 참조 삼각형 */
  if (afterCpuMiss) { const q = nextQuote(); if (q) { talk(q[0], '', q[1]); showBadge(`내 차례 · 수구 ${CUE_NM[G.cue]}`, 'ok', 1300); return; } }
  showBadge(G.chance === 2 ? '2회차 — 같은 배치 마지막 기회' : first ? `내 차례 · 수구 ${CUE_NM[G.cue]}` : '1회차', G.chance === 2 ? 'c2' : 'ok', 1300);
  if (Math.random() < (first ? 0.9 : 0.55)) setTimeout(() => talk(TALK.say('humanPre', { spice: G.level / 10 })), first ? 900 : 300); }
async function cpuTurn() { const id = ++runId; busyFlag = false; if (window.setRefShot) setRefShot(null); pTea = null; teaBox.hidden = true; setMode2(); if (window.__oriHome) __oriHome(); topUI(); showBadge('🖥 컴터 차례', 'cpu', 1300);
  const t0 = performance.now(), want = CPU.THINK_MS[0] + Math.random() * (CPU.THINK_MS[1] - CPU.THINK_MS[0]);
  setTimeout(() => { if (id === runId) talk(TALK.say('cpuPre')); }, 500);
  $('verdict').textContent = '🖥 컴터 생각 중…'; $('verdict').className = 'chip';
  let d; try { d = await think({ pos: balls.map(b => [b.x, b.y]), level: G.level, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, params: numParams() }); }
  catch (e) { if (id !== runId) return; showBadge('컴터가 생각을 못 했어요 — 차례 넘김', 'c2', 2000); return endTurnTo('h'); }
  if (id !== runId) return; const rest = want - (performance.now() - t0); if (rest > 0) await wait(rest); if (id !== runId) return;
  // 노린 방향을 1초쯤 보여줌 (큐·가이드) → 실제 샷은 실행 오차만큼 빗나감
  const setShot = s => { st.phi = s.phi; st.a = s.a; st.b = s.b; st.power = Math.pow(Math.max(0, (s.V - 0.35) / 7.65), 1 / 1.6); st.elev = 5; st.stroke = s.stroke || 'normal';
    const pw = $('pow'); if (pw) pw.value = Math.round(st.power * 1000); document.querySelectorAll('#strokeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === st.stroke)); drawSpin(); ui(); draw(); };
  setShot(Object.assign({ stroke: d.plan.stroke }, d.plan)); $('verdict').textContent = '🖥 컴터 조준 중…';
  await wait(CPU.AIM_MS); if (id !== runId) return;
  setShot(d.shot); cpuShooting = true; G.cpuStyle = d.style; shoot(); cpuShooting = false; }
// 차례 넘김: 배치는 수구를 바꾸기 '전' 기준으로 읽어야 공 색이 제자리에 남음 (공은 그대로, 수구 역할만 다른 공으로)
// v2.50 참조 삼각형용: 방금 친 샷의 당점·세기·조준 방향 + 그때 수구 위치
const refOf = res => { const s1 = res.shot, c = res.before && res.before[0]; return s1 && c ? { a: s1.a, b: s1.b, V: s1.V, phi: s1.phi, cx: c.x, cy: c.y } : null; };
async function endTurnTo(next) { G.lay = layoutNow(); G.turn = next; if (next === 'h') window.__tbTurnN = (window.__tbTurnN || 0) + 1;   /* v4.34 샷 버튼 시안 바꿈 */ G.chance = 1; G.ref = null; if (window.setRefShot) setRefShot(null); G.run = 0; G.cue ^= 1; saveG(); applyLayout(G.lay, G.cue); busyFlag = false;
  if (next === 'c') cpuTurn(); else humanTurn(true, true); }
window.onShotEnd = async res => { if (!G || G.winner) return; const id = runId; busyFlag = true; setMode2();
  const j = judge(res), off = res.events.some(e => e.type === 'offtable'), tea = res.shot && res.shot.tea, ok = (j.ok || !!res.orbitHit) && !off, pts = !ok ? 0 : j.ok ? points3(res) : 1,   /* 쿠폰은 기술지원만: 배점 혜택 없음 (둥굴레 궤도 득점은 기본 1점) */ kiss = TALK.kiss(res.events) > 0, by = G.turn;
  if (tea && by === 'h' && G.cp && G.cp[tea] > 0) { G.cp[tea]--; G.teaUsed = (G.teaUsed || 0) + 1; }   // 쿠폰 사용 (성공·실패 상관없이)
  G.n[by]++; if (by === 'h') P.shotNo++; if (kiss) G.kiss++;
  const sc0 = G.sc[by];
  if (ok) { G.sc[by] += pts; G.ok[by]++; G.run += pts; G.best[by] = Math.max(G.best[by], G.run); if (pts > 1) G.big[by]++; }
  /* 9·10단계 보너스: 내 점수가 4·8·12·16점을 넘어설 때마다 결명자차 1개 (3점에 두 칸 넘어도 칸마다) */
  let bonus = 0; if (by === 'h' && ok && G.level >= 9 && G.cp) { for (const m of BONUS_AT) if (sc0 < m && G.sc.h >= m && G.sc.h < TARGET) bonus++; if (bonus) { G.cp.cassia += bonus; G.bonusCp = (G.bonusCp || 0) + bonus; } }
  G.lay = layoutNow(); topUI(); saveG(); if (by === 'h') shotLog(res, j, ok, pts, off, kiss);
  if (bonus) setTimeout(() => showBadge(`🍵 ${G.sc.h}점 돌파 보너스 — 결명자차 +${bonus} (지금 ${G.cp.cassia}개)`, 'ok', 3200), 1200);
  const hb = res.shot && res.shot.b != null ? res.shot.b : st.b, roll = by === 'h' && ok && j.ok && (() => { try { return /우라마시|오마시/.test(classify3(res)[0] || ''); } catch (e) { return false; } })();
  talk(by === 'h' ? TALK.say('humanAfter', { ok, pts, roll, draw: hb <= -0.4 }) : TALK.say('cpuAfter', { ok, pts, kiss }), 'now');
  const km = by === 'h' && !ok && window.kkaeGap ? kkaeGap(res) : null;   // v2.53 깻잎 한 장(0.3mm) 차이로 실패 → 이벤트 화면 + 위로 쿠폰
  if (km != null) { const g = cpnIssue(km); await wait(900); await kkaeShow(km, g ? '' : g === null ? '🧪 김피디 임시 규칙: 컴터 1대1 쿠폰은 발행·집계하지 않아요 (멀티는 그대로)' : CPN.msg('kkae'), !g, 'kkae', res); if (id !== runId) return; }
  const hm = by === 'h' && ok && km == null && window.hakThick ? hakThick(res, true) : null;   // v2.96 득점 샷에서 2적구 두께 0.2mm 이하 → 핥았다 이벤트 + 쿠폰
  { const tk = by === 'h' && ok && window.tbPropTaken ? tbPropTaken(res) : []; if (tk.length) { const r = tk.map(x => cpnIssue(0, 'smi', x.kind)), g = tk.filter((x, i) => r[i] || r[i] === null); window.tbSmiToast && tbSmiToast(g, tk.filter(x => !g.includes(x)));   /* v4.75 김피디 임시 규칙(null)도 알림은 그대로 — 발행·집계만 안 함 */ } }   // v3.43 나무틀 소품 건드리고 득점 → 스미마셍 쿠폰
  if (hm != null) { const g = cpnIssue(hm, 'hak'); await wait(900); await kkaeShow(hm, g ? '' : g === null ? '🧪 김피디 임시 규칙: 컴터 1대1 쿠폰은 발행·집계하지 않아요 (멀티는 그대로)' : CPN.msg('hak'), !g, 'hak', res); if (id !== runId) return; }
  if (G.sc[by] >= TARGET) { G.winner = by; saveG(); topUI(); await wait(1800); return finish(); }
  await wait(ok ? 1300 : 1900); if (id !== runId) return;
  if (ok) { busyFlag = false; G.chance = 1; G.ref = null; saveG();   /* 득점하면 배치가 바뀌므로 참조 없음 */ if (by === 'c') return cpuTurn(); return humanTurn(false); }
  if (by === 'h' && G.chance === 1) {   // 1회차 실패 → 같은 배치로 2회차
    G.chance = 2; const bf = res.before; G.ref = refOf(res); if (bf) { const cm = cuePerm(G.cue), lay = [null, null, null]; bf.forEach((b, k) => { lay[cm[k]] = [b.x, b.y]; }); G.lay = lay; }
    saveG(); applyLayout(G.lay, G.cue); resetAim(); busyFlag = false; return humanTurn(false); }
  endTurnTo(by === 'h' ? 'c' : 'h'); };

// ---------- 경기 끝: 요약 ----------
const endBox = document.createElement('div'); endBox.className = 'vsBox'; endBox.hidden = true; endBox.setAttribute('role', 'dialog'); endBox.setAttribute('aria-modal', 'true'); endBox.dataset.base = '1';   /* v2.85 뒤로가기로 닫지 않음(→ 그만할까요?) */ document.body.appendChild(endBox);
function finish() { busyFlag = true; setMode2(); if (window.__oriHome) __oriHome(); if (window.setRefShot) setRefShot(null); const g = G, won = g.winner === 'h', lv = g.level, mins = Math.max(1, Math.round((Date.now() - g.t0) / 60000));
  /* v3.96 노템승리: 이번 경기에서 다방커피 쿠폰(결명자차·둥굴레차)을 한 번도 안 쓰고 이김 → 통산 승·패와 따로 셈 */
  const ntWin = won && !(g.teaUsed > 0); if (ntWin) P.nt = (P.nt || 0) + 1;
  if (won) { P.wins++; if (lv >= 10) P.free = true; P.level = Math.min(10, lv + 1); } else { P.losses++; P.level = lv; }
  P.cur = null; P.t = Date.now(); saveDB(); pushNow(); talk(won ? TALK.say('cpuAfter', { ok: false }) : TALK.say('cpuAfter', { ok: true, pts: 3 }), 'now');
  const row = (k, h, c) => `<span>${k}</span><b>${h}</b><b>${c}</b>`, pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const nextLv = P.level;
  endBox.innerHTML = `<div class="box"><h2>${g.no}번째 경기 끝 · 컴터 ${lv}단계</h2>
    ${(() => { const u = won ? avBody(ME.indexOf(who)) : avBody('cpu'); return u ? `<img class="rAv" src="${u}" alt="">` : ''; })()}<p class="vsWin">${won ? '🏆 ' + esc(who) + ' 승리!' : '🖥 컴터 승리'}</p>
    <p class="sub">${won ? (lv >= 10 ? '최고 단계 정복! 이제 단계를 골라서 칠 수 있어요' : `다음 경기는 컴터 ${nextLv}단계`) : `다음 경기도 컴터 ${nextLv}단계로 다시 도전`}</p>
    <div class="vsSum"><span></span><span class="h">나</span><span class="h">컴터</span>
      ${row('점수', g.sc.h, g.sc.c)}${row('친 샷', g.n.h + '번', g.n.c + '번')}${row('득점 샷', `${g.ok.h}번 (${pct(g.ok.h, g.n.h)})`, `${g.ok.c}번 (${pct(g.ok.c, g.n.c)})`)}
      ${row('최고 연속득점', g.best.h + '점', g.best.c + '점')}${row('2·3점 득점', g.big.h + '번', g.big.c + '번')}</div>
    ${ntWin ? '<p class="vsNt">🏅 노템승리! <small>쿠폰 없이 이겼어요</small></p>' : ''}<p class="sub">키스 ${g.kiss}번 · 약 ${mins}분 · 내 통산 ${P.wins + P.losses}전 ${P.wins}승 ${P.losses}패 · 🏅노템승리 ${P.nt || 0}</p>
    <div class="vsBtns"><button type="button" id="vsHome">메인메뉴</button><button type="button" class="go" id="vsNext">${won ? '다음 경기' : '다시 도전'}</button></div></div>`;
  endBox.hidden = false; $('vsNext').focus();
  $('vsNext').onclick = () => { endBox.hidden = true; newMatch(P.level); busyFlag = false; start(false); };
  $('vsHome').onclick = () => { location.replace('./'); }; }

// ---------- 단계 고르기 (10단계를 이긴 뒤에만) ----------
const lvBox = document.createElement('div'); lvBox.className = 'vsBox'; lvBox.hidden = true; document.body.appendChild(lvBox);
cLv.onclick = () => { if (!G) return; if (!P.free) { showBadge('10단계까지 이기면 단계를 고를 수 있어요', '', 1800); return; } if (play || G.turn === 'c') { showBadge('내 차례에 고를 수 있어요', '', 1400); return; }
  lvBox.innerHTML = `<div class="box"><h2>컴터 단계 고르기</h2><p class="sub">고르면 지금 경기는 접고 그 단계로 새 경기를 시작해요</p>
    <div class="vsLvGrid">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-l="${i + 1}" class="${i + 1 === G.level ? 'on' : ''}">${i + 1}</button>`).join('')}</div>
    <button type="button" id="vsLvNo">닫기</button></div>`; lvBox.hidden = false;
  lvBox.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { lvBox.hidden = true; const n = +b.dataset.l; P.level = n; if (!G.n.h && !G.n.c) P.matchNo--; newMatch(n); start(false); });
  $('vsLvNo').onclick = () => { lvBox.hidden = true; }; };

// ---------- 들어오기: 이름 고르기 (김피디는 비밀번호) → 지난 경기 이어서 또는 새 경기 ----------
const inBox = document.createElement('div'); inBox.className = 'vsBox'; inBox.setAttribute('role', 'dialog'); inBox.dataset.base = '1'; inBox.setAttribute('aria-modal', 'true'); document.body.appendChild(inBox);
// 입장 화면 현황: 이 폰 기록과 서버 요약 중 더 최근 것으로 (다른 사람이 자기 폰에서 친 것도 보임)
var SRV = {};
const agoTxt = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.round(m / 60) + '시간 전' : Math.round(m / 1440) + '일 전'; };
const prog = n => { const i = ME.indexOf(n), loc = DB[n], sv = SRV[i]; let p = loc, cur = loc && loc.cur && !loc.cur.winner ? { no: loc.cur.no, h: loc.cur.sc.h, c: loc.cur.sc.c } : null;
  if (sv && (!loc || (sv.t || 0) > (loc.t || 0))) { p = sv; cur = sv.cur || null; }
  if (!p || (!p.matchNo && !cur)) return '처음';
  const nt = p.nt != null ? p.nt : (loc && loc.nt) || 0, l1 = `컴터 ${p.level}단계${p.free ? '(자유)' : ''} · ${(p.wins || 0) + (p.losses || 0)}전 ${p.wins || 0}승 ${p.losses || 0}패 · 🏅노템승리 ${nt}`;
  const l2 = cur ? `${cur.no}경기째 진행 중 ${cur.h}:${cur.c}` : `${p.matchNo}경기 끝냄`;
  return `<span>${esc(l1)}</span><span>${esc(l2)}${p.t ? ' · ' + esc(agoTxt(p.t)) : ''}</span>`; };
function renderWho() { inBox.querySelectorAll('.vsWho button').forEach(b => { b.querySelector('small').innerHTML = prog(ME[+b.dataset.i]); }); }
/* 서버 기록 불러오는 동안: 메인메뉴와 같은 '굴러가는 당구공' 진행 표시, 다른 버튼 못 누름 */
const ldEl = document.createElement('div'); ldEl.id = 'vsLoad'; ldEl.setAttribute('role', 'status'); ldEl.setAttribute('aria-live', 'polite');
ldEl.innerHTML = '<div class="lb"><span class="vsSpin"></span><b id="vsLdMsg"></b><small id="vsLdSub"></small></div>'; document.body.appendChild(ldEl);
function vsBusy(msg, sub) { if (!msg) { ldEl.hidden = true; return; } $('vsLdMsg').textContent = msg; $('vsLdSub').textContent = sub || ''; ldEl.hidden = false; }
vsBusy('서버에서 기록 불러오는 중…', '세 사람의 단계·진행 중 경기를 가져와요');
let srvReady = false;
jsonp({ op: 'vsGet' }, 12000).then(r => { mergeSrv(r); srvReady = true; vsBusy(); renderWho(); const s = $('vsWhoNote'); if (s) s.hidden = true; })
  .catch(() => { srvReady = true; vsBusy(); const s = $('vsWhoNote'); if (s) s.textContent = '서버 기록을 못 불러왔어요 — 이 폰에 남은 기록으로 진행돼요 (다음 저장 때 서버로 올라가요)'; });
inBox.innerHTML = `<div class="box"><h2>🖥 컴터와 1대1 매치</h2><p class="sub">${TARGET}점 먼저 내면 승리 · 이길 때마다 컴터가 한 단계씩 강해져요</p>
  <div class="vsWho">${ME.map((n, i) => `<button type="button" class="${ME_CLS[i]}${avHead(i) ? ' hasAv' : ''}" data-i="${i}">${avImg(i, 'wAv')}${i + 1}${n}<small>${prog(n)}</small></button>`).join('')}</div>
  <p class="sub" id="vsWhoNote">서버에서 세 사람 기록 불러오는 중…</p>
  <form class="vsPin" id="vsPin" hidden autocomplete="off"><p class="sub">3김피디 본인 확인 — 비밀번호 4자리</p><input id="vsPinIn" type="password" inputmode="numeric" maxlength="8" aria-label="비밀번호"><button type="submit" class="go">확인</button><p class="err" id="vsPinErr" hidden>비밀번호가 맞지 않습니다.</p></form>
  <button type="button" id="vsBack">메인메뉴로</button></div>`;
/* v3.40 선수 고르기·경기장 입장 버튼 효과음: 3개 중 무작위. 소리를 기다리지 않고 화면은 바로 넘어감 (소리는 끝까지 따로 재생) */
/* v3.41 음량: 다른 효과음(메인메뉴 소리 등 tbFitVol)과 같은 기준(가장 큰 순간 -18 LUFS)으로 맞춤 — 원본 최대 순간 크기 kick -5.8 · 승룡권 -5.5 · 장풍 -4.5 LUFS (ffmpeg ebur128 측정) */
const VS_SFX = [['sfx/vs_kick.mp3', -5.8], ['sfx/vs_shoryu.mp3', -5.5], ['sfx/vs_hado.mp3', -4.5]].map(([u, L]) => { try { const a = new Audio(u); a.preload = 'auto'; a._v = Math.min(1, Math.pow(10, (-18 - L) / 20)); return a; } catch (e) { return null; } }).filter(Boolean);
let vsSfxLast = -1;
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.vsWho button, #vsRuleGo, #vsRuleGoT, #vsPin button[type=submit]') || !VS_SFX.length) return;
  let k = Math.floor(Math.random() * VS_SFX.length); if (VS_SFX.length > 1 && k === vsSfxLast) k = (k + 1) % VS_SFX.length; vsSfxLast = k;
  try { const a = VS_SFX[k].cloneNode(); a.volume = VS_SFX[k]._v; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (er) {} }, true);
async function sha256(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
// 입장 전 안내: 룰과 알아둘 것 (이름 고른 뒤 한 번, 사람마다 지금 단계·이어하기 여부를 넣어서)
const ruleBox = document.createElement('div'); ruleBox.className = 'vsBox vsRule'; ruleBox.hidden = true; ruleBox.setAttribute('role', 'dialog'); ruleBox.setAttribute('aria-modal', 'true'); document.body.appendChild(ruleBox);
function showRules(i) { const n = ME[i], p = DB[n], lv = p ? p.level : 1, resume = !!(p && p.cur && !p.cur.winner);
  ruleBox.innerHTML = `<div class="box">${avBody(i) ? `<img class="rAv" src="${avBody(i)}" alt="${esc(n)} 캐릭터">` : ''}<h2>📋 경기 전에 꼭 읽어주세요</h2>
    <p class="sub">${i + 1}${esc(n)} · 상대 🖥 컴터 ${lv}단계${resume ? ` · ${p.cur.no}번째 경기 이어서 (${p.cur.sc.h}:${p.cur.sc.c})` : ''}</p>
    <button type="button" class="go vsGoTop" id="vsRuleGoT">${resume ? '이어서 경기장 입장' : '경기장 입장'}</button>
    <dl class="vsRules">
      <dt>🎯 승리</dt><dd>3쿠션, <b>${TARGET}점</b>을 먼저 내는 쪽이 이겨요. 첫 샷(초구)은 내가 칩니다.</dd>
      <dt>🔢 배점</dt><dd>적구부터 맞히면 <b>1점</b> · 쿠션 1~2번 먼저 맞고 들어가면 <b>2점</b> · 쿠션 3번 이상 먼저(빈쿠션)면 <b>3점</b>. 공이 다이 밖으로 나가면 실패.</dd>
      <dt>🔁 차례</dt><dd>득점하면 계속 칩니다. 나는 <b>1회차</b>를 놓치면 같은 배치로 <b>2회차</b>를 한 번 더, 2회차도 놓치면 컴터 차례. 컴터는 기회가 <b>한 번</b>뿐이에요.</dd>
      <dt>⚪🟠 수구</dt><dd>차례가 바뀔 때마다 수구가 흰 공 ↔ 주황 공으로 번갈아 바뀌어요.</dd>
      <dt>🖥 컴터</dt><dd>4~6초 생각하고, 1초 동안 조준선을 보여준 뒤 칩니다. 그동안 화면은 잠겨요. 다이 바닥에 흘러가는 멘트는 그냥 약 올리는 말이니 흔들리지 마세요 😏</dd>
      <dt>☕ 쿠폰</dt><dd>컴터가 강한 후반엔 <b>다방커피 쿠폰</b>을 드려요 (경기마다 새로): 7단계 둥굴레차 1 · 8단계 둥굴레 1+결명자 1 · 9단계 2+2 · 10단계 3+3. <b>9·10단계</b>는 내 점수가 <b>4·8·12·16점</b>이 될 때마다 결명자차 <b>1개 더</b>. 내 차례 언제든 위쪽 ☕ 칩으로 사용, <b>한 샷에 하나만</b>. 둥굴레차는 큰 궤도, 결명자차는 긴 예상 경로 — <b>기술지원만, 배점은 일반과 같아요</b>.</dd>
      <dt>📈 단계</dt><dd>이기면 컴터가 <b>한 단계 강해져요</b>(1~10단계, 위쪽 칩에 표시). 지면 같은 단계로 다시 도전. 단계는 직접 고를 수 없고, <b>10단계를 이기면</b> 그때부터 칩을 눌러 자유롭게 고를 수 있어요.</dd>
      <dt>💾 저장</dt><dd>매 샷마다 자동 저장돼요. 중간에 나가도 다음에 들어오면 <b>이어서</b> 칩니다. 경기 번호와 내 샷 고유번호도 계속 이어져요. 기록은 <b>서버</b>에 저장돼요.</dd>
      <dt>📱 기기</dt><dd>기록이 서버에 있어서 <b>다른 폰·태블릿·PC로 들어가도 그대로 이어서</b> 칠 수 있어요. 단, 두 기기에서 <b>동시에</b> 치면 나중에 친 기록만 남아요.</dd>
      <dt>🧰 화면</dt><dd>조작은 나 혼자 치기와 같아요. 초크·다방커피·3쿠션/4구 전환은 이 모드에선 쓰지 않아요.</dd>
      <dt>🏁 끝나면</dt><dd>승자·점수·친 샷·득점률·최고 연속득점·2·3점 득점 등 요약이 나와요.</dd>
    </dl>
    <button type="button" class="go" id="vsRuleGo">${resume ? '이어서 경기장 입장' : '경기장 입장'}</button>
    <button type="button" id="vsRuleBack">이름 다시 고르기</button></div>`;
  inBox.hidden = true; ruleBox.hidden = false; ruleBox.querySelector('.box').scrollTop = 0;
  /* v3.21 입장 버튼을 안내문 맨 위에도 (내용이 길어 매번 스크롤하지 않게) — 위·아래 버튼은 같은 동작 */
  const goBtns = [$('vsRuleGo'), $('vsRuleGoT')]; goBtns.forEach(b => b.onclick = async () => { if (goBtns.some(g => g.disabled)) return; goBtns.forEach(g => { g.disabled = true; g.textContent = '서버 기록 확인 중…'; }); vsBusy('최신 기록 확인 중…', '다른 기기에서 친 것까지 이어 받아요');   /* 들어가기 직전 한 번 더: 다른 기기에서 방금 친 것까지 */
    try { mergeSrv(await jsonp({ op: 'vsGet' }, 8000)); } catch (e) {} vsBusy(); ruleBox.hidden = true; enter(i); });
  $('vsRuleBack').onclick = () => { ruleBox.hidden = true; $('vsPin').hidden = true; inBox.hidden = false; }; }
function enter(i) { who = ME[i]; P = pl(who); inBox.hidden = true; try { localStorage.setItem('vs_cpu_who', String(i)); } catch (e) {}
  if (P.cur && !P.cur.winner) { G = P.cur; start(true); } else { newMatch(P.level); start(false); } pushNow(); }
/* v4.48 이름 잘못 누름 확인: 이 기기에서 그동안 누가 들어갔는지 세어 두고(tb_dev_who, 메인·컴터 1대1 공통), 이 기기에서 한 번도 안 들어간 이름을 누르면서 다른 사람이 이미 2번 넘게 쓴 기기면 "○○님 맞습니까?" 한 번 물음. 평소 쓰던 이름이면 묻지 않음 · 3김피디는 비밀번호가 있어 안 물음 */
const WG = (() => { const K = 'tb_dev_who', N = ['1이디렉', '2박도령', '3김피디'];
  const get = () => { try { const o = JSON.parse(localStorage.getItem(K) || 'null'); if (o && typeof o === 'object') return o; } catch (e) {} const o = {};
    for (const k of ['shotchat_main_who', 'vs_cpu_who', 'tb_who']) { try { const v = localStorage.getItem(k); if (/^[012]$/.test(v || '')) o[v] = (o[v] || 0) + 2; } catch (e) {} } return o; };
  const put = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} };
  const ok = i => { const o = get(); o[i] = (o[i] || 0) + 1; put(o); };
  const sus = i => { const o = get(), other = Math.max(0, ...[0, 1, 2].filter(j => j !== i).map(j => o[j] || 0)); return !(o[i] > 0) && other >= 2; };
  function ask(i, go) { if (!sus(i)) { ok(i); go(); return; }
    const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px';
    const col = ['#2f6fc0', '#2f9a5c', '#8a56c4'][i];
    d.innerHTML = '<div style="background:#1b222c;color:#eef2f6;border-radius:18px;padding:22px 20px 18px;max-width:320px;width:100%;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.6);font:500 15px/1.5 \'IBM Plex Sans KR\',sans-serif">'
      + '<div style="font-size:30px;line-height:1">🤔</div><p style="margin:10px 0 4px;font-size:19px;font-weight:800"><b style="color:#fff;background:' + col + ';border-radius:10px;padding:2px 10px">' + N[i] + '</b> 님 맞습니까?</p>'
      + '<p style="margin:6px 0 16px;font-size:13px;opacity:.75">이 기기에서는 처음 들어가는 이름이에요</p>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button type="button" data-a="0" style="padding:12px 0;border-radius:12px;border:1px solid #3a4654;background:#262f3b;color:#e9eef4;font:700 15px inherit">아니요</button><button type="button" data-a="1" style="padding:12px 0;border-radius:12px;border:0;background:linear-gradient(180deg,#f5d77a,#d9a441);color:#2a1a00;font:800 15px inherit">네, 맞아요</button></div></div>';
    const close = () => d.remove(); d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { close(); if (b.dataset.a === '1') { ok(i); go(); } } else if (e.target === d) close(); });
    document.body.appendChild(d); d.querySelector('[data-a="1"]').focus(); }
  return { ask, ok, sus }; })();
inBox.querySelectorAll('.vsWho button').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!srvReady) { const s = $('vsWhoNote'); if (s) { s.hidden = false; s.textContent = '서버 기록 불러오는 중이에요 — 잠깐만 기다려 주세요'; } return; } if (i === 2) { $('vsPin').hidden = false; $('vsPinErr').hidden = true; $('vsPinIn').value = ''; $('vsPinIn').focus(); return; } WG.ask(i, () => showRules(i)); });
$('vsPin').addEventListener('submit', async e => { e.preventDefault(); const h = await sha256('shotchat-pin:' + $('vsPinIn').value.trim()); if (h === PIN_HASH) { WG.ok(2); showRules(2); } else { $('vsPinErr').hidden = false; $('vsPinIn').value = ''; $('vsPinIn').focus(); } });
$('vsBack').onclick = () => location.replace('./');
})();
