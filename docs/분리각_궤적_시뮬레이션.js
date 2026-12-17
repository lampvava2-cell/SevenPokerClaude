const B = require('/home/user/SevenPokerClaude/engine/physics3d.js'), P0 = Object.assign({}, B.DEFAULTS, { noMiscue: true }), R = P0.R, L = P0.L, W = P0.W, DL = L / 8;
const cs = p => 0.35 + 7.65 * Math.pow(p, 1.6);
const CX = 0.2, CY = 0.95, OX = CX + 0.55, OY = CY + R;
const out = { L, W, R, cue: [CX, CY], obj: [OX, OY], rows: [] };
for (const stroke of ['snap', 'normal', 'push']) for (let pct = 7.5; pct <= 100.001; pct += 2.5) {
  const V = cs(pct / 100);
  const r = B.simulate(P0, [B.makeBall('w', CX, CY, P0), B.makeBall('o', OX, OY, P0), B.makeBall('r', 2.38, 1.17, P0)], { phi: 0, V, a: 0, b: 0, elev: 5 * Math.PI / 180, stroke, roll: .5 });
  const e = r.events.find(x => x.type === 'ball' && (x.i === 0 || x.j === 0)); if (!e) continue;
  const hz = r.params.recordHz, f = r.frames, k0 = Math.floor(e.t * hz);
  const c1 = r.events.find(x => x.type === 'cushion' && x.i === 0 && x.t > e.t);
  const kEnd = c1 ? Math.min(f.length - 1, Math.ceil(c1.t * hz)) : f.length - 1;
  const path = []; for (let k = 0; k <= kEnd; k += (k < k0 ? 4 : 2)) path.push([+f[k][0].toFixed(4), +f[k][1].toFixed(4)]);
  path.push([+f[kEnd][0].toFixed(4), +f[kEnd][1].toFixed(4)]);
  const obj = []; for (let k = k0; k < Math.min(f.length, k0 + 120); k += 4) obj.push([+f[k][8].toFixed(4), +f[k][9].toFixed(4)]);
  const land = c1 ? { side: c1.side, x: +f[kEnd][0].toFixed(4), y: +f[kEnd][1].toFixed(4) } : null;
  out.rows.push({ s: stroke, p: pct, V: +V.toFixed(2), path, obj, land, stop: c1 ? null : [+f[kEnd][0].toFixed(4), +f[kEnd][1].toFixed(4)] });
}
require('fs').writeFileSync('d3.json', JSON.stringify(out));
for (const s of ['snap', 'normal', 'push']) console.log(s, out.rows.filter(r => r.s === s && r.p % 10 === 0).map(r => r.p + ':' + (r.land ? 'side' + r.land.side + '@' + (r.land.side >= 2 ? (r.land.x / DL).toFixed(2) + 'P' : (r.land.y / DL).toFixed(2) + 'Pshort') : 'stop')).join(' '));
