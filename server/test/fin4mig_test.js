// 개발용: v2.89 진행 중인 4구 경기를 새 4구 규칙으로 (한 번만) — 지난 점수 그대로, 그 뒤 감점은 0점 아래로, 목표 채우면 마무리 3회
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>'), Pr = g.ctx.PropertiesService.getScriptProperties();
const pl = [{ name: '이디렉', target: 5 }, { name: '박도령', target: 15 }, { name: '김피디', target: 10 }];
const b0 = [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }, { x: 1.2, y: .3 }], sh = { phi: .3, V: 2.5, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 };
let k = 0; const S = (mid, by, sum) => g.api({ op: 'post', type: 'shot', d: { id: 's' + mid + k + 'xx', mid, by, t: Date.now(), k: k++, before: b0, shot: sh, after: b0, sum } });
const ok = { kind: 'ok', pts: 1, tag: '득점 +1', name: '' }, foul = { kind: 'foul', pts: -1, tag: '파울 −1', name: '' }, no = { kind: 'no', pts: 0, tag: '실패', name: '' };
g.api({ op: 'post', type: 'match', d: { id: 'mOLD4AAA', name: '4구나 한판..', mode: 'four', t: Date.now(), players: pl, rules: 2, order: [0, 1, 2] } });   // 예전 방식(fin4 없음)
g.api({ op: 'post', type: 'match', d: { id: 'mOLD3CCC', name: '3쿠션', mode: 'three', t: Date.now(), players: pl, rules: 2, order: [0, 1, 2] } });
Pr.deleteProperty('FIN4MIG');   // 배포 직후 상태 흉내 (아직 옮기기 전)
for (let i = 0; i < 4; i++) S('mOLD4AAA', 0, ok); S('mOLD4AAA', 0, no); S('mOLD4AAA', 0, no);   // 이디렉 4점 → 턴 끝
S('mOLD4AAA', 1, foul); S('mOLD4AAA', 1, no);   // (옛 규칙) 박도령 0점에서 파울 → 0 그대로
const L = () => g.api({ op: 'list' }).matches; console.log('옮기기 전', L().map(m => m.name + ' fin4=' + (m.fin4 || 0) + ' ' + m.scores.join('/')).join(' | '));
// 이 list 호출에서 옮기기가 실행됨 (api 맨 앞) → 다시 보기
console.log('옮긴 뒤', L().map(m => m.name + ' fin4=' + (m.fin4 || 0) + ' ' + m.scores.join('/')).join(' | '), 'FIN4MIG', Pr.getProperty('FIN4MIG'));
k = 8; const r1 = S('mOLD4AAA', 2, foul); console.log('김피디 0점에서 감점', JSON.stringify(r1), L()[0].scores.join('/'));
S('mOLD4AAA', 2, no);
S('mOLD4AAA', 0, ok); console.log('이디렉 5점(목표) → 승리 아님', L()[0].winner, L()[0].fl);
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__api', async r => g.api(r));
  await p.addInitScript(() => { window.__BOOT = { who: 2, mid: 'mOLD4AAA' }; const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1800);
  console.log('화면', JSON.stringify(await p.evaluate(() => [MT.fin4, MT.scores, MT.fl, MT.winner, MT.items.filter(i => i.kind === 'sys').map(i => i.text).filter(t => /새 4구|마무리/.test(t))])));
  console.log('errors', errs); await b.close(); })();
