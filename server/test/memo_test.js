// v3.13 아카이브 말풍선: memoSet → hofAll 에 memo 포함, 빈 글 = 지움
const { makeGAS } = require('./gas_mock'); const g = makeGAS('<p/>');
const q = p => JSON.parse(g.doGet({ parameter: p }).text);
console.log('저장', JSON.stringify(q({ op: 'memoSet', x: '1', t: '  오늘은 내가 이긴다!  ', who: '2' }).memo));
console.log('hofAll memo', JSON.stringify(q({ op: 'hofAll' }).memo['1'].t));
console.log('잘못된 x', JSON.stringify(q({ op: 'memoSet', x: '7', t: 'a' })));
console.log('길이 제한', q({ op: 'memoSet', x: '0', t: 'ㅋ'.repeat(200) }).memo['0'].t.length);
console.log('지움', JSON.stringify(q({ op: 'memoSet', x: '1', t: '' }).memo));
