// 개발용: 한 턴에 기회 2번 · 2회차 득점 ½점 — 서버 요약과 화면 계산이 같은지 확인
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>'), pl = [{ name: '이디렉', target: 10 }, { name: '박도령', target: 10 }, { name: '김피디', target: 10 }];
const b0 = [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }], sh = { phi: .3, V: 2.5, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 };
g.api({ op: 'post', type: 'match', d: { id: 'mCHANCE1', name: '기회 시험', mode: 'three', t: Date.now(), players: pl, rules: 2 } });
const S = (k, by, kind, pts) => g.api({ op: 'post', type: 'shot', d: { id: 'sC' + k + 'xxxx', mid: 'mCHANCE1', by, t: Date.now(), k, before: b0, shot: sh, sum: { kind, pts, tag: kind, name: '' }, after: b0 } });
// 득점하면 다음 샷은 다시 1회차 (턴 안에서 실패할 때마다 같은 배치로 한 번 더)
// 이디렉: 득점2(1회차) → 실패(→2회차) → 득점3(½=1.5, 다시 1회차) → 실패(→2회차) → 실패(턴 끝) / 박도령: 실패(→2회차) → 득점1(½, 다시 1회차) → 실패 → 실패(턴 끝)  ⇒ [3.5, 0.5, 0], 김피디 1회차
[[0, 'ok', 2], [0, 'no', 0], [0, 'ok', 3], [0, 'no', 0], [0, 'no', 0], [1, 'no', 0], [1, 'ok', 1], [1, 'no', 0], [1, 'no', 0]].forEach(([by, kind, pts], k) => console.log('샷', k + 1, JSON.stringify(S(k, by, kind, pts))));
const sm = g.api({ op: 'list' }).matches[0]; console.log('서버 요약', sm.scores, '차례', sm.turn, '기회', sm.chance, '알림 보낸 횟수', g.fetches.length);
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__api', async r => g.api(r));
  await p.addInitScript(() => { window.__BOOT = { who: 2, mid: 'mCHANCE1' }; try { localStorage.setItem('shotchat_rule2_mCHANCE1_2', '1'); } catch (e) {} const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1500);
  console.log('화면 계산', await p.evaluate(() => [MT.scores, MT.turn, MT.chance, MT.items.filter(i => i.kind === 'sys').map(i => i.text).slice(1)]));
  // 김피디 차례: 실제로 쳐서 1회차 실패 → 2회차 안내, 화면에 남는지
  await p.click('#goPlay'); await sleep(300); await p.evaluate(() => { window.__n = MT.shots.length; st.sound = false; st.power = 0.3; st.phi += 1.2; shoot(); });
  await p.waitForFunction(() => MT.shots.length > window.__n && !play, null, { timeout: 40000 }); await sleep(500);
  console.log('1회차 실패 후', await p.evaluate(() => [view, $('turnEnd').innerText.replace(/\n/g, ' / '), $('mTurn').textContent, playLocked]));
  await p.screenshot({ path: '/tmp/claude-0/-home-user-SevenPokerClaude/92fa15e9-0cc4-591d-a9c6-67df18047070/scratchpad/chance.png' });
  console.log('errors', errs); await b.close(); })();
