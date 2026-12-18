// 개발용: v2.88 멀티 새 4구 기본 규칙 — 감점(상대 공·빨강 못 맞힘) −1, 0점 아래로 내려감, 초구미스(첫 샷 감점 → 감점 없이 2회차). 서버 = 화면 확인
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>'), pl = [{ name: '이디렉', target: 20 }, { name: '박도령', target: 20 }, { name: '김피디', target: 20 }];
const b0 = [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }, { x: 1.2, y: .3 }], sh = { phi: .3, V: 2.5, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 };
g.api({ op: 'post', type: 'match', d: { id: 'mFOUR2TEST', name: '4구 시험', mode: 'four', t: Date.now(), players: pl, rules: 2, order: [0, 1, 2], fin4: 1 } });
const S = (k, by, sum) => g.api({ op: 'post', type: 'shot', d: { id: 'sQ' + k + 'xxxx', mid: 'mFOUR2TEST', by, t: Date.now(), k, before: b0, shot: sh, after: b0, sum } });
[[0, { kind: 'no', pts: 0, tag: '초구미스', name: '' }], [0, { kind: 'foul', pts: -1, tag: '감점 −1', name: '' }],
 [1, { kind: 'ok', pts: 1, tag: '득점 +1', name: '' }], [1, { kind: 'foul', pts: -1, tag: '감점 −1', name: '' }], [1, { kind: 'foul', pts: -1, tag: '감점 −1', name: '' }]].forEach(([by, sum], k) => S(k, by, sum));
const sm = g.api({ op: 'list' }).matches[0]; console.log('서버', sm.scores.join('/'), '차례', sm.turn);
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__api', async r => g.api(r));
  await p.addInitScript(() => { window.__BOOT = { who: 2, mid: 'mFOUR2TEST' }; const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1800);
  console.log('화면', JSON.stringify(await p.evaluate(() => [MT.scores, MT.turn, [...document.querySelectorAll('#board .abs span')].map(e => e.textContent)])));
  console.log('판정', JSON.stringify(await p.evaluate(() => { const ev = (...a) => ({ events: a.map(([type, i, j]) => ({ type, i, j, side: 0, t: 0 })) }); const c = ['cushion', 0], r2 = ['ball', 0, 2], r3 = ['ball', 0, 3], y = ['ball', 0, 1];
    const f = r => { try { const s = scoreShot(r); return s.tag + '/' + s.pts; } catch (e) { return '득점(이름 계산 생략)'; } }; const out = { two: f(ev(r2, r3)), twoCush: f(ev(c, c, r2, c, r3)), oneRed: f(ev(r2, c)), none: f(ev(c, c)), opp: f(ev(y)), twoOpp: f(ev(r2, r3, y)) };
    const n = MT.shots; MT.shots = []; out.first_none = f(ev(c)); out.first_opp = f(ev(r2, y)); out.first_ok = f(ev(r2, r3)); MT.shots = n; return out; })));
  await p.screenshot({ path: '/tmp/claude-0/-home-user-SevenPokerClaude/92fa15e9-0cc4-591d-a9c6-67df18047070/scratchpad/ck/four2.png' });
  console.log('errors', errs); await b.close(); })();
