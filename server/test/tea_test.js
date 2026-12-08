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
G.hack(mid, x => { x.cups = [1, 0, 0]; }); eq(tea('cassia').reason, 'locked', 'v1.13 잠금: 이용권 있어도 주문 불가'); G.hack(mid, x => { x.cups = [0, 0, 0]; });
G.ctx.TEA_LOCK_ = false;   // 아래는 잠금 풀었을 때의 규칙 검사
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
// v1.12(c1): 다방커피는 1회차에만 주문 · 1회차 실패하면 해제(2회차 일반) / v1.11(g2) 기록은 인삼즙 2회차까지 유지
const mid5 = 'mTEA5'; G.api({ op: 'post', type: 'match', d: { id: mid5, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } }); G.hack(mid5, x => { x.cups = [3, 3, 3]; x.scores = [10, 5, 5]; });
const m5 = () => G.api({ op: 'list' }).matches.find(x => x.id === mid5); let k5 = 0;
const t5 = (kind, f = { c1: 1 }) => G.api({ op: 'post', type: 'tea', d: Object.assign({ id: 'tG' + (n++) + 'xx', mid: mid5, by: m5().turn, k: k5, t: 3, kind, ex: 1 }, f) });
const s5 = (ok, pts, f = {}) => { const r = G.api({ op: 'post', type: 'shot', d: Object.assign({ id: 'sG' + (n++) + 'xx', mid: mid5, by: m5().turn, t: 2, k: k5, chance: m5().chance, cv: 1, full2: 1, cc: 1, tn: 1, sum: { kind: ok ? 'ok' : 'no', pts: ok ? pts : 0 } }, f) }); if (r.ok) k5++; return r; };
eq(t5('ginseng').ok, true, '인삼즙 주문'); s5(false); eq([m5().chance, m5().tea], [2, null], '1회차 실패 → 해제, 2회차 일반');
eq(t5('cassia').reason, 'chance2', '2회차엔 결명자차도 주문 불가'); eq(t5('orbit').reason, 'chance2', '2회차엔 둥글레차도 불가');
s5(true, 3); eq(m5().scores, [13, 5, 5], '2회차 득점은 그냥 3점');
eq(t5('orbit').ok, true, '1회차 둥글레차'); s5(true, 1); eq(m5().scores[0], 16, '1회차 득점 ×3'); eq(m5().tea, null, '효과 끝');
// 이용권 2장: 1회차 다방커피 실패 → 2회차 일반으로 득점 → 다음 샷 1회차에 남은 1장으로 다시 주문
G.hack(mid5, x => { x.cups[x.turn] = 2; }); const tb = m5().turn;
eq(t5('cassia').ok, true, '2장 중 1장 주문'); s5(false); eq([m5().chance, m5().tea, m5().cups[tb]], [2, null, 1], '1회차 실패 → 해제, 1장 남음');
eq(t5('orbit').reason, 'chance2', '2회차엔 일반 모드로만'); s5(true, 1); eq([m5().turn, m5().chance], [tb, 1], '2회차 득점 → 다음 샷 다시 1회차');
eq(t5('orbit').ok, true, '이어지는 1회차에 남은 1장으로 다시 주문'); eq(m5().cups[tb], 0, '이용권 0장'); s5(false); s5(false);
eq(t5('ginseng', { g2: 1 }).ok, true, 'v1.11 기록 인삼즙'); s5(false, 0, { g2: 1 }); eq(m5().tea && m5().tea.kind, 'ginseng', 'v1.11(g2) 기록은 2회차까지 유지 (옛 기록 재생 그대로)');
// 예전 경기: cz 없이 이용권이 남아 있는 경기 → sync 하면 cupzero 한 줄 + 0장
const mid2 = 'mTEA2'; G.api({ op: 'post', type: 'match', d: { id: mid2, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } });
G.hack && G.hack(mid2, x => { delete x.cz; x.cups = [2, 1, 0]; });
const m2 = () => G.api({ op: 'list' }).matches.find(x => x.id === mid2);
if (G.hack) { eq(m2().cups, [2, 1, 0], '예전 경기 이용권 그대로(보정 전)'); const r = G.api({ op: 'sync', mid: mid2, since: 0 }); eq(r.events.map(e => e.type), ['match', 'cupzero'], 'sync → cupzero 한 줄');
  eq(m2().cups, [0, 0, 0], '세 사람 모두 0장'); const r2 = G.api({ op: 'sync', mid: mid2, since: 0 }); eq(r2.events.length, 2, '두 번째 sync 엔 다시 안 넣음'); }
else console.log('SKIP gas_mock 에 hack 없음');
// v1.46/v1.49(p2): 결명자차 ×2 · 둥글레차 일괄 5점 · 인삼즙 그대로 — 점수 혜택은 한 경기에 1번만 (그 뒤엔 일반 점수)
{ let mi = 0; const fresh = () => { const id = 'mTEA6' + (mi++); G.api({ op: 'post', type: 'match', d: { id, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } }); G.hack(id, x => { x.cups = [9, 9, 9]; x.scores = [10, 10, 10]; });
    const M = () => G.api({ op: 'list' }).matches.find(x => x.id === id); let kk = 0;
    return { M, tea: (kind, p3) => G.api({ op: 'post', type: 'tea', d: Object.assign({ id: 'tP' + (n++) + 'xx', mid: id, by: M().turn, k: kk, t: 3, kind, ex: 1, c1: 1, p2: 1 }, p3 ? { p3: 1 } : {}) }),
      shot: (ok, pts) => { const r = G.api({ op: 'post', type: 'shot', d: { id: 'sP' + (n++) + 'xx', mid: id, by: M().turn, t: 2, k: kk, chance: M().chance, cv: 1, full2: 1, cc: 1, tn: 1, sum: { kind: ok ? 'ok' : 'no', pts: ok ? pts : 0 } } }); if (r.ok) kk++; return r; } }; };
  const gain = (g, kind, pts, p3) => { const by = g.M().turn, s0 = g.M().scores.slice(); if (kind) eq(g.tea(kind, p3).ok, true, kind + ' 주문'); g.shot(true, pts); return g.M().scores.map((v, i) => v - s0[i])[by]; };
  let g = fresh(); eq(gain(g, 'cassia', 3), 6, 'p2 결명자차 3점 ×2 = 6'); eq(gain(g, 'cassia', 3), 3, '혜택 받은 뒤 결명자차 → 일반 3점'); eq(g.M().cups[0], 7, '이용권은 그대로 쓰임 (9→7)');
  eq(gain(g, 'orbit', 1), 1, '혜택 받은 뒤 둥글레차 → 일반 1점');
  g = fresh(); eq(gain(g, 'orbit', 1), 5, 'p2 둥글레차 1점짜리도 일괄 5'); g = fresh(); eq(gain(g, 'orbit', 3), 5, 'p2 둥글레차 3점짜리도 일괄 5');
  g = fresh(); eq(gain(g, 'cassia', 1), 2, 'p2 결명자차 1점 ×2 = 2');
  g = fresh(); eq(gain(g, 'ginseng', 1), 1, '인삼즙 1점짜리 → 혜택 없음 (혜택 안 쓴 걸로)'); eq(gain(g, 'ginseng', 2), 8, '그다음 인삼즙 2점 + 6 (혜택 이때 사용)');
  { const s0 = g.M().scores.slice(); g.tea('ginseng'); g.shot(true, 3); eq(g.M().scores.map((v, i) => v - s0[i]), [3, 0, 0], '혜택 받은 뒤 인삼즙 → 빼앗기 없이 일반 3점'); }
  g = fresh(); g.tea('cassia'); g.shot(false, 0); eq(gain(g, null, 2), 2, '결명자차 실패 → 혜택 안 씀'); eq(gain(g, 'cassia', 2), 4, '다음 결명자차 득점 ×2 (아직 혜택 남음)'); }
// v1.66(p3): 결명자차 득점하면 몇 점짜리든 일괄 4점 (p3 없는 예전 주문은 ×2 그대로)
{ let mj = 0; const fr = () => { const id = 'mTEA7' + (mj++); G.api({ op: 'post', type: 'match', d: { id, t: 1, mode: 'three', players: P, rules: 2, order: [0, 1, 2] } }); G.hack(id, x => { x.cups = [9, 9, 9]; x.scores = [10, 10, 10]; });
    const M = () => G.api({ op: 'list' }).matches.find(x => x.id === id); let kk = 0;
    const tea = kind => G.api({ op: 'post', type: 'tea', d: { id: 'tQ' + (n++) + 'xx', mid: id, by: M().turn, k: kk, t: 3, kind, ex: 1, c1: 1, p2: 1, p3: 1 } });
    const shot = (ok, pts) => { const r = G.api({ op: 'post', type: 'shot', d: { id: 'sQ' + (n++) + 'xx', mid: id, by: M().turn, t: 2, k: kk, chance: M().chance, cv: 1, full2: 1, cc: 1, tn: 1, sum: { kind: ok ? 'ok' : 'no', pts: ok ? pts : 0 } } }); if (r.ok) kk++; return r; };
    return (kind, pts) => { const by = M().turn, s0 = M().scores.slice(); if (kind) eq(tea(kind).ok, true, kind + ' 주문(p3)'); shot(true, pts); return M().scores[by] - s0[by]; }; };
  let g = fr(); eq(g('cassia', 1), 4, 'p3 결명자차 1점짜리 → 4'); eq(g('cassia', 3), 3, '혜택 뒤엔 일반 3점');
  g = fr(); eq(g('cassia', 3), 4, 'p3 결명자차 3점짜리 → 4');
  g = fr(); eq(g('orbit', 2), 5, 'p3 둥글레차 그대로 5'); g = fr(); eq(g('ginseng', 2), 8, 'p3 인삼즙 그대로 2+6'); }
console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
