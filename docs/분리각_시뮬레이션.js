const B = require('/home/user/SevenPokerClaude/engine/physics3d.js'), P0 = Object.assign({}, B.DEFAULTS, { noMiscue: true }), R = P0.R;
const cs = p => 0.35 + 7.65 * Math.pow(p, 1.6), D = [0, 0.1, 0.2, 0.3, 0.5, 0.7];
const out = { meta: { R, gap: 0.8, D, strokes: P0.strokes, dt: P0.dt }, rows: [] };
for (const stroke of ['snap', 'normal', 'push']) for (let pct = 7.5; pct <= 100.001; pct += 2.5) {
  const V = cs(pct / 100), cx = 0.3, cy = 0.95, ox = cx + 0.8, oy = cy + R;
  const r = B.simulate(P0, [B.makeBall('w', cx, cy, P0), B.makeBall('o', ox, oy, P0), B.makeBall('r', 2.35, 1.15, P0)], { phi: 0, V, a: 0, b: 0, elev: 5 * Math.PI / 180, stroke, roll: .5 });
  const e = r.events.find(x => x.type === 'ball' && (x.i === 0 || x.j === 0)); if (!e) continue;
  const hz = r.params.recordHz, f = r.frames, k0 = Math.ceil(e.t * hz) + 1;
  const c1 = r.events.find(x => x.type === 'cushion' && x.i === 0 && x.t > e.t), kc = c1 ? Math.floor(c1.t * hz) - 2 : f.length;
  const pts = []; let dist = 0; for (let k = k0; k < kc; k++) { if (k > k0) dist += Math.hypot(f[k][0] - f[k - 1][0], f[k][1] - f[k - 1][1]); pts.push([dist, f[k][0], f[k][1]]); }
  const dirAt = d => { const a = pts.find(q => q[0] >= d), b = pts.find(q => q[0] >= d + 0.03); return a && b ? -Math.atan2(b[2] - a[2], b[1] - a[1]) * 180 / Math.PI : null; };
  const o1 = Math.ceil(e.t * hz) + 1, o2 = o1 + 4, objDir = -Math.atan2(f[o2][9] - f[o1][9], f[o2][8] - f[o1][8]) * 180 / Math.PI;
  const path = pts.filter((q, i) => q[0] <= 0.8 && i % 3 === 0).map(q => [+(q[1] - pts[0][1]).toFixed(4), +(-(q[2] - pts[0][2])).toFixed(4)]);
  out.rows.push({ stroke, pct, V: +V.toFixed(3), vHit: +e.speed.toFixed(3), ang: D.map(d => { const a = dirAt(d); return a == null ? null : +a.toFixed(2); }), travel: +dist.toFixed(3), cush: !!c1, obj: +objDir.toFixed(2), path });
}
require('fs').writeFileSync(process.argv[2] || 'data.json', JSON.stringify(out));
for (const s of ['snap', 'normal', 'push']) { const rs = out.rows.filter(x => x.stroke === s); console.log(s, rs.length, 'nulls', rs.filter(x => x.ang.includes(null)).map(x => x.pct).join(','), 'obj', Math.min(...rs.map(x => x.obj)).toFixed(1), Math.max(...rs.map(x => x.obj)).toFixed(1)); }
