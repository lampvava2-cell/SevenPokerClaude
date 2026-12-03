const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { makeGAS } = require('/home/user/SevenPokerClaude/server/test/gas_mock');
const ROOT = '/home/user/SevenPokerClaude/web/out', MIME = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(8765);
const g = makeGAS('<p/>'), pl = [{ name: '이디렉', target: 5 }, { name: '박도령', target: 5 }, { name: '김피디', target: 5 }];
g.api({ op: 'post', type: 'match', d: { id: 'mPUSHUI1', name: '알림 시험 경기', mode: 'three', t: Date.now(), players: pl } });
(async () => { const b = await chromium.launch({ channel: 'chromium' }); const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 }); await ctx.grantPermissions(['notifications'], { origin: 'http://localhost:8765' });
  await ctx.route('https://script.google.com/**', r => { const prm = Object.fromEntries(new URL(r.request().url()).searchParams); const out = g.doGet({ parameter: prm }); r.fulfill({ contentType: prm.cb ? 'application/javascript' : 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: out.text }); });
  await ctx.addInitScript(() => { if (window.PushManager) PushManager.prototype.subscribe = async function () { return { endpoint: 'https://fcm.googleapis.com/fcm/send/TEST123', unsubscribe: async () => true }; };
    if (window.PushManager) { const real = PushManager.prototype.getSubscription; PushManager.prototype.getSubscription = async function () { return window.__subbed ? { endpoint: 'https://fcm.googleapis.com/fcm/send/TEST123', unsubscribe: async () => { window.__subbed = false; return true; } } : null; }; } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/'); await p.click('#multi > button'); await p.click('.who a[data-i="1"]'); await p.waitForTimeout(1200);
  const before = await p.evaluate(() => [document.getElementById('notiBtn').hidden, document.getElementById('notiMsg').textContent, Notification.permission, 'PushManager' in window]); console.log('상태', before);
  await p.evaluate(() => window.__subbed = true); await p.click('#notiBtn'); await p.waitForTimeout(1500);
  const after = await p.evaluate(() => [document.getElementById('notiBtn').textContent, document.getElementById('notiMsg').textContent]);
  console.log('버튼', before, '→', after, '서버 구독', g.ctx.PropertiesService.getScriptProperties().getProperty('PUSH_1'));
  // 이디렉 샷 실패 → 박도령 차례 → 서버가 알림 신호 보냄
  const b0 = [{ x: .6, y: .45 }, { x: .6, y: .6 }, { x: 1.8, y: .6 }];
  g.api({ op: 'post', type: 'shot', d: { id: 'sUIxxxx1', mid: 'mPUSHUI1', by: 0, t: Date.now(), k: 0, before: b0, shot: {}, sum: { kind: 'no', pts: 0, tag: '실패', name: '제2적구 미스' }, after: b0 } });
  console.log('서버 신호', g.fetches.map(f => f.url));
  // 그 신호를 받은 셈 치고 서비스 워커에 push 전달 → 알림 내용 확인
  const cdp = await ctx.newCDPSession(p); await cdp.send('ServiceWorker.enable'); let regId = null;
  cdp.on('ServiceWorker.workerRegistrationUpdated', e => { for (const r of e.registrations) if (!r.isDeleted) regId = r.registrationId; });
  await p.waitForTimeout(800); await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:8765', registrationId: regId, data: '' }); await p.waitForTimeout(2500);
  const ns = await p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => ({ title: n.title, body: n.body, icon: n.icon, url: n.data && n.data.url })));
  console.log('폰 알림', JSON.stringify(ns, null, 1)); await p.screenshot({ path: '/tmp/claude-0/-home-user-SevenPokerClaude/92fa15e9-0cc4-591d-a9c6-67df18047070/scratchpad/noti.png' });
  console.log('errors', errs); await b.close(); srv.close(); })();
