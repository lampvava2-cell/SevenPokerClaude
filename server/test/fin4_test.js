// 개발용: v2.86 4구 마무리 3쿠션 — 목표 점수 뒤 3쿠션 3회(마지막은 2·3점짜리만) 해야 승리. 서버 요약과 화면 계산이 같은지 확인
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>'), pl = [{ name: '이디렉', target: 2 }, { name: '박도령', target: 10 }, { name: '김피디', target: 10 }];
const b0 = [{ x: .612, y: .4596 }, { x: .612, y: .612 }, { x: 1.836, y: .612 }, { x: 1.2, y: .3 }], sh = { phi: .3, V: 2.5, a: 0, b: 0, elev: .09, stroke: 'normal', roll: .5 };
g.api({ op: 'post', type: 'match', d: { id: 'mFIN4TEST', name: '마무리 시험', mode: 'four', t: Date.now(), players: pl, rules: 2, order: [0, 1, 2], fin4: 1 } });
const S = (k, by, sum) => g.api({ op: 'post', type: 'shot', d: Object.assign({ id: 'sF' + k + 'xxxx', mid: 'mFIN4TEST', by, t: Date.now(), k, before: b0, shot: sh, after: b0 }, { sum }) });
const seq = [
  [0, { kind: 'ok', pts: 1, tag: '득점 +1', name: '' }],                       // 1점
  [0, { kind: 'ok', pts: 1, tag: '득점 +1', name: '' }],                       // 2점 = 목표 → 마무리 3회 시작 (아직 승리 아님)
  [0, { kind: 'ok', pts: 0, fin: 1, p3: 1, tag: '마무리 1회차 성공', name: '' }],  // 남은 2
  [0, { kind: 'ok', pts: 0, fin: 1, p3: 3, tag: '마무리 2회차 성공', name: '' }],  // 남은 1
  [0, { kind: 'no', pts: 0, tag: '불인정', name: '1점짜리' }],                   // 1점짜리 불인정 → 2회차
  [0, { kind: 'ok', pts: 0, fin: 1, p3: 2, tag: '마무리 완료!', name: '' }],      // 승리
];
seq.forEach(([by, sum], k) => { const r = S(k, by, sum); const m = g.api({ op: 'list' }).matches[0]; console.log('샷', k + 1, sum.tag, '→ 서버 점수', m.scores.join('/'), '승자', m.winner, r.ok ? '' : r.reason); });
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__api', async r => g.api(r));
  await p.addInitScript(() => { window.__BOOT = { who: 0, mid: 'mFIN4TEST' }; const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1800);
  console.log('화면 계산', JSON.stringify(await p.evaluate(() => [MT.scores, MT.winner, MT.fl, MT.shots.map(s => s.fl), MT.items.filter(i => i.kind === 'sys').map(i => i.text).slice(1)])));
  // judgeFin 단위 판정 (가짜 이벤트)
  console.log('judgeFin', JSON.stringify(await p.evaluate(() => { const ev = (...a) => ({ events: a.map(([type, i, j, t]) => ({ type, i, j, side: 0, t: t || 0 })) });
    const c = ['cushion', 0], r2 = ['ball', 0, 2], r3 = ['ball', 0, 3], y = ['ball', 0, 1];
    return { one_left3: judgeFin(ev(r2, c, c, c, r3), 3).tag, one_left1: judgeFin(ev(r2, c, c, c, r3), 1).tag, two_left1: judgeFin(ev(c, r2, c, c, r3), 1).tag, three_left1: judgeFin(ev(c, c, c, r2, r3), 1).tag,
      notThree: judgeFin(ev(r2, c, r3), 2).name, yellow: judgeFin(ev(c, c, c, y, r2, r3), 2).name, yellowAfter: judgeFin(ev(r2, c, c, c, r3, y), 2).tag + '/' + judgeFin(ev(r2, c, c, c, r3, y), 2).kind, plain4: judgeFin(ev(r2, r3), 3).name }; })));
  console.log('errors', errs); await b.close(); })();
