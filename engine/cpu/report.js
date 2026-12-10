// 컴터 두뇌 시험 보고서: 같은 무작위 배치들에서 캐릭터별로 컴터가 고르고 친 결과를 모아 HTML 로 만듦
// 사용: node engine/cpu/report.js --n 30 --out <폴더>   (→ <폴더>/cpu_report.html 아티팩트용 · <폴더>/컴터두뇌시험.html 공유용)
const fs = require('fs'), path = require('path'), C = require('./cpu.js');
const argv = process.argv.slice(2), opt = { n: 30, out: '.', seed: 2026 };
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--n') opt.n = +argv[++i]; else if (a === '--out') opt.out = argv[++i]; else if (a === '--seed') opt.seed = +argv[++i]; }
const L = 2.448, W = 1.224, M = 0.08, r = C.rng(opt.seed);
const lay = () => { for (;;) { const p = [0, 1, 2].map(() => [+(M + r() * (L - 2 * M)).toFixed(4), +(M + r() * (W - 2 * M)).toFixed(4)]); let ok = true;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < 0.15) ok = false; if (ok) return p; } };
const lays = Array.from({ length: opt.n }, lay);
if (process.env.FROM_DATA) { const dd = JSON.parse(fs.readFileSync(process.env.FROM_DATA, 'utf8')); opt.n = 0; lays.length = 0; global.__dd = dd; }
const pack = res => { const step = 4, fr = []; for (let i = 0; i < res.frames.length; i += step) { const f = res.frames[i]; fr.push([0, 1, 2].map(b => [+f[b * 8].toFixed(4), +f[b * 8 + 1].toFixed(4)])); }
  const l = res.frames[res.frames.length - 1]; fr.push([0, 1, 2].map(b => [+l[b * 8].toFixed(4), +l[b * 8 + 1].toFixed(4)]));
  return { hz: 240 / step, dur: +res.duration.toFixed(2), fr, ev: res.events.filter(e => e.type === 'ball' || e.type === 'cushion').map(e => ({ t: +e.t.toFixed(3), type: e.type, i: e.i, j: e.j, side: e.side })) }; };
const chars = [], cases = [];
if (!global.__dd) for (const [key, ch] of Object.entries(C.CHARS)) { const st = { key, name: ch.name, note: ch.note, n: lays.length, ok: 0, found: 0, pts: 0, ms: 0, sims: 0, list: [] };
  lays.forEach((p, i) => { const d = C.decide(p, ch, opt.seed * 1000 + i); st.ok += d.ok; st.found += d.found; st.pts += d.pts; st.ms += d.ms; st.sims += d.sims; st.list.push({ i, d }); });
  // 다시보기 예: 득점 1개 + '찾았는데 실행 실수로 놓친' 1개 + '못 찾음' 1개 (있는 것만)
  const pick = [st.list.find(x => x.d.ok), st.list.find(x => x.d.found && !x.d.ok), st.list.find(x => !x.d.found)].filter(Boolean);
  for (const { i, d } of pick) { const planRes = C.sim(lays[i], Object.assign({}, d.plan, { elev: 5 }), false), pj = C.judge(planRes);
    cases.push({ char: ch.name, lay: i + 1, ok: d.ok, pts: d.pts, found: d.found, planOk: pj.ok, actual: pack(d.res), plan: pack(planRes),
      shot: { phi: +(d.shot.phi * 180 / Math.PI).toFixed(2), V: +d.shot.V.toFixed(2), a: +d.shot.a.toFixed(2), b: +d.shot.b.toFixed(2) },
      planShot: { phi: +(d.plan.phi * 180 / Math.PI).toFixed(2), V: +d.plan.V.toFixed(2), a: +d.plan.a.toFixed(2), b: +d.plan.b.toFixed(2) } }); }
  delete st.list; chars.push(st);
  console.log(`${ch.name}: 득점 ${st.ok}/${st.n} (${(st.ok / st.n * 100).toFixed(0)}%) · 득점 샷 찾음 ${st.found} · 점수 ${st.pts} · 결정 ${(st.ms / st.n / 1000).toFixed(1)}초 · 시뮬 ${(st.sims / st.n) | 0}번`); }
let data = global.__dd || { chars, cases, n: opt.n, seed: opt.seed, date: new Date().toISOString().slice(0, 10) };
fs.mkdirSync(opt.out, { recursive: true }); fs.writeFileSync(path.join(opt.out, 'cpu_data.json'), JSON.stringify(data));
{ const lf = path.join(opt.out, 'cpu_levels.json'); data = Object.assign({}, data, { levels: fs.existsSync(lf) ? JSON.parse(fs.readFileSync(lf, 'utf8')) : [] }); }
if (process.env.DATA_ONLY) process.exit(0);
const tpl = fs.readFileSync(path.join(__dirname, 'report_tpl.html'), 'utf8');
const lib = fs.readFileSync(path.join(__dirname, '..', 'physics3d.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'cpu.js'), 'utf8');
const body = tpl.replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c')).replace('/*__LIB__*/', () => lib.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync(opt.out, { recursive: true }); fs.writeFileSync(path.join(opt.out, 'cpu_report.html'), body);
fs.writeFileSync(path.join(opt.out, '컴터두뇌시험.html'), '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + body.replace('<div class="wrap">', '</head><body><div class="wrap">') + '\n</body></html>\n');
console.log('→', path.join(opt.out, 'cpu_report.html'));
