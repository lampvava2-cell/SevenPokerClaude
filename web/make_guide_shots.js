// 안내서용 실제 화면 캡처 (가짜 서버 위에서 세 사람 경기를 진행하며 찍음)
const { chromium } = require('playwright'), fs = require('fs'), { makeGAS } = require('../server/test/gas_mock');
const OUT = __dirname + '/guide/', gas = makeGAS('<p>g</p>'), sleep = ms => new Promise(r => setTimeout(r, ms));
const lab = JSON.parse(fs.readFileSync(__dirname + '/../engine/shot_labels/001_uramasi.txt', 'utf8').split('CAROM_SHOT ')[1]);
const VP = { width: 400, height: 860 }, shot = (p, name, clip) => p.screenshot({ path: OUT + name + '.png', clip });
(async () => { const b = await chromium.launch();
  const mk = async (boot) => { const ctx = await b.newContext({ viewport: VP, deviceScaleFactor: 2 }); const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.exposeFunction('__api', async req => { await sleep(80); return gas.api(req); });
    await p.addInitScript(boot => { window.__BOOT = boot; addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#ruleBox{display:none!important}'; document.head.appendChild(st); }); const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; };
      window.google = { script: { get run() { return mk(); } } }; }, boot); return p; };
  // 1) 메인 페이지
  const m = await (await b.newContext({ viewport: VP, deviceScaleFactor: 2 })).newPage();
  await m.route('https://script.google.com/**', r => { const prm = Object.fromEntries(new URL(r.request().url()).searchParams); r.fulfill({ contentType: 'application/javascript', body: gas.doGet({ parameter: prm }).text }); });
  await m.goto('file://' + __dirname + '/out/index.html'); await sleep(400); await shot(m, '01_main');
  await m.click('#multi > button'); await sleep(300); await shot(m, '02_names');
  await m.click('.who a[data-i="2"]'); await m.fill('#pinIn', '25'); await sleep(200); await shot(m, '03_pin');
  // 경기 만들기 (이디렉 화면에서)
  const A = await mk({ who: 0, isNew: true }); await A.goto('file://' + __dirname + '/../engine/match_index.html'); await sleep(900);
  await A.fill('#sName', '12/3 3쿠션'); await A.fill('#sT0', '10'); await A.fill('#sT1', '10'); await A.fill('#sT2', '10'); await shot(A, '04_new');
  await A.click('#startBtn'); await sleep(1200);
  const mid = gas.api({ op: 'list' }).matches[0].id;
  await m.fill('#pinIn', '2580'); await m.click('#pinBox button'); await sleep(900); await shot(m, '05_list');
  const B = await mk({ who: 1, mid }), C = await mk({ who: 2, mid });
  await B.goto('file://' + __dirname + '/../engine/match_index.html'); await C.goto('file://' + __dirname + '/../engine/match_index.html'); await sleep(1200);
  // 이디렉: 득점 샷(우라마시) → 이어서 실패
  await A.click('#goPlay'); await sleep(500); await shot(A, '06_play');
  // 초크바르기: 버튼 → 확인창 → 이벤트 화면 → 형광 큐 (이 턴은 ×1.5)
  await A.click('#chalkBtn'); await sleep(300); await shot(A, '16_chalk_ask');
  await A.click('#chalkYes'); await sleep(1200); await A.evaluate(() => document.querySelectorAll('.fx *').forEach(e => e.style.animation = 'none')); await sleep(200); await shot(A, '17_chalk_event');
  await A.click('#chalkFxOk'); await sleep(600); await shot(A, '18_chalk_neon');
  const s = lab.shot; await A.evaluate(s => { st.sound = false; st.phi = s.phiDeg * Math.PI / 180; st.power = s.powerPct / 100; st.a = s.a; st.b = s.b; st.elev = s.elevDeg; st.stroke = s.stroke; const R0 = Math.random; Math.random = () => s.roll; setTimeout(() => Math.random = R0, 50); shoot(); }, s);
  await A.waitForFunction(() => !play && last && !last.fresh, null, { timeout: 40000 }); await sleep(300); await shot(A, '07_score');
  await A.evaluate(() => { window.__n = MT.shots.length; st.sound = false; st.power = 0.4; st.a = 0.3; st.phi += 0.9; shoot(); }); await A.waitForFunction(() => MT.shots.length > window.__n && !play, null, { timeout: 40000 }); await sleep(700); await shot(A, '08_chance');
  await sleep(3000); await A.evaluate(() => { window.__n = MT.shots.length; st.sound = false; st.power = 0.4; st.a = -0.3; st.phi += 2.1; shoot(); }); await A.waitForFunction(() => MT.shots.length > window.__n && !play, null, { timeout: 40000 }); await sleep(400); await shot(A, '08_fail');
  await sleep(3500);
  // 박도령 차례: 치러 들어가 고민 중 → 김피디·이디렉이 치는 중 카드에 한마디
  await B.click('#goPlay'); await sleep(500);
  for (const [P, t] of [[C, '고민하지 말고 우라마시 쳐라'], [A, '손 떨리는 거 다 보인다 ㅋㅋ'], [C, '어차피 못 넣음']]) { const f = P.locator('.shot.pend .rep input'); await f.fill(t); await f.press('Enter'); await sleep(700); }
  await sleep(3200); await shot(B, '09_talk');
  await shot(C, '10_typing');
  await B.evaluate(() => { window.__n = MT.shots.length; st.sound = false; st.power = 0.45; st.phi += 0.4; shoot(); }); await B.waitForFunction(() => MT.shots.length > window.__n && !play, null, { timeout: 40000 }); await sleep(1500);
  for (let t = 0; t < 2 && await B.evaluate(() => MT.turn === 1 && view === 'play'); t++) { await sleep(2500); await B.evaluate(() => { window.__n = MT.shots.length; st.sound = false; st.power = 0.45; st.phi += 1.7; shoot(); }); await B.waitForFunction(() => MT.shots.length > window.__n && !play, null, { timeout: 40000 }); await sleep(1500); }
  await sleep(4000);
  // 지나간 샷에 댓글 주고받기
  for (const [P, t] of [[A, '박도령 오늘 왜 이래'], [B, '다이가 기울었음']]) { const f = P.locator('.shot:not(.pend) .rep input').last(); await f.fill(t); await f.press('Enter'); await sleep(800); }
  await sleep(3000); await C.evaluate(() => $('feed').scrollTop = 0); await sleep(600); await shot(C, '11_chat_top');
  await C.evaluate(() => $('feed').scrollTop = $('feed').scrollHeight); await sleep(600); await shot(C, '12_chat_bottom');
  // 썸네일 두 번 터치 → 당구대 리플레이 화면 → 내가 쳐보기
  await C.dblclick('.shot:not(.pend) .thumb >> nth=0'); await sleep(2500); await shot(C, '13_replay');
  await C.waitForFunction(() => !play, null, { timeout: 40000 }); await C.click('#rvTry'); await sleep(600); await shot(C, '14_try');
  // 점수판(주판 + 초크·이용권 개수)
  await C.click('#rvBack').catch(() => {}); await sleep(300); await C.evaluate(() => showChat && showChat(true)); await sleep(900); await C.locator('#board').screenshot({ path: OUT + '15_abacus.png' });
  // 이용권 획득 화면
  await A.evaluate(() => cupShow(1)); await sleep(1000); await A.evaluate(() => document.querySelectorAll('.fx *').forEach(e => e.style.animation = 'none')); await sleep(200); await shot(A, '19_cup');
  // 1인 연습: 레일 위 초크 · 힘 게이지 단쿠션1/장쿠션1 · 강한 끌어치기 뒤 초크 자국(스키드)
  const P = await (await b.newContext({ viewport: VP, deviceScaleFactor: 2 })).newPage(); await P.goto('file://' + __dirname + '/out/practice.html'); await sleep(900);
  for (let t = 0; t < 6; t++) { await P.evaluate(() => { st.sound = false; st.b = -0.85; st.a = 0; st.power = 0.6; shoot(); }); await P.waitForFunction(() => !play, null, { timeout: 40000 }); await sleep(400);
    if (await P.evaluate(() => skids.length > 0)) break; await P.evaluate(() => { balls = breakBalls(); draw(); }); }
  await P.evaluate(() => { aimAt(2); draw(); }); await sleep(300); await shot(P, '20_marks');
  await b.close(); console.log('done'); })();
