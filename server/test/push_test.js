// 개발용: 서버의 웹 푸시 서명(ES256)이 표준대로 맞는지 Node 암호 모듈로 검증 + 차례 알림 흐름
const { makeGAS } = require('./gas_mock'), nc = require('crypto');
const g = makeGAS('<p/>'), q = p => JSON.parse(g.doGet({ parameter: p }).text);
const key = q({ op: 'vapid' }).key, raw = Buffer.from(key, 'base64url');
console.log('공개키 길이', raw.length, raw[0]);
const jwk = { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') };
const pub = nc.createPublicKey({ key: jwk, format: 'jwk' });
console.log('구독', q({ op: 'sub', who: '1', sub: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc' }) }), q({ op: 'sub', who: '2', sub: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/kim' }) }));
const pl = [{ name: '이디렉', target: 5 }, { name: '박도령', target: 5 }, { name: '김피디', target: 5 }], t0 = Date.now();
g.api({ op: 'post', type: 'match', d: { id: 'mPUSH1', name: '알림 시험', mode: 'three', t: t0, players: pl } });
const b0 = [{ x: .6, y: .45 }, { x: .6, y: .6 }, { x: 1.8, y: .6 }];
g.api({ op: 'post', type: 'shot', d: { id: 'sP1xxxx', mid: 'mPUSH1', by: 0, t: t0, k: 0, before: b0, shot: {}, sum: { kind: 'no', pts: 0, tag: '실패', name: '제2적구 미스' }, after: b0 } });
console.log('보낸 알림', g.fetches.map(f => f.url));
const f = g.fetches[0], auth = f.o.headers.Authorization, jwt = auth.match(/t=([^,]+)/)[1], [h, b, sg] = jwt.split('.');
const ok = nc.verify('sha256', Buffer.from(h + '.' + b), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sg, 'base64url'));
console.log('서명 검증', ok, JSON.parse(Buffer.from(b, 'base64url')), 'k=', auth.includes('k=' + key));
// 박도령이 접속 중이면 알림 안 보냄
g.api({ op: 'sync', mid: 'mPUSH1', since: 0, pres: { who: 2, s: 'chat' } });
g.api({ op: 'post', type: 'shot', d: { id: 'sP2xxxx', mid: 'mPUSH1', by: 1, t: t0, k: 1, before: b0, shot: {}, sum: { kind: 'no', pts: 0, tag: '실패', name: 'x' }, after: b0 } });
console.log('김피디 접속 중 → 알림 수', g.fetches.length, '(1이어야 함)');
console.log('내 차례 목록', q({ op: 'mine', who: '2' }).matches.map(m => [m.name, m.lastShot]));
g.setPushCode(410); console.log('testpush 410 →', q({ op: 'testpush', who: '1' }), '남은 구독', g.ctx.PropertiesService.getScriptProperties().getProperty('PUSH_1'));
console.log('김피디 비번 없이 구독', q({ op: 'sub', who: '2', sub: '{}' }));
