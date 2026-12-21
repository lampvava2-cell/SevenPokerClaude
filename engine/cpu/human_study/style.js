// v3.59 사람 샷 스타일 분포 (멀티 3쿠션 실제 샷) vs 컴터가 고른 샷 분포 비교
// 사용: node style.js <작업폴더(all.json·params.json)> <출력.json> [단계들 예: 10,5] [조각번호 조각수] [cpu.js 경로]
//  all.json = 서버 op=shot 응답 배열 (3쿠션만 씀). 출력: { human:[특징], cpu:{단계:[특징]} }
const fs = require('fs'), vm = require('vm');
const ROOT = '/home/user/SevenPokerClaude', B = require(ROOT + '/engine/physics3d.js');
const [S, OUT, LVA, SHA, NSHA, CPUP] = process.argv.slice(2), CPU = require(CPUP || ROOT + '/engine/cpu/cpu.js');
const LVS = (LVA || '').split(',').filter(Boolean).map(Number), SH = +(SHA || 0), NSH = +(NSHA || 1);
const params = JSON.parse(fs.readFileSync(S + '/params.json', 'utf8')); CPU.setBase(params);
const src = fs.readFileSync(ROOT + '/engine/lab2d_app.js', 'utf8'), a0 = src.indexOf('const SHOT_NAMES'), b0 = src.indexOf('function classify4');
const ctx = vm.createContext({ params, Math, Set, console }); vm.runInContext(src.slice(a0, b0) + ';this.classify3=classify3;this.hitThickness=hitThickness;', ctx);
const IDS = ['w', 'o', 'r'], R0 = 0.03075, powOf = V => Math.pow(Math.max(0, (V - 0.35) / 7.65), 1 / 1.6);
function sim(pos, s) { const P = Object.assign({}, B.DEFAULTS, params); const balls = pos.map((p, k) => B.makeBall(IDS[k], p[0], p[1], P)); const res = B.simulate(P, balls, { phi: s.phi, V: s.V, a: s.a, b: s.b, elev: s.elev, stroke: s.stroke || 'normal', roll: s.roll ?? 0.5 }); res.shot = s; return res; }
function feat(pos, s, res) { const ev = res.events, j = CPU.judge(res); let first = null, pre = 0, hits = [], thick = null, side = 0;
  for (const e of ev) { if (e.type === 'cushion' && e.i === 0 && !hits.length) pre++;
    if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!hits.length) { first = o; thick = ctx.hitThickness(res, e); hits.push(o);
        if (!pre) { const dx = Math.cos(s.phi), dy = Math.sin(s.phi), ox = pos[o][0] - pos[0][0], oy = pos[o][1] - pos[0][1]; side = Math.sign(dx * oy - dy * ox); } } else if (!hits.includes(o)) hits.push(o); } }
  const off = ev.some(e => e.type === 'offtable'), ok = j.ok && !off; let name = null; if (ok) try { name = ctx.classify3(res)[0]; } catch (e) {}
  /* side: 1적구가 조준선 왼쪽(+1)/오른쪽(−1) → 수구는 반대쪽으로 꺾임. 회전 a 가 꺾이는 쪽과 같으면 '순회전' */
  const run = side && s.a ? (Math.sign(s.a) === -side ? 1 : -1) : 0;
  return { ok, pts: ok ? CPU.points3(res) : 0, name, first: pre ? 'rail' : first != null ? 'ball' : 'none', pre, thick: thick == null ? null : Math.round(thick * 1000) / 1000, a: +s.a.toFixed(3), b: +s.b.toFixed(3), V: +s.V.toFixed(3), p: +powOf(s.V).toFixed(3), stroke: s.stroke || 'normal', elev: Math.round((s.elev || 0) * 1800 / Math.PI) / 10, run }; }
const all = JSON.parse(fs.readFileSync(S + '/all.json', 'utf8')).filter(d => d.ok && d.m.mode === 'three');
const shots = all.map(d => { const s = d.shot, cm = s.cue ? [1, 0, 2] : [0, 1, 2]; return { g: s.g || s.k + 1, by: s.by, pos: cm.map(c => [s.before[c].x, s.before[c].y]), shot: s.shot }; }).sort((x, y) => x.g - y.g);
const out = { n: shots.length, human: [], cpu: {} };
shots.forEach((h, i) => { if (i % NSH !== SH) return; out.human.push(Object.assign({ g: h.g, by: h.by }, feat(h.pos, h.shot, sim(h.pos, h.shot)))); });
for (const lv of LVS) { out.cpu[lv] = []; const t0 = Date.now();
  shots.forEach((h, i) => { if (i % NSH !== SH) return; const d = CPU.decideMix(h.pos, lv, 1000 + i * 31); const s = Object.assign({}, d.shot, { elev: 5 * Math.PI / 180 }); d.res.shot = s;
    out.cpu[lv].push(Object.assign({ g: h.g, style: d.style, kind: d.plan.kind, found: d.found }, feat(h.pos, s, d.res))); });
  console.error('컴터', lv, '단계', ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
fs.writeFileSync(OUT, JSON.stringify(out)); console.error('saved', OUT);
