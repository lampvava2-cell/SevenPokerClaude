const B = require('/home/user/SevenPokerClaude/engine/physics3d.js'), P0 = Object.assign({}, B.DEFAULTS, { noMiscue: true }), R = P0.R, L = P0.L, W = P0.W;
const cs = p => 0.35 + 7.65 * Math.pow(p, 1.6), mm = v => Math.round(v * 1000);
const CX = 0.9, CY = W / 2, OX = 1.35;
const out = { L: mm(L), W: mm(W), R: mm(R), cue: [mm(CX), mm(CY)], obj: [mm(OX), mm(CY)], rows: [] };
for (const stroke of ['snap', 'normal', 'push']) for (let bi = -5; bi <= 5; bi++) for (let pct = 15; pct <= 80; pct += 5) {
  const b = bi / 10; let th = null;
  const P1 = Object.assign({}, P0, { stopFn: (t, ev) => { if (th == null) { const h = ev.find(e => e.type === 'ball'); if (h) th = h.t; } return th != null && t > th + 0.003; } });
  const r1 = B.simulate(P1, [B.makeBall('w', CX, CY, P0), B.makeBall('y', OX, CY, P0)], { phi: 0, V: cs(pct / 100), a: 0, b, elev: 5 * Math.PI / 180, stroke, roll: .5 });
  if (th == null) { out.rows.push({ s: stroke, b: bi * 10, p: pct, hit: false }); continue; }
  const cue = Object.assign({}, r1.balls[0], { still: false });
  const r2 = B.simulate(Object.assign({}, P0, { stopFn: (t, ev) => ev.some(e => e.type === 'cushion') }), [cue], { phi: 0, V: 0, a: 0, b: 0, elev: 0 });
  const f = r2.frames, c = r2.events.find(e => e.type === 'cushion');
  const end = mm(f[f.length - 1][0]), hx = mm(r1.balls[0].x);
  const tr = []; for (let j = 0; j < f.length; j += 4) tr.push(mm(f[j][0])); tr.push(end);
  out.rows.push({ s: stroke, b: bi * 10, p: pct, hit: true, hx, end, cush: c ? c.side : null, t: +r2.duration.toFixed(2) });
}
require('fs').writeFileSync('draw.json', JSON.stringify(out));
const g = (s, b, p) => out.rows.find(r => r.s === s && r.b === b && r.p === p);
for (const s of ['normal', 'snap', 'push']) for (const b of [-50, -40, -20, 0, 20, 40]) console.log(s, b, [15, 20, 30, 40, 50, 60, 80].map(p => { const r = g(s, b, p); return p + ':' + ((r.end - r.hx) / 61.5).toFixed(1) + (r.cush != null ? 'C' + r.cush : ''); }).join(' '));
console.log(require('fs').statSync('draw.json').size);
