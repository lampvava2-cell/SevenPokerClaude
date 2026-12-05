// 개발용: 다방커피(멀티) — 주문 조건 / 이용권 1장 소모 / 1샷 득점 ×3(초크와 겹침) / 진행 중 예전 경기는 이용권 0장으로 (cupzero 한 번)
const { makeGAS } = require('./gas_mock'); const G = makeGAS(''); G.setup();
const P = [{ name: 'a', target: 99 }, { name: 'b', target: 99 }, { name: 'c', target: 99 }], mid = 'mTEA1';
G.hack = (id, fn) => { const f = G.ctx.findMatch_(id); fn(f.m); G.ctx.saveMatch_(f); const C = G.ctx.CacheService.getScriptCache(); C.remove('CZ_' + id); C.remove('LIST'); };
let fail = 0; const eq = (a, b, s) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fail++; console.log(ok ? 'OK  ' : 'FAIL', s, JSON.stringify(a)); };
G.api({ op: 'post', type: 'match', d: { id: mid, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } });
const m = () => G.api({ op: 'list' }).matches.find(x => x.id === mid); let k = 0, n = 0;
const shot = (ok, pts = 2) => { const r = G.api({ op: 'post', type: 'shot', d: { id: 'sTEA' + (n++) + 'xx', mid, by: m().turn, t: 2, k, chance: m().chance, cv: 1, full2: 1, cc: 1, sum: { kind: ok ? 'ok' : 'no', pts: ok ? pts : 0 } } }); if (r.ok) k++; return r; };
const tea = (kind, by) => G.api({ op: 'post', type: 'tea', d: { id: 'tTEA' + (n++) + 'xx', mid, by: by == null ? m().turn : by, k, t: 3, kind } });
const chalk = () => G.api({ op: 'post', type: 'chalk', d: { id: 'cTEA' + (n++) + 'xx', mid, by: m().turn, k, t: 3 } });
eq(m().cz, 1, '새 경기는 cz 표시');
eq(tea('cassia').reason, 'none', '이용권 없으면 주문 불가');
// 초크 턴 2득점 → 이용권 1장
chalk(); shot(true); shot(true); eq(m().cups[0], 1, '초크 2득점 → 이용권 1');
eq(tea('cassia', 1).reason, 'turn', '내 차례 아니면 불가');
eq(tea('ramen').reason, 'kind', '없는 메뉴');
eq(tea('orbit').ok, true, '둥글레차 주문'); eq(m().cups[0], 0, '이용권 1장 소모');
eq(tea('cassia').reason, 'already', '한 번에 하나만');
const s0 = m().scores[0]; shot(true, 2); eq(m().scores[0] - s0, 9, '초크 턴 + 둥글레차: 2 × 1.5 × 3 = 9');
const s1 = m().scores[0]; shot(true, 2); eq(m().scores[0] - s1, 3, '다음 샷은 효과 끝 (초크만 ×1.5)');
eq(m().tea, null, 'tea 비워짐');
// 인삼즙: 2·3점짜리 득점이면 +6, 상대 둘 −3씩(0 아래로 안 감) / 1점짜리면 효과 없음
const P3 = () => m().scores.slice();
shot(false); shot(false); while (m().turn !== 0) { shot(false); shot(false); }
G.hack(mid, x => { x.cups = [2, 0, 0]; x.scores = [10, 5, 1]; });
eq(tea('ginseng').ok, true, '인삼즙 주문'); shot(true, 2); eq(P3(), [10 + 2 + 6, 2, 0], '2점짜리 득점: 나 +2+6, 상대 5→2, 1→0');
eq(tea('ginseng').ok, true, '인삼즙 또 주문'); shot(true, 1); eq(P3(), [19, 2, 0], '1점짜리 득점: 그냥 +1');
// v1.09: 초크·다방커피 동시 불가(ex) / 다방커피 샷 점수는 초크 충전 안 함(tn) / 4구 인삼즙 불가
G.hack(mid, x => { x.cups = [3, 3, 3]; });
const teaX = kind => G.api({ op: 'post', type: 'tea', d: { id: 'tX' + (n++) + 'xx', mid, by: m().turn, k, t: 3, kind, ex: 1 } });
const chalkX = () => G.api({ op: 'post', type: 'chalk', d: { id: 'cX' + (n++) + 'xx', mid, by: m().turn, k, t: 3, ex: 1 } });
shot(false); shot(false); while (m().chance !== 1) shot(false);
G.hack(mid, x => { x.chalks = [5, 5, 5]; });
eq(chalkX().ok, true, '초크 바름'); eq(teaX('cassia').reason, 'chalk', '초크 모드엔 다방커피 불가');
shot(false); shot(false);
eq(teaX('cassia').ok, true, '다음 사람 다방커피'); eq(chalkX().reason, 'tea', '다방커피 마신 샷엔 초크 불가');
const by = m().turn, ch0 = m().chalks[by];
G.api({ op: 'post', type: 'shot', d: { id: 'sX' + (n++) + 'xx', mid, by, t: 2, k: k++, chance: m().chance, cv: 1, full2: 1, cc: 1, tn: 1, sum: { kind: 'ok', pts: 3 } } });
eq(m().chalks[by], ch0, '결명자차 3점×3=9점 내도 초크 충전 없음');
const mid4 = 'mTEA4'; G.api({ op: 'post', type: 'match', d: { id: mid4, t: 1, mode: 'four', players: P, rules: 2, order: [0, 1, 2] } }); G.hack(mid4, x => { x.cups = [1, 1, 1]; });
eq(G.api({ op: 'post', type: 'tea', d: { id: 'tF1xx', mid: mid4, by: 0, k: 0, t: 3, kind: 'ginseng', ex: 1 } }).reason, 'four', '4구 인삼즙 불가');
eq(G.api({ op: 'post', type: 'tea', d: { id: 'tF2xx', mid: mid4, by: 0, k: 0, t: 3, kind: 'cassia', ex: 1 } }).reason, 'four', '4구 결명자차 불가');
eq(G.api({ op: 'post', type: 'chalk', d: { id: 'cF1xx', mid: mid4, by: 0, k: 0, t: 3, ex: 1 } }).reason, 'four', '4구 초크 불가');
// v1.11(g2): 인삼즙은 샷 기회 2번 — 1회차 실패해도 2회차까지 유지 / 2회차엔 주문 불가 / 옛 기록(g2 없음)은 1샷
const mid5 = 'mTEA5'; G.api({ op: 'post', type: 'match', d: { id: mid5, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } }); G.hack(mid5, x => { x.cups = [3, 3, 3]; x.scores = [10, 5, 5]; });
const m5 = () => G.api({ op: 'list' }).matches.find(x => x.id === mid5); let k5 = 0;
const t5 = (kind, g2 = 1) => G.api({ op: 'post', type: 'tea', d: { id: 'tG' + (n++) + 'xx', mid: mid5, by: m5().turn, k: k5, t: 3, kind, ex: 1, g2 } });
const s5 = (ok, pts, g2 = 1) => { const r = G.api({ op: 'post', type: 'shot', d: { id: 'sG' + (n++) + 'xx', mid: mid5, by: m5().turn, t: 2, k: k5, chance: m5().chance, cv: 1, full2: 1, cc: 1, tn: 1, g2, sum: { kind: ok ? 'ok' : 'no', pts: ok ? pts : 0 } } }); if (r.ok) k5++; return r; };
eq(t5('ginseng').ok, true, 'g2 인삼즙 주문'); s5(false); eq([m5().chance, m5().tea && m5().tea.kind], [2, 'ginseng'], '1회차 실패 → 2회차까지 인삼즙 유지');
s5(true, 3); eq(m5().scores, [10 + 3 + 6, 2, 2], '2회차 3점짜리 득점 → +6 빼앗기'); eq(m5().tea, null, '득점 뒤 효과 끝');
s5(false); eq(t5('ginseng').reason, 'chance2', '2회차엔 인삼즙 주문 불가'); eq(t5('cassia').ok, true, '2회차 결명자차는 가능');
s5(false); eq(m5().turn, 1, '턴 넘어감');
eq(t5('ginseng').ok, true, '다음 사람 인삼즙'); s5(false); s5(false); eq([m5().tea, m5().turn], [null, 2], '2회차까지 실패 → 효과 끝, 턴 넘어감');
eq(t5('ginseng', 0).ok, true, '옛 방식(g2 없음) 인삼즙'); s5(false, 0, 0); eq(m5().tea, null, '옛 기록은 1샷만');
// 예전 경기: cz 없이 이용권이 남아 있는 경기 → sync 하면 cupzero 한 줄 + 0장
const mid2 = 'mTEA2'; G.api({ op: 'post', type: 'match', d: { id: mid2, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } });
G.hack && G.hack(mid2, x => { delete x.cz; x.cups = [2, 1, 0]; });
const m2 = () => G.api({ op: 'list' }).matches.find(x => x.id === mid2);
if (G.hack) { eq(m2().cups, [2, 1, 0], '예전 경기 이용권 그대로(보정 전)'); const r = G.api({ op: 'sync', mid: mid2, since: 0 }); eq(r.events.map(e => e.type), ['match', 'cupzero'], 'sync → cupzero 한 줄');
  eq(m2().cups, [0, 0, 0], '세 사람 모두 0장'); const r2 = G.api({ op: 'sync', mid: mid2, since: 0 }); eq(r2.events.length, 2, '두 번째 sync 엔 다시 안 넣음'); }
else console.log('SKIP gas_mock 에 hack 없음');
console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
