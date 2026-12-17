const B = require('/home/user/SevenPokerClaude/engine/physics3d.js'), P0 = Object.assign({}, B.DEFAULTS, { noMiscue: true }), R = P0.R, L = P0.L, W = P0.W, DL = L / 8;
const cs = p => 0.35 + 7.65 * Math.pow(p, 1.6), mm = v => Math.round(v * 1000);
const CX = 0.45, CY = W / 2, OX = 1.05;
const out = { L: mm(L), W: mm(W), R: mm(R), cue: [mm(CX), mm(CY)], rows: [] };
for (let t = 1; t <= 16; t++) for (const pct of [30, 50, 70]) {
  const th = t / 16, OY = CY - 2 * R * (1 - th) - 1e-6; // 1적구를 아래로: 수구 위쪽이 맞음 → 1적구 아래로, 수구 위로
  const r = B.simulate(P0, [B.makeBall('w', CX, CY, P0), B.makeBall('y', OX, OY, P0), B.makeBall('r', 2.35, 1.12, P0)], { phi: 0, V: cs(pct / 100), a: 0, b: 0, elev: 5 * Math.PI / 180, stroke: 'normal', roll: .5 });
  const f = r.frames, hz = r.params.recordHz, k = e => Math.min(f.length - 1, Math.round(e.t * hz));
  const hit = r.events.find(e => e.type === 'ball' && (e.i === 0 || e.j === 0));
  const path = (bi) => { const c = r.events.find(e => e.type === 'cushion' && e.i === bi && (!hit || e.t > hit.t)); const kE = c ? k(c) : f.length - 1, s = hit ? (bi === 0 ? 0 : k(hit)) : 0, p = [];
    for (let j = s; j <= kE; j += 3) p.push([mm(f[j][bi * 8]), mm(f[j][bi * 8 + 1])]); p.push([mm(f[kE][bi * 8]), mm(f[kE][bi * 8 + 1])]); return { p, c: c ? { side: c.side, x: mm(f[kE][bi * 8]), y: mm(f[kE][bi * 8 + 1]) } : null }; };
  const cu = path(0), ob = path(1);
  out.rows.push({ t, p: pct, obj0: [mm(OX), mm(OY)], cue: cu.p, cueC: cu.c, ob: ob.p, obC: ob.c });
}
require('fs').writeFileSync('thick.json', JSON.stringify(out));
for (const pct of [30, 50, 70]) console.log(pct, out.rows.filter(r => r.p === pct).map(r => r.t + ':' + (r.cueC ? r.cueC.side + '@' + (r.cueC.side >= 2 ? (r.cueC.x / 306).toFixed(1) : (r.cueC.y / 306).toFixed(1)) : 'st') + '/' + (r.obC ? r.obC.side + '@' + (r.obC.side >= 2 ? (r.obC.x / 306).toFixed(1) : (r.obC.y / 306).toFixed(1)) : 'st')).join(' '));
console.log(require('fs').statSync('thick.json').size);
