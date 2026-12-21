// 컴터 메커니즘 보고서 데이터: 성향별로 같은 배치에서 '노린 샷'과 '실제로 친 샷'의 길 + 성향별 득점률 실측
// 사용: node docs/컴터_보고서_데이터.js [단계별 실측 cpu_levels.json] > docs/컴터_결과.json
const C = require('../engine/cpu/cpu.js'), fs = require('fs');
const L = 2.448, W = 1.224, M = 0.08, r = C.rng(777);
const lay = () => { for (;;) { const p = [0, 1, 2].map(() => [+(M + r() * (L - 2 * M)).toFixed(4), +(M + r() * (W - 2 * M)).toFixed(4)]); let ok = true;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < 0.15) ok = false; if (ok) return p; } };
const path = (res, k) => { const f = res.frames, o = []; for (let i = 0; i < f.length; i += 2) o.push([Math.round(f[i][k * 8] * 1000), Math.round(f[i][k * 8 + 1] * 1000)]); return o; };
const N = +process.env.N || 40, lays = Array.from({ length: N }, lay), styles = {};
for (const k of C.ORDER) { const ch = C.CHARS[k]; let ok = 0, found = 0, pts = 0, sims = 0, aimOk = 0;
  lays.forEach((p, i) => { const d = C.decide(p, ch, 9000 + i); ok += d.ok; found += d.found; pts += d.pts; sims += d.sims;
    if (d.found) { const pr = C.sim(p, d.plan, false); if (C.judge(pr).ok) aimOk++; } });
  styles[k] = { name: ch.name, note: ch.note, breadth: ch.breadth, blunder: ch.blunder, err: ch.err, vBias: ch.vBias || 1, robust: ch.robust || 0, n: N, ok, found, aimOk, pts, sims: Math.round(sims / N) };
  console.error(k, ok, found, aimOk); }
// 예시 배치 하나: 동네 고수 · 왕초보가 각각 노린 길 vs 실제 길
let ex = null; for (let s = 0; s < 60 && !ex; s++) { const p = lay(), a = C.decide(p, C.CHARS.local, 100 + s); if (!a.found || !a.ok) continue;
  const b = C.decide(p, C.CHARS.rookie, 200 + s); if (!b.found || b.ok) continue;
  const one = d => { const pr = C.sim(p, d.plan, false); return { kind: d.plan.kind, pts: d.plan.pts || 0, plan: path(pr, 0), shot: path(d.res, 0), ok: d.ok, dphi: +((d.shot.phi - d.plan.phi) * 180 / Math.PI).toFixed(2), dv: +((d.shot.V / d.plan.V - 1) * 100).toFixed(1), V: +d.plan.V.toFixed(2), a: +d.plan.a.toFixed(2), b: +d.plan.b.toFixed(2), sims: d.sims }; };
  ex = { pos: p.map(q => q.map(v => Math.round(v * 1000))), local: one(a), rookie: one(b) }; }
const lv = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : [];
console.log(JSON.stringify({ L: 2448, W: 1224, R: 31, styles, order: C.ORDER, levels: C.LEVELS.slice(1), kindMix: C.KIND_MIX, think: C.THINK_MS, aim: C.AIM_MS, ex, lv }));
