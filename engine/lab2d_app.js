/* ===================== 2D 물리 실험실 ===================== */
const APP_VERSION = 'v4.9';
// 당구대 색 10세트: 천 / 쿠션(공 맞는 부분) / 나무 테두리 / 다이아몬드 포인트
const THEMES = [
  { cloth: '#1f62b4', cushion: '#17508f', wood: '#4e321d', diamond: '#efe6d2' }, // 01 대회용 블루
  { cloth: '#2a7a3b', cushion: '#1f6630', wood: '#5a3a22', diamond: '#f2ead6' }, // 02 클래식 그린
  { cloth: '#1d3f73', cushion: '#16335e', wood: '#3a2a1e', diamond: '#d9c9a3' }, // 03 딥 네이비
  { cloth: '#8a2232', cushion: '#6e1a27', wood: '#2e1d14', diamond: '#e8d9b8' }, // 04 와인 레드
  { cloth: '#4c5560', cushion: '#3d454f', wood: '#1f1f22', diamond: '#cfd6dd' }, // 05 차콜 그레이
  { cloth: '#5b3a8c', cushion: '#4a2f73', wood: '#3b2a1f', diamond: '#eadfc2' }, // 06 퍼플
  { cloth: '#1e7d7a', cushion: '#166462', wood: '#4a3322', diamond: '#f0e6cf' }, // 07 틸
  { cloth: '#a8834a', cushion: '#8c6c3b', wood: '#3b2616', diamond: '#fff3d6' }, // 08 카멜
  { cloth: '#1b1f24', cushion: '#14171b', wood: '#6b4a2b', diamond: '#e8c46a' }, // 09 블랙 프로
  { cloth: '#3b8fd9', cushion: '#2f75b5', wood: '#6a4628', diamond: '#ffffff' }, // 10 스카이 블루
  { cloth: '#616973', cushion: '#515861', wood: '#3a2a1f', diamond: '#f3ead6' }  // 11 그레이 (개발자모드 기본)
];
let themeIdx = 0; try { themeIdx = Math.min(THEMES.length - 1, Math.max(0, +localStorage.getItem('tableTheme') || 0)); } catch (e) {}
const themeName = i => '다이색깔' + String(i + 1).padStart(2, '0');
const BP = BilliardPhysics, D = BP.DEFAULTS;
const $ = id => document.getElementById(id);
let params = Object.assign({}, D);
let R = D.R; const L = D.L, W = D.W, DL = L / 8, DW = W / 4, RAIL = 0.125, CUSH = 0.045;
// 공 규격: 3쿠션 61.5mm·210g / 4구(한국 당구장 4구 공) 65.5mm·약 250g(같은 재질 밀도로 환산)
const BALL = { three: { R: 0.03075, m: 0.21 }, four: { R: 0.03275, m: 0.25 } };
const COND = { fast: { muR: 0.0065, muS: 0.18, spinDecel: 8, eCushion: 0.88 }, normal: { muR: 0.0085, muS: 0.20, spinDecel: 10, eCushion: 0.86 }, slow: { muR: 0.0115, muS: 0.22, spinDecel: 12, eCushion: 0.83 } };
const SLIDERS = [
  ['muR', '구름 저항', 0.004, 0.016, 0.0005], ['muS', '미끄럼 마찰', 0.1, 0.35, 0.01], ['spinDecel', '좌우회전 감쇠 (rad/s²)', 2, 25, 0.5],
  ['eCushion', '쿠션 반발', 0.6, 0.98, 0.01], ['muCushion', '쿠션 마찰', 0.05, 0.4, 0.01], ['cushionH', '쿠션 높이 (mm)', 0.035, 0.044, 0.0005, 1000],
  ['strokeFeel', '스트로크 효과 세기 (0=없음)', 0, 1.5, 0.05], ['swerveK', '스워브 휘어짐 세기 (1=이론값)', 0, 1, 0.05], ['tipSpinEff', '당점 회전 전달 효율 (1=이론값)', 0.5, 1, 0.05], ['eBall', '공-공 반발', 0.85, 0.99, 0.005], ['cueEndMass', '큐 끝 질량 (스쿼트, g)', 0.0005, 0.01, 0.0005, 1000], ['cueTipE', '큐 팁 반발', 0.5, 0.95, 0.01]];
// 게임 모드: 3쿠션(흰·주황·빨강) / 4구(흰·노랑·빨강1·빨강2). 공 크기·테이블·물리는 동일
const MODES = {
  three: { colors: [['#ffffff', '#c3c7cd'], ['#ffb35c', '#d65a0c'], ['#ff5a4d', '#a51d16']], names: ['흰 공', '주황', '빨강'], full: ['흰색공', '주황색공', '빨간색공'],
    path: ['255,255,255', '255,170,90', '255,90,80'] },
  four: { colors: [['#ffffff', '#c3c7cd'], ['#ffe066', '#d29a12'], ['#ff5a4d', '#a51d16'], ['#ff6a5a', '#9a1a14']], names: ['흰 공', '노랑', '빨강1', '빨강2'], full: ['흰색공', '노란색공', '빨간색공1', '빨간색공2'],
    path: ['255,255,255', '255,224,102', '255,90,80', '255,140,120'] } };
let mode = 'three';
const DOTS = { three: ['#c33a2e', '#5a2508', '#f4f2ec'], four: ['#c33a2e', '#7a5a08', '#f4f2ec', '#f4f2ec'] };
let DOTCOL = DOTS.three;
let COLORS = MODES.three.colors, NAMES = MODES.three.names;
const RAILNAME = ['왼쪽 단쿠션', '오른쪽 단쿠션', '아래 장쿠션', '위 장쿠션'];
const st = { pathMode: 'last', total: 0, aimMode: 'front', stroke: 'normal', tgt: 2, tgtMode: 'auto', phi: 0, a: 0, b: 0, elev: 5, power: 0.6, guide: true, path: true, ghost: true, nums: true, sound: true, edit: false, snap: true, rspeed: 1 };
let balls = breakBalls(true), play = null, last = null, prev = null, before = null;
// rnd(v1.16): 연습 3쿠션 초구 — 수구(흰 공) 중심을 다이아 x 1.7~2.35, y 1.0~1.75 사이에서 무작위 (현실처럼 매번 조금씩 다른 자리). 장외 공 되돌리기 등은 rnd 없이 기본 자리
function breakBalls(rnd) {
  const P = params;
  // 4구 시작 배치 (제작자 지정, 다이아 단위): 흰 (2, 1.5) · 노랑 (7, 2) · 빨강1 (6, 2) · 빨강2 (2, 2)
  if (mode === 'four') return [BP.makeBall('w', 2 * DL, 1.5 * DW, P), BP.makeBall('y', 7 * DL, 2 * DW, P), BP.makeBall('r', 6 * DL, 2 * DW, P), BP.makeBall('r2', 2 * DL, 2 * DW, P)];
  if (rnd && mode === 'three') return [BP.makeBall('w', (1.7 + Math.random() * 0.65) * DL, (1.0 + Math.random() * 0.75) * DW, P), BP.makeBall('o', L / 4, W / 2, P), BP.makeBall('r', L * 3 / 4, W / 2, P)];
  return [BP.makeBall('w', L / 4, W / 2 - 0.1524, P), BP.makeBall('o', L / 4, W / 2, P), BP.makeBall('r', L * 3 / 4, W / 2, P)]; }
const OBJ = () => balls.map((b, i) => i).filter(i => i > 0);
const cueSpeed = p => 0.35 + 7.65 * Math.pow(p, 1.6);
// 힘 게이지 기준 표시 2개 — 단쿠션1: 장쿠션에 붙은 공을 반대편 장쿠션까지(테이블 폭) / 장쿠션1: 단쿠션에 붙은 공을 반대편 단쿠션까지(테이블 길이)
// 중앙 당점·보통 스트로크·5°로 수직으로 쳤을 때 '딱 닿는' 힘을 물리엔진으로 이분탐색(종목별 한 번만, 화면이 한가할 때)
const CUSH_MARK = {};
function cushMarks() { const md = mode; if (CUSH_MARK[md]) return placeCushMarks(CUSH_MARK[md]);
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { if (CUSH_MARK[md]) return; const P = Object.assign({}, D, BALL[md]), r0 = P.R;
    const reach = (pw, horiz) => { const bs = [horiz ? BP.makeBall('w', r0 + 0.002, W / 2, P) : BP.makeBall('w', L / 2, r0 + 0.002, P)];
      return BP.simulate(P, bs, { phi: horiz ? 0 : Math.PI / 2, V: cueSpeed(pw), a: 0, b: 0, elev: 5 * Math.PI / 180, stroke: 'normal', roll: 0.5 }).events.some(e => e.type === 'cushion' && e.i === 0); };
    const find = horiz => { let lo = 0, hi = 1; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (reach(m, horiz)) hi = m; else lo = m; } return hi; };
    CUSH_MARK[md] = { short: find(false), long: find(true) }; if (mode === md) placeCushMarks(CUSH_MARK[md]); }); }
function placeCushMarks(c) { const s = $('cmShort'), l = $('cmLong'); if (!s || !l) return; s.style.setProperty('--p', c.short); l.style.setProperty('--p', c.long); s.hidden = l.hidden = false;
  s.title = `단쿠션1길이 ${Math.round(c.short * 100)}%`; l.title = `장쿠션1길이 ${Math.round(c.long * 100)}%`; }
function aimAt(i) { const c = balls[0], o = balls[i]; st.phi = Math.atan2(o.y - c.y, o.x - c.x); }
aimAt(2);
const dia = v => (v).toFixed(2);

/* ---------- geometry ---------- */
const cv = $('cv'), ctx = cv.getContext('2d'); let M = null, dpr = 1, rot = false, scale = 1, SPL = false, TXV = false, SMH = false, SMN = false, FLS = false, FLN = false, FL = false, NAT = false, ORA = 3, TXA = 1;   /* v3.70 다이 방향 4가지(시계 방향 90°씩): ORA = 작은 다이 방향(0 가로 · 1 세로(x 아래) · 2 가로 뒤집힘 · 3 세로(x 위)), FL = 180° 뒤집기, TXA = 다이 위 글자 회전(¼바퀴) */   // SPL: v2.99 창분리 켜짐 · TXV: 다이 위 글자를 세로 다이 기준으로 (창분리면 큰 칸 방향) · SMH: v3.02 창분리 중 오른쪽 작은 다이를 가로로
function resize() { dpr = window.devicePixelRatio || 1; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  NAT = h > w * 1.05; rot = NAT !== (SPL ? SMH : SMN); FL = SPL ? FLS : FLN; ORA = rot ? (FL ? 1 : 3) : (FL ? 2 : 0);   /* v3.03 SMH = 작은 다이를 화면 비율 기본 방향과 반대로 · v3.06 SMN = 창분리 아닐 때(모든 기기) 다이 방향 뒤집기 */ { const TA = SPL && window.splitBigA ? splitBigA() : ORA; TXV = TA % 2 === 1; TXA = (4 - TA) % 4; }
  // 위쪽 메뉴(topbar)가 기기에 따라 여러 줄로 접혀도 다이가 그 밑에서 시작하게 실제 높이만큼 비움.
  // 아래쪽 접속 표시(mWatch)도 다이를 10% 넘게 줄이지 않는 선에서 비움.
  const cr = cv.getBoundingClientRect(), tbEl = document.getElementById('topbar'), tbB = tbEl && tbEl.offsetParent ? tbEl.getBoundingClientRect().bottom - cr.top : 0;
  const top = Math.max(44, Math.ceil(tbB) + 6), tw = (rot ? W : L) + 2 * RAIL, th = (rot ? L : W) + 2 * RAIL, fit = bt => Math.min((w - 16) / tw, (h - top - bt) / th);
  const mw = document.getElementById('mWatch'); const anT = document.getElementById('anTime'); let bot = window.ANA_MODE ? (anT && !anT.hidden && anT.offsetHeight ? anT.offsetHeight + 42 : 128) : 30;   // v2.70~2.74 샷 분석기: 아래 시간 막대·3D·샷 정보 상자 높이만큼
  if (mw && !mw.hidden && mw.offsetHeight) { const need = Math.ceil(cr.bottom - mw.getBoundingClientRect().top) + 4; if (need > bot && fit(need) >= fit(30) * 0.9) bot = need; mw.classList.toggle('dim', need > bot); /* 공간이 모자라 다이와 겹치면 반투명 */ }
  scale = fit(bot);
  if (SPL && window.splitBoost) { const k = window.splitBoost(scale * dpr); dpr *= Math.max(1, Math.min(k, Math.sqrt(24e6 / (w * h * dpr * dpr)))); }   // v2.99 창분리: 왼쪽 큰 칸에 옮겨 그릴 때 흐리지 않게 해상도를 올림
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const ox = (w - tw * scale) / 2, oy = top + (h - top - bot - th * scale) / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.translate(ox, oy); ctx.scale(scale, scale);
  if (rot) { ctx.translate(0, L + 2 * RAIL); ctx.rotate(-Math.PI / 2); }  // long axis vertical, x upward
  ctx.translate(RAIL, RAIL + W); ctx.scale(1, -1);                      // physics frame: y up
  if (FL) { ctx.translate(L / 2, W / 2); ctx.rotate(Math.PI); ctx.translate(-L / 2, -W / 2); }   // v3.70 180° 뒤집힌 방향
  M = ctx.getTransform(); draw(); if (window.oriPlace) oriPlace(); }
{ const ro = new ResizeObserver(() => resize()); ro.observe(cv); const tb = document.getElementById('topbar'); if (tb) ro.observe(tb); window.__obsLayout = el => el && ro.observe(el); }
/* v2.99 창분리 (데스크탑·태블릿): 오른쪽 = 폰과 같은 비율의 세로 창(원래 화면, 모든 조작), 왼쪽 큰 칸 = 다이만 크게 보여주기(조작 없음).
   브라우저는 스크립트가 창(탭)을 옮기거나 크기를 바꾸지 못하고 멀티는 앱스스크립트 틀 안에서 돌아서, 한 페이지 안에서 나눔.
   오른쪽 창은 화면 방향·폭을 따지는 CSS 규칙을 '폰 세로 화면'인 것처럼 바꿔 끼워 폰 화면과 똑같이 배치. 왼쪽은 원래 다이 그림을 매 프레임 복사(세로면 가로로 돌려서). */
/* v3.28 기기 종류: 폰(터치·짧은 쪽 600px 미만) / 태블릿(터치·600px 이상) / 데스크탑(마우스) — 창분리·전체화면 기본값을 기기별로 */
window.TB_DEV = (() => { const coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || (navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches), sm = Math.min(screen.width || innerWidth, screen.height || innerHeight);
  return coarse ? (sm < 600 ? 'phone' : 'tablet') : 'desktop'; })();
const splitUI = (() => { const KEY = 'tb_split', orig = new Map();
  let want = false, vert = false, FLB = false; try { want = localStorage.getItem(KEY) === '1'; vert = localStorage.getItem(KEY + '_v') === '1'; SMH = localStorage.getItem(KEY + '_s') === '1'; SMN = localStorage.getItem(KEY + '_n') === '1'; FLB = localStorage.getItem(KEY + '_vf') === '1'; FLS = localStorage.getItem(KEY + '_sf') === '1'; FLN = localStorage.getItem(KEY + '_nf') === '1'; } catch (e) {}
  /* v3.28 폰 = 늘 OFF · 데스크탑·태블릿 = 늘 ON 으로 시작 (이번 창에서 직접 끈 경우만 끈 채로) */
  { let off = false; try { off = sessionStorage.getItem(KEY + '_off') === '1'; } catch (e) {} want = TB_DEV === 'phone' ? false : !off; }
  const sync = () => {}; window.splitBigV = () => vert; const bigA = () => vert ? (FLB ? 1 : 3) : (FLB ? 2 : 0); window.splitBigA = bigA;
  /* v3.04 세로로 큰 화면(태블릿 세로·세로 모니터: 폭 700↑·높이 900↑): 위 = 다이 크게(가로), 아래 = 원래 화면(폰 세로 배치) */
  const isLR = () => innerWidth >= 900 && innerWidth > innerHeight * 1.15, isTB = () => innerWidth >= 700 && innerHeight >= 900 && innerHeight > innerWidth * 1.15, fits = () => isLR();   /* v3.35 세로 화면(태블릿 세로·세로 모니터)은 창분리 없음 → 폰과 똑같은 화면 */
  const isPh = () => innerHeight > innerWidth && innerWidth > 520, phW = () => 480; let phOn = false;
  let tb = false, uh = 0; try { uh = +localStorage.getItem(KEY + '_h') || 0; } catch (e) {}
  const colH0 = () => Math.round(Math.max(560, innerHeight - Math.min(innerWidth * 0.54 + 60, innerHeight * 0.45))), hMin = 480, hMax = () => Math.max(hMin, innerHeight - 200), colH = () => Math.round(uh ? Math.max(hMin, Math.min(hMax(), uh)) : colH0());
  const szKey = () => isTB() ? 'h' + colH() : 'w' + colW(); let cur = '';
  const colW0 = () => Math.round(Math.max(360, Math.min(520, innerHeight * 0.47)));
  let uw = 0; try { uw = +localStorage.getItem(KEY + '_w') || 0; } catch (e) {}   // v3.03 경계 손잡이로 정한 오른쪽 창 폭(px), 0 = 기본
  const wMin = 340, wMax = () => Math.max(wMin, innerWidth - 320), colW = () => Math.round(uw ? Math.max(wMin, Math.min(wMax(), uw)) : colW0());
  let mapQ = null, grip = null, btn = null, view = null, mc = null, mx = null, raf = 0, mo = null, cw = 0, ch = 0, ob = null, cb = null;
  const px = v => /em$/.test(v) ? parseFloat(v) * 16 : parseFloat(v);
  function walk(rules) { for (const r of rules) { if (r.media && r.cssRules) { let t = orig.get(r); if (t == null && /orientation|width|height/.test(r.media.mediaText)) { t = r.media.mediaText; orig.set(r, t); }
        if (t != null) { const vw = tb ? innerWidth : cw, vh = tb ? ch : innerHeight;   // 원래 화면이 놓인 칸을 '폰 세로 화면'으로 보고 판정
          const nt = t.replace(/\(\s*(orientation|max-width|min-width|max-height|min-height)\s*:\s*([a-z0-9.]+)\s*\)/g, (m, f, v) => (f === 'orientation' ? v === 'portrait' : f === 'max-width' ? vw <= px(v) : f === 'min-width' ? vw >= px(v) : f === 'max-height' ? vh <= px(v) : vh >= px(v)) ? '(min-width: 0px)' : '(max-width: 0px)'); if (r.media.mediaText !== nt) r.media.mediaText = nt; } }
      if (r.cssRules) walk(r.cssRules); } }
  function rewrite() { for (const ss of document.styleSheets) { let rules; try { rules = ss.cssRules; } catch (e) { continue; } if (rules) walk(rules); } }
  function restore() { for (const [r, t] of orig) { try { r.media.mediaText = t; } catch (e) {} } orig.clear(); }
  /* v3.44 큰 다이: 따로 도는 반복(매 프레임 복사)을 없애고, 작은 다이를 다 그린 바로 그 순간에 같은 그림을 복사 → 두 다이가 항상 같은 프레임.
     화면이 그대로면 복사도 안 함. 창 크기가 바뀐 것만 가벼운 반복으로 살핌 */
  let lastP = 0, lastSz = '';
  /* v3.50 확인용 프레임 측정기: 주소에 fps=1 이 있으면 큰 다이(창분리 아니면 다이) 왼쪽 위 구석에 표시
     초당 프레임 · 밀린 프레임(한 프레임이 25ms 넘게 걸림, 최근 10초) · 공 재생 중 가장 긴 멈춤 · 다이 그리기/큰 다이 복사에 걸린 시간 */
  const FPS_ON = /[?&]fps=1/.test(location.search), fq = { ts: [], drops: [], dr: [], pt: [], playMax: 0, lastPlay: 0, el: null, up: 0 };
  window.__fpsDraw = ms => { if (FPS_ON) { fq.dr.push(ms); if (fq.dr.length > 60) fq.dr.shift(); } };
  function fpsTick(now) { const q = fq, prevT = q.ts.length ? q.ts[q.ts.length - 1] : 0; q.ts.push(now); while (q.ts.length && now - q.ts[0] > 1000) q.ts.shift();
    const gap = prevT ? now - prevT : 0; if (gap > 25 && gap < 1000) q.drops.push(now); while (q.drops.length && now - q.drops[0] > 10000) q.drops.shift();
    if (play) { if (!q.inPlay) { q.inPlay = true; q.playMax = 0; } if (gap < 1000) q.playMax = Math.max(q.playMax, gap); } else q.inPlay = false;
    if (now - q.up < 250) return; q.up = now; const host = SPL && view ? view : document.body;
    if (!q.el || q.el.parentNode !== host) { if (q.el) q.el.remove(); q.el = document.createElement('div'); q.el.id = 'fpsMeter'; q.el.setAttribute('aria-live', 'off');
      q.el.style.cssText = 'position:' + (host === document.body ? 'fixed' : 'absolute') + ';left:8px;top:8px;z-index:50;pointer-events:none;font:600 12px/1.45 ui-monospace,Menlo,monospace;color:#d8f5c8;background:rgba(0,0,0,.62);padding:5px 8px;border-radius:6px;white-space:pre'; host.appendChild(q.el); }
    const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-';
    q.el.textContent = `초당 프레임 ${q.ts.length}\n밀린 프레임 ${q.drops.length} (최근 10초)\n재생 중 최대 멈춤 ${Math.round(q.playMax)}ms\n다이 그리기 ${avg(q.dr)}ms · 큰 다이 복사 ${SPL ? avg(q.pt) + 'ms' : '-'}\n화면 ${innerWidth}×${innerHeight} · 배율 ${devicePixelRatio}`; }
  if (FPS_ON) { const lp = n => { requestAnimationFrame(lp); fpsTick(n); }; requestAnimationFrame(lp); }
  function watch() { raf = requestAnimationFrame(watch); if (!view || !mc) return; const sz = view.clientWidth + 'x' + view.clientHeight + '@' + (window.devicePixelRatio || 1); if (sz !== lastSz) paint(); }
  window.__splPaint = soft => { if (!SPL || !mc) return; if (soft && performance.now() - lastP < 12) return; paint(); };
  function paint() { lastP = performance.now(); if (FPS_ON) { const t0 = lastP; try { paint0(); } finally { fq.pt.push(performance.now() - t0); if (fq.pt.length > 60) fq.pt.shift(); } return; } paint0(); }
  function paint0() { if (!M || !mc) return; const d = window.devicePixelRatio || 1, vw = Math.round(view.clientWidth * d), vh = Math.round(view.clientHeight * d); lastSz = view.clientWidth + 'x' + view.clientHeight + '@' + d;
    if (!vw || !vh) return; if (mc.width !== vw || mc.height !== vh) { mc.width = vw; mc.height = vh; }
    mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#0d1116'; mx.fillRect(0, 0, vw, vh);
    const g = 0.1, x0 = -RAIL - g, x1 = L + RAIL + g, y0 = -RAIL - g, y1 = W + RAIL + g, P = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M));
    const fx = Math.min(...P.map(p => p.x)), fy = Math.min(...P.map(p => p.y)), fw = Math.max(...P.map(p => p.x)) - fx, fh = Math.max(...P.map(p => p.y)) - fy;
    const sx = Math.max(0, fx), sy = Math.max(0, fy), sw = Math.min(cv.width, fx + fw) - sx, sh = Math.min(cv.height, fy + fh) - sy; if (sw <= 1 || sh <= 1) return;
    let ang = ((bigA() - ORA) % 4 + 4) % 4; if (ang === 3) ang = -1; const rr = ang !== 0, odd = ang % 2 !== 0, lw = odd ? fh : fw, lh = odd ? fw : fh, pad = 14 * d, f = Math.min((vw - 2 * pad) / lw, (vh - 2 * pad - 22 * d) / lh);
    mx.save(); mx.translate(vw / 2, (vh - 22 * d) / 2); if (rr) mx.rotate(ang * Math.PI / 2); mx.imageSmoothingQuality = 'high'; mapQ = { d, tx: vw / 2, ty: (vh - 22 * d) / 2, ang, f, fx, fy, fw, fh, M };
    mx.drawImage(cv, sx, sy, sw, sh, -fw * f / 2 + (sx - fx) * f, -fh * f / 2 + (sy - fy) * f, sw * f, sh * f);
    if (window.tbPropCv && tbPropCv.width === cv.width && tbPropCv.height === cv.height) mx.drawImage(tbPropCv, sx, sy, sw, sh, -fw * f / 2 + (sx - fx) * f, -fh * f / 2 + (sy - fy) * f, sw * f, sh * f);   /* v3.43 나무틀 소품도 큰 다이에 */ mx.restore();
    /* v3.08 다이 방향 버튼 자리: 다이·다이아·숫자를 절대 가리지 않게 — 숫자까지 포함한 다이 바깥 빈 곳(구석 대각선 → 옆 → 위아래) 중 들어가는 곳,
       없으면 구석 나무틀(다이아 사이 빈 모서리) 안에 들어가는 크기로, 그것도 안 되면 아주 작고 흐리게 */
    const q = (x, y) => new DOMPoint(x, y).matrixTransform(M);
    const toM = c => { let x = (c.x - fx - fw / 2) * f, y = (c.y - fy - fh / 2) * f; if (ang === 2) [x, y] = [-x, -y]; else if (ang > 0) [x, y] = [-y, x]; else if (ang < 0) [x, y] = [y, -x]; return [(vw / 2 + x) / d, ((vh - 22 * d) / 2 + y) / d]; };
    placeAt(ob, spot((x, y) => toM(q(x, y)), 0, 0, view.clientWidth, view.clientHeight - 22));
    placeCb(); bigRef((x, y) => toM(q(x, y))); }
  /* v3.56 2회차 참조 삼각형(1회차 조준점)을 큰 다이에도 — 작은 다이와 같은 물리 좌표를 큰 다이 화면 자리로 옮겨 조금 크게 */
  let rb = null; function bigRef(P) { const a = window.__refAim ? window.__refAim() : null;
    if (!a) { if (rb) rb.hidden = true; return; }
    if (!rb) { if (getComputedStyle(view).position === 'static') view.style.position = 'relative'; rb = document.createElement('span'); rb.className = 'refTri big'; rb.setAttribute('aria-hidden', 'true'); rb.title = '1회차';
      rb.style.cssText = 'width:30px;height:30px;margin:-15px 0 0 -15px';
      rb.innerHTML = '<svg viewBox="-12 -12 24 24"><polygon points="0,-10 8.66,5 -8.66,5" fill="rgba(255,206,84,.5)" stroke="rgba(255,255,255,.85)" stroke-width="1.6" stroke-linejoin="round"/></svg>'; view.appendChild(rb); }
    if (rb.parentNode !== view) view.appendChild(rb); const [x, y] = P(a.x, a.y); rb.style.left = (mc.offsetLeft + x) + 'px'; rb.style.top = (mc.offsetTop + y) + 'px'; rb.hidden = false; }
  function spot(P, bx0, by0, bx1, by1) {   // P: 물리 좌표 → 화면 px. 다이아·숫자·쿠션/천을 안 건드리는 원 자리를 구석 대각선 빈틈에서 가까운 순으로 찾음
    const o = P(0, 0), e = P(1, 0), k = Math.hypot(e[0] - o[0], e[1] - o[1]), dm = CUSH + (RAIL - CUSH) / 2, obs = [];
    for (let i = 5; i <= 8; i++) { obs.push([P(i * DL, -dm), 0.013 * k], [P(i * DL, -RAIL - 0.04), 0.03 * k]); }
    for (let j = 0; j <= 2; j++) { obs.push([P(L + dm, j * DW), 0.013 * k], [P(L + RAIL + 0.04, j * DW), 0.03 * k]); }
    const F = [P(-CUSH, -CUSH), P(L + CUSH, W + CUSH)], fx0 = Math.min(F[0][0], F[1][0]), fx1 = Math.max(F[0][0], F[1][0]), fy0 = Math.min(F[0][1], F[1][1]), fy1 = Math.max(F[0][1], F[1][1]);
    const ok = (x, y, r) => { if (x - r < bx0 + 1 || x + r > bx1 - 1 || y - r < by0 + 1 || y + r > by1 - 1) return false;
      const dx = Math.max(fx0 - x, 0, x - fx1), dy = Math.max(fy0 - y, 0, y - fy1); if (Math.hypot(dx, dy) < r + 1) return false;   // 천·쿠션(경기 구역)
      for (const [q, rr] of obs) if (Math.hypot(q[0] - x, q[1] - y) < r + rr + 1) return false; return true; };
    const T = P(L + RAIL + 0.04, -RAIL - 0.04), pts = [];
    for (let dx = -96; dx <= 96; dx += 3) for (let dy = -96; dy <= 96; dy += 3) pts.push([T[0] + dx, T[1] + dy, dx * dx + dy * dy]);
    pts.sort((a, b) => a[2] - b[2]);
    for (const r of [14, 12, 10]) for (const [x, y] of pts) if (ok(x, y, r)) return { x, y, r };
    const wc = P(L + dm, -dm); return { x: wc[0], y: wc[1], r: 8, dim: true }; }
  function placeAt(b, s) { if (!b || !s) return; const key = [s.x, s.y, s.r].map(Math.round).join(',') + (s.dim ? 'd' : ''); if (b._k === key) return; b._k = key;
    Object.assign(b.style, { left: Math.round(s.x) + 'px', top: Math.round(s.y) + 'px', width: Math.round(s.r * 2) + 'px', height: Math.round(s.r * 2) + 'px', fontSize: Math.round(s.r * 1.15) + 'px' }); b.classList.toggle('dim', !!s.dim); }
  function placeCb() { if (!cb || !M) return; const tbE = document.getElementById('topbar'), y0 = tbE && tbE.offsetParent ? tbE.getBoundingClientRect().bottom - cv.getBoundingClientRect().top + cv.offsetTop : cv.offsetTop;   /* 위쪽 메뉴 줄과 안 겹치게 */
    placeAt(cb, spot((x, y) => { const p = new DOMPoint(x, y).matrixTransform(M); return [cv.offsetLeft + p.x / dpr, cv.offsetTop + p.y / dpr]; }, cv.offsetLeft, Math.max(cv.offsetTop, y0), cv.offsetLeft + cv.clientWidth, cv.offsetTop + cv.clientHeight)); }
  /* v3.26 큰 다이도 터치로 조작: 큰 다이 위 손가락 위치 → 작은 다이(cv)의 같은 당구대 지점으로 바꿔서 같은 조작(큐 방향·공 옮기기)
     작은 다이가 잠겨 있으면(컴터 차례·대기·안내창 등) 큰 다이도 안 됨 */
  const mapW = e => { const q = mapQ; if (!q || !q.M) return null; const r = mc.getBoundingClientRect(), x = (e.clientX - r.left) * q.d - q.tx, y = (e.clientY - r.top) * q.d - q.ty, a = -q.ang * Math.PI / 2;
    const lx = x * Math.cos(a) - y * Math.sin(a), ly = x * Math.sin(a) + y * Math.cos(a), cx = (lx + q.fw * q.f / 2) / q.f + q.fx, cy = (ly + q.fh * q.f / 2) / q.f + q.fy; return new DOMPoint(cx, cy).matrixTransform(q.M.inverse()); };
  const cvOpen = () => { if (getComputedStyle(cv).pointerEvents === 'none') return false; const r = cv.getBoundingClientRect(), el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el === cv; };   /* 작은 다이 한가운데를 다른 창이 덮고 있으면 잠긴 것으로 봄 */
  let mDrag = null;
  const mEv = e => ({ clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, _w: mapW(e) });
  function mirrorInput() { mc.style.pointerEvents = 'auto'; mc.style.touchAction = 'none'; mc.style.cursor = 'crosshair';
    mc.addEventListener('pointerdown', e => { if (!window.tbAim || !cvOpen()) return; const ev = mEv(e); if (!ev._w) return; e.preventDefault(); try { mc.setPointerCapture(e.pointerId); } catch (er) {} mDrag = e.pointerId; window.tbAim.down(ev); });
    mc.addEventListener('pointermove', e => { if (mDrag !== e.pointerId) return; const ev = mEv(e); if (ev._w) window.tbAim.move(ev); });
    const mUp = e => { if (mDrag !== e.pointerId) return; mDrag = null; window.tbAim.up(); }; mc.addEventListener('pointerup', mUp); mc.addEventListener('pointercancel', mUp); }
  window.oriPlace = () => { if (cb) { oriTxt(); placeCb(); } };
  function oriBtn(cls) { const b = document.createElement('button'); b.type = 'button'; b.className = 'oriBtn ' + cls; b.onclick = e => { e.stopPropagation(); const sv = (k, v) => { try { localStorage.setItem(KEY + k, v ? '1' : '0'); } catch (er) {} };   /* v3.70 누를 때마다 시계 방향 90° (가로 → 세로 → 가로 뒤집힘 → 세로 뒤집힘) */
    if (cls === 'big') { const a = (bigA() + 1) % 4; vert = a % 2 === 1; FLB = a === 1 || a === 2; sv('_v', vert); sv('_vf', FLB); }
    else { const a = (ORA + 1) % 4, r = a % 2 === 1, f = a === 1 || a === 2; if (SPL) { SMH = r !== NAT; FLS = f; sv('_s', SMH); sv('_sf', f); } else { SMN = r !== NAT; FLN = f; sv('_n', SMN); sv('_nf', f); } }
    resize(); oriTxt(); };   /* v3.02 큰 다이·작은 다이 따로 */ b.addEventListener('pointerdown', e => e.stopPropagation()); return b; }
  function oriTxt() { const t = (b, v, nm) => { if (!b) return; b.textContent = '↻'; b.title = (nm ? nm + ' ' : '') + '다이를 시계 방향으로 90° 돌리기'; b.setAttribute('aria-label', b.title); };
    t(ob, vert, tb ? '위쪽 큰' : '왼쪽 큰'); t(cb, rot, !SPL ? '' : tb ? '아래쪽 작은' : '오른쪽 작은'); }
  window.splitBoost = mainPxPerM => { if (!view) return 1; const d = window.devicePixelRatio || 1, vw = (isTB() ? innerWidth : innerWidth - colW()) * d, vh = (isTB() ? innerHeight - colH() : innerHeight) * d;
    const a = vert ? W : L, c = vert ? L : W, want = Math.min(vw / (a + 2 * RAIL + 0.2), (vh - 50 * d) / (c + 2 * RAIL + 0.2)); return Math.min(4, want / mainPxPerM); };
  function set(on) { if (on === SPL && (!on || cur === szKey())) return; SPL = on; sync();
    if (on) { if (!view) { view = document.createElement('div'); view.id = 'splitView'; view.innerHTML = '<canvas aria-label="당구대 크게 보기 (터치로 큐 방향 정하기)"></canvas><div class="splitCap"></div>'; mc = view.querySelector('canvas'); mx = mc.getContext('2d'); mirrorInput(); ob = oriBtn('big'); view.appendChild(ob); oriTxt(); }
      if (!view.isConnected) document.body.appendChild(view);
      if (!grip) { grip = document.createElement('div'); grip.id = 'splitGrip'; grip.setAttribute('role', 'separator'); grip.setAttribute('aria-orientation', 'vertical'); grip.setAttribute('aria-label', '왼쪽 다이 / 오른쪽 화면 폭 조절 (좌우로 끌기, 두 번 누르면 기본)'); grip.title = '좌우로 끌어서 폭 조절 · 두 번 누르면 기본 폭'; grip.tabIndex = 0; grip.innerHTML = '<i></i>';
        let drag = false, pend = 0; const go = e => { if (tb) uh = innerHeight - e.clientY; else uw = innerWidth - e.clientX; if (!pend) pend = requestAnimationFrame(() => { pend = 0; set(true); }); };
        grip.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); drag = true; grip.classList.add('on'); try { grip.setPointerCapture(e.pointerId); } catch (er) {} });
        grip.addEventListener('pointermove', e => { if (drag) go(e); });
        const end = () => { if (!drag) return; drag = false; grip.classList.remove('on'); try { if (tb) { uh = colH(); localStorage.setItem(KEY + '_h', uh); } else { uw = colW(); localStorage.setItem(KEY + '_w', uw); } } catch (er) {} };
        grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
        grip.addEventListener('dblclick', () => { try { if (tb) { uh = 0; localStorage.removeItem(KEY + '_h'); } else { uw = 0; localStorage.removeItem(KEY + '_w'); } } catch (er) {} set(true); });
        grip.addEventListener('keydown', e => { const k = (tb ? { ArrowUp: 20, ArrowDown: -20 } : { ArrowLeft: 20, ArrowRight: -20 })[e.key]; if (!k) return; e.preventDefault(); if (tb) uh = colH() + k; else uw = colW() + k; set(true); try { localStorage.setItem(KEY + (tb ? '_h' : '_w'), tb ? colH() : colW()); } catch (er) {} }); }
      if (!grip.isConnected) document.body.appendChild(grip);
      restore(); tb = isTB(); cw = colW(); ch = colH(); cur = szKey(); document.documentElement.style.setProperty('--splW', cw + 'px'); document.documentElement.style.setProperty('--splH', ch + 'px');
      document.body.classList.add('split'); document.body.classList.toggle('tb', tb); rewrite();
      view.querySelector('.splitCap').textContent = '🖥 다이 크게 보기 · 터치로 큐 방향 · 나머지 조작은 ' + (tb ? '아래' : '오른쪽') + ' 화면에서';
      grip.setAttribute('aria-orientation', tb ? 'horizontal' : 'vertical'); grip.title = (tb ? '위아래로' : '좌우로') + ' 끌어서 크기 조절 · 두 번 누르면 기본'; grip.setAttribute('aria-label', grip.title);
      if (!mo) { mo = new MutationObserver(ms => { if ((SPL || phOn) && ms.some(m => [...m.addedNodes].some(n => n.nodeName === 'STYLE' || n.nodeName === 'LINK'))) rewrite(); }); mo.observe(document.documentElement, { childList: true, subtree: true }); }
      if (!raf) watch(); lastSz = ''; }
    else { document.body.classList.remove('split', 'tb'); restore(); cw = 0; cur = ''; tb = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (view) view.remove(); if (grip) grip.remove(); }
    if (btn) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); btn.textContent = '🖥 창분리 ' + (on ? 'ON' : 'OFF'); }
    resize(); oriTxt(); requestAnimationFrame(() => resize()); }
  function apply() { set(want && fits()); phSync(); }
  /* v3.35 세로로 넓은 화면(태블릿 세로 등): 폰 세로 화면과 완전히 같게 — 몸통을 폰 폭(480px) 칸으로 가운데 두고, 화면 크기 조건(@media)도 그 칸 기준으로 다시 판정 (양옆 단색) */
  function phSync() { const on = !SPL && isPh();
    if (on) { if (phOn && cw === phW()) return; restore(); tb = false; cw = phW(); phOn = true; document.documentElement.style.setProperty('--phW', cw + 'px'); document.body.classList.add('phn'); rewrite();
      if (!mo) { mo = new MutationObserver(ms => { if ((SPL || phOn) && ms.some(m => [...m.addedNodes].some(n => n.nodeName === 'STYLE' || n.nodeName === 'LINK'))) rewrite(); }); mo.observe(document.documentElement, { childList: true, subtree: true }); }
      resize(); requestAnimationFrame(() => resize()); }
    else if (phOn) { phOn = false; document.body.classList.remove('phn'); if (!SPL) { restore(); cw = 0; } resize(); requestAnimationFrame(() => resize()); } }
  /* v3.34 [디폴트 세팅 복원]: 창분리 켬/끔·큰/작은 다이 방향·칸 크기·안내 숨김을 모두 처음 값으로 */
  window.splitReset = () => { vert = false; SMH = false; SMN = false; FLB = false; FLS = false; FLN = false; try { ['_vf', '_sf', '_nf'].forEach(k => localStorage.removeItem(KEY + k)); } catch (e) {} uw = 0; uh = 0; hinted = false; want = TB_DEV !== 'phone'; cur = ''; if (SPL) set(false); apply(); oriTxt(); };
  function init() { const tb = document.getElementById('topbar'); if (!tb || window.KK_DEMO || btn) return; btn = document.createElement('button'); btn.type = 'button'; btn.className = 'chip'; btn.id = 'splitBtn';
    btn.title = '데스크탑·태블릿: 다이만 크게 따로 띄우고(가로 화면은 왼쪽, 세로 화면은 위) 원래 화면은 폰과 같은 배치로 (다시 누르면 원래대로)';
    const sv = v => { want = v; try { localStorage.setItem(KEY, v ? '1' : '0'); sessionStorage.setItem(KEY + '_off', v ? '0' : '1'); } catch (e) {} apply(); };
    btn.onclick = () => { if (!SPL && TB_DEV === 'phone') { layNote('📱 폰에서는 창분리를 쓸 수 없어요.\n\n창분리는 다이를 크게 따로 띄우는 기능이라 데스크탑(PC)이나 태블릿처럼 큰 화면에서만 쓸 수 있어요.\n폰에서는 지금 화면이 가장 잘 맞게 짜여 있어요 😊'); return; }
      if (!SPL && !fits()) { layNote(innerHeight > innerWidth ? '📱 세로 화면에서는 창분리를 쓰지 않아요.\n\n세로 화면은 폰과 똑같은 화면으로 보여요. 다이를 왼쪽에 크게 띄우려면 화면을 가로로 돌려 주세요 (가로 폭 900px 이상).' : '🖥 지금 화면 크기로는 창분리를 쓸 수 없어요.\n\n가로 화면 폭 900px 이상에서 쓸 수 있어요. 창을 더 크게(또는 최대화) 한 뒤 다시 눌러 주세요.'); return; }
      if (SPL) { layAsk('🖥 창분리 ON 이 더 좋아요!\n\n' + (TB_DEV === 'tablet' ? '태블릿' : '데스크탑') + '에서는 다이를 크게 따로 보면서 조작은 폰과 같은 배치로 할 수 있어 훨씬 편해요.\n그래도 끌까요?', '켜 둘게요', '그래도 끄기', () => sv(false)); return; }
      sv(true); };
    { const vw0 = document.getElementById('view'); if (vw0) { cb = oriBtn('small'); vw0.appendChild(cb); } }   /* v3.06 다이 방향 버튼: 창분리와 상관없이 모든 기기에서 */
    tb.prepend(btn); btn.setAttribute('aria-pressed', 'false'); btn.textContent = '🖥 창분리 OFF'; apply(); addEventListener('resize', () => { apply(); hintLater(); }); hintLater(); }
  /* v3.05 넓은 가로 화면인데 창분리를 안 쓰고 있으면 한 번 추천 (닫으면 이번 접속 동안은 다시 안 뜸 · '다시 보지 않기'는 기기에 기억) */
  let hintT = 0, hinted = false; const hintOff = () => { try { return localStorage.getItem(KEY + '_nohint') === '1' || sessionStorage.getItem(KEY + '_hinted') === '1'; } catch (e) { return hinted; } };
  function hintLater() { clearTimeout(hintT); if (hinted || SPL || !isLR() || hintOff() || TB_DEV === 'phone') return; hintT = setTimeout(hint, 1800); }
  function hint() { if (hinted || SPL || !isLR() || hintOff()) return; hinted = true; try { sessionStorage.setItem(KEY + '_hinted', '1'); } catch (e) {}
    const h = document.createElement('div'); h.id = 'splitHint'; h.setAttribute('role', 'status');
    h.innerHTML = '<p>💡 넓은 화면에서 플레이 중이시네요!<br><b>[상단 메뉴 › 🖥 화면 레이아웃 › 창분리]</b> 기능 사용을 추천합니다.<br><small>다이는 왼쪽에 크게, 조작 화면은 오른쪽에 폰과 같은 배치로 보여요.</small></p><div class="bt"><button type="button" class="go">지금 켜기</button><button type="button" class="x">닫기</button><button type="button" class="nv">다시 보지 않기</button></div>';
    const close = () => { h.classList.add('out'); setTimeout(() => h.remove(), 300); };
    h.querySelector('.go').onclick = () => { close(); want = true; try { localStorage.setItem(KEY, '1'); sessionStorage.setItem(KEY + '_off', '0'); } catch (e) {} apply(); };
    h.querySelector('.x').onclick = close; h.querySelector('.nv').onclick = () => { try { localStorage.setItem(KEY + '_nohint', '1'); } catch (e) {} close(); };
    document.body.appendChild(h); setTimeout(() => { if (h.isConnected) close(); }, 20000); }
  return { init, set, get on() { return SPL; } }; })();
setTimeout(() => splitUI.init(), 0);
/* v3.01 안내 창 (확인 버튼 하나) — 창분리·전체화면을 못 쓰는 화면에서 눌렀을 때 */
function layNote(t) { let q = document.getElementById('layNote');
  if (!q) { q = document.createElement('div'); q.id = 'layNote'; q.setAttribute('role', 'dialog'); q.setAttribute('aria-modal', 'true'); q.setAttribute('aria-labelledby', 'layNoteT');
    q.innerHTML = '<div class="box"><p id="layNoteT"></p><button type="button" class="ok">확인</button></div>'; document.body.appendChild(q);
    q.querySelector('.ok').onclick = () => { q.hidden = true; }; q.addEventListener('click', e => { if (e.target === q) q.hidden = true; }); }
  q.querySelector('p').innerHTML = esc2(t).replace(/\n/g, '<br>'); q.querySelector('.ok').textContent = '확인'; { const a = q.querySelector('.alt'); if (a) a.hidden = true; } q.hidden = false; q.querySelector('.ok').focus(); }
/* v3.28 두 버튼 안내 창: [기본(권장)] [다른 선택] — 다른 선택을 누르면 fn 실행 */
function layAsk(t, keepLbl, altLbl, fn) { layNote(t); const q = document.getElementById('layNote'), b = q.querySelector('.box'); let a = b.querySelector('.alt'); if (!a) { a = document.createElement('button'); a.type = 'button'; a.className = 'alt'; b.appendChild(a); }
  a.hidden = false; a.textContent = altLbl; q.querySelector('.ok').textContent = keepLbl; a.onclick = () => { q.hidden = true; fn(); }; }
/* 창분리 + 세로 다이: 화면 기준으로 위치를 잡는 그림(난이도 각인 등)을 왼쪽 큰 칸 기준(가로)으로 그리게 잠시 좌표를 90° 돌려 줌 */
window.splitVirt = fn => { const dq = SPL && window.splitBigA ? ((splitBigA() - ORA) % 4 + 4) % 4 : 0; if (!dq) return fn(); const cs = [1, 0, -1, 0][dq], sn = [0, 1, 0, -1][dq], M0 = M, R = new DOMMatrix([cs, sn, -sn, cs, 0, 0]), Ri = R.inverse(), st0 = CanvasRenderingContext2D.prototype.setTransform;
  M = R.multiply(M0); ctx.setTransform = function (a, b, c, d, e, f) { return st0.call(ctx, Ri.multiply(a instanceof DOMMatrix ? a : new DOMMatrix([a, b, c, d, e, f]))); };
  try { return fn(); } finally { M = M0; delete ctx.setTransform; } };
function toWorld(e) { if (e._w) return e._w; const r = cv.getBoundingClientRect(); return new DOMPoint((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr).matrixTransform(M.inverse()); }

/* ---------- drawing ---------- */
function draw(pos) { if (!M) return; refUpd(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d1116'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore();
  const TH = THEMES[themeIdx]; ctx.fillStyle = TH.wood; rr(-RAIL, -RAIL, L + 2 * RAIL, W + 2 * RAIL, 0.04); ctx.fill();
  drawDirt();
  ctx.fillStyle = teaGlow() ? rainbow() : TH.cushion; ctx.fillRect(-CUSH, -CUSH, L + 2 * CUSH, W + 2 * CUSH);   // 다방커피 ON: 쿠션이 무지개로 흐름
  ctx.fillStyle = TH.cloth; ctx.fillRect(0, 0, L, W);
  drawDirtCloth();
  if (TH.edge) { const lw = TH.edgeW / Math.hypot(M.a, M.b);   /* edgeW = 실제 화면 픽셀 수 (1 = 머리카락 한 줄) */ ctx.strokeStyle = TH.edge; ctx.lineWidth = lw; ctx.strokeRect(-lw / 2, -lw / 2, L + lw, W + lw); }   // 쿠션 코(공이 닿는 안쪽 경계)에 밝고 가는 선 — 짙은 다이에서도 쿠션 위치가 보이게
  // grid lines at diamonds (faint) helps reading paths
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 0.003; ctx.beginPath();
  for (let i = 1; i < 8; i++) { ctx.moveTo(i * DL, 0); ctx.lineTo(i * DL, W); } for (let j = 1; j < 4; j++) { ctx.moveTo(0, j * DW); ctx.lineTo(L, j * DW); } ctx.stroke();
  const dm = CUSH + (RAIL - CUSH) / 2; ctx.fillStyle = TH.diamond;
  for (let i = 0; i <= 8; i++) { diamond(i * DL, -dm); diamond(i * DL, W + dm); } for (let j = 0; j <= 4; j++) { diamond(-dm, j * DW); diamond(L + dm, j * DW); }
  engraveRev(TH); drawChalks();
  if (st.nums) { for (let i = 0; i <= 8; i++) { label(String(i), i * DL, W + RAIL + 0.035); label(String(i), i * DL, -RAIL - 0.04); } for (let j = 0; j <= 4; j++) { label(String(j), -RAIL - 0.04, j * DW); label(String(j), L + RAIL + 0.04, j * DW); } }
  ctx.fillStyle = 'rgba(255,255,255,.3)'; [[L / 4, W / 2], [L * 3 / 4, W / 2], [L / 2, W / 2]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 0.005, 0, 7); ctx.fill(); });
  drawSkids(); drawDust(); if (window.feltText) window.feltText(); if (window.finText) window.finText();   // 다이 바닥(천)에 새긴 듯한 안내 글씨 — 공·큐보다 아래
  const gsOff = !play && pTea === 'ginseng';   // v1.66 우롱차: 치기 전엔 예상 경로·지난 궤적 숨김 (치는 동안 궤적은 보임) · 기본 가이드라인은 그대로(v1.67)
  { const el = $('pathBtn'); if (el) el.classList.toggle('gsOff', pTea === 'ginseng'); }
  /* v2.47 궤적은 공이 굴러가는 동안만 — 샷이 끝나고 다음 샷 준비 상태가 되면 지움 (이전 샷 겹쳐 보기도 없앰) */
  if (!gsOff && st.path && last && play && play.res === last) drawPaths(last, play && play.res === last ? Math.floor(Math.max(0, play.t) * params.recordHz) : last.frames.length - 1, false);
  if (!play && st.guide) drawGuide();
  if (!play && pTea === 'cassia') drawTeaGuide();   // 결명자차: 실제 물리로 굴린 긴 예상 경로
  const bs = pos || balls.map(b => [b.x, b.y, b.z, 0, b.q]);
  if (!play) drawCue(); else if (play.sk) drawStrikeCue();
  // 튀는 공 주변 전기 효과 (프레임마다 모양·밝기가 바뀌며 깜빡임)
  if (pos) bs.forEach(p => { const h = p[2] - R; if (p[3] > 1.5 || h < HOP_MIN * 0.5) return; const flick = Math.random();
    if (flick < 0.25) return; ctx.save(); ctx.lineWidth = 0.004; ctx.strokeStyle = flick > 0.6 ? 'rgba(140,220,255,.95)' : 'rgba(255,240,120,.9)';
    for (let ring = 0; ring < 2; ring++) { const rr = R * (1.55 + ring * 0.35 + h * 6); ctx.beginPath();
      for (let s = 0; s <= 18; s++) { const ang = s / 18 * Math.PI * 2, j = rr * (1 + (Math.random() - 0.5) * 0.35); const x = p[0] + Math.cos(ang) * j, y = p[1] + Math.sin(ang) * j; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); } ctx.restore(); });
  drawOutArrows(pos); drawOutFlights();
  if (pos && play) drawTrails(play.res, play.t);
  bs.forEach((p, k) => { if (p[3] > 1.5 || balls[k].off) return; const h = Math.max(0, p[2] - R), r = R * (1 + Math.min(1.1, h * 28)), so = 0.006 + Math.min(0.14, h * 1.6); // 튈 때 크게(1cm 뜨면 +28%), 착지하면 원래 크기 / 그림자도 멀어짐
    ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.arc(p[0] + so, p[1] - so, R, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(p[0] - r * 0.35, p[1] + r * 0.4, r * 0.1, p[0], p[1], r); g.addColorStop(0, COLORS[k][0]); g.addColorStop(1, COLORS[k][1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
    if (p[4]) drawDots(p[0], p[1], r, p[4], DOTCOL[k] || '#c33a2e'); });
  if (play && play.sk) drawStrikeFx();
  drawOrbit(pos);   // 둥글레차: 수구 둘레 위성 궤도
  { const mc = $('miscue'), mon = !!(play && !(play.sk && !play.sk.hit) && play.res.strike && play.res.strike.miscue); // 미스큐: 샷이 끝날 때까지 당구대에 크게 표시
    if (mon) { const c = new DOMPoint(L / 2, W / 2).matrixTransform(M); mc.style.left = (c.x / dpr) + 'px'; mc.style.top = (c.y / dpr) + 'px'; mc.style.fontSize = Math.max(16, Math.min(64, (rot ? W : L) * scale * 0.9 / 13)) + 'px'; }
    if (mon && !play.res.miscueMsg) play.res.miscueMsg = MISCUE_MSG[Math.floor(Math.random() * MISCUE_MSG.length)];
    if (mon) mc.textContent = play.res.miscueMsg; mc.hidden = !mon; }
  { const oe = play && play.res.events.find(e => e.type === 'offtable' && e.t <= play.t); if (oe) showOff(play.res, oe);
    if (play && play.res.hopT != null && play.t >= play.res.hopT) showBounce(play.res); }
  { const el = $('settle'); let on = false;
    if (play && play.res.ballStop && play.t > play.res.settleT && play.res.duration - play.res.settleT > 0.25) {
      // 세 공 모두 항상 표시. 스핀 없이 멈춰 있는 공은 0초
      const sp = Math.max(0.05, play.speed), lines = play.res.ballStop.map((t, k) => [k, Math.max(0, (t - play.t) / sp)]);
      on = lines.some(([, l]) => l > 0.05); const c = new DOMPoint(L / 2, W / 2).matrixTransform(M);
      $('settleLines').innerHTML = lines.map(([k, l]) => `<span>${MODES[play.res.mode || 'three'].full[k]} 스핀 멈출때까지 잔여시간</span><b>${l.toFixed(1)}</b><span>초</span>`).join('');
      el.style.left = (c.x / dpr) + 'px'; el.style.top = (c.y / dpr) + 'px'; el.style.fontSize = Math.max(10, Math.min(28, (rot ? W : L) * scale * 0.9 / 23)) + 'px'; }  // 한 줄(약 23글자)이 당구대 폭 안에 들어가도록
    el.hidden = !on; }
  if (st.edit) { ctx.strokeStyle = 'rgba(214,165,74,.9)'; ctx.lineWidth = 0.004; balls.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, R + 0.015, 0, 7); ctx.stroke(); });
    if (drag && drag.k >= 0) { const b = balls[drag.k], dm = CUSH + (RAIL - CUSH) / 2; // 끄는 공에서 네 쿠션의 다이아 줄까지 기준선 + 위치 숫자
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.003; ctx.setLineDash([0.015, 0.01]); ctx.beginPath();
      ctx.moveTo(-dm, b.y); ctx.lineTo(L + dm, b.y); ctx.moveTo(b.x, -dm); ctx.lineTo(b.x, W + dm); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#d6a54a'; for (const [x, y] of [[-dm, b.y], [L + dm, b.y], [b.x, -dm], [b.x, W + dm]]) { ctx.beginPath(); ctx.arc(x, y, 0.014, 0, 7); ctx.fill(); }
      ctx.save(); { const U = [[0, 1], [1, 0], [0, -1], [-1, 0]][TXA]; ctx.translate(b.x + U[0] * (R + 0.07), b.y + U[1] * (R + 0.07)); } ctx.scale(1, -1); ctx.rotate(TXA * Math.PI / 2);
      const t = `가로 ${dia(b.x / DL)} · 세로 ${dia(b.y / DW)}`; ctx.font = '700 0.05px "Barlow Condensed","IBM Plex Sans KR",sans-serif'; const w = ctx.measureText(t).width + 0.04;
      ctx.fillStyle = 'rgba(14,18,24,.85)'; ctx.fillRect(-w / 2, -0.035, w, 0.07); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0.002); ctx.restore(); } } }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
// 공이 나간 레일 지점에 바깥쪽을 가리키는 화살표 + OUT (다음 샷 전까지 유지)
// 장외 연출: 공이 나간 지점에서 계속 날아가며 크게(튐보다 훨씬 크게) 부풀었다가 사라짐
const FLY_T = 1.1;
function drawOutFlights() { const res = play ? play.res : last; if (!res) return; const tNow = play ? play.t : 1e9, now = performance.now();
  res.events.forEach(e => { if (e.type !== 'offtable' || e.t > tNow || e.x === undefined) return; if (!e.wall) e.wall = now;
    const el = (now - e.wall) / 1000; if (el > FLY_T) return; const u = el / FLY_T, m = Math.hypot(e.dx, e.dy) || 1, sp = Math.min(3, e.speed || 1);
    // 화면 밖으로 사라지지 않도록 바깥쪽 이동은 레일 폭(약 9cm)까지만, 대신 카메라 쪽으로 솟구치듯 크게 부풀림
    const d = Math.min(0.09, sp * el * 0.25), x = e.x + e.dx / m * d, y = e.y + e.dy / m * d, r = R * (2.2 + 3.6 * Math.sin(u * Math.PI * 0.6)), k = e.i;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - u * u);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(x + 0.04 + u * 0.12, y - 0.04 - u * 0.12, r * 0.8, 0, 7); ctx.fill();
    const col = MODES[res.mode || 'three'].colors[k], g = ctx.createRadialGradient(x - r * 0.35, y + r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); if (e.q) drawDots(x, y, r, e.q, DOTS[res.mode || 'three'][k]); ctx.restore(); }); }
function flightActive() { const res = play ? play.res : last; return !!res && res.events.some(e => e.type === 'offtable' && e.wall && (performance.now() - e.wall) / 1000 < FLY_T); }
function drawOutArrows(pos) { const res = play ? play.res : last; if (!res) return; const tNow = play ? play.t : 1e9;
  res.events.filter(e => e.type === 'offtable' && e.t <= tNow && e.x !== undefined).forEach(e => {
    const cx = Math.min(L + 0.06, Math.max(-0.06, e.x)), cy = Math.min(W + 0.06, Math.max(-0.06, e.y)), m = Math.hypot(e.dx, e.dy) || 1, ux = e.dx / m, uy = e.dy / m;
    const blink = play ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(performance.now() / 180));
    ctx.save(); ctx.globalAlpha = blink; ctx.fillStyle = '#ff5a3c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.005;
    const len = 0.16, w = 0.05, bx = cx - ux * len * 0.6, by = cy - uy * len * 0.6, tx = cx + ux * len * 0.4, ty = cy + uy * len * 0.4, px = -uy, py = ux;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + px * w, by + py * w); ctx.lineTo(bx + px * w * 0.35, by + py * w * 0.35); ctx.lineTo(bx - ux * 0.08 + px * w * 0.35, by - uy * 0.08 + py * w * 0.35);
    ctx.lineTo(bx - ux * 0.08 - px * w * 0.35, by - uy * 0.08 - py * w * 0.35); ctx.lineTo(bx - px * w * 0.35, by - py * w * 0.35); ctx.lineTo(bx - px * w, by - py * w); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 0.03, 0, 7); ctx.stroke(); ctx.restore(); }); }
// 페이크 3D 점무늬: 공 표면 고정점 8개를 실제 회전(쿼터니언)으로 돌려, 위에서 보이는 반구에 있는 점만
// 원근(가장자리로 갈수록 납작한 타원)으로 그림 → 굴러가는 방향·속도대로 점이 흘러감
const DOT_BODY = [1, -1].flatMap(sx => [1, -1].flatMap(sy => [1, -1].map(sz => [sx, sy, sz].map(v => v / Math.sqrt(3))))); // 정육면체 꼭짓점 방향 8개 → 항상 3~4개가 보임
function qrot(q, v) { const [w, x, y, z] = q, [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)]; }
// 굴러가는 공 뒤의 희미한 잔상: 조금 전 위치들을 점점 옅고 작게 (빠를수록 길게 보임, 멈춘 공은 없음)
const TRAIL_N = 12, TRAIL_DT = 0.024;
function drawTrails(res, t) { const nb = res.frames[0].length / 8; ctx.save();
  for (let k = 0; k < nb; k++) { if (balls[k] && balls[k].off) continue; const c = frameAtT(res, t); if (c[k * 8 + 7] > 1.5) continue;
    for (let i = TRAIL_N; i >= 1; i--) { const f = frameAtT(res, t - i * TRAIL_DT), x = f[k * 8], y = f[k * 8 + 1], d = Math.hypot(x - c[k * 8], y - c[k * 8 + 1]);
      if (t - i * TRAIL_DT < 0 || d < R * 0.35 * i / TRAIL_N + 0.004 || f[k * 8 + 7] > 1.5) continue;
      const u = 1 - i / (TRAIL_N + 1); ctx.globalAlpha = 0.22 * u * u; ctx.fillStyle = COLORS[k][0];
      ctx.beginPath(); ctx.arc(x, y, R * (0.55 + 0.4 * u), 0, 7); ctx.fill(); } }
  ctx.restore(); }
function drawDots(cx, cy, r, q, col) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.985, 0, 7); ctx.clip(); ctx.fillStyle = col;
  for (const d of DOT_BODY) { const v = qrot(q, d); if (v[2] <= 0.02) continue;
    const px = cx + v[0] * r, py = cy + v[1] * r, rad = Math.hypot(v[0], v[1]), ang = Math.atan2(v[1], v[0]), s = r * 0.2;
    ctx.globalAlpha = Math.min(1, 0.35 + v[2]); ctx.beginPath(); ctx.ellipse(px, py, s * Math.max(0.15, v[2]), s, ang, 0, 7); ctx.fill(); }
  ctx.restore(); }
// ---- 레일(나무틀) 위 초크 3개: 장식용. 한 번 정해지면 자리를 안 바꾸고 없어지지도 않음 ----
// 연습: 처음 한 번 무작위로 정해 이 기기에 저장 / 멀티: 경기 id로 정해 세 폰에서 같은 자리 (경기 내내 고정)
const CHALK_S = 0.04;
function makeChalks(rnd, n = 3) { const out = [], h = CHALK_S / 2, per = 2 * (L + W), lo = CUSH + h * 0.75, hi = RAIL - h * 0.55;   // 다이 쪽 끝 ~ 나무틀 바깥 끝까지
  const at = t => { t = ((t % per) + per) % per; const off = lo + (hi - lo) * rnd();
    if (t < L) return { x: t, y: -off }; if (t < L + W) return { x: L + off, y: t - L }; if (t < 2 * L + W) return { x: 2 * L + W - t, y: W + off }; return { x: -off, y: per - t }; };
  const first = rnd() * per;
  for (let i = 0; i < n; i++) { let c = null;
    for (let tries = 0; tries < 60 && !c; tries++) { const p = at(i && rnd() < 0.5 ? first + (rnd() - 0.5) * 0.3 : rnd() * per);   // 절반쯤은 첫 초크 근처에 옹기종기
      if (out.some(o => Math.hypot(o.x - p.x, o.y - p.y) < CHALK_S * 1.15)) continue;
      if (Math.hypot(p.x - L, p.y) < 0.4) continue;   /* v3.07 다이 방향 버튼이 있는 구석((L,0) 쪽) 주변 40cm 에는 초크를 안 둠 */ c = p; }
    if (c) { c.rot = rnd() * Math.PI * 2; c.wear = 0.15 + 0.7 * rnd(); c.sz = 0.92 + 0.12 * rnd(); c.dust = Array.from({ length: 4 + Math.floor(rnd() * 6) }, () => [(rnd() - 0.5) * 0.07, (rnd() - 0.5) * 0.07, 0.001 + 0.003 * rnd()]); out.push(c); } }
  return out; }
let chalks = makeChalks(Math.random, 1);   // 1인 연습: 초크는 늘 1개 (써도 안 없어짐), 자리는 들어올 때마다 랜덤
/* v3.42 나무틀 위 초크 자국: 칠수록 지저분해짐 (실제 당구장처럼 초크를 내려놓은 네모 자국·문지른 자국·가루, 사람이 자주 서는 몇 군데에 몰림)
   정도 0(새 다이) ~ 1(아주 지저분) = 친 샷 수 ÷ 200. 멀티 = 그 경기 샷 수(경기마다 새 다이, 경기 id 로 무늬가 같아 세 사람 화면이 똑같음) — match_app 이 window.TB_DIRT·TB_DIRT_SEED 를 정함
   혼자 연습·컴터와 1대1 = 이 폰에서 오늘 친 샷 수 (날짜가 바뀌면 청소돼서 깨끗) · 시뮬레이터·샷 분석기는 깨끗한 다이. 그림은 바뀔 때만 따로 그려 두고(캐시) 매 프레임엔 붙이기만 */
const DIRT_N = 200, DIRT_K = 'tb_dirt1';
/* v3.48 '오늘'이 아니라 '이번 판' 기준: 컴터와 1대1 = 지금 경기(새 경기면 깨끗한 다이), 1인 연습 = 이번에 연습 화면에 들어온 뒤부터. 소품 나타남·날아간 기록도 같은 기준 */
const DIRT_PK = 'P' + Date.now().toString(36);
const dirtDay = () => { try { if (window.tbGameKey) return String(window.tbGameKey()); } catch (e) {} return DIRT_PK; };
function dirtLocal() { try { const o = JSON.parse(localStorage.getItem(DIRT_K) || 'null'); return o && o.d === dirtDay() ? o.n || 0 : 0; } catch (e) { return 0; } }
/* v3.72 나무틀 소품·지저분함은 멀티와 컴터와 1대1 에서만 (연습·시뮬레이터·샷 분석기 등 다른 화면엔 없음) */
const tbDeco = () => !!(window.IS_MATCH || window.VS_MODE);
window.tbDirtShot = () => { if (!window.VS_MODE) return; try { localStorage.setItem(DIRT_K, JSON.stringify({ d: dirtDay(), n: dirtLocal() + 1 })); } catch (e) {} };
function dirtLevel() { if (!tbDeco()) return 0; if (window.IS_MATCH) return Math.max(0, Math.min(1, +window.TB_DIRT || 0)); return Math.min(1, dirtLocal() / DIRT_N); }
function dirtMake(seed) { let z = 20241225; for (const ch of String(seed || '')) z = Math.imul(z ^ ch.charCodeAt(0), 2654435761) | 0;
  const rnd = () => { z |= 0; z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const per = 2 * (L + W), at = u => { u = ((u % per) + per) % per; if (u < L) return [u, -1, 0]; u -= L; if (u < W) return [L, u, 1]; u -= W; if (u < L) return [L - u, W, 2]; u -= L; return [-1, W - u, 3]; };
  const hot = Array.from({ length: 9 }, () => rnd() * per), out = [];
  for (let i = 0; i < 520; i++) { const u = rnd() < 0.72 ? hot[Math.floor(rnd() * hot.length)] + (rnd() + rnd() + rnd() - 1.5) * 0.35 : rnd() * per, [ex, ey, side] = at(u);
    const d = CUSH + 0.006 + rnd() * (RAIL - CUSH - 0.016), x = side === 0 ? ex : side === 1 ? L + d : side === 2 ? ex : -d, y = side === 0 ? -d : side === 1 ? ey : side === 2 ? W + d : ey;
    const r = rnd(), kind = r < 0.13 ? 'cube' : r < 0.25 ? 'smear' : r < 0.5 ? 'dust' : r < 0.62 ? 'palm' : r < 0.78 ? 'swipe' : 'finger';   /* v3.47 손바닥·쓸어낸 자국·손가락 끝 자국 추가 */
    const inA = [Math.PI / 2, Math.PI, -Math.PI / 2, 0][side], alongA = side % 2 ? Math.PI / 2 : 0;   // 손가락은 다이 안쪽을 향함 · 쓸어낸 자국은 레일 따라
    out.push({ x, y, kind, side, t: Math.pow(rnd(), 0.8), rot: kind === 'palm' || kind === 'finger' ? inA + (rnd() - 0.5) * 0.9 : kind === 'swipe' ? alongA + (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.35 : rnd() * 6.28, lr: rnd() < 0.5 ? 1 : -1, len: 0.06 + rnd() * 0.1, s: 0.6 + rnd() * 0.7, a: 0.35 + rnd() * 0.5, n: 3 + Math.floor(rnd() * 6), j: Array.from({ length: 8 }, () => [rnd() - 0.5, rnd() - 0.5, rnd()]) }); }
  /* 다이 바닥(천) 손자국: 브리지 손을 짚는 자리 = 쿠션에서 40cm 안쪽에 많음. 아주 희미하게 */
  const cl = []; for (let i = 0; i < 38; i++) { const side = Math.floor(rnd() * 4), d = 0.05 + Math.pow(rnd(), 1.6) * 0.42, along = rnd();
    const x = side === 0 ? along * L : side === 1 ? L - d : side === 2 ? along * L : d, y = side === 0 ? d : side === 1 ? along * W : side === 2 ? W - d : along * W;
    cl.push({ x, y, kind: rnd() < 0.7 ? 'palm' : 'swipe', t: Math.pow(rnd(), 0.9), rot: [-Math.PI / 2, Math.PI, Math.PI / 2, 0][side] + (rnd() - 0.5) * 1.6 + Math.PI, lr: rnd() < 0.5 ? 1 : -1, s: 0.85 + rnd() * 0.3, a: 0.5 + rnd() * 0.5, len: 0.08 + rnd() * 0.12, part: 0.55 + rnd() * 0.45, j: Array.from({ length: 8 }, () => [rnd() - 0.5, rnd() - 0.5, rnd()]) }); }
  out.cloth = cl; return out; }
/* 손 모양 도장 (손가락이 +x 쪽): 미리 한 장 그려 두고 찍음. full = 손바닥 전체, bridge = 브리지 손(손바닥 아래 두덩·손끝·엄지 옆만 닿음) */
const handSprC = {};
function handSpr(col, v) { const key = col + v; if (handSprC[key]) return handSprC[key]; const N = 256, K = 1100, m = document.createElement('canvas'); m.width = m.height = N;
  const t = document.createElement('canvas'); t.width = t.height = N; const g = t.getContext('2d'); g.translate(N / 2, N / 2); g.scale(K, K); g.fillStyle = `rgb(${col})`;
  const F = [[0.026, 0.075, 0.0088, 0.2], [0.008, 0.085, 0.0092, 0.05], [-0.011, 0.079, 0.0088, -0.1], [-0.028, 0.06, 0.0076, -0.28]];   // 검지·중지·약지·새끼: 뿌리 y, 길이, 반폭, 벌어진 각
  const tips = () => F.map(([fy, fl, fw, a]) => [0.022 + Math.cos(a) * fl * 0.92, fy + Math.sin(a) * fl * 0.92, fw * 1.05]);
  if (v === 'full') { g.globalAlpha = 0.5; g.beginPath(); g.ellipse(-0.016, 0, 0.047, 0.043, 0, 0, 7);
    F.forEach(([fy, fl, fw, a]) => { const cx = 0.022 + Math.cos(a) * fl / 2, cy = fy + Math.sin(a) * fl / 2; g.moveTo(cx + fl / 2, cy); g.ellipse(cx, cy, fl / 2, fw, a, 0, 7); });
    g.moveTo(0.04, 0.05); g.ellipse(0.006, 0.05, 0.031, 0.012, 0.72, 0, 7); g.fill(); }   // 한 경로로 채워 겹친 곳이 진해지지 않게
  g.globalAlpha = v === 'full' ? 0.4 : 0.75; g.beginPath(); tips().forEach(([x, y, r]) => { g.moveTo(x + r * 1.5, y); g.ellipse(x, y, r * 1.5, r * 1.15, 0, 0, 7); });
  g.moveTo(-0.03, 0.017); g.ellipse(-0.05, 0.017, 0.024, 0.027, 0.3, 0, 7); g.moveTo(-0.025, -0.022); g.ellipse(-0.045, -0.022, 0.02, 0.019, 0, 0, 7); g.moveTo(0.034, 0.064); g.ellipse(0.024, 0.064, 0.011, 0.009, 0.7, 0, 7); g.fill();   // 손끝·손바닥 두덩·엄지 끝 (힘이 실리는 곳)
  const mc = m.getContext('2d'); mc.filter = 'blur(2.2px)'; mc.drawImage(t, 0, 0); return handSprC[key] = m; }
function dirtHand(c, m, col, A, v) { const k = Math.max(0.85, Math.min(1.12, m.s || 1)), lr = m.lr || 1, h = 128 / 1100; c.scale(k, k * lr); c.globalAlpha = Math.min(1, A); c.drawImage(handSpr(col, v || 'full'), -h, -h, 2 * h, 2 * h); c.globalAlpha = 1; }
/* 손으로 쓸어낸 흔적: 손가락 서너 줄이 나란히 끌린 자국 + 끝에 밀려 쌓인 가루 */
function dirtSwipe(c, m, col, A) { const len = m.len || 0.1, n = 3 + ((m.n || 4) % 2);
  for (let f = 0; f < n; f++) { const y = (f - (n - 1) / 2) * 0.011 + (m.j[f] ? m.j[f][0] * 0.003 : 0), l = len * (0.8 + (m.j[f] ? m.j[f][2] : 0.5) * 0.25), g = c.createLinearGradient(-l / 2, 0, l / 2, 0);
    g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.25, `rgba(${col},${(A * 0.3).toFixed(3)})`); g.addColorStop(0.85, `rgba(${col},${(A * 0.5).toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`);
    c.strokeStyle = g; c.lineWidth = 0.0055; c.lineCap = 'round'; c.beginPath(); c.moveTo(-l / 2, y); c.quadraticCurveTo(0, y + (m.j[f] ? m.j[f][1] * 0.006 : 0), l / 2, y + (m.j[f] ? m.j[f][1] * 0.004 : 0)); c.stroke(); }
  c.fillStyle = `rgba(${col},${(A * 0.7).toFixed(3)})`; for (let k = 0; k < 8; k++) { const q = m.j[k] || [0, 0, 0.5]; c.beginPath(); c.arc(len / 2 + 0.004 + q[2] * 0.008, q[0] * 0.03, 0.0012 + q[2] * 0.002, 0, 7); c.fill(); } }
let dirtSet = null, dirtSeed = null, dirtCv = null, dirtKey = '';
function drawDirt() { const lv = Math.round(dirtLevel() * 200) / 200; if (lv <= 0) return; const seed = window.IS_MATCH ? String(window.TB_DIRT_SEED || '') : dirtDay();   /* 판마다 자국 자리도 새로 */
  if (seed !== dirtSeed || !dirtSet) { dirtSeed = seed; dirtSet = dirtMake(seed); dirtKey = ''; }
  const T = ctx.getTransform(), key = [cv.width, cv.height, T.a, T.b, T.c, T.d, T.e, T.f].map(v => Math.round(v * 1000)).join(',') + '|' + lv + '|' + seed;
  if (key !== dirtKey) { dirtKey = key; if (!dirtCv) dirtCv = document.createElement('canvas'); dirtCv.width = cv.width; dirtCv.height = cv.height; const c = dirtCv.getContext('2d'); c.setTransform(T);
    c.beginPath(); c.rect(-RAIL, -RAIL, L + 2 * RAIL, W + 2 * RAIL); c.rect(-CUSH, -CUSH, L + 2 * CUSH, W + 2 * CUSH); c.clip('evenodd');   // 나무틀 띠 안에만
    for (const m of dirtSet) { if (m.t > lv) continue; const A = m.a * Math.min(1, (lv - m.t) / 0.15);
      c.save(); c.translate(m.x, m.y); c.rotate(m.rot);
      if (m.kind === 'cube') { const h = 0.011 * m.s; c.fillStyle = `rgba(70,145,255,${(A * 0.5).toFixed(3)})`; c.fillRect(-h, -h, 2 * h, 2 * h);   // 초크를 내려놓은 네모 자국
        c.strokeStyle = `rgba(120,180,255,${(A * 0.75).toFixed(3)})`; c.lineWidth = 0.0018; c.strokeRect(-h, -h, 2 * h, 2 * h); }
      else if (m.kind === 'smear') { const g = c.createLinearGradient(-0.03 * m.s, 0, 0.03 * m.s, 0); g.addColorStop(0, 'rgba(80,150,255,0)'); g.addColorStop(0.5, `rgba(80,150,255,${(A * 0.42).toFixed(3)})`); g.addColorStop(1, 'rgba(80,150,255,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 0.032 * m.s, 0.006 * m.s, 0, 0, 7); c.fill(); }   // 손으로 문질러 번진 자국
      else if (m.kind === 'palm') dirtHand(c, m, '95,160,255', A * 0.75);   // 초크 묻은 손바닥을 짚은 자국 (나무틀 폭이 좁아 일부만 보이기도)
      else if (m.kind === 'swipe') dirtSwipe(c, m, '105,165,255', A * 0.85);
      else if (m.kind === 'finger') { for (let k = 0; k < 4; k++) { const q = m.j[k]; c.fillStyle = `rgba(90,155,255,${(A * 0.45 * (0.6 + q[2] * 0.4)).toFixed(3)})`; c.beginPath(); c.ellipse(0.012 + k * 0.002, (k - 1.5) * 0.0105 + q[0] * 0.003, 0.0075, 0.0055, 0, 0, 7); c.fill(); } }   // 손끝만 톡톡
      else { c.fillStyle = `rgba(130,185,255,${(A * 0.8).toFixed(3)})`; for (let k = 0; k < m.n; k++) { const q = m.j[k]; c.beginPath(); c.arc(q[0] * 0.02, q[1] * 0.02, 0.0012 + q[2] * 0.0022, 0, 7); c.fill(); } }   // 흩어진 가루
      c.restore(); } }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dirtCv, 0, 0); ctx.restore(); }
let dirtClCv = null, dirtClKey = '';
function drawDirtCloth() { const lv = Math.round(dirtLevel() * 200) / 200; if (lv <= 0 || !dirtSet || !dirtSet.cloth) return;   /* v3.47 다이 바닥의 희미한 손자국 (손 기름은 살짝 어둡게, 묻은 초크는 살짝 푸르게) */
  const T = ctx.getTransform(), key = dirtKey + '|' + themeIdx;
  if (key !== dirtClKey) { dirtClKey = key; if (!dirtClCv) dirtClCv = document.createElement('canvas'); dirtClCv.width = cv.width; dirtClCv.height = cv.height; const c = dirtClCv.getContext('2d'); c.setTransform(T);
    c.beginPath(); c.rect(0, 0, L, W); c.clip();
    for (const m of dirtSet.cloth) { if (m.t > lv) continue; const A = m.a * Math.min(1, (lv - m.t) / 0.15); c.save(); c.translate(m.x, m.y); c.rotate(m.rot);
      if (m.kind === 'palm') { const v = m.part < 0.8 ? 'bridge' : 'full'; c.save(); dirtHand(c, m, '0,0,0', A * 0.12, v); c.restore(); dirtHand(c, m, '130,180,255', A * 0.1, v); } else dirtSwipe(c, m, '150,190,255', A * 0.1);
      c.restore(); } }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dirtClCv, 0, 0); ctx.restore(); }
/* v3.43 나무틀 위 소품 (실제 당구장처럼 커피·녹차·담배곽·피우던 담배·먹던 짜장면·탕수육을 올려 둠)
   · 다이아(포인트) 사이 빈 칸에만 놓음 → 다이아·숫자를 가리지 않음. 크기는 나무틀 폭 안에 들어가게
   · 나타났다 사라지는 건 샷 수 기준 무작위 구간(소품마다 따로, 없다가 6~45샷 뒤 나타나 5~34샷 머묾). 멀티 = 그 경기 샷 수·경기 id (세 사람 화면이 같음), 연습·컴터와 1대1 = 오늘 이 폰에서 친 샷 수
   · 담배 연기가 바람 따라 휘날림, 짜장면·커피·녹차는 김이 모락모락 (다이 위에 덧그린 투명 캔버스에서 초당 30번 — 다이 그림은 그대로)
   · 수구가 소품 앞 쿠션(소품 자리 ±16cm)에 닿으면 '띠용' 소리와 함께 소품이 다이 가운데로 떠오르며 다이를 꽉 채울 만큼 커지다 사라짐(v3.76). 그 샷이 득점이면 멀티·컴터와 1대1에서 [스미마셍 쿠폰] (match_app / vs_app 이 발행)
   · 시뮬레이터·샷 분석기는 소품 없음 */
/* v3.74 쿠폰은 같은 종류 10장까지 (서버가 아직 안 쓴 쿠폰을 사람별·종류별로 셈 → 10장이면 더 안 줌). 화면은 미리 받아 둔 개수로 '이미 10장'을 알려 줌 */
window.CPN = (() => { const NM = { kkae: '깻잎쿠폰', hak: '핥았다 쿠폰' }, SMI = { coffee: '커피', tea: '녹차', pack: '담배곽', cig: '담배', jjajang: '짜장면', tang: '탕수육' }; let cnt = null;
  const key = (kind, item) => kind === 'smi' ? '스미마셍 쿠폰 · ' + (SMI[item] || '') : NM[kind] || '';
  return { MAX: 10, key, set(c) { if (c) cnt = c; }, n(who, kind, item) { return cnt && cnt[who] ? cnt[who][key(kind, item)] || 0 : 0; },
    full(who, kind, item) { return this.n(who, kind, item) >= 10; }, msg(kind, item) { return '🎟 ' + key(kind, item) + ' 10장을 이미 다 모았어요 — 더는 받을 수 없어요 (10장 = 청년회 5천원 공제)'; },
    bump(who, kind, item) { if (!cnt) cnt = { 0: {}, 1: {}, 2: {} }; const c = cnt[who] = cnt[who] || {}, k = key(kind, item); c[k] = (c[k] || 0) + 1; } }; })();
const TBP = (() => {
  const KIND = ['coffee', 'tea', 'pack', 'cig', 'jjajang'],   /* v3.45 탕수육 뺌 (그림 코드는 남겨 둠) */ NAME = { coffee: '☕ 커피', tea: '🍵 녹차', pack: '🚬 담배곽', cig: '🚬 담배', jjajang: '🍜 짜장면', tang: '🍖 탕수육' };
  const dm = CUSH + (RAIL - CUSH) / 2, ZONE = 0.16, SLOTS = [];
  for (let i = 0; i < 8; i++) SLOTS.push({ x: (i + 0.5) * DL, y: -dm, s: 0 }, { x: (i + 0.5) * DL, y: W + dm, s: 2 });
  for (let j = 0; j < 4; j++) SLOTS.push({ x: L + dm, y: (j + 0.5) * DW, s: 1 }, { x: -dm, y: (j + 0.5) * DW, s: 3 });   // s: 0 아래 장쿠션 · 1 오른쪽 · 2 위 · 3 왼쪽
  const OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const hash = t => { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const rng = sd => { let z = sd | 0; return () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const wc = {};
  /* v3.48 샷마다 무작위 (경기가 길어진다고 늘거나 줄지 않음): 놓여 있으면 다음 샷에 14% 치움·12% 다른 자리로 옮김, 없으면 16% 새로 올려놓음. 처음부터 45%는 놓여 있음
     → 소품마다 평균 4샷쯤 머물고 6샷쯤 비어 있음 (동시에 보통 2개 안팎). 바뀌는 건 샷과 샷 사이에서만 */
  function wins(seed, k) { const key = seed + '|' + k; if (wc[key]) return wc[key]; const r = rng(hash(key)), out = []; let on = r() < 0.27, a = 0;   /* v3.75 출현 빈도 절반 (예전 0.45) */
    const put = (a0, b0) => out.push({ a: a0, b: b0, slot: Math.floor(r() * SLOTS.length), jx: (r() - 0.5) * 0.12, rot: r() * 6.283, col: Math.floor(r() * 6), id: k + a0 });
    for (let n = 1; n <= 3000; n++) { const x = r(); if (on) { if (x < 0.26) { put(a, n); on = x >= 0.14; a = n; } } else if (x < 0.051) { on = true; a = n; } }   /* v3.75 나타날 확률 0.16 → 0.051: 놓여 있는 시간 비율 53% → 27% (머무는 길이는 그대로) */
    if (on) put(a, 1e9); return wc[key] = out; }
  function present(seed, n, knocked) { const used = new Set(), out = [];
    for (const k of KIND) { const w = wins(seed, k).find(v => v.a <= n && n < v.b); if (!w) continue; let s = w.slot; while (used.has(s)) s = (s + 1) % SLOTS.length; used.add(s); if (knocked.has(w.id)) continue;   /* 날아간 것도 자리는 차지한 셈 → 남은 소품이 옮겨 다니지 않음 */
      const S = SLOTS[s], along = S.s % 2 === 0; const oo = k === 'jjajang' ? 0.01 : 0;   /* v3.73 큰 짜장면 그릇은 1cm 바깥쪽으로 (안쪽 끝이 쿠션 고무에 안 걸리게, 바깥은 나무틀 밖으로 살짝 걸침) */
      out.push({ kind: k, id: w.id, x: S.x + (along ? w.jx : 0) + OUT[S.s][0] * oo, y: S.y + (along ? 0 : w.jx * 0.8) + OUT[S.s][1] * oo, s: S.s, rot: w.rot, col: w.col }); }
    return out; }
  const LK = 'tb_props_k1', localKnock = () => { try { const o = JSON.parse(localStorage.getItem(LK) || 'null'); return new Set(o && o.d === dirtDay() ? o.ids : []); } catch (e) { return new Set(); } };
  const saveKnock = id => { try { const s = localKnock(); s.add(id); localStorage.setItem(LK, JSON.stringify({ d: dirtDay(), ids: [...s] })); } catch (e) {} };
  function src() { if (!tbDeco() || window.SIM_MODE || window.ANA_MODE || window.KK_DEMO) return null; if (window.IS_MATCH) return window.tbPropSrc ? window.tbPropSrc() : null;
    return { seed: 'L' + dirtDay(), n: dirtLocal(), knocked: localKnock() }; }
  let cur = [], curKey = '', gone = new Set(); const fly = new Map();
  /* v3.45 소품은 샷 단위로만 바뀜: 샷을 누른 순간부터 그 샷 재생이 끝날 때까지는 지금 놓인 그대로 (새로 나타나거나·사라지거나·자리를 옮기지 않음). 바뀌는 건 샷과 샷 사이 */
  let hold = false, holdT = 0;
  function refresh() { if (play || (hold && performance.now() - holdT < 15000)) return; hold = false; const s = src(); if (!s) { cur = []; curKey = ''; return; } const key = s.seed + '|' + s.n + '|' + [...s.knocked].join(','); if (key === curKey) return; curKey = key; gone = new Set(); cur = present(s.seed, s.n, s.knocked); }
  /* ---- 소리: 띠용 (삼각파가 위로 휘었다가 떨리며 내려옴) ---- */
  function boing() { if (!st.sound) return; const C = audioInit(); if (!C || !AU.dry) return; if (C.state === 'suspended') C.resume();
    const t = C.currentTime + 0.01, o = C.createOscillator(), g = C.createGain(), lf = C.createOscillator(), lg = C.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(460, t + 0.16); o.frequency.exponentialRampToValueAtTime(240, t + 0.75);
    lf.frequency.setValueAtTime(17, t); lf.frequency.linearRampToValueAtTime(8, t + 0.75); lg.gain.setValueAtTime(80, t); lg.gain.exponentialRampToValueAtTime(6, t + 0.75); lf.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42, t + 0.015); g.gain.setValueAtTime(0.42, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85); o.connect(g); g.connect(AU.dry);
    o.start(t); lf.start(t); o.stop(t + 0.88); lf.stop(t + 0.88); }
  /* ---- 수구가 소품 앞 쿠션에 닿았는지 (재생 중 그 순간) ---- */
  function hit(res, e) { refresh(); if (!cur.length) return; const f = frameAtT(res, e.t), bx = f[0], by = f[1]; let side = 0, dmin = 9;
    [[0, by], [1, L - bx], [2, W - by], [3, bx]].forEach(([k, d]) => { if (d < dmin) { dmin = d; side = k; } });
    for (const it of cur) { if (it.s !== side || gone.has(it.id) || fly.has(it.id)) continue; const a = side % 2 === 0 ? Math.abs(bx - it.x) : Math.abs(by - it.y); if (a > ZONE) continue;
      fly.set(it.id, { it, t0: performance.now(), sp: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2), sd: (Math.random() - 0.5) * 0.5 }); boing();
      if (!res._played && res.byShoot) { (res.tbTaken = res.tbTaken || []).push({ kind: it.kind, id: it.id, name: NAME[it.kind] }); if (!window.IS_MATCH) saveKnock(it.id); } } }
  /* ---- 그리기 (물리 좌표, 위에서 내려다본 모습) ---- */
  const PACK = [['#c8202a', '#f4f2ec'], ['#1d3f8f', '#f4f2ec'], ['#2f8a4a', '#eef3ea'], ['#e0b020', '#2a2a2a'], ['#7a3fa0', '#f2eef6'], ['#111418', '#d8b45a']];
  /* v3.78 소품 그림 = 카툰(B안): 굵은 테두리 + 두 톤 명암 + 반짝 하이라이트 (띠용 때 다이 가득 커져도 또렷하게). 짜장면은 디테일 더: 뇌문 테두리·면발·건더기·오이채·깨·젓가락 결 */
  const TAU = Math.PI * 2, OUTC = '#1b1208', rnd = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9E3779B9 | 0; return ((s >>> 0) % 100000) / 100000; };
  const heart = (c, x, y, s) => { c.beginPath(); c.moveTo(x, y - s * 0.55); c.bezierCurveTo(x + s * 1.1, y + s * 0.2, x + s * 0.5, y + s, x, y + s * 0.45); c.bezierCurveTo(x - s * 0.5, y + s, x - s * 1.1, y + s * 0.2, x, y - s * 0.55); };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
  function item(c, it) { const k = it.kind, lw = 0.0016, st = (w) => { c.strokeStyle = OUTC; c.lineWidth = w || lw; c.lineJoin = 'round'; c.stroke(); },
      disk = (r, f, x, y) => { c.fillStyle = f; c.beginPath(); c.arc(x || 0, y || 0, r, 0, TAU); c.fill(); st(); },
      gloss = (x, y, rx, ry, a, al) => { c.fillStyle = `rgba(255,255,255,${al || 0.85})`; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); },
      sh = f => { c.save(); c.translate(0.003, -0.004); c.fillStyle = 'rgba(0,0,0,.35)'; f(); c.restore(); };
    if (k === 'coffee' || k === 'tea') { const r = 0.03; sh(() => { c.beginPath(); c.arc(0, 0, r * 1.05, 0, TAU); c.fill(); });
      c.save(); c.rotate(-0.55); c.fillStyle = '#fff'; rr(c, r * 0.85, -r * 0.18, r * 0.55, r * 0.36, r * 0.18); c.fill(); st(); c.restore();
      disk(r, '#ffffff'); c.fillStyle = '#e2dccf'; c.beginPath(); c.arc(0, 0, r, 0.6, 2.6); c.arc(0, 0, r * 0.86, 2.6, 0.6, true); c.fill();
      disk(r * 0.8, k === 'coffee' ? '#5a3418' : '#9fbf45');
      c.fillStyle = k === 'coffee' ? '#7a4a24' : '#c3dc6a'; c.beginPath(); c.arc(-r * 0.08, r * 0.08, r * 0.6, 0, TAU); c.fill();
      if (k === 'coffee') { c.fillStyle = '#f3e2c2'; heart(c, 0, -r * 0.05, r * 0.36); c.fill(); st(lw * 0.6); c.strokeStyle = '#d62f2f'; c.lineWidth = 0.0035; c.beginPath(); c.arc(0, 0, r * 0.93, 0.3, 2.2); c.stroke(); }
      else { c.save(); c.translate(r * 0.15, -r * 0.1); c.rotate(0.5); c.fillStyle = '#e8d29a'; rr(c, -r * 0.28, -r * 0.2, r * 0.56, r * 0.4, r * 0.05); c.fill(); st(); c.restore();
        c.strokeStyle = OUTC; c.lineWidth = lw * 0.5; c.beginPath(); c.moveTo(r * 0.2, -r * 0.05); c.quadraticCurveTo(r * 0.7, r * 0.3, r * 1.05, r * 0.1); c.stroke(); c.fillStyle = '#3fae5c'; rr(c, r * 1.0, 0, 0.012, 0.009, 0.002); c.fill(); st(); }
      gloss(-r * 0.42, r * 0.42, r * 0.16, r * 0.07, -0.7); gloss(-r * 0.62, r * 0.18, r * 0.05, r * 0.04, 0); return; }
    if (k === 'pack') { const w = 0.042, h = 0.066, lh = 0.014, y0 = -h / 2; c.rotate(Math.PI / 2);   /* v3.80 뚜껑 열린 담배곽 + 두 개비 삐져나옴 (흰 몸통·남색 띠·은색 줄 — 한글 '디스플러스') */
      const tx = (s, x, y, px, wt, col) => { c.save(); c.translate(x, y); c.scale(0.0001, -0.0001); c.font = `${wt} ${px * 10000}px "IBM Plex Sans KR",sans-serif`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); };
      sh(() => { rr(c, -w / 2, y0 - lh, w, h + lh, 0.003); c.fill(); });
      c.fillStyle = '#e4e7ea'; rr(c, -w / 2, y0 - lh, w, lh + 0.002, 0.003); c.fill(); st();   /* 젖혀진 뚜껑 안쪽 (회색 판지) */
      c.fillStyle = '#cfd4da'; c.fillRect(-w / 2 + 0.002, y0 - lh * 0.5, w - 0.004, lh * 0.3); c.strokeStyle = '#1f3a78'; c.lineWidth = 0.0009; c.beginPath(); c.moveTo(-w / 2 + 0.0015, y0 - lh + 0.0012); c.lineTo(w / 2 - 0.0015, y0 - lh + 0.0012); c.stroke();   /* 안쪽 접힌 날개 + 뚜껑 앞면 테두리(남색) */
      c.fillStyle = '#ffffff'; rr(c, -w / 2, y0, w, h, 0.003); c.fill(); st();   /* 몸통 앞면 (흰색) */
      c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(w * 0.3, y0 + 0.001, w * 0.19, h - 0.002);   /* 옆 그늘 */
      c.fillStyle = '#c3c8ce'; c.fillRect(-w / 2 + lw / 2, y0 + lw / 2, w - lw, h * 0.13);   /* 열린 입구: 은박 */
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-w * 0.4, y0 + h * 0.03, w * 0.5, h * 0.025);
      for (let q = 0; q < 5; q++) { if (q === 1 || q === 3) continue; const fx = -w * 0.34 + q * w * 0.17; c.fillStyle = '#f6f1e2'; c.beginPath(); c.arc(fx, y0 + h * 0.075, w * 0.07, 0, TAU); c.fill(); st(lw * 0.5); }   /* 안에 남은 필터 끝 */
      c.strokeStyle = OUTC; c.lineWidth = lw; c.beginPath(); c.moveTo(-w / 2, y0 + h * 0.14); c.lineTo(w / 2, y0 + h * 0.14); c.stroke();   /* 입구 경계 */
      c.fillStyle = '#9aa3ad'; c.fillRect(-w / 2 + lw / 2, y0 + h * 0.33, w - lw, 0.0012); c.fillRect(-w / 2 + lw / 2, y0 + h * 0.67, w - lw, 0.0012);   /* 은색 줄 */
      c.fillStyle = '#1f3a78'; c.fillRect(-w / 2 + lw / 2, y0 + h * 0.36, w - lw, h * 0.28); c.fillStyle = '#2f5aa8'; c.fillRect(-w / 2 + lw / 2, y0 + h * 0.36, w - lw, h * 0.05);   /* 남색 띠 */
      tx('디스플러스', 0, y0 + h * 0.5, 0.0074, 900, '#ffffff');
      c.fillStyle = '#1f3a78'; c.beginPath(); c.arc(0, y0 + h * 0.235, w * 0.07, 0, TAU); c.fill(); tx('+', 0, y0 + h * 0.235, 0.0075, 900, '#ffffff');   /* 위쪽 작은 + 엠블럼 */
      c.fillStyle = '#e9ecef'; c.fillRect(-w / 2 + lw / 2, y0 + h * 0.76, w - lw, h * 0.24 - lw / 2); c.fillStyle = '#7d8590'; for (let q = 0; q < 3; q++) c.fillRect(-w * 0.36, y0 + h * (0.81 + q * 0.055), w * (q === 2 ? 0.45 : 0.72), 0.0011);   /* 아래 경고문 칸 */
      c.strokeStyle = OUTC; c.lineWidth = lw; rr(c, -w / 2, y0, w, h, 0.003); c.stroke();
      const cig = (x, len, a) => { c.save(); c.translate(x, y0 + h * 0.08); c.rotate(a); const d = 0.0058;   /* 삐져나온 개비: 곽 입구에서 뚜껑 쪽으로 (필터가 바깥) */
        sh(() => { rr(c, -d / 2, -len, d, len, d / 2); c.fill(); });
        c.fillStyle = '#ffffff'; c.fillRect(-d / 2, -len * 0.55, d, len * 0.55); c.fillStyle = '#ecd6a4'; rr(c, -d / 2, -len, d, len * 0.45, d * 0.3); c.fill();
        c.fillStyle = '#c8962e'; c.fillRect(-d / 2, -len * 0.56, d, len * 0.03); c.strokeStyle = OUTC; c.lineWidth = lw * 0.8; rr(c, -d / 2, -len, d, len, d * 0.3); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(-d * 0.3, -len * 0.95, d * 0.18, len * 0.85); c.restore(); };
      cig(-w * 0.17, 0.028, -0.06); cig(w * 0.17, 0.02, 0.05);
      gloss(-w * 0.3, y0 + h * 0.3, w * 0.05, h * 0.03, 0); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-w * 0.44, y0 + h * 0.2, w * 0.05, h * 0.5); return; }
    if (k === 'cig') { const len = 0.07, d = 0.0072, x0 = -len / 2; c.rotate(0.25); sh(() => { rr(c, x0, -d / 2, len * 0.95, d, d / 2); c.fill(); });
      c.fillStyle = '#f0a040'; rr(c, x0, -d / 2, len * 0.3, d, d * 0.3); c.fill(); st(); c.fillStyle = '#c87a28'; c.fillRect(x0 + 0.002, d * 0.05, len * 0.3 - 0.003, d * 0.4);
      c.fillStyle = '#ffffff'; c.fillRect(x0 + len * 0.3, -d / 2, len * 0.5, d); c.strokeStyle = OUTC; c.lineWidth = lw; c.strokeRect(x0 + len * 0.3, -d / 2, len * 0.5, d); c.fillStyle = '#dad6cc'; c.fillRect(x0 + len * 0.3 + lw / 2, d * 0.12, len * 0.5 - lw, d * 0.36);
      c.fillStyle = '#8f8d88'; c.beginPath(); c.moveTo(x0 + len * 0.8, -d / 2); c.lineTo(x0 + len * 0.95, -d * 0.4); c.lineTo(x0 + len * 0.95, d * 0.4); c.lineTo(x0 + len * 0.8, d / 2); c.closePath(); c.fill(); st();
      const fl = 0.75 + 0.25 * Math.sin(performance.now() / 180), g = c.createRadialGradient(x0 + len * 0.95, 0, 0, x0 + len * 0.95, 0, d * 1.6); g.addColorStop(0, '#fff7b0'); g.addColorStop(0.35, `rgba(255,122,32,${fl})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x0 + len * 0.95, 0, d * 1.6, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(x0 + len * 0.34, -d * 0.36, len * 0.3, d * 0.16); return; }
    if (k === 'jjajang') { const r = 0.05, R = rnd(9); sh(() => { c.beginPath(); c.arc(0, 0, r * 1.02, 0, TAU); c.fill(); }); disk(r, '#ffffff');   /* v3.79 각진 데 없이 전부 둥글게 + 꼬불꼬불 면발 */
      c.fillStyle = '#e3ddd1'; c.beginPath(); c.arc(0, 0, r, 0.4, 2.8); c.arc(0, 0, r * 0.82, 2.8, 0.4, true); c.fill();
      c.strokeStyle = '#d62f2f'; c.lineWidth = 0.0012; c.beginPath(); for (let q = 0; q <= 240; q++) { const a = q / 240 * TAU, rq = r * (0.905 + 0.028 * Math.sin(a * 22)); c.lineTo(Math.cos(a) * rq, Math.sin(a) * rq); } c.stroke();   /* 빨간 물결 테두리 */
      c.lineWidth = 0.0009; c.beginPath(); c.arc(0, 0, r * 0.965, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.845, 0, TAU); c.stroke();
      c.fillStyle = '#d62f2f'; for (let q = 0; q < 22; q++) { const a = (q + 0.5) / 22 * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 0.905, Math.sin(a) * r * 0.905, 0.0006, 0, TAU); c.fill(); }
      disk(r * 0.8, '#e9c25c'); c.save(); c.beginPath(); c.arc(0, 0, r * 0.79, 0, TAU); c.clip(); c.lineCap = 'round'; c.lineJoin = 'round';
      const strand = (cx, cy, rq, a0, span, amp, fr, ph) => { c.beginPath(); for (let q = 0; q <= 40; q++) { const a = a0 + span * q / 40, w = rq + amp * Math.sin(fr * a + ph); c.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w); } };
      const nd = []; for (let q = 0; q < 34; q++) nd.push([(R() - 0.5) * r * 0.3, (R() - 0.5) * r * 0.3, r * (0.22 + R() * 0.55), R() * TAU, 1.3 + R() * 1.6, r * (0.02 + R() * 0.025), 7 + R() * 6, R() * 6]);
      for (const n of nd) { strand(...n); c.strokeStyle = '#a06a1c'; c.lineWidth = 0.0038; c.stroke(); }   /* 면발: 진한 테두리 → 노란 속 → 윤기 한 줄 */
      for (const n of nd) { strand(...n); c.strokeStyle = '#f6d982'; c.lineWidth = 0.0025; c.stroke(); }
      for (const n of nd) { strand(n[0] - 0.0004, n[1] + 0.0004, n[2], n[3], n[4] * 0.7, n[5], n[6], n[7]); c.strokeStyle = 'rgba(255,248,215,.75)'; c.lineWidth = 0.0007; c.stroke(); }
      c.restore();
      const blob = (cx, cy, rq, n, j, seed) => { const RR = rnd(seed), P = []; for (let q = 0; q < n; q++) { const a = q / n * TAU, w = rq * (1 + (RR() - 0.5) * j); P.push([cx + Math.cos(a) * w, cy + Math.sin(a) * w]); }
        c.beginPath(); for (let q = 0; q <= n; q++) { const p = P[q % n], p2 = P[(q + 1) % n], mx = (p[0] + p2[0]) / 2, my = (p[1] + p2[1]) / 2; if (!q) c.moveTo(mx, my); else c.quadraticCurveTo(p[0], p[1], mx, my); } c.closePath(); };
      blob(r * 0.02, -r * 0.01, r * 0.5, 12, 0.32, 4); c.fillStyle = '#34200e'; c.fill(); st();   /* 짜장 소스: 매끈한 곡선 덩어리 */
      blob(-r * 0.08, r * 0.07, r * 0.3, 9, 0.3, 8); c.fillStyle = '#4e2e16'; c.fill();
      c.save(); blob(r * 0.02, -r * 0.01, r * 0.48, 12, 0.32, 4); c.clip(); c.lineCap = 'round';   /* 소스 묻은 면발 */
      for (let q = 0; q < 9; q++) { const n = [(R() - 0.5) * r * 0.2, (R() - 0.5) * r * 0.2, r * (0.15 + R() * 0.3), R() * TAU, 1 + R() * 1.4, r * 0.02, 8 + R() * 4, R() * 6]; strand(...n); c.strokeStyle = '#26160a'; c.lineWidth = 0.0034; c.stroke(); strand(...n); c.strokeStyle = '#6a4020'; c.lineWidth = 0.0019; c.stroke(); }
      c.restore();
      const bit = (x, y, s, f, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = f; c.beginPath(); c.ellipse(0, 0, s, s * 0.72, 0, 0, TAU); c.fill(); st(lw * 0.5); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-s * 0.3, s * 0.25, s * 0.32, s * 0.16, -0.4, 0, TAU); c.fill(); c.restore(); };
      for (let q = 0; q < 7; q++) { const a = q * 0.9 + 0.2, d0 = r * (0.18 + (q % 3) * 0.08); bit(Math.cos(a) * d0, Math.sin(a) * d0, r * 0.05, '#8a5428', a); }   /* 돼지고기 */
      for (let q = 0; q < 4; q++) { const a = q * 1.6 + 0.8, d0 = r * 0.3; bit(Math.cos(a) * d0, Math.sin(a) * d0, r * 0.042, '#f2e8cf', a); }   /* 양파 */
      for (let q = 0; q < 3; q++) { const a = q * 2.1 + 1.4, d0 = r * 0.14; bit(Math.cos(a) * d0, Math.sin(a) * d0, r * 0.038, '#7fb24a', a); }   /* 애호박 */
      c.lineCap = 'round'; for (let q = 0; q < 5; q++) { const x = r * 0.02 + q * r * 0.045, y = -r * 0.02 + q * r * 0.01, a = -0.9 + q * 0.12, dx = Math.cos(a) * r * 0.16, dy = Math.sin(a) * r * 0.16;   /* 오이채 (끝이 둥근 가는 채) */
        c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.strokeStyle = OUTC; c.lineWidth = r * 0.05; c.stroke(); c.strokeStyle = '#2f7d2a'; c.lineWidth = r * 0.036; c.stroke(); c.strokeStyle = '#9be38a'; c.lineWidth = r * 0.016; c.stroke(); }
      c.fillStyle = '#fff8e6'; for (let q = 0; q < 9; q++) { c.beginPath(); c.ellipse((R() - 0.5) * r * 0.7, (R() - 0.5) * r * 0.6, r * 0.018, r * 0.01, R() * 3, 0, TAU); c.fill(); }   /* 깨 */
      gloss(-r * 0.22, r * 0.26, r * 0.12, r * 0.04, -0.5); gloss(r * 0.12, -r * 0.24, r * 0.06, r * 0.025, 0.4); gloss(r * 0.3, r * 0.12, r * 0.03, r * 0.018, 0.2, 0.7);
      c.save(); c.rotate(0.75); c.lineCap = 'round'; for (const yy of [r * 0.18, r * 0.32]) { const ln = () => { c.beginPath(); c.moveTo(-r * 0.98, yy); c.lineTo(r * 0.96, yy); };   /* 나무젓가락: 끝이 둥근 막대 + 결 + 소스 자국 */
        ln(); c.strokeStyle = OUTC; c.lineWidth = 0.0062; c.stroke(); ln(); c.strokeStyle = '#f0cf8e'; c.lineWidth = 0.0046; c.stroke();
        c.beginPath(); c.moveTo(r * 0.62, yy); c.lineTo(r * 0.96, yy); c.strokeStyle = '#a8763c'; c.lineWidth = 0.0034; c.stroke();
        c.beginPath(); c.moveTo(-r * 0.92, yy + 0.0008); c.lineTo(r * 0.55, yy + 0.0006); c.strokeStyle = 'rgba(150,100,45,.5)'; c.lineWidth = 0.0005; c.stroke();
        c.beginPath(); c.moveTo(-r * 0.92, yy - 0.0012); c.lineTo(r * 0.5, yy - 0.0012); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.0007; c.stroke(); } c.restore();
      gloss(-r * 0.55, r * 0.6, r * 0.14, r * 0.05, -0.8); return; }
    const circ = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (k === 'tang') { const r = 0.034; sh(() => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }); circ(0, 0, r, '#f4f0e8'); c.strokeStyle = '#2b6fb3'; c.lineWidth = 0.0018; c.beginPath(); c.arc(0, 0, r * 0.9, 0, 7); c.stroke();
      let z = 12345; const rn = () => { z = Math.imul(z ^ (z >>> 15), 2246822519) + 0x9E3779B9 | 0; return ((z >>> 0) % 100000) / 100000; };
      for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283 + rn() * 0.5, d = (0.25 + 0.75 * rn()) * r * 0.55; c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(rn() * 3); c.fillStyle = '#c98a3a'; c.beginPath(); c.ellipse(0, 0, 0.0085, 0.0055, 0, 0, 7); c.fill(); c.restore(); }
      c.fillStyle = 'rgba(235,120,40,.45)'; c.beginPath(); c.ellipse(-r * 0.1, r * 0.05, r * 0.42, r * 0.3, 0.5, 0, 7); c.fill();
      for (let q = 0; q < 6; q++) { const a = rn() * 6.283, d = rn() * r * 0.5; c.fillStyle = ['#ff8a2a', '#5fb84a', '#2a2a2a', '#f3e9a0'][q % 4]; c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(rn() * 3); c.fillRect(-0.0035, -0.0012, 0.007, 0.0025); c.restore(); } } }
  /* ---- 연기·김 (부드러운 흰 점 그림을 겹쳐 뿌림) ---- */
  const SPR = (() => { const m = document.createElement('canvas'); m.width = m.height = 64; const g = m.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return m; })();
  const SMK = (() => { const m = document.createElement('canvas'); m.width = m.height = 64; const g = m.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(214,220,228,1)'); gr.addColorStop(0.5, 'rgba(200,206,216,.4)'); gr.addColorStop(1, 'rgba(200,206,216,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return m; })();
  let parts = [], last = 0, acc = {}; const chains = new Map(), haze = [], hacc = {};
  /* v3.45 담배 연기: 불씨에서 나온 점들을 이어 '가는 연기 줄기'로 그림. 모든 점이 같은 공기 흐름(천천히 바뀌는 바람 + 소용돌이)을 타서
     줄기가 함께 휘고 말림 — 불씨 근처는 가늘고 곧게(푸르스름), 멀어질수록 굵어지고 흔들리며 회색으로 옅어지다 흩어짐 */
  const flow = (x, y, T) => [0.016 * Math.sin(y * 95 + T * 1.7) + 0.009 * Math.sin(x * 140 - T * 2.3 + y * 40), 0.016 * Math.cos(x * 85 - T * 1.4) + 0.009 * Math.cos(y * 150 + T * 2.1 - x * 30)];
  function smoke(c, dt, T, wx, wy) { for (const [id, ch] of chains) { for (const p of ch) { p.age += dt; const u = p.age / p.life, [fx, fy] = flow(p.x, p.y, T), k = Math.pow(u, 0.8);
        p.x += (wx * (0.3 + 1.3 * u) + fx * k * 1.8 + p.jx * u + p.ix * 0.05 * (0.2 + u)) * dt; p.y += (wy * (0.3 + 1.3 * u) + fy * k * 1.8 + p.jy * u + p.iy * 0.05 * (0.2 + u)) * dt; }   /* 다이 안쪽으로 스며듦 */
      { const tl = ch[ch.length - 1]; hacc[id] = (hacc[id] || 0) + dt; if (ch.length > 20 && hacc[id] > 0.22) { hacc[id] = 0; const q = ch[Math.floor(ch.length * (0.15 + Math.random() * 0.4))]; haze.push({ x: q.x, y: q.y, age: 0, life: 11 + Math.random() * 6, r0: 0.03, r1: 0.22 + Math.random() * 0.16, ix: q.ix, iy: q.iy, a: 0.07 + Math.random() * 0.04 }); } }
      while (ch.length && ch[0].age >= ch[0].life) ch.shift(); if (!ch.length) { chains.delete(id); continue; }
      c.lineCap = 'round';
      c.lineJoin = 'round'; const BK = 6;   /* 점 6개씩 한 붓으로 이어 그림 (한 마디씩 따로 그리면 이음매가 겹쳐 얼룩덜룩) */
      for (let s2 = 0; s2 < 2; s2++) for (let i0 = 0; i0 < ch.length - 1; i0 += BK) { const i1 = Math.min(ch.length - 1, i0 + BK), mid = ch[(i0 + i1) >> 1], u = mid.age / mid.life;
        const al = 0.26 * Math.pow(1 - u, 1.1) * Math.min(1, mid.age / 0.06) * (s2 ? 0.7 : 1); if (al < 0.004) continue; const g = Math.round(168 + 52 * u), bl = Math.round(198 + 20 * u);
        c.strokeStyle = `rgba(${g},${g + 6},${bl},${al.toFixed(3)})`; c.lineWidth = 0.001 + 0.02 * u * u + 0.004 * u; c.beginPath();
        for (let i = i0; i <= i1; i++) { const a = ch[Math.max(0, i - 1)], b = ch[Math.min(ch.length - 1, i + 1)], p = ch[i], uu = p.age / p.life, dx = b.x - a.x, dy = b.y - a.y, dl = Math.hypot(dx, dy) || 1e-6, off = Math.sin(i * 0.12 + T * 1.6 + s2 * 2.1) * 0.004 * uu;
          const x = p.x - dy / dl * off, y = p.y + dx / dl * off; i === i0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
      for (let i = 0; i < ch.length; i += 2) { const p = ch[i], u = p.age / p.life; if (u < 0.2) continue; const r = 0.008 + 0.07 * u; c.globalAlpha = 0.09 * (1 - u) * Math.min(1, (u - 0.2) * 5); c.drawImage(SMK, p.x - r, p.y - r, 2 * r, 2 * r); } c.globalAlpha = 1; } }
  /* v3.63 담배 연기 = 0번(지금 줄기·안개) + 1번 실크 세 가닥 + 4번 도넛 고리 (시안 web/smoke_drafts.html). 1·4번은 시안보다 퍼지는 범위를 넓힘
     · 실크: 불씨 위는 곧고 가는 푸르스름한 실 → 조금 가면 세 가닥이 양옆으로 벌어지며 S자로 휘감김 (덩어리 없이 선만)
     · 고리: 2.6~4.4초마다 "후~" 분 듯한 동그란 고리가 크게(지름 18~26cm) 퍼지며 흐려짐 */
  const silk = new Map(), rings = [], ringT = {};
  function emitSilk(it, dt, ex, ey) { const ix = -OUT[it.s][0], iy = -OUT[it.s][1];
    let s = silk.get(it.id); if (!s) silk.set(it.id, s = { ix, iy, rib: hash(it.id + '|smoke') % 2 === 1, S: [0, 1, 2].map(j => ({ ch: [], acc: 0, ph: j * 2.1, j: j - 1 })) });
    for (const q of s.S) { q.acc += 40 * dt; while (q.acc >= 1) { q.acc--; q.ch.push({ x: ex - iy * q.j * 0.0009, y: ey + ix * q.j * 0.0009, age: 0, life: 6 + Math.random() * 0.8 }); } }
    ringT[it.id] = (ringT[it.id] ?? 1 + Math.random() * 2) - dt;
    if (ringT[it.id] <= 0) { ringT[it.id] = 2.6 + Math.random() * 1.8; rings.push({ x: ex + ix * 0.01, y: ey + iy * 0.01, ix, iy, age: 0, life: 5.5, R1: 0.09 + Math.random() * 0.04, ph: Math.random() * 6 }); } }
  /* v3.68 담배마다 A안(부드러운 실크 선)·C안(안개 리본: 같은 길을 뽀얀 점으로) 중 하나를 무작위로 — 소품 id 로 정해서 멀티 세 폰이 같음 */
  /* v3.67 A안 (지지직 개선): 촘촘한 흐름을 4배로 키워 이웃 점이 반대로 튀며 번개 같은 꺾은선이 되던 것 →
     ① 큰 물결 흐름(20cm 간격, 천천히) ② 이웃 점 쪽으로 당겨 꺾임을 풂 ③ 곧은 선 대신 매끈한 곡선 ④ 조금 굵고 흐리게 */
  const flowL = (x, y, T) => [0.016 * Math.sin(y * 32 + T * 0.9) + 0.008 * Math.sin(x * 45 - T * 1.1 + y * 15), 0.016 * Math.cos(x * 30 - T * 0.8) + 0.008 * Math.cos(y * 50 + T * 1.0 - x * 12)];
  function sSmooth(ch, dt) { const n = ch.length; if (n < 3) return; const nx = new Float32Array(n), ny = new Float32Array(n);
    for (let i = 1; i < n - 1; i++) { const u = ch[i].age / ch[i].life, kk = Math.min(0.5, dt * (6 + 20 * u)); nx[i] = ch[i].x + ((ch[i - 1].x + ch[i + 1].x) / 2 - ch[i].x) * kk; ny[i] = ch[i].y + ((ch[i - 1].y + ch[i + 1].y) / 2 - ch[i].y) * kk; }
    for (let i = 1; i < n - 1; i++) { ch[i].x = nx[i]; ch[i].y = ny[i]; } }
  function sCurve(c, ch, mn, al, col, lw) { c.lineCap = 'round'; c.lineJoin = 'round'; const n = ch.length;
    for (let i0 = 0; i0 < n - 1; i0 += 6) { const i1 = Math.min(n - 1, i0 + 6), m = ch[(i0 + i1) >> 1], u = m.age / m.life, a = al(u); if (a < 0.004) continue;
      c.strokeStyle = `rgba(${col(u)},${a.toFixed(3)})`; c.lineWidth = Math.max(mn, lw(u)); c.beginPath();
      if (i0) c.moveTo((ch[i0 - 1].x + ch[i0].x) / 2, (ch[i0 - 1].y + ch[i0].y) / 2); else c.moveTo(ch[0].x, ch[0].y);
      for (let i = i0; i < i1; i++) c.quadraticCurveTo(ch[i].x, ch[i].y, (ch[i].x + ch[i + 1].x) / 2, (ch[i].y + ch[i + 1].y) / 2); c.stroke(); } }
  function silkRings(c, dt, T, wx, wy) { const k = Math.hypot(M.a, M.b) || 1000, mn = 0.9 / k;   /* 아무리 작은 화면이어도 선이 0.9px 아래로 가늘어지지 않게 */
    for (const [id, s] of silk) { let n = 0;
      for (const q of s.S) { for (const p of q.ch) { p.age += dt; const u = p.age / p.life, lam = Math.min(1, Math.max(0, (u - 0.05) / 0.3)), am = lam * lam * (3 - 2 * lam), [fx, fy] = flowL(p.x + q.ph * 0.01, p.y, T * 0.7 + q.ph), sp = q.j * 0.014 * am, b = 0.04 * (1 - 0.5 * u);
          p.x += (wx * (0.25 + 1.4 * u) + fx * am * 2.6 - s.iy * sp + s.ix * b) * dt; p.y += (wy * (0.25 + 1.4 * u) + fy * am * 2.2 + s.ix * sp + s.iy * b) * dt; }
        sSmooth(q.ch, dt);   /* 세 가닥이 양옆(sp)으로 벌어지며 넓게 퍼짐 */
        while (q.ch.length && q.ch[0].age >= q.ch[0].life) q.ch.shift(); n += q.ch.length;
        if (s.rib) { for (const p of q.ch) { const u = p.age / p.life, r = 0.0025 + 0.022 * Math.pow(u, 0.8); c.globalAlpha = 0.13 * Math.min(1, u * 20) * Math.pow(1 - u, 1.5); c.drawImage(SPR, p.x - r, p.y - r, 2 * r, 2 * r); } c.globalAlpha = 1; continue; }   /* v3.68 C안 안개 리본 */
        sCurve(c, q.ch, mn, u => 0.05 * Math.pow(1 - u, 2.5), () => '225,230,240', u => 0.003 + 0.008 * u);
        sCurve(c, q.ch, mn, u => 0.34 * Math.pow(1 - u, 1.6) * Math.min(1, u * 40), u => { const g = Math.round(180 + 55 * u); return g + ',' + (g + 6) + ',' + Math.round(215 + 20 * u); }, u => 0.0012 + 0.008 * u); }
      if (!n) { silk.delete(id); delete ringT[id]; } }
    for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.age += dt; if (g.age >= g.life) { rings.splice(i, 1); continue; } const u = g.age / g.life, b = 0.055 * (1 - u), [fx, fy] = flow(g.x, g.y, T * 0.5);
      g.x += (wx * (0.6 + 1.2 * u) + fx * 0.6 + g.ix * b) * dt; g.y += (wy * (0.6 + 1.2 * u) + fy * 0.6 + g.iy * b) * dt;
      const R = 0.006 + g.R1 * (1 - Math.pow(1 - u, 2.2)), a = 0.5 * Math.min(1, u * 8) * Math.pow(1 - u, 1.4);
      for (const [w, aa] of [[0.016 + R * 0.25, 0.18], [0.004 + R * 0.06, 0.55]]) { c.strokeStyle = `rgba(232,236,244,${(a * aa).toFixed(3)})`; c.lineWidth = Math.max(mn, w); c.beginPath();
        for (let j = 0; j <= 40; j++) { const q = j / 40 * 6.283, rr = R * (1 + 0.08 * Math.sin(q * 3 + g.ph + g.age * 2)), x = g.x + Math.cos(q) * rr, y = g.y + Math.sin(q) * rr * 0.92; j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } } }
  const wind = t => [0.022 * Math.sin(t * 0.13) + 0.012 * Math.sin(t * 0.41 + 1), 0.018 * Math.cos(t * 0.11) + 0.01 * Math.sin(t * 0.33)];
  function emit(it, dt, T) { const hot = it.kind === 'coffee' || it.kind === 'tea' || it.kind === 'jjajang', cig = it.kind === 'cig'; if (!hot && !cig) return;
    const rate = cig ? 48 : it.kind === 'jjajang' ? 8 : 6; acc[it.id] = (acc[it.id] || 0) + rate * dt;
    if (cig) { const A = (it.s % 2 ? Math.PI / 2 : 0) + (it.rot - 3.14) * 0.08 + 0.25; emitSilk(it, dt, it.x + Math.cos(A) * 0.032, it.y + Math.sin(A) * 0.032); }
    while (acc[it.id] >= 1) { acc[it.id] -= 1;
      if (cig) { const A = (it.s % 2 ? Math.PI / 2 : 0) + (it.rot - 3.14) * 0.08 + 0.25, ch = chains.get(it.id) || (chains.set(it.id, []), chains.get(it.id));   /* 불씨 자리 = 그림과 같은 각도 */
        ch.push({ x: it.x + Math.cos(A) * 0.032, y: it.y + Math.sin(A) * 0.032, age: 0, life: 5.5 + Math.random() * 1.5, jx: (Math.random() - 0.5) * 0.006, jy: (Math.random() - 0.5) * 0.006, ix: -OUT[it.s][0], iy: -OUT[it.s][1] }); }
      else { const rr = (it.kind === 'jjajang' ? 0.032 : 0.018) * Math.sqrt(Math.random()), q = Math.random() * 6.283; parts.push({ x: it.x + Math.cos(q) * rr, y: it.y + Math.sin(q) * rr, vx: (Math.random() - 0.5) * 0.008, vy: (Math.random() - 0.5) * 0.008, age: 0, life: 1.8 + Math.random() * 1.2, r0: 0.008, r1: 0.045 + Math.random() * 0.025, a: it.kind === 'jjajang' ? 0.13 : 0.11, sm: 0 }); } } }
  /* ---- 띠용: 납작 눌렸다가 → v3.76 제자리에서 다이 가운데로 떠오르며 계속 커져 다이 전체를 꽉 채우고 → 그대로 커지며 사라짐 (밖으로 튀지 않음, 시간은 예전과 같은 1.25초) ---- */
  function flyPose(fv, now) { const t = (now - fv.t0) / 1000, it = fv.it, u = Math.min(1, Math.max(0, t - 0.12) / 1.13), ease = 1 - Math.pow(1 - u, 2.2);
    const sx = t < 0.1 ? 1 + 3.5 * t : t < 0.22 ? 1.35 - 3 * (t - 0.1) : 1, sy = t < 0.1 ? 1 - 3.5 * t : t < 0.22 ? 0.65 + 3 * (t - 0.1) : 1;
    const big = W * 0.8 / (it.kind === 'jjajang' ? 0.05 : 0.036), k = 1 + (big - 1) * Math.min(1, Math.pow(u / 0.7, 1.1)) + big * 0.45 * Math.max(0, u - 0.7) / 0.3;   /* 끝까지 멈추지 않고 커짐: 다이 폭을 꽉 채운 뒤 조금 더 */
    return { x: it.x + (L / 2 - it.x) * ease, y: it.y + (W / 2 - it.y) * ease, rot: it.rot + fv.sp * 0.25 * u, sx: sx * k, sy: sy * k, a: t < 0.45 ? 1 : Math.max(0, Math.pow(1 - (t - 0.45) / 0.8, 1.15)), t }; }
  /* v3.69 소품 터치 → 그 물건을 비스듬히 내려다본 큰 그림 + 이름을 다이 바닥(천) 가운데에 3.4초 (메시지 창 없이, 다이 위 '띠용' 글씨와 같은 방향) */
  let peek = null;
  function pick(p) { for (const it of cur) { if (gone.has(it.id) || fly.has(it.id)) continue; if (Math.hypot(p.x - it.x, p.y - it.y) < 0.055) { peek = { it, t0: performance.now() }; return true; } } return false; }
  function art(c, it, T) { const k = it.kind, el = (x, y, rx, ry, col) => { if (col) c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }, shadow = (y, rx) => el(12, y, rx, rx * 0.2, 'rgba(0,0,0,.38)');
    const steam = (x0, y0, n, sp) => { c.lineCap = 'round'; for (let q = 0; q < n; q++) { const ph = T * 1.3 + q * 2.1, a = 0.2 + 0.15 * Math.sin(T * 1.7 + q); c.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; c.lineWidth = 11 - q * 2; c.beginPath();
        for (let j = 0; j <= 14; j++) { const u = j / 14, x = x0 + (q - (n - 1) / 2) * sp + Math.sin(ph + u * 5) * 18 * u + u * 20, y = y0 - u * 150; j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } };
    if (k === 'coffee' || k === 'tea') { shadow(140, 230);
      el(0, 130, 215, 62, '#d9d3c7'); el(0, 122, 205, 56, '#fbf8f2'); el(0, 120, 120, 32, '#e2dbcd');   /* 받침 접시 */
      c.strokeStyle = '#ebe5d9'; c.lineWidth = 26; c.beginPath(); c.ellipse(142, 12, 42, 54, 0, -1.4, 1.5); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 6; c.beginPath(); c.ellipse(142, 12, 30, 42, 0, -1.2, 1.3); c.stroke();   /* 손잡이 */
      const bg = c.createLinearGradient(-125, 0, 125, 0); bg.addColorStop(0, '#d4cdc0'); bg.addColorStop(0.35, '#ffffff'); bg.addColorStop(1, '#bfb7a8'); c.fillStyle = bg;
      c.beginPath(); c.moveTo(-125, -60); c.bezierCurveTo(-122, 50, -105, 110, -80, 118); c.ellipse(0, 118, 80, 24, 0, Math.PI, 0, true); c.bezierCurveTo(105, 110, 122, 50, 125, -60); c.ellipse(0, -60, 125, 38, 0, 0, Math.PI, false); c.fill();
      if (k === 'coffee') { c.strokeStyle = '#b5121b'; c.lineWidth = 11; c.beginPath(); c.ellipse(0, -18, 123, 38, 0, 0.12, Math.PI - 0.12); c.stroke(); }
      el(0, -60, 125, 38, '#f7f3ec'); el(0, -57, 110, 31, k === 'coffee' ? '#4a2c17' : '#a3b452');
      if (k === 'coffee') { c.globalAlpha *= 0.6; el(-15, -55, 66, 16, '#9a6a3c'); c.globalAlpha /= 0.6; }
      else { el(25, -54, 38, 12, '#c9b48a'); c.strokeStyle = '#efe9da'; c.lineWidth = 3; c.beginPath(); c.moveTo(25, -60); c.quadraticCurveTo(110, -110, 128, -58); c.quadraticCurveTo(140, 0, 150, 30); c.stroke();
        c.fillStyle = '#2f8a4a'; c.fillRect(132, 30, 44, 36); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(140, 40, 28, 5); c.fillRect(140, 50, 20, 5); }   /* 티백 줄·꼬리표 */
      c.globalAlpha *= 0.55; el(-62, -66, 26, 7, '#ffffff'); c.globalAlpha /= 0.55; steam(-10, -95, 3, 45); return; }
    if (k === 'pack') { const P = ['#1f3a78', '#ffffff'], FL = [-110, -110], FR = [90, -110], BR = [90, 190], BL = [-110, 190], d = [62, -46], ad = (a, b) => [a[0] + b[0], a[1] + b[1]], poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); };
      shadow(200, 190); const FLd = ad(FL, d), FRd = ad(FR, d);
      poly([FLd, FRd, ad(FRd, [-8, -150]), ad(FLd, [-8, -150])], '#eef0f3'); poly([FLd, FRd, ad(FRd, [-8, -150]), ad(FLd, [-8, -150])], 'rgba(0,0,0,.18)');   /* 뒤로 젖힌 뚜껑 */
      poly([FL, FR, FRd, FLd], '#d8d6cf');   /* 은박 */
      for (let q = 0; q < 3; q++) { const x = -58 + q * 50 + 28, y = -110 - 23; c.fillStyle = '#ecd6a4'; c.fillRect(x - 17, y - 70, 34, 70); c.fillStyle = 'rgba(150,110,50,.3)'; for (let z = 0; z < 6; z++) c.fillRect(x - 12 + (z * 13) % 24, y - 62 + z * 10, 4, 4); el(x, y - 70, 17, 6, '#f4e6c4'); }
      poly([FL, FR, BR, BL], P[1]); poly([[-110, -10], [90, -10], [90, 80], [-110, 80]], P[0]); poly([[-110, -10], [90, -10], [90, 6], [-110, 6]], '#2f5aa8');   /* v3.80 흰 몸통 + 남색 띠 */
      poly([[-110, -22], [90, -22], [90, -17], [-110, -17]], '#9aa3ad'); poly([[-110, 87], [90, 87], [90, 92], [-110, 92]], '#9aa3ad');
      c.fillStyle = '#ffffff'; c.font = '900 36px "IBM Plex Sans KR",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('디스플러스', -10, 40);
      c.fillStyle = P[0]; c.beginPath(); c.arc(-10, -62, 16, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(-19, -64, 18, 4); c.fillRect(-12, -71, 4, 18);
      c.fillStyle = '#e9ecef'; c.fillRect(-110, 120, 200, 70); c.fillStyle = '#7d8590'; c.fillRect(-90, 135, 150, 5); c.fillRect(-90, 150, 150, 5); c.fillRect(-90, 165, 90, 5);
      poly([FR, FRd, ad(BR, d), BR], P[1]); poly([[90, -10], ad([90, -10], d), ad([90, 80], d), [90, 80]], P[0]); poly([FR, FRd, ad(BR, d), BR], 'rgba(0,0,0,.22)');
      const gl = c.createLinearGradient(-110, 0, 90, 0); gl.addColorStop(0, 'rgba(255,255,255,.18)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); poly([FL, FR, BR, BL], gl); return; }
    if (k === 'cig') { shadow(60, 240); c.save(); c.rotate(-0.32); const D = 46, pg = c.createLinearGradient(0, -D / 2, 0, D / 2); pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.45, '#f4f1ea'); pg.addColorStop(1, '#bdb8ad');
      const fg = c.createLinearGradient(0, -D / 2, 0, D / 2); fg.addColorStop(0, '#f2a85a'); fg.addColorStop(0.5, '#d98a3c'); fg.addColorStop(1, '#9a5a20');
      c.fillStyle = fg; c.fillRect(-240, -D / 2, 144, D); c.fillStyle = 'rgba(120,60,10,.3)'; for (let z = 0; z < 22; z++) c.fillRect(-232 + (z * 37) % 130, -18 + (z * 17) % 34, 5, 5);
      c.fillStyle = '#e9c27a'; c.fillRect(-100, -D / 2, 8, D); c.fillStyle = pg; c.fillRect(-96, -D / 2, 250, D);
      const ag = c.createLinearGradient(0, -D / 2, 0, D / 2); ag.addColorStop(0, '#c9c6c0'); ag.addColorStop(1, '#6e6b66'); c.fillStyle = ag; c.fillRect(154, -D / 2 + 2, 62, D - 4); c.fillStyle = 'rgba(40,40,40,.35)'; for (let z = 0; z < 8; z++) c.fillRect(158 + z * 7, -16 + (z * 11) % 30, 5, 4);
      el(-240, 0, 10, D / 2, '#c47a30'); const fl = 0.75 + 0.25 * Math.sin(T * 5.5), eg = c.createRadialGradient(222, 0, 0, 222, 0, 46); eg.addColorStop(0, '#fff2a0'); eg.addColorStop(0.35, `rgba(255,90,26,${fl.toFixed(3)})`); eg.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = eg; c.beginPath(); c.arc(222, 0, 46, 0, 7); c.fill();
      c.restore(); steam(214, -80, 2, 26); return; }
    /* 짜장면 (탕수육은 같은 그릇에 주황 튀김) */
    shadow(150, 250); c.strokeStyle = '#e8c48a'; c.lineCap = 'round';
    const bg = c.createLinearGradient(-230, 0, 230, 0); bg.addColorStop(0, '#d8d2c6'); bg.addColorStop(0.35, '#ffffff'); bg.addColorStop(1, '#c2baab'); c.fillStyle = bg;
    c.beginPath(); c.moveTo(-232, -40); c.bezierCurveTo(-225, 60, -170, 125, -115, 134); c.ellipse(0, 134, 115, 28, 0, Math.PI, 0, true); c.bezierCurveTo(170, 125, 225, 60, 232, -40); c.ellipse(0, -40, 232, 72, 0, 0, Math.PI, false); c.fill();
    c.strokeStyle = '#c8282b'; c.lineWidth = 12; c.beginPath(); c.ellipse(0, -8, 226, 70, 0, 0.18, Math.PI - 0.18); c.stroke(); c.lineWidth = 4; c.beginPath(); c.ellipse(0, 12, 218, 66, 0, 0.3, Math.PI - 0.3); c.stroke();
    el(0, -40, 232, 72, '#f6f2ea'); el(0, -36, 206, 58, k === 'tang' ? '#f0e4cf' : '#2a1a0e');
    if (k === 'tang') { for (let q = 0; q < 9; q++) el(-120 + (q % 5) * 60, -50 + Math.floor(q / 5) * 34 + (q % 2) * 8, 34, 20, '#c98a3a'); c.globalAlpha *= 0.5; el(-10, -36, 140, 34, '#eb7828'); c.globalAlpha /= 0.5; }
    else { c.strokeStyle = 'rgba(214,190,140,.7)'; c.lineWidth = 6; for (let q = 0; q < 12; q++) { c.beginPath(); c.ellipse(-30 + (q % 4) * 22, -38 + (q % 3) * 6, 60 + q * 9, 18 + q * 2.5, 0, 0.2 + q * 0.5, 1.6 + q * 0.5); c.stroke(); }
      c.globalAlpha *= 0.5; el(-50, -48, 70, 14, '#4a3018'); c.globalAlpha /= 0.5; c.strokeStyle = '#6fbf5a'; c.lineWidth = 7; for (let q = 0; q < 7; q++) { c.beginPath(); c.moveTo(30 + q * 9, -70 + (q % 2) * 6); c.lineTo(70 + q * 9, -48 + (q % 2) * 6); c.stroke(); } }
    c.lineWidth = 13; c.strokeStyle = '#e8c48a'; c.beginPath(); c.moveTo(-210, -150); c.lineTo(300, -20); c.stroke(); c.beginPath(); c.moveTo(-190, -172); c.lineTo(312, -48); c.stroke();   /* 젓가락 */
    c.strokeStyle = '#b8894a'; c.lineWidth = 13; c.beginPath(); c.moveTo(-210, -150); c.lineTo(-160, -137); c.stroke(); c.beginPath(); c.moveTo(-190, -172); c.lineTo(-140, -160); c.stroke(); steam(-20, -80, 3, 60); }
  function peekDraw(c, now) { const e = (now - peek.t0) / 1000; if (e > 3.4) { peek = null; return; } const a = e < 0.25 ? e / 0.25 : e > 2.8 ? Math.max(0, (3.4 - e) / 0.6) : 1, pop = e < 0.25 ? 0.8 + 0.2 * Math.sin(e / 0.25 * Math.PI / 2) : 1;
    c.save(); c.translate(L / 2, W / 2); c.scale(1, -1); c.rotate(TXA * Math.PI / 2); const sc = 0.0012 * pop; c.scale(sc, sc); c.globalAlpha = a;
    const g = c.createRadialGradient(0, 30, 0, 0, 30, 440); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.7, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 30, 450, 360, 0, 0, 7); c.fill();   /* 그림 뒤 은은한 그늘 (창 아님) */
    c.save(); c.translate(0, -20); art(c, peek.it, now / 1000); c.restore();
    const nm = NAME[peek.it.kind] || ''; c.font = '900 80px "Jua","IBM Plex Sans KR",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = 'rgba(20,12,4,.85)'; c.strokeText(nm, 0, 265); c.fillStyle = '#fff3d0'; c.fillText(nm, 0, 265);
    c.restore(); }
  let pc = null, pctx = null, dirty = false;
  function frame(now) { requestAnimationFrame(frame); if (now - last < 32) return; const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; refresh();
    if (!cur.length && !parts.length && !fly.size && !chains.size && !haze.length && !silk.size && !rings.length && !peek) { if (dirty && pctx) { pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.clearRect(0, 0, pc.width, pc.height); dirty = false; if (window.__splPaint) __splPaint(); } return; }
    if (!M || !cv.width) return;
    if (!pc) { pc = document.createElement('canvas'); pc.id = 'propCv'; pc.setAttribute('aria-hidden', 'true'); pc.style.cssText = 'position:absolute;pointer-events:none;z-index:1'; cv.parentNode.insertBefore(pc, cv.nextSibling); pctx = pc.getContext('2d'); window.tbPropCv = pc; }
    if (pc.width !== cv.width || pc.height !== cv.height) { pc.width = cv.width; pc.height = cv.height; }
    Object.assign(pc.style, { left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.clientWidth + 'px', height: cv.clientHeight + 'px' });
    const c = pctx, T = now / 1000, [wx, wy] = wind(T); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pc.width, pc.height); c.setTransform(M); dirty = true;
    for (const it of cur) { if (gone.has(it.id) || fly.has(it.id)) continue; c.save(); c.translate(it.x, it.y); c.rotate(it.kind === 'pack' || it.kind === 'cig' ? (it.s % 2 ? Math.PI / 2 : 0) + (it.rot - 3.14) * 0.08 : it.rot); item(c, it); c.restore(); emit(it, dt, T); }
    for (const [id, fv] of fly) { const p = flyPose(fv, now); if (p.t > 1.25) { fly.delete(id); gone.add(id); continue; } c.save(); c.globalAlpha = p.a * (p.sx > 3 ? 0.85 : 1); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.sx, p.sy); item(c, fv.it); c.restore();
      if (p.t < 0.9) { c.save(); c.globalAlpha = Math.min(1, (0.9 - p.t) * 4); 
        const tx = 0, ty = -(0.035 + p.t * 0.08) * 1000, fs = 46; c.translate(fv.it.x, fv.it.y); c.scale(1, -1); c.rotate(TXA * Math.PI / 2); c.scale(0.001, 0.001);   /* 다이 위 '물리엔진' 각인과 같은 방향 = 지금 보는 큰 화면 기준으로 똑바로 */
        c.font = `900 ${fs}px "Jua","IBM Plex Sans KR",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = fs * 0.22; c.strokeStyle = '#2a1400'; c.fillStyle = '#ffe66b';
        c.strokeText('띠용~', tx, ty); c.fillText('띠용~', tx, ty); c.restore(); } }
    smoke(c, dt, T, wx, wy); silkRings(c, dt, T, wx, wy);
    for (let i = haze.length - 1; i >= 0; i--) { const h = haze[i]; h.age += dt; if (h.age >= h.life) { haze.splice(i, 1); continue; } const u = h.age / h.life, [fx, fy] = flow(h.x, h.y, T * 0.5);   /* 오래 떠도는 옅은 연기 안개: 천 위로 넓게 퍼짐 */
      h.x += (wx * 1.2 + fx * 0.6 + h.ix * 0.06) * dt; h.y += (wy * 1.2 + fy * 0.6 + h.iy * 0.06) * dt; const r = h.r0 + (h.r1 - h.r0) * Math.sqrt(u); c.globalAlpha = h.a * Math.min(1, u * 6) * Math.pow(1 - u, 1.3); c.drawImage(SMK, h.x - r, h.y - r, 2 * r, 2 * r); }
    c.globalAlpha = 1; if (haze.length > 200) haze.splice(0, haze.length - 200);
    for (let i = parts.length - 1; i >= 0; i--) { const m = parts[i]; m.age += dt; if (m.age >= m.life) { parts.splice(i, 1); continue; } const u = m.age / m.life;
      if (m.sm) { const curl = Math.sin(m.ph + m.age * 2.6 * m.sw) * 0.03 * u, cu2 = Math.cos(m.ph * 1.7 + m.age * 1.9) * 0.022 * u; m.vx = wx * (0.25 + 1.3 * u) + curl; m.vy = wy * (0.25 + 1.3 * u) + cu2 + 0.003; }   /* 불씨 근처는 가늘게 곧게, 멀어질수록 바람에 휘고 소용돌이치며 퍼짐 */
      else { m.vx = m.vx * 0.98 + wx * 1.6 * dt; m.vy = m.vy * 0.98 + wy * 1.6 * dt; }   /* 김은 위로 올라가며(화면에선 커지며) 바람 쪽으로 흩어짐 */
      m.x += m.vx * dt; m.y += m.vy * dt; const r = m.r0 + (m.r1 - m.r0) * Math.sqrt(u), al = m.a * (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85);
      c.globalAlpha = Math.max(0, al); c.drawImage(m.sm ? SMK : SPR, m.x - r, m.y - r, 2 * r, 2 * r); }
    c.globalAlpha = 1; if (parts.length > 900) parts.splice(0, parts.length - 900); if (peek) peekDraw(c, now); if (window.__splPaint) __splPaint(true); }   /* 큰 다이에도 바로 (방금 다이를 그리며 복사했으면 생략) */
  requestAnimationFrame(frame);
  /* 스미마셍 쿠폰 발행 알림 (멀티·컴터와 1대1 에서만 불림) */
  function toast(list, full) { list = list || []; full = full || []; if (!list.length && !full.length) return; const d = document.createElement('div'); d.className = 'smiToast'; d.setAttribute('role', 'status');   /* v3.74 full = 이미 10장 다 모은 소품 (발행 안 함) */
    d.innerHTML = (list.length ? '<b>🙇 스미마셍 쿠폰 발행</b><span>' + list.map(x => x.name).join(' · ') + '</span><small>같은 소품 10장 모으면 청년회 5천원 공제</small>' : '<b>🙇 스미마셍 쿠폰</b>')
      + (full.length ? '<small style="color:#ffb98a">' + full.map(x => x.name).join(' · ') + ' — 10장 다 모았어요, 더는 안 나와요</small>' : '');
    d.style.cssText = 'position:fixed;left:50%;top:22%;transform:translate(-50%,-10px) scale(.9);z-index:9999;background:#2a1a10;color:#ffe9b0;border:2px solid #d9a441;border-radius:14px;padding:12px 18px;display:flex;flex-direction:column;align-items:center;gap:3px;font:600 15px/1.35 "IBM Plex Sans KR",sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.55);opacity:0;transition:opacity .25s,transform .35s cubic-bezier(.2,1.6,.4,1);pointer-events:none;max-width:86vw;text-align:center';
    document.body.appendChild(d); requestAnimationFrame(() => { d.style.opacity = '1'; d.style.transform = 'translate(-50%,0) scale(1)'; }); setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 400); }, 3600); }
  return { cur: () => cur.map(x => x.id), pick, hit, toast, _boom: () => { refresh(); cur.slice(0, 1).forEach(it => fly.set(it.id, { it, t0: performance.now(), sp: 2, sd: 0 })); return cur.map(x => x.kind); },   /* _boom: 시험용 */ hold: on => { hold = !!on; holdT = performance.now(); }, NAME, present, src: () => src() }; })();
window.tbPropTaken = res => (res && res.tbTaken) ? res.tbTaken.slice() : [];
window.tbSmiToast = (l, f) => TBP.toast(l, f);
window.TBP = TBP;
function drawChalks() { const h = CHALK_S / 2; for (const c of chalks) { ctx.save(); ctx.translate(c.x, c.y);
    ctx.fillStyle = 'rgba(160,200,255,.10)'; for (const d of c.dust) { ctx.beginPath(); ctx.arc(d[0], d[1], d[2], 0, 7); ctx.fill(); }   // 주변에 흩어진 초크 가루
    ctx.rotate(c.rot); ctx.scale(c.sz || 1, c.sz || 1);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(-h + 0.003, -h - 0.004, CHALK_S, CHALK_S, 0.003); ctx.fill();                                   // 그림자
    ctx.fillStyle = '#1d4f9a'; rr(-h, -h, CHALK_S, CHALK_S, 0.003); ctx.fill();                                                           // 옆면
    const g = ctx.createLinearGradient(-h, h, h, -h); g.addColorStop(0, '#4d8fe0'); g.addColorStop(1, '#2a66bd'); ctx.fillStyle = g;
    rr(-h + 0.0015, -h + 0.0025, CHALK_S - 0.003, CHALK_S - 0.004, 0.0025); ctx.fill();                                                   // 윗면
    const r = h * 0.62, cg = ctx.createRadialGradient(-r * 0.2, r * 0.2, r * 0.1, 0, 0, r); cg.addColorStop(0, `rgba(190,220,255,${0.35 + c.wear * 0.4})`); cg.addColorStop(1, 'rgba(30,80,160,.5)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0.0005, r, 0, 7); ctx.fill();                                                          // 큐로 문질러 파인 자리
    ctx.strokeStyle = 'rgba(15,45,100,.45)'; ctx.lineWidth = 0.0008; ctx.stroke(); ctx.restore(); } }
function diamond(x, y) { const s = 0.011; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.7, y); ctx.closePath(); ctx.fill(); }
/* 물리엔진 리비전 표시: 화면 기준 왼쪽 위 나무틀(구석 ~ 첫 다이아몬드 사이)에 명조체 '물리엔진 제N판' */
try { document.fonts && document.fonts.load('800 42px "Nanum Myeongjo"', '물리엔진 제판').then(() => { if (M) draw(); }); } catch (e) {}   // 글꼴이 늦게 오면 다시 그림
function engraveRev(TH) { const rev = BP.PHYS_REV; if (!rev) return; const dm = CUSH + (RAIL - CUSH) / 2; let x, y;
  /* v3.71 나무틀에 새긴 글자는 다이를 돌려도 고쳐 세우지 않음 (다이와 함께 돌아감 → 원래 위치를 알 수 있게): 뒤집기(180°)는 무시하고 예전 두 방향 기준 그대로 */
  if (!TXV) { x = DL / 2; y = W + dm; }   // 가로: 위쪽 긴 레일 왼쪽 끝
  else { x = L + dm; const a = new DOMPoint(x, DW / 2).matrixTransform(M), b = new DOMPoint(x, W - DW / 2).matrixTransform(M); y = SPL ? W - DW / 2 : (a.x < b.x) !== FL ? DW / 2 : W - DW / 2; }   // 세로: 위쪽 짧은 레일 중 화면 왼쪽
  ctx.save(); ctx.translate(x, y); ctx.scale(1, -1); ctx.rotate(RXA() * Math.PI / 2); ctx.scale(0.001, 0.001);   // 아주 작은 px 글꼴은 글자 폭이 뭉개져서 크게 쓰고 축소
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 42px "Nanum Myeongjo","IBM Plex Sans KR",serif';
  const t = '물리엔진 제' + rev + '판', w = ctx.measureText(t).width, k = Math.min(1, 235 / w); ctx.scale(k, k);   // 구석~첫 다이아몬드 사이에 맞춤
  ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(10,6,2,.7)'; ctx.strokeText(t, 0, 2);
  ctx.fillStyle = 'rgba(255,236,200,.88)'; ctx.fillText(t, 0, 2);   // 명조 · 은은한 크림색
  ctx.restore(); }
const RXA = () => TXV ? 1 : 0;   /* v3.71 나무틀 글자(각인·다이아 숫자)용: 뒤집기 무시 */
function label(t, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, -1); ctx.rotate(RXA() * Math.PI / 2); ctx.fillStyle = 'rgba(233,238,244,.55)'; ctx.font = '600 0.045px "Barlow Condensed",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0); ctx.restore(); }
function drawPaths(res, n, ghost) {
  n = Math.min(n, res.frames.length - 1);
  const nb = res.frames[0].length / 8, pc = MODES[res.mode || 'three'].path, cols = pc.map((c, k) => `rgba(${c},${ghost ? (k ? .2 : .15) : (k ? .58 : .4)})`); // 은은하게 (빨강·주황은 파란 천에서 묻히므로 조금 더 진하게)
  for (let k = 0; k < nb; k++) { ctx.strokeStyle = cols[k]; ctx.lineWidth = ghost ? 0.0035 : 0.0045; if (ghost) ctx.setLineDash([0.02, 0.012]);
    ctx.beginPath(); const f0 = res.frames[0]; ctx.moveTo(f0[k * 8], f0[k * 8 + 1]); for (let i = 1; i <= n; i++) { const f = res.frames[i]; ctx.lineTo(f[k * 8], f[k * 8 + 1]); } ctx.stroke(); ctx.setLineDash([]); }
  if (ghost) return;
  const tNow = n / params.recordHz; let c = 0;
  for (const e of res.events) { if (e.t > tNow || e.type !== 'cushion' || e.i !== 0) continue; c++;
    const f = res.frames[Math.min(res.frames.length - 1, Math.round(e.t * params.recordHz))]; const x = f[0], y = f[1];
    ctx.globalAlpha = 0.45; ctx.fillStyle = '#d6a54a'; ctx.beginPath(); ctx.arc(x, y, 0.016, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, -1); ctx.rotate(TXA * Math.PI / 2); ctx.fillStyle = '#1b1408'; ctx.font = '700 0.022px "Barlow Condensed",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(c), 0, 0.001); ctx.restore(); } }
function cast(px, py, dx, dy) { let best = Infinity, hit = null;
  balls.forEach((b, i) => { if (i === 0) return; const ox = px - b.x, oy = py - b.y, bq = ox * dx + oy * dy, cq = ox * ox + oy * oy - 4 * R * R, disc = bq * bq - cq;
    if (disc > 0) { const t = -bq - Math.sqrt(disc); if (t > 1e-6 && t < best) { best = t; hit = { type: 'ball', i }; } } });
  const lim = R * Math.sqrt(1 - Math.pow((params.cushionH - R) / R, 2));
  [[dx < 0, (lim - px) / dx, 'x'], [dx > 0, (L - lim - px) / dx, 'x'], [dy < 0, (lim - py) / dy, 'y'], [dy > 0, (W - lim - py) / dy, 'y']].forEach(([ok, t, ax]) => { if (ok && t > 1e-6 && t < best) { best = t; hit = { type: 'rail', ax }; } });
  return { t: best, hit }; }
function drawGuide() { const c = balls[0];
  if (st.a !== 0 || st.elev > 8) { const tr = realTrace(); ctx.strokeStyle = 'rgba(214,165,74,.9)'; ctx.lineWidth = 0.003; ctx.setLineDash([0.008, 0.01]);
    ctx.beginPath(); ctx.moveTo(tr.pts[0][0], tr.pts[0][1]); tr.pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); ctx.beginPath(); ctx.arc(tr.end[0], tr.end[1], R, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  const dx = Math.cos(st.phi), dy = Math.sin(st.phi), r = cast(c.x, c.y, dx, dy), ex = c.x + dx * r.t, ey = c.y + dy * r.t;
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.003; ctx.setLineDash([0.018, 0.012]); ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.beginPath(); ctx.arc(ex, ey, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  // where the aim line meets the diamond line on the frame
  const dm = CUSH + (RAIL - CUSH) / 2; const tx = dx > 0 ? (L + dm - c.x) / dx : dx < 0 ? (-dm - c.x) / dx : Infinity, ty = dy > 0 ? (W + dm - c.y) / dy : dy < 0 ? (-dm - c.y) / dy : Infinity, t = Math.min(tx, ty);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(c.x + dx * t, c.y + dy * t); ctx.stroke();
  ctx.fillStyle = '#d6a54a'; ctx.beginPath(); ctx.arc(c.x + dx * t, c.y + dy * t, 0.012, 0, 7); ctx.fill();
  st.aimDia = t === tx ? `${dx > 0 ? '오른쪽' : '왼쪽'} 단 ${dia((c.y + dy * t) / DW)}` : `${dy > 0 ? '위' : '아래'} 장 ${dia((c.x + dx * t) / DL)}`;
  if (r.hit && r.hit.type === 'ball') { const b = balls[r.hit.i]; let nx = b.x - ex, ny = b.y - ey; const m = Math.hypot(nx, ny); ctx.strokeStyle = 'rgba(214,165,74,.85)'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + nx / m * 0.25, b.y + ny / m * 0.25); ctx.stroke(); } }
function drawCue(gap, phi = st.phi, at = null) { const c = at || balls[0], dx = Math.cos(phi), dy = Math.sin(phi), g = gap == null ? R + 0.015 + st.power * 0.12 : gap, sx0 = c.x - dx * g, sy0 = c.y - dy * g, sx1 = c.x - dx * (g + 1.2), sy1 = c.y - dy * (g + 1.2);
  const lg = ctx.createLinearGradient(sx0, sy0, sx1, sy1); lg.addColorStop(0, '#e9eef2'); lg.addColorStop(0.015, '#d9b77a'); lg.addColorStop(0.62, '#a8763c'); lg.addColorStop(0.64, '#2a1a10'); lg.addColorStop(1, '#1a100a');
  if (window.cueNeon && window.cueNeon()) { const hue = (performance.now() / 6) % 360, ng = ctx.createLinearGradient(sx0, sy0, sx1, sy1);   // 초크바르기: 형광 무지개 큐
    for (let k = 0; k <= 6; k++) ng.addColorStop(k / 6, `hsl(${(hue + k * 60) % 360},100%,62%)`); ctx.save(); ctx.lineCap = 'round';
    ctx.shadowColor = `hsl(${hue},100%,60%)`; ctx.shadowBlur = 28 * dpr; ctx.strokeStyle = ng; ctx.globalAlpha = 0.55; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.stroke();
    ctx.globalAlpha = 1; ctx.shadowBlur = 14 * dpr; for (let k = 0; k < 6; k++) { const f0 = k / 6, f1 = (k + 1) / 6; ctx.lineWidth = 0.012 + 0.012 * f0; ctx.beginPath(); ctx.moveTo(sx0 + (sx1 - sx0) * f0, sy0 + (sy1 - sy0) * f0); ctx.lineTo(sx0 + (sx1 - sx0) * f1, sy0 + (sy1 - sy0) * f1); ctx.stroke(); }
    ctx.restore(); return; }
  ctx.strokeStyle = lg; ctx.lineCap = 'round'; for (let k = 0; k < 6; k++) { const f0 = k / 6, f1 = (k + 1) / 6; ctx.lineWidth = 0.011 + 0.012 * f0; ctx.beginPath(); ctx.moveTo(sx0 + (sx1 - sx0) * f0, sy0 + (sy1 - sy0) * f0); ctx.lineTo(sx0 + (sx1 - sx0) * f1, sy0 + (sy1 - sy0) * f1); ctx.stroke(); } ctx.lineCap = 'butt'; }

/* ---------- input ---------- */
let drag = null;
const aimDown = e => { if (play) return; if (!e._w) cv.setPointerCapture(e.pointerId); const p = toWorld(e);
  if (!st.edit && TBP.pick(p)) { drag = null; return; }   /* v3.69 나무틀 위 소품을 누르면 조준 대신 그 물건 큰 그림 */
  if (st.edit) { let k = -1, best = 0.14; balls.forEach((b, i) => { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < best) { best = d; k = i; } }); drag = { k }; return; }
  drag = { aim: true, hist: [] }; aimPoint(p); }; cv.addEventListener('pointerdown', aimDown);
const aimMove = e => { if (!drag) return; const p = toWorld(e); if (drag.aim) { aimPoint(p); drag.hist.push([performance.now(), st.phi]); if (drag.hist.length > 40) drag.hist.shift(); } else if (drag.k >= 0) placeBall(drag.k, p.x, p.y); }; cv.addEventListener('pointermove', aimMove);
// 손가락을 뗄 때 생기는 미세한 흔들림만 되돌림 (마지막 120ms 동안 0.3° 미만 변화일 때)
function settle(hist) { const now = performance.now(); for (let i = hist.length - 1; i >= 0; i--) if (now - hist[i][0] >= 120) { if (Math.abs(st.phi - hist[i][1]) < 0.3 * Math.PI / 180) { st.phi = hist[i][1]; ui(); draw(); } return; } }
const up = () => { const wasBall = drag && drag.k >= 0; if (wasBall) buildPos(); if (drag && drag.aim) settle(drag.hist); drag = null; if (wasBall) draw(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.tbAim = { down: aimDown, move: aimMove, up };   // v3.26 창분리 큰 다이에서도 같은 조작
function aimPoint(p) { const c = balls[0]; let x = p.x, y = p.y;
  if (st.aimMode === 'back') { // 큐 쪽(수구 뒤)을 터치: 손가락 반대 방향으로 조준 → 손가락이 진로를 가리지 않음
    if (Math.hypot(x - c.x, y - c.y) < 0.01) return; st.phi = Math.atan2(c.y - y, c.x - x); draw(); ui(); return; }
  const onFrame = x < -CUSH || x > L + CUSH || y < -CUSH || y > W + CUSH;
  if (onFrame) { const dm = CUSH + (RAIL - CUSH) / 2; // snap to 0.1 diamond on the diamond line
    const dists = [[Math.abs(x + dm), 'l'], [Math.abs(x - L - dm), 'r'], [Math.abs(y + dm), 'b'], [Math.abs(y - W - dm), 't']].sort((a, b) => a[0] - b[0]); const side = dists[0][1];
    if (side === 'l' || side === 'r') { x = side === 'l' ? -dm : L + dm; y = Math.round(Math.min(4, Math.max(0, y / DW)) * 10) / 10 * DW; }
    else { y = side === 'b' ? -dm : W + dm; x = Math.round(Math.min(8, Math.max(0, x / DL)) * 10) / 10 * DL; } }
  if (Math.hypot(x - c.x, y - c.y) < 0.01) return; st.phi = Math.atan2(y - c.y, x - c.x); draw(); ui(); }
function placeBall(k, x, y) { const lim = R * 1.02; if (st.snap) { x = Math.round(x / DL * 4) / 4 * DL; y = Math.round(y / DW * 4) / 4 * DW; }
  x = Math.min(L - lim, Math.max(lim, x)); y = Math.min(W - lim, Math.max(lim, y));
  for (let i = 0; i < balls.length; i++) if (i !== k && Math.hypot(balls[i].x - x, balls[i].y - y) < 2 * R + 0.001) return;
  balls[k].x = x; balls[k].y = y; draw(); buildPos(); }
function buildPos() { $('posFields').innerHTML = balls.map((b, k) => `<span>${NAMES[k]}</span><span style="display:flex;gap:4px"><input id="px${k}" inputmode="decimal" value="${dia(b.x / DL)}" aria-label="${NAMES[k]} 가로"><input id="py${k}" inputmode="decimal" value="${dia(b.y / DW)}" aria-label="${NAMES[k]} 세로"></span>`).join('');
  balls.forEach((b, k) => ['x', 'y'].forEach(ax => { $('p' + ax + k).onchange = e => { const v = parseFloat(e.target.value); if (isNaN(v)) return; const was = st.snap; st.snap = false; placeBall(k, ax === 'x' ? v * DL : b.x, ax === 'y' ? v * DW : b.y); st.snap = was; }; })); }

const OFF_MSG = ['Ball out!!', '홈런입니더 행님', '공 튕겨나갔다', '힘 조테이 홈런', '장외홈런요', '장외', '공 튕기 나갔심더', '밖으로 공 나가뿌네', '공 나갔심더', '공 멀리 날아갔심더'];
const BOUNCE_MSG = ['공이 통통 튑니다', '공이 점프 했어요', '공이 바닥에 서 떠써요', '공이 쿵쿵쿵', '공 점프 했어염', '통통통 튀면서 굴러간다', '축구공처럼 통통 튀면서 구른다'];
const HOP_MIN = 0.004; // 바닥에서 4mm 이상 뜨면 '튐'으로 인정
// 장외된 공은 시작 배치 자리(비어 있으면)나 그 근처 빈 곳에 다시 놓음
// 장외 안내: 공이 나간 순간부터 샷이 끝난 뒤 2초까지 표시
let offTimer = 0;
function showOff(res, oe) { const oc = $('offmsg');
  if (!res.offMsg) res.offMsg = OFF_MSG[Math.floor(Math.random() * OFF_MSG.length)];
  const c = new DOMPoint(L / 2, W * 0.72).matrixTransform(M); oc.textContent = res.offMsg; oc.style.left = (c.x / dpr) + 'px'; oc.style.top = (c.y / dpr) + 'px';
  oc.style.fontSize = Math.max(14, Math.min(48, (rot ? W : L) * scale * 0.9 / 16)) + 'px'; if (oc.hidden) { oc.hidden = false; oc.classList.remove('slide'); void oc.offsetWidth; oc.classList.add('slide'); }
  clearTimeout(offTimer); offTimer = setTimeout(() => { if (!play) oc.hidden = true; }, 2000); }
// 처음으로 공이 바닥에서 뜬 시각 (장외 샷은 제외)
function firstHop(res) { if (res.events.some(e => e.type === 'offtable')) return null; const f = res.frames, nb = f[0].length / 8;
  for (let i = 0; i < f.length; i++) for (let k = 0; k < nb; k++) if (f[i][k * 8 + 2] - res.params.R > HOP_MIN) return i / params.recordHz; return null; }
let bounceTimer = 0;
function showBounce(res) { const el = $('bouncemsg'); if (!res.bounceMsg) res.bounceMsg = BOUNCE_MSG[Math.floor(Math.random() * BOUNCE_MSG.length)];
  const c = new DOMPoint(L / 2, W * 0.28).matrixTransform(M); el.textContent = res.bounceMsg; el.style.left = (c.x / dpr) + 'px'; el.style.top = (c.y / dpr) + 'px';
  el.style.fontSize = Math.max(14, Math.min(44, (rot ? W : L) * scale * 0.9 / 16)) + 'px'; if (el.hidden) { el.hidden = false; el.classList.remove('slide'); void el.offsetWidth; el.classList.add('slide'); } clearTimeout(bounceTimer); bounceTimer = setTimeout(() => { if (!play) el.hidden = true; }, 2000); }
function respotOff(res) { if (res.hopT !== null && res.hopT !== undefined) showBounce(res); const oe = res.events.find(e => e.type === 'offtable'); if (oe) showOff(res, oe); const home = breakBalls();
  balls.forEach((b, k) => { if (!b.off) return; b.off = false; let x = home[k].x, y = home[k].y, tries = 0;
    while (balls.some((o, i) => i !== k && !o.off && Math.hypot(o.x - x, o.y - y) < 2 * R + 0.002) && tries++ < 60) { x = home[k].x + (Math.random() - 0.5) * 0.4; y = home[k].y + (Math.random() - 0.5) * 0.3; }
    b.x = x; b.y = y; b.z = R; }); }
const MISCUE_MSG = ['ㅋㅋ 틱사그리 임돠 행님 ㅋ', '삑사리 낫는데예', '먼데 삑사리 택이가', '삑솨뤼 ㅋㅋ', '삑나따 삑나써', '미스큐 하였습니다 선생님', '미스큐 데쓰네에', '삑사그리??', '뭔데 삑났나', '뭐고 삑이가 아이증말'];
/* ---------- 범위 구분: 일상 / 최대 / 극단 ---------- */
// 힘: 큐 속도 m/s, 당점: 중심에서 거리(반지름 비율), 두께: 1=정면
const ZONES = { speed: [5.0, 6.7],   /* v2.48 초록 끝 5.0(=힘 미스큐 시작) · 빨강 시작 6.7(미스큐 약 5%) — 예전 4.5/6.5 */ spin: [0.40, 0.52], thin: [1 / 8, 1 / 16] };
const ZN = ['일상', '최대', '극단'], ZC = ['z-ok', 'z-max', 'z-ext'];
function zone(kind, v) { const z = ZONES[kind]; if (kind === 'thin') return v >= z[0] ? 0 : v >= z[1] ? 1 : 2; return v <= z[0] ? 0 : v <= z[1] ? 1 : 2; }
function tag(el, z) { el.classList.remove(...ZC); el.classList.add(ZC[z]); }
function powTrack() { const inv = s => Math.pow(Math.max(0, (s - 0.35) / 7.65), 1 / 1.6) * 100, p1 = inv(ZONES.speed[0]), p2 = inv(ZONES.speed[1]);
  $('pow').style.background = `linear-gradient(90deg,var(--good) 0 ${p1}%,#e8b04a ${p1}% ${p2}%,var(--bad) ${p2}% 100%)`; }

/* ---------- 실제 출발 방향 (스쿼트 포함) ---------- */
// 수구만 실제 물리로 굴려서 첫 충돌(공 또는 쿠션)까지의 진짜 경로를 구함: 스쿼트 + 스워브(휘어짐) 모두 반영
let traceCache = null;
function realTrace() { const key = [st.stroke, params.strokeFeel, params.swerveK, params.tipSpinEff, st.phi, st.power, st.a, st.b, st.elev, balls.map(b => b.x + ',' + b.y).join(';'), params.cueEndMass, params.muS].join('|');
  if (traceCache && traceCache.key === key) return traceCache;
  const b = Object.assign({}, balls[0], { q: balls[0].q.slice(), vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });
  BP.strike(params, b, { phi: st.phi, V: cueSpeed(st.power), a: st.a, b: st.b, elev: st.elev * Math.PI / 180, stroke: st.stroke });
  const pts = [[b.x, b.y]], lim = R * Math.sqrt(1 - Math.pow((params.cushionH - R) / R, 2)); let hit = null, n = 0;
  while (n++ < 80000) { BP._int.cloth(params, b, params.dt); b.x += b.vx * params.dt; b.y += b.vy * params.dt; if (b.air) { b.z += b.vz * params.dt; if (b.z <= R) { b.z = R; b.vz = 0; b.air = false; } }
    if (n % 40 === 0) pts.push([b.x, b.y]);
    for (let i = 1; i < balls.length; i++) if (Math.hypot(balls[i].x - b.x, balls[i].y - b.y) < 2 * R) { hit = { i, x: b.x, y: b.y, vx: b.vx, vy: b.vy }; break; }
    if (hit || b.x < lim || b.x > L - lim || b.y < lim || b.y > W - lim || Math.hypot(b.vx, b.vy) < 0.01) break; }
  pts.push([b.x, b.y]); traceCache = { key, pts, hit, end: [b.x, b.y] }; return traceCache; }

/* ---------- thickness (두께) ---------- */
// x = signed lateral offset of the aim line from the 1st object ball centre (+ = aim passes on the left -> hits its left side)
function thickInfo(phi = st.phi) { const c = balls[0], o = balls[st.tgt], dx = o.x - c.x, dy = o.y - c.y, dist = Math.hypot(dx, dy);
  const al = Math.atan2(Math.sin(phi - Math.atan2(dy, dx)), Math.cos(phi - Math.atan2(dy, dx)));
  const x = dist * Math.sin(al), front = Math.cos(al) > 0; return { x, dist, front, f: front && Math.abs(x) < 2 * R ? 1 - Math.abs(x) / (2 * R) : null }; }
function setThick(x) { const c = balls[0], o = balls[st.tgt], dist = Math.hypot(o.x - c.x, o.y - c.y); x = Math.max(-2 * R * 1.3, Math.min(2 * R * 1.3, x));
  if (Math.abs(x) >= dist) return; st.phi = Math.atan2(o.y - c.y, o.x - c.x) + Math.asin(x / dist); ui(); draw(); }
function frac8(f) { const n = Math.round(f * 8); if (n === 8) return '거의 정면'; if (n === 0) return '거의 0'; const g = n % 4 === 0 ? 4 : n % 2 === 0 ? 2 : 1; return (n / g) + '/' + (8 / g); }
const tc = $('thk'), tx = tc.getContext('2d');
// 1적구 자동 선택: 조준선이 처음 닿는 공 (두께 조절 중에는 고정)
function autoTarget() { if (st.tgtMode !== 'auto' || thkDrag) return; const c = balls[0], r = cast(c.x, c.y, Math.cos(st.phi), Math.sin(st.phi));
  if (r.hit && r.hit.type === 'ball') st.tgt = r.hit.i;
  else { const near = OBJ().map(i => { const o = balls[i], d = Math.hypot(o.x - c.x, o.y - c.y), al = Math.atan2(o.y - c.y, o.x - c.x) - st.phi; return [Math.abs(Math.atan2(Math.sin(al), Math.cos(al))), i]; }).sort((p, q) => p[0] - q[0]); st.tgt = near[0][1]; }
  $('tgt').textContent = '자동 · ' + NAMES[st.tgt]; }
function drawThick() { autoTarget(); const w = tc.width, h = tc.height, cx = w / 2, cy = h / 2, r = h * 0.36, k = r / R; tx.clearRect(0, 0, w, h);
  const ti = thickInfo(); tx.strokeStyle = 'rgba(255,255,255,.12)'; tx.lineWidth = 2; tx.beginPath(); tx.moveTo(cx, 4); tx.lineTo(cx, h - 4); tx.stroke();
  const col = COLORS[st.tgt]; let g = tx.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); tx.fillStyle = g; tx.beginPath(); tx.arc(cx, cy, r, 0, 7); tx.fill();
  if (ti.front) { const gx = cx - ti.x * k; tx.fillStyle = 'rgba(255,255,255,.55)'; tx.strokeStyle = '#fff'; tx.lineWidth = 2; tx.beginPath(); tx.arc(gx, cy, r, 0, 7); tx.fill(); tx.stroke(); }
  const lbl = t => !t.front ? '적구가 뒤쪽' : t.f === null ? '안 맞음' : (Math.abs(t.x) < 1e-4 ? '정면' : (t.x > 0 ? '좌 ' : '우 ') + frac8(t.f)) + ' ' + Math.round(t.f * 100) + '%';
  let real = '';
  if (st.a !== 0 || st.elev > 8) { const t = realTrace(), o = balls[st.tgt];
    if (t.hit && t.hit.i === st.tgt) { // contact offset measured across the cue ball's direction at impact
      const sp = Math.hypot(t.hit.vx, t.hit.vy), ux = t.hit.vx / sp, uy = t.hit.vy / sp, rx = o.x - t.hit.x, ry = o.y - t.hit.y, xo = -(ux * ry - uy * rx);
      const f = Math.max(0, 1 - Math.abs(xo) / (2 * R)), tr = { front: true, x: xo, f }; const gx = cx - xo * k;
      tx.setLineDash([5, 4]); tx.strokeStyle = '#d6a54a'; tx.lineWidth = 2; tx.beginPath(); tx.arc(gx, cy, r, 0, 7); tx.stroke(); tx.setLineDash([]); real = ' → 실제 ' + lbl(tr); }
    else real = ' → 실제 ' + (t.hit ? '다른 공에 먼저 맞음' : '안 맞음'); }
  $('thkTxt').textContent = lbl(ti) + real; const zt = ti.front && ti.f !== null ? zone('thin', ti.f) : 0;
  tag($('thkTxt'), zt); if (zt) $('thkTxt').textContent += ' · ' + ZN[zt]; }
let thkDrag = null; const THK_SWEEP = 0.35;   // 범위 밖에서 두께칸 너비만큼 끌면 약 20° 돌아감 (미세 조정은 아래 ◀ ▶ 버튼)
tc.addEventListener('pointerdown', e => { if (play) return; tc.setPointerCapture(e.pointerId); thkDrag = { x: e.clientX, hist: [] }; });
tc.addEventListener('pointermove', e => { if (!thkDrag) return; const dx = e.clientX - thkDrag.x; thkDrag.x = e.clientX; const w = tc.getBoundingClientRect().width;
  // v1.43: 적구 근처(두께 범위 안)면 예전처럼 두께로, 범위 밖(안 맞음·적구가 뒤쪽 = 빈쿠션 겨냥)이면 같은 손놀림으로 큐 방향을 직접 돌림 — 막히지 않고 이어짐
  const ti = thickInfo(), LIM = 2 * R * 1.3, nx = ti.x - dx / w * 4 * R * 0.6;
  if (ti.front && Math.abs(ti.x) <= LIM && Math.abs(nx) <= LIM && Math.abs(nx) < ti.dist) setThick(nx);
  else { const ph = st.phi - dx / w * (ti.front && Math.abs(ti.x) <= LIM ? 4 * R * 0.6 / Math.max(ti.dist, 4 * R) : THK_SWEEP); st.phi = Math.atan2(Math.sin(ph), Math.cos(ph)); ui(); draw(); }
  thkDrag.hist.push([performance.now(), st.phi]); if (thkDrag.hist.length > 40) thkDrag.hist.shift(); });
const thkUp = () => { if (thkDrag) settle(thkDrag.hist); thkDrag = null; }; tc.addEventListener('pointerup', thkUp); tc.addEventListener('pointercancel', thkUp);
document.querySelectorAll('.thkrow button').forEach(b => { let t1, t2; const go = () => { if (play) return; setThick(thickInfo().x - (+b.dataset.k) * 2 * R / 64); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); go(); t1 = setTimeout(() => { t2 = setInterval(go, 60); }, 350); });
  const stop = () => { clearTimeout(t1); clearInterval(t2); }; ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop)); });
// 기준 공 버튼: 자동 → 적구 하나씩 고정 → 다시 자동
$('tgt').onclick = () => { const objs = OBJ(), i = st.tgtMode === 'auto' ? 0 : objs.indexOf(st.tgt) + 1;
  if (i >= objs.length) st.tgtMode = 'auto'; else { st.tgtMode = 'fixed'; st.tgt = objs[i]; $('tgt').textContent = NAMES[st.tgt]; } ui(); };

/* ---------- controls ---------- */
const sc = $('spin'), sx = sc.getContext('2d');
function drawSpin() { const s = 168, c = s / 2, r = 78; sx.clearRect(0, 0, s, s);
  const g = sx.createRadialGradient(c - 24, c - 28, 8, c, c, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#b9c0c9'); sx.fillStyle = g; sx.beginPath(); sx.arc(c, c, r, 0, 7); sx.fill();
  sx.strokeStyle = 'rgba(20,30,45,.35)'; sx.lineWidth = 1.5; sx.beginPath(); sx.moveTo(c - r, c); sx.lineTo(c + r, c); sx.moveTo(c, c - r); sx.lineTo(c, c + r); sx.stroke();
  // 범위 띠: 최대(주황), 극단(빨강)
  const ring = (r0, r1, col) => { sx.fillStyle = col; sx.beginPath(); sx.arc(c, c, r * r1, 0, Math.PI * 2); sx.arc(c, c, r * r0, Math.PI * 2, 0, true); sx.fill(); };
  ring(ZONES.spin[0], ZONES.spin[1], 'rgba(232,176,74,.28)'); ring(ZONES.spin[1], params.miscue, 'rgba(226,103,91,.32)'); ring(params.miscue, 0.92, 'rgba(120,20,20,.45)');
  sx.strokeStyle = 'rgba(20,30,45,.18)'; for (const f of [0.2]) { sx.beginPath(); sx.arc(c, c, r * f, 0, 7); sx.stroke(); }
  sx.setLineDash([5, 5]); sx.strokeStyle = 'rgba(194,54,43,.6)'; sx.beginPath(); sx.arc(c, c, r * params.miscue, 0, 7); sx.stroke(); sx.setLineDash([]);
  sx.fillStyle = '#1d5aa6'; sx.beginPath(); sx.arc(c + st.a * r, c - st.b * r, 9, 0, 7); sx.fill(); sx.strokeStyle = '#fff'; sx.lineWidth = 2; sx.stroke(); }
// v2.50 2회차 참조 표시: 1회차에 친 당점·강도·조준점(다이 점숫자 줄)을 반투명 회전 삼각형으로 — 컴터 매치·멀티가 window.setRefShot 으로 켜고 끔(턴 끝나면 null)
let REF = null; const refEl = {};
function refMk(k, par) { if (!refEl[k]) { if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    const e = document.createElement('span'); e.className = 'refTri'; e.setAttribute('aria-hidden', 'true'); e.title = '1회차';
    e.innerHTML = '<svg viewBox="-12 -12 24 24"><polygon points="0,-10 8.66,5 -8.66,5" fill="rgba(255,206,84,.5)" stroke="rgba(255,255,255,.85)" stroke-width="1.6" stroke-linejoin="round"/></svg>'; par.appendChild(e); refEl[k] = e; }
  return refEl[k]; }
function refAimPt() { if (!REF || REF.cx == null) return null; const dx = Math.cos(REF.phi), dy = Math.sin(REF.phi), dm = CUSH + (RAIL - CUSH) / 2;   /* 1회차 조준선이 나무틀 점숫자 줄과 만나는 곳 (물리 좌표) */
  const tx = dx > 0 ? (L + dm - REF.cx) / dx : dx < 0 ? (-dm - REF.cx) / dx : Infinity, ty = dy > 0 ? (W + dm - REF.cy) / dy : dy < 0 ? (-dm - REF.cy) / dy : Infinity, t = Math.min(tx, ty);
  return isFinite(t) ? { x: REF.cx + dx * t, y: REF.cy + dy * t } : null; }
window.__refAim = () => refAimPt();   /* v3.56 창분리 큰 다이도 같은 자리에 삼각형 */
function refUpd() { if (!REF) { for (const k in refEl) refEl[k].hidden = true; return; }
  const sp = $('spin'); if (sp) { const e = refMk('spin', sp.parentElement), k = sp.clientWidth / 168; e.style.left = sp.offsetLeft + (84 + REF.a * 78) * k + 'px'; e.style.top = sp.offsetTop + (84 - REF.b * 78) * k + 'px'; e.hidden = false; }
  const pw = $('pow'); if (pw) { const e = refMk('pow', pw.parentElement), p = Math.pow(Math.max(0, (REF.V - 0.35) / 7.65), 1 / 1.6); e.style.left = pw.offsetLeft + 11 + (pw.offsetWidth - 22) * Math.min(1, p) + 'px'; e.style.top = pw.offsetTop + pw.offsetHeight / 2 + 'px'; e.hidden = false; }
  const rp = refAimPt(); if (M && rp) { const { x, y } = rp, e = refMk('aim', cv.parentElement);
    e.style.left = cv.offsetLeft + (M.a * x + M.c * y + M.e) / dpr + 'px'; e.style.top = cv.offsetTop + (M.b * x + M.d * y + M.f) / dpr + 'px'; e.hidden = false; } }
window.setRefShot = r => { REF = r && isFinite(r.phi) ? { a: +r.a || 0, b: +r.b || 0, V: +r.V || 0, phi: +r.phi, cx: r.cx, cy: r.cy } : null; refUpd(); if (window.__splPaint) __splPaint(); };
window.addEventListener('resize', () => setTimeout(refUpd, 60));
// 당점: 패드를 누른 곳으로 바로 이동하지 않고, 끄는 만큼 천천히 상대 이동(감도 0.5) → 손가락을 떼도 틀어지지 않음
function setSpin(a, b) { const m = Math.hypot(a, b), lim = 0.9; // 한계(미스큐) 너머까지 움직일 수 있음 if (m > lim) { a *= lim / m; b *= lim / m; }
  st.a = Math.abs(a) < 0.005 ? 0 : a; st.b = Math.abs(b) < 0.005 ? 0 : b; drawSpin(); ui(); if (pTea === 'cassia' && !play) draw(); }   // 결명자차 가이드는 당점도 반영 → 다이를 다시 그려 재계산
// 당점 패드(공과 분리된 조작 영역)와 공 그림 모두 '문지르기' 상대 이동. 패드는 감도 낮게(정밀), 공 그림은 보통
let spinDrag = null;
function spinStart(el, gain) { return e => { el.setPointerCapture(e.pointerId); spinDrag = { el, gain, x: e.clientX, y: e.clientY, hist: [] }; el.classList.add('on'); }; }
function spinMove(e) { if (!spinDrag) return; const dx = e.clientX - spinDrag.x, dy = e.clientY - spinDrag.y; spinDrag.x = e.clientX; spinDrag.y = e.clientY;
  setSpin(st.a + dx * spinDrag.gain, st.b - dy * spinDrag.gain); spinDrag.hist.push([performance.now(), st.a, st.b]); if (spinDrag.hist.length > 40) spinDrag.hist.shift(); }
const spinUp = () => { if (spinDrag) { const now = performance.now(), h = spinDrag.hist;
    for (let i = h.length - 1; i >= 0; i--) if (now - h[i][0] >= 120) { if (Math.hypot(st.a - h[i][1], st.b - h[i][2]) < 0.04) setSpin(h[i][1], h[i][2]); break; }
    spinDrag.el.classList.remove('on'); }
  spinDrag = null; if (pTea === 'cassia' && !play) draw(); };   // 결명자차: 최종 당점으로 가이드 다시 계산
for (const [el, gain] of [[$('spinPad'), 0.004], [sc, 0.007]]) { el.addEventListener('pointerdown', spinStart(el, gain)); el.addEventListener('pointermove', spinMove); el.addEventListener('pointerup', spinUp); el.addEventListener('pointercancel', spinUp); }
$('spinPad').addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { e.preventDefault(); setSpin(st.a + k[0] * 0.02, st.b + k[1] * 0.02); } });
document.querySelectorAll('#spinBtns button[data-da]').forEach(b => { let t1, t2; const go = () => setSpin(st.a + b.dataset.da * 0.02, st.b + b.dataset.db * 0.02);
  b.addEventListener('pointerdown', e => { e.preventDefault(); go(); t1 = setTimeout(() => { t2 = setInterval(go, 70); }, 350); });
  const stop = () => { clearTimeout(t1); clearInterval(t2); }; ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop)); });
$('spinReset').onclick = () => { setSpin(0, 0); };
$('elev').oninput = e => { st.elev = +e.target.value; ui(); };
$('pow').oninput = e => { st.power = e.target.value / 1000; ui(); draw(); };
document.querySelectorAll('#strokeSeg button').forEach(b => b.onclick = () => { st.stroke = b.dataset.s; document.querySelectorAll('#strokeSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); ui(); draw(); });
document.querySelectorAll('#angBtns button').forEach(b => { let t1, t2; const go = () => { if (play) return; st.phi += parseFloat(b.dataset.d) * Math.PI / 180; ui(); draw(); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); go(); t1 = setTimeout(() => { t2 = setInterval(go, 50); }, 350); });
  const stop = () => { clearTimeout(t1); clearInterval(t2); }; ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop)); });
function spinLabel(a, b) { const s = []; if (b > 0.02) s.push('위 ' + Math.round(b * 100)); if (b < -0.02) s.push('아래 ' + Math.round(-b * 100)); if (a > 0.02) s.push('우 ' + Math.round(a * 100)); if (a < -0.02) s.push('좌 ' + Math.round(-a * 100)); return s.join(' · ') || '중앙'; }
function ui() { drawThick(); drawShootBtn(); const zs = zone('spin', Math.hypot(st.a, st.b)), zp = zone('speed', cueSpeed(st.power));
  const pm = BP.miscueProb(params, Math.hypot(st.a, st.b), cueSpeed(st.power));
  $('spinTxt').textContent = spinLabel(st.a, st.b) + (pm > 0 ? ' · 미스큐 ' + Math.round(pm * 100) + '%' : zs ? ' · ' + ZN[zs] : ''); tag($('spinTxt'), zs); tag($('spinPad'), zs); $('elevTxt').textContent = st.elev + '°';
  $('powTxt').textContent = Math.round(st.power * 100) + '% · ' + cueSpeed(st.power).toFixed(2) + ' m/s' + (zp ? ' · ' + ZN[zp] : ''); tag($('powTxt'), zp);
  $('angTxt').textContent = (st.aimDia ? st.aimDia + ' · ' : '') + (((st.phi * 180 / Math.PI) % 360 + 360) % 360).toFixed(2) + '°';
  $('menu').querySelector('[data-t="info"]').disabled = !last;
  $('shoot').disabled = !!play || st.edit; $('replay').disabled = !last || !!play; $('retry').disabled = !before || !!play; }
// v1.66 우롱차 주문 중엔 궤적·가이드 버튼을 눌러도 반응 없음 (흐리게 표시, 소리도 없음)
document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest('#pathBtn'); if (el && pTea === 'ginseng') { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('#pathBtn'); if (el && pTea === 'ginseng') { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
const toggle = (id, key, after) => { $(id).onclick = e => { st[key] = !st[key]; e.currentTarget.setAttribute('aria-pressed', st[key]); after && after(); draw(); }; };
$('aimModeBtn').onclick = () => { st.aimMode = st.aimMode === 'back' ? 'front' : 'back'; $('aimModeBtn').textContent = st.aimMode === 'back' ? '조준: 큐 쪽 터치' : '조준: 진행 쪽 터치'; };
toggle('guideBtn', 'guide'); // 궤적: 켜짐(치는 동안만) ↔ 꺼짐
$('pathBtn').onclick = () => { st.pathMode = st.pathMode === 'off' ? 'last' : 'off'; st.path = st.pathMode !== 'off';   /* v2.47 켜짐(치는 동안만 보임) ↔ 꺼짐 */
  $('pathBtn').textContent = st.path ? '궤적 켜짐' : '궤적 꺼짐'; $('pathBtn').setAttribute('aria-pressed', st.path);
  draw(); }; toggle('numBtn', 'nums'); toggle('soundBtn', 'sound'); toggle('pSnap', 'snap');
$('rspeed').onclick = e => { st.rspeed = { 1: 0.5, 0.5: 0.25, 0.25: 0.1, 0.1: 2, 2: 4, 4: 1 }[st.rspeed]; e.currentTarget.textContent = st.rspeed + 'x'; if (play) play.speed = st.rspeed; };
const DT_TITLE = { place: '공 배치', phys: '물리값', info: '샷 기록' };
function openDrawer(t) { $('drawer').hidden = false; $('dTitle').textContent = DT_TITLE[t]; document.querySelectorAll('#drawer .tab').forEach(x => x.hidden = x.id !== 't-' + t);
  document.querySelectorAll('#menu button').forEach(x => x.setAttribute('aria-pressed', x.dataset.t === t)); }
function closeDrawer() { $('drawer').hidden = true; document.querySelectorAll('#menu button').forEach(x => x.setAttribute('aria-pressed', false)); }
document.querySelectorAll('#menu button').forEach(b => b.onclick = () => { if (!$('drawer').hidden && b.getAttribute('aria-pressed') === 'true') closeDrawer(); else openDrawer(b.dataset.t); });
$('dClose').onclick = closeDrawer;
function setEdit(on) { st.edit = on; $('pEdit').setAttribute('aria-pressed', on); $('pEdit').textContent = on ? '공 옮기기 끄기' : '공 옮기기 켜기'; ui(); draw(); }
$('pEdit').onclick = () => setEdit(!st.edit);
function setMode(m) { if (play || m === mode) return; mode = m; if (!window.IS_MATCH) pItems4(); /* 4구는 초크·다방커피 없음 */ clearSkids(); clearDust(); setTimeout(cushMarks, 0); st.total = 0; $('total').textContent = '누적 0점'; $('total').hidden = m !== 'three'; COLORS = MODES[m].colors; NAMES = MODES[m].names; DOTCOL = DOTS[m]; Object.assign(params, BALL[m]); R = params.R; traceCache = null; balls = breakBalls(true); aimAt(2); last = prev = before = null; st.tgtMode = 'auto';
  document.querySelectorAll('#modeSeg button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === m)); $('verdict').textContent = m === 'four' ? '4구 · 빨강 두 개를 맞히세요' : '샷을 쳐보세요'; $('verdict').className = 'chip';
  buildPos(); ui(); draw(); }
document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => setMode(b.dataset.m));
$('pBreak').onclick = () => { if (play) return; balls = breakBalls(true); aimAt(2); buildPos(); draw(); };
$('pRandom').onclick = () => { if (play) return; balls = breakBalls(); for (let k = 0; k < balls.length; k++) { let ok = false; while (!ok) { const x = 0.1 + Math.random() * (L - 0.2), y = 0.1 + Math.random() * (W - 0.2); ok = balls.every((b, i) => i >= k || Math.hypot(b.x - x, b.y - y) > 0.15); if (ok) { balls[k].x = x; balls[k].y = y; } } } aimAt(1); buildPos(); draw(); };
function buildSliders() { $('sliders').innerHTML = SLIDERS.map(([k, label, mn, mx, stp]) => `<div><div class="row"><span class="lbl">${label}</span><span class="num" id="v-${k}"></span></div><input type="range" id="s-${k}" min="${mn}" max="${mx}" step="${stp}" value="${params[k]}" aria-label="${label}"></div>`).join('');
  SLIDERS.forEach(([k, , , , stp, mul]) => { const el = $('s-' + k); const dec = Math.max(0, Math.ceil(-Math.log10(stp * (mul || 1)))); const show = () => { $('v-' + k).textContent = (params[k] * (mul || 1)).toFixed(dec); };
    el.value = params[k]; show(); el.oninput = () => { params[k] = +el.value; show(); }; }); }
/* ---------- 물리값 잠금 ----------
   이 기기 안에서만 동작하는 잠금. 비밀번호는 원문이 아닌 SHA-256 해시로 보관 */
let pwHash = null, physUnlocked = false;
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('carom-lab:' + s)); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function pwInit() { try { pwHash = localStorage.getItem('physPwHash'); } catch (e) {} if (!pwHash) pwHash = 'cc62efacc701a089e4ab8fe818b1d2356d28cd92b777a91cc1f64e0c4ac4b0e7'; // 기본 비밀번호의 해시 (원문은 코드에 남기지 않음)
  try { physUnlocked = sessionStorage.getItem('physUnlocked') === pwHash; } catch (e) {} physView(); }
function physView() { $('physLock').hidden = physUnlocked; $('physBody').hidden = !physUnlocked; }
$('physLock').addEventListener('submit', async e => { e.preventDefault(); const ok = (await sha($('pwIn').value.trim())) === pwHash; $('pwErr').hidden = ok; $('pwIn').value = '';
  if (ok) { physUnlocked = true; try { sessionStorage.setItem('physUnlocked', pwHash); } catch (er) {} physView(); } });
$('physLockBtn').onclick = () => { physUnlocked = false; try { sessionStorage.removeItem('physUnlocked'); } catch (e) {} $('pwChange').hidden = true; physView(); };
$('pwChangeBtn').onclick = () => { $('pwChange').hidden = !$('pwChange').hidden; $('pwMsg').textContent = ''; };
$('pwChange').addEventListener('submit', async e => { e.preventDefault(); const a1 = $('pwNew1').value.trim(), a2 = $('pwNew2').value.trim();
  if (a1.length < 4) { $('pwMsg').textContent = '4자리 이상으로 입력하세요.'; return; } if (a1 !== a2) { $('pwMsg').textContent = '두 번 입력한 비밀번호가 다릅니다.'; return; }
  pwHash = await sha(a1); try { localStorage.setItem('physPwHash', pwHash); sessionStorage.setItem('physUnlocked', pwHash); } catch (er) {}
  $('pwNew1').value = $('pwNew2').value = ''; $('pwMsg').textContent = '비밀번호를 바꿨습니다.'; });
pwInit();

$('cond').onchange = e => { Object.assign(params, COND[e.target.value]); buildSliders(); };
$('physReset').onclick = () => { params = Object.assign({}, D, BALL[mode]); $('cond').value = 'normal'; buildSliders(); drawSpin(); };

/* ---------- sound: 합성 음향 (페놀 수지 공 '딱', 쿠션 '퉁', 가죽 팁 '톡', 천 위 구름 소리, 실내 잔향) ---------- */
const AU = { ctx: null };
function audioInit() { if (AU.ctx) return AU.ctx; let C; try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.12;
  const master = C.createGain(); master.gain.value = 0.9; master.connect(comp).connect(C.destination);
  // room reverb: generated impulse response (당구장 실내 느낌)
  const len = Math.floor(C.sampleRate * 0.7), ir = C.createBuffer(2, len, C.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < 600 ? i / 600 : 1); } }
  const verb = C.createConvolver(); verb.buffer = ir; const wet = C.createGain(); wet.gain.value = 0.16; verb.connect(wet).connect(master);
  const dry = C.createGain(); dry.connect(master); const send = C.createGain(); send.connect(verb);
  const noise = C.createBuffer(1, C.sampleRate, C.sampleRate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // rolling rumble (continuous, gain follows ball speed)
  const rs = C.createBufferSource(); rs.buffer = noise; rs.loop = true; const rf = C.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 380; rf.Q.value = 0.7;
  const rf2 = C.createBiquadFilter(); rf2.type = 'highpass'; rf2.frequency.value = 60; const rg = C.createGain(); rg.gain.value = 0; rs.connect(rf).connect(rf2).connect(rg).connect(dry); rs.start();
  Object.assign(AU, { ctx: C, dry, send, noise, roll: rg, clacks: [] });
  // 녹음된 공-공 충돌음 디코딩
  if (typeof CLACK_WAV !== 'undefined') CLACK_WAV.forEach(u => { try { const bin = atob(u.split(',')[1]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    C.decodeAudioData(buf.buffer).then(b => AU.clacks.push(b)).catch(() => {}); } catch (e) {} });
  const dec = (u, fn) => { try { const bin = atob(u.split(',')[1]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); C.decodeAudioData(buf.buffer).then(fn).catch(() => {}); } catch (e) {} };
  if (typeof CUSHION_WAV !== 'undefined') dec(CUSHION_WAV, b => AU.cushion = b);
  if (typeof ROLL_WAV !== 'undefined') dec(ROLL_WAV, b => { // 녹음된 구름 소리로 교체 (반복 재생, 속도 따라 크기·음높이)
    const s = C.createBufferSource(); s.buffer = b; s.loop = true; const g = C.createGain(); g.gain.value = 0; s.connect(g).connect(AU.dry); s.start();
    AU.rollSrc = s; AU.rollRec = g; AU.roll.gain.value = 0; });
  return C; }
function sample(t0, buf, amp, rate, lp, wet) { const C = AU.ctx, s = C.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; const g = C.createGain(); g.gain.value = amp; s.connect(f).connect(g); out(g, wet); s.start(t0); }
function out(node, wetAmt) { const B = AU.cur || AU; node.connect(B.dry); if (wetAmt) { const g = AU.ctx.createGain(); g.gain.value = wetAmt; node.connect(g).connect(B.send); } }
// v1.57 효과음 밸런스: 소리마다 실제 크기(라우드니스)를 재서 맞춘 배율. 기준 — 큰 이벤트 -18 · 공 충돌 -21 · 큐 -22 · 쿠션 -23 · 버튼 -24 · 구름 -30 (K가중 0.1초 최대, LUFS)
const SND_MIX = { ball: 5.7, cue: 8.2, cushion: 1.97, miscue: 4.4, land: 0.85, offtable: 0.68 };
function sndBus(kind) { const m = SND_MIX[kind] || 1; if (m === 1) return null; AU.bus = AU.bus || {}; if (AU.bus[kind]) return AU.bus[kind];
  const C = AU.ctx, d = C.createGain(), w = C.createGain(); d.gain.value = m; w.gain.value = m; d.connect(AU.dry); w.connect(AU.send); return (AU.bus[kind] = { dry: d, send: w }); }
function tone(t0, f, dur, amp, wet, fEnd) { const C = AU.ctx, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(f, t0); if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.0008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); out(g, wet); o.start(t0); o.stop(t0 + dur + 0.02); }
function burst(t0, dur, amp, type, freq, q, wet) { const C = AU.ctx, s = C.createBufferSource(); s.buffer = AU.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = C.createGain(); g.gain.setValueAtTime(amp, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g); out(g, wet); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02); }
// v1.45 둥글레차 궤도 득점 효과음 — 후보 C '뾰롱' (위로 튀는 방울, 0.3초). 소리 설정(st.sound)을 따름
function orbitSnd() { if (!st.sound) return; const C = audioInit(); if (!C) return; if (C.state === 'suspended') C.resume();
  const t = C.currentTime + 0.01, o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.13);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.57, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g); g.connect(AU.dry); o.start(t); o.stop(t + 0.3); }
// v1.55 당구 치는 화면의 상단 메뉴(#topbar·추가옵션 모음)만: 메인메뉴 '옵션' 드롭다운 열 때와 같은 '뽁↑' (600→1150Hz 0.1초)
function popSnd() { if (!st.sound) return; const C = audioInit(); if (!C) return; if (C.state === 'suspended') C.resume();
  const t = C.currentTime + 0.005, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(1150, t + 0.06);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.243, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g); g.connect(C.destination); o.start(t); o.stop(t + 0.12); }
document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest('#topbar button, #topbar a[href], #topbar [role=button], #moreBox button, #moreBox label'); if (!el || el.disabled) return; popSnd(); }, true);
function snd(kind, speed) { if (!st.sound) return; const C = audioInit(); if (!C) return; AU.cur = sndBus(kind); try { snd0(kind, speed); } finally { AU.cur = null; } }
function snd0(kind, speed) { const C = AU.ctx; if (C.state === 'suspended') C.resume();
  const t0 = C.currentTime + 0.005, v = Math.min(1, Math.pow(Math.max(0.02, speed) / 4, 0.75)), j = 1 + (Math.random() - 0.5) * 0.06;
  const four = ((play && play.res.mode) || mode) === 'four';
  if (four && kind === 'ball') { // 4구 공(65.5mm·더 무거움): 같은 녹음을 낮은 음높이로 + 굵은 몸통 울림 → 더 두툼한 '퍽딱'
    if (AU.clacks.length) sample(t0, AU.clacks[0], 0.9 * v, 0.8 * j, 1800 + 9000 * Math.min(1, v * 1.2), 0.32);
    else { burst(t0, 0.008, 0.55 * v, 'bandpass', 1450, 1.1, 0.3); tone(t0, 1480 * j, 0.03, 0.35 * v, 0.3); }
    tone(t0, 640 * j, 0.06, 0.26 * v, 0.35); tone(t0, 230 * j, 0.05, 0.22 * v, 0.2, 170); return; }
  if (four && kind === 'cue') { burst(t0, 0.014, 0.5 * v, 'bandpass', 1350, 1.3, 0.25); tone(t0, 620 * j, 0.06, 0.26 * v, 0.3); tone(t0, 1240 * j, 0.03, 0.1 * v, 0.3); return; }
  if (four && kind === 'cushion') { tone(t0, 128 * j, 0.13, 0.6 * v, 0.25, 75); burst(t0, 0.055, 0.38 * v, 'lowpass', 460, 0.8, 0.2); tone(t0 + 0.002, 360 * j, 0.08, 0.1 * v, 0.4); return; }
  if (kind === 'ball' && AU.clacks.length) { // 공-공: 실제 녹음 사용. 약하게 맞을수록 고음이 줄어 둔하게, 매번 미세하게 다른 음높이
    sample(t0, AU.clacks[Math.floor(Math.random() * AU.clacks.length)], 0.95 * v, j, 2200 + 14000 * Math.min(1, v * 1.2), 0.28);
  } else if (kind === 'ball') { // (녹음 로딩 전 대체) 녹음 분석값: 1.85kHz·0.85kHz 중심, 6~8ms 안에 급감쇠
    burst(t0, 0.006, 0.6 * v, 'bandpass', 1850, 1.2, 0.3); tone(t0, 1850 * j, 0.022, 0.4 * v, 0.3); tone(t0, 850 * j, 0.03, 0.3 * v, 0.35);
  } else if (kind === 'cushion' && AU.cushion) { // 쿠션: 실제 녹음
    sample(t0, AU.cushion, 1.0 * v, j, 900 + 9000 * Math.min(1, v * 1.3), 0.22);
  } else if (kind === 'cushion') { // (녹음 로딩 전 대체) 고무가 받는 둔탁한 저음 + 레일 나무 울림
    tone(t0, 150 * j, 0.11, 0.55 * v, 0.25, 85); burst(t0, 0.05, 0.35 * v, 'lowpass', 520, 0.8, 0.2); tone(t0 + 0.002, 410 * j, 0.07, 0.10 * v, 0.4);
  } else if (kind === 'cue') { // 가죽 팁 '톡' + 큐 나무 공진
    burst(t0, 0.012, 0.45 * v, 'bandpass', 1700, 1.4, 0.25); tone(t0, 760 * j, 0.05, 0.22 * v, 0.3); tone(t0, 1520 * j, 0.025, 0.09 * v, 0.3);
  } else if (kind === 'miscue') { // 미스큐 (제작자 선택: 후보 7번 '틱! 휙') — 짧고 큰 쇳소리 '틱!' 뒤에 큐가 허공을 가르는 '휙'
    const C = AU.ctx, o = C.createOscillator(), g = C.createGain(); o.type = 'square'; o.frequency.setValueAtTime(3800 * j, t0); o.frequency.exponentialRampToValueAtTime(2900, t0 + 0.018);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.3, t0 + 0.0003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018); o.connect(g); out(g, 0); o.start(t0); o.stop(t0 + 0.04);
    burst(t0, 0.004, 1.0, 'highpass', 4200, 0.7, 0); burst(t0, 0.02, 0.8, 'bandpass', 3600, 14, 0.05);     // '틱!'
    const s = C.createBufferSource(); s.buffer = AU.noise; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; // '휙' (올라가는 바람 소리)
    f.frequency.setValueAtTime(900, t0 + 0.02); f.frequency.exponentialRampToValueAtTime(2600, t0 + 0.24); const g2 = C.createGain();
    g2.gain.setValueAtTime(0.55, t0 + 0.02); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24); s.connect(f).connect(g2); out(g2, 0.15); s.start(t0 + 0.02, Math.random() * 0.5); s.stop(t0 + 0.26);
  } else if (kind === 'offtable') { // 장외: 공이 날아가(화면 쪽으로 커지는 연출이 최대일 때) 유리를 '와장창' 깨뜨림
    const t = t0 + 0.5, G = 0.5;
    burst(t, 0.07, 1.0 * G, 'highpass', 1800, 0.6, 0.3);              // 깨지는 순간의 '쨍!' 충격
    burst(t, 0.18, 0.7 * G, 'bandpass', 3200, 1.2, 0.4);             // 와자작 부서지는 잡음
    burst(t, 0.05, 0.6 * G, 'lowpass', 400, 0.8, 0.2); tone(t, 140, 0.08, 0.45 * G, 0.2, 70); // 맞는 순간 묵직한 몸통
    for (let k = 0; k < 46; k++) { const u = Math.pow(Math.random(), 1.8), tk = t + 0.01 + u * 1.1, a = 0.32 * G * (1 - u * 0.8) * (0.5 + Math.random() * 0.5); // 흩어지는 유리 조각 '찰랑찰랑'
      const f = 2400 + Math.random() * 6500; tone(tk, f, 0.04 + Math.random() * 0.12, a, 0.45); if (Math.random() < 0.5) tone(tk, f * 1.47, 0.03, a * 0.5, 0.4);
      if (Math.random() < 0.35) burst(tk, 0.012, a * 0.8, 'highpass', 5000, 0.7, 0.3); }
  } else if (kind === 'land') { // 바닥에 튀는 소리: 묵직한 '쿵' — 깊은 저음이 아래로 꺼지며 울림 (고음 없음)
    const lv = Math.min(1, 0.35 + speed * 1.2), f = four ? 0.88 : 1;
    tone(t0, 95 * f * j, 0.22, 0.95 * lv, 0.35, 48 * f);      // 몸통 저음 (아래로 떨어지는 음)
    tone(t0, 160 * f * j, 0.12, 0.45 * lv, 0.3, 85 * f);      // 두께감
    burst(t0, 0.09, 0.5 * lv, 'lowpass', 220, 0.9, 0.3);      // 둔탁한 충격
    tone(t0 + 0.03, 62 * f, 0.16, 0.35 * lv, 0.4, 40); } }
function rollSound(sum) { if (!AU.ctx) return; const on = st.sound ? 1 : 0, t = AU.ctx.currentTime;
  if (AU.rollRec) { AU.rollRec.gain.setTargetAtTime(on * Math.min(1.6, Math.pow(sum / 2.5, 0.8) * 1.27), t, 0.06); AU.rollSrc.playbackRate.setTargetAtTime(0.85 + 0.3 * Math.min(1, sum / 3), t, 0.1); }
  else AU.roll.gain.setTargetAtTime(on * Math.min(0.4, sum * 0.082), t, 0.05); }

/* ---------- shot / playback ---------- */
// ---- 초크 스키드 마크 (눈요기 효과, 게임 결과엔 영향 없음) ----
// 하단 당점을 주황 구간(중심에서 0.40R) 이상 주면 큐 끝이 다이 바닥을 쓸며 파란 초크 자국이 일자로 남음. 아래로 갈수록 잘 생김(약 20% → 95%).
// 물리 계산용 난수(roll)와는 따로 뽑음. 다이에 남은 자국은 그 턴이 끝나면 지움(멀티: 턴 종료·리플레이 화면엔 안 보임)
let skids = [];
const SKID_RNG = () => (window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : Math.random();
// 자국 하나 만들기: 난수 함수(rnd)를 받아서 — 연습은 진짜 난수, 멀티는 '경기+샷번호' 씨앗 난수라 세 폰에서 똑같은 자국이 나옴
function makeSkid(x, y, shot, rnd) { const d = -shot.b, z0 = ZONES.spin[0], z1 = params.miscue || 0.6; if (d < z0) return null;
  const pr = Math.min(0.95, 0.2 + 0.75 * Math.min(1, (d - z0) / Math.max(0.05, z1 - z0))); if (rnd() >= pr) return null;
  const len = 0.08 + 0.08 * Math.min(1, shot.V / 5) + 0.04 * rnd(), strands = [];
  for (let k = 0; k < 5; k++) strands.push({ off: (rnd() - 0.5) * 0.012, a0: 0.3 + 0.4 * rnd(), cut: 0.6 + 0.4 * rnd(), w: 0.004 + 0.004 * rnd() });
  return { x, y, phi: shot.phi + (rnd() - 0.5) * 0.02, len, strands }; }
function maybeSkid(shot) { if (window.skidVisible && !window.skidVisible()) return; if (window.skidLive) return window.skidLive(shot);
  const s = makeSkid(balls[0].x, balls[0].y, shot, SKID_RNG); if (s) { skids.push(s); if (skids.length > 12) skids.shift(); } }
function clearSkids() { skids = []; }
function drawSkids() { if (!skids.length || (window.skidVisible && !window.skidVisible())) return; ctx.save(); ctx.lineCap = 'round';
  for (const s of skids) { const fa = s.fade ?? 1; if (fa <= 0) continue; const dx = Math.cos(s.phi), dy = Math.sin(s.phi), nx = -dy, ny = dx, x0 = s.x - dx * R * 0.6, y0 = s.y - dy * R * 0.6;
    for (const t of s.strands) { const ex = x0 + dx * s.len * t.cut, ey = y0 + dy * s.len * t.cut, g = ctx.createLinearGradient(x0, y0, ex, ey);
      g.addColorStop(0, `rgba(205,232,255,${t.a0 * fa})`); g.addColorStop(0.65, `rgba(170,210,255,${t.a0 * 0.7 * fa})`); g.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = t.w; ctx.beginPath(); ctx.moveTo(x0 + nx * t.off, y0 + ny * t.off); ctx.lineTo(ex + nx * t.off, ey + ny * t.off); ctx.stroke(); } }
  ctx.restore(); }
// ---- v1.60 초크 가루 (눈요기 효과, 게임 결과엔 영향 없음) — 초크 바른 샷(shot.boost)에서 큐 끝이 수구를 때리는 순간 파란 가루가 튀고(김피디 선택: C 듬뿍)
// 공중에 잠깐 떴다가 다이에 내려앉아 옅은 점으로 남음. 남은 자국은 스키드 마크처럼 샷마다 조금씩 옅어져 15샷째에 사라짐
// 모양은 난수 함수(rnd)로 정함 — 연습은 진짜 난수, 멀티는 '경기+샷번호' 씨앗 난수라 세 폰에서 똑같은 자리에 남음
const DUST_KEEP = 15, DUST_DT = 1 / 120; let dusts = [], dustN = 0, dustRaf = 0;
function makeDust(x, y, phi, rnd) { const s = R / 26, bx = -Math.cos(phi), by = -Math.sin(phi), hx = x + bx * R, hy = y + by * R, back = phi + Math.PI, P = [], puffs = [];
  for (let i = 0; i < 160; i++) { const big = rnd() < 0.28, a = back + (rnd() - 0.5) * Math.PI * 1.5, sp = (big ? 90 : 160) * (0.3 + rnd()) * 1.4 * s;
    P.push({ x: hx + (rnd() - 0.5) * 8 * s, y: hy + (rnd() - 0.5) * 8 * s, z: (2 + rnd() * 6) * s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (60 + rnd() * 140) * s,
      r: (big ? 1.6 + rnd() * 1.6 : 0.7 + rnd() * 0.9) * s, big, keep: big || rnd() < 0.35 }); }
  for (let i = 0; i < 9; i++) { const o = (6 + rnd() * 14) * s, q = (rnd() - 0.5) * 20 * s; puffs.push({ x: hx + bx * o - by * q, y: hy + by * o + bx * q, r0: 6 * s, gr: (62 + rnd() * 18) * s, a: 0.31, dur: 1.95 }); }
  return { P, puffs, specks: [], t: 0, s, live: true, fade: 1 }; }
function dustStep(d) { const s = d.s, dt = DUST_DT; let alive = 0;
  for (const p of d.P) { if (p.done) continue; const dr = Math.exp(-(p.big ? 1.6 : 3.8) * dt); p.vx *= dr; p.vy *= dr;
    p.vz -= (p.big ? 520 : 140) * s * dt; p.vz *= Math.exp(-(p.big ? 0.5 : 2.5) * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.z <= 0) { p.done = true; if (p.keep) d.specks.push({ x: p.x, y: p.y, r: p.r * (p.big ? 0.9 : 0.7), a: p.big ? 0.55 : 0.3 }); } else alive++; }
  d.t += dt; if (!alive && d.t > 2) { d.live = false; d.P = []; } }
function settleDust(d) { let k = 0; while (d.live && k++ < 1200) dustStep(d); return d; }
function clearDust() { dusts = []; }
function maybeDust(shot) { if (window.skidVisible && !window.skidVisible()) return; if (window.dustLive) return window.dustLive(shot);
  dustN++; dusts.forEach(d => { d.fade = 1 - (dustN - d.n) / DUST_KEEP; }); dusts = dusts.filter(d => d.fade > 0);
  if (shot.boost) { const d = makeDust(balls[0].x, balls[0].y, shot.phi, SKID_RNG); d.n = dustN; d.made = performance.now(); dusts.push(d); } }
function drawDust() { if (!dusts.length || (window.skidVisible && !window.skidVisible())) return; const now = performance.now(); let air = false; ctx.save();
  const tf = ctx.getTransform(), mr = 0.8 * (window.devicePixelRatio || 1) / (Math.hypot(tf.a, tf.b) || 1);   // 폰 화면에서도 보이게 가루 점은 최소 0.8px
  for (const d of dusts) { const fa = d.fade ?? 1; if (fa <= 0) continue;
    if (d.live) { if (d.t0 == null && (play || now - (d.made || now) > 400)) { d.t0 = now; d.spd = (play && play.speed) || 1; }
      if (d.t0 != null) { const tt = (now - d.t0) / 1000 * d.spd; let k = 0; while (d.live && d.t < tt && k++ < 240) dustStep(d); } air = air || d.live; }
    ctx.fillStyle = 'rgb(150,205,255)'; for (const p of d.specks) { ctx.globalAlpha = p.a * fa; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(p.r, mr), 0, 7); ctx.fill(); }   // 내려앉은 가루
    if (d.live && d.t0 != null) { const s = d.s;
      for (const p of d.P) { if (p.done) continue; const h = p.z * 0.35;   // 공중에 뜬 가루: 높이만큼 위로 + 그림자
        ctx.globalAlpha = 0.18; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
        ctx.globalAlpha = p.big ? 0.95 : 0.75; ctx.fillStyle = 'rgb(170,220,255)'; ctx.beginPath(); ctx.arc(p.x, p.y - h, Math.max(p.r, mr * 0.8) * (1 + p.z / (160 * s)), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; for (const q of d.puffs) { const k = d.t / q.dur; if (k >= 1) continue; const r = q.r0 + q.gr * Math.sqrt(k), a = q.a * (1 - k) * (1 - k), cy = q.y - 10 * s * k;   // '퍽' 파란 연기
        const g = ctx.createRadialGradient(q.x, cy, 0, q.x, cy, r); g.addColorStop(0, `rgba(150,205,255,${a})`); g.addColorStop(1, 'rgba(150,205,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, cy, r, 0, 7); ctx.fill(); } } }
  ctx.restore(); if (air && !play && !dustRaf) dustRaf = requestAnimationFrame(() => { dustRaf = 0; draw(); }); }
// 초크바르기 샷: 미스큐 없음 + 공이 다이에 붙어 다님(점프·장외 없음). 리플레이도 같은 조건으로 다시 계산
// ---- 1인 연습 초크바르기: 이벤트 화면 없이 바로 적용, 다음 1샷 동안만 (미스큐 0·점프 없음·득점 ×1.5, 커피 쿠폰 없음). 멀티에선 match_app.js 가 대신함
let pBoost = false;
window.cueNeon = () => pBoost; window.shotBoost = () => pBoost;
{ const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = 'chalkBtn'; $('modeSeg').after(b); b.onclick = () => pChalkAsk(); }
// 연습 4구: 초크·다방커피 없음 → 버튼·다이 위 초크 숨기고 걸어 둔 효과 취소. 3쿠션으로 돌아오면 다시
function pItems4() { const f = mode === 'four'; if (f) { pBoost = false; pTea = null; chalks = []; } else { if (!chalks.length) chalks = makeChalks(Math.random, 1); if (window.SIM_MODE && !simTeaOff && !pTea) pTea = 'cassia'; }   // 시뮬레이터 3쿠션: 결명자차 기본 ON
  const b = $('chalkBtn'), t = $('teaBtn'); if (b) b.hidden = f; if (t) t.hidden = f; ['teaBox', 'teaMsg'].forEach(id => { const e = $(id); if (e && f) e.hidden = true; }); pChalkUI(); teaUI(); }
function pChalkUI() { const b = $('chalkBtn'); if (window.IS_MATCH) return; b.textContent = pBoost ? '🧊 초크 ON (1샷)' : '🧊 초크바르기 (1)'; b.classList.toggle('on', pBoost); }
// v1.51 초크바르기 메뉴표: 주문 확인창에 특징·혜택을 표로 (혼자 연습하기·멀티 공통)
window.chalkInfoHtml = (match, n) => { const row = (ic, h, t) => `<span class="cr"><i>${ic}</i><span class="ch">${h}</span><span class="cd">${t}</span></span>`;
  return `<span class="cmh">🧊 초크바르기 메뉴${match ? ` <small>남은 초크 <b>${n}개</b></small>` : ''}</span><span class="ctbl">` +
    row('🎯', '샷 기술지원', '큐가 <b>무지개 형광빛</b> · <b>미스큐 0%</b> (당점을 어디 줘도) · 공이 다이 <b>바닥에 착 붙어요</b> (안 튀고 장외 없음)') +
    row('🏆', '득점하면', '점수 <b>×1.5</b> (1점→1.5 · 2점→3 · 3점→4.5)' + (match ? ' · 2회차 득점도 ×1.5' : '')) +
    (match ? row('🔁', '얼마나 가나', '<b>이번 턴 내내</b> — 1회차 실패해도 2회차는 초크, 득점하면 다음 샷도 초크 유지') +
      row('❌', '실패하면', '<b>2회차까지 실패</b>하면 해제 → 다음 사람 차례 (얻은 점수·이용권은 그대로)') +
      row('☕', '보너스', '초크 턴 득점 <b>2번마다 다방커피 이용권 1장</b> (여러 턴 합산)') +
      row('🧊', '초크 충전', '한 턴에 <b>3점마다 초크 +1</b> (다방커피 샷 점수는 제외)') +
      row('⚠️', '알아두기', '<b>1회차 샷</b>에서만 · 초크 <b>1개</b> 소모 · 다방커피와 함께 못 써요 · 3쿠션 전용')
    : row('🔁', '얼마나 가나', '연습에선 <b>다음 1샷</b>만') +
      row('⚠️', '알아두기', '연습에선 초크가 안 줄어요 · 다방커피와 함께 못 써요') +
      row('📌', '멀티게임에선', '그 턴 내내 초크 · 2회차까지 실패하면 해제 · 득점 2번마다 ☕ 이용권 · 한 턴 3점마다 초크 +1')) + '</span><span class="cq">초크바르기 하시겠어요?</span>'; };
function pChalkAsk() { if (window.IS_MATCH || play) return; const q = $('chalkQ');
  $('chalkAsk').classList.remove('wide');
  if (pBoost || pTea) { q.textContent = pBoost ? '이미 초크를 발랐어요. 다음 1샷 동안 효과가 있어요.' : '다방커피를 마신 샷에는 초크를 쓸 수 없어요. (둘은 함께 못 써요)'; $('chalkBtns').className = 'btns one'; $('chalkNo').textContent = '확인'; $('chalkYes').hidden = true; }
  else { q.innerHTML = chalkInfoHtml(false); $('chalkAsk').classList.add('wide'); $('chalkBtns').className = 'btns'; $('chalkNo').textContent = 'NO'; $('chalkYes').hidden = false; }
  $('chalkAsk').hidden = false; }
$('chalkNo').onclick = () => { $('chalkAsk').hidden = true; };
$('chalkYes').onclick = () => { $('chalkAsk').hidden = true; pBoost = true; pChalkUI(); draw(); };
$('view').addEventListener('pointerdown', e => { if (window.IS_MATCH || play || e.target !== cv || !chalks.length) return;
  const p = toWorld(e); if (chalks.some(c => Math.hypot(c.x - p.x, c.y - p.y) < CHALK_S * 0.95)) { e.stopPropagation(); e.preventDefault(); pChalkAsk(); } }, true);
pChalkUI();
/* ---------- 다방커피 (혼자 연습하기 전용) ----------
   결명자차(cassia): 다음 1샷 동안 실제 물리로 굴린 긴 예상 경로(수구 컨택 4번째까지 + 그 뒤 방향만 짧게) · 득점하면 일괄 4점 (v1.66, 예전 ×2·×3)
   둥글레차(orbit): 수구 둘레 반지름 4R 위성 궤도 — 1적구를 맞힌 뒤(3쿠션은 쿠션 3번 채운 뒤) 궤도가 2적구에 닿으면 득점(물리 반응 없음) · 득점하면 일괄 5점 (v1.46, 예전 ×3)
   우롱차(ginseng): 2·3점짜리 샷으로 득점하면 상대 2명에게서 3점씩 빼앗아 +6 (1점짜리 득점은 그냥 1점) */
let pTea = null, simTeaOff = false;   // simTeaOff: 시뮬레이터에서 사용자가 다방커피를 끈 상태
const TEA = { cassia: { name: '결명자차', icon: '🍵', msg: '오빠야 결명자차 시력에 차암 조타 아인교 ㅋ,<br>하이틴', eff: '이번 1샷(1회차): 수구 예상 경로가 길게 보여요 (쿠션·공 컨택 4번째까지 + 그 뒤 방향만) · 득점하면 몇 점짜리든 일괄 4점', d: '눈이 좋아져요 · 예상 경로가 컨택 4번째까지 길게 보임 · 득점하면 일괄 4점' },
  orbit: { name: '둥글레차', icon: '🫖', msg: '어빠 안녕하세여 둥굴둥굴하이 둥굴레차 ㅋ,<br>하이틴', eff: '이번 1샷(1회차): 수구 둘레에 큰 궤도가 생겨요. 1적구를 맞히고 쿠션 3번 뒤 궤도가 2적구에 닿기만 해도 득점 · 득점하면 일괄 5점', d: '수구 둘레 큰 궤도 · 궤도가 2적구에 닿기만 해도 득점 · 득점하면 일괄 5점' },
  ginseng: { name: '우롱차', icon: '🥤', msg: '우롱해버렷 ㅋ', eff: '이번 1샷(1회차): 예상 경로·지난 궤적 꺼짐 · 2점·3점짜리(빈쿠션) 샷으로 득점하면 상대 2명에게서 3점씩 빼앗아 +6점 (1점짜리 득점이면 효과 없음)', d: '3쿠션 2·3점짜리(빈쿠션) 득점 시 상대 2명에게서 3점씩 빼앗아 +6' } };
// 우롱차 보너스: 2·3점짜리 샷 득점일 때만 +6 (상대 둘은 3점씩 잃음, 0점 아래로는 안 내려감 — 그래도 나는 6점 그대로)
// 다방커피 ON(주문 뒤 ~ 그 샷이 끝날 때까지, 다시보기 포함): 쿠션 띠를 무지개 그라데이션이 빙글빙글 돌게
// v1.70 메뉴표 차 아이콘 = 김피디가 준 인물 사진 (132px JPEG 내장 — 멀티 게임 파일도 단독으로 동작)
const TEA_FACE = {"cassia": "data:image\/jpeg;base64,\/9j\/4AAQSkZJRgABAQAAAQABAAD\/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST\/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT\/wAARCACEAIQDASIAAhEBAxEB\/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL\/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6\/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL\/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6\/9oADAMBAAIRAxEAPwDxenCowauJBbsgKzvux\/c4\/nUSkluZKN9iAcnA616H4O8EaFq8cEt1fX7yfM7wxW+7j+EfXrn8K4OZH02KO4kGVlB2EdfTv0NGneINTsRIbS6uI2fqyyFcfTBrkrynNWg7HTShGOs0e56k+jeBNJvrnT3zNZ2bNie2U+dISoXnPBB52kVzGm\/Fa1l06TSdXvL4nyntfNhUBpYt26N854dBjHryDXKxeJhJ4evbW7vnm8+InZcTlgXHsQQT6dMHnNVvDPjfTdO0xbDU9P8AtyKSVY4VkH93OOawjSaia+0Upanp0er6PqfmaxFLpj6iUYy3DDyA524DvG38THvyMnrXn+s\/EHVbt7mMToscqlDHGoQAZ46ccYrlLvWI7p3OXUAER7vm49KzC565zRHD63kN1rKyNWHU3ZGV8hgDg13\/AIS8dX+h6Kbrzo5bZWEYtmzlm+Yg\/Qf4V5YznAPap\/tsn2dYN52Z3Y96qVFNWQo1rbnqfiP4maRq9tbw6hoqPKAzMbd\/Kw24HA68EDBz+Fc1PaadrOpmDRDJGDEWWK4PzO4ydgx3IHH0rkHnLzFupPyjNdx4WurFdTsLiFZbOSNi886csV7tn06j6U43pbEySqbnNE5pc1sXUMusafLe2mmBRaySSzyQDgRO+UyPY7hn0IzWLXoQmpK5wThyuwpNAem7qbuq0zIeW5oqMminzDKdaVjaLPZGbdGskcwUYY+YcjuOm0Y69cmszNWZPO0+CC6EojaXLxlSCRg4OR2\/Gueq\/dsjqgtbmr45vLZmsLZTdtdRWym5EwwBKSSSvqNu3muYt7pYZld4kmQHmNycMPw5p+paldalMs13cyXMiosSs5yQi8Ko9gKp1nCHKrGkpXdzoU13RksJLddDl81wQHa8ZlXPcKR1rAzTaKtJIkXJp6nmmhSRUkcRJpNjSF8zjFMY88VOLRiatLos0g3KCQaydSMdy405S2RSTmUZOATXQrPbW0MENjLcSTyIVn34CjngL+FZw8P3hI2xniqj\/aNOuRuBWRDkZqOeNR2izTknBXaPoP4YPZadoFuvmxGa6wsw25wno3sRx\/wI15V410F\/DPiW905vLCqwkQRtuCow3Bc+wOPwrH0rxJf2oeJLhljlPz\/T2rW8W6vDreoRXsTMXa3iSYnoZFUKSPY4FPDxlGbv1MsQ4yimtzEzRmkzSGu65xNC5opuaKLisNtrZrg\/KQAOpbgCk1owJL5MTF1QAZ7dK6Xwbc6bG\/lamrzW852OojLeWOuQAcE\/WuP1aVPt1xHGqLGsjKu1ccAnHFcfO5VHHsehyqML9ylSZqRIXdcqpIpjIVOCK2uZWY0HNOFNAxUiLuNDYWHpzxVqNcYNNhg55FTOAlYSlc2hG2paiAZenNbekkFRGeeawLWdFYBz8tbOnyhZlA5BPBFedi0+VnfhWuZWOu021Vn2sB6c1j+MvDv2izeeNP3sI3DA6juK6DT0BAk5xgZrTuo0kt2B5BHevFpVJU5qaex7NSlGpBxfU8OtWIYEV1Wt6zb39jaQQQxocCafZEExNjacY6jAB+rGsG9s\/sep3NuBhUkIH07U5TxX2FFqaUkfI1ouLcWPzSZ4pM0GugwDNFIaKQz0CTXdBPhnS20\/SrS3uBGRfNbsynzN3BII44HUEj5j9K8v1H571ydm5nJbYcjJPYmuxtrm1k8PrbGRrV44d6fMVWSbfnLfQEAdPWuMuvmuycYy2a4qa9+TOyTvFIuRocEjoOAKguV8wZ4yKlmZogB2IpifNF65NKO9zSW1ikRirdpFkZNViv7witS2QKg4rSpKyMqcLscAF7UyRd\/ApzvioWlZTwK502dLSRILKVlyKfa3U1o+xgWXP5UabLdT6hFbxKrM5wockBj6e1al2tvPGl1Em0NlWX0YHBqKkre7LqVTgn70Hqjv\/DuqWt7psAYBXChXb1561oqqSwM6yBlBKiuE0ORkhkCHAApkw1mZ8WDSd8hTivDlSUqjjex7KquMFJ6mX4vjEetuUHEihj9elZa1e1SG6yr3u7zhkc1nhq+mwKtRSPnMY71W7ElGaaDS5rrOMKKSigZ1OrnRbXTYhYyM88Ue2SJlARsgHfzyTkj8q4OViZdxOTnOa6rXkhgha5tbq2linO0whiZIeOhHp6GuUkxniuKjtc66r1sa2xZbdXBypGfoagiUKpXrzmmadMQjxNyp\/SpmXYGYdMVD0dja\/NG5RC5nP1rTT5VArNt\/nnOfWtMUVXsKir3I5BmnQWrXDhV605lyKsacdso+tYSm1G6OmELuzN3RbBtPlVpIfmxgNj+Rqj4ntrXTUtobMFFbc7LnOCTXbxXdvDoP2iXaPLB5PrXmOo3zX9yzk5GeB6Vw4ZzqVHJ7HZieWnTUVuddoUP\/ABSs1yg3S+eEP0x\/jWFp13rzSXs5me0MEXmQqANrtuA2+5wT0rqfBcZuNAuLVMFnORn1FWbaze3jlidNox8ysuce4rndZQqSur6m6oOpTjZ2scLrWqTajcKZiN0a7Wx0LdzWcDQ+d7Z5+Y\/zpAK+po01CCjE+Zqzc5NyHUoNJRjNaGTQuaKQrRQI6v4x+HI\/DXjCW3sbSW3sfJiCBuRwCuQe+duT75rgScmvof8Aac0xpW0m7C\/IEkTPvkH+VfPxtyYTIo5U4YenvXOrLQ6Za6k+nr1NXigdSp7iqtmvlrVtWANc1R63OmkvdsVIbFopC27NWsYqcEEVFIMdKzlJvc1hBR2G5qa0YJJuPQVXzTgflIHU8VLV1YtNp3LWraxLdxraxsRCp5A7msxIgrDLD1py27u+B610Ol+GI7qJJbhz88ioMe\/WpcoUYijGdaRs+CLpLVJC7bcDIrqvEupwvaLKm3iLc+B3HQVyc2kf2SYY45GZZAS3tg9K2ZvD15rekY0+ZH1AsZI7BwVe7hUfM0RPDsrdUHPevIVP21e0dmetKfsaN3ujzz7CWOSOTzSmyAHSrH2sIxVhtZSQQRgg+lRy36+1fVKR8s4kP2IelPjssnpTftwq9pltfam22xs7i5b0ijLfyquZi5SMaccdBRXQDwt4lAGdFvB9YzRRzD5T274\/aWl\/4BnuOPMs5FmX6Zwf0NfK9rIIZ\/nG6Nvlceor7F+IsCah4S1S1dc77ZwPyr41Pyk1nJ3ky9ki5cWrWjblO6Jvut\/jTFar+lziaIwSAMMY5qO80t4CZIcsnde4rlk9bM6IPQhRjmnH5qhU96mAzWTN0RleaeVKxOVI3Y4pGyDTFJY4oQ2yGOS43E7QR7V0Wg+Iri0YWssDSLncoZTwazbWwlkcFR3rqdPaYjM8UYK9HA5rmxdaHLZq51YSlK\/NexqwSLrVxAiuqLJIFDn+HJ617XdeHdE1jQodIePdawBfs8kTbZYHHSRHHKtnnNfNGrax5LC2tW27TlmXsfSup8HfFS+0p0hvGM0XTPcU8BR9mvaNbmWOrKcvZp7HX3XwotfFXiQ2PiLUZrLVWQtBqFtCvl6vGv8AE4PCzqPvAfeGG9afL+y7E0\/7vxRIIv8AbtQW\/wDQsV22m6zYeJtPik83ADLLHIh+eKQdGX0I\/wAR0Naek+PYJfEU\/hnVQltqcarJCw4juo2HDp6HrkdiDXrwlFnlzg0c5p\/wN0bw1aiTS7Cw1W\/Az5+rbnXPsg+UVmaprPxL8L8xaDpxtU6CwhUqB9BzXrwUJukVmHGSM8Vz0XjLSLnUWsJZxFOpKjJwGonZdQgm9jzBfjs6DbqmgD7UvDdV\/SivQNd8BW2t332xljbKAZ2jnrRUWZrocxZfFvw34ts2ihvI1lkXaYnOGz9K+bdXg+zaldRAcJKwH0zXr2q+KdGurR3svDmiW0zZw8dmisvuCBwc15fqWns2ZeWYnJJ6k1CmrinB2M\/T5CsuAeetdFDJ5iA965iJWgnVsdDzXSWqEAehrKv3HRK19p4YmSIYbuvY1SjbacHgjjBrohbPJ0UmmS+GLrUDmCIiTscda5uZbM6+XsYjx5GaiRdjCrN\/ZX2mX66bcwOt4xCrDj5mz0I9vevStc+DkGjeEbnW21Gd7q2tPtD2+wbSwAJAPXHX8qa7Cbsclos8KFWKqxyBg1L4mv8AyLcx2gxJKMnH8K96o+DLVNevxp8chju51K2gZgFaXsjE9NwyAfXFXNb8O6xpNy41PT7u2cHBMsRA\/PpWCwLdXnlsb\/XF7LkjucZk5zUiPtOat3dn1eMfUCqGSDg16yszy2mmdl4K8WzaPfxo8reQxwy5r1vxDp0PivQEubYn+0rAedZ3CHDjHJXPcd8e1fO0bFWBHUV698NPEkvkrAX5XlSexrKp7uptS97RnpXgD4jQ65oLwapIItRtVMcv+3j+IV5h4zaSLUXvIGONxYEVY8TWo8P68mq2qFLG\/wDvAdEfuv4H9DTdWRb2xbbzxxWNSq5WubU6SV7FzRPixqlnp6QPNvKHALdcUVwcFmwVhg8MaKn2jXUXIuwyz+dcHkU67jXyzxRRVP4hL4TAlhQyfd71vaZEjQx5Haiiiv8ACRR+I7PQtPt5FXcma6+ztIISNkar+FFFcDO48X+JHinVbjxddL9o8oWD+TbmIbSgGD165zXq\/hfxFf8Ai\/4Qapd6s6Szi2uIS6rt3gIcE9s0UV6DS5EcDb52fPunzyWtxE8LsjAhgwPII6EV9pfD\/V7nxR4J02\/1QRzzzRASErw+OMkHuaKK7qZyy2M\/xV8KvCWtWlxcvpaWtwqlhJaHyzn3A4\/SvlbxLp0FlNMIt3ySFQSeoz3ooqaqtJWNIaxdzIjORXceBHKTjBoornr\/AAmmH+M9E1aJb\/wprUE43JFbm5j9VkXGCP5VxWiXs0lmgZsjHeiiuX7B2P4zUitomXJQZJzRRRWRsj\/\/2Q==", "orbit": "data:image\/jpeg;base64,\/9j\/4AAQSkZJRgABAQAAAQABAAD\/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST\/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT\/wAARCACEAIQDASIAAhEBAxEB\/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL\/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6\/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL\/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6\/9oADAMBAAIRAxEAPwD6dXpUc0Kyrhhmnb+Ky\/EfiXS\/Cei3OtazdLbWVsu53PVj2VR3Y9AKhq4FTxBrGn+DNGu9b1CcW9narvkJ5LeiqO7E8AV8dfEv40av8QtQka6Lw6Wjf6Np0ZOxR2aTH33+vA7VlfF74xa18UtZJkd4NKgc\/ZNPjb5Ix03Of4nI6noOgrgY4HLDmMH65qOQtM2U1mBnxIk6c8lWP8s1s2Gow7RieYL7sw\/rXPQRmAFpXX04NRz3mTtRyGHRl4P4+tJxLUzu5NYb7NtDCeLnchw2PwIyawp\/slyxW2eSEnkqOVHsV6isGEXrNnDg\/Tg1ox6fcXEyvsfI7Y5\/OkrLcuzfQc1lMq4I+UZHByOPSp7GeMFo5T2wSvp61uaPo19OPJOXifokiZP4HtU2pfD+SGV5kcxoVBG7+E96OeOwnSZT0jU5dNvPPsL5o5lYBQrEHPrxXqOhfF7xBZSIL8Je2+5RJ5qBGC9yrccnsDXkqaAmnMryvIVzkyDp\/wDWq+jRoMRT4HrIMhv8KTSZKTPpXQPGGkeL7aWXTpXDwttlhkXa6eh9wfUU3VbffA6+1fOmmeILvRNQjubZzb3EfQoflcehHcV7P4Y8e23ii2wVEVwo+eInP4g1jKJcWZ1zb7IpVb0rlb2ECM4FdXr1z5Fzs7McVzl6mY2NZo0Zh7McUU9o2LHFFXcix9kB88CviL9ob4s3Hj\/xZPp1lcMNB0uRobdFPEzjh5T65OQPQD3NfT\/xm8US+FPhnr2o20hjuWg+zQuOqvIdmR9ASfwr4GdgzYH3V4ruOZAJGJwvyj2qSKSRW+TcX7UxBn5VHJr1n4bfDmO5RL6\/j3E4ZVPpWdSooK7NqVJzdkcv4Z8Aa14mKvIrxRMeHccmvVdC+B+m26q90zTHuD0NehWGnw2iokaLGFHGO1aSyIn3mANcM60pHfGhGKMSy+GmkxqsaWseFHHy1pJ8NNNJ3eQmeO2MVtadegODkYHFaxugwx0pQjcUpNaHLp4PsrdWKIAU6ECuV8e6IU02WRFPy85FelON4K5+93rnPGNg11os8SHbIFO0VXLbUEz52XWVjaS3uIvMUfIydGI9R7iqs1u1u6hZVeI\/dcdGB6Ej371T1S3kF9IrEpNE2CPTFWIZvPtcYyoBO3vj+JfwPNdUNjkle5BKS6NG+QVPynup9Kt6Lq8+m3EV1C5SWGQbhnhh3H0NZszsjsWO4NwT\/I1FljiQdVG1h7VTRB7ndSLq9nDdochlDqfY1Quox5RrmvAHiGQRtpVycoRuhOenqK6G\/m2xnFc0o2ZqmURCvtRTY2LLmiixFzpf2ufFxt9I0nwvBIA105vJ1HXavypn8Sx\/Cvls8HFepftJ6o2o\/FjUoi5K2UUNso9MIGP6sa8ztovMcseijNdxgkbHhDSG1LVYyy5ijIJr6J8P4gtkjRMDoMV5n8PNKihsldgN7ncTXq+kokaoTjjnFediJ80rHq4enywua0Sy87wzDGcCrtvGbobcFW6Vo2Yt3gDYB4rMi1GC11O4idgoRwB7ZrNItyNaw08Q4+cmtJIDjI5NYd3q1hbZkmu40AHGG5FZsnxL02OZYoZBLjgkkAGt4xOeUjrpMqOKxtYlY25zyelS6d4hi1aLMbQhh1VXBxVXXInZcRt7nvSnoh03dnz78SLD+ztfW6VMRzdfc+lcvbXL28zNHhhneAe5HUfiK9K+K+nvNo0kgTMkB3hq8rtpfOhEw4ONx\/rWlF3iZ4iPK7ovyCCV8LnynG5SOoB7fgf5UlnEWYhsdNre9Q2iOJGhzh1+dR6g\/wD1\/wCdWYZNkqMOjDP+NbnKy\/BvsjbzxnDI4GfSvQSReWKygg7hk\/WvMzdOd9sWB7jPc9v0rs\/Bmpfb9KkjfiWJ8MKzqR0uOEjRQBVxiikmOHwM0VFgueafGeRpvip4md1Kt9tYYPoAAP5VzFggCMTxlq9A\/aJ0iXTvibd3bNug1KKO6hb2xtI\/Aqa87jm8qNl77q6nsQnqev8Ahl47SytnZgAAM810svjTStPTfJNkrxXiZ8Q6g8CQRSLEgH8I5\/M1lXTyTOTNcs5PPzHNcqopvU73XaSse+Wfxl0u2wHn35ONiKWb8hXKeNfijM9+01np00YuIxzKwU5HGcDJH415bBKI9uzczA\/w8AitaaITr50kbRyEDCk5GMcc+9V7OMRRm5bEd74n1rVHzPfSKOmFOKksLKG6dftVyzn\/AGn\/AMTWXNA8RzTPs0su3adxPH0qmrrTQIvld2rnoWk276NKsmn3ckDk5SWNsEH0PYg12mm\/GC9RptNutOub29hTcskS\/LKOMcdc8\/oa8w0fwxfSwBkvmjGR8gNeleGtKu47y2tZXG6eIiNxwWK8kH8wax0WjdzpqRuk0rFzxZrwm0WUtp1xM0gwyKuCMjrzXimmTDz5YSpUbjhW6\/SvfNR0Xy1McvzDuDXivjO1Gk+JGkRNqS4YDpyKdGSu1YxrwfLzXLKosFzZSE\/Lgxs3t6\/yP4VHdyqrOvYvux6euPx\/nVa8vENv8rZKkMDn2qnNdC7UEDrwTnof\/r\/0rpscDZdl5gYRtlojwe5Xt\/h+FbHgXXUGtCBsq1zGVYdiw5B+vWuXtpHlQumS8XDr\/eQ\/4GpLCX7HqNrco2GWVW3D0zRKOhCdme0NACcmip43V0DdciisDW5e+O3gpvFPg6PWbNc3ujBpCveSA43D6ggN+dfNXkEBi4IIPIr7h0fE+n4lRJEkUhlYZDA9iPSvk74w+Fk8IeOb60tYjHYylZ7YAfKqsM7R9DkfTFbx2M+py6cR5J7VAUVuuSauWcfnwA7ckcVOLZVwTGc\/SobsdkKTkiLR7dRqNuuCS7bcYz14r1bxJ8OrqLRoL60UGPytsi7eRjkMK5X4c6LDqPiiJ5\/9TbfvCD69hX0wiW11pflJgqBgD3rKcrsr4EfK02gSpaiWWPfJn5hnHFJb6ShCnyXU9flr0\/xd4dj01nkRWMDDcABkp\/iP5VzljJaKCwuYG+jCspSkehScGh\/h+x8pUJDBSe\/euvsrnz\/E\/h6CL\/llNLK\/sgjIP6kVlaY8VwSLdDcydkiGQPqegrpPD3h24tLyXUboobiRdiheREmc7R\/U96mmmndmeInFrlR2Wq6Wt3avIgywHSvCPifoUlxAJ0T97C3p1Fe96ZdHYI5GzjpmsDxl4SbU4nuLNVZ8ZKeta2s+ZHGp6OEj5bjlZwIx6dKi8wqwOTjOTj1rpvEHhm503Uy627hGkJKBTmM9x9K5qW0mVXYoyjO3J9a6k0ckosWG68m446OCp9wamWTfIgPUHAA71Qn+Vkwecc1c0pGmv4gQSN44\/GqexnY9q0iV5NOgYnkoP5UU2w\/d2UKg8BBRXLY0PatAk\/4lsI74rh\/jd4Pi8Q+HZtQWLfNawnJGNy45VvoCSD7N7V1+my+REsPpWR8TNSFl4F1lyCWktzCqj+Jm+UD9a6Y7Gb3PlnRY3SORJEKsr4II5FbfyJFgDfIeFQdSaof2Xc6Xqc2nXhkV40Rgu7sRXS6LZQKwOwZ9eprnqaO56WHm+WwuiXI8MOrSsN0o3OfeuqsfiitmCqyZXqc9BXG+KbA3UibcYxgiodB8MBvnlLlPQmoVnqzST15bHaSfF+w1cvYSWjuGziUrgfhXMLbG2uftCrm1lc7GI4U+leh6P4U0xrSMyQxuMZ27cVZ1jRbSfTzaxxoi4+UKOlElfYUJpaGPoV4INp3E+2eK7mwvo5kBB3DFeV2nnW0\/2eThlOCK7TSrlo40xj8azTswqRvqdXBcASjHA7GtTzwV4Nc1aXfmnr8w7CrbXRVAS1bJnNJFjU9LstQhkZ4EMpHDYGT7V5voXhLQNTnkguXK3MMzB1fGwgEgj8K9HsbvzFySCa5nxJ4GuNa024tdPYW9zcMWe4HBVSST+fTHvVJXZHMktT598TvZ3vifUprMBbMXDJbqoxuVeF4\/DNX9P0wW0NvcHKyO3AHbg07UvDCeE9WeDVzLG4O6NCvLR5656VLFqy3cnmHaiDCxoOwJwP0raWxgd5psu6yi5zxRSeH7d7rTI5BgYJXn2orKxZ6+iO1yu04FO1nTBqsCxSnMasHK46kdKdDPHnhhmp3nCISSMVqloY9Txr4jeCrqbXZNYtYflWIIQB1AHWuQ06dlYDPNfQtxcW93CyEK2eK8J8Q6adA8SXFm67ULeZF7o3I\/qPwrCpE7KE9bBeSB1GSMitHS7iyhHlXN0kUjr8ma5zVHnDFYEZyRkAVRtfDV\/qvzteJC5OSD2qIx7nS5HpkHjjQLSPyJpp1ZBt3Y+U4qKXx1pcifub2F\/YnBFc5pXgXTYcSX1yLuU9pGwv5Cum03wpoMbhzaW8zdgEG0fhV6EcvUzZbiDUJIrq3lVnDBWweoNb9sGSL5mwwHHvUWraFZ28Xn2NukUinOI1xn8Krf2gRZJkHexxjHSsZLUtSurG5pc7KxznOeua0Z7oNhAQCR61zFlfbQSxrX0e3k1W5MakhRyzYztFVHXQxqaam9ombm4IUZSMYyeldPGFRMDgfzqlZW0VlCIolwo\/MmvOfiL8RADJoukTjAytzcI35op\/mfwrrjHlWpxSfMzN+MGsaZ4mnh021hinazY77odc90U9x615JJY3FrOEjjZkUkg4zxXTQSBztUZx3qxmC2\/eOQD71LkWoaHReEbwroyCUFW3scUVzf9vpH8qKcD3oqR8p7Kl0XUsjZAFYesapqjI6wTHHYVPZTeXbtk81gXPiGOG8eNhnnjFJk2Ov8MBp7QPMSHI5z61zvxW0ZL7T4b6D\/AI+7TIwOrxnqPw6\/nVa28Um15QHB7VPqSalrlqJFXapGQKOg09bnndnei4xk9sUeXeMxWKUqDWxf+D7u0t3v7dN6p80sS9cd2Hr9KrafqFuQASvqM1kzspzTLOkaDeSvuklkb6niuz06wW2iw77fpXMprUVvhlk\/D0p8nipFUASYPv3oRU2dd9qiiTGc\/jXM6\/qsIlCxJ0ByR61i3fiEnAVjn0HrVXfcag6QQozyykABepNDV0QmlqaunzzXUyQxBndzgKB1NetaFpyaTYLFwZDzI3qawPB3hRNDgFxdYe8cc9xGPQe\/vWF8UfHv9l2z6Pp8u27lX986nmND2\/3j+grenDl1Zy1anM7Ih+I\/xN2GTRtEnORlLm4Tt\/sKf5n8K8vh8y4blgqDlmPQVSjJmfLHA7ntT5Z9xWNOIxzj\/GrepKRtG9jtYgkIxn16n3NVmlMxy5rPE+Tk81NDMCwFKxXMWPk9aKkCKRnbRSsK573a6fbGNgY859aydT8Naa8m\/wAja3qpooqrGd2UoPDtgJA2x+D\/AHq6NVEVttUDAGKKKlAZdzM0UUhTAwK8k8YWsVndpPbjyzNlmVeFznqB2oopSNae5z\/2qYHhzz70qXEu77xooqDY0bMZOSST15r1r4baRaJpaan5e66mypdudoB6L6UUVcNzOp8J0niG\/m03Q768g2+bBAzpuGRkDivmq7uZr28knuJWlldi7MxyWJ6k0UVrIwiJcyNGqqvANNQ\/IaKKksWH5nANWbmdrRcxhc46kZoooRJkSateFz+9NFFFUI\/\/2Q==", "ginseng": "data:image\/jpeg;base64,\/9j\/4AAQSkZJRgABAQAAAQABAAD\/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST\/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT\/wAARCACEAIQDASIAAhEBAxEB\/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL\/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6\/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL\/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6\/9oADAMBAAIRAxEAPwD0gRjI9KuK64xiqzOqsV7g1KpDj5SN3oa8s6irr728Oj3E8rRwiNSfNY4CDu2favlnxH4ifWJ5Y7BnWwikOx9gXzuc5PqT716V8dvGqyIfC1sWY5U3JRiAuOcHHp6dzk9hXkVrm8aO03ZjjJKxLnknqT6n3ropQt7zMakr6IwNQuXuCd24leOfSs1kYNx0r1mL4dNqMKs0OzK8sFJxVGX4Pa4irNFYzPbyHCvt2hvpmt1ViTyM80MMg5Kkd6jII5r1K4+F97bRqJLedXyMZ5B9eazpvh3M1u7omwtxnGQtP2se4\/ZyPPMmlrsIvA8kT4nBz6EUy78JlEJTIUdPU0\/aR7h7OXY5LrRXTvoMVqgkI3sByP51lXtrEkq+Wu0dwe1NSTJaa3KkcbMjMqjaOCN1df8ADz4l6t8PdQE9lmS0kIFzau3yzAHg\/wCywB4Irm3tNsHnQ\/OgHzDjKH3H9aoljnJODmhpPRiTtsfdXhzxVpnjLQYNV0uYSQTLkj+JG7qw7EVn6trzaRO3l2c0+zYHZBkJvbapJ7DJAyeK+avg98SZPBPiRUum\/wCJXqDLFdKvAjOcCUD1Hf1FfTeo32gX0f8ApCxS8YznIIrgqw5GdUJcyH2PiLU9SSVrfw1qkxhlaCXZGPkdeqkEgg+xHeiuSk16Tw5d3MOlRxtBcSfaG3Mc7ioU\/X7oorO8TTlO9eyzISQawvGfi228GaTLIqNPfuu2CAY+8ejN6KPX2rqb6VLGF7iUgIgySTXyj4t8Xz+LPEV5diVxapIVXaOXAP8ALGMegxWlOHMzCcrIwfEeoTTzyzSSCa4mYvLJuyOff9BXo\/wQ+HZ1otqt9E\/lb9sanqcdTn615zbaaNQuQ3zC2Lcnrx6A+tfW\/wANNMj0\/QLOGFQiLGNoA9s\/zNbVXZKKJorW7NbSPA1lDt81VESdEx1+prpTptrbwBgi7E4QY4H0qvJOYUI2kgUwXb3UWGbaAeBjrRBJIqV27kd9p9ncBC8ERVfn5UHpXm3iSxt7i7YRQoqyHnAArsvFWrCziWCGfaQMOcVwV1q0DESNIMjP41hWkr2RvSjpc5\/U9DiRSwT5uhyOormbzTITwUXA9K7S51SO73cADGBXNXmCzYGOaxTNTlbzRYnDYXHGOO1cJrtg9lvQjkkFW9K9UkU85xXJ+LLQSWpkxkqMV00ptMxqwTVzzl5sMGViDjBFVyu7kDBp03ySMvoaapzXecQ5ADweMgj8a+oPg3bW\/jLwlaXsrMZoG+zzg85dR1\/EYNfLxBBB969j\/Zq8WS6Z4jvNBdyIdQi82NSePNT0+q5\/KuevDmiaUpWZ9BT+CdNncMysDjHFFaFzcyrIBkjgUVwaHTdnL\/H\/AFt9B8A3CWp\/f3zi2Q9wpBLEe+Bj8a+YdJa2eGYsfLCZ3nPUeg\/H+lfQH7ShePwtFKTxF5hB9CSi5\/U18tPdstoIlYhW5x6+9ehSXu6HLU3Nttea61S1t7VmMRlWOOJeg56+5r7i8J6cbTRrKJ8hxCu4fhXxL8HNFXX\/AIm6BZyruiFyJpPTbGC5z\/3zX2prPi3T\/DsAkmcM\/XywecVnWtzI0pfCzqDDCUG8HArE1SZLeN2iTnoCeCKzdM+JPh\/X4DCl7HaXHKlJmx+tUNZ1u10iIvNcW7sSMFX3cf8A6qmclbQqEG3qcD4mv5bnUyI7g72JBUOTVjTPCU+pwGV5GWUngdq1oNV0zUr1WlMbhwGwyjj8a2JtesLC2fyG2qi4+UiuXS51O6VjlLjwgLEt5twHPbsBXLarEsM7IrBgO9a+q67cX11IRI2w9B7Vi3iFgCx5PNArmdKK5rxQ4jtH4rpmWsTxBaC8spUX72DVwfvIUldHjtyQZnI7mmpiluozHM6nscUoXKA9+lemecNZgeldD8OtWOleOdBu+AI72NWI4yrNtP8AOucJ\/OrGkyeVqlnJ02zxtn0wwoaurDW597NC8p3ECipzIu1CvAKg4oryjsPF\/wBrbUFtNA0PTAxEl1cyTH\/cQAf+hMPyr5fZyTyc17r+1zqTXHjbSLDnba6cH\/F5GJ\/RRXhOK9KkrRRyTd2eq\/s3xEePJrvH\/HvYykexOB\/jXtGupb6lAz3F0Ink+bcWIOK4b9kvw4NRvNf1CVT5caRW6t7tuJH5Cuw+KXwk1SZn1C18Utp9nEP9V5bAqP8AeHauSum6nkdNK3JY8j8TeF7+W6klsNVxgnC5P86oWdx4i0+MQ3UrTQjgnfuq5ZeG57K8eS81a6vYwCAv2hlGc9cjmtG2tJDJIrXfnRN91WyzR+xbuPrzQ5JK25pGGt7WL2g61PfaczxsRJHkD8KoN451GzikhnRzg4G4HBrV8I6G8cNzKVIjZ2K8cGjWNH82B3QYZeT71hdKRs03E5d\/iPfSgKlvMr9wFJA\/GpP7U1nUAJXSYf3c54rDgm8Qw3mIbaFo9+MN1Az3FdU+q6vbALJpAniHSWE4OPoa6ZJLZHNFd2La6zeRyrHcxNg8FsVfmImjJXoagt9WjuhhoJoX\/uyR4xVzyi6DODWDaubxR5B4hthBqU64x8xIrLJ29O9dN48tDb36yj7slcsWzXo03eKZ59RWk0K5yc+tWdIgM+qWcQBYvPGuB7sBVQmtvwNa\/b\/GWhWuSom1C3Qkdh5i5qmQfek1nskKgcLwKKvTTxtIzDoTmivMsjq1Pkz9qqLPxCtZi3BsEA49GP8AjXihYmvdP2rFJ8R6LMQcvaODn2fivCa9Cl8COeW59ifsk2kVp8OLi4xh7rUJWY+u1VUfyNeyanaw31rJDKoZHXaVIyCK8Q\/ZnvWj+G8CBvl+1zqfY5B\/rXs8VwiJuLfia55SXM0zeMWkmjyfxH8HdsxudKtfNiY5MQ+8v09RVTw58LbnWb8Wb28ljaR8zzMmDj0X1J\/SvVNU8XW2kwtI7LgdvWrvhfWJtd0iLVPK8uC4JMQPUqDjP44rJQjzWRs5z5bsyfFfhvSdE8KfZbO0SGOJPl29enUn1rxVIQ7sGwQeCD3r274j6okGmmPAfIxivD5ZfJl3YJAPOKzr25tC6F+XUy7zwnHHcNPbMyBjnHWpoNOdF2ySMwHbbW9DPHcpmNs9selK0BVs9fwqU2VJ2MWW3VAAqYJ\/Wqkw2kgit++kjjTaVUNisC5cFulDCNzzn4jxA28cgHIfH6V5+K9I+IGDYOO+8V5uK9DDv3DixHxhXQfDyYwePPD0gxkajb9feQCsA1v\/AA8t2uvHWgRIPmOoQt+Tg\/0raWxitz7okZwxAPA4FFVZZ2ZyfXmivLudZ82\/tWXTTeP7W1z8ltYrge7O2f5CvFUiaR1RRyxwPevZP2nYWi+JEckinZLZRhfcBmz\/ADrySwXF2BjLAqVPXBDCvRp\/CjllufSn7NUhf4fXI5PlanIOvTMcdejaj4jNojLuLEA+wry79nHVIZNK8TWCARiPUBcIn91WUjH\/AI4K9H\/sOO8meUszs+ABjgVwV3absdtGzgrnLXCar4yvPsdhAzzupxg4CD1Y9hV\/xv8AEfxL8KX0rRr7TUSz+yokVxBl0O0AH8jXqnh\/StP8NWXlQKnmkbpHHVjTvFOhWHjTSGs9Tij8pTuimchTG+PvAn\/Jq6dK0bt6inWu7W0Pni8+K1z4jDB5GuCTkJGuTWdF4iaeRreawureQ8r5ij5h7YNdLrng2\/8AC90rzWLLCrbVuFT93J6YIrKUIZWfAGTkf4Vi1rqbxmRW7XFhIjnO1\/TtW\/Ffo0WTgnHWs+UpLHtPHpVXDINueBU7D0kT39wZW3ds8AdqzJQVDdTmreO5Oaq3PygnNCHaxwvjKIzWpB6A5rzZhhiK9G8b3AgtGOeScDmvOCcnJr0cP8J5+I+IK9A+A9gL34naUzDK2wknP4IQP1Irz7Ne4\/s3eD7m7vrzX8FAsRhhJHXJGT+mPwNXVdoMzgryPoqSRCxwciisWbTtQikZDKePQ0V5lmdNzk\/2kvAM2vaRb+JbBC82lg\/aFUZPkHqw\/wB04P0zXzGlm1tcQGRD5TKcuvOAQeR\/P8K\/QQbSOQPxryHx78DNK1eK9l0lvsRk\/exxKPlhkyeV9FOenbt7dsaqjozCUL7HhHwP8Svoni+S0dzs1GIxNk9XU7h\/X86+mPD+ppHpoumlVgMkn6Hp\/n1r5Ug8FeJtL1\/zYtOf7VZzBvLQcsVIzj19a908I6i+o2c1nHuXDN5qFcMp7qf89KyxKV1JG+HenKyt4g+L2r2mpGS2s5Lm3jkIESdX9zXN6xqfxR8by\/b30rU4bSM5ijeN0jQewxXrnh3wfp9u32uW0hlmRt0bSDcAfp0rB8d694hW82293c28AGPkc4NYxmktjoUbvQ8rl1PxUYvst7HNIYjwDOcD14PQ0638Q6jYyFb2xkeHu6kOV9+OTWyz6heXBa4JmbPLNyT+NaUVqHUbolBHQ4p867FytsZNt4js7qXZHISx5Abg1qhxIuSOKSfTo3wWVcjviq80wtvkGfyrOVugoqw9SQ2P51Vv3CoRmkN23JPSsXX9ZjsbSWd24UdPWnFX0HJ2OH+IF7vuo7YEHaNxrkAas6heSajdPcSn5nPT0FaGm+EtV1I2XlWr\/wCmz+RACDucjG4gf3RkZNenBcsbHlzlzSuaHgbwJf8Ai+9DLG6adE4E9wBn0+Rf7zn07dTX2N4H8PWnhfQbe1t4Egwg3Kvb2rJ8M+F7Twzolhp9tbhRaxBckclv4m+pP510UNzJKmzbjHFcdWo5vyN4R5UW5pIHcs5GaKr\/ANm+f87Eg0Vnco1o5sgjHNMZt\/HapJVWEknuKjgcFSSOlWyUZkmi2jXq3LQIZVIO\/bzx0P1rnvEnhuw0y\/uvE9orRSx25e\/RTiN4l\/5aMP7w9R1H0roNb1+10qNpJGUuqltueg9T6U7SPDt54o8AO87Aza4TLKGOAsLAqi49lw2PU1cKTkRKai9DP0u8gkiXyph5brnr8tM1KysrlT55RkPY\/wBa8o1ptW8F2UNuzlZIT9nmBzsbGdsi\/wCywHWs238cahcKPMdmA4yDkH8a5+VnWmnrc7PVdGsFnL2UhIB+ZOuD7VmsqxYBOaxI9eLkjzCobk5PeiTWol4LgmpsyjRmkGeOlYt\/IrNy2Kr3niW1iBQToW9AcmsaW+uL44jQop\/iamovqVzJFq81FYxtByfQVF4R0Cz8a+MrPR9XLfZJlc7A23c2PlGfqahjsAuXc5J6muh+G\/h8arrGqXwL7bOD7OjLxiR\/mPPqAF\/Ot6cbvQ568rR1PUfC\/wAAPCGn6g08+mpKkZBRZOeRXet4Z0oXUU0FhaxywKUjZYwCinqAe1fHEHxf+IOnyyQnxXq+5CY23TZPBx3HtU0Xxo+IUL+ZB4u1PJOcOysPyIrV0pPc5lNLY+yZbBBwwFQmzjVhgY\/CvlvSP2lfHti6\/b5bDVox1W4twjH\/AIEmP5V1cf7U1xKU8zwrbqMfOVvGzn2ytQ6LLVRHvbkqcAHHtRXk1n+0t4XkgVrrTdVgm\/iRESQfgdw\/lRU8jHzo9ku4lZcnNcxrd9PAxt4n2IRkkdT+NFFVHczk9DzTxzeTRaPclW5IIJ9eCf6V9F+G4Et\/DmlRRjCJZwAD\/tmtFFdUDnj1ON+N3h3TtU+HuqXk8OLjToPOgkTgrgj5T6r7V8W3s0trdM9vNJC\/BzGxU\/pRRUSXvnRB+4PfxFqxjAN7ITjGdq5P44qG2kn1CXbc3VxIPQvgUUUWRUXdnV6VpVpEgKx8+9amwLwBgUUVxSd2d8UrDblvLhZx1VSfyr174X6bbWPw4sJoYwJbyP7TO56u7ck\/59KKK6MPuceK2R8x+OreO08a67BEMIl7JgemTn+tYooorrOUkVjmpUNFFICcHiiiipEf\/9k="};   // v1.73: base64 의 "/" 는 "\/" 로 — Apps Script 가 내려줄 때 "//" 를 주석으로 보고 줄 뒤를 잘라먹음
// v2.06 다방커피 작은 움직이는 아이콘 (메뉴표·컴터 1대1 쿠폰창 공용): 결명자 = 흔들리는 긴 가이드선 · 둥글레 = 공 둘레 도는 궤도 · 우롱 = 주판알이 넘어가는 점수판
const TEA_ICO = {
  cassia: '<svg class="teaIco" viewBox="0 0 30 30" aria-hidden="true"><g class="aim"><polyline class="flow" points="8,26 24,6 29,14" fill="none" stroke="#ffe27a" stroke-width="1.6" stroke-linecap="round"/></g><circle cx="8" cy="26" r="3" fill="#fff"/></svg>',
  orbit: '<svg class="teaIco" viewBox="0 0 30 30" aria-hidden="true"><g class="orb"><circle class="flow" cx="15" cy="15" r="10" fill="none" stroke="#9fe8ff" stroke-width="1.4"/><circle cx="25" cy="15" r="1.9" fill="#9fe8ff"/></g><circle cx="15" cy="15" r="3.4" fill="#fff"/></svg>',
  ginseng: '<svg class="teaIco ab" viewBox="0 0 30 30" aria-hidden="true"><g stroke="#8a6a3a" stroke-width="1"><line x1="3" y1="8" x2="27" y2="8"/><line x1="3" y1="15" x2="27" y2="15"/><line x1="3" y1="22" x2="27" y2="22"/></g>'
    + '<g fill="#f3ead8"><circle cx="5.5" cy="8" r="2.4"/><circle class="up" cx="10.5" cy="8" r="2.4" fill="#ffd14a"/><circle cx="24.5" cy="15" r="2.4"/><circle class="dn" cx="19.5" cy="15" r="2.4" fill="#ff8a7a"/><circle cx="24.5" cy="22" r="2.4"/><circle class="dn" cx="19.5" cy="22" r="2.4" fill="#ff8a7a"/></g></svg>' };
(() => { const c = document.createElement('style'); c.textContent = `.teaIco{width:30px;height:30px;flex:none;vertical-align:-8px;border-radius:7px;background:#0f3a28;box-shadow:0 0 0 1px #2c5a44 inset}
.teaIco.ab{background:#2a1f12;box-shadow:0 0 0 1px #6a4e2a inset}
.teaIco .aim{transform-origin:8px 26px;animation:tiAim 3.2s ease-in-out infinite}
.teaIco .flow{stroke-dasharray:3 2.2;animation:tiFlow .9s linear infinite}
.teaIco .orb{transform-origin:15px 15px;animation:tiOrb 2.4s linear infinite}
.teaIco .up{animation:tiUp 2.6s ease-in-out infinite}.teaIco .dn{animation:tiDn 2.6s ease-in-out infinite}
@keyframes tiAim{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(6deg)}}
@keyframes tiFlow{to{stroke-dashoffset:-5.2}}
@keyframes tiOrb{to{transform:rotate(360deg)}}
@keyframes tiUp{0%,25%{transform:translateX(0)}45%,85%{transform:translateX(13px)}100%{transform:translateX(0)}}
@keyframes tiDn{0%,25%{transform:translateX(0)}45%,85%{transform:translateX(-13px)}100%{transform:translateX(0)}}
@media (prefers-reduced-motion:reduce){.teaIco *{animation:none!important}}`; document.head.appendChild(c); })();
// v1.50 다방커피 메뉴표: 차마다 샷 기술지원 / 득점하면 / 실패하면 / 알아두기
const TEA_INFO = {
  cassia: { help: '수구 <b>예상 경로가 길게</b> 보여요 — 쿠션·공 컨택 <b>4번째까지</b> 선으로 (그 뒤는 방향만)', rate: '득점확률 최상', rc: 'hi', win: '몇 점짜리 샷이든 <b>일괄 4점</b>' + '<br>1회 득점 성공 이후에는 <b>경기종료시까지 배점혜택 소멸</b> (추가쿠폰 사용하더라도 배점은 일반배점, 샷도우미는 있어요)', note: '경로는 예상선이라 당점·힘·두께에 따라 실제와 조금 달라요<br>' + '다방커피모드는 <b>1차샷에만</b> 사용가능 (2차샷에는 사용불가)' },
  orbit: { help: '수구 둘레에 <b>큰 궤도(원)</b> — 1적구를 맞히고 쿠션 3번 뒤 궤도가 <b>2적구에 닿기만 해도 득점</b>', rate: '득점확률 중간쯤', rc: 'mid', win: '어떤 샷이든 <b>일괄 5점</b> (궤도 득점도, 보통 득점도)' + '<br>1회 득점 성공 이후에는 <b>경기종료시까지 배점혜택 소멸</b> (추가쿠폰 사용하더라도 배점은 일반배점, 샷도우미는 있어요)', note: '1적구는 꼭 수구로 직접 맞혀야 해요 · 쿠션 3번 전에 닿은 건 무효<br>' + '다방커피모드는 <b>1차샷에만</b> 사용가능 (2차샷에는 사용불가)' },
  ginseng: { help: '<b>보조기능 없음</b> — <b>예상 경로·지난 궤적이 꺼져요</b> (상단 궤적 버튼 반응 없음 · 기본 가이드라인은 그대로, 가이드 버튼으로 켜고 끄기 가능). 감으로 치는 샷! (빈쿠션을 노리세요)', rate: '득점확률 최하', rc: 'lo', win: '<b>2·3점짜리</b>(빈쿠션 등)로 득점하면 상대 2명에게서 <b>3점씩 빼앗아 +6</b>' + '<br>1회 득점 성공 이후에는 <b>경기종료시까지 배점혜택 소멸</b> (추가쿠폰 사용하더라도 배점은 일반배점, 샷도우미는 있어요)', note: '1점짜리 득점이면 효과 없이 일반 1점 · 상대 점수는 0 아래로 안 내려가요<br>' + '다방커피모드는 <b>1차샷에만</b> 사용가능 (2차샷에는 사용불가)' } };
const teaGlow = () => !!(play ? play.res.shot && play.res.shot.tea : pTea);
function rainbow() { const a = performance.now() / 900, cx = L / 2, cy = W / 2; let g;
  if (ctx.createConicGradient) { g = ctx.createConicGradient(a, cx, cy); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${i * 60},85%,55%)`); }
  else { g = ctx.createLinearGradient(-CUSH, 0, L + CUSH, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(i * 60 + a * 57) % 360},85%,55%)`); }
  return g; }
const GINSENG_BONUS = 6, ginsengOn = (tea, base) => tea === 'ginseng' && base >= 2;
const CASSIA_PTS = 4;   // v1.66: 결명자차 = 득점하면 일괄 4점 (예전 ×2, 그 전 ×3)
// v1.46 다방커피 점수 (v1.66 결명자차 일괄 4점): 결명자차 = 일괄 4점 · 둥글레차 = 득점하면 일괄 5점(어떤 샷이든) · 우롱차 = 그대로(2·3점짜리면 +6 빼앗기)
const ORBIT_PTS = 5;
function teaPts(tea, base, bx) { const b = base * (bx ? 1.5 : 1);
  if (tea === 'cassia') return { pts: CASSIA_PTS, why: '결명자차 일괄 4점' };
  if (tea === 'orbit') return { pts: ORBIT_PTS, why: '둥글레차 일괄 5점' };
  if (tea === 'ginseng') { const gs = ginsengOn(tea, base); return { pts: b + (gs ? GINSENG_BONUS : 0), why: gs ? '우롱차 빼앗기 +6' : '우롱차: 1점짜리라 효과 없음', gs }; }
  return { pts: b, why: '' }; }
const teaLabel = res => (TEA[res.shot && res.shot.tea] || {}).name || '';
function teaUI() { const b = $('teaBtn'); if (!b) return; if (window.IS_MATCH) { if (window.teaHost) window.teaHost.ui(b); const m = $('teaMsg'); if (m && pTea !== 'cassia') m.hidden = true; return; } b.textContent = pTea ? `${TEA[pTea].icon} ${TEA[pTea].name} ON (${window.SIM_MODE ? '계속' : '1샷'})` : '☕ 다방커피 ▾'; b.classList.toggle('on', !!pTea);
  const m = $('teaMsg'); if (m && pTea !== 'cassia') m.hidden = true; }
// 둥글레차 판정: 수구 중심과 2적구 중심 거리 ≤ 궤도 반지름(4R) + 공 반지름(R) 이면 궤도가 닿은 것
function orbitHit(res) { const ev = res.events, four = res.mode === 'four', Rr = res.params.R, hz = params.recordHz;
  let tFirst = null, firstObj = null; for (const e of ev) if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { firstObj = e.i === 0 ? e.j : e.i; tFirst = e.t; break; }
  if (tFirst === null || (four && firstObj === 1)) return null;
  if (four && ev.some(e => e.type === 'ball' && (e.i === 0 || e.j === 0) && (e.i === 1 || e.j === 1))) return null;   // 4구: 노란 공 맞히면 파울
  const others = (four ? [2, 3] : [1, 2]).filter(k => k !== firstObj), cushT = ev.filter(e => e.type === 'cushion' && e.i === 0).map(e => e.t), need = four ? 0 : 3, f = res.frames;
  for (let i = Math.ceil(tFirst * hz) + 1; i < f.length; i++) { const t = i / hz, cush = cushT.filter(x => x < t).length; if (cush < need || f[i][7] > 1.5) continue;
    for (const k of others) if (f[i][k * 8 + 7] < 1.5 && Math.hypot(f[i][0] - f[i][k * 8], f[i][1] - f[i][k * 8 + 1]) <= 5 * Rr) return { t, k, cush }; }
  return null; }
function drawOrbit(pos) { let c = null, hot = false;
  if (!play && pTea === 'orbit') c = [balls[0].x, balls[0].y];
  else if (play && pos && play.res.shot && play.res.shot.tea === 'orbit') { c = [pos[0][0], pos[0][1]]; hot = !!(play.res.orbitHit && play.t >= play.res.orbitHit.t); }
  if (!c) return; const rr = 4 * R, a = performance.now() / 1000 * 9;   // 점이 1초에 1.4바퀴쯤
  ctx.save(); ctx.lineWidth = 0.003; ctx.strokeStyle = hot ? 'rgba(255,214,90,.95)' : 'rgba(190,255,220,.6)'; ctx.setLineDash([0.012, 0.008]);
  ctx.beginPath(); ctx.arc(c[0], c[1], rr, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = hot ? '#ffd65a' : '#c8ffe0'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8 * dpr; ctx.beginPath(); ctx.arc(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, 0.009, 0, 7); ctx.fill(); ctx.restore(); }
// 결명자차 가이드: 지금 조준·힘·당점·스트로크·기울기로 실제 물리(simulate)를 1적구 맞힌 뒤 0.8초까지만 굴림. 바뀔 때마다 0.12초 쉬었다 다시 계산
let teaG = null, teaJob = 0;
const teaKey = () => [mode, st.stroke, st.phi, st.power, st.a, st.b, st.elev, pBoost, balls.map(b => b.x + ',' + b.y).join(';'), JSON.stringify(params)].join('|');
function teaCompute() { teaJob = 0; if (pTea !== 'cassia' || play) return; const key = teaKey(); if (teaG && teaG.key === key) return;
  const shot = { phi: st.phi, V: cueSpeed(st.power), a: st.a, b: st.b, elev: st.elev * Math.PI / 180, stroke: st.stroke, roll: 1, tea: 'cassia', tg: 1 }; if (pBoost) shot.boost = 1;
  // 수구의 컨택(쿠션 또는 공) 4번째까지 + 그 뒤 0.5초만 굴림
  const hits = [], t0 = performance.now(); let seen = 0, tEnd = null;
  const P = Object.assign({}, simParams(shot), { maxTime: 12, stopFn: (t, ev) => { if (tEnd == null) { for (; seen < ev.length; seen++) { const e = ev[seen];
      if ((e.type === 'cushion' && e.i === 0) || (e.type === 'ball' && (e.i === 0 || e.j === 0))) { hits.push(e); if (hits.length === 4) { tEnd = e.t; break; } } } return false; } return t > tEnd + 0.5; } });
  const res = BP.simulate(P, balls, shot), f = res.frames, hz = params.recordHz, fi = t => Math.min(f.length - 1, Math.round(t * hz));
  const iEnd = tEnd == null ? f.length - 1 : fi(tEnd), pre = [], post = [], objs = [];
  for (let i = 0; i <= iEnd; i++) if (f[i][7] < 1.5) pre.push([f[i][0], f[i][1]]);
  if (tEnd != null) { let d = 0; post.push([f[iEnd][0], f[iEnd][1]]); for (let i = iEnd + 1; i < f.length && d < 0.15; i++) { d += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]); post.push([f[i][0], f[i][1]]); } }
  const marks = hits.map(e => { const g = f[fi(e.t)]; return { x: g[0], y: g[1], ball: e.type === 'ball' }; });
  hits.filter(e => e.type === 'ball').forEach(e => { const o = e.i === 0 ? e.j : e.i, a = fi(e.t), line = [[f[a][o * 8], f[a][o * 8 + 1]]]; let d2 = 0;   // 맞은 적구가 나가는 방향 (짧게)
    for (let i = a + 1; i < f.length && d2 < 0.22; i++) { d2 += Math.hypot(f[i][o * 8] - f[i - 1][o * 8], f[i][o * 8 + 1] - f[i - 1][o * 8 + 1]); line.push([f[i][o * 8], f[i][o * 8 + 1]]); } objs.push(line); });
  teaG = { key, pre, post, objs, marks, ms: performance.now() - t0 }; $('teaMsg') && ($('teaMsg').hidden = true); draw(); }
// 당점 패드를 문지르는 중(spinDrag)엔 계산하지 않고 예전 경로를 흐리게 → 손가락을 뗄 때 한 번만 계산 (폰 버벅임 방지)
function drawTeaGuide() { const key = teaKey(), fresh = teaG && teaG.key === key;
  if (!fresh && !teaJob && !spinDrag) { teaJob = setTimeout(teaCompute, 120); const m = $('teaMsg'); if (m && teaG && teaG.ms > 60) { const c = new DOMPoint(L / 2, W).matrixTransform(M); m.style.left = (c.x / dpr) + 'px'; m.style.top = (c.y / dpr + 4) + 'px'; m.hidden = false; } }
  if (!teaG) return; const line = (pts, w, col, dash) => { if (pts.length < 2) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.stroke(); ctx.setLineDash([]); };
  ctx.save(); ctx.globalAlpha = fresh ? 1 : 0.35; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  line(teaG.pre, 0.009, 'rgba(120,255,170,.18)'); line(teaG.pre, 0.0035, 'rgba(150,255,190,.95)');
  teaG.objs.forEach(o => line(o, 0.003, 'rgba(255,230,150,.75)', [0.006, 0.008]));
  line(teaG.post, 0.003, 'rgba(150,255,190,.8)', [0.012, 0.008]);   // 4번째 컨택 뒤는 방향만 짧게(15cm)
  teaG.marks.forEach((m, n) => { ctx.strokeStyle = 'rgba(150,255,190,.95)'; ctx.fillStyle = 'rgba(150,255,190,.95)'; ctx.lineWidth = 0.003;
    if (m.ball) { ctx.beginPath(); ctx.arc(m.x, m.y, R, 0, 7); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(m.x, m.y, 0.011, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(1, -1); ctx.rotate(TXA * Math.PI / 2); ctx.font = '800 0.05px "Barlow Condensed","IBM Plex Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,30,18,.85)'; ctx.beginPath(); ctx.arc(0, -0.05, 0.028, 0, 7); ctx.fill(); ctx.fillStyle = '#c8ffe0'; ctx.fillText(String(n + 1), 0, -0.048); ctx.restore(); });
  ctx.restore(); }
// 초크(boost)·다방커피(tg: v1.03~ 다방커피 샷 표시) 샷: 미스큐 0% + 공이 바닥에 붙음(glue)
const simParams = shot => shot && (shot.boost || shot.tg) ? Object.assign({}, params, { noMiscue: true, glue: true }) : params;
function shoot(byBtn) { if (play || st.edit) return; if (window.canShoot && !window.canShoot()) return; audioInit(); try { TBP.hold(true); tbDirtShot(); } catch (e) {}
  before = balls.map(b => Object.assign({}, b, { q: b.q.slice() }));
  const shot = { phi: st.phi, V: cueSpeed(st.power), a: st.a, b: st.b, elev: st.elev * Math.PI / 180, stroke: st.stroke, roll: Math.random() };
  if (window.shotBoost && window.shotBoost()) shot.boost = 1;
  if (!window.IS_MATCH && pBoost) { pBoost = false; pChalkUI(); }   // 연습: 1샷 쓰면 효과 끝 (초크는 그대로 1개)
  if (pTea) { shot.tea = pTea; shot.tg = 1; if (pTea === 'cassia') shot.roll = 1; if (!window.IS_MATCH) { if (!window.SIM_MODE) pTea = null; teaUI(); } }   // 시뮬레이터(v1.25): 고른 차가 샷 뒤에도 계속 ON   // 멀티는 서버 기록(MT.tea)이 샷 뒤에 비워짐   // 다방커피도 1샷 (결명자차는 가이드와 똑같이 미스큐 없이)
  maybeSkid(shot); maybeDust(shot);
  $('busy').hidden = false;
  setTimeout(() => { const t0 = performance.now(); const res = BP.simulate(simParams(shot), before, shot); res.calcMs = performance.now() - t0; res.shot = shot; res.before = before.map(b => ({ x: b.x, y: b.y })); res.mode = mode; res.settleT = settleTime(res); res.ballStop = ballStops(res); res.hopT = firstHop(res); res.aimDia = st.aimDia; res.fresh = true; res.byShoot = true; $('busy').hidden = true; if (shot.tea === 'orbit') res.orbitHit = orbitHit(res);
    res.human = !!byBtn; if (last) prev = last; last = res; startPlay(res, true); play.human = res.human; if (!play.sk) snd(res.strike && res.strike.miscue ? 'miscue' : 'cue', shot.V); if (byBtn) SFX.start(play); else SFX.disarm(); }, 20); }   // v4.15 타격 소리는 큐가 수구에 닿는 순간(stepStrike)
// 눈에 보이는 움직임이 끝나는 시점: 이후 모든 공이 최종 위치에서 2mm 이내
function settleTime(res) { const f = res.frames, n = f.length - 1, fin = f[n];
  const nb = f[0].length / 8; for (let i = n; i >= 0; i--) for (let k = 0; k < nb; k++) if (Math.hypot(f[i][k * 8] - fin[k * 8], f[i][k * 8 + 1] - fin[k * 8 + 1]) > 0.002) return Math.min(res.duration, (i + 1) / params.recordHz);
  return 0; }
// 공별로 회전·이동이 완전히 멈추는 시각 (프레임 간 자세 변화가 사라지는 마지막 시점)
function ballStops(res) { const f = res.frames, n = f.length - 1, hz = params.recordHz;
  return Array.from({ length: f[0].length / 8 }, (_, k) => k).map(k => { const o = k * 8;
    // 프레임 사이 회전값(쿼터니언) 성분 변화가 눈에 보이는 수준(약 0.15 rad/s 이상의 회전)일 때만 '도는 중'으로 봄
    // (이전: 저장 정밀도 반올림 오차를 회전으로 오인해 멈춘 공도 끝까지 도는 것으로 계산됨)
    for (let i = n - 1; i >= 0; i--) { const A = f[i], B = f[i + 1];
      const dq = Math.max(Math.abs(A[o + 3] - B[o + 3]), Math.abs(A[o + 4] - B[o + 4]), Math.abs(A[o + 5] - B[o + 5]), Math.abs(A[o + 6] - B[o + 6]));
      if (dq > 3e-4 || Math.hypot(A[o] - B[o], A[o + 1] - B[o + 1]) > 1e-5) return (i + 1) / hz; }
    return 0; }); }
function startPlay(res, strike) { $('offmsg').hidden = true; $('bouncemsg').hidden = true; $('shotname').hidden = true; play = { res, t: 0, speed: st.rspeed, evi: 0, sk: strike && res.shot && FX_MODE() ? { t: 0, hit: false } : null }; $('live').hidden = false; ui(); }
$('shoot').onclick = () => { if (play || st.edit || !$('busy').hidden || (window.canShoot && !window.canShoot())) return; SFX.arm(); shoot(true); };
/* v4.14 [리플레이]는 다시 보기만: 끝나면 누르기 전 공 자리로 되돌리고, 샷 끝 처리(onShotEnd: 점수·차례·샷 기록·쿠폰)는 부르지 않음 — 예전엔 컴터 1대1에서 점수가 또 오르고 샷 기록이 한 번 더 쌓였음 */
$('replay').onclick = () => { if (!last || play) return; const keep = balls.map(b => Object.assign({}, b, { q: b.q.slice() })); startPlay(last, true); play.replay = keep; play.human = !!last.human; };
$('retry').onclick = () => { if (!before || play) return; balls = before.map(b => Object.assign({}, b, { q: b.q.slice() })); if (last) st.phi = last.shot.phi; buildPos(); ui(); draw(); };
function liveInfo(res, t) { const hz = params.recordHz, i = Math.min(res.frames.length - 2, Math.max(0, Math.floor(t * hz))), f0 = res.frames[i], f1 = res.frames[i + 1];
  const v = Math.hypot(f1[0] - f0[0], f1[1] - f0[1]) * hz;
  // angular velocity from quaternion change: w = 2 * (q1 * conj(q0)).xyz / dt
  const [a0, b0, c0, d0] = [f0[3], f0[4], f0[5], f0[6]], [a1, b1, c1, d1] = [f1[3], f1[4], f1[5], f1[6]];
  const wx = 2 * hz * (a0 * b1 - b0 * a1 - c0 * d1 + d0 * c1), wy = 2 * hz * (a0 * c1 + b0 * d1 - c0 * a1 - d0 * b1), wz = 2 * hz * (a0 * d1 - b0 * c1 + c0 * b1 - d0 * a1);
  const vx = (f1[0] - f0[0]) * hz, vy = (f1[1] - f0[1]) * hz, slip = Math.hypot(vx - R * wy, vy + R * wx);
  const state = v < 0.003 ? '정지' : f0[7] > 0.5 ? '공중' : slip > 0.03 ? '미끄러짐' : '구름';
  return `수구 ${v.toFixed(2)} m/s · ${state} · 좌우회전 ${(wz / (2 * Math.PI)).toFixed(1)} 회/초`; }
/* ===== v4.15 샷 연출 =====
   ① 둥근 수구 샷 버튼: 수구 그림 · 파란 점 = 당점 · 바깥 테두리 = 힘 게이지 (초록→노랑→빨강, 힘 막대와 같은 경계)
   ② 큐가 수구를 때리는 장면: 뒤로 빠짐(게이지 차오름과 같은 0.25초) → 멈칫(0.08초) → 앞으로(0.07초) → 닿는 순간 공 출발·타격음. 공 움직임 계산은 그대로 (보여 주기만 0.4초 늦음)
   ③ (v4.16 멀티·컴터 1대1만) 내가 샷 버튼으로 칠 때만 (컴터·다른 사람 샷·리플레이·시뮬레이터·분석기는 없음, 추가옵션 '샷 효과'로 끔):
      게이지 차오름 0.25초 (다른 효과 없이 게이지만) → 예비 스파크 0.15초 (게이지 끝, 세 효과 공통) → 대폭발 0.9초 (네온 폭발 · 기 모아 쏘기 · 번개 무작위, 연달아 같은 것 안 나옴, 셋 다 같은 길이)
   ④ 접촉 진동: 수구가 공·쿠션에 닿을 때마다 15ms (스마트폰만, 추가옵션 '접촉 진동') */
/* v4.24 순서: 게이지 차오름(SK_BACK 0.25초, 큐는 가만히) → 게이지 끝 도달 후 큐 뒤로(0.12초) → 앞으로(0.07초) → 닿음. 예비 스파크는 큐가 뒤로 갔다 오는 동안. 게이지 없는 샷(컴터·효과 끔)은 바로 큐 동작 */
const SK_BACK = 0.25, SK_PULL = 0.12, SK_FWD = 0.07, skFill = k => k && k.f || 0, skHit = k => skFill(k) + SK_PULL + SK_FWD, SK_FX = 0.45, SK_CALM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const skPow = res => Math.pow(Math.max(0, Math.min(1, (res.shot.V - 0.35) / 7.65)), 1 / 1.6);   // 화면의 힘 % 와 같은 값(0~1)
const IS_PHONE = (() => { try { const ua = navigator.userAgent, mob = navigator.userAgentData ? navigator.userAgentData.mobile : /Mobi|iPhone|iPod/.test(ua); return !!mob && matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } })();
const buzz = v => { if (!IS_PHONE || !st.vib) return;   /* v4.18 '접촉 진동' 끄면 샷 연출 진동까지 모두 없음 */ try { if (navigator.vibrate) navigator.vibrate(v); } catch (e) {} };
try { st.fx = localStorage.getItem('tb_fx') !== '0'; st.vib = localStorage.getItem('tb_vib') !== '0'; } catch (e) { st.fx = st.vib = true; }
/* v4.16 멀티(IS_MATCH 는 이 파일 뒤에 정해짐)·컴터 1대1만 연출 버전. 연습·시뮬레이터·분석기는 v4.14 + 오른쪽 아래 둥근 샷 버튼만 (심장박동·게이지 연출·큐 타격 장면·대폭발·진동 없음) */
const FX_MODE = () => !!(window.IS_MATCH || window.VS_MODE) && !window.SIM_MODE && !window.ANA_MODE;
setTimeout(() => { if (FX_MODE()) { document.body.classList.add('fxOn'); document.body.classList.toggle('fxOff', !st.fx);
    const mk = (id, key, on, off, ls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = id; const sync = () => { b.textContent = st[key] ? on : off; b.setAttribute('aria-pressed', st[key]); }; sync();
      b.onclick = () => { st[key] = !st[key]; sync(); try { localStorage.setItem(ls, st[key] ? '1' : '0'); } catch (e) {} if (key === 'vib' && st.vib) buzz(15); if (key === 'fx') document.body.classList.toggle('fxOff', !st.fx); }; const sb = $('soundBtn'); if (sb) sb.after(b); };
    mk('fxBtn', 'fx', '✨ 샷 효과 켜짐', '✨ 샷 효과 꺼짐', 'tb_fx'); mk('vibBtn', 'vib', IS_PHONE ? '📳 접촉 진동 켜짐' : '📳 접촉 진동 켜짐 (폰만)', IS_PHONE ? '📳 접촉 진동 꺼짐' : '📳 접촉 진동 꺼짐 (폰만)', 'tb_vib'); return; }
  }, 0);
let lastTouch = 0; function touchBuzz() { if (!FX_MODE() || !st.vib || !IS_PHONE || window.ANA_MODE || !play || !play.human || play.speed > 1.01 && play.replay) return; const n = performance.now(); if (n - lastTouch < 45) return; lastTouch = n; buzz(15); }
/* 샷 버튼 그림 (g = 게이지 값 0~1, 없으면 지금 힘) */
function drawShootBtn(g) { const el = $('shootCv'); if (!el || !el.isConnected) return; const x = el.getContext('2d'), s = 288, c = s / 2, rO = 128, r = 108, T = -Math.PI / 2, TAU = Math.PI * 2, inv = v => Math.pow(Math.max(0, (v - 0.35) / 7.65), 1 / 1.6);
  if (g == null) g = window.__sfxGauge ? window.__sfxGauge() : st.power; x.clearRect(0, 0, s, s); x.fillStyle = '#060b10'; x.beginPath(); x.arc(c, c, 143, 0, 7); x.fill(); x.lineWidth = 18; x.strokeStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.arc(c, c, rO, 0, 7); x.stroke();
  const p1 = inv(ZONES.speed[0]), p2 = inv(ZONES.speed[1]); x.save(); for (const [a, b, col] of [[0, p1, '#39ff88'], [p1, p2, '#ffcf4a'], [p2, 1, '#ff5a6e']]) { const e = Math.min(b, g); if (e > a) { x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 16; x.beginPath(); x.arc(c, c, rO, T + a * TAU, T + e * TAU); x.stroke(); } } x.restore();
  const gr = x.createRadialGradient(c - 34, c - 40, 10, c, c, r); gr.addColorStop(0, COLORS[0][0]); gr.addColorStop(1, COLORS[0][1]); x.fillStyle = gr; x.beginPath(); x.arc(c, c, r, 0, 7); x.fill();
  x.fillStyle = '#0b1a12'; x.font = "800 68px 'IBM Plex Sans KR',sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('샷', c, c + 52);
  x.fillStyle = '#1d5aa6'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(c + st.a * r, c - st.b * r, 14, 0, 7); x.fill(); x.stroke(); }
const SFX = (() => { const TAU = Math.PI * 2, R1 = (a, b) => a + Math.random() * (b - a), BOOM = 0.9, KC = [['#ffcf4a', '#39ff88', '255,207,74'], ['#ff4fd8', '#b06bff', '255,79,216'], ['#4fc3ff', '#e8fbff', '79,195,255']];
  let cv2 = null, x, W2 = 0, H2 = 0, D2 = 1, prevK = -1, armed = false; const F = { cur: null };
  const size = () => { D2 = Math.min(1.5, window.devicePixelRatio || 1); W2 = innerWidth; H2 = innerHeight; cv2.width = Math.round(W2 * D2); cv2.height = Math.round(H2 * D2); };
  /* v4.16 특수효과는 멀티·컴터 1대1만 (연습·시뮬레이터·분석기는 효과 없는 버전) */
  const on = () => FX_MODE() && st.fx && !SK_CALM;
  /* v4.16 세기 단계: 표준강도(힘 60%) 이상 = 지금 그대로(힘에 비례) · 그보다 약하면 3단계로 시각만 약하게 (시간은 모든 세기 같음)
     0~20% → 0.4배 · 20~40% → 0.6배 · 40~60% → 0.8배 (모양은 표준강도 기준) */
  const STD_P = 0.6, tierM = p => p >= STD_P ? 1 : p < 0.2 ? 0.4 : p < 0.4 ? 0.6 : 0.8; let MM = 1;
  const ease = t => Math.pow(t, 3.2);   // v4.19 처음엔 천천히, 끝으로 갈수록 빠르게 (끝에서 가장 빠르게 박힘, 넘침 없음)
  F.gauge = () => { const s = F.cur; if (armed && !s) return 0; if (!s) return st.power; const t = s.p.sk ? s.p.sk.t : 9; return t < SK_BACK ? Math.min(1, s.pw * Math.max(0, ease(t / SK_BACK))) : s.pw; };
  F.arm = () => { if (!on()) return; try { audioInit(); gaugeLoad(); } catch (e) {} armed = true; $('shoot').classList.add('go'); drawShootBtn(0); };
  F.disarm = () => { armed = false; $('shoot').classList.remove('go'); };
  F.start = p => { armed = false; if (!p || !p.sk || !on()) { F.disarm(); return; } if (!cv2) { cv2 = document.createElement('canvas'); cv2.id = 'shotFx'; cv2.setAttribute('aria-hidden', 'true'); document.documentElement.appendChild(cv2); x = cv2.getContext('2d'); }
    cv2.style.display = 'block'; size(); const gp = skPow(p.res), mm = tierM(gp), pw = gp >= STD_P ? gp : STD_P; MM = mm; q = $('shoot').getBoundingClientRect(); let k = Math.floor(Math.random() * 3); if (k === prevK) k = (k + 1 + Math.floor(Math.random() * 2)) % 3; prevK = k;
    p.sk.f = SK_BACK; const s = F.cur = { p, k, pw, gp, mm, u: -1, bad: false, reached: false, cx: q.left + q.width / 2, cy: q.top + q.height / 2, sc: q.width / 288, sparks: [], n: [], bolts: [], boltT: 0 }; s.far = Math.hypot(Math.max(s.cx, W2 - s.cx), Math.max(s.cy, H2 - s.cy)); s.BR = 128 * s.sc;
    if (k !== 2) for (let i = 0, n = (40 + 110 * pw) * mm; i < n; i++) s.n.push({ a: R1(0, TAU), v: R1(0.25, 0.5 + 0.9 * pw) * s.far * 2.2, l: R1(0.45, 1) * BOOM, w: R1(1.5, 3.6), c: Math.random() < 0.25 ? '#fff' : Math.random() < 0.55 ? KC[k][0] : KC[k][1] });
    if (st.sound && AU.ctx) try { charge(AU.ctx.currentTime + 0.005, gp, (0.6 + 0.4 * pw) * mm); } catch (e) {} };   // 게이지 차오르는 소리 (게이지 소리만)
  const osc = (T, f0, f1, len, g, type) => { const C = AU.ctx, o = C.createOscillator(), a = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(f1, T + len); a.gain.setValueAtTime(0.0001, T); a.gain.linearRampToValueAtTime(g, T + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, T + len); o.connect(a); out(a, 0.2); o.start(T); o.stop(T + len + 0.02); };
  /* v4.19 게이지 차오름 소리: 게이지와 같은 곡선(t^3.2)으로 음높이가 올라가는 충전음 + 점점 밝아지는 바람 소리, 끝으로 갈수록 커짐 → 끝에서 뚝 끊기고 예비 스파크 '지직'으로 이어짐 */
  /* v4.22 게이지 차오름 소리 = 김피디가 준 녹음(land.wav)의 앞 0.5초를 2배속으로 0.25초에 (v4.23, 원본 2.58초 → 게이지 시간에서 끊음, 끝 30ms 페이드, 시간 정확하게 wav 그대로). 불러오기 전·실패 시에는 아래 합성음 */
  const GAUGE_MP3 = 'data:audio/wav;base64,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'; let gaugeBuf = null, gaugeTry = false;
  const gaugeLoad = () => { if (gaugeTry || !AU.ctx) return; gaugeTry = true; try { const bin = atob(GAUGE_MP3.split(',')[1]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); AU.ctx.decodeAudioData(u8.buffer).then(b => { gaugeBuf = b; }).catch(() => {}); } catch (e) {} };
  F.gaugeLoad = gaugeLoad;
  /* v4.25 네온 폭발 효과음 = 김피디가 준 녹음(pshield.wav, 원본 1.09초) → 대폭발 0.9초에서 끊음(끝 80ms 페이드). 불러오기 전·실패 시에는 이전 합성음 */
  const NEON_WAV = 'data:audio/wav;base64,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av5s/mz+cP5x/nP+dv54/n/+g/6G/o7+kv6Y/qH+qf6y/rr+w/7I/s7+1P7f/ub+7P70/vv+Af8I/wz/E/8Z/yH/J/8t/zX/O/9G/1D/W/9m/3H/ff+K/5n/rf++/8n/0//c/+X/6P/u//f/+/8DAAkAEAAWABsAHgAiACcALgAyADcAOgA/AEIARQBKAEwAUQBSAFUAVABWAFcAVwBbAFwAYQBmAGwAdgCAAI0AnACuAL0AzgDfAPIAAgERASABKwE5AUMBTAFUAVcBXQFiAWIBYgFgAV0BWwFZAVUBUQFOAUoBRgFCAUABPAE6ATUBMgEuASoBJQEhARwBGAETARABDgELAQgBBgECAQIB/wD+AP0A/AD5APcA9gDzAPAA7QDqAOQA4ADZANQAywDEAL0AtgCxAKwAqQCoAKMAogCfAJ0AnACbAJwAnQCdAJ0AnQCdAJwAngCeAJ8AoQCgAKAAnwCeAJ0AnACcAJwAmwCbAJ0AoACkAKkArgC1ALsAwADFAMsAzwDSANYA2ADZANoA2wDZANoA2ADWANUA0wDRAM8A0ADSANUA2gDlAPEAAQERASQBPAFXAW0BigGfAbEBwAHMAdIB0gHRAc0BwwG5AaoBmgGHAXQBXQFKATQBHgEIAfMA3QDKALUAowCOAHsAaQBWAEIAMAAcAAoA9//m/9L/wv+u/57/j/9//3D/Y/9Y/07/Q/87/zP/K/8k/x7/Gf8W/xL/D/8O/wr/Cf8H/wf/Bv8E/wP/A/8A//7+/v78/vv++v74/vj+9v70/vX+8/7z/vX+9P71/vj++/4A/wP/Cf8O/xL/GP8d/yP/Kf8v/zT/Of8+/0L/Rv9K/07/Uf9T/1X/WP9b/1v/XP9d/17/X/9g/2L/Y/9l/2f/av9t/2//c/90/3j/e/9+/4L/hf+J/43/kP+S/5b/mf+c/6D/of+l/6j/q/+v/7L/tf+5/73/wP/C/8b/yf/M/8//0v/V/9j/2//e/+H/5P/o/+v/7//z//f/+//+/wIABwALABAAEwAYABwAIQAjACcAKQAqACwALAAuAC8AMAAwADAAMAAwADAAMAAwADAAMAAwADAALwAvAC4ALQAtAC0AKwArACoAKgAqACkAKgAqACsAKwAtAC8AMAAyADUANwA5ADsAPQA/AEAAQQBCAEIAQgBBAEAAPwA+AD0AOwA5ADgANgA0ADIAMQAvAC4ALQArACoAKQAoACcAJgAkACQAIwAiACEAIQAgACAAHwAeAB0AHQAcABwAGwAaABoAGQAYABgAFwAWABUAFAAUABMAEgARABAADwAOAA4ADQANAAwADAAMAAsACwALAAoACgAKAAoACQAJAAkACAAIAAgACAAHAAcABwAHAAYABgAFAAUABQAEAAQABAADAAMAAwACAAIAAQABAAAA'; let neonBuf = null, neonTry = false;
  const neonLoad = () => { if (neonTry || !AU.ctx) return; neonTry = true; try { const bin = atob(NEON_WAV.split(',')[1]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); AU.ctx.decodeAudioData(u8.buffer).then(b => { neonBuf = b; }).catch(() => {}); } catch (e) {} };
  const neonRec = (T, v) => { const C = AU.ctx, s = C.createBufferSource(), g = C.createGain(); s.buffer = neonBuf; g.gain.setValueAtTime(v, T); g.gain.setValueAtTime(v, T + BOOM - 0.04); g.gain.linearRampToValueAtTime(0.0001, T + BOOM); s.connect(g); out(g, 0.2); s.start(T, 0, BOOM + 0.01); }; F.neonRec = (T, v) => neonBuf && neonRec(T, v);
  const chargeRec = (T, v) => { const C = AU.ctx, s = C.createBufferSource(), g = C.createGain(); s.buffer = gaugeBuf; s.playbackRate.value = 2; g.gain.setValueAtTime(0.9 * v, T); g.gain.setValueAtTime(0.9 * v, T + SK_BACK - 0.03); g.gain.linearRampToValueAtTime(0.0001, T + SK_BACK); s.connect(g); out(g, 0.15); s.start(T, 0, (SK_BACK + 0.01) * 2); };   // v4.23 2배속: 원본 앞 0.5초를 0.25초에
  const charge = (T, gp, v) => { if (gaugeBuf) return chargeRec(T, v); const C = AU.ctx, D = SK_BACK, N = 32, cur = (a, b, k) => Float32Array.from({ length: N }, (_, i) => a + (b - a) * Math.pow(i / (N - 1), k)), top = 500 + 1300 * gp;
    const env = C.createGain(), trem = C.createGain(); env.gain.value = 0.0001; env.gain.setValueCurveAtTime(cur(0.0001, 0.16 * v, 2.2), T, D); env.gain.exponentialRampToValueAtTime(0.0001, T + D + 0.025); trem.gain.value = 0.75; trem.connect(env); out(env, 0.15);
    for (const [type, mul, g] of [['triangle', 1, 1], ['sawtooth', 2.005, 0.35], ['sine', 0.5, 0.6]]) { const o = C.createOscillator(), a = C.createGain(); o.type = type; o.frequency.setValueCurveAtTime(cur(140 * mul, top * mul, 3.2), T, D); a.gain.value = g; o.connect(a).connect(trem); o.start(T); o.stop(T + D + 0.04); }
    const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.setValueCurveAtTime(cur(8, 38, 3.2), T, D); lg.gain.value = 0.25; lfo.connect(lg).connect(trem.gain); lfo.start(T); lfo.stop(T + D + 0.04);   // 떨림이 점점 빨라짐 (충전 느낌)
    const n = C.createBufferSource(), bp = C.createBiquadFilter(), na = C.createGain(); n.buffer = AU.noise; n.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueCurveAtTime(cur(400, 3000 + 3000 * gp, 3.2), T, D); na.gain.value = 0.5; n.connect(bp).connect(na).connect(trem); n.start(T); n.stop(T + D + 0.04); };
  F.charge = charge;
  const tip = s => { const a = -Math.PI / 2 + Math.min(1, s.gp) * TAU; return [s.cx + Math.cos(a) * s.BR, s.cy + Math.sin(a) * s.BR, a]; };
  const spark = (s, n, sp) => { const [px, py, a] = tip(s), left = s.p.sk ? skHit(s.p.sk) - s.p.sk.t : 0; for (let i = 0; i < n; i++) { const d = a + Math.PI / 2 + R1(-1.4, 1.4) + (Math.random() < 0.5 ? 0 : Math.PI * 0.35), v = R1(120, 420) * sp; s.sparks.push({ x: px, y: py, vx: Math.cos(d) * v, vy: Math.sin(d) * v, life: Math.max(0.05, Math.min(R1(0.1, 0.2), left)), t: 0, c: Math.random() < 0.5 ? '#fff3c4' : Math.random() < 0.6 ? '#ffcf4a' : KC[s.k][0] }); } };
  F.reach = s => { s.reached = true; spark(s, Math.round((16 + 30 * s.pw) * s.mm), (0.7 + 0.6 * s.pw) * (0.5 + 0.5 * s.mm)); buzz([6, 18, 6]); if (st.sound && AU.ctx) try { const T = AU.ctx.currentTime + 0.005; for (let i = 0; i < 4; i++) burst(T + i * 0.03, 0.02, 0.14 + 0.16 * s.pw, 'highpass', 5000, 1, 0); } catch (e) {} };
  F.hit = (pw0, bad) => { const s = F.cur; if (!s) return; const pw = s.pw, mm = s.mm; s.u = 0; s.bad = bad; s.sparks = []; const r = Math.round; if (bad) { buzz(30); return; }
    buzz(s.k === 1 ? r((45 + 75 * pw) * mm) : s.k === 2 ? [r((20 + 25 * pw) * mm), 30, 10, 45, r((18 * pw + 6) * mm), 25, 8] : r((25 + 55 * pw) * mm));
    try { const b = $('shoot'); b.animate([{ transform: 'scale(.82)' }, { transform: `scale(${1 + (0.05 + 0.12 * pw) * mm})`, offset: 0.3 }, { transform: 'scale(.97)', offset: 0.65 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
      if (mm === 1) { const a = (s.k === 1 ? 5 : 3) * pw; $('panel').animate([{ transform: 'none' }, { transform: `translate(${-a}px,${a}px)` }, { transform: `translate(${a * 0.7}px,${-a * 0.6}px)` }, { transform: 'none' }], { duration: 180 }); } } catch (e) {}
    if (st.sound && AU.ctx) try { const T = AU.ctx.currentTime + 0.005, g = (0.25 + 0.55 * pw) * (0.4 + 0.6 * mm);
      if (s.k === 0) { if (neonBuf) neonRec(T, 0.55 * g); else { osc(T, 150, 45, 0.26, g, 'sine'); burst(T, 0.14, g * 0.3, 'highpass', 3000, 0.8, 0.2); } }
      if (s.k === 1) { osc(T, 110, 28, 0.6, g * 1.1, 'sine'); burst(T, 0.45, g * 0.45, 'lowpass', 900, 0.7, 0.3); }
      if (s.k === 2) { for (let i = 0; i < 10; i++) burst(T + i * 0.035 + R1(0, 0.02), 0.03, g * 0.7 * (1 - i / 11), 'bandpass', R1(1500, 6000), 3, 0.2); osc(T, 95, 50, 0.45, g * 0.4, 'sawtooth'); burst(T + 0.04, 0.5, g * 0.35, 'lowpass', 500, 0.7, 0.5); } } catch (e) {} };
  const glow = (cx, cy, r, a, c) => { a *= MM; r *= 0.6 + 0.4 * MM; if (r <= 0 || a <= 0) return; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.3, `rgba(${c},${a * 0.65})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  const line = (P, col, w, a) => { a *= MM; w *= 0.6 + 0.4 * MM; x.beginPath(); P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.strokeStyle = col; x.globalAlpha = a * 0.22; x.lineWidth = w * 4; x.stroke(); x.globalAlpha = a; x.lineWidth = w; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = w * 0.35; x.stroke(); x.globalAlpha = 1; };   // 네온 선: 옅은 번짐 + 색 + 흰 심
  const ring = (cx, cy, r, w, a, col) => { a *= MM; w *= MM; x.globalAlpha = a; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 22; x.lineWidth = w; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = w * 0.3; x.stroke(); x.globalAlpha = 1; };
  const jag = (x0, y0, x1, y1, j) => { const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 28)), P = [[x0, y0]]; for (let i = 1; i < n; i++) { const f = i / n; P.push([x0 + (x1 - x0) * f + R1(-j, j), y0 + (y1 - y0) * f + R1(-j, j)]); } P.push([x1, y1]); return P; };
  const storm = s => { s.bolts = []; const n = Math.max(2, Math.round((3 + 7 * s.pw) * s.mm));   // 버튼에서 화면 가장자리까지
    for (let i = 0; i < n; i++) { const e = (i / n + R1(0, 0.08)) * (2 * H2 + 2 * W2 * 0.9), m = 12; let ex, ey; if (e < H2) { ex = -m; ey = H2 - e; } else if (e < H2 + W2) { ex = e - H2; ey = -m; } else if (e < 2 * H2 + W2) { ex = W2 + m; ey = e - H2 - W2; } else { ex = 2 * H2 + 2 * W2 - e; ey = H2 + m; }
      const a = Math.atan2(ey - s.cy, ex - s.cx), P = jag(s.cx + Math.cos(a) * s.BR, s.cy + Math.sin(a) * s.BR, ex, ey, 15); s.bolts.push({ P, w: 2.4 + 2 * s.pw });
      for (let f = 0; f < 1 + Math.round(2 * s.pw); f++) { const [bx, by] = P[Math.floor(R1(0.25, 0.8) * (P.length - 1))], b = a + R1(-0.9, 0.9), d = R1(60, 190); s.bolts.push({ P: jag(bx, by, bx + Math.cos(b) * d, by + Math.sin(b) * d, 10), w: 1.4 }); } } };
  F.stop = () => { F.cur = null; armed = false; $('shoot').classList.remove('go'); if (cv2) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv2.width, cv2.height); cv2.style.display = 'none'; } drawShootBtn(); };
  F.tick = dt => { if (!gaugeTry && AU.ctx) gaugeLoad(); if (!neonTry && AU.ctx) neonLoad(); const s = F.cur; if (!s) return; if (s.u >= 0) s.u += dt; else if (play !== s.p) return F.stop(); else { const t = s.p.sk ? s.p.sk.t : 9; if (!s.reached && t >= SK_BACK) F.reach(s); else if (s.reached && Math.random() < 0.7 * s.mm) spark(s, 2, 0.6); }
    if (s.u > BOOM || (s.bad && s.u > 0.4)) return F.stop(); drawShootBtn(); F.draw(s, dt); };
  F.draw = (s, dt) => { const { cx, cy, BR, pw, u, k } = s, c3 = KC[k]; x.setTransform(D2, 0, 0, D2, 0, 0); x.clearRect(0, 0, W2, H2); x.lineCap = 'round'; x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
    if (u < 0 && s.reached) { const [px, py] = tip(s); glow(px, py, 26 + 30 * pw, 0.9, '255,220,140'); for (let i = 0; i < 2 + Math.round(2 * pw); i++) { const a = R1(0, TAU), d = R1(14, 30 + 26 * pw); line(jag(px, py, px + Math.cos(a) * d, py + Math.sin(a) * d, 5), Math.random() < 0.5 ? '#fff3c4' : c3[0], 1.6, R1(0.6, 1)); } }   // 예비 스파크 (게이지 끝)
    s.sparks = s.sparks.filter(q => q.t < q.life); for (const q of s.sparks) { q.t += dt; q.vy += 600 * dt; const ox = q.x, oy = q.y; q.x += q.vx * dt; q.y += q.vy * dt; const f = q.t / q.life; line([[ox, oy], [q.x, q.y]], q.c, 2.4 * (1 - f) + 0.6, 1 - f); }
    if (u >= 0 && s.bad) { const v = u / 0.4; x.strokeStyle = `rgba(255,110,90,${1 - v})`; x.lineWidth = 5 * (1 - v); x.beginPath(); x.arc(cx, cy, BR + 26 * v, 0, 7); x.stroke(); }
    else if (u >= 0) { const v = u / BOOM, e3 = q => 1 - Math.pow(1 - q, 3);   // 대폭발: 셋 다 BOOM 동안
      if (k === 2) { const fl = Math.max(v < 0.15 ? 1 - v / 0.15 : 0, v > 0.4 && v < 0.54 ? (1 - (v - 0.4) / 0.14) * 0.45 : 0) * (0.25 + 0.4 * pw) * MM; if (fl > 0) { x.fillStyle = `rgba(120,200,255,${fl})`; x.fillRect(0, 0, W2, H2); }
        s.boltT -= dt; if (s.boltT <= 0) { s.boltT = 0.07; storm(s); } const a = (1 - v) * (0.75 + 0.25 * Math.random()); for (const b of s.bolts) line(b.P, c3[0], b.w, a); glow(cx, cy, BR * (2 + pw), (1 - v) * 0.7, c3[2]); }
      else { if (k === 0) { if (v < 0.25) glow(cx, cy, BR * (2.4 + 3 * pw), (1 - v / 0.25) * 0.9, c3[2]); for (let i = 0; i < 3; i++) { const w = (v - i * 0.11) / 0.78; if (w > 0 && w < 1) ring(cx, cy, BR + s.far * (0.3 + 0.75 * pw) * (0.5 + 0.5 * MM) * e3(w), (10 - 2 * i) * (1 - w), (1 - w) * 0.95, i === 1 ? c3[1] : c3[0]); } }
        else { const bw = (34 + 80 * pw) * (1 - v) * MM, top = cy * (1 - Math.min(1, (0.45 + 0.75 * pw) * (0.5 + 0.5 * MM))), gr = x.createLinearGradient(0, cy, 0, top); gr.addColorStop(0, `rgba(255,200,245,${(1 - v) * MM})`); gr.addColorStop(1, `rgba(176,107,255,${(1 - v) * 0.4 * MM})`); x.fillStyle = gr; x.fillRect(cx - bw / 2, top, bw, cy - top); x.fillStyle = `rgba(255,255,255,${(1 - v) * 0.8 * MM})`; x.fillRect(cx - bw / 7, top, bw / 3.5, cy - top); glow(cx, cy, BR * (2.4 + 3.5 * pw), (1 - v) * 0.9, c3[2]); }
        for (const n of s.n) { const f = u / n.l; if (f >= 1) continue; const d = BR + n.v * (0.5 + 0.5 * MM) * (1 - Math.exp(-3 * u)) / 3, l = 4 + n.v * 0.045 * (1 - f), dx = Math.cos(n.a), dy = Math.sin(n.a), gy = 90 * u * u; line([[cx + dx * d, cy + dy * d + gy], [cx + dx * (d + l), cy + dy * (d + l) + gy]], n.c, n.w * (1 - f * 0.6), 1 - f); } } }
    x.globalCompositeOperation = 'source-over'; };
  F.BOOM = BOOM; window.__sfxGauge = F.gauge; return F; })();
// 돌려주는 값: 공이 굴러가도 되면 true
/* v4.17 공 출발(k.go): 대폭발이 화면을 가리는 동안은 공이 서 있다가, 대폭발이 끝난 뒤 출발 (미스큐·효과 없는 샷은 바로) */
function stepStrike(p, dt) { const k = p.sk, pw = skPow(p.res); k.t += dt;
  const H = skHit(k); if (!k.hit && k.t >= H) { const bad = !!(p.res.strike && p.res.strike.miscue), fx = SFX.cur && SFX.cur.p === p; k.hit = true; k.t = H; k.go = H + (fx && !bad ? SFX.BOOM : 0.03 + 0.08 * pw); snd(bad ? 'miscue' : 'cue', p.res.shot.V); if (fx) SFX.hit(pw, bad); }
  if (k.hit && k.t >= k.go + SK_FX) p.sk = null;
  return k.hit && k.t >= k.go; }
function drawStrikeCue() { const res = play.res, k = play.sk, pw = skPow(res), f = res.frames[0], at = { x: f[0], y: f[1] }, g0 = R + 0.015 + pw * 0.12, gB = g0 + 0.05 + pw * 0.16; let g, al = 1;
  const F0 = skFill(k);
  if (k.t < F0) g = g0;   // 게이지 차오르는 동안 큐는 가만히
  else if (k.t < F0 + SK_PULL) { const u = (k.t - F0) / SK_PULL; g = g0 + (gB - g0) * (1 - (1 - u) * (1 - u)); }
  else if (!k.hit) { const u = Math.min(1, (k.t - F0 - SK_PULL) / SK_FWD); g = gB + (R - gB) * u * u; }
  else { const u = Math.max(0, k.t - k.go) / 0.22; if (u >= 1) return; g = R - (0.02 + 0.06 * pw) * Math.min(1, u * 2.5); al = 1 - u; }
  ctx.save(); ctx.globalAlpha = al; drawCue(g, res.shot.phi, at); ctx.restore(); }
function drawStrikeFx() { const res = play.res, k = play.sk; if (!k.hit || k.t < k.go) return; const pw = skPow(res), u = Math.min(1, (k.t - k.go) / SK_FX), bad = res.strike && res.strike.miscue, C = bad ? '255,120,90' : '255,207,74', f = res.frames[0], x = f[0], y = f[1], e = 1 - Math.pow(1 - u, 3), A = (1 - u) * (0.25 + 0.75 * pw);
  ctx.save(); ctx.lineCap = 'round';
  for (const [m, a] of [[1, 1], [0.62, 0.5]]) { ctx.strokeStyle = `rgba(${C},${A * a})`; ctx.lineWidth = (0.004 + 0.016 * pw) * (1 - u * 0.7); ctx.beginPath(); ctx.arc(x, y, R + (0.05 + 0.3 * pw) * e * m, 0, 7); ctx.stroke(); }
  if (u < 0.35) { const v = 1 - u / 0.35, q = R * (1.6 + 2.4 * pw), g = ctx.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(255,255,255,${v * (0.3 + 0.6 * pw)})`); g.addColorStop(1, `rgba(${C},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill(); }
  ctx.restore(); }
function drawShake(pos) { const k = play && play.sk, u = k && k.hit && k.t >= k.go ? (k.t - k.go) / 0.22 : 1, pw = k ? skPow(play.res) : 0;
  if (u >= 1 || SK_CALM || pw < 0.4) return draw(pos); const a = 0.016 * pw * pw * (1 - u), ph = play.res.shot.phi, s = Math.cos(u * 16) * a; ctx.save(); ctx.translate(Math.cos(ph) * s, Math.sin(ph) * s); draw(pos); ctx.restore(); }
function stepPlay(dt) { const p = play, res = p.res; if (!p.sk || stepStrike(p, dt)) p.t += dt * p.speed;
  const hz = params.recordHz, fi = Math.min(res.frames.length - 1, p.t * hz), a = Math.floor(fi), b = Math.min(res.frames.length - 1, a + 1), u = fi - a, fa = res.frames[a], fb = res.frames[b];
  const pos = Array.from({ length: fa.length / 8 }, (_, k) => k).map(k => { const o = k * 8, src = u < 0.5 ? fa : fb; return [fa[o] + (fb[o] - fa[o]) * u, fa[o + 1] + (fb[o + 1] - fa[o + 1]) * u, fa[o + 2] + (fb[o + 2] - fa[o + 2]) * u, fa[o + 7], [src[o + 3], src[o + 4], src[o + 5], src[o + 6]]]; });
  while (p.evi < res.events.length && res.events[p.evi].t <= p.t) { const e = res.events[p.evi++]; snd(e.type, e.speed); if (e.type === 'ball' ? e.i === 0 || e.j === 0 : e.type === 'cushion' && e.i === 0) touchBuzz(); if (e.type === 'cushion' && e.i === 0) try { TBP.hit(res, e); } catch (er) {} }
  if (res.orbitHit && !p.orbDone && p.t >= res.orbitHit.t) { p.orbDone = true; orbitSnd(); }   // v1.45 둥글레차 궤도가 2적구에 닿는 순간 '뾰롱'
  { let sum = 0; for (let k = 0; k < fa.length / 8; k++) { const o = k * 8; if (fa[o + 7] < 0.5) sum += Math.hypot(fb[o] - fa[o], fb[o + 1] - fa[o + 1]) * hz; } rollSound(sum * Math.min(1, p.speed)); }
  $('live').textContent = liveInfo(res, Math.min(p.t, res.duration));
  draw(pos);   // v4.21 큐가 수구에 닿을 때 다이 흔들림(drawShake) 없앰
  if (p.t >= res.duration) { rollSound(0); play = null; res._played = true; try { TBP.hold(false); } catch (e) {}
    if (p.replay) { balls = p.replay; $('live').hidden = true; showResult(res); buildPos(); ui(); draw(); return; }
    balls = res.balls.map(b => Object.assign({}, b, { q: b.q.slice(), vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, still: true, air: false, z: R })); respotOff(res); $('live').hidden = true; showResult(res); if (window.onShotEnd) window.onShotEnd(res); buildPos(); ui(); draw(); } }

/* ---------- result ---------- */
/* v2.53 깻잎 이벤트: 3쿠션에서 수구가 1적구만 맞히고, 쿠션 3개를 채운 뒤 2적구를 0.3mm 이하 틈으로 비켜 가서 실패한 샷 → 틈(mm) 돌려줌
   틈 = 물리엔진이 0.0001초마다 잰 수구·2적구 표면 사이 최소 거리(공이 떠 있으면 높이까지 포함) */
const KKAE_MM = 0.3;
function kkaeGap(res) { if (!res || !res.near) return null; const md = res.mode || mode;
  if (res.events.some(e => e.type === 'offtable' && e.i === 0)) return null;
  if (md === 'four') {   /* v2.77 4구: 파울(노란 공) 없이 빨간 공 하나만 맞히고, 다른 빨간 공을 0.3mm 이하로 비켜 실패 */
    const j = judge4(res); if (j.ok || j.foul || j.n !== 1) return null; const hit = new Set(res.events.filter(e => e.type === 'ball' && (e.i === 0 || e.j === 0)).map(e => e.i === 0 ? e.j : e.i));
    const o = [2, 3].find(k => !hit.has(k)), n = res.near[o]; return n && n.g > 0 && n.g * 1000 <= KKAE_MM ? +(n.g * 1000).toFixed(3) : null; }
  if (md !== 'three') return null; const j = judge(res); if (j.ok || j.hit.length !== 1) return null;
  const o = [1, 2].find(k => !j.hit.includes(k)), n = res.near[o]; if (!n || !(n.g > 0) || n.g * 1000 > KKAE_MM) return null;
  const cush = res.events.filter(e => e.type === 'cushion' && e.i === 0 && e.t <= n.t).length; return cush >= 3 ? +(n.g * 1000).toFixed(3) : null; }
/* v2.96 '핥았다' 이벤트: 득점이 인정된 샷에서 수구가 2적구(3쿠션: 두 번째로 맞힌 공 / 4구: 두 번째로 맞힌 빨간 공)에 닿은 두께가 0.2mm 이하
   두께(겹친 폭) = 2R(1 − sinθ), θ = 부딪힌 순간 두 공 상대 속도와 중심선 사이 각 (cosθ = speed/vr, 물리엔진 기록값) → mm 돌려줌. 득점 여부는 부르는 쪽이 판정(scored) */
const HAK_MM = 0.2;
function hakThick(res, scored) { if (!scored || !res || !res.events) return null; const md = res.mode || mode;
  if (res.events.some(e => e.type === 'offtable' && e.i === 0)) return null;
  const hit = []; let e2 = null;
  for (const e of res.events) { if (e.type !== 'ball' || (e.i !== 0 && e.j !== 0)) continue; const o = e.i === 0 ? e.j : e.i; if (md === 'four' && o === 1) continue; if (!hit.includes(o)) { hit.push(o); if (hit.length === 2) { e2 = e; break; } } }
  if (!e2 || !(e2.vr > 0)) return null; const c = Math.min(1, e2.speed / e2.vr), mm = 2 * (res.params && res.params.R || params.R) * (1 - Math.sqrt(1 - c * c)) * 1000;
  return mm > 0 && mm <= HAK_MM ? +mm.toFixed(3) : null; }
const hakScored = res => (res.mode || mode) === 'four' ? judge4(res).ok : judge(res).ok;   // 연습·시뮬레이터용 득점 판정 (멀티·컴터 1대1은 각자 판정 결과를 넘김)
// 깻잎 이벤트 화면: 배경 그림은 gh-pages 의 bg/kkaennip-event.jpg (없으면 기본 그림) · v2.94 저절로 안 닫힘 → [닫기] 버튼(또는 폰 뒤로가기)으로만 닫힘
const KKAE_IMG = 'https://lampvava2-cell.github.io/SevenPokerClaude/bg/kkaennip-event.jpg', HAK_IMG = 'https://lampvava2-cell.github.io/SevenPokerClaude/bg/hak-event.jpg';   /* v2.96 핥았다 화면 그림: gh-pages bg/hak-event.jpg (없으면 기본 무늬) */
function kkaeShow(mm, foot, noWin, kind) { const hak = kind === 'hak'; return new Promise(done => { const o = document.createElement('div'); o.id = 'kkae'; if (hak) o.classList.add('hak'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', hak ? '핥았다 쿠폰 이벤트' : '깻잎쿠폰 이벤트');
  if (hak) o.innerHTML = `<div class="kk"><div class="kkImg"><img alt="" hidden></div><div class="kkTx"><div class="kkTop">👅 핥았습니다!!! 👅</div><div class="kkMm">${mm.toFixed(2)}<small>mm</small></div>
    <p>제대로 핥으셨습니다 두께 ${mm.toFixed(2)} mm!!</p><p class="kkStd">판정기준 두께 <b>${HAK_MM.toFixed(2)} mm</b> 이하로 핥으셨어요</p></div><div class="kkFt">${noWin ? '' : '<b class="kkWin">핥았다 쿠폰 발행 해드립니다</b><span class="kkRt">핥았다 쿠폰 10장은 청년회 모임에서 5천원 공제 효과 입니다</span>'}${foot ? '<small class="kkNote">' + foot + '</small>' : ''}<button type="button" class="kkX">닫기</button></div></div>`;   /* v2.96 핥았다 이벤트 (문구: 김피디) */
  else o.innerHTML = `<div class="kk"><div class="kkImg"><img alt="" hidden></div><div class="kkTx"><div class="kkTop">🌿 깻잎 한 장 차이 🌿</div><div class="kkMm">${mm.toFixed(2)}<small>mm</small></div>
    <p>농촌진흥청 데이터를 보면 깻잎 한장의 두께는 0.3mm 수준입니다. 선생님은 방금 그보다 얇은 차이로 득점실패 하셨습니다.${noWin ? '' : ' 깻잎쿠폰 드립니다'}</p></div><div class="kkFt">${noWin ? '' : '<b class="kkWin">깻잎쿠폰 획득하셨슴미다!!</b><span class="kkRt"><i>혜택1</i>청년회 모임 가거든 깻잎 무제한 드세요</span><span class="kkRt"><i>혜택2</i>깻잎쿠폰 10장은 모임비용 5천원 공제 효력 <em>(9장은 효력 없어요)</em></span>'}${foot ? '<small class="kkNote">' + foot + '</small>' : ''}<button type="button" class="kkX">닫기</button></div></div>`;   /* v2.79 하단 큰 글씨 당첨 문구 · v2.94 혜택1·2 문구 + 닫기 버튼 */
  const im = o.querySelector('img'); im.onload = () => { im.hidden = false; o.classList.add('hasImg'); if (hak || im.naturalWidth > im.naturalHeight * 1.2) { o.classList.add('wide');   /* v2.97 핥았다 그림(정사각 스티커)도 카드 위쪽에 따로 — 글자가 얼굴을 가리지 않게 */ const ib = o.querySelector('.kkImg'); if (ib) ib.style.bottom = ''; } };   /* v2.80 가로로 긴 그림은 카드 위쪽에 통째로 (얼굴 안 잘리게) */ im.src = (hak ? HAK_IMG : KKAE_IMG) + '?v=' + Math.floor(Date.now() / 600000);
  let t = 0; const close = () => { if (!o.parentNode) return; clearTimeout(t); o.classList.add('out'); setTimeout(() => { o.remove(); done(); }, 350); };
  o._close = close; o.querySelector('.kkX').addEventListener('click', close); document.body.appendChild(o); { const ft = o.querySelector('.kkFt'), ib = o.querySelector('.kkImg'); if (ft && ib) ib.style.bottom = (ft.offsetHeight + 22) + 'px'; }   /* v2.79 배경 그림(공 두 개)이 하단 문구에 가리지 않게 그 위에서 끝나게 */ requestAnimationFrame(() => o.classList.add('on'));
  try { if (navigator.vibrate) navigator.vibrate([60, 60, 120]); } catch (e) {} }); }
window.kkaeGap = kkaeGap; window.kkaeShow = kkaeShow; window.hakThick = hakThick; window.hakScored = hakScored;
/* v2.85 폰 '뒤로가기' 공통 규칙 (연습·컴터1대1·시뮬레이터·샷 분석기·멀티 공용)
   맨 위에 떠 있는 것부터 하나씩 닫음: 3D 리플레이 → 화면별 규칙(tbBackHooks) → 깻잎 화면 → 떠 있는 창(닫기·NO·취소 버튼) → 추가옵션 모음
   닫을 게 없으면 false → 각 화면의 '그만할까요?' / '메인메뉴로 나갈까요?' 확인. data-base 가 붙은 창(첫 화면 역할)은 닫지 않음 */
window.tbBackHooks = window.tbBackHooks || [];
function tbVis(el) { if (!el || el.hidden) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0; }
function tbBackClose() {
  try { if (window.Replay3D && Replay3D.isOpen()) { Replay3D.close(); return true; } } catch (e) {}
  const kk = document.getElementById('kkae'); if (kk && !kk.classList.contains('out')) { if (kk._close) kk._close(); else kk.click(); return true; }
  for (const h of window.tbBackHooks) { try { if (h()) return true; } catch (e) {} }
  const zOf = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { const z = parseInt(getComputedStyle(n).zIndex, 10); if (!isNaN(z)) return z; } return 0; };
  const cand = [...document.querySelectorAll('[role=dialog], .vsBox, .simOv')].filter(el => !['quitAsk', 'leaveBox', 'whoBox', 'kkae', 'r3d'].includes(el.id) && !el.dataset.base && tbVis(el));
  if (cand.length) { cand.sort((a, b) => zOf(a) - zOf(b) || (a.compareDocumentPosition(b) & 4 ? -1 : 1)); const el = cand[cand.length - 1];
    const b = [...el.querySelectorAll('[data-back], .ox, .wx, [aria-label="닫기"], #vsRuleBack')].find(tbVis) || [...el.querySelectorAll('button')].find(x => tbVis(x) && /^(✕|×|닫기|NO|아니요|아니오|취소|돌아가기|계속하기|확인|알겠어요|숙지완료)/.test(x.textContent.trim()));
    if (b) b.click(); else el.hidden = true; return true; }
  const mb = document.getElementById('moreBox'); if (mb && !mb.hidden) { const bt = document.getElementById('moreBtn'); if (bt) bt.click(); else mb.hidden = true; return true; }
  return false; }
window.tbBackClose = tbBackClose;
function judge(res) { let cush = 0, hit = [], first = null, at2 = null;
  for (const e of res.events) { if (e.type === 'cushion' && e.i === 0) { if (!first) first = 'rail'; if (hit.length < 2) cush++; }
    if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!first) first = 'ball'; if (!hit.includes(o)) { hit.push(o); if (hit.length === 2) at2 = cush; } } }
  return { ok: hit.length === 2 && at2 >= 3, cush, at2, hit, first }; }
/* ---------- 득점 샷 이름 (한국명 + 당구장 일본식 명칭) ----------
   일본식 명칭은 자료마다 조금씩 다름 → SHOT_NAMES 표만 고치면 표시가 바뀜 */
// 참고: '당구(4구,3구) 용어 및 기술 총정리' (Focus Daily, 2021) — 한국 당구장 통용 명칭 기준
const SHOT_NAMES = {
  front: ['앞돌리기', '오마시'], back: ['뒤돌리기', '우라마시'], side: ['옆돌리기', '하꼬마시'], corner: ['제각돌리기', '하꼬마시'],
  grand: ['대회전', '네지'], bank: ['빈쿠션', '가라꾸'], grandBank: ['대회전 빈쿠션', '네지 가라꾸'], hook: ['걸어치기', '히까끼'],
  long: ['길게치기', '다데'], cross: ['횡단샷', '더블'], double: ['더블레일', ''], reverse: ['역회전', '접시'],
  follow: ['밀어치기', '오시'], bigFollow: ['강하게 밀어치기', '황오시'], draw: ['끌어치기', '히끼'], thin: ['얇게치기', '나미'], masse: ['찍어치기', '맛세이'],
  one: ['원쿠션', ''], two: ['투쿠션', ''], three: ['쓰리쿠션', ''], four_bank: ['쿠션치기', '가라꾸'], four_plain: ['맞춰치기', ''] };
const nm2 = k => SHOT_NAMES[k][1] ? `${SHOT_NAMES[k][0]} (${SHOT_NAMES[k][1]})` : SHOT_NAMES[k][0];
const isLong = s => s >= 2; // 2,3 = 아래·위 장쿠션 / 0,1 = 왼·오른 단쿠션
function frameAtT(res, t) { return res.frames[Math.min(res.frames.length - 1, Math.max(0, Math.round(t * params.recordHz)))]; }
// 제1적구 접촉 두께(1=정면): 충돌 직전 수구 진행 방향과 두 공 중심선 사이 각도로 계산
function hitThickness(res, e) { const f0 = frameAtT(res, e.t - 0.03), f1 = frameAtT(res, e.t - 0.004), vx = f1[0] - f0[0], vy = f1[1] - f0[1], v = Math.hypot(vx, vy); if (v < 1e-6) return 1;
  const sign = e.i === 0 ? 1 : -1, nx = e.nx * sign, ny = e.ny * sign; return 1 - Math.abs((vx * ny - vy * nx) / v); }
// 공통 덧붙임 이름: 찍어치기 / 얇게치기 / 밀어·끌어치기 / 역회전
function extraNames(res, firstHit, railTurn) { const s = res.shot, out = [];
  if (s.elev * 180 / Math.PI >= 35) out.push(nm2('masse'));
  if (firstHit && hitThickness(res, firstHit) < 0.25) out.push(nm2('thin'));
  if (s.b > 0.4 && s.V > 5) out.push(nm2('bigFollow')); else if (s.b > 0.25) out.push(nm2('follow')); else if (s.b < -0.25) out.push(nm2('draw'));
  if (Math.abs(s.a) > 0.3 && railTurn && Math.sign(s.a) === Math.sign(railTurn)) out.push(nm2('reverse')); // 꺾이는 방향과 같은 쪽 당점 = 역회전
  return out; }
// 첫 쿠션에서 꺾인 방향(+왼쪽/반시계, -오른쪽/시계)
function turnAt(res, e) { if (!e) return 0; const a = frameAtT(res, e.t - 0.05), b = frameAtT(res, e.t), c = frameAtT(res, e.t + 0.05);
  return Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])); }
const FLUKE_MSG = ['걍 재쑤빨 인듯', '근본없는 샷인듯', '어쩌다 득점', '족보없는 샷', '무근본 샷'];
function classify3(res) { const ev = res.events; let firstObj = null, tObj = 0, firstHit = null, before = [], after = [], hit = 0, kiss = false, reHit = 0;
  for (const e of ev) { if (e.type === 'cushion' && e.i === 0) { if (hit === 0) before.push(e); else if (hit === 1) after.push(e); }
    if (e.type === 'ball' && e.i !== 0 && e.j !== 0 && hit === 1) kiss = true;          // 적구끼리 부딪힘(키스)
    if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (hit === 0) { firstObj = o; tObj = e.t; firstHit = e; hit = 1; } else if (hit === 1 && o === firstObj) reHit++; else if (hit === 1 && o !== firstObj) { hit = 2; break; } } }
  const seq = after.map(e => e.side), bseq = before.map(e => e.side), around = s => s.length >= 4 && new Set(s.slice(0, 4)).size === 4;
  const longShot = !before.length && seq.length >= 2 && !isLong(seq[0]) && !isLong(seq[1]) && seq[0] !== seq[1]; // 단→반대편 단: 길게치기
  const odd = !before.length && seq.length >= 2 && !isLong(seq[0]) && !isLong(seq[1]) && seq[0] === seq[1];
  // 이도저도 아닌 우연 득점: 키스로 맞음 / 제1적구를 또 맞음 / 쿠션을 6번 이상 헤매다 맞음 / 족보에 없는 순서
  if (kiss || reHit || (seq.length + before.length >= 6 && !around(seq) && !around(bseq)) || odd) {
    if (!res.flukeMsg) res.flukeMsg = FLUKE_MSG[Math.floor(Math.random() * FLUKE_MSG.length)]; return [res.flukeMsg]; }
  let main;
  if (before.length) main = around(bseq) ? 'grandBank' : before.length >= 3 ? 'bank' : 'hook';   // 쿠션 먼저: 1~2번 후 공 → 걸어치기, 3번 이상 → 빈쿠션
  else if (around(seq)) main = 'grand';
  else if (longShot) main = 'long';
  else if (seq.length) { const s1 = seq[0], s2 = seq[1];
    // 앞/뒤 돌리기 (제작자 실제 샷 라벨로 학습):
    //  장쿠션 → 단쿠션으로 돌 때, 그 단쿠션이 1적구 '너머'(수구 출발 위치의 반대편 끝)면 1적구 뒤를 돌아 나온 것 → 뒤돌리기(우라마시)
    //  단쿠션이 수구 쪽 끝이면 1적구 앞(수구 쪽)으로 돌아 나온 것 → 앞돌리기(오마시)
    //  첫 쿠션이 1적구에 가장 가까운 장쿠션(1적구와 쿠션 사이로 빠짐)이고 그다음 단쿠션이 너머 쪽이면 당연히 뒤돌리기
    const f0 = res.frames[0], fo = frameAtT(res, tObj), ox = fo[firstObj * 8], cx0 = f0[0];
    const beyond = s2 === 1 ? ox > cx0 : s2 === 0 ? ox < cx0 : null;  // s2: 0 왼쪽 단, 1 오른쪽 단
    let outer = null; if (isLong(s1) && s2 !== undefined && !isLong(s2)) outer = beyond;
    // 황오시 (제작자 라벨 002): 상단 강타로 1적구를 밀고 들어가 같은 쿠션을 다시 타고(쿠션1 → 다른 쿠션 → 쿠션1) 돌아 나옴
    const bigF = res.shot.b > 0.4 && res.shot.V > 5;
    if (bigF && seq.length >= 3 && seq[2] === s1 && s2 !== s1) main = 'bigFollow';
    else if (outer) main = 'back';
    else if (!isLong(s1)) main = s2 !== undefined && isLong(s2) && seq.length <= 3 ? 'side' : 'corner';
    else if (s2 !== undefined && isLong(s2)) main = seq.length >= 3 && isLong(seq[2]) ? 'double' : 'cross';
    else main = 'front'; }
  else main = 'cross';
  const ex = extraNames(res, firstHit, turnAt(res, after[0] || before[0]));
  return [nm2(main), ...(main === 'bigFollow' ? ex.filter(x => x !== nm2('bigFollow')) : ex)]; }
function classify4(res) { const ev = res.events; let first = null, firstHit = null, cush = 0, reds = new Set();
  for (const e of ev) { if (e.type === 'cushion' && e.i === 0 && reds.size < 2) { cush++; if (!first) first = 'rail'; }
    if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!first) first = 'ball'; if (!firstHit) firstHit = e; if (o !== 1) reds.add(o); } }
  // 4구 쓰리쿠션 이상: 3쿠션과 같은 기준으로 구질(앞/뒤돌리기 등)을 붙임 — 제작자 라벨 003(4구 우라마시)
  if (first === 'ball' && cush >= 3) { const n3 = classify3(res); if (!FLUKE_MSG.includes(n3[0])) return [n3[0], nm2('three'), ...n3.slice(1)]; }
  const main = first === 'rail' ? nm2('four_bank') : cush >= 3 ? nm2('three') : cush === 2 ? nm2('two') : cush === 1 ? nm2('one') : nm2('four_plain');
  return [main, ...extraNames(res, firstHit, 0)]; }
// 아깝게 놓친 샷: 제1적구를 맞힌 뒤 제2적구와 가장 가까웠던 틈이 2cm 미만 (3쿠션은 그때까지 쿠션 3회 이상)
const NEAR_MSG = ['와 쌀뻔', '싸겠다 히야', '와 깻잎', '아까비', '아깝쓰', '아깝심더', '몸히네 주지마라', '와 섭섭하데이'];
const NEAR_GAP = 0.02;
function nearMiss(res, targets, needCush) { const ev = res.events; let tFirst = null, firstObj = null;
  for (const e of ev) if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { firstObj = e.i === 0 ? e.j : e.i; tFirst = e.t; break; }
  if (tFirst === null) return null; const others = targets.filter(k => k !== firstObj); if (!others.length) return null;
  const f = res.frames, Rr = res.params.R; let best = null;
  for (let i = Math.ceil(tFirst * params.recordHz) + 2; i < f.length; i++) for (const k of others) { if (f[i][k * 8 + 7] > 1.5) continue;
    const g = Math.hypot(f[i][0] - f[i][k * 8], f[i][1] - f[i][k * 8 + 1]) - 2 * Rr; if (!best || g < best.gap) best = { gap: g, t: i / params.recordHz, k }; }
  if (!best || best.gap >= NEAR_GAP || best.gap < 0) return null;
  const cush = ev.filter(e => e.type === 'cushion' && e.i === 0 && e.t < best.t).length; if (cush < needCush) return null;
  return best; }
// 득점 시 당구대 테두리가 한 번 번쩍임 (DOM 오버레이를 당구대 크기에 맞춰 놓고 CSS 애니메이션)
function flashTable() { const el = $('flash'); const p1 = new DOMPoint(-RAIL, -RAIL).matrixTransform(M), p2 = new DOMPoint(L + RAIL, W + RAIL).matrixTransform(M);
  const x = Math.min(p1.x, p2.x) / dpr, y = Math.min(p1.y, p2.y) / dpr, w = Math.abs(p2.x - p1.x) / dpr, h = Math.abs(p2.y - p1.y) / dpr;
  Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  setTimeout(() => el.hidden = true, 900); }
// 3쿠션 득점 점수 (제작자 룰): 1적구 먼저 → 1점 / 쿠션 1~2번 먼저 → 2점 / 쿠션 3번 이상 먼저 → 3점
function points3(res) { let pre = 0; for (const e of res.events) { if (e.type === 'cushion' && e.i === 0) pre++; if (e.type === 'ball' && (e.i === 0 || e.j === 0)) break; }
  return pre >= 3 ? 3 : pre >= 1 ? 2 : 1; }
let shotNameTimer = 0;
function showShotName(res, names) { const el = $('shotname'); el.innerHTML = names.map((n, i) => `<div class="${i ? 'sub' : ''}">${n}</div>`).join('');
  const c = new DOMPoint(L / 2, W * 0.5).matrixTransform(M); el.style.left = (c.x / dpr) + 'px'; el.style.top = (c.y / dpr) + 'px';
  el.style.fontSize = Math.max(14, Math.min(46, (rot ? W : L) * scale * 0.9 / 14)) + 'px'; el.hidden = false; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  clearTimeout(shotNameTimer); shotNameTimer = setTimeout(() => el.hidden = true, 3000); }
function railPoint(res, e) { const f = res.frames[Math.min(res.frames.length - 1, Math.round(e.t * params.recordHz))]; return e.side < 2 ? dia(f[1] / DW) : dia(f[0] / DL); }
// 4구: 흰 공으로 빨강 두 개를 모두 맞히면 득점, 노란 공(상대 공)을 맞히면 파울
function judge4(res) { const hit = new Set(); let foul = false;
  for (const e of res.events) if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (o === 1) foul = true; else hit.add(o); }
  return { ok: !foul && hit.size === 2, foul, n: hit.size }; }
/* v2.86 4구 마무리 3쿠션 (멀티 4구): 목표 점수를 다 채운 뒤 3쿠션 방식으로 3회 득점해야 경기 끝.
   1·2회차는 1·2·3점짜리 무엇이든 1회로 인정, 마지막 3회차는 2·3점짜리만 인정(1점짜리는 득점 아님).
   3쿠션 = 빨강 두 개를 맞히되 두 번째 빨강 전에 수구가 쿠션 3번 이상 · 수구가 상대 공(흰·주황)에 한 번이라도 닿으면 불인정(v2.87) · 점수짜리는 points3 (1·2·3점) */
function judgeFin(res, left) { const off = res.events.find(e => e.type === 'offtable'); let cush = 0, at2 = null, foul = false; const hit = new Set();
  for (const e of res.events) { if (e.type === 'cushion' && e.i === 0 && hit.size < 2) cush++;
    if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (o === 1) foul = true; else if (!hit.has(o)) { hit.add(o); if (hit.size === 2) at2 = cush; } } }
  const p = points3(res), three = hit.size === 2 && at2 >= 3, nth = 4 - left;
  if (foul) return { kind: 'foul', pts: 0, tag: '불인정', name: three ? '3쿠션은 성공했지만 수구가 상대 공에 닿음 (점수 그대로)' : '수구가 상대 공에 닿음 (점수 그대로)' };   // v2.87 상대 공(흰·주황)에 닿으면 3쿠션 성공이어도 불인정
  if (off) return { kind: 'no', pts: 0, tag: '실패', name: '장외' };
  if (three && (left > 1 || p >= 2)) return { kind: 'ok', pts: 0, fin: 1, p3: p, tag: left <= 1 ? '마무리 완료!' : `마무리 ${nth}회차 성공`, name: `${p}점짜리 3쿠션` };
  if (three) return { kind: 'no', pts: 0, tag: '불인정', name: '1점짜리 — 마지막은 2·3점짜리만 인정' };
  return { kind: 'no', pts: 0, tag: '실패', name: hit.size === 2 ? `쿠션 ${at2}번 (3쿠션 아님)` : hit.size === 1 ? '빨강 하나만' : '빨강 못 맞힘' }; }
window.judgeFin = judgeFin;
function showResult(res) { const off = res.events.find(e => e.type === 'offtable');
  if (off) { const v = $('verdict'); v.textContent = '파울 · ' + MODES[res.mode || 'three'].full[off.i] + ' 장외'; v.className = 'chip bad'; return showDetail(res); }
  const fl = res.mode === 'four' && window.fin4Left ? window.fin4Left(res) : 0;   // 멀티 4구 마무리 3쿠션 중이면 그 판정으로
  if (fl) { const f = judgeFin(res, fl), v = $('verdict'); v.textContent = f.tag + ' · ' + f.name; v.className = 'chip ' + (f.kind === 'ok' ? 'good' : 'bad'); if (f.kind === 'ok') { showShotName(res, [f.tag, f.name]); flashTable(); } return showDetail(res); }
  const fv = res.mode === 'four' && window.fourVerdict ? window.fourVerdict(res) : null;   // v2.88 멀티 새 4구: 감점·초구미스 표시
  if (fv && fv.kind !== 'ok') { const v = $('verdict'); v.textContent = fv.tag + ' · ' + fv.name; v.className = 'chip bad'; return showDetail(res); }
  if (res.mode === 'four') { const j = judge4(res), v = $('verdict');
    v.textContent = j.foul ? '파울 · 노란 공 맞힘' : j.ok ? '득점 · 빨강 두 개' : j.n === 1 ? '실패 · 빨강 하나만' : '실패 · 빨강 못 맞힘'; v.className = 'chip ' + (j.ok ? 'good' : 'bad');
    if (j.ok) { const n = classify4(res), tea = res.shot && res.shot.tea, bx = !window.IS_MATCH && res.shot && res.shot.boost, tp = teaPts(tea, 1, bx), ex = bx || tea; v.textContent = '득점 · ' + n[0] + (ex ? ` · +${tp.pts}점 (${[bx && tea !== 'orbit' ? '초크 ×1.5' : '', tp.why].filter(Boolean).join(' · ')})` : ''); showShotName(res, ex ? [`+${tp.pts}점`, ...n] : n); flashTable(); }
    else if (!j.foul && res.orbitHit) { const pts = ORBIT_PTS; v.textContent = `득점 +${pts}점 (둥글레차 궤도 · 일괄 5점)`; v.className = 'chip good'; showShotName(res, [`+${pts}점`, '🫖 둥글레차 궤도 득점']); flashTable(); }
    else if (!j.foul) { const nm = nearMiss(res, [2, 3], 0); if (nm) { if (!res.nearMsg) res.nearMsg = NEAR_MSG[Math.floor(Math.random() * NEAR_MSG.length)];
      v.textContent = `실패 · ${res.nearMsg} (${(nm.gap * 100).toFixed(1)}cm 차이)`; showShotName(res, [res.nearMsg, `${MODES.four.full[nm.k]}까지 ${(nm.gap * 100).toFixed(1)}cm 차이`]); } }
    return showDetail(res); }
  const j = judge(res), v = $('verdict');
  v.textContent = j.ok ? `득점 · 쿠션 ${j.at2}회${j.first === 'rail' ? ' (빈쿠션)' : ''}` : j.hit.length === 0 ? '실패 · 적구 못 맞힘' : j.hit.length === 1 ? `실패 · 제2적구 미스 (쿠션 ${j.cush})` : `실패 · 쿠션 ${j.at2}회`;
  v.className = 'chip ' + (j.ok ? 'good' : 'bad');
  if (j.ok) { const n = classify3(res), bx = !window.IS_MATCH && res.shot && res.shot.boost, tea = res.shot && res.shot.tea, base = points3(res), tp = teaPts(tea, base, bx), gs = !!tp.gs, pts = tp.pts, why = [bx && tea !== 'orbit' ? '초크 ×1.5' : '', tp.why].filter(Boolean).join(' · '); v.textContent = `득점 +${pts}점${why ? ` (${why})` : ''} · ${n[0]} · 쿠션 ${j.at2}회`;
    if (!res.counted) { res.counted = true; st.total += pts; } $('total').textContent = `누적 ${st.total}점`; showShotName(res, gs ? [`+${pts}점`, '🥤 우롱차! 상대 2명에게서 3점씩 빼앗기', ...n] : [`+${pts}점`, ...n]); flashTable(); }
  else if (res.orbitHit) { const pts = ORBIT_PTS; v.textContent = `득점 +${pts}점 (둥글레차 궤도 · 일괄 5점) · 쿠션 ${res.orbitHit.cush}회`; v.className = 'chip good';
    if (!res.counted) { res.counted = true; st.total += pts; } $('total').textContent = `누적 ${st.total}점`; showShotName(res, [`+${pts}점`, '🫖 둥글레차 궤도 득점']); flashTable(); }
  else { const nm = nearMiss(res, [1, 2], 3); if (nm) { if (!res.nearMsg) res.nearMsg = NEAR_MSG[Math.floor(Math.random() * NEAR_MSG.length)];
    v.textContent = `실패 · ${res.nearMsg} (${(nm.gap * 100).toFixed(1)}cm 차이)`; showShotName(res, [res.nearMsg, `${MODES.three.full[nm.k]}까지 ${(nm.gap * 100).toFixed(1)}cm 차이`]); } }
  showDetail(res); }
function showDetail(res) {
  const s = res.shot, cueV = Math.hypot(res.frames[1][0] - res.frames[0][0], res.frames[1][1] - res.frames[0][1]) * params.recordHz;
  const cush = res.events.filter(e => e.type === 'cushion' && e.i === 0).slice(0, 6).map((e, k) => `${k + 1}쿠션 ${RAILNAME[e.side].replace('쿠션', '')} ${railPoint(res, e)}`);
  $('shotInfo').innerHTML = [['조준', res.aimDia || '-'], ['큐 속도', s.V.toFixed(2) + ' m/s'], ['수구 초속', cueV.toFixed(2) + ' m/s'], ['스트로크', { push: '밀어치기', normal: '보통', snap: '끊어치기' }[s.stroke || 'normal']], ['당점', spinLabel(s.a, s.b)], ['큐 기울기', Math.round(s.elev * 180 / Math.PI) + '°'],
    ['스쿼트', res.strike.squirtDeg.toFixed(2) + '°' + (res.strike.miscue ? ' · 미스큐!' : '')], ['진행 시간', res.duration.toFixed(1) + ' 초'], ['계산 시간', Math.round(res.calcMs) + ' ms']].map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')
    + (cush.length ? `<span>수구 쿠션 지점</span><b style="font-size:12px;line-height:1.5">${cush.join('<br>')}</b>` : '');
  $('evList').innerHTML = res.events.filter(e => e.type !== 'land' || e.speed > 0.3).slice(0, 60).map(e => `<tr><td>${e.t.toFixed(2)}s</td><td>${e.type === 'ball' ? NAMES[e.i] + '↔' + NAMES[e.j] : e.type === 'cushion' ? NAMES[e.i] + ' → ' + RAILNAME[e.side] + ' ' + railPoint(res, e) : (e.type === 'offtable' ? NAMES[e.i] + ' 장외!' : NAMES[e.i] + ' 착지')}</td><td>${e.speed.toFixed(2)} m/s</td></tr>`).join(''); }

/* ---------- loop ---------- */
let lastT = performance.now();
let blinkT = 0;
function frame(now) { const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; SFX.tick(dt); if (play) stepPlay(dt);
  else if (flightActive()) draw(); // 장외로 날아가는 공 애니메이션
  else if (window.cueNeon && window.cueNeon() && now - blinkT > 50 && !drag) { blinkT = now; draw(); } // 형광 큐 색 바뀜
  else if (teaGlow() && now - blinkT > 40 && !drag) { blinkT = now; draw(); } // 다방커피: 무지개 쿠션 흐름 (둥글레차 궤도 점도 같이 빙글빙글)
  else if (last && last.events.some(e => e.type === 'offtable') && now - blinkT > 80 && !drag) { blinkT = now; draw(); } // 장외 화살표 깜빡임
  requestAnimationFrame(frame); }
buildSliders(); buildPos(); drawSpin(); powTrack(); ui(); { const v = $('ver'); if (v) v.remove(); }   /* v2.64: v4.9 칩 제거 (물리 리비전은 다이 나무틀에 각인) */
/* 개발용: 방금 친 샷을 그대로 재현할 수 있는 데이터(JSON)를 복사 → 대화창에 붙여넣으면 엔진에서 똑같이 다시 쳐서 분석 */
function shotData(res) { const r = (v, d = 4) => +(+v).toFixed(d), P = res.params, diff = {};
  Object.keys(D).forEach(k => { if (typeof D[k] === 'number' && D[k] !== P[k]) diff[k] = P[k]; }); diff.R = P.R; diff.m = P.m;
  return { app: APP_VERSION, mode: res.mode || 'three', params: diff,
    before: (res.before || []).map((b, k) => ({ ball: NAMES[k], x: r(b.x, 6), y: r(b.y, 6), dia: [r(b.x / DL, 2), r(b.y / DW, 2)] })),
    shot: { phiDeg: r(res.shot.phi * 180 / Math.PI, 6), V: r(res.shot.V, 5), powerPct: r(Math.pow(Math.max(0, (res.shot.V - 0.35) / 7.65), 1 / 1.6) * 100, 1), a: r(res.shot.a, 5), b: r(res.shot.b, 5),
      elevDeg: r(res.shot.elev * 180 / Math.PI, 1), stroke: res.shot.stroke, roll: r(res.shot.roll ?? 1, 4), aimDia: res.aimDia },
    result: { verdict: $('verdict').textContent, duration: r(res.duration, 2), miscue: !!res.strike.miscue, squirtDeg: r(res.strike.squirtDeg, 2),
      events: res.events.filter(e => e.type !== 'land' || e.speed > 0.2).slice(0, 80).map(e => ({ t: r(e.t, 3), type: e.type, i: NAMES[e.i], j: e.j != null ? NAMES[e.j] : undefined, side: e.side != null ? RAILNAME[e.side] : undefined, speed: r(e.speed, 2), at: e.type === 'cushion' ? railPoint(res, e) : undefined })),
      final: res.balls.map((b, k) => ({ ball: NAMES[k], x: r(b.x), y: r(b.y), dia: [r(b.x / DL, 2), r(b.y / DW, 2)], off: !!b.off })) } }; }
$('copyShot').onclick = () => { if (!last) { $('copyMsg').textContent = '먼저 샷을 치세요'; return; }
  const txt = 'CAROM_SHOT ' + JSON.stringify(shotData(last)); const ta = $('shotDump'); ta.value = txt; ta.hidden = false;
  const done = ok => { $('copyMsg').textContent = ok ? '복사됨 — 대화창에 붙여넣으세요' : '아래 글을 길게 눌러 전체 복사하세요'; if (!ok) { ta.focus(); ta.select(); } };
  try { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); } catch (e) { done(false); } }; $('total').onclick = () => { st.total = 0; $('total').textContent = '누적 0점'; }; $('themeBtn').textContent = themeName(themeIdx);
$('themeBtn').onclick = () => { themeIdx = (themeIdx + 1) % THEMES.length; $('themeBtn').textContent = themeName(themeIdx); try { localStorage.setItem('tableTheme', themeIdx); } catch (e) {} draw(); };
document.addEventListener('pointerdown', () => { if (st.sound) { const C = audioInit(); C && C.state === 'suspended' && C.resume(); } }, { once: true }); resize(); requestAnimationFrame(frame);
setTimeout(cushMarks, 600);
// 상단 공간 최적화: 배치·물리·기록·다이색깔·가이드·다이아 숫자·소리를 '추가옵션 모음' 한 버튼 안으로
// (개발자모드에서 검증 후 김피디 승인으로 정식 반영 — 혼자 연습하기·개발자모드 모두. 멀티플레이 화면은 제외)
// 게임 파일에선 lab2d_app 다음에 match_app 이 이어 붙어 IS_MATCH 가 나중에 정해지므로, 스크립트가 다 돈 뒤(setTimeout 0) 확인
// ☕ 다방커피 메뉴·확인창·배달 이벤트 화면 — 연습(1샷, 이용권 없음)과 멀티(window.teaHost: 내 차례 · 이용권 1장 · 서버에 주문) 공용
function teaBuild() { const H = window.IS_MATCH ? window.teaHost : null;
  const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'chip'; tb.id = 'teaBtn'; tb.setAttribute('aria-expanded', 'false'); tb.setAttribute('aria-controls', 'teaBox'); ($('chalkBtn') || $('modeSeg')).after(tb);
  const box = document.createElement('div'); box.id = 'teaBox'; box.hidden = true; box.setAttribute('role', 'menu'); box.setAttribute('aria-label', '다방커피 메뉴');
  const FAIL = window.IS_MATCH ? '효과 <b>바로 해제</b> → 2회차는 일반 모드 (이용권은 사용됨)' : window.SIM_MODE ? '시뮬레이터에선 메뉴에서 끌 때까지 <b>계속 ON</b>' : '효과는 그 <b>1샷</b>으로 끝 (연습)';
  const COMMON = '공통: 미스큐 0% · 공이 바닥에 붙어요 · 초크와 함께 못 써요' + (window.IS_MATCH ? ' · <b>1회차 샷</b>에서만 주문 · 점수 혜택은 <b>한 경기에 1번</b> (그 뒤엔 기술지원만, 점수는 일반)' : '');
  const row = (ic, h, t) => `<span class="tr"><i>${ic}</i><span class="th">${h}</span><span class="td">${t}</span></span>`;
  box.innerHTML = '<div class="mh">☕ 다방커피 메뉴 <small>본 메뉴설명은 멀티게임 룰 입니다 (연습게임 모드에서는 무제한사용가능)</small><button type="button" class="tx" aria-label="닫기">✕</button></div><div class="tgrid">' + Object.entries(TEA).map(([k, t]) => { const I = TEA_INFO[k] || {};
    return `<button type="button" role="menuitem" data-tea="${k}"${t.soon ? ' disabled' : ''}><span class="tt">${TEA_FACE[k] ? `<img class="face" src="${TEA_FACE[k]}" alt="">` : `<span class="ic">${t.icon}</span>`}${TEA_ICO[k] || ''}<b>${t.name}</b>${I.rate ? `<span class="rate ${I.rc}">→ ${I.rate}</span>` : ''}<em></em></span>${row('🎯', '샷 기술지원', I.help || '')}${row('🏆', '득점하면', I.win || '')}${row('❌', '실패하면', FAIL + '<br>쿠폰 1개 차감되고 다음 쿠폰 획득시 <b>재도전 가능</b> (동일혜택)')}${row('⚠️', '알아두기', I.note || '')}<span class="go">이걸로 주문 ›</span></button>`; }).join('') + '</div><p class="cm">' + COMMON + '</p>' + (window.SIM_MODE && !H ? '<button type="button" role="menuitem" data-off="1"><span>⏻</span><b>다방커피 끄기<em>끌 때까지는 샷을 쳐도 계속 ON (시뮬레이터)</em></b></button>' : '');
  $('view').appendChild(box);
  const ask = document.createElement('div'); ask.id = 'teaAsk'; ask.hidden = true; ask.setAttribute('role', 'dialog'); ask.setAttribute('aria-modal', 'true'); ask.setAttribute('aria-labelledby', 'teaQ');
  ask.innerHTML = '<div class="box"><p id="teaQ"></p><div class="btns"><button type="button" id="teaNo">NO</button><button type="button" id="teaYes">YES</button></div></div>'; document.body.appendChild(ask);
  const fx = document.createElement('div'); fx.id = 'teaFx'; fx.hidden = true; fx.setAttribute('role', 'dialog'); fx.setAttribute('aria-modal', 'true'); fx.setAttribute('aria-labelledby', 'teaFxT');
  fx.innerHTML = '<div class="tbox"><div class="steam" aria-hidden="true"><i></i><i></i><i></i></div><div class="tartw" id="teaFxArt" hidden><img class="tart" id="teaFxImg" alt=""><b class="tov" id="teaFxOv"></b></div><div class="cup" id="teaFxIcon" aria-hidden="true"></div><div class="tag">☕ 다방커피 배달 왔어요</div><h2 id="teaFxT"></h2><p class="say" id="teaFxSay"></p><p class="eff" id="teaFxEff"></p><div class="tguide" id="teaFxG" hidden></div><button type="button" id="teaOk">숙지완료</button></div>';
  document.body.appendChild(fx);
  const msg = document.createElement('div'); msg.id = 'teaMsg'; msg.hidden = true; msg.textContent = '🍵 예상 경로 계산 중…'; $('view').appendChild(msg);
  let pick = null;
  const place = () => {};   // v1.50: 메뉴표는 화면 가운데 큰 창 (CSS)
  const show = on => { box.hidden = !on; tb.setAttribute('aria-expanded', on); if (on) place(); };
  const note = t => { $('teaQ').innerHTML = esc2(t).replace(/\n/g, '<br>'); $('teaYes').hidden = true; $('teaNo').textContent = '확인'; ask.querySelector('.btns').classList.add('one'); ask.hidden = false; $('teaNo').focus(); };
  // 메뉴 열 때마다: 4구는 우롱차 비활성 (연습은 3쿠션↔4구를 바꿀 수 있어서 열 때 확인)
  const sync = () => { const o = box.querySelector('button[data-off]'); if (o) o.hidden = !pTea; box.querySelectorAll('button[data-tea]').forEach(b => { const k = b.dataset.tea, why = k === 'ginseng' && mode === 'four' ? '4구에서는 쓸 수 없어요 (3쿠션 전용)' : H && H.off ? H.off(k) : ''; b.disabled = !!TEA[k].soon || !!why; const em = b.querySelector('em'); if (em) em.textContent = why || em.dataset.t; }); };
  box.querySelectorAll('button[data-tea] em').forEach(em => em.dataset.t = em.textContent);
  { const x = box.querySelector('.tx'); if (x) x.onclick = e => { e.stopPropagation(); show(false); }; }
  tb.onclick = e => { e.stopPropagation(); if (play) return; if (H) { const g = H.gate(); if (g === '') return; if (g) { show(false); note(g); return; } }
    else if (pBoost && box.hidden) { note('초크를 바른 샷에는 다방커피를 쓸 수 없어요.\n(초크와 다방커피는 함께 못 써요)'); return; }
    sync(); show(box.hidden); };
  document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && e.target !== tb) show(false); }, true);
  box.querySelectorAll('button[data-tea]').forEach(b => b.onclick = () => { const k = b.dataset.tea; if (TEA[k].soon) return; show(false); pick = k;
    $('teaQ').innerHTML = `다방커피 이걸로 주문할까요?<b>${TEA[k].icon} ${TEA[k].name}</b>${H ? H.ask(k) : pTea && pTea !== k ? `<small>지금 마시던 ${TEA[pTea].name}는 취소돼요</small>` : ''}`; $('teaYes').hidden = false; $('teaNo').textContent = 'NO'; ask.querySelector('.btns').classList.remove('one'); ask.hidden = false; $('teaYes').focus(); });
  $('teaNo').onclick = () => { ask.hidden = true; pick = null; };
  $('teaYes').onclick = () => { ask.hidden = true; if (!pick) return; if (H && !H.order(pick)) { pick = null; return; } const t = TEA[pick]; $('teaFxIcon').textContent = t.icon; teaArt(pick); $('teaFxT').textContent = t.name; $('teaFxSay').innerHTML = t.msg; $('teaFxEff').textContent = t.eff; teaGuide(pick);
    fx.hidden = false; fx.classList.remove('go'); void fx.offsetWidth; fx.classList.add('go'); try { snd('cushion', 2); } catch (e) {} setTimeout(() => $('teaOk').focus(), 50); };
  // v1.29: 배달 화면 그림 — gh-pages bg/tea-<종류>.jpg (cassia 결명자차 · orbit 둥글레차 · ginseng 우롱차). 없으면 이모지 찻잔. 10분마다 새로 받음
  // v1.30: 그림이 있으면 그림 위에 짧은 문구만 겹쳐 씀(검정 글자 + 흰 테두리) — 제목·사투리·효과 설명은 숨김. 그림이 없으면 예전 화면 그대로
  const TEA_OV = { cassia: '결명자차 시력 업!!', orbit: '둥글둥글 둥굴레차\u00a0!!', ginseng: '우롱해버렷 ㅋ' };
  // v1.34: 배달 화면 안내·교육 문구 — 혜택(✅)과 알아둘 점(⚠️). 그림이 있든 없든 그림 아래에 늘 보여 줌
  const TEA_HOW = {
    cassia: { get: ['<b>득점확률 최상</b>', '수구 <b>예상 경로가 길게</b> 보여요 — 쿠션·공에 맞는 <b>4번째 컨택까지</b> 선으로, 그 뒤는 방향만', '이 샷으로 득점하면 몇 점짜리든 <b>일괄 4점</b>'],
      know: ['경로는 <b>예상</b>이에요 — 당점·힘·두께에 따라 실제 공은 조금씩 달라져요'] },
    orbit: { get: ['<b>득점확률 중간쯤</b>', '수구 둘레에 <b>큰 궤도(원)</b>가 생겨요', '1적구를 맞히고 <b>쿠션 3번 이상</b> 뒤에 궤도가 <b>2적구에 닿기만 해도 득점</b>', '득점하면 어떤 샷이든 <b>일괄 5점</b> (궤도 득점도, 보통 득점도)'],
      know: ['<b>1적구는 반드시 수구로 직접</b> 맞혀야 해요 (궤도로는 안 돼요)', '쿠션 3번을 채우기 <b>전에</b> 궤도가 닿은 건 득점이 아니에요'] },
    ginseng: { get: ['<b>득점확률 최하</b>', '<b>2점·3점짜리 샷</b>(빈쿠션 등)으로 득점하면 상대 2명에게서 <b>3점씩 빼앗아 +6점</b>'],
      know: ['우롱차는 <b>샷도우미(특수기능)가 없어요</b>', '<b>1점짜리 득점이면 효과 없음</b> — 평소 점수만 받아요 (멀티: 배점혜택은 안 쓴 걸로 남아요)', '상대 누적득점 현황이 <b>3점보다 낮으면</b> 득점이 <b>0점</b>인 상태로 (그래도 내 +6은 그대로)'] } };
  function teaGuide(k) { const h = TEA_HOW[k], el = $('teaFxG'); if (!el) return; if (!h) { el.hidden = true; return; } el.hidden = false;
    const li = a => a.map(x => '<li>' + x + '</li>').join('');
    // v1.71: 메뉴표(v1.69)와 같은 룰 문구 — 1차샷 전용 · 실패하면 쿠폰 1개 차감(재도전 가능) · 1회 득점 성공 뒤 배점혜택 소멸(샷도우미는 있음) · 특수기능은 하나만
    const one = '다방커피모드는 <b>1차샷에만</b> 사용가능 (2차샷에는 사용불가)', fail = '실패하면 <b>쿠폰 1개 차감</b> · 다음 쿠폰 획득시 <b>재도전 가능</b> (동일혜택)',
      gone = '<b>1회 득점 성공 이후에는 경기종료시까지 배점혜택 소멸</b> — 추가쿠폰을 써도 배점은 일반배점, 샷도우미는 있어요', solo = '이 샷엔 <b>초크를 함께 못 써요</b> (특수기능은 한 번에 하나만)';
    const common = window.SIM_MODE ? ['시뮬레이터에선 <b>메뉴에서 끌 때까지 계속 ON</b> — 마음껏 연습해 보세요', solo] :
      window.IS_MATCH ? [one + ' — 효과는 <b>이번 1회차 1샷</b>뿐, 2회차는 일반 모드예요', fail, gone + ' (☕ 표시가 금색 → 은색)', solo + ' · 다방커피로 얻은 점수는 초크 충전에 안 쳐요'] :
      ['연습게임에선 <b>무제한 사용가능</b> — 효과는 바로 다음 1샷에만 있어요', '멀티게임 룰 — ' + one, '멀티게임 룰 — ' + fail, '멀티게임 룰 — ' + gone, solo];
    el.innerHTML = '<div class="gh">✅ 이런 혜택이 있어요</div><ul>' + li(h.get) + '</ul><div class="gh">⚠️ 꼭 알아 두세요</div><ul>' + li(h.know.concat(common)) + '</ul>'; }
  function teaArt(k) { const im = $('teaFxImg'), wr = $('teaFxArt'), parts = [fx.querySelector('.steam'), $('teaFxIcon'), fx.querySelector('.tag'), $('teaFxT'), $('teaFxSay'), $('teaFxEff')];
    const art = on => { wr.hidden = !on; parts.forEach(e => { if (e) e.hidden = on; }); }; art(false); $('teaFxOv').textContent = TEA_OV[k] || '';
    im.onload = () => art(true); im.onerror = () => art(false);
    im.alt = TEA[k].name + ' 배달 그림'; im.src = 'https://lampvava2-cell.github.io/SevenPokerClaude/bg/tea-' + k + '.jpg?v=' + Math.floor(Date.now() / 600000); }
  ['cassia', 'orbit', 'ginseng'].forEach(k => { const i = new Image(); i.src = 'https://lampvava2-cell.github.io/SevenPokerClaude/bg/tea-' + k + '.jpg?v=' + Math.floor(Date.now() / 600000); });   // 미리 받아 두기
  $('teaOk').onclick = () => { fx.hidden = true; if (H) { pick = null; teaG = null; H.done(); return; } pTea = pick; simTeaOff = false; pick = null; teaG = null; teaUI(); draw(); };
  { const off = box.querySelector('button[data-off]'); if (off) off.onclick = () => { show(false); pTea = null; simTeaOff = true; teaG = null; teaUI(); draw(); }; }
  teaUI();
  const css = document.createElement('style'); css.textContent = `
#teaBtn.on{border-color:#7fe0a8;color:#c8ffe0;box-shadow:0 0 10px rgba(127,224,168,.45)}
#teaBtn.has{border-color:#e0a84a;color:#ffd68a;background:rgba(120,72,20,.45);box-shadow:0 0 10px rgba(255,190,90,.45);font-weight:700}
#teaBtn.has.used{border-color:#9aa4b1;color:#dfe5ec;background:rgba(90,100,114,.35);box-shadow:0 0 8px rgba(190,200,214,.3)}
#teaBtn.none,#teaBtn:disabled{opacity:.45;filter:grayscale(1)}
#teaAsk .btns.one{grid-template-columns:1fr}
#teaBox{position:fixed;z-index:85;left:50%;top:50%;transform:translate(-50%,-50%);width:min(820px,calc(100vw - 16px));max-height:calc(100svh - 16px);overflow:auto;overscroll-behavior:contain;display:grid;gap:8px;padding:12px;border-radius:14px;background:rgba(16,21,28,.98);border:1px solid #c8942f;box-shadow:0 0 0 100vmax rgba(5,8,12,.62),0 10px 30px rgba(0,0,0,.6)}
#teaBox[hidden]{display:none}
#teaBox .mh{display:flex;align-items:center;gap:6px;font-size:15px;font-weight:800;color:#ffd68a}#teaBox .mh small{font-size:12px;font-weight:400;line-height:1.35;color:var(--muted);flex:1;min-width:0}
#teaBox .mh .tx{margin-left:auto;padding:4px 10px;border-radius:8px;font-size:14px}
#teaBox .tgrid{display:grid;gap:8px;grid-template-columns:1fr}
@media (min-width:640px){#teaBox .tgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
#teaBox button[data-tea],#teaBox button[data-off]{display:flex;flex-direction:column;align-items:stretch;gap:6px;padding:10px 11px;border-radius:12px;text-align:left;font-size:13px;background:#1b222c;border:1px solid #4a3a22}
#teaBox button[data-tea]:not(:disabled):hover,#teaBox button[data-tea]:focus-visible{border-color:#e0a84a}
#teaBox .tt{display:flex;align-items:center;gap:7px;flex-wrap:wrap}#teaBox .tt .ic{font-size:22px}#teaBox .tt .face{width:46px;height:46px;border-radius:10px;object-fit:cover;flex:none;box-shadow:0 0 0 1px #ffe2a855}#teaBox .tt b{font-size:17px;color:#ffe2a8}#teaBox .tt .rate{font-size:13px;font-weight:700;padding:2px 9px;border-radius:999px;border:1px solid}#teaBox .tt .rate.hi{color:#7ee08a;border-color:#7ee08a66;background:#7ee08a1a}#teaBox .tt .rate.mid{color:#ffd166;border-color:#ffd16666;background:#ffd1661a}#teaBox .tt .rate.lo{color:#ff8a7a;border-color:#ff8a7a66;background:#ff8a7a1a}
#teaBox em{font-style:normal;font-weight:700;font-size:11.5px;color:#ff9b8a}#teaBox em:empty{display:none}
#teaBox .tr{display:grid;grid-template-columns:20px 64px 1fr;gap:4px;align-items:start;font-size:12px;line-height:1.45;color:#e9ddc6}
#teaBox .tr i{font-style:normal}#teaBox .tr .th{font-weight:700;color:#d6a54a}#teaBox .tr b{color:#ffe2a8}
#teaBox .go{align-self:flex-end;margin-top:auto;font-weight:800;font-size:12.5px;color:#1a1206;background:#c8942f;padding:5px 12px;border-radius:999px}
#teaBox button:disabled{opacity:.5}#teaBox button:disabled .go{display:none}
#teaBox .cm{margin:0;font-size:11.5px;line-height:1.5;color:var(--muted)}#teaBox .cm b{color:#e9ddc6}
#teaBox button[data-off] b{font-size:14px}#teaBox button[data-off] em{color:#d9c9a8;font-weight:400}
#teaAsk{position:fixed;inset:0;z-index:70;background:rgba(8,11,15,.72);display:grid;place-items:center;padding:20px}
#teaAsk[hidden],#teaFx[hidden],#teaMsg[hidden]{display:none}
#teaAsk .box{background:#161d26;border:1px solid #c8942f;border-radius:14px;padding:18px;display:grid;gap:14px;max-width:320px;width:100%}
#teaAsk p{margin:0;font-size:16px;font-weight:700;text-align:center;line-height:1.5}
#teaAsk p b{display:block;font-size:22px;margin-top:6px;color:#ffd68a}
#teaAsk p small{display:block;font-size:12px;font-weight:400;color:var(--muted);margin-top:4px}
#teaAsk .btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#teaAsk button{padding:11px;border-radius:10px;font-weight:700;font-size:15px}
#teaYes{background:#c8942f;color:#1a1206;border-color:#c8942f}
#teaFx{position:fixed;inset:0;z-index:80;display:flex;padding:16px;overflow:auto;overscroll-behavior:contain;background:radial-gradient(circle at 50% 32%,#7a4a22 0%,#2a170b 58%,#0d0804 100%)}
#teaFx .tbox{margin:auto;max-width:400px;width:100%;display:grid;gap:12px;justify-items:center;text-align:center;color:#fff3dc}
#teaFx .tartw{position:relative;width:min(88vw,380px)}#teaFx.go .tartw{animation:teaIn .7s cubic-bezier(.2,1.4,.4,1) both}#teaFx .tart{display:block;width:100%;max-height:46svh;object-fit:contain;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.55)}
#teaFx .tov{word-break:keep-all;position:absolute;left:6px;right:6px;bottom:7%;text-align:center;font-size:clamp(26px,8.5vw,40px);font-weight:900;line-height:1.2;letter-spacing:.02em;color:#000;-webkit-text-stroke:7px #fff;paint-order:stroke fill;text-shadow:0 0 6px rgba(255,255,255,.9)}
#teaFx [hidden]{display:none!important}
#teaFx .tguide{width:100%;text-align:left;padding:12px 14px;border-radius:14px;background:rgba(20,12,6,.72);border:1px solid #c8942f;font-size:13.5px;line-height:1.55;color:#fff3dc}
#teaFx .tguide .gh{font-weight:800;color:#ffd68a;margin:2px 0 4px}#teaFx .tguide .gh+ul+.gh{margin-top:10px}
#teaFx .tguide ul{margin:0;padding-left:18px;display:grid;gap:3px}#teaFx .tguide b{color:#ffe2a8}
@media (orientation:landscape) and (max-height:560px){#teaFx .tbox{max-width:760px;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);align-items:center;column-gap:16px}#teaFx .tbox>*{grid-column:1}#teaFx .tartw{grid-row:1/span 2}#teaFx .tguide{grid-column:2;grid-row:1;align-self:end;font-size:12.5px}#teaFx #teaOk{grid-column:2;grid-row:2;align-self:start}#teaFx .tart{max-height:calc(100svh - 32px)}#teaFx .tartw{width:100%}}
#teaFx .cup{font-size:88px;line-height:1;filter:drop-shadow(0 6px 18px rgba(255,190,110,.45))}
#teaFx.go .cup{animation:teaIn .7s cubic-bezier(.2,1.4,.4,1) both}
#teaFx .steam{position:relative;height:34px;width:80px;margin-bottom:-14px}
#teaFx .steam i{position:absolute;bottom:0;width:8px;height:30px;border-radius:50%;background:rgba(255,255,255,.35);filter:blur(4px);animation:steam 2.2s ease-in-out infinite}
#teaFx .steam i:nth-child(1){left:18px}#teaFx .steam i:nth-child(2){left:36px;animation-delay:.6s}#teaFx .steam i:nth-child(3){left:54px;animation-delay:1.2s}
#teaFx .tag{font-size:12px;font-weight:700;letter-spacing:.08em;color:#ffd68a;border:1px solid #c8942f;border-radius:999px;padding:4px 12px}
#teaFx h2{margin:0;font-size:30px;color:#ffd68a}
#teaFx .say{margin:0;padding:14px 18px;border-radius:18px;background:#fff6e6;color:#3a2210;font-size:18px;font-weight:700;line-height:1.55;box-shadow:0 6px 20px rgba(0,0,0,.4);position:relative}
#teaFx .say::after{content:'';position:absolute;left:50%;top:-10px;margin-left:-10px;border:10px solid transparent;border-top:0;border-bottom-color:#fff6e6}
#teaFx .eff{margin:0;font-size:13px;line-height:1.5;color:#f0d9b8}
#teaOk{padding:12px 34px;border-radius:12px;font-weight:800;font-size:16px;background:#c8942f;color:#1a1206;border-color:#c8942f}
#teaMsg{position:absolute;z-index:6;transform:translate(-50%,0);pointer-events:none;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(8,12,18,.8);border:1px solid #7fe0a8;color:#c8ffe0}
@keyframes teaIn{from{transform:scale(.2) rotate(-25deg);opacity:0}to{transform:none;opacity:1}}
@keyframes steam{0%{transform:translateY(8px) scaleY(.6);opacity:0}40%{opacity:1}100%{transform:translateY(-22px) scaleY(1.2);opacity:0}}
@media (prefers-reduced-motion:reduce){#teaFx.go .cup,#teaFx .steam i{animation:none}}`; document.head.appendChild(css); }
const esc2 = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
setTimeout(() => { if (window.IS_MATCH) teaBuild(); }, 0);
setTimeout(() => { if (!window.IS_MATCH) (() => {
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'chip'; btn.id = 'moreBtn'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'moreBox'); btn.textContent = '⚙ 추가옵션 모음 ▾';
  ($('chalkBtn') || $('modeSeg')).after(btn);
  const box = document.createElement('div'); box.id = 'moreBox'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '추가옵션 모음');
  box.innerHTML = '<div class="mh">추가옵션 모음</div>'; $('view').appendChild(box);
  ['menu', 'themeBtn', 'guideBtn', 'numBtn', 'soundBtn', 'fxBtn', 'vibBtn'].forEach(id => { const el = $(id); if (el) box.appendChild(el); });   // 원래 버튼을 그대로 옮김(기능·저장값 그대로)
  const place = () => { const v = $('view').getBoundingClientRect(), r = btn.getBoundingClientRect(); box.style.top = (r.bottom - v.top + 6) + 'px'; box.style.left = Math.max(6, Math.min(r.left - v.left, v.width - box.offsetWidth - 6)) + 'px'; };
  const show = on => { box.hidden = !on; btn.setAttribute('aria-expanded', on); btn.textContent = on ? '⚙ 추가옵션 모음 ▴' : '⚙ 추가옵션 모음 ▾'; btn.classList.toggle('on', on); if (on) place(); };
  btn.onclick = e => { e.stopPropagation(); show(box.hidden); };
  $('menu').addEventListener('click', () => show(false));   // 배치·물리·기록은 창이 열리므로 모음은 닫음 (켜고 끄는 버튼들은 열어 둔 채 여러 개 바꿀 수 있음)
  document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && e.target !== btn) show(false); }, true);
  addEventListener('resize', () => { if (!box.hidden) place(); });
  const css = document.createElement('style'); css.textContent = `
#moreBtn.on{border-color:var(--brass);color:var(--brass)}
#moreBox{position:absolute;z-index:30;display:flex;flex-wrap:wrap;gap:6px;max-width:min(340px,calc(100% - 12px));padding:10px;border-radius:12px;background:rgba(16,21,28,.96);border:1px solid var(--brass);box-shadow:0 8px 24px rgba(0,0,0,.5)}
#moreBox[hidden]{display:none}
#moreBox .mh{width:100%;font-size:11px;font-weight:700;color:var(--brass);margin-bottom:2px}
#moreBox .chip{font-size:13px;padding:7px 11px}
#moreBox>.chip[aria-pressed="false"]{opacity:.55;border-style:dashed}
#moreBox>.chip[aria-pressed="true"]{border-color:var(--brass);color:var(--brass)}`; document.head.appendChild(css);
  // 다이 기본색 = 회색(11번). 회색 기본으로 바뀌면서 새 저장 칸(tableTheme2)을 씀 → 예전 파랑 설정이 남아 있어도 처음엔 회색
  { let t = null; try { t = localStorage.getItem('tableTheme2'); } catch (e) {} themeIdx = t == null ? 10 : Math.min(THEMES.length - 1, Math.max(0, +t || 0));
    $('themeBtn').textContent = themeName(themeIdx);
    $('themeBtn').onclick = () => { themeIdx = (themeIdx + 1) % THEMES.length; $('themeBtn').textContent = themeName(themeIdx); try { localStorage.setItem('tableTheme2', themeIdx); } catch (e) {} draw(); }; }
  // 상단 순서: v4.9 → 3쿠션·4구 → 추가옵션 모음 → 누적 점수 → 조준 → 궤적 → 초크바르기 → 다방커피 (샷 결과 칩은 맨 끝)
  // ☕ 다방커피: 상단 버튼 → 차 목록 → '다방커피 이걸로 주문할까요?' YES → 배달 이벤트 화면 → 숙지완료 → 다음 1샷에 효과
  teaBuild(); pItems4();
  // 폰 '뒤로가기' (v1.04, 혼자 연습하기·시뮬레이터): 바로 나가지 않고 '그만할까요?' YES/NO — YES면 메인메뉴로
  { const q = document.createElement('div'); q.id = 'quitAsk'; q.hidden = true; q.setAttribute('role', 'dialog'); q.setAttribute('aria-modal', 'true'); q.setAttribute('aria-labelledby', 'quitQ');
    q.innerHTML = '<div class="box">' + (window.SIM_MODE ? '<img class="qimg sim" src="icons/quit-sim.jpg" alt="계성고등학교 교표" onerror="this.remove()">' : '<img class="qimg" src="icons/quit-photo.jpg" alt="교복 입은 친구들 단체 사진" onerror="this.remove()">') + '<p id="quitQ">그만할까요?</p><div class="btns"><button type="button" id="quitNo">NO</button><button type="button" id="quitYes">YES</button></div></div>'; document.body.appendChild(q);
/* v1.52 뒤로가기로 이 화면에 '다시' 들어오면(메인메뉴 뒤에 남은 예전 기록) 메인메뉴로 되돌림 — 메인메뉴에서 뒤로가기 눌러도 옵션·연습 화면이 다시 뜨지 않게 */
    (() => { const bfNav = () => { try { const n = performance.getEntriesByType('navigation')[0]; return !!(n && n.type === 'back_forward'); } catch (e) { return false; } };
      if (bfNav()) location.replace('./'); addEventListener('pageshow', e => { if (e.persisted) location.replace('./'); }); })();
    /* v2.85: 크롬은 '화면을 누르지 않고' 깐 칸을 뒤로가기 때 건너뜀 → 누를 때마다 지킴 칸을 3개까지 미리 쌓아 둠(gi = 몇 번째 칸, 멀티와 같은 방식)
       뒤로가기: 떠 있는 창부터 하나씩 닫고(tbBackClose) → 다 닫혀 있으면 '그만할까요?' */
    const GUARD = 3; let gTop = (history.state && history.state.gi) || 0;
    const guard = () => { try { history.pushState({ gi: ++gTop, g: Date.now() }, ''); } catch (e) { gTop--; } };
    const arm = () => { let k = 0; while (gTop < GUARD && k++ < GUARD) guard(); };
    ['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, arm, true));
    addEventListener('popstate', e => { gTop = (e.state && e.state.gi) || 0; if (gTop < 1) guard();
      if (!q.hidden) { q.hidden = true; return; } if (tbBackClose()) return; q.hidden = false; $('quitNo').focus(); });
    $('quitNo').onclick = () => { q.hidden = true; try { quitSnd('no'); } catch (e) {} };
    $('quitYes').onclick = () => { q.hidden = true; const go = h => location.replace('./' + (h || '')); try { quitSnd('yes', go); } catch (e) { go(); } };
    guard();
    const css = document.createElement('style'); css.textContent = `
#quitAsk{position:fixed;inset:0;z-index:260;background:rgba(8,11,15,.72);display:grid;place-items:center;padding:20px}
#quitAsk[hidden]{display:none}
#quitAsk .box{background:#161d26;border:1px solid var(--brass);border-radius:14px;padding:12px 12px 16px;display:grid;gap:14px;max-width:320px;width:100%}
#quitAsk .qimg{display:block;width:100%;max-height:min(46vh,380px);object-fit:cover;object-position:50% 30%;border-radius:9px;box-shadow:0 4px 14px rgba(0,0,0,.45)}
#quitAsk .qimg.sim{width:64%;justify-self:center;max-height:none;object-fit:contain;border-radius:0;box-shadow:none;margin-top:6px}
#quitAsk p{margin:0;font-size:18px;font-weight:700;text-align:center}
#quitAsk .btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#quitAsk button{padding:12px;border-radius:10px;font-weight:700;font-size:16px}
#quitYes{background:var(--brass);color:#1a1206;border-color:var(--brass)}`; document.head.appendChild(css); }
  ['ver', 'modeSeg', 'moreBtn', 'total', 'aimModeBtn', 'pathBtn', 'chalkBtn', 'teaBtn', 'verdict'].forEach(id => { const el = $(id); if (el) $('topbar').appendChild(el); });
  // v1.48: 샷 결과 칩은 위 메뉴줄 대신 다이 아래 빈 띠에 띄움 — 결과 글자가 길면 메뉴가 한 줄 더 접히면서 다이가 작아지던 문제 (혼자 연습하기·시뮬레이터)
  { const vd0 = $('verdict'), vw = $('view'); if (vd0 && vw) { const wr = document.createElement('div'); wr.id = 'vdWrap'; vw.appendChild(wr); wr.appendChild(vd0); } }   // 칩 class 는 결과마다 새로 쓰이므로 감싸는 칸으로 위치를 잡음
  // '샷을 쳐보세요' 같은 대기 안내 칩은 숨김 — 샷을 친 뒤 결과(득점·실패·파울)가 나올 때만 보임
  const vd = $('verdict'), idle = () => { vd.hidden = /^(샷을 쳐보세요|4구 · 빨강 두 개를 맞히세요)$/.test(vd.textContent.trim()); };
  new MutationObserver(idle).observe(vd, { childList: true, characterData: true, subtree: true }); idle();
  // 들어올 때 한 번: '연습샷 방법들을 익혀 보세요'를 다이 바닥(천)에 새긴 듯한 반투명 글씨로 잠깐 보여주고 페이드아웃
  // 캔버스에 천 다음·공 이전 순서로 그려서 공과 큐는 글씨 위로 지나감. 세로로 긴 다이면 긴 방향으로 눕혀 씀
  if (!window.VS_MODE && !window.ANA_MODE) {   // 컴터와 1대1 매치(vs.html)는 다이 바닥 글씨를 컴터 멘트가 씀 · 샷 분석기도 인사말 없음
  const HELLO = window.SIM_MODE ? '당구엔진 튜닝 시뮬레이터' : '연습샷 방법들을 익혀 보세요', T0 = performance.now(), IN = 700, HOLD = 2200, OUT = 1100, END = IN + HOLD + OUT;
  window.feltText = () => { const t = performance.now() - T0; if (t >= END) return; const a = t < IN ? t / IN : t < IN + HOLD ? 1 : 1 - (t - IN - HOLD) / OUT;
    const p = [[0, 0], [L, W]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M)), fx = Math.abs(p[1].x - p[0].x), fy = Math.abs(p[1].y - p[0].y), vert = fy > fx * 1.3, along = vert ? fy : fx;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); if (vert) ctx.rotate(-Math.PI / 2);
    let fs = 24 * dpr; ctx.font = `800 ${fs}px 'IBM Plex Sans KR', system-ui, sans-serif`; const w = ctx.measureText(HELLO).width; if (w > along * 0.8) { fs = Math.max(12 * dpr, fs * along * 0.8 / w); ctx.font = `800 ${fs}px 'IBM Plex Sans KR', system-ui, sans-serif`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = Math.max(0, a) * 0.34; ctx.fillStyle = '#fff'; ctx.fillText(HELLO, 0, 0); ctx.restore(); };
  const tickHello = () => { if (!play) draw(); if (performance.now() - T0 < END + 50) requestAnimationFrame(tickHello); else window.feltText = null; }; requestAnimationFrame(tickHello); }
  resize(); })(); }, 0);

// v1.39 전체화면: 화면을 처음 터치하면 크롬 주소창·안드로이드 하단 바를 숨긴 전체화면으로 (혼자 연습하기·시뮬레이터·멀티게임 공통)
// 크롬은 '사용자 터치' 안에서만 전체화면을 허락함 → 터치가 끝날 때(touchend/click) 요청. 상단 ⛶ 버튼으로 켜기/끄기(이 폰에 기억, 기본 켜짐)
// 폰 뒤로가기를 누르면 크롬이 먼저 전체화면만 풀고(페이지 이동 없음), 다음 터치 때 다시 전체화면으로. 막힌 환경(아이폰·일부 틀 안)에서는 버튼을 숨기고 조용히 일반 화면
setTimeout(() => { const D = document, root = D.documentElement, req = root.requestFullscreen || root.webkitRequestFullscreen;
  const fsEl = () => D.fullscreenElement || D.webkitFullscreenElement, can = !!req && (D.fullscreenEnabled !== false || D.webkitFullscreenEnabled);
  if (!can) { const b = D.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = 'fsBtn'; b.textContent = '⛶ 전체화면 OFF'; b.setAttribute('aria-pressed', 'false');
    b.onclick = () => layNote('⛶ 이 화면(브라우저)에서는 전체화면을 쓸 수 없어요.\n\n아이폰·일부 앱 안의 화면은 전체화면을 막아 둡니다. 크롬 브라우저에서 열면 쓸 수 있어요.'); const tb = D.getElementById('topbar'); if (tb) tb.appendChild(b); return; }
  let want = true; try { want = localStorage.getItem('tb_fs') !== '0'; } catch (e) {} if (window.TB_DEV !== 'phone') want = false;   /* v3.29 데스크탑·태블릿은 전체화면으로 바꾸지 않음 (크롬 창 메뉴가 보이는 '꽉 찬 창' 그대로 — 전체화면은 ⛶ 버튼으로만) */
  const lockL = () => { if (window.TB_DEV === 'tablet') try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };   /* 태블릿: 전체화면이 되면 가로로 고정 시도 */
  let busy = false; const enter = () => { if (busy || fsEl()) return; busy = true; try { const p = req.call(root, { navigationUI: 'hide' }); if (p && p.then) p.then(() => { busy = false; lockL(); }, () => { busy = false; }); else busy = false; } catch (e) { busy = false; } };
  const leave = () => { try { if (fsEl()) (D.exitFullscreen || D.webkitExitFullscreen).call(D); } catch (e) {} };
  const b = D.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = 'fsBtn';
  const ui = () => { const on = !!fsEl(); b.textContent = '⛶ 전체화면 ' + (on ? 'ON' : 'OFF'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);   // v1.48: 글자 길이 고정(켜짐은 색으로) — 글자가 길어지면 메뉴가 접혀 다이가 작아짐
  b.title = on ? '주소창 다시 보이기' : '주소창 숨기고 크게 보기'; };
  b.onclick = () => { if (fsEl()) { want = false; leave(); } else { want = true; enter(); } try { localStorage.setItem('tb_fs', want ? '1' : '0'); } catch (e) {} };
  const tb = D.getElementById('topbar'); if (tb) tb.appendChild(b);
  const auto = e => { if (!want || fsEl() || (e.target && e.target.closest && e.target.closest('#fsBtn'))) return; enter(); };
  ['touchend', 'click'].forEach(t => D.addEventListener(t, auto, true));
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(t => D.addEventListener(t, () => { ui(); try { dispatchEvent(new Event('resize')); } catch (e) {} }));
  ui(); }, 0);
/* v3.28 태블릿 세로면 '가로로 돌려 주세요' · v3.29 데스크탑 창이 화면을 꽉 채우지 않으면 '창을 최대화해 주세요' (닫으면 이번 창에선 다시 안 뜸) */
window.tbHintReset = [];
function topHint(id, ic, html, ok) { if (window.KK_DEMO || !$('topbar')) return; const K = 'tb_' + id; let off = false; try { off = sessionStorage.getItem(K) === '1'; } catch (e) {} let el = null;
  const stack = () => { let y = 0; document.querySelectorAll('.topHint').forEach(e => { if (e.hidden) return; e.style.marginTop = y + 'px'; y += e.offsetHeight + 8; }); };   /* v3.34 안내 여러 개면 위아래로 쌓기 */
  const chk = () => { chk0(); stack(); }, chk0 = () => { if (off || !ok()) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'topHint'; el.setAttribute('role', 'status'); el.innerHTML = '<span class="ic" aria-hidden="true">' + ic + '</span><p>' + html + '</p><button type="button" aria-label="닫기">✕</button>';
      el.querySelector('button').onclick = () => { off = true; try { sessionStorage.setItem(K, '1'); } catch (e) {} el.hidden = true; stack(); }; document.documentElement.appendChild(el); }   /* body 가 창분리로 묶여 있어도 화면 맨 위(큰 다이 쪽)에 뜨게 */
    if (typeof html === 'function') { const h = html(); if (el._h !== h) { el._h = h; el.querySelector('p').innerHTML = h; } }
    el.hidden = false; };
  window.tbHintReset.push(() => { off = false; try { sessionStorage.removeItem(K); } catch (e) {} chk(); });
  addEventListener('resize', chk); chk(); }
/* v3.34 크롬 화면 배율(Ctrl + 휠 · Ctrl +/-)이 100% 가 아니면 알려 줌 — 웹페이지는 브라우저 배율을 직접 바꿀 수 없어서 Ctrl + 0 을 안내
   배율 추정: 창 바깥 폭(배율과 무관) ÷ 페이지 폭(배율에 따라 변함) → 크롬 배율 단계(90·110·125% …)와 2.5% 안쪽으로 맞을 때만 (옆 패널·개발자도구는 제외되게) */
window.tbZoom = () => { if (!outerWidth || !innerWidth) return 100; const r = outerWidth / innerWidth; let b = 100, d = 9;
  for (const z of [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300]) { const e = Math.abs(r - z / 100) / (z / 100); if (e < d) { d = e; b = z; } } return d < 0.025 ? b : 100; };
setTimeout(() => {   /* v3.35 태블릿 세로 '가로로 돌려 주세요' 안내 없앰 (세로는 폰과 같은 화면) */
  if (window.TB_DEV === 'desktop') topHint('zoomHint', '🔍', () => '<b>크롬 화면 배율이 ' + tbZoom() + '% 예요 → 100% 로 맞춰 주세요</b><br><small>키보드 <b>Ctrl + 0</b> (숫자 0) 을 누르면 바로 100% · 글자 크기·화면 배치가 원래대로 보여요</small>', () => tbZoom() !== 100);
  if (window.TB_DEV === 'desktop') topHint('maxHint', '⬜', '<b>크롬 창을 화면에 꽉 차게 키워 주세요</b><br><small>창 오른쪽 위 ⬜(최대화) 버튼 · 창 제목줄 두 번 클릭 · 또는 <b>Windows 키 + ↑</b></small>',
    () => !(document.fullscreenElement || document.webkitFullscreenElement) && screen.availWidth > 0 && (outerWidth < screen.availWidth - 24 || outerHeight < screen.availHeight - 40)); }, 500);
/* v3.01 '화면 레이아웃' 메뉴: 상단 한 버튼 → 아래로 펼침 1) 창분리 2) 전체화면 (각각 눌러서 ON/OFF) — 모든 샷 화면 공통 */
setTimeout(() => { const tb = $('topbar'), sb = $('splitBtn'), fb = $('fsBtn'); if (!tb || (!sb && !fb)) return;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'chip'; btn.id = 'layBtn'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'layBox');
  const box = document.createElement('div'); box.id = 'layBox'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '화면 레이아웃');
  box.innerHTML = '<div class="mh">화면 레이아웃</div>'; $('view').appendChild(box);
  [sb, fb].forEach((el, i) => { if (!el) return; const r = document.createElement('div'); r.className = 'lr'; const n = document.createElement('span'); n.className = 'ln'; n.textContent = (i + 1) + ')'; r.append(n, el); box.appendChild(r); });
  { const r = document.createElement('div'); r.className = 'lr'; const n = document.createElement('span'); n.className = 'ln'; n.textContent = (box.querySelectorAll('.lr').length + 1) + ')';
    const c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.id = 'layReset'; c.textContent = '↺ 디폴트 세팅 복원'; c.title = '창분리·다이 방향·칸 크기·안내를 모두 처음 값으로';
    c.onclick = () => { try { for (const k of Object.keys(localStorage)) if (/^tb_split/.test(k) || k === 'tb_fs') localStorage.removeItem(k);
        for (const k of Object.keys(sessionStorage)) if (/^tb_split/.test(k) || /^tb_(land|max|zoom)Hint$/.test(k)) sessionStorage.removeItem(k); } catch (e) {}
      try { if (window.splitReset) splitReset(); } catch (e) {} (window.tbHintReset || []).forEach(f => { try { f(); } catch (e) {} });
      const z = window.tbZoom ? tbZoom() : 100;
      layNote('↺ 화면 레이아웃을 기본값으로 되돌렸어요.\n\n· 창분리: ' + (TB_DEV === 'phone' ? 'OFF (폰)' : 'ON (넓은 화면이면)') + '\n· 다이 방향·칸 크기: 처음 값' + (TB_DEV === 'desktop' ? '\n\n🔍 크롬 화면 배율: ' + z + '%' + (z !== 100 ? ' → 키보드 Ctrl + 0 을 누르면 100% 가 돼요 (웹페이지가 직접 바꿀 수는 없어요)' : ' ✅') : '')); };
    r.append(n, c); box.appendChild(r); }
  tb.appendChild(btn);
  const place = () => { const v = $('view').getBoundingClientRect(), r = btn.getBoundingClientRect(); box.style.top = (r.bottom - v.top + 6) + 'px'; box.style.left = Math.max(6, Math.min(r.left - v.left, v.width - box.offsetWidth - 6)) + 'px'; };
  const show = on => { box.hidden = !on; btn.setAttribute('aria-expanded', on); btn.textContent = '🖥 화면 레이아웃 ' + (on ? '▴' : '▾'); btn.classList.toggle('on', on); if (on) place(); };
  btn.onclick = e => { e.stopPropagation(); show(box.hidden); };
  box.addEventListener('click', e => { if (e.target.closest('.chip')) setTimeout(() => show(false), 0); });
  document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && e.target !== btn) show(false); }, true);
  addEventListener('resize', () => { if (!box.hidden) place(); });
  window.tbBackHooks = window.tbBackHooks || []; window.tbBackHooks.push(() => { if (box.hidden) return false; show(false); return true; });
  show(false); }, 0);

// v1.41 메인메뉴로 나가기 확인창 YES/NO 소리 — 김피디가 GitHub gh-pages 의 bg/sfx/yes · bg/sfx/no 폴더에 올린 소리 중 무작위 1개
// (혼자 연습하기·시뮬레이터·멀티게임 공통. 파일 이름 자유, mp3·m4a·wav·ogg·aac. 폴더가 비어 있으면 소리 없이 그대로)
// v1.64: YES 는 소리를 틀고 곧바로 메인메뉴로 이동 (화면 전환 우선 · 소리는 다음 화면이 뜰 때까지만 들림)
/* v1.57 올린 소리 파일 크기 자동 맞춤: 파일을 받아 실제 크기(K가중 0.1초 최대 라우드니스)를 재서 목표(-18)로 줄임. 새로 올린 파일도 자동. 결과는 기억(tb_loud1) */
/* v1.65 효과음 이어 듣기: 앞 화면이 '#tbh=' 로 넘겨준 소리(파일 주소·시작 시각·볼륨)를 이어서 끝까지 재생 — 화면은 바로 넘기고 소리는 안 끊기게 */
(() => { const m = /[#&]tbh=([^&]+)/.exec(location.hash); if (!m) return; let h = null; try { h = JSON.parse(decodeURIComponent(m[1])); } catch (e) {}
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
  if (!h || !h.u || Date.now() - h.t > 6000) return; const a = new Audio(h.u); a.preload = 'auto'; a.volume = Math.max(0, Math.min(1, h.v == null ? 1 : h.v));
  a.addEventListener('loadedmetadata', () => { const off = (Date.now() - h.t) / 1000; if (!(off < a.duration - 0.05)) return; try { a.currentTime = Math.max(0, off); } catch (e) {} a.play().catch(() => {}); }, { once: true });
  a.load(); window.__tbHand = a; })();
// 넘겨줄 소리 정보: 지금 재생 중인 오디오의 주소·'0초였던 시각'·볼륨
window.tbHandOf = a => { try { if (!a || a.paused || a.ended) return ''; return '#tbh=' + encodeURIComponent(JSON.stringify({ u: a.currentSrc || a.src, t: Date.now() - (a.currentTime || 0) * 1000, v: a.volume })); } catch (e) { return ''; } };
window.tbFitVol = window.tbFitVol || (() => { const LK = 'tb_loud1', T = -18; let mem = {}; try { mem = JSON.parse(localStorage.getItem(LK) || '{}') || {}; } catch (e) {}
  const key = u => String(u).split('?')[0], vol = L => Math.max(0.05, Math.min(1, Math.pow(10, (T - L) / 20))), busy = {};
  const loud = b => { const n = b.length, e = new Float64Array(n); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0;
      for (let i = 0; i < n; i++) { const v = x[i], y = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2; a2 = a1; a1 = v; b2 = b1; b1 = y;
        const z = y - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2; c2 = c1; c1 = y; d2 = d1; d1 = z; e[i] += z * z; } }
    const W = 4800; let s = 0, m = 0; for (let i = 0; i < n; i++) { s += e[i]; if (i >= W) s -= e[i - W]; if (s > m) m = s; } return -0.691 + 10 * Math.log10(m / W + 1e-12); };
  return (el, url) => { if (!el) return; url = url || el.currentSrc || el.src; const k = key(url); if (mem[k] != null) { el.volume = vol(mem[k]); return; } el.volume = 0.4;
    (busy[k] = busy[k] || fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(ab => new OfflineAudioContext(2, 1, 48000).decodeAudioData(ab)).then(b => { mem[k] = loud(b); try { localStorage.setItem(LK, JSON.stringify(mem)); } catch (e) {} return mem[k]; }))
      .then(L => { el.volume = vol(L); }).catch(() => {}); }; })();
window.quitSnd = (() => { const BASE = 'https://lampvava2-cell.github.io/SevenPokerClaude/bg/sfx/', LK = 'tb_sfx_q1', v = Math.floor(Date.now() / 300000);
  let map = {}; try { const c = JSON.parse(localStorage.getItem(LK) || 'null'); if (c && c.map) map = c.map; } catch (e) {}
  const ready = {}, prep = () => ['yes', 'no'].forEach(k => { const l = map[k] || []; if (!l.length) { ready[k] = null; return; }
    const p = l[Math.floor(Math.random() * l.length)], a = new Audio(BASE + p.split('/').map(encodeURIComponent).join('/') + '?v=' + v); a.preload = 'auto'; tbFitVol(a); ready[k] = a; });
  prep();
  try { const ctl = new AbortController(); setTimeout(() => ctl.abort(), 8000);
    fetch('https://api.github.com/repos/lampvava2-cell/sevenpokerclaude/git/trees/gh-pages:bg/sfx?recursive=1', { signal: ctl.signal, cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject())
      .then(j => { const m = {}; (j.tree || []).forEach(x => { const g = x.type === 'blob' && /^(yes|no)\/[^/]+\.(mp3|m4a|wav|ogg|aac)$/i.exec(x.path); if (g) (m[g[1].toLowerCase()] = m[g[1].toLowerCase()] || []).push(x.path); });
        map = m; prep(); try { localStorage.setItem(LK, JSON.stringify({ t: Date.now(), map: m })); } catch (e) {} }).catch(() => {}); } catch (e) {}
  return (k, then) => { const a = ready[k]; let on = false;
    if (a && st.sound !== false) { try { a.currentTime = 0; } catch (e) {} const p = a.play(); if (p && p.catch) p.catch(() => {}); on = true; }
    if (then) then(on ? window.tbHandOf(a) : '');   // v1.65: 바로 이동하면서 '#tbh=…'(소리 이어 듣기 정보)를 넘겨줌 → 다음 화면이 끝까지 재생   // v1.64: 화면 전환이 먼저 — 소리를 틀자마자 바로 이동 (예전엔 소리가 끝날 때까지 최대 2초 기다림)
    if (a) setTimeout(prep, 50); }; })();
/* v2.62 공 배치 간소화 (혼자 연습하기·시뮬레이터 공통, v2.61 시뮬레이터에서 옮김): 배치 창 없이 상단 [📍 공 배치] → 공을 끌어 원하는 곳에(칸 맞춤 없이) → [✅ 배치 완료] 누르면 바로 샷 모드
   컴터 대전·샷 분석기·멀티에는 배치 기능이 없으므로 그대로 둠 */
setTimeout(() => { if (window.IS_MATCH || window.VS_MODE || window.ANA_MODE) return;
  const pb = document.querySelector('#menu [data-t="place"]'); if (!pb) return;
  pb.id = 'placeBtn'; pb.title = '공을 끌어서 원하는 곳에 놓기';
  const sb = $('simBtn'), tb = $('topbar'); if (sb) sb.after(pb); else tb.insertBefore(pb, tb.firstChild);   // 시뮬레이터는 물리튜닝 옆, 혼자 연습하기는 맨 앞
  if (st.snap) { st.snap = false; const sn = $('pSnap'); if (sn) sn.setAttribute('aria-pressed', false); }
  const hint = document.createElement('div'); hint.id = 'placeHint'; hint.hidden = true; hint.textContent = '👆 공을 끌어서 원하는 곳에 놓으세요'; $('view').appendChild(hint);
  const sync = () => { const on = !!st.edit; pb.textContent = on ? '✅ 배치 완료' : '📍 공 배치'; pb.setAttribute('aria-pressed', on); hint.hidden = !on; };
  pb.onclick = () => { if (play) return; closeDrawer(); const mb = $('moreBox'); if (mb && !mb.hidden) $('moreBtn').click(); setEdit(!st.edit); };
  const se = setEdit; setEdit = on => { se(on); sync(); };
  const css = document.createElement('style'); css.textContent = '#placeBtn{font-weight:800;border-color:#7fe0a8;color:#c8ffe0}#placeBtn[aria-pressed="true"]{background:#2f9e63;color:#fff!important;border-color:#bff5d6;animation:placeBlink 1s ease-in-out infinite}@keyframes placeBlink{0%,100%{background:#2f9e63;box-shadow:0 0 0 0 rgba(120,255,170,0)}50%{background:#56e08f;box-shadow:0 0 0 3px rgba(120,255,170,.55),0 0 14px rgba(120,255,170,.75)}}@media (prefers-reduced-motion:reduce){#placeBtn[aria-pressed="true"]{animation-duration:2.4s}}#placeHint{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);z-index:5;pointer-events:none;padding:8px 14px;border-radius:999px;font-weight:800;font-size:14px;color:#eafff3;background:rgba(10,40,25,.78);border:1px solid #7fe0a8;white-space:nowrap}#placeHint[hidden]{display:none}';
  document.head.appendChild(css); sync(); }, 60);
/* v2.75~2.77 깻잎 쿠폰 — 혼자 연습하기(나 혼자 치기) · 당구엔진 시뮬레이터, 3쿠션·4구 모두 (컴터 1대1·멀티는 각자 코드에서 발행):
   조건(3쿠션: 1적구 맞히고 쿠션 3개 뒤 2적구를 0.3mm 이하로 비켜 실패 / 4구: 파울 없이 빨간 공 하나 맞히고 다른 빨간 공을 0.3mm 이하로 비켜 실패)이 되면 그 플레이어에게 쿠폰 → 서버 coupons 탭 → 아카이브.
   같은 배치(공 3개 자리 1mm 단위 + 어느 공이 수구인지)에서는 한 사람에게 쿠폰 1장만: 쿠폰 번호를 배치에서 만들어 서버도 중복을 거절 + 이 폰에도 기억.
   받을 사람은 이 폰에 기억(tb_who, 없으면 컴터 1대1 에서 고른 사람) · 처음 한 번만 물어봄. 못 보내면 이 폰에 모아 뒀다가 다음에 다시 보냄.
   리플레이·분석기의 지난 샷 다시 보기는 새 샷이 아니라 제외 (멀티·컴터 1대1 은 각자 코드에서 발행) */
(() => { if (window.IS_MATCH || window.VS_MODE || window.ANA_MODE || window.DEV_MODE || window.KK_DEMO) return;   // 샷 분석기·개발자모드는 대상 아님
  const URL_ = 'https://script.google.com/macros/s/AKfycbyrRQZmCfURNEv1Q-UX18yKZQfaDXUrxmAyKkS0nfBJgPGtPmqkaN6iFVL_yrnMyxillg/exec', PIN_H = '57fc39d20eb8fd0c128d8522979fef0e3e2fc90e5753258e01b640c4e948f6d1';
  const NAMES_ = ['이디렉', '박도령', '김피디'], Q = 'tb_cpn_q';
  const jp = p => new Promise((ok, no) => { const cb = '__pc' + Date.now() + Math.floor(Math.random() * 1e4), sc = document.createElement('script'); let done = false;
    const end = () => { done = true; try { delete window[cb]; } catch (e) {} sc.remove(); }; window[cb] = r => { end(); ok(r); }; sc.onerror = () => { if (!done) { end(); no(new Error('net')); } };
    setTimeout(() => { if (!done) { end(); no(new Error('timeout')); } }, 15000); sc.src = URL_ + '?' + new URLSearchParams(Object.assign({}, p, { cb })).toString(); document.head.appendChild(sc); });
  const getQ = () => { try { return JSON.parse(localStorage.getItem(Q) || '[]'); } catch (e) { return []; } }, setQ = q => { try { localStorage.setItem(Q, JSON.stringify(q)); } catch (e) {} };
  const send = () => getQ().forEach(c => jp(Object.assign({ op: 'cpnAdd' }, c, c.who === 2 ? { k: PIN_H } : {})).then(r => { if (r && r.ok) setQ(getQ().filter(x => x.id !== c.id)); }).catch(() => {}));
  const known = () => { let w = null; try { w = localStorage.getItem('tb_who'); if (w == null) w = localStorage.getItem('vs_cpu_who'); } catch (e) {} return /^[012]$/.test(w || '') ? +w : null; };
  const ask = () => new Promise(done => { const o = document.createElement('div'); o.id = 'whoAsk';
    o.style.cssText = 'position:fixed;inset:0;z-index:120;background:rgba(6,9,13,.82);display:grid;place-items:center;padding:16px';
    o.innerHTML = '<div style="background:#161d26;border:1px solid #c9a24a;border-radius:14px;padding:16px;display:grid;gap:10px;max-width:320px;width:100%;text-align:center"><b style="font-size:17px;color:#ffd77a">🎟 쿠폰을 받을 사람은?</b><span style="font-size:13px;color:#aab4c0">이 폰에 기억해 두고 다음부터는 묻지 않아요</span>'
      + NAMES_.map((n, i) => `<button type="button" data-i="${i}" style="font:700 16px inherit;padding:11px;border-radius:10px;border:1px solid #3a4654;background:#1f2833;color:#e9eef4">${i + 1}${n}</button>`).join('') + '</div>';
    o.querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.i; try { localStorage.setItem('tb_who', String(i)); } catch (e) {} o.remove(); done(i); }); document.body.appendChild(o); });
  const WHERE = window.SIM_MODE ? '당구엔진 시뮬레이터' : '혼자 연습하기', DONE = 'tb_kk_lay';
  const layKey = res => { const s = (res.mode || mode) + ':' + (res.before || []).map(b => Math.round(b.x * 1000) + ',' + Math.round(b.y * 1000)).join(';') + '|' + (COLORS[0] && COLORS[0][0] || '');   // 배치 + 수구 색
    let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const done = () => { try { return JSON.parse(localStorage.getItem(DONE) || '[]'); } catch (e) { return []; } };
  window.onShotEnd = async res => { if (!res || !res.byShoot || res.kkDone || !window.kkaeGap) return; res.kkDone = true; const km = kkaeGap(res), hm = km == null ? hakThick(res, hakScored(res)) : null;   /* v2.96 득점 샷은 핥았다(2적구 두께 0.2mm 이하) */
    if (km == null && hm == null) return; const kind = km != null ? 'kkae' : 'hak', mm = km != null ? km : hm, show = (f, nw) => kkaeShow(mm, f, nw, kind === 'hak' ? 'hak' : '');
    const w = known() ?? await ask(), id = (kind === 'hak' ? 'H' : 'L') + w + '_' + layKey(res), d = done();
    if (d.includes(id)) { setTimeout(() => show('🙅 이 배치에서는 이미 쿠폰을 받았어요 (같은 배치는 1장만)', true), 600); return; }
    if (CPN.full(w, kind)) { setTimeout(() => show(CPN.msg(kind), true), 600); return; }   // v3.74 같은 종류 10장 다 모았으면 더 안 줌
    try { localStorage.setItem(DONE, JSON.stringify(d.concat(id).slice(-500))); } catch (e) {}
    const q = getQ(); q.push({ who: w, kind, id, gap: mm, where: WHERE + (mode === 'four' ? ' · 4구' : ' · 3쿠션') }); setQ(q); send(); CPN.bump(w, kind);
    setTimeout(() => show(), 600); };
  setTimeout(send, 4000); jp({ op: 'cpnCnt' }).then(r => { if (r && r.ok) CPN.set(r.cnt); }).catch(() => {});
})();
/* v3.44 작은 다이를 그릴 때마다 큰 다이도 그 자리에서 같이 (창분리 중에만) */
{ const draw0 = draw; draw = function () { const t0 = performance.now(), r = draw0.apply(this, arguments); if (window.__fpsDraw) __fpsDraw(performance.now() - t0); if (SPL && window.__splPaint) __splPaint(); return r; }; }
