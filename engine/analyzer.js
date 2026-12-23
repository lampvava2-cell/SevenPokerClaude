/* ================================================================
   샷 분석기 (analyzer.html) — v2.00
   혼자 연습하기 화면(engine/index.html) 위에 얹음. 멀티플레이 경기의 샷 #번호를 넣으면
   서버(op=shot)에서 그 샷의 원본 기록(배치·샷 설정·결과·댓글)을 받아
   ① 그대로 다시 쳐서(같은 엔진) 보여주고 ② 조준·두께·당점·세기·공의 길·판정·성공 여유를 정리함.
   분석 뒤엔 조작판으로 바꿔 쳐볼 수 있고, [원래 샷]으로 언제든 되돌아옴.
   ================================================================ */
(() => {
const A_URL = 'https://script.google.com/macros/s/AKfycbyrRQZmCfURNEv1Q-UX18yKZQfaDXUrxmAyKkS0nfBJgPGtPmqkaN6iFVL_yrnMyxillg/exec';
const FR = ['이디렉', '박도령', '김피디'];
const A_IDS = { three: ['w', 'o', 'r'], four: ['w', 'y', 'r', 'r2'] };
const PL_THEME = [0, 1, 5];
const aEsc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const aPerm = (cue, n) => { const a = [...Array(n).keys()]; if (cue) { a[0] = 1; a[1] = 0; } return a; };
const aPermL = (arr, cue) => aPerm(cue, arr.length).map(c => arr[c]);
const when = t => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear() % 100}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const pName = (M, by) => (M && M.players && M.players[by]) || FR[by] || `${by + 1}번`;
function jp(q, ms) { return new Promise((ok, no) => { const cb = '__an' + Date.now() + Math.floor(Math.random() * 1e4), sc = document.createElement('script'); let done = false;
  const end = e => { if (done) return; done = true; clearTimeout(t); delete window[cb]; sc.remove(); if (e) no(e); };
  window[cb] = r => { end(); ok(r); }; sc.onerror = () => end(new Error('load')); const t = setTimeout(() => end(new Error('timeout')), ms || 15000);
  sc.src = A_URL + '?' + new URLSearchParams(Object.assign({}, q, { cb, t: Date.now() })); document.head.appendChild(sc); }); }

// ---------- 스타일 ----------
const css = document.createElement('style'); css.textContent = `
#chalkBtn,#teaBtn,#total,#modeSeg,#menu button[data-t="place"]{display:none!important}
.anBox{position:fixed;inset:0;z-index:95;background:rgba(8,11,15,.8);display:grid;place-items:center;padding:16px}
.anBox[hidden]{display:none}
.anBox .box{background:#161d26;border:1px solid var(--brass);border-radius:14px;padding:16px;display:grid;gap:12px;max-width:440px;width:100%;max-height:calc(100svh - 32px);overflow:auto}
.anBox h2{margin:0;font-size:19px;color:var(--brass);text-align:center}
.anBox h3{margin:6px 0 0;font-size:15px;color:var(--brass);border-bottom:1px solid var(--line);padding-bottom:4px}
.anBox p{margin:0;font-size:14px;line-height:1.55;color:var(--fg)}
.anBox .sub{color:#9aa6b2;font-size:13px;text-align:center}
.anBox button,.anBox select,.anBox input{font:inherit;font-size:16px;border-radius:10px;border:1px solid var(--line);background:#1d2530;color:var(--fg)}
.anBox button{font-weight:700;padding:12px;cursor:pointer}
.anBox button.go{background:var(--brass);color:#1b1408;border-color:var(--brass)}
.anBox button:disabled{opacity:.45}
.anBox select{padding:10px;width:100%}
.anRow{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center}
.anRow input{padding:10px;width:100%;text-align:center;font-size:20px;font-weight:800}
.anRow b{font-size:20px;color:var(--brass)}
.anRow button{padding:10px 14px}
/* v4.02 경기 목록: 드롭다운 대신 모두 펼쳐서 (종목·진행/완료·승자·샷 번호 범위) */
#anList{display:grid;gap:8px;max-height:42vh;overflow-y:auto;padding:2px}
.anM{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;align-items:center;text-align:left;padding:10px 12px;border-radius:12px;border:1.5px solid #3a4250;background:#151b23;color:var(--fg,#e8e2d0);font:inherit;cursor:pointer}
.anM[aria-pressed="true"]{border-color:var(--brass);background:#2a2618;box-shadow:0 0 0 2px rgba(217,178,96,.35)}
.anM .md{grid-row:span 2;font-size:12px;font-weight:800;padding:4px 7px;border-radius:8px;white-space:nowrap}
.anM .md.f{background:#3a2a5c;color:#d9c4ff}.anM .md.t{background:#1f4a35;color:#b8f0cf}
.anM b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.anM small{font-size:12.5px;color:#a9b2bc}.anM small i{font-style:normal;font-weight:800}.anM small i.on{color:#7fe0a8}.anM small i.end{color:#ffd98a}
.anErr{color:#ff9b8a!important;text-align:center}
.anKv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:14px;line-height:1.45}
.anKv dt{color:#9aa6b2;white-space:nowrap}.anKv dd{margin:0}
.anKv b{color:#fff}
.anTl{display:grid;gap:4px;font-size:13.5px;margin:0;padding:0;list-style:none}
.anTl li{display:grid;grid-template-columns:3.4em 1fr;gap:8px;padding:5px 8px;border-radius:8px;background:#1b232d}
.anTl li i{font-style:normal;color:#9aa6b2;font-variant-numeric:tabular-nums}
.anTl li.ball{border-left:3px solid #ffd58a}.anTl li.kiss{border-left:3px solid #ff8f7f}.anTl li.goal{border-left:3px solid #7fe0a8;background:#183025}
#anCue{position:absolute;z-index:5;pointer-events:none;transform:translate(-50%,-50%);border-radius:50%;opacity:0}
#anCue.on{animation:anCue 1.8s ease-out forwards}
#anCue::before{content:'';position:absolute;inset:-9px;border-radius:50%;border:3px solid #fff36b;box-shadow:0 0 14px 4px rgba(255,243,107,.85),inset 0 0 10px rgba(255,243,107,.6)}
#anCue span{position:absolute;left:50%;bottom:calc(100% + 12px);transform:translateX(-50%);white-space:nowrap;font-size:13px;font-weight:800;color:#1a1400;background:#fff36b;border-radius:999px;padding:2px 9px}
@keyframes anCue{0%{opacity:0;transform:translate(-50%,-50%) scale(2.2)}12%{opacity:1;transform:translate(-50%,-50%) scale(1)}25%{opacity:.35}38%{opacity:1}52%{opacity:.35}66%{opacity:1}88%{opacity:1}100%{opacity:0}}
.anWip{display:grid;gap:10px;justify-items:center;text-align:center}.anWip{gap:6px}.anWip img{display:block;width:auto;max-width:100%;height:calc(100vh - 330px);height:calc(100dvh - 330px);min-height:180px;object-fit:contain;border-radius:12px}.anWip b{font-size:26px!important}.anWip b{font-size:30px;font-weight:900;color:#ffd14a;letter-spacing:1px;text-shadow:0 2px 0 #000}
.anVerdict{padding:10px;border-radius:10px;font-weight:800;text-align:center;font-size:16px}
.anVerdict.ok{background:#183a27;color:#9ff0b8;border:1px solid #3f9a5f}.anVerdict.no{background:#3a1d1a;color:#ffb3a6;border:1px solid #a5473b}
.anGrid{display:grid;gap:2px;margin:4px auto 0}
.anGrid span{width:22px;height:22px;border-radius:4px;background:#3a1d1a}
.anGrid span.y{background:#2f9a5a}.anGrid span.me{outline:2px solid #fff;outline-offset:-2px}
.anGw{display:grid;gap:3px;justify-items:center;font-size:11.5px;color:#9aa6b2;margin-top:6px}
.anGw b{color:#cfd7e1;font-size:12.5px}
.anCm{font-size:13.5px;padding:6px 8px;border-radius:8px;background:#1b232d}
.anCm b{margin-right:6px}
#anChip,#anBack{white-space:nowrap}
#anChip{border-color:var(--brass);color:var(--brass);font-weight:700}
#anHead{flex-basis:100%;font-size:12.5px;color:#cfd7e1;padding:2px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#anHead b{color:var(--brass)}
.anProg{font-size:13px;color:#9aa6b2;text-align:center}
`; document.head.appendChild(css);

// ---------- 위쪽 칩: [📊 분석 보기] [🔢 다른 샷] [↺ 원래 샷] + 경기·샷 한 줄 ----------
const chip = (id, txt) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = id; b.textContent = txt; return b; };
const cRep = chip('anChip', '📊 분석 보기'), cPick = chip('anPick', '🔢 다른 샷'), cBack = chip('anBack', '↺ 원래 샷'), head = document.createElement('div'); head.id = 'anHead';
cRep.hidden = cBack.hidden = true;
setTimeout(() => { const tb = $('topbar'), v = $('ver'); if (v && v.parentNode === tb) v.after(cRep, cPick, cBack); else tb.prepend(cRep, cPick, cBack); tb.appendChild(head); }, 0);

// ---------- 고르기 창: 경기 + 샷 번호 ----------
const pick = document.createElement('div'); pick.className = 'anBox'; pick.setAttribute('role', 'dialog'); pick.setAttribute('aria-modal', 'true');
pick.innerHTML = `<div class="box"><h2>🔬 샷 분석기</h2>
  <p class="sub">멀티플레이 경기를 고르고, 대기실 샷 카드에 적힌 <b>#번호</b>를 넣으세요</p>
  <div class="anRow"><b>#</b><input id="anNo" type="number" inputmode="numeric" min="1" placeholder="샷 번호" aria-label="샷 번호"><button type="button" class="go" id="anGo">분석</button></div>
  <input type="hidden" id="anMatch"><div id="anList" role="group" aria-label="경기 고르기"><p class="sub">경기 목록 불러오는 중…</p></div>
  <p class="sub" id="anInfo"></p><p class="anErr" id="anErr" hidden></p>
  <button type="button" id="anHome">메인메뉴로</button></div>`;
document.body.appendChild(pick);
const rep = document.createElement('div'); rep.className = 'anBox'; rep.hidden = true; rep.setAttribute('role', 'dialog'); rep.setAttribute('aria-modal', 'true'); document.body.appendChild(rep);
rep.addEventListener('click', e => { if (e.target === rep) rep.hidden = true; });
/* v2.85 뒤로가기: 샷을 아직 안 고른 첫 고르기 창은 닫지 않음(→ '그만할까요?'), 샷을 보던 중 연 고르기 창은 닫고 보던 샷으로 */
window.tbBackHooks = window.tbBackHooks || []; window.tbBackHooks.push(() => { pick.dataset.base = CUR ? '' : '1'; return false; });

let LIST = [], CUR = null;   // CUR = { M, S(샷 기록), cms, res(다시 친 결과), cue, cm }
const err = t => { const e = $('anErr'); e.textContent = t || ''; e.hidden = !t; };
const selM = () => LIST.find(m => m.id === $('anMatch').value);
/* v4.01 경기마다 샷 번호 범위 (목록에도 표시) */
const shotRng = m => m.gLast ? [m.gFirst > 1 && (m.shots || 0) > m.gLast - m.gFirst + 1 ? 1 : m.gFirst, m.gLast] : [1, m.shots || 0];
function info() { const m = selM(); $('anInfo').textContent = m ? `${m.mode === 'four' ? '4구' : '3쿠션'} · 샷 ${m.gLast ? `#${shotRng(m)[0]} ~ #${shotRng(m)[1]} (다른 경기와 번호가 이어져 띄엄띄엄일 수 있어요)` : `#1 ~ #${m.shots || 0}`} · ${when(m.created)} 시작${m.winner != null ? ' · 끝난 경기' : ''}` : ''; const n = $('anNo'); if (m) n.max = m.shots || 1; }
const pickM = id => { $('anMatch').value = id; document.querySelectorAll('.anM').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); info(); err(''); };
/* 샷 번호를 넣으면 그 번호가 들어 있는 경기를 저절로 골라 줌 */
$('anNo').addEventListener('input', () => { const n = Math.floor(+$('anNo').value); if (!(n >= 1)) return; const m = LIST.find(m => { const r = shotRng(m); return n >= r[0] && n <= r[1]; }); if (m && m.id !== $('anMatch').value) pickM(m.id); });
$('anHome').onclick = () => { location.href = './'; };
$('anNo').addEventListener('keydown', e => { if (e.key === 'Enter') $('anGo').click(); });
cPick.onclick = () => { if (play) return; rep.hidden = true; pick.hidden = false; };
cRep.onclick = () => { if (CUR && CUR.html) { rep.innerHTML = CUR.html; wireRep(); rep.hidden = false; } };
cBack.onclick = () => { if (!CUR || play) return; place(CUR); replay(); };

// 처음: 경기 목록 (주소에 ?m=경기&n=번호 가 있으면 바로 분석)
busyOn('경기 목록 불러오는 중…', '서버에서 멀티플레이 경기들을 가져와요');
jp({ op: 'list' }).then(r => { LIST = (r && r.matches || []).filter(m => !m.dev && (m.shots || 0) > 0); busyOn();
  const L = $('anList'); if (!LIST.length) { L.innerHTML = '<p class="sub">분석할 경기가 없어요</p>'; return; }
  L.innerHTML = LIST.map(m => { const r = shotRng(m), four = m.mode === 'four', wn = m.winner != null ? ((m.players || [])[m.winner] || {}).name || '' : '';
    return `<button type="button" class="anM" data-id="${aEsc(m.id)}" aria-pressed="false"><span class="md ${four ? 'f' : 't'}">${four ? '4구' : '3쿠션'}</span><b>${aEsc(m.name || '이름 없는 경기')}</b><small>#${r[0]} ~ #${r[1]} (${m.shots}샷) · ${m.winner != null ? `<i class="end">완료 · 🏆 ${aEsc(wn)} 승</i>` : '<i class="on">진행 중</i>'}</small></button>`; }).join('');
  L.querySelectorAll('.anM').forEach(b => b.onclick = () => pickM(b.dataset.id));
  const q = new URLSearchParams(location.search); pickM(q.get('m') && LIST.some(m => m.id === q.get('m')) ? q.get('m') : LIST[0].id); if (q.get('n')) { $('anNo').value = q.get('n'); $('anGo').click(); } else $('anNo').focus(); })
  .catch(() => { busyOn(); $('anList').innerHTML = '<p class="sub">경기 목록을 못 불러왔어요</p>'; err('서버 연결이 안 돼요. 잠시 뒤 새로고침해 주세요.'); });

$('anGo').onclick = async () => { const m = selM(), n = Math.floor(+$('anNo').value); err('');
  if (!m) return err('경기를 먼저 골라 주세요');
  if (!(n >= 1) || n > Math.max(m.shots || 0, m.gLast || 0)) return err(`이 경기의 샷 번호가 아니에요 (대기실 샷 카드의 #번호를 넣어 주세요)`);
  busyOn(`#${n} 샷 불러오는 중…`, '서버에서 그 샷의 배치와 설정을 가져와요');
  let r; try { r = await jp({ op: 'shot', m: m.id, n }); } catch (e) { busyOn(); return err('서버 연결이 안 돼요. 잠시 뒤 다시 해 주세요.'); }
  busyOn();
  if (!r || !r.ok) return err(r && r.reason === 'no-shot' ? `이 경기에는 #${n} 샷이 없어요 (다른 경기 샷일 수 있어요)` : r && r.reason === 'op' ? '서버가 아직 샷 분석기를 몰라요 (서버 새 버전 배포 필요)' : '그 샷을 못 찾았어요');
  if (!r.shot || !r.shot.before || !r.shot.shot) return err('이 샷엔 다시 칠 수 있는 기록이 없어요');
  try { history.replaceState(history.state, '', `?m=${encodeURIComponent(m.id)}&n=${n}`); } catch (e) {}
  pick.hidden = true; load(r, n); };

// ---------- 진행 표시 (굴러가는 당구공) ----------
function busyOn(msg, sub) { let el = $('anLoad'); if (!el) { el = document.createElement('div'); el.id = 'anLoad'; el.className = 'anBox'; el.style.zIndex = 300; el.setAttribute('role', 'status');
    el.innerHTML = '<div class="box" style="max-width:300px;justify-items:center;text-align:center"><span class="anSpin" style="width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#dcdfdb 55%,#a3aaa5);position:relative;display:block;animation:anRoll .9s linear infinite"><i style="position:absolute;width:12px;height:12px;border-radius:50%;background:#d6332a;top:8px;left:8px"></i></span><b id="anLdM"></b><small id="anLdS" style="color:#b9c6bf"></small></div>';
    const k = document.createElement('style'); k.textContent = '@keyframes anRoll{to{transform:rotate(360deg)}}'; document.head.appendChild(k); document.body.appendChild(el); }
  if (!msg) { el.hidden = true; return; } $('anLdM').textContent = msg; $('anLdS').textContent = sub || ''; el.hidden = false; }

// ---------- 샷 올려놓기 ----------
function load(r, n) { const S = r.shot, M = r.m, md = M.mode === 'four' ? 'four' : 'three', cue = S.cue || 0;
  CUR = { M, S, n, cms: r.comments || [], md, cue, cm: aPerm(cue, S.before.length) };
  head.innerHTML = `<b>#${n}</b> ${aEsc(pName(M, S.by))} · ${aEsc(M.name || '')} · ${when(S.t)}${S.chance === 2 ? ' · 2회차' : ''}`;
  cBack.hidden = false; place(CUR); replay(); }   /* v2.73 📊 분석 보기 칩도 숨김 (안내판 없앰) */
function place(C) { const md = C.md; if (mode !== md) setMode(md);
  try { themeIdx = PL_THEME[C.S.by] ?? themeIdx; } catch (e) {}
  COLORS = aPermL(MODES[md].colors, C.cue); NAMES = aPermL(MODES[md].names, C.cue); DOTCOL = aPermL(DOTS[md], C.cue); traceCache = null;
  balls = C.cm.map((c, k) => BP.makeBall(A_IDS[md][c], C.S.before[c].x, C.S.before[c].y, params)); last = prev = before = null;
  const s = C.S.shot; st.phi = s.phi; st.a = s.a || 0; st.b = s.b || 0; st.elev = Math.round((s.elev || 0) * 180 / Math.PI * 10) / 10; st.power = Math.pow(Math.max(0, (s.V - 0.35) / 7.65), 1 / 1.6);
  const e = $('elev'), pw = $('pow'); if (e) e.value = st.elev; if (pw) pw.value = Math.round(st.power * 1000);
  const sb = document.querySelector(`#strokeSeg button[data-s="${s.stroke || 'normal'}"]`); if (sb && st.stroke !== (s.stroke || 'normal')) sb.click(); st.stroke = s.stroke || 'normal';
  st.tgtMode = 'auto'; buildPos(); drawSpin(); ui(); draw(); }
// 기록 그대로 다시 치기: 멀티 게임과 똑같은 계산(초크·다방커피 샷은 미스큐 0 + 바닥에 붙음)
function simOf(C, shot) { const P0 = shot.mz ? params : Object.assign({}, params, { mzV: 4.5 });   /* v2.48 mz 없는 예전 기록은 예전 미스큐 기준(4.5) */
  const P = shot.boost || shot.tg ? Object.assign({}, P0, { noMiscue: true, glue: true }) : P0;
  const bs = C.cm.map((c, k) => BP.makeBall(A_IDS[C.md][c], C.S.before[c].x, C.S.before[c].y, params));
  const res = BP.simulate(P, bs, shot); res.shot = shot; res.mode = C.md; if (shot.tea === 'orbit') res.orbitHit = orbitHit(res); return res; }
// 리플레이 전 수구 표시: 수구 둘레에 노란 고리가 3번 깜빡 + '수구 ○○공' 이름표 (멀티 게임 리플레이와 같은 모양)
const PRE_MS = 1800;
function cueMark(C) { setTimeout(() => { const v = $('view'), b = balls && balls[0]; if (!v || !b) return; let g = $('anCue'); if (!g) { g = document.createElement('div'); g.id = 'anCue'; v.appendChild(g); }
  const p = new DOMPoint(b.x, b.y).matrixTransform(M), q = new DOMPoint(b.x + R, b.y).matrixTransform(M), rr = Math.max(8, Math.hypot(q.x - p.x, q.y - p.y) / dpr);
  g.style.left = (p.x / dpr) + 'px'; g.style.top = (p.y / dpr) + 'px'; g.style.width = g.style.height = (rr * 2) + 'px';
  g.innerHTML = ''; const t = document.createElement('span'); t.textContent = '수구 ' + MODES[C.md].full[C.cue]; g.appendChild(t);
  g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); }, 100); }
function replay() { const C = CUR; before = balls.map(b => Object.assign({}, b, { q: b.q.slice() }));
  const res = simOf(C, C.S.shot); res.before = before.map(b => ({ x: b.x, y: b.y })); res.settleT = settleTime(res); res.ballStop = ballStops(res); res.hopT = firstHop(res); draw(); res.aimDia = st.aimDia; res.fresh = true;
  C.res = res; C.html = report(C); C.sens = null; last = res;
  /* v2.10 바로 치지 않고 잠깐 쉬면서 수구가 어느 공인지 노란 고리로 알려 준 뒤 출발 */
  const tok = C.go = {}; cueMark(C); setTimeout(() => { if (CUR !== C || C.go !== tok) return; C.go = null; startPlay(res); }, PRE_MS);
  /* v2.73 리플레이가 끝나도 분석 안내판(공사중)은 띄우지 않음 */ }

// ---------- 분석 ----------
const ok3 = res => { if (res.events.some(e => e.type === 'offtable')) return false; if (res.mode === 'four') return judge4(res).ok; return judge(res).ok || !!res.orbitHit; };
const railNm = s => RAILNAME[s].replace(' 단쿠션', ' 단').replace(' 장쿠션', ' 장');
function timeline(C) { const res = C.res, fn = MODES[C.md].full, nm = k => aEsc(fn[C.cm[k]]), out = []; let hit = [], cn = 0, done = false;
  for (const e of res.events) { const t = `<i>${e.t.toFixed(2)}초</i>`;
    if (e.type === 'cushion' && e.i === 0 && !done) { cn++; out.push(`<li>${t}<span>수구 <b>${cn}쿠션</b> · ${railNm(e.side)} ${railPoint(res, e)}</span></li>`); }
    else if (e.type === 'ball' && (e.i === 0 || e.j === 0) && !done) { const o = e.i === 0 ? e.j : e.i;
      if (!hit.includes(o)) { hit.push(o); const first = hit.length === 1;
        if (first) out.push(`<li class="ball">${t}<span>수구 → <b>${nm(o)}</b> (1적구) · 두께 <b>${Math.round(hitThickness(res, e) * 100)}%</b>${cn ? ` · 쿠션 ${cn}번 먼저` : ''}</span></li>`);
        else { const g = C.md === 'three' && cn >= 3; out.push(`<li class="${g ? 'goal' : 'ball'}">${t}<span>수구 → <b>${nm(o)}</b> (2적구)${C.md === 'three' ? ` · 그때까지 쿠션 <b>${cn}</b>번${g ? ' ✔' : ' ✘ (3번 필요)'}` : ''}</span></li>`); if (C.md === 'three') done = true; } }
      else out.push(`<li class="kiss">${t}<span>수구가 <b>${nm(o)}</b>을(를) 또 맞힘</span></li>`); }
    else if (e.type === 'ball' && e.i !== 0 && e.j !== 0 && !done) out.push(`<li class="kiss">${t}<span>키스 · ${nm(e.i)} ↔ ${nm(e.j)}</span></li>`);
    else if (e.type === 'offtable') out.push(`<li class="kiss">${t}<span>${nm(e.i)} 장외!</span></li>`); }
  return out.length ? out.slice(0, 18).join('') : '<li><i>-</i><span>아무것도 맞히지 못했어요</span></li>'; }
function verdict(C) { const res = C.res, off = res.events.find(e => e.type === 'offtable');
  if (off) return { ok: false, t: `파울 · ${MODES[C.md].full[C.cm[off.i]]} 장외` };
  if (C.md === 'four') { const j = judge4(res); return { ok: j.ok, t: j.foul ? '파울 · 노란 공 맞힘' : j.ok ? '득점 · ' + classify4(res)[0] : j.n === 1 ? '실패 · 빨강 하나만' : '실패 · 빨강 못 맞힘' }; }
  const j = judge(res);
  if (j.ok) { const n = classify3(res); return { ok: true, t: `득점 +${points3(res)}점 · ${n.join(' · ')}` }; }
  if (res.orbitHit) return { ok: true, t: '득점 · 둥글레차 궤도' };
  const nm = nearMiss(res, [1, 2], 3);
  return { ok: false, t: (j.hit.length === 0 ? '실패 · 적구를 못 맞힘' : j.hit.length === 1 ? `실패 · 2적구를 못 맞힘 (쿠션 ${j.cush}번)` : `실패 · 2적구 전에 쿠션 ${j.at2}번뿐`) + (nm ? ` · ${(nm.gap * 100).toFixed(1)}cm 차이로 아깝게` : '') }; }
// 기록된 결과(after)와 지금 다시 친 결과 비교 → 엔진이 그때와 같은지
function check(C) { const a = C.S.after, res = C.res; if (!a || !a.length) return '이 샷엔 멈춘 자리 기록이 없어 비교하지 못했어요';
  const f = res.frames[res.frames.length - 1], k2c = C.cm; let mx = 0;
  for (let k = 0; k < k2c.length; k++) { const c = k2c[k], p = a[c]; if (!p) continue; if (f[k * 8 + 7] > 1.5) continue; mx = Math.max(mx, Math.hypot(f[k * 8] - p.x, f[k * 8 + 1] - p.y)); }
  const mm = mx * 1000; return mm < 2 ? `✅ 기록과 똑같이 재현됐어요 (멈춘 자리 차이 ${mm.toFixed(1)}mm)` : `⚠ 기록된 멈춘 자리와 최대 ${mm < 1000 ? mm.toFixed(0) + 'mm' : (mm / 1000).toFixed(2) + 'm'} 달라요 — 그 뒤 당구 엔진이 바뀌었거나 장외 공 재배치 때문일 수 있어요`; }
// v2.09 보고서 형식은 아직 정하는 중 → 지금은 공사중 그림만 (예전 보고서는 reportFull 로 보관)
function report(C) { return `<div class="box"><h2>📊 #${C.n} 샷 분석</h2>
    <div class="anWip"><img src="icons/ana_wip.jpg" alt="공사 현장 그림"><b>[공사중 입니더]</b></div>
    <button type="button" class="go" id="anRe">▶ 다시 보기</button>
    <button type="button" id="anTry">조작판으로 바꿔 쳐보기</button>
    <button type="button" id="anOther">다른 샷 분석</button></div>`; }
function reportFull(C) { const S = C.S, s = S.shot, res = C.res, M = C.M, v = verdict(C);
  const cueV = Math.hypot(res.frames[1][0] - res.frames[0][0], res.frames[1][1] - res.frames[0][1]) * params.recordHz;
  const pw = Math.round(Math.pow(Math.max(0, (s.V - 0.35) / 7.65), 1 / 1.6) * 100), cueNm = MODES[C.md].names[C.cue];
  const items = [s.boost ? '🧊 초크 (미스큐 0·바닥 붙음)' : '', s.tea ? ({ cassia: '🍵 결명자차', orbit: '🫖 둥굴레차', ginseng: '인삼차' }[s.tea] || '☕ 다방커피') : ''].filter(Boolean).join(' · ');
  const rec = S.sum ? `${aEsc(S.sum.tag || '')}${S.sum.name ? ' · ' + aEsc(S.sum.name) : ''}` : '';
  const cms = C.cms.length ? C.cms.map(c => `<div class="anCm"><b class="p${c.by}">${aEsc(pName(M, c.by))}</b>${aEsc(c.text)}</div>`).join('') : '';
  return `<div class="box"><h2>📊 #${C.n} 샷 분석</h2>
    <p class="sub">${aEsc(M.name || '')} · <b class="p${S.by}">${aEsc(pName(M, S.by))}</b> · ${when(S.t)}${S.chance === 2 ? ' · 2회차' : S.chance ? ' · 1회차' : ''} · 수구 ${aEsc(cueNm)}</p>
    <div class="anVerdict ${v.ok ? 'ok' : 'no'}">${aEsc(v.t)}</div>
    ${rec ? `<p class="sub">경기 기록: ${rec}</p>` : ''}
    <h3>🎯 샷 설정</h3>
    <dl class="anKv"><dt>조준</dt><dd><b>${aEsc(res.aimDia || '-')}</b> 다이아 쪽</dd>
      <dt>세기</dt><dd><b>${pw}%</b> · 큐 ${s.V.toFixed(2)} m/s → 수구 ${cueV.toFixed(2)} m/s${pw >= 55 && pw <= 65 ? ' (표준강도 근처)' : pw < 40 ? ' (약하게)' : pw > 80 ? ' (세게)' : ''}</dd>
      <dt>당점</dt><dd><b>${aEsc(spinLabel(s.a || 0, s.b || 0))}</b>${Math.abs(s.a || 0) > 0.02 ? ` · ${s.a > 0 ? '오른쪽' : '왼쪽'} 회전` : ''}${(s.b || 0) > 0.25 ? ' · 밀어치기' : (s.b || 0) < -0.25 ? ' · 끌어치기' : ''}</dd>
      <dt>스트로크</dt><dd>${{ push: '밀어', normal: '보통', snap: '끊어' }[s.stroke || 'normal']}</dd>
      <dt>큐 기울기</dt><dd>${Math.round((s.elev || 0) * 180 / Math.PI)}°${(s.elev || 0) * 180 / Math.PI >= 35 ? ' (찍어치기)' : ''}</dd>
      ${items ? `<dt>아이템</dt><dd>${items}</dd>` : ''}
      <dt>미스큐</dt><dd>${res.strike && res.strike.miscue ? '⚠ 미스큐 났어요' : '없음'}</dd></dl>
    <h3>🛤 공의 길</h3><ol class="anTl">${timeline(C)}</ol>
    <p class="sub">공이 모두 멈춘 시각 ${res.duration.toFixed(1)}초</p>
    <h3>📐 성공 여유 (조금 다르게 쳤다면?)</h3>
    <div id="anSens"><p class="anProg">각도·세기·당점을 조금씩 바꿔 다시 쳐 보는 중…</p></div>
    <h3>🔁 재현 확인</h3><p>${aEsc(check(C))}</p>
    ${cms ? `<h3>💬 이 샷의 댓글</h3>${cms}` : ''}
    <button type="button" class="go" id="anRe">▶ 다시 보기</button>
    <button type="button" id="anTry">조작판으로 바꿔 쳐보기</button>
    <button type="button" id="anOther">다른 샷 분석</button></div>`; }
function wireRep() { $('anRe').onclick = () => { rep.hidden = true; place(CUR); replay(); };
  $('anTry').onclick = () => { rep.hidden = true; showBadge('조작판을 바꿔 [샷]을 눌러 보세요 · 위쪽 ↺ 원래 샷으로 되돌아와요'); };
  $('anOther').onclick = () => { rep.hidden = true; pick.hidden = false; $('anNo').focus(); };
  sens(CUR); }
// 성공 여유: 각도(±1°) × 세기(±15%), 당점 좌우 × 상하 를 격자로 다시 쳐 봄 → 득점 칸 초록
const ANG = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], PWS = [-15, -10, -5, 0, 5, 10, 15], SP = [-0.2, -0.1, 0, 0.1, 0.2];
async function sens(C) { const el = $('anSens'); if (!el || !C) return; if (C.sens) { el.innerHTML = C.sens; return; } if (C.sensRun === C.res) return; C.sensRun = C.res; const s0 = C.S.shot, tok = C.res;
  const run = sh => { try { return ok3(simOf(C, sh)); } catch (e) { return false; } };
  const g1 = [], g2 = []; let n = 0; const tot = ANG.length * PWS.length + SP.length * SP.length;
  for (const dp of PWS) { const row = []; for (const da of ANG) { const p0 = Math.pow(Math.max(0, (s0.V - 0.35) / 7.65), 1 / 1.6), p = Math.max(0.01, p0 * (1 + dp / 100));
      row.push(run(Object.assign({}, s0, { phi: s0.phi + da * Math.PI / 180, V: cueSpeed(p) }))); if (++n % 6 === 0) { const e2 = $('anSens'); if (C.res !== tok) return; if (e2) e2.firstElementChild.textContent = `다시 쳐 보는 중… ${Math.round(n / tot * 100)}%`; await new Promise(r => setTimeout(r, 0)); } }
    g1.push(row); }
  for (const db of [...SP].reverse()) { const row = []; for (const da of SP) { row.push(run(Object.assign({}, s0, { a: Math.max(-0.6, Math.min(0.6, (s0.a || 0) + da)), b: Math.max(-0.6, Math.min(0.6, (s0.b || 0) + db)) })));
      if (++n % 6 === 0) { if (C.res !== tok) return; await new Promise(r => setTimeout(r, 0)); } } g2.push(row); }
  if (C.res !== tok) return;
  const me = ok3(C.res), cnt = g => g.flat().filter(Boolean).length;
  const span = () => { const row = g1[PWS.indexOf(0)], c = ANG.indexOf(0); if (!row[c]) return null; let l = c, r = c; while (l > 0 && row[l - 1]) l--; while (r < row.length - 1 && row[r + 1]) r++; return [ANG[l], ANG[r]]; };
  const pspan = () => { const c = ANG.indexOf(0), col = g1.map(r => r[c]), m = PWS.indexOf(0); if (!col[m]) return null; let l = m, r = m; while (l > 0 && col[l - 1]) l--; while (r < col.length - 1 && col[r + 1]) r++; return [PWS[l], PWS[r]]; };
  const as = span(), ps = pspan(), c1 = cnt(g1), c2 = cnt(g2), N1 = ANG.length * PWS.length, N2 = SP.length * SP.length;
  let say;
  if (me) { const w = as ? Math.min(-as[0], as[1]) : 0; say = w >= 0.75 ? '😎 각도를 꽤 틀어도 들어가는 <b>여유 있는</b> 샷이에요' : w >= 0.5 ? '👍 각도 ±0.5° 정도 여유가 있는 샷이에요' : w >= 0.25 ? '😬 각도 0.25°만 넘게 틀어져도 빠지는 <b>빡빡한</b> 샷이에요' : '😱 이 각도 딱 한 점에서만 들어가는 <b>아슬아슬한</b> 샷이에요';
    const sg = x => x > 0 ? '+' + x : String(x), rg = (r, u) => !r ? '-' : r[0] === r[1] ? `딱 그대로(${sg(r[0])}${u})만` : `${sg(r[0])}${u} ~ ${sg(r[1])}${u}`;
    say += `<br>각도 ${rg(as, '°')} · 세기 ${rg(ps, '%')} 범위에서 득점 (나머지는 그대로 두고)`; }
  else say = c1 + c2 === 0 ? '🤔 주변을 조금 바꿔 봐도 들어가는 길이 없어요. 다른 길(구질)을 노려 보는 게 좋겠어요' : `💡 조금만 바꾸면 들어가는 길이 있어요 — 아래 초록 칸 (각도·세기 ${c1}칸, 당점 ${c2}칸)`;
  const grid = (g, cols, isMe) => `<div class="anGrid" style="grid-template-columns:repeat(${cols},22px)">${g.map((r, i) => r.map((y, j) => `<span class="${y ? 'y' : ''}${isMe(i, j) ? ' me' : ''}" title="${y ? '득점' : '실패'}"></span>`).join('')).join('')}</div>`;
  const html = `<p>${say}</p>
    <div class="anGw"><b>① 각도 × 세기</b><span>↑ 세기 +15% (세게)</span>${grid([...g1].reverse(), ANG.length, (i, j) => i === g1.length - 1 - PWS.indexOf(0) && j === ANG.indexOf(0))}<span>↓ 세기 −15% (약하게)</span><span>← 각도 −1° · · · 각도 +1° →</span></div>
    <div class="anGw"><b>② 당점 (상하 × 좌우, ±0.2)</b><span>↑ 위 당점</span>${grid(g2, SP.length, (i, j) => i === 2 && j === 2)}<span>↓ 아래 당점</span><span>← 좌 당점 · · · 우 당점 →</span></div>
    <p class="sub">초록 = 득점 · 흰 테두리 = 실제 샷 · 각도·세기 ${c1}/${N1}칸, 당점 ${c2}/${N2}칸 득점</p>`;
  C.sens = html; const e3 = $('anSens'); if (e3) e3.innerHTML = html; C.html = C.html.replace(/<div id="anSens">[\s\S]*?<\/div>\s*<h3>🔁/, `<div id="anSens">${html}</div>\n    <h3>🔁`); }
// 위쪽 짧은 알림
const badge = document.createElement('div'); badge.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:90;padding:8px 14px;border-radius:12px;background:rgba(16,21,28,.92);border:1px solid var(--brass);color:var(--brass);font-weight:800;font-size:14px;max-width:90vw;text-align:center;pointer-events:none;opacity:0;transition:opacity .3s'; document.body.appendChild(badge);
let bT = 0; function showBadge(t) { badge.textContent = t; badge.style.opacity = 1; clearTimeout(bT); bT = setTimeout(() => badge.style.opacity = 0, 3200); }
/* v2.70 리플레이 시간축 (+ v2.72 ▶/⏸ · 3D 리플레이): 다이 아래쪽에 시간 막대 + '분:초.백분의1초' 표시. 막대 위 눈금 = 수구가 공(금색)·쿠션(흰색)에 닿은 때.
   ⏸ 로 멈춘 뒤 손잡이를 끌어 원하는 순간으로 (재생 중에 끌면 잠깐 멈췄다가 손을 떼면 이어서). 재생이 끝난 뒤 막대를 누르면 그 시점부터 다시.
   아래 줄: [3D 시작] [3D 끝] = 누른 순간의 막대 시간을 읽음 (순서가 뒤집히면 안내) → [🎬 3D] = 그 구간을 3D 로 (engine/replay3d.js) */
(() => { const css = document.createElement('style');
  css.textContent = `#anTime{position:absolute;left:8px;right:8px;bottom:34px;z-index:7;display:grid;gap:6px;background:rgba(10,14,19,.86);border:1px solid #3a4654;border-radius:12px;padding:6px 8px;user-select:none}
#anTime[hidden]{display:none}#anTime .r1{display:grid;grid-template-columns:auto auto 1fr;gap:8px;align-items:center}
#anTime .pp{width:32px;height:32px;border-radius:50%;border:0;background:#e2b04a;color:#1b1203;font-size:14px;padding:0;display:grid;place-items:center}
#anTime .tt{font:700 15px/1 "Barlow Condensed",sans-serif;font-variant-numeric:tabular-nums;color:#ffd77a;white-space:nowrap}#anTime .tt small{color:#9aa6b2;font-size:12px;font-weight:600}
#anTime .tr{position:relative;height:30px;cursor:pointer;touch-action:none}#anTime .tb{position:absolute;left:0;right:0;top:13px;height:4px;border-radius:2px;background:#2c3642}
#anTime .tf{position:absolute;left:0;top:13px;height:4px;border-radius:2px;background:#e2b04a;width:0}#anTime .tk{position:absolute;top:9px;width:2px;height:12px;margin-left:-1px;border-radius:1px;opacity:.9}
#anTime .sg{position:absolute;top:9px;height:12px;border-radius:3px;background:rgba(111,182,255,.28);border:1px solid rgba(111,182,255,.75);display:none}
#anTime .th{position:absolute;top:5px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:#ffd77a;box-shadow:0 0 0 4px rgba(255,215,122,.25);left:0}
#anTime .r2{display:grid;grid-template-columns:1fr 1fr 1.15fr;gap:6px}#anTime .r2 button{font:700 12.5px "IBM Plex Sans KR",sans-serif;border-radius:9px;border:1px solid #3d5570;background:#1b2430;color:#e9eef4;padding:5px 2px;line-height:1.15}
#anTime .r2 button small{display:block;font:700 13px "Barlow Condensed",sans-serif;color:#9aa6b2;font-variant-numeric:tabular-nums}#anTime .r2 button.set small{color:#9fd0ff}
#anTime .r2 .go{background:linear-gradient(#ffd77a,#e2b04a);color:#1b1203;border:0;font-size:13.5px}
#anTime .r3{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;border-top:1px solid #2c3642;padding-top:6px}#anTime .sum{font-size:12px;line-height:1.45;color:#cfd8e2}#anTime .sum b{color:#ffd77a;font-weight:700}
#anTime .ed{font:700 12.5px "IBM Plex Sans KR",sans-serif;border-radius:9px;border:1px solid #5a6b80;background:#222d3a;color:#e9eef4;padding:7px 9px;white-space:nowrap}#anTime .ed[aria-pressed="true"]{background:#2f9e63;border-color:#2f9e63}
body:not(.anRO) #anTime .r2,body:not(.anRO) #anTime .sum{display:none}body:not(.anRO) #anTime .r3{grid-template-columns:1fr;border-top:0;padding-top:0}body.anRO #panel{display:none!important}body.anRO #app{grid-template-columns:1fr!important;grid-template-rows:1fr!important}
#anMsg{position:absolute;left:8px;right:8px;z-index:8;font-size:12.5px;line-height:1.4;padding:6px 10px;border-radius:10px;background:#1d2630f2;border:1px solid #3a4654;pointer-events:none;transition:opacity .3s}#anMsg.bad{color:#ff9d8f;border-color:#a8473b}#anMsg.ok{color:#8fe3a8}`;
  document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'anTime'; box.hidden = true;
  box.innerHTML = '<div class="r1"><button type="button" class="pp" aria-label="재생">▶</button><span class="tt"></span><div class="tr" role="slider" aria-label="리플레이 시간" tabindex="0"><div class="tb"></div><div class="sg"></div><div class="tks"></div><div class="tf"></div><div class="th"></div></div></div>'
    + '<div class="r2"><button type="button" class="s3">3D 시작<small>--:--</small></button><button type="button" class="e3">3D 끝<small>--:--</small></button><button type="button" class="go">🎬 3D 리플레이</button></div>'
    + '<div class="r3"><span class="sum"></span><button type="button" class="ed" aria-pressed="false">🎛 바꿔 쳐 보기</button></div>';
  const view = document.getElementById('view'); view.appendChild(box);
  const msgEl = document.createElement('div'); msgEl.id = 'anMsg'; msgEl.hidden = true; msgEl.setAttribute('role', 'status'); view.appendChild(msgEl);
  const q = s => box.querySelector(s), tt = q('.tt'), tr = q('.tr'), tf = q('.tf'), th = q('.th'), tks = q('.tks'), sg = q('.sg'), pb = q('.pp');
  const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  let cur = null, lastT = -1, seg = { s: null, e: null }, msgT = 0;
  const say = (t, k) => { msgEl.textContent = t; msgEl.className = k || ''; msgEl.hidden = false; msgEl.style.bottom = (box.offsetHeight + 40) + 'px'; clearTimeout(msgT); msgT = setTimeout(() => { msgEl.hidden = true; }, k === 'bad' ? 5000 : 3000); };
  const resOf = () => play ? play.res : (CUR && CUR.res) || null, nowT = () => { const r = resOf(); return play ? Math.min(play.t, r.duration) : r ? r.duration : 0; };
  const paused = () => !!(play && play.speed === 0);
  const ticks = res => { tks.innerHTML = (res.events || []).filter(e => (e.type === 'ball' || e.type === 'cushion') && (e.i === 0 || e.j === 0)).map(e => `<i class="tk" style="left:${(e.t / res.duration * 100).toFixed(2)}%;background:${e.type === 'ball' ? '#ffb43a' : '#e9eef4'}"></i>`).join(''); };
  const paintSeg = () => { const r = resOf(); q('.s3 small').textContent = seg.s == null ? '--:--' : fmt(seg.s); q('.e3 small').textContent = seg.e == null ? '--:--' : fmt(seg.e);
    q('.s3').classList.toggle('set', seg.s != null); q('.e3').classList.toggle('set', seg.e != null);
    if (r && (seg.s != null || seg.e != null)) { const a = seg.s ?? seg.e, b = seg.e ?? seg.s; sg.style.display = 'block'; sg.style.left = (a / r.duration * 100) + '%'; sg.style.width = Math.max(0.6, (b - a) / r.duration * 100) + '%'; } else sg.style.display = 'none'; };
  const show = (res, t) => { if (res !== cur) { cur = res; ticks(res); lastT = -1; seg = { s: null, e: null }; paintSeg(); } const on = !!play && !paused(); if (pb.dataset.on !== String(on)) { pb.dataset.on = on; pb.textContent = on ? '⏸' : '▶'; pb.setAttribute('aria-label', on ? '정지' : '재생'); }
    if (Math.abs(t - lastT) < 0.004) return; lastT = t; const u = Math.min(1, t / res.duration) * 100;
    tf.style.width = u + '%'; th.style.left = u + '%'; tt.innerHTML = fmt(t) + ' <small>/ ' + fmt(res.duration) + '</small>'; tr.setAttribute('aria-valuetext', fmt(t)); };
  /* v2.74 리플레이 모드: 조작판(당점·힘·두께·각도·샷 줄)은 접어 두고 다이를 크게, 대신 이 상자 아래에 이 샷을 친 값 한 줄 · [🎛 바꿔 쳐 보기] 로 조작판 열기/닫기 */
  document.body.classList.add('anRO');
  const tx = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : ''; };
  const snap = () => { const sp = document.querySelector('#strokeSeg [aria-pressed="true"]'), tgt = tx('tgt');
    q('.sum').innerHTML = `🎯 당점 <b>${tx('spinTxt')}</b> · 기울기 <b>${tx('elevTxt')}</b> · ${sp ? '<b>' + sp.textContent + '</b> ' : ''}<b>${tx('powTxt')}</b><br>두께${tgt ? '(' + tgt + ')' : ''} <b>${tx('thkTxt')}</b> · 각도 <b>${tx('angTxt')}</b>`; };
  window.tbBackHooks.push(() => { if (document.body.classList.contains('anRO') || !tbVis(box) || tbVis(pick) || tbVis(rep)) return false; q('.ed').click(); return true; });   /* v2.85 뒤로가기: '바꿔 쳐 보기' 조작판이 열려 있으면 먼저 닫음 */
  q('.ed').onclick = () => { const ro = document.body.classList.toggle('anRO'), b = q('.ed'); b.textContent = ro ? '🎛 바꿔 쳐 보기' : '✅ 조작판 닫기'; b.setAttribute('aria-pressed', !ro); resize(); };
  let boxH = -1, snapRes = null;
  const loop = () => { const res = resOf(); if (res && res.duration > 0) { box.hidden = false; show(res, nowT()); if (res !== snapRes && CUR && res === CUR.res) { snapRes = res; setTimeout(snap, 30); } } else box.hidden = true;
    const h = box.hidden ? 0 : box.offsetHeight; if (h !== boxH) { boxH = h; resize(); } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const begin = t => { const res = CUR && CUR.res; if (!res || (CUR.go)) return false; place(CUR); startPlay(res); play.t = t; return true; };   // 끝난 뒤: 그 시점부터 다시
  const jump = t => { const res = play.res; play.t = t; play.evi = res.events.findIndex(x => x.t > t); if (play.evi < 0) play.evi = res.events.length; play.orbDone = !!(res.orbitHit && t >= res.orbitHit.t); };
  const seek = (e, keepPause) => { const res = resOf(); if (!res) return; const r = tr.getBoundingClientRect(), u = Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)), t = u * res.duration;
    if (!play && !begin(t)) return; if (keepPause) play.speed = 0; jump(t); };
  pb.onclick = () => { if (!play) { const r = CUR && CUR.res; if (!r) return; begin(0); return; } if (paused()) play.speed = st.rspeed || 1; else play.speed = 0; };
  let drag = false, wasRun = false; tr.addEventListener('pointerdown', e => { drag = true; tr.setPointerCapture(e.pointerId); wasRun = !!play && !paused(); seek(e, true); });
  tr.addEventListener('pointermove', e => { if (drag) seek(e, true); });
  const up = () => { if (!drag) return; drag = false; if (play && wasRun) play.speed = st.rspeed || 1; }; tr.addEventListener('pointerup', up); tr.addEventListener('pointercancel', up);
  const gap = (a, b) => b - a < 0.05;
  q('.s3').onclick = () => { if (!resOf()) return; const t = nowT();
    if (seg.e != null && t >= seg.e) return say(`⚠ 3D 시작(${fmt(t)})이 3D 끝(${fmt(seg.e)})보다 뒤예요. 시작은 끝보다 앞 시점에서 눌러 주세요.`, 'bad');
    if (seg.e != null && gap(t, seg.e)) return say('⚠ 시작과 끝이 너무 가까워요. 0.05초 이상 떨어뜨려 주세요.', 'bad');
    seg.s = t; paintSeg(); say(seg.e == null ? `✅ 3D 시작 ${fmt(t)} — 끝 시점으로 옮겨서 3D 끝을 눌러 주세요` : `✅ 3D 구간 ${fmt(seg.s)} ~ ${fmt(seg.e)} (${(seg.e - seg.s).toFixed(2)}초)`, 'ok'); };
  q('.e3').onclick = () => { if (!resOf()) return; const t = nowT();
    if (seg.s != null && t <= seg.s) return say(`⚠ 3D 끝(${fmt(t)})이 3D 시작(${fmt(seg.s)})보다 앞이에요. 끝은 시작보다 뒤 시점에서 눌러 주세요.`, 'bad');
    if (seg.s != null && gap(seg.s, t)) return say('⚠ 시작과 끝이 너무 가까워요. 0.05초 이상 떨어뜨려 주세요.', 'bad');
    seg.e = t; paintSeg(); say(seg.s == null ? `✅ 3D 끝 ${fmt(t)} — 시작 시점으로 옮겨서 3D 시작을 눌러 주세요` : `✅ 3D 구간 ${fmt(seg.s)} ~ ${fmt(seg.e)} (${(seg.e - seg.s).toFixed(2)}초)`, 'ok'); };
  q('.go').onclick = () => { const res = resOf(); if (!res) return; if (seg.s == null || seg.e == null) return say('⚠ 3D 시작과 3D 끝을 먼저 정해 주세요. (⏸ 멈추고 손잡이를 끌어 원하는 순간에서 누르면 돼요)', 'bad');
    if (play && !paused()) play.speed = 0;   // 2D 리플레이는 멈춰 둠
    const TH = THEMES[themeIdx]; q('.go').disabled = true; say('🎥 3D 화면 준비 중…', 'ok');
    Replay3D.open({ frames: res.frames, hz: params.recordHz, duration: res.duration, events: res.events, colors: COLORS, names: NAMES, theme: { cloth: TH.cloth, cushion: TH.cushion, wood: TH.wood, diamond: TH.diamond }, L, W, R, RAIL, CUSH, s: seg.s, e: seg.e, title: CUR ? '#' + CUR.n : '' })
      .then(() => { msgEl.hidden = true; }).catch(() => say('⚠ 3D 그림 도구를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', 'bad')).finally(() => { q('.go').disabled = false; }); };
})();
})();   /* 샷 분석기 전체 끝 */
