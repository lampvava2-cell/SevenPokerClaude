// 개발용: 진행 중인 예전 경기(기회 1번)에 2회차 규칙을 중간 적용
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>'), pl = [{ name: '이디렉', target: 10 }, { name: '박도령', target: 10 }, { name: '김피디', target: 10 }];
const b0 = [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }], sh = { phi: .3, V: 2.5, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 };
g.api({ op: 'post', type: 'match', d: { id: 'mOLDRULE1', name: '예전 경기', mode: 'three', t: Date.now(), players: pl } });
const S = (k, by, kind, pts) => g.api({ op: 'post', type: 'shot', d: { id: 'sO' + k + 'xxxx', mid: 'mOLDRULE1', by, t: Date.now(), k, before: b0, shot: sh, sum: { kind, pts, tag: kind, name: '' }, after: b0 } });
S(0, 0, 'ok', 2); S(1, 0, 'no', 0);                                   // 예전 규칙: 이디렉 실패 → 바로 박도령
const KH = '57fc39d20eb8fd0c128d8522979fef0e3e2fc90e5753258e01b640c4e948f6d1', q = p => JSON.parse(g.doGet({ parameter: p }).text);
console.log('이디렉 적용 시도', q({ op: 'rules', m: 'mOLDRULE1', who: '0' }), '김피디 적용', q({ op: 'rules', m: 'mOLDRULE1', who: '2', k: KH }), '두 번째', q({ op: 'rules', m: 'mOLDRULE1', who: '2', k: KH }));
S(2, 1, 'no', 0); S(3, 1, 'ok', 3);                                   // 새 규칙: 박도령 1회차 실패 → 2회차 득점 1.5
const sm = q({ op: 'list' }).matches[0]; console.log('서버', sm.scores, '차례', sm.turn, '기회', sm.chance, sm.rules);
(async () => { const b = await chromium.launch(), p = await (await b.newContext()).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.exposeFunction('__api', async r => g.api(r));
  await p.addInitScript(() => { window.__BOOT = { who: 2, mid: 'mOLDRULE1' }; const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1500);
  console.log('화면', await p.evaluate(() => [MT.scores, MT.turn, MT.chance, MT.items.filter(i => i.kind === 'sys').map(i => i.text).slice(1)])); await b.close(); })();
