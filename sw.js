/* 탑 당구장 — 알림 담당 (서비스 워커)
   서버가 '내 차례' 신호를 보내면 깨어나서, 어느 경기의 누구 차례인지 서버에 물어본 뒤 폰 알림을 띄움.
   누른 사람·확인값은 메인 페이지가 'shotchat-me' 저장소에 넣어 둠 */
const MULTI_URL = 'https://script.google.com/macros/s/AKfycbyrRQZmCfURNEv1Q-UX18yKZQfaDXUrxmAyKkS0nfBJgPGtPmqkaN6iFVL_yrnMyxillg/exec';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function whoAmI() { try { const r = await (await caches.open('shotchat-me')).match('me'); return r ? await r.json() : null; } catch (e) { return null; } }
self.addEventListener('push', e => e.waitUntil((async () => {
  const me = await whoAmI(), who = me ? me.who : 0;
  let title = '🎱 내 차례입니다', body = '탑 당구장 — 칠 차례가 왔어요', url = './', tag = 'turn';
  try { const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
    const r = await (await fetch(MULTI_URL + '?op=mine&who=' + who + '&t=' + Date.now(), { signal: ctl.signal })).json(), g = (r.matches || [])[0];
    if (g) { const p = g.players, ls = g.lastShot, nm = i => `${i + 1}${p[i].name}`;
      const nx = r.next > 0 ? `#${r.next}` : '';   // v2.27 몇 번째 샷을 칠 차례인지 (샷 고유번호)
      title = `🎱 ${nm(who)} 차례입니다${nx ? ' · 샷 ' + nx : ''}`; body = `[${g.name || '경기'}] ` + (ls ? `${nm(ls.by)} #${ls.no} ${ls.tag} → 이제 내가 ${nx || '다음'} 샷을 칠 차례` : `첫 차례${nx ? ' · ' + nx + ' 샷' : ''}`);
      url = MULTI_URL + '?who=' + who + (me && me.k ? '&k=' + me.k : '') + '&m=' + g.id; tag = 'turn-' + g.id; }
    else { title = '🎱 탑 당구장'; body = '알림이 잘 연결되어 있습니다. (지금 내 차례인 경기는 없음)'; }
  } catch (err) { /* 서버에 못 물어보면 기본 문구 */ }
  await self.registration.showNotification(title, { body, icon: `icons/p${who}.png`, badge: 'icons/badge.png', tag, renotify: true, vibrate: [180, 90, 180], data: { url } });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow(e.notification.data && e.notification.data.url || './')); });
