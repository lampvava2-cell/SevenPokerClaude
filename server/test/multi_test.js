// 개발용: 세 사람(폰 3대)이 Apps Script 서버(가짜)에 붙어 경기하는 흐름을 자동으로 확인
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock');
const PAGE = 'file:///home/user/SevenPokerClaude/engine/match_index.html';
const gas = makeGAS('<p>game</p>'); let down = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => { const b = await chromium.launch(), errs = [], pages = [];
  for (let i = 0; i < 3; i++) { const ctx = await b.newContext({ viewport: { width: 412, height: 880 } }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(i + ' ' + e.message));
    await p.exposeFunction('__api', async req => { await sleep(150 + Math.random() * 400); if (down) throw new Error('down'); return gas.api(req); });
    await p.addInitScript(who => { window.__BOOT = { who: +who };
      const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(req) { window.__api(req).then(ok, e => no && no(e)); } }; return o; };
      window.google = { script: { get run() { return mk(); } } }; }, String(i));
    await p.goto(PAGE); pages.push(p); }
  const [A, B, C] = pages; const R = [];
  await A.waitForTimeout(800); R.push(['처음 화면', await A.evaluate(() => [view, BACKEND.kind])]);
  await A.click('#startBtn'); await sleep(3500);
  R.push(['B·C 경기 받음', await B.evaluate(() => [view, MT && MT.players.map(p => p.name).join(',')]), await C.evaluate(() => view)]);
  // 이디렉(A) 샷 실패
  await A.click('#goPlay'); await A.waitForTimeout(300);
  await A.evaluate(() => { st.sound = false; st.power = 0.4; st.phi += 0.5; shoot(); }); await A.waitForFunction(() => !play && last && !last.fresh, null, { timeout: 30000 });
  await sleep(500); R.push(['1회차 실패 → 2회차', await A.evaluate(() => [view, MT.turn, MT.chance])]);
  await A.evaluate(() => { window.__n = MT.shots.length; st.sound = false; st.power = 0.4; st.phi += 0.7; shoot(); }); await A.waitForFunction(() => MT.shots.length > window.__n && !play, null, { timeout: 30000 });
  await sleep(4000);
  R.push(['샷 전달', await C.evaluate(() => [MT.shots.length, MT.turn, liveReplay.size > 0 || [...autoSeen()].length > 0])]);
  // 박도령(B) 플레이 진입, 김피디(C)가 치는 중 카드에 도발
  await B.click('#goPlay'); await B.waitForTimeout(300);
  await C.locator('.shot.pend .rep input').fill('고민하지말고 우라마시 쳐라'); await C.locator('.shot.pend .rep input').press('Enter'); await sleep(3500);
  R.push(['B 바닥 글', await B.evaluate(() => [$('tableTalk').hidden, $('tableTalk').textContent])]);
  // 잠깐 서버 끊김 중에 A가 지난 샷에 댓글 → 다시 연결되면 전송
  down = true; await A.locator('.shot:not(.pend) .rep input').first().fill('내가 봐도 못쳤네'); await A.locator('.shot:not(.pend) .rep input').first().press('Enter'); await sleep(1500);
  R.push(['끊김 표시', await A.evaluate(() => $('netBadge').textContent)]); down = false; await sleep(5000);
  await B.evaluate(() => { st.sound = false; st.power = 0.4; st.phi += 0.4; shoot(); }); await B.waitForFunction(() => !play && last && !last.fresh, null, { timeout: 30000 }); await sleep(5000);
  const sig = p => p.evaluate(() => JSON.stringify({ s: MT.scores, t: MT.turn, n: MT.items.map(i => i.id), c: MT.shots.map(x => x.comments.map(c => c.text)), lay: MT.layout }));
  const sa = await sig(A), sb = await sig(B), sc = await sig(C);
  R.push(['세 폰 같은 상태', sa === sb && sb === sc, JSON.parse(sa).c]);
  R.push(['A 배지', await A.evaluate(() => $('netBadge').textContent)]);
  R.push(['시트 탭', Object.values(gas.sheets)[0].getSheets().map(x => x.name + ':' + (x.rows.length - 1))]);
  R.push(['목록(op=list)', JSON.parse(gas.doGet({ parameter: { op: 'list' } }).text).matches.map(m => [m.name, m.scores.join('-'), m.turn, m.shots])]);
  // 재계산 일치: 각 폰에서 샷을 다시 계산한 최종 배치 = 기록된 after
  R.push(['재계산 일치', await C.evaluate(() => MT.shots.map(it => { resCache.delete(it.id); const r = simItem(it), nx = MT.shots[it.k + 1]; const tgt = nx ? nx.before : MT.layout; return Math.max(...r.balls.map((bb, j) => bb.off ? 0 : Math.hypot(bb.x - tgt[j].x, bb.y - tgt[j].y))).toFixed(5); }))]);
  console.log(JSON.stringify(R, null, 1)); console.log('errors', errs); await b.close(); })();
