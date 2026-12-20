// v3.23 '내 차례' 재알림: 첫 알림 뒤 아직 안 쳤으면 1시간마다 다시, 차례 바뀌면 새 시계, 접속 중이면 건너뜀
const { makeGAS } = require('./gas_mock'); const g = makeGAS('<p/>'), q = p => JSON.parse(g.doGet({ parameter: p }).text);
let T = Date.now(); const realNow = Date.now; Date.now = () => T; const C = g.ctx.CacheService.getScriptCache(), tick = () => { C.remove('RMD_CK'); g.ctx.remindTick(); };
q({ op: 'sub', who: '0', sub: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/edi' }) }); q({ op: 'sub', who: '1', sub: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/park' }) });
const pl = [{ name: '이디렉', target: 5 }, { name: '박도령', target: 5 }, { name: '김피디', target: 5 }];
g.api({ op: 'post', type: 'match', d: { id: 'mRMDA1', name: '재알림', mode: 'three', t: T, players: pl } });
g.api({ op: 'post', type: 'match', d: { id: 'mRMDB2', name: '재알림2', mode: 'three', t: T, players: pl } });
const turn = id => g.ctx.findMatch_(id).m.turn, n0 = () => g.fetches.length;
console.log('차례', turn('mRMDA1'), turn('mRMDB2'), '처음 알림 수', n0());
let a = n0(); T += 30 * 60e3; tick(); console.log('30분 뒤 추가 알림', n0() - a, '(0)');
a = n0(); T += 31 * 60e3; tick(); console.log('61분 뒤 추가 알림', n0() - a, '(차례인 사람 수만큼, 같은 사람 두 경기면 1)');
a = n0(); T += 20 * 60e3; tick(); console.log('81분 뒤', n0() - a, '(0)');
a = n0(); T += 45 * 60e3; tick(); console.log('2시간6분 뒤', n0() - a);
// 접속 중이면 건너뜀
const w = turn('mRMDA1'); C.put('P_mRMDA1_' + w, JSON.stringify({ s: 'chat', t: T + 60 * 60e3 + 1000 }));
a = n0(); T += 61 * 60e3; tick(); console.log('접속 중이어도 보냄 →', g.fetches.slice(a).map(f => f.url.split('/').pop()));
console.log('RMD', Object.keys(g.ctx.PropertiesService.getScriptProperties().getProperties()).filter(k => /^RMD_/.test(k)));
// 끝난 경기는 정리
const f = g.ctx.findMatch_('mRMDB2'); f.m.winner = 0; g.ctx.saveMatch_(f); tick(); console.log('mR2 끝난 뒤 RMD', Object.keys(g.ctx.PropertiesService.getScriptProperties().getProperties()).filter(k => /^RMD_/.test(k)));
Date.now = realNow;
// v3.24 같은 차례 안에서 샷을 치면 시계 다시 1시간 (샷을 쳐서 차례가 넘어가면 다음 사람 시계는 그 샷 시각부터)
{ const g2 = makeGAS('<p/>'); let T2 = 1e12; Date.now = () => T2; const C2 = g2.ctx.CacheService.getScriptCache(), tk = () => { C2.remove('RMD_CK'); g2.ctx.remindTick(); };
  g2.doGet({ parameter: { op: 'sub', who: '0', sub: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/e0' }) } }); g2.doGet({ parameter: { op: 'sub', who: '1', sub: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/e1' }) } });
  g2.api({ op: 'post', type: 'match', d: { id: 'mRMDC3', name: 'c', mode: 'three', t: T2, players: pl } }); const b0 = [{ x: .6, y: .45 }, { x: .6, y: .6 }, { x: 1.8, y: .6 }];
  T2 += 50 * 60e3; g2.api({ op: 'post', type: 'shot', d: { id: 'sRc1xxx', mid: 'mRMDC3', by: 0, t: T2, k: 0, before: b0, shot: {}, sum: { kind: 'no', pts: 0, tag: '실패', name: 'x' }, after: b0 } });
  const m = g2.ctx.findMatch_('mRMDC3').m; console.log('1회차 실패 뒤 차례', m.turn, '회차', m.chance);
  let a = g2.fetches.length; T2 += 20 * 60e3; tk(); console.log('첫 알림 70분·샷 20분 뒤 재알림', g2.fetches.length - a, '(0 — 샷 친 뒤 1시간 안 됨)');
  a = g2.fetches.length; T2 += 41 * 60e3; tk(); console.log('샷 61분 뒤', g2.fetches.length - a, '(1)'); Date.now = realNow; }
