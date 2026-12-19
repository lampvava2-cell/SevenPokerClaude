// v2.98 우승 상금 소급: hof 탭 1만원 → 5천원 (한 번만), 누적 상금·아카이브 값 확인
const { makeGAS } = require('./gas_mock'); const g = makeGAS('<p/>');
g.doGet({ parameter: { op: 'list' } }); g.P.PRZMIG && delete g.P.PRZMIG;   // 다른 이전 작업 끝난 상태에서 시작
const sh = g.ctx.ss_().insertSheet('hof'); sh.appendRow(['회차', '경기ID', '종목', '경기 이름', '우승', '시작', '종료', '기간(일)', '상품', '기록한 때']);
sh.appendRow([1, 'mA', 'three', '첫 경기', '이디렉', new Date(), new Date(), 3, '청년회 모임 비용 엔분의 일에서 1만원 공제 쿠폰', new Date()]);
sh.appendRow([2, 'mB', 'three', '둘째', '김피디', new Date(), new Date(), 2, '청년회 모임 비용 엔분의 일에서 5천원 공제 쿠폰', new Date()]);
sh.appendRow([1, 'mC', 'four', '숫자', '박도령', new Date(), new Date(), 1, 10000, new Date()]);
const before = JSON.parse(g.doGet({ parameter: { op: 'prize' } }).text);
console.log('바꾼 뒤 상금', before.prize, '(이디렉 5000, 김피디 5000, 박도령 5000 이어야)', '| PRZMIG', g.P.PRZMIG);
console.log('상품 칸', sh.rows.slice(1).map(r => r[8]));
sh.appendRow([3, 'mD', 'three', '나중', '이디렉', new Date(), new Date(), 1, '특별상 1만원', new Date()]);   // 이후 손으로 적은 줄은 다시 안 바꿈
g.doGet({ parameter: { op: 'list' } }); console.log('두 번째 실행 뒤 마지막 줄 그대로', sh.rows[4][8]);
