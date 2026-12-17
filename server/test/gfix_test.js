// 개발용: v2.69 샷 고유번호 한 번 정리 — 예전 순번(고유번호 없는) 샷 개수만큼 고유번호를 밀어 이어지게
const { makeGAS } = require('./gas_mock');
const G = makeGAS(''); G.setup();
const P = [{ name: 'a', target: 99 }, { name: 'b', target: 99 }, { name: 'c', target: 99 }];
const mk = id => G.api({ op: 'post', type: 'match', d: { id, t: 1, mode: '3c', players: P, rules: 1, order: [0, 1, 2] } });
const shot = (mid, n, k) => G.api({ op: 'post', type: 'shot', d: { id: mid + 's' + n + 'xx', mid, by: k % 3, t: 2 + n, k, chance: 1, sum: { kind: 'miss', pts: 0 } } });
mk('mAAAA'); for (let k = 0; k < 5; k++) shot('mAAAA', k, k);
mk('mBBBB'); for (let k = 0; k < 2; k++) shot('mBBBB', k, k);
const ss = Object.values(G.sheets)[0], L = ss.getSheetByName('matches'), Pr = G.ctx.PropertiesService.getScriptProperties();
// 예전 서버 상태 흉내: A 의 앞 3샷은 고유번호 없음, 뒤 2샷이 #1 #2, B 는 #3 #4, 카운터 4
const setG = (mid, f) => { for (const r of ss.getSheetByName('m_' + mid).rows) if (r[2] === 'shot') { const d = JSON.parse(r[3]); f(d); r[3] = JSON.stringify(d); } };
setG('mAAAA', d => { if (d.k < 3) delete d.g; else d.g = d.k - 2; }); setG('mBBBB', d => { d.g = d.k + 3; });
const setM = (mid, o) => { const row = L.rows.findIndex(r => r[0] === mid); const m = JSON.parse(L.rows[row][1]); Object.assign(m, o); L.rows[row][1] = JSON.stringify(m); };
setM('mAAAA', { gFirst: 1, gLast: 2, lastShot: { by: 1, no: 2 } }); setM('mBBBB', { gFirst: 3, gLast: 4, lastShot: { by: 1, no: 4 } });
Pr.setProperty('SHOT_G', '4'); Pr.deleteProperty('GFIX1'); G.ctx.CacheService.getScriptCache().remove('LIST');
const lst = G.api({ op: 'list' }).matches, A = lst.find(m => m.id === 'mAAAA'), B = lst.find(m => m.id === 'mBBBB');
const gs = mid => ss.getSheetByName('m_' + mid).rows.filter(r => r[2] === 'shot').map(r => JSON.parse(r[3]).g);
console.log('A 샷 g', gs('mAAAA'), '(없음3, 4, 5 이어야)', 'gFirst/Last', A.gFirst, A.gLast, 'lastShot', A.lastShot.no);
console.log('B 샷 g', gs('mBBBB'), '(6, 7)', B.gFirst, B.gLast, B.lastShot.no, '카운터', Pr.getProperty('SHOT_G'), '(7)', 'GFIX1', Pr.getProperty('GFIX1'));
G.api({ op: 'list' }); console.log('두 번째 호출 뒤에도', gs('mBBBB'), Pr.getProperty('SHOT_G'));
shot('mBBBB', 2, 2); console.log('새 샷', gs('mBBBB'), '(6,7,8)');
const sg = G.ctx.shotGet_ || (typeof shotGet_ !== 'undefined' && shotGet_); if (sg) { const a = sg('mAAAA', 4), b = sg('mAAAA', 2); console.log('분석기 #4 → k', a.shot && a.shot.k, '(3)', '#2(예전 순번) → k', b.shot && b.shot.k, '(1)'); } else console.log(Object.keys(a=require('vm')) && 'no shotGet');
