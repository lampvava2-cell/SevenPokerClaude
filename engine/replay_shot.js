// 개발용: 실험실의 '샷 데이터 복사' 내용(CAROM_SHOT {...})을 받아 같은 샷을 엔진에서 다시 쳐서 비교
// 사용: node replay_shot.js shot.txt   (파일 내용은 붙여넣은 글 그대로)
const fs = require('fs'), B = require('./physics3d.js');
const raw = fs.readFileSync(process.argv[2] || 0, 'utf8'); const j = JSON.parse(raw.slice(raw.indexOf('{')));
const P = Object.assign({}, B.DEFAULTS, j.params); const ids = j.mode === 'four' ? ['w', 'y', 'r', 'r2'] : ['w', 'o', 'r'];
const balls = j.before.map((b, k) => B.makeBall(ids[k], b.x, b.y, P));
const s = j.shot; const res = B.simulate(P, balls, { phi: s.phiDeg * Math.PI / 180, V: s.V, a: s.a, b: s.b, elev: s.elevDeg * Math.PI / 180, stroke: s.stroke, roll: s.roll });
const names = j.before.map(b => b.ball), rails = ['왼쪽 단쿠션', '오른쪽 단쿠션', '아래 장쿠션', '위 장쿠션'];
console.log(`[${j.app} ${j.mode}] 기록된 판정: ${j.result.verdict}`);
console.log(`샷: 조준 ${s.phiDeg}° (${s.aimDia || '-'}) 힘 ${s.powerPct}% (${s.V}m/s) 당점 a=${s.a} b=${s.b} 기울기 ${s.elevDeg}° ${s.stroke} 미스큐롤 ${s.roll}`);
console.log(`재현: 미스큐 ${res.strike.miscue} (기록 ${j.result.miscue}), 진행 ${res.duration.toFixed(2)}s (기록 ${j.result.duration}s)`);
res.events.filter(e => e.type !== 'land' || e.speed > 0.2).slice(0, 40).forEach(e => console.log(`  ${e.t.toFixed(3)}s ${e.type} ${names[e.i]}${e.j != null ? '↔' + names[e.j] : ''} ${e.side != null ? rails[e.side] : ''} ${e.speed.toFixed(2)}m/s`));
console.log('최종 위치 비교 (재현 / 기록, cm 차이):');
res.balls.forEach((b, k) => { const f = j.result.final[k]; console.log(`  ${names[k]}: (${b.x.toFixed(3)}, ${b.y.toFixed(3)}) / (${f.x}, ${f.y})  차이 ${(Math.hypot(b.x - f.x, b.y - f.y) * 100).toFixed(2)}cm`); });
