// 개발용: 수구 2개 번갈아(흰↔주황) 규칙 확인 — 로컬 모드 한 화면에서 세 사람 차례로
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 880 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { window.__BOOT = { who: 0 }; try { localStorage.clear(); } catch (e) {} });
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(800); await p.click('#startBtn'); await sleep(1500);
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('shotchat_rule2_')) localStorage.setItem(k, '1'); });
  const miss = async who => { if (await p.evaluate(() => MT.turn) !== who) { console.log('차례 아님', who); return; } await p.evaluate(w => { setMe(w); }, who); await sleep(400); await p.evaluate(() => { const r = $('ruleBox'); if (r) r.hidden = true; });
    for (let c = 0; c < 2; c++) { for (let i = 0; i < 50 && await p.evaluate(() => !!play); i++) await sleep(200); await p.evaluate(() => enterPlay()); await sleep(300);
      const info = await p.evaluate(() => ({ cue: tableCue, c0: COLORS[0][0], b0: [balls[0].x, balls[0].y], lay: MT.layout.map(q => [q.x, q.y]) }));
      console.log('치는 사람', who, '수구', info.cue, info.c0, '수구 자리 = 배치[' + (Math.hypot(info.b0[0] - info.lay[info.cue][0], info.b0[1] - info.lay[info.cue][1]) < 1e-6 ? info.cue : '?') + ']');
      const n = await p.evaluate(() => { const n = MT.shots.length; st.sound = false; st.power = 0.15; st.phi = Math.atan2(-1, 0); shoot(); return n; });
      for (let i = 0; i < 80 && (await p.evaluate(n => MT.shots.length === n, n)); i++) await sleep(200);
      await sleep(400); if (await p.evaluate(() => MT.turn) !== who) break; } await sleep(5500); };
  for (const w of [0, 1, 2, 0]) await miss(w);
  console.log(await p.evaluate(() => MT.shots.map(s => `#${s.k + 1} ${s.by} 수구${s.cue} ${s.sum.tag}`).join(' | ')));
  console.log('sys', await p.evaluate(() => MT.items.filter(i => i.kind === 'sys').map(i => i.text).slice(-3)));
  // 리플레이 재계산 == 기록된 after (색 순서)
  console.log('리플레이 일치', await p.evaluate(() => MT.shots.map((s, i) => { resCache.delete(s.id); const r = simItem(s), f = r.frames[r.frames.length - 1], nxt = i + 1 < MT.shots.length ? MT.shots[i + 1].before : MT.layout;
    return Math.max(...r.cm.map((c, k) => Math.hypot(f[k * 8] - nxt[c].x, f[k * 8 + 1] - nxt[c].y))).toExponential(1); }).join(',')));
  await p.evaluate(() => { setMe(0); }); await sleep(500);
  await p.evaluate(() => openShot(MT.shots.find(s => s.cue === 1))); await sleep(700); await p.screenshot({ path: process.argv[2] + '/cue_rv.png' });
  await p.evaluate(() => { $('rvBack').click(); }); await sleep(600); await p.evaluate(() => $('feed').scrollTop = 1e9); await sleep(300); await p.screenshot({ path: process.argv[2] + '/cue_chat.png' });
  console.log('errors', errs); await b.close(); })();
