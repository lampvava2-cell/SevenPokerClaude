// 개발용: 초크 규칙 — 1회차에만 사용 / 1회차 실패 → 2회차도 초크 / 2회차 실패 → 해제 / 득점하면 다음 1회차도 초크 유지
const { makeGAS } = require('./gas_mock'); const G = makeGAS(''); G.setup();
const P = [{ name: 'a', target: 30 }, { name: 'b', target: 30 }, { name: 'c', target: 30 }], mid = 'mCHK1';
G.api({ op: 'post', type: 'match', d: { id: mid, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } });
const m = () => G.api({ op: 'list' }).matches.find(x => x.id === mid); let k = 0, n = 0;
const shot = ok => { const r = G.api({ op: 'post', type: 'shot', d: { id: 'sCHK' + (n++) + 'xx', mid, by: m().turn, t: 2, k, chance: m().chance, cv: 1, full2: 1, sum: { kind: ok ? 'ok' : 'no', pts: ok ? 2 : 0 } } }); if (r.ok) k++; return r; };
const chalk = () => G.api({ op: 'post', type: 'chalk', d: { id: 'cCHK' + (n++) + 'xx', mid, by: m().turn, k, t: 3 } });
const show = s => { const x = m(); console.log(s.padEnd(26), '차례', x.turn, '회차', x.chance, '초크', x.boost, '점수', x.scores[0]); };
show('시작'); console.log('초크 사용(1회차):', chalk()); show('초크 ON');
shot(false); show('1회차 실패');
console.log('2회차에 초크 또 쓰기:', chalk().reason);
shot(true); show('2회차 득점(2점×1.5)');
shot(true); show('다음 1회차 득점');
shot(false); show('1회차 실패');
shot(false); show('2회차 실패 → 해제·턴 넘김');
