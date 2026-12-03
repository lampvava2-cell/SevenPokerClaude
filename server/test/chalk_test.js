// 개발용: 초크바르기 — 화면 흐름(버튼·확인창·이벤트 화면·형광 큐·2회차 안내) + 규칙(fold/로컬서버) 숫자 확인
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms)); const out = process.argv[2];
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 880 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { window.__BOOT = { who: 0 }; try { localStorage.clear(); } catch (e) {} });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(800); await p.click('#startBtn'); await sleep(1500);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('shotchat_rule2_')) localStorage.setItem(k, '1'); const r = $('ruleBox'); if (r) r.hidden = true; });
  await p.screenshot({ path: out + '/ck_chat.png' });
  await p.evaluate(() => enterPlay()); await sleep(500);
  console.log('play', await p.evaluate(() => ({ btn: $('chalkBtn').textContent, cup: $('cupChip').textContent, rail: chalks.length, chalks: MT.chalks })));
  await p.screenshot({ path: out + '/ck_play.png' });
  // 다이 위 초크 눌러서 확인창
  const pt = await p.evaluate(() => { const c = chalks[0], q = new DOMPoint(c.x, c.y).matrixTransform(M), r = cv.getBoundingClientRect(); return { x: r.left + q.x / dpr, y: r.top + q.y / dpr }; });
  await p.mouse.click(pt.x, pt.y); await sleep(300); console.log('rail tap → ask', await p.evaluate(() => !$('chalkAsk').hidden && $('chalkQ').textContent));
  await p.screenshot({ path: out + '/ck_ask.png' });
  await p.click('#chalkYes'); await sleep(900); await p.screenshot({ path: out + '/ck_fx.png' });
  await p.click('#chalkFxOk'); await sleep(400);
  console.log('after', await p.evaluate(() => ({ boost: MT.boost, chalks: MT.chalks, neon: cueNeon(), btn: $('chalkBtn').textContent, turn: $('mTurn').textContent, rail: chalks.length, sys: MT.items.filter(i => i.kind === 'sys').map(i => i.text).slice(-1) })));
  await p.screenshot({ path: out + '/ck_neon.png' });
  // 한 번 더 누르면 '이미 발랐어요'
  await p.click('#chalkBtn'); await sleep(200); console.log('again', await p.evaluate(() => $('chalkQ').textContent)); await p.click('#chalkNo');
  // 부스트 샷 1번 (약하게, 득점 안 됨) → 기록에 boost, 2회차 안내
  const n = await p.evaluate(() => { const n = MT.shots.length; st.sound = false; st.power = 0.15; st.phi = Math.atan2(-1, 0); shoot(); return n; });
  for (let i = 0; i < 80 && (await p.evaluate(n => MT.shots.length === n, n)); i++) await sleep(200); await sleep(1800);
  console.log('shot', await p.evaluate(() => ({ boost: MT.shots[0].shot.boost, chance: MT.chance, tb: MT.boost, tag: MT.shots[0].sum.tag })));
  await p.evaluate(() => { if (view !== 'play') enterPlay(); }); await sleep(300);
  console.log('2회차 neon', await p.evaluate(() => cueNeon()));
  // 규칙 숫자: fold 로 가짜 기록 돌려보기
  const r = await p.evaluate(() => { const L0 = MT.layout, ev = [], mk = (type, d) => ev.push({ seq: ev.length + 1, type, d });
    mk('match', { id: 'tst', name: 't', mode: 'three', t: 1, players: [{ name: '이디렉', target: 30 }, { name: '박도령', target: 30 }, { name: '김피디', target: 30 }], rules: 2, cueAlt: true });
    let k = 0; const shot = (by, kind, pts, extra) => mk('shot', Object.assign({ id: 's' + k, mid: 'tst', by, t: 2, k: k++, chance: 1, cv: 1, cue: 0, before: L0, shot: { phi: 0, V: 1, a: 0, b: 0, elev: 0, stroke: 'normal' }, sum: { kind, pts, tag: '', name: '' }, after: L0 }, extra));
    mk('chalk', { id: 'k1', mid: 'tst', by: 0, t: 2, k: 0 }); shot(0, 'ok', 3); shot(0, 'ok', 1); shot(0, 'fail', 0); shot(0, 'ok', 2);   // 4.5 + 1.5 + 2회차도 ×1.5 → 3 = 9, 득점 3번 → 쿠폰 1장
    const a = fold(ev); const s1 = { scores: a.scores.slice(), chalks: a.chalks.slice(), cups: a.cups.slice(), boost: a.boost };
    const tn0 = a.tno || 0; shot(0, 'fail', 0); shot(0, 'fail', 0);   // 턴 끝
    mk('chalk', { id: 'k2', mid: 'tst', by: 1, t: 2, k: k }); shot(1, 'fail', 0); mk('chalk', { id: 'k3', mid: 'tst', by: 1, t: 2, k: k });   // 2회차 사용 → 무시
    const c = fold(ev); return { s1, s2: { scores: c.scores, chalks: c.chalks, cups: c.cups, boost: c.boost, turn: c.turn, chance: c.chance, tno: [tn0, c.tno] }, sys: c.items.filter(i => i.kind === 'sys').map(i => i.text) }; });
  console.log(JSON.stringify(r, null, 1));
  console.log('fmt', await p.evaluate(() => [4.5, 0.75, 2.25].map(fmtPt).join(',')));
  // 1인 연습 모드
  const q = await (await b.newContext({ viewport: { width: 412, height: 880 } })).newPage(); q.on('pageerror', e => errs.push('연습 ' + e.message));
  await q.goto('file:///home/user/SevenPokerClaude/engine/index.html'); await sleep(800);
  console.log('연습 시작', await q.evaluate(() => ({ rail: chalks.length, btn: $('chalkBtn').textContent, neon: cueNeon() })));
  const qp = await q.evaluate(() => { const c = chalks[0], z = new DOMPoint(c.x, c.y).matrixTransform(M), r = cv.getBoundingClientRect(); return { x: r.left + z.x / dpr, y: r.top + z.y / dpr }; });
  await q.mouse.click(qp.x, qp.y); await sleep(300); console.log('연습 초크 탭', await q.evaluate(() => $('chalkQ').textContent));
  await q.click('#chalkYes'); await sleep(300); console.log('연습 적용', await q.evaluate(() => ({ fx: !!document.getElementById('chalkFx'), neon: cueNeon(), btn: $('chalkBtn').textContent, rail: chalks.length })));
  await q.screenshot({ path: out + '/ck_prac.png' });
  await q.evaluate(() => { st.sound = false; st.power = 0.3; shoot(); }); await sleep(300);
  console.log('연습 1샷 뒤', await q.evaluate(() => ({ neon: cueNeon(), btn: $('chalkBtn').textContent, rail: chalks.length, boostShot: last && last.shot && last.shot.boost })));
  console.log('errors', errs); await b.close(); })();
