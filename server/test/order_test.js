// 개발용: 새 경기 = 샷 순서 무작위(경기 끝까지 그대로) — 순서 안내 창, 점수판 위→아래 = 순서, 턴 넘김이 서버·화면 모두 그 순서인지
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>');
(async () => { const b = await chromium.launch(), errs = [];
  const open = async (who, mid) => { const p = await (await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.exposeFunction('__api', async r => g.api(r));
    await p.addInitScript(([w, m]) => { window.__BOOT = Object.assign({ who: w }, m ? { mid: m } : { isNew: true }); const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; }, [who, mid]);
    await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1500); return p; };
  const p = await open(2, null); await p.click('#startBtn'); await sleep(2500);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('shotchat_rule2_')) localStorage.setItem(k, '1'); $('ruleBox').hidden = true; }); await sleep(800);
  const st = await p.evaluate(() => ({ order: MT.order, turn: MT.turn, box: !$('orderBox').hidden, list: $('orderList').innerText.replace(/\n/g, ' | '), rows: [...$('board').children].map(r => +r.dataset.i), sys: MT.items.filter(i => i.kind === 'sys').map(i => i.text)[0] }));
  console.log('새 경기', st); await p.screenshot({ path: '/tmp/claude-0/-home-user-SevenPokerClaude/92fa15e9-0cc4-591d-a9c6-67df18047070/scratchpad/ck/order.png' });
  await p.click('#orderOk'); const mid = await p.evaluate(() => MT.id);
  const sm = () => g.api({ op: 'list' }).matches.find(m => m.id === mid);
  console.log('서버', sm().order, '차례', sm().turn);
  // 순서대로 각자 두 번 실패(턴 끝) → 차례가 order 순서로 넘어가는지 (서버 기준), 한 바퀴 돌면 이닝 +1 (화면 기준)
  const b0 = [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }], sh = { phi: .3, V: 2.5, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 }; let k = 0; const seen = [sm().turn];
  for (let t = 0; t < 4; t++) { for (let c = 0; c < 2; c++) { const by = sm().turn; g.api({ op: 'post', type: 'shot', d: { id: 'sO' + k + 'xxxx', mid, by, t: Date.now(), k, chance: c + 1, before: b0, shot: sh, sum: { kind: 'no', pts: 0, tag: '실패', name: '' }, after: b0 } }); k++; } seen.push(sm().turn); }
  console.log('서버 차례 흐름', seen.join(' → '), '(order 반복이어야)');
  const q = await open(0, mid); await sleep(500);
  console.log('화면', await q.evaluate(() => ({ turn: MT.turn, inning: MT.inning, order: MT.order, box: !$('orderBox').hidden || !$('ruleBox').hidden })));
  // 예전 경기(순서 없음)는 1→2→3 그대로
  g.api({ op: 'post', type: 'match', d: { id: 'mOLD1', name: '예전', mode: 'three', t: Date.now(), players: [{ name: '이디렉', target: 10 }, { name: '박도령', target: 10 }, { name: '김피디', target: 10 }], rules: 2 } });
  for (let c = 0; c < 2; c++) g.api({ op: 'post', type: 'shot', d: { id: 'sX' + c + 'xxxx', mid: 'mOLD1', by: 0, t: Date.now(), k: c, before: b0, shot: sh, sum: { kind: 'no', pts: 0, tag: '실패', name: '' }, after: b0 } });
  console.log('예전 경기 차례', g.api({ op: 'list' }).matches.find(m => m.id === 'mOLD1').turn, '(1 이어야)');
  console.log('errors', errs); await b.close(); })();
