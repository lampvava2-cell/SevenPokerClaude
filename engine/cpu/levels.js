// 컴터 단계별 실측: 같은 무작위 배치에서 단계(성향 섞기)마다 한 샷씩 쳐본 결과 → <out>/cpu_levels.json (report.js 가 합쳐서 보여줌)
// 사용: node engine/cpu/levels.js --n 30 --out <폴더> [--lv 1,4,7,10]
const fs = require('fs'), path = require('path'), C = require('./cpu.js');
const argv = process.argv.slice(2), opt = { n: 30, out: '.', seed: 2026, lv: '1,2,3,4,5,6,7,8,9,10' };
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--n') opt.n = +argv[++i]; else if (a === '--out') opt.out = argv[++i]; else if (a === '--lv') opt.lv = argv[++i]; }
const L = 2.448, W = 1.224, M = 0.08, r = C.rng(opt.seed);   // report.js 와 같은 배치
const lay = () => { for (;;) { const p = [0, 1, 2].map(() => [+(M + r() * (L - 2 * M)).toFixed(4), +(M + r() * (W - 2 * M)).toFixed(4)]); let ok = true;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < 0.15) ok = false; if (ok) return p; } };
const lays = Array.from({ length: opt.n }, lay), out = [];
for (const lv of opt.lv.split(',').map(Number)) { const st = { level: lv, n: lays.length, ok: 0, pts: 0, ms: 0, styles: {}, kinds: {}, okKinds: {}, ptsN: { 1: 0, 2: 0, 3: 0 } };
  lays.forEach((p, i) => { const d = C.decideMix(p, lv, 50000 + lv * 1000 + i); st.ok += d.ok; st.pts += d.pts; st.ms += d.ms; st.styles[d.style] = (st.styles[d.style] || 0) + 1; const k = d.plan.kind; st.kinds[k] = (st.kinds[k] || 0) + 1; if (d.ok) { st.okKinds[k] = (st.okKinds[k] || 0) + 1; st.ptsN[d.pts]++; } });
  out.push(st); console.log(`${lv}단계: 득점 ${st.ok}/${st.n} (${Math.round(st.ok / st.n * 100)}%) · 생각 ${(st.ms / st.n / 1000).toFixed(1)}초 · 성향 ${JSON.stringify(st.styles)} · 노린 종류 ${JSON.stringify(st.kinds)} · 득점 종류 ${JSON.stringify(st.okKinds)} · 득점 점수 ${JSON.stringify(st.ptsN)}`);
  fs.mkdirSync(opt.out, { recursive: true }); fs.writeFileSync(path.join(opt.out, 'cpu_levels.json'), JSON.stringify(out)); }
