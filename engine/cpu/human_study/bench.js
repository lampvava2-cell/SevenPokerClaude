// node bench.js <cpu.js 경로> <성향들 a,b> <조각 k> <조각수 n> [err 덮어쓰기 JSON]
const fs = require('fs'), S = __dirname, [, , cpuP, styles, K, N, ov] = process.argv, CPU = require(cpuP);
CPU.setBase(JSON.parse(fs.readFileSync(S + '/params.json')));
const pos = []; for (const fn of fs.readdirSync(S + '/raw').sort()) { const d = JSON.parse(fs.readFileSync(S + '/raw/' + fn)); if (d.m.mode !== 'three') continue; const s = d.shot, cm = s.cue ? [1, 0, 2] : [0, 1, 2]; pos.push(cm.map(c => [s.before[c].x, s.before[c].y])); }
const o = ov ? JSON.parse(ov) : {}; const res = {};
for (const st of styles.split(',')) { const ch = Object.assign({}, CPU.CHARS[st], o[st] || {}); let ok = 0, n = 0;
  pos.forEach((p, i) => { if (i % +N !== +K) return; for (const sd of [1, 2]) { const d = CPU.decide(p, ch, 500 + i * 13 + sd * 7777); n++; if (d.ok) ok++; } }); res[st] = [ok, n]; }
console.log(JSON.stringify(res));
