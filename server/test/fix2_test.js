// 개발용: v0.78 소급 — 예전에 2회차 득점을 ½로 더한 경기를 sync/목록 때 한 번 보정하는지
const { makeGAS } = require('./gas_mock');
const G = makeGAS(''); G.setup();
const P = [{ name: 'a', target: 10 }, { name: 'b', target: 10 }, { name: 'c', target: 10 }];
const mk = id => G.api({ op: 'post', type: 'match', d: { id, t: 1, mode: '3c', players: P, rules: 2, order: [1, 0, 2] } });
const shot = (mid, n, by, k, ok, pts, chance, extra) => G.api({ op: 'post', type: 'shot', d: Object.assign({ id: mid + 's' + n + 'xx', mid, by, t: 2, k, chance, sum: { kind: ok ? 'ok' : 'miss', pts } }, extra || {}) });
function oldify(mid, minus) {   // 예전 서버가 만든 것처럼: f2 없음, 샷에 full2 없음, 2회차 득점은 ½만 더함
  const ss = Object.values(G.sheets)[0], L = ss.getSheetByName('matches'), row = L.rows.findIndex(r => r[0] === mid);
  const m = JSON.parse(L.rows[row][1]); delete m.f2; m.scores = m.scores.map((v, i) => v - (minus[i] || 0)); L.rows[row][1] = JSON.stringify(m);
  for (const r of ss.getSheetByName('m_' + mid).rows) if (r[2] === 'shot') { const d = JSON.parse(r[3]); delete d.full2; r[3] = JSON.stringify(d); }
  for (const k of Object.keys(G.ctx.CacheService.getScriptCache ? {} : {})) ;
}
mk('mAAAA');
shot('mAAAA', 1, 1, 0, false, 0, 1); shot('mAAAA', 2, 1, 1, true, 1, 2);       // 1이디렉: 1회차 실패 → 2회차 1점
shot('mAAAA', 3, 1, 2, false, 0, 1); shot('mAAAA', 4, 1, 3, false, 0, 2);      // 턴 끝
G.api({ op: 'post', type: 'chalk', d: { id: 'mAAAAc', mid: 'mAAAA', by: 0, k: 4, t: 3 } });
shot('mAAAA', 5, 0, 4, false, 0, 1); shot('mAAAA', 6, 0, 5, true, 2, 2);       // 0: 초크 턴 2회차 2점 → ×1.5 = 3 (½ 아님, 보정 대상 아님)
const s0 = G.api({ op: 'list' }).matches.find(m => m.id === 'mAAAA').scores; console.log('새 규칙 점수', s0, '(1이디렉 1, 0번 3 이어야)');
oldify('mAAAA', [0, 0.5, 0]);
const C = G.ctx.CacheService.getScriptCache(); C.remove('F2_mAAAA'); C.remove('LIST');
G.api({ op: 'sync', mid: 'mAAAA', since: 0 });
const s1 = G.api({ op: 'list' }).matches.find(m => m.id === 'mAAAA'); console.log('보정 후', s1.scores, 'f2', s1.f2, '(1이디렉 1 이어야)');
G.api({ op: 'sync', mid: 'mAAAA', since: 0 }); C.remove('F2_mAAAA'); G.api({ op: 'sync', mid: 'mAAAA', since: 0 });
console.log('두 번 돌려도', G.api({ op: 'list' }).matches.find(m => m.id === 'mAAAA').scores);
mk('mBBBB'); shot('mBBBB', 1, 1, 0, false, 0, 1); shot('mBBBB', 2, 1, 1, true, 3, 2); oldify('mBBBB', [0, 1.5, 0]); C.remove('LIST');
console.log('목록에서 보정', G.api({ op: 'list' }).matches.find(m => m.id === 'mBBBB').scores, '(1이디렉 3 이어야)');
