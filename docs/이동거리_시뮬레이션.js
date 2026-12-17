const B = require('/home/user/SevenPokerClaude/engine/physics3d.js'), P0 = Object.assign({}, B.DEFAULTS, { noMiscue: true }), R = P0.R, L = P0.L, W = P0.W;
const cs = p => 0.35 + 7.65 * Math.pow(p, 1.6);
const out = { L: 2448, W: 1224, R: 31, cue: [300, Math.round((W / 2 + 0.2) * 1000)], rows: [] };
for (const stroke of ['snap', 'normal', 'push']) for (const b of [-30, 0, 30]) for (let pct = 5; pct <= 100; pct += 5) {
  const r = B.simulate(Object.assign({}, P0, { maxTime: 60 }), [B.makeBall('w', 0.3, W / 2 + 0.2, P0)], { phi: Math.atan2(0.2, 1), V: cs(pct / 100), a: 0, b: b / 100, elev: 5 * Math.PI / 180, stroke, roll: .5 });
  const f = r.frames; let d = 0; for (let j = 1; j < f.length; j++) d += Math.hypot(f[j][0] - f[j - 1][0], f[j][1] - f[j - 1][1]);
  let path = null; if (stroke === 'normal' && b === 0) { path = []; for (let j = 0; j < f.length; j += 6) path.push([Math.round(f[j][0] * 1000), Math.round(f[j][1] * 1000)]); const e = f[f.length - 1]; path.push([Math.round(e[0] * 1000), Math.round(e[1] * 1000)]); }
  out.rows.push({ s: stroke, b, p: pct, path, d: Math.round(d * 100) / 100, c: r.events.filter(e => e.type === 'cushion').length, t: +r.duration.toFixed(1) });
}
require('fs').writeFileSync('dist.json', JSON.stringify(out));
for (const s of ['snap', 'normal', 'push']) for (const b of [-30, 0, 30]) console.log(s, b, out.rows.filter(r => r.s === s && r.b === b && r.p % 10 === 0).map(r => r.p + ':' + r.d + 'm/' + r.c).join(' '));
