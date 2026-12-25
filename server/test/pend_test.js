// v4.35 샷 도중 나가기 → 즉시 마감 · 남은 pend 는 친 사람이 다시 열면 바로 / 남은 30분 뒤 대신 마감 (득점이면 차례 유지)
const { chromium } = require('playwright'), { makeGAS } = require('./gas_mock'), sleep = ms => new Promise(r => setTimeout(r, ms));
const g = makeGAS('<p/>'), pl = [{ name: '이디렉', target: 10 }, { name: '박도령', target: 10 }, { name: '김피디', target: 10 }];
g.api({ op: 'post', type: 'match', d: { id: 'mPEND1', name: '나가기 시험', mode: 'three', t: Date.now(), players: pl, rules: 1 } });
const sum = () => { const m = g.api({ op: 'list' }).matches[0]; const ev = g.api({ op: 'sync', mid: 'mPEND1', since: 0 }).events; return { shots: m.shots, turn: m.turn, types: ev.map(e => e.type).join(','), auto: ev.filter(e => e.type === 'shot').map(e => e.d.auto ? 'A' + e.d.sum.kind : e.d.sum.kind).join(',') }; };
const page = async (b, who) => { const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.exposeFunction('__api', async r => g.api(r));
  await p.addInitScript(w => { window.__BOOT = { who: w, mid: 'mPEND1' }; const mk = () => { let ok, no; const o = { withSuccessHandler(f) { ok = f; return o; }, withFailureHandler(f) { no = f; return o; }, api(r) { window.__api(r).then(ok, e => no && no(e)); } }; return o; }; window.google = { script: { get run() { return mk(); } } }; }, who);
  await p.goto('file:///home/user/SevenPokerClaude/engine/match_index.html'); await sleep(1500); return p; };
(async () => { const b = await chromium.launch();
  // 1) 이디렉(0) 차례: 샷 → 0.6초 뒤 화면 떠남(숨김) → 그 자리에서 마감
  let p = await page(b, 0); await p.click('#goPlay'); await sleep(300);
  await p.evaluate(() => { st.sound = false; st.power = 0.3; st.phi += 1.2; shoot(true); }); await sleep(600);
  console.log('재생 중?', await p.evaluate(() => !!play));
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(1500); console.log('1) 숨김 직후 서버', sum(), '재생 중?', await p.evaluate(() => !!play)); console.log('errors', p.errs); await p.close();
  // 2) 다음 차례 사람이 샷만 누르고(pend) 결과 없이 사라짐 → 그 사람이 다시 열면 바로 마감
  const s1 = sum(), t = s1.turn, m = g.api({ op: 'sync', mid: 'mPEND1', since: 0 }).events.filter(e => e.type === 'shot').pop().d;
  const pd = (id, tt) => ({ id, mid: 'mPEND1', by: sum().turn, t: tt, k: sum().shots, chance: 1, cue: 0, before: m.after, shot: { phi: 2.1, V: 2.6, a: 0, b: 0, elev: 0.09, stroke: 'normal', roll: 0.5, mz: 5 } });
  console.log('pend 기록', g.api({ op: 'post', type: 'pend', d: pd('pX1aaaa', Date.now()) }).ok, '엉뚱한 pend', g.api({ op: 'post', type: 'pend', d: Object.assign(pd('pX2aaaa', Date.now()), { k: 99 }) }).reason);
  const other = (t + 1) % 3; p = await page(b, other); await sleep(6500); console.log('2a) 남의 pend (방금) → 기다림', sum()); await p.close();
  p = await page(b, t); await sleep(6500); console.log('2b) 친 사람 다시 열기 → 바로 마감', sum()); console.log('errors', p.errs); await p.close();
  // 3) 30분 지난 pend → 남이 대신 마감
  const t3 = sum().turn; g.api({ op: 'post', type: 'pend', d: pd('pX3aaaa', Date.now() - 31 * 60000) }); p = await page(b, (t3 + 1) % 3); await sleep(6500); console.log('3) 30분 지난 남의 pend → 대신 마감', sum());
  console.log('대기실 안내', await p.evaluate(() => MT.items.filter(i => i.kind === 'sys' && /대신 마무리/.test(i.text)).map(i => i.text))); console.log('errors', p.errs);
  await b.close(); })();
