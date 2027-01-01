// v4.56 거리별 분리각: 수구–1적구 거리만 바꿔 가며 두께·당점·힘별로 수구가 갈라지는 각도를 잼
const B = require('/home/user/SevenPokerClaude/engine/physics3d.js'), P0 = Object.assign({}, B.DEFAULTS, { noMiscue: true }), R = P0.R, L = P0.L, W = P0.W;
const cs = p => 0.35 + 7.65 * Math.pow(p, 1.6), mm = v => Math.round(v * 1000), deg = r => +(r * 180 / Math.PI).toFixed(1);
const CX = 0.35, CY = W / 2 - 0.12, DS = [15, 20, 30, 45, 60, 90, 120, 150], TH = [[2, '1/4'], [4, '1/2'], [6, '3/4']], TIP = [30, 0, -30], PW = [30, 50, 70];
const out = { L: mm(L), W: mm(W), R: mm(R), cue: [mm(CX), mm(CY)], DS, TH: TH.map(t => t[1]), TIP, PW, rows: [] };
for (const d of DS) for (const [t8, tn] of TH) for (const b of TIP) for (const p of PW) {
  const OX = CX + d / 100, OY = CY - 2 * R * (1 - t8 / 8) - 1e-6;
  let th = null; const P1 = Object.assign({}, P0, { stopFn: (t, ev) => { if (th == null) { const h = ev.find(e => e.type === 'ball'); if (h) th = h.t; } return th != null && t > th + 0.0005; } });
  const r1 = B.simulate(P1, [B.makeBall('w', CX, CY, P0), B.makeBall('y', OX, OY, P0)], { phi: 0, V: cs(p / 100), a: 0, b: b / 100, elev: 5 * Math.PI / 180, stroke: 'normal', roll: .5 });
  if (th == null) { out.rows.push({ d, t: tn, b, p, hit: false }); continue; }
  // 맞기 직전 수구 상태: 미끄러짐(1) ~ 자연 구름(0) — 바닥 접점 미끄럼 속도 / 진행 속도
  const f1 = r1.frames, k = Math.max(0, Math.round((th - 0.002) * r1.params.recordHz)) ;
  const r = B.simulate(P0, [B.makeBall('w', CX, CY, P0), B.makeBall('y', OX, OY, P0)], { phi: 0, V: cs(p / 100), a: 0, b: b / 100, elev: 5 * Math.PI / 180, stroke: 'normal', roll: .5 });
  const f = r.frames, hz = r.params.recordHz, hit = r.events.find(e => e.type === 'ball'), kh = Math.round(hit.t * hz);
  const c = r.events.find(e => e.type === 'cushion' && e.i === 0 && e.t > hit.t), kE = c ? Math.round(c.t * hz) : f.length - 1;
  const hx = f[kh][0], hy = f[kh][1], path = [], along = []; let s = 0, px = hx, py = hy, a10 = null, a40 = null;
  for (let j = kh; j <= kE; j++) { const x = f[j][0], y = f[j][1]; s += Math.hypot(x - px, y - py); px = x; py = y;
    if (a10 == null && s >= 0.06) a10 = Math.atan2(y - hy, x - hx); if (a40 == null && s >= 0.4) a40 = Math.atan2(y - hy, x - hx); if ((j - kh) % 8 === 0) path.push([mm(x), mm(y)]); }
  path.push([mm(f[kE][0]), mm(f[kE][1])]); const aEnd = Math.atan2(f[kE][1] - hy, f[kE][0] - hx);
  const ob = r.events.find(e => e.type === 'cushion' && e.i === 1); const ok = f[Math.min(f.length - 1, Math.round(hit.t * hz) + 8)];
  const obA = Math.atan2(ok[9] - f[kh][9], ok[8] - f[kh][8]);
  out.rows.push({ d, t: tn, b, p, hit: true, h: [mm(hx), mm(hy)], o0: [mm(OX), mm(OY)], a1: deg(a10 ?? aEnd), a: deg(a40 ?? aEnd), sep: deg((a40 ?? aEnd) - obA), obA: deg(obA), c: c ? { side: c.side, x: mm(f[kE][0]), y: mm(f[kE][1]) } : null, path });
}
require('fs').writeFileSync(__dirname + '/거리분리각_결과.json', JSON.stringify(out));
for (const tn of ['1/2']) for (const b of TIP) for (const p of PW) console.log(tn, 'b' + b, 'p' + p, out.rows.filter(r => r.t === tn && r.b === b && r.p === p).map(r => r.d + ':' + (r.hit ? r.a + '/' + r.sep : 'x')).join(' '));
console.log(require('fs').statSync(__dirname + '/거리분리각_결과.json').size);
