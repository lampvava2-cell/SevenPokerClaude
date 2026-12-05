// 개발용: 당구엔진 시뮬레이터 튜닝버전 저장·목록·삭제 (doGet op=tuneSave/tunes/tuneDel)
const { makeGAS } = require('./gas_mock'); const G = makeGAS(''); G.setup();
const call = p => JSON.parse(G.doGet({ parameter: p }).text);
console.log('빈 목록', call({ op: 'tunes' }));
const s1 = call({ op: 'tuneSave', who: '1', name: '쿠션 살아있는 버전', memo: '쿠션 반발↑', params: JSON.stringify({ eCushion: 0.9, 'strokes.push.roll': 0.3, bad: 'x', 'x;y': 1 }) });
const s2 = call({ op: 'tuneSave', who: '2', name: '무거운 대', params: JSON.stringify({ muR: 0.012 }) });
console.log('저장', s1.ok, s2.ok, '이름없음', call({ op: 'tuneSave', who: '0', name: ' ', params: '{}' }).reason, '사람틀림', call({ op: 'tuneSave', who: '5', name: 'a', params: '{}' }).reason);
const l = call({ op: 'tunes' }); console.log('목록', l.tunes.map(t => [t.name, t.by, Object.keys(t.params).join(',')]));
console.log('삭제', call({ op: 'tuneDel', id: s1.id }).ok, '남은', call({ op: 'tunes' }).tunes.map(t => t.name));
