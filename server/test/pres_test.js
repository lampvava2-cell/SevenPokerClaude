// 개발용: 접속 상태 표시 확인 (대기실 · 조준 · 복습 · 쓰는 중 · 오프라인)
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const gas = makeGAS('<p>g</p>'), pl = [{ name: '이디렉', target: 10 }, { name: '박도령', target: 10 }, { name: '김피디', target: 10 }];
gas.api({ op: 'post', type: 'match', d: { id: 'mPRES1', name: '상태 시험', mode: 'three', t: Date.now(), players: pl } });
gas.api({ op: 'post', type: 'shot', d: { id: 'sPRES1', mid: 'mPRES1', by: 0, t: Date.now(), k: 0, before: [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }], shot: { phi: .3, V: 2, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 }, sum: { kind: 'no', pts: 0, tag: '실패', name: 'x' }, after: [{ x: .9, y: .5 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }] } });
(async () => { const b = await chromium.launch(), errs = [];
  const mk = async who => { const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); p.on('pageerror', e => errs.push(who + e.message));
    await p.exposeFunction('__api', async r => { await sleep(60); return gas.api(r); });
    await p.addInitScript(who => { window.__BOOT = { who, mid: 'mPRES1' }; const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; };
      window.google = { script: { get run() { return mk(); } } }; }, who);
    await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1200); return p; };
  const A = await mk(0), B = await mk(1), C = await mk(2); const board = p => p.evaluate(() => [...document.querySelectorAll('.abn small.pres')].map(x => x.textContent));
  await B.click('#goPlay'); await C.dblclick('.shot:not(.pend) .thumb'); await sleep(3500);
  console.log('A 보는 판:', await board(A)); console.log('B 치는 화면:', await B.evaluate(() => $('mWatch').innerText.replace(/\n/g, ' | ')));
  await C.click('#rvBack'); await sleep(300); await C.locator('.shot.pend .rep input').fill('빨리 쳐'); await sleep(3500); console.log('C 쓰는 중:', (await board(A))[2]);
  await C.close(); await sleep(11000); console.log('C 닫은 뒤:', (await board(A))[2]);
  await A.screenshot({ path: '/tmp/claude-0/-home-user-SevenPokerClaude/92fa15e9-0cc4-591d-a9c6-67df18047070/scratchpad/pres.png', clip: { x: 0, y: 0, width: 400, height: 200 } });
  console.log('errors', errs); await b.close(); })();
