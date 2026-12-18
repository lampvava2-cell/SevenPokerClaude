// 사람 샷(멀티 3쿠션) vs 컴터 선택 비교 분석
const fs = require('fs'), vm = require('vm'), path = require('path'), S = process.argv[2], LVS = (process.argv[3] || '10,6,3').split(',').filter(Boolean).map(Number), OUT = process.argv[4] || 'analysis.json', SH = +(process.argv[5] || 0), NSH = +(process.argv[6] || 1);
const ROOT = '/home/user/SevenPokerClaude', B = require(ROOT + '/engine/physics3d.js'), CPU = require(ROOT + '/engine/cpu/cpu.js');
const params = JSON.parse(fs.readFileSync(S + '/params.json', 'utf8')); CPU.setBase(params);
const src = fs.readFileSync(ROOT + '/engine/lab2d_app.js', 'utf8'), a = src.indexOf('const SHOT_NAMES'), b = src.indexOf('function classify4');
const ctx = vm.createContext({ params, Math, Set, console }); vm.runInContext(src.slice(a, b) + ';this.classify3=classify3;this.hitThickness=hitThickness;this.FLUKE_MSG=FLUKE_MSG;', ctx);
const IDS = ['w', 'o', 'r'];
function sim(pos, s) { const P = Object.assign({}, B.DEFAULTS, params); const balls = pos.map((p, k) => B.makeBall(IDS[k], p[0], p[1], P)); const res = B.simulate(P, balls, { phi: s.phi, V: s.V, a: s.a, b: s.b, elev: s.elev, stroke: s.stroke || 'normal', roll: s.roll ?? 0.5 }); res.shot = s; return res; }
function feat(res) { const ev = res.events, j = CPU.judge(res); let first = null, pre = 0, cushTo2 = 0, hits = [], kiss = false, reHit = 0, thick = null, t2 = null, off = ev.some(e => e.type === 'offtable');
  for (const e of ev) { if (e.type === 'cushion' && e.i === 0) { if (!hits.length) pre++; if (hits.length < 2) cushTo2++; }
    if (e.type === 'ball' && e.i !== 0 && e.j !== 0 && hits.length === 1) kiss = true;
    if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!hits.length) { first = o; thick = ctx.hitThickness(res, e); hits.push(o); } else if (o === first && hits.length === 1) reHit++; else if (!hits.includes(o)) { hits.push(o); t2 = e.t; break; } } }
  // 수구 이동 거리 (2적구 맞을 때까지, 없으면 멈출 때까지)
  const f = res.frames, hz = res.params.recordHz, end = t2 != null ? Math.min(f.length - 1, Math.round(t2 * hz)) : f.length - 1; let dist = 0;
  for (let i = 1; i <= end; i++) dist += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
  const ok = j.ok && !off; let name = null, fluke = false; if (ok) { name = ctx.classify3(res)[0]; fluke = ctx.FLUKE_MSG.includes(name); }
  return { ok, first: pre ? 'rail' : first != null ? 'ball' : 'none', pre, cushTo2, kiss, reHit, thick, dist: Math.round(dist * 100) / 100, name, fluke, pts: ok ? CPU.points3(res) : 0, dur: Math.round((t2 ?? res.frames.length / hz) * 100) / 100 }; }
const shots = [];
for (const fn of fs.readdirSync(S + '/raw')) { const d = JSON.parse(fs.readFileSync(S + '/raw/' + fn, 'utf8')); if (!d.ok || d.m.mode !== 'three') continue; const s = d.shot;
  const cm = s.cue ? [1, 0, 2] : [0, 1, 2], pos = cm.map(c => [s.before[c].x, s.before[c].y]); shots.push({ g: s.g || s.k + 1, by: s.by, pos, shot: s.shot, sum: s.sum }); }
shots.sort((x, y) => x.g - y.g);
const out = { params: { n: shots.length }, human: [], cpu: {} };
for (const h of shots) { const r = sim(h.pos, h.shot), fe = feat(r); out.human.push(Object.assign({ g: h.g, by: h.by, stored: h.sum.kind, sname: h.sum.name, V: h.shot.V, a: h.shot.a, b: h.shot.b, elev: h.shot.elev * 180 / Math.PI, stroke: h.shot.stroke }, fe)); }
console.error('사람 재현 끝', shots.length, '일치', out.human.filter(x => (x.stored === 'ok') === x.ok).length);
for (const lv of LVS) { out.cpu[lv] = []; let t0 = Date.now();
  shots.forEach((h, i) => { if (i % NSH !== SH) return; const d = CPU.decideMix(h.pos, lv, 1000 + i * 31); d.res.shot = Object.assign({}, d.shot, { elev: 5 * Math.PI / 180 }); const fe = feat(d.res); out.cpu[lv].push(Object.assign({ g: h.g, style: d.style, kind: d.plan.kind, found: d.found, V: d.shot.V, a: d.shot.a, b: d.shot.b, elev: 5, stroke: d.shot.stroke }, fe)); });
  console.error('컴터', lv, '단계 끝', ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
// 컴터가 '찾은 득점 후보' 전체의 성격 (10단계 동네 고수 기준): 고른 것만이 아니라 후보 풀 자체가 어떤지
fs.writeFileSync(S + '/' + OUT, JSON.stringify(out)); console.error('saved');
