/* v2.78 깻잎 미리보기 (kkdemo.html): 혼자 연습하기 화면에 미리 찾아 둔 깻잎 샷(2적구를 0.2mm 차이로 비켜 감)을 넣고 그대로 재생 → 깻잎 이벤트 화면.
   실제 쿠폰은 발행하지 않음. 샷·배치는 물리엔진으로 찾은 것(2적구 자리만 수구 길 쪽으로 몇 cm 옮김) */
(() => { const K = {"shot": {"phi": 0.22400000000000017, "V": 3.9103126581467595, "a": 0.3, "b": 0.1, "elev": 0.08726646259971647, "stroke": "normal", "roll": 1}, "before": [{"x": 0.6274880146263997, "y": 0.35723442969913305}, {"x": 0.6168549614746939, "y": 0.6266951411831344}, {"x": 1.8359999999999999, "y": 0.612}], "ids": ["w", "o", "r"], "g": 0.204, "o": 1};
  /* v2.96 kkdemo.html?hak=1 → 핥았다 미리보기: 같은 샷에서 2적구만 수구 길 쪽으로 0.35mm 옮김 → 두께 약 0.13mm 로 스치며 득점 */
  const HAK = /[?&]hak=1/.test(location.search); if (HAK) K.before = [{"x": 0.627488, "y": 0.3572344}, {"x": 0.6169406, "y": 0.6270345}, {"x": 1.836, "y": 0.612}];
  const css = document.createElement('style'); css.textContent = `#kkBar{position:fixed;left:8px;right:8px;top:calc(6px + env(safe-area-inset-top,0px));z-index:60;background:#163a22f2;border:1px solid #6fd08c;border-radius:12px;padding:6px 9px;display:grid;gap:5px;font-size:12px;line-height:1.4;color:#e9f7ee}
#kkBar b{color:#b9f3c9}#kkBar .bt{display:flex;gap:6px}#kkBar button{flex:1;font:700 13.5px "IBM Plex Sans KR",sans-serif;border-radius:9px;border:1px solid #6fd08c;background:#1f4d2e;color:#fff;padding:6px 4px}
#topbar{visibility:hidden}`; document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'kkBar'; bar.innerHTML = HAK ? '<div>👅 <b>핥았다 미리보기</b> — 물리엔진으로 찾은 실제 샷이에요. 수구가 쿠션 3개를 지나 2적구를 아주 얇게(0.2mm 이하) 스치며 득점해요. 실제 쿠폰은 나오지 않아요.</div><div class="bt"><button type="button" id="kkGo">▶ 처음부터</button><button type="button" id="kkSlow">🐢 그 순간 느리게</button></div>' : '<div>🌿 <b>깻잎 미리보기</b> — 물리엔진으로 찾은 실제 샷이에요. 수구가 쿠션 3개를 지나 2적구를 <b>' + K.g.toFixed(3) + 'mm</b> 차이로 비켜 가요. 실제 쿠폰은 나오지 않아요.</div><div class="bt"><button type="button" id="kkGo">▶ 처음부터</button><button type="button" id="kkSlow">🐢 그 순간 느리게</button></div>';
  document.body.appendChild(bar);
  /* 배너 높이만큼 (숨긴) 위쪽 메뉴 자리를 늘려 다이가 배너 밑에서 시작하게 */
  { const tb = document.getElementById('topbar'); const fit = () => { if (tb) { tb.style.minHeight = (bar.getBoundingClientRect().bottom - tb.getBoundingClientRect().top + 2) + 'px'; } if (typeof resize === 'function') resize(); }; fit(); new ResizeObserver(fit).observe(bar); }
  let res = null;
  const setup = () => { if (play) return false; if (mode !== 'three') setMode('three'); balls = K.ids.map((id, k) => BP.makeBall(id, K.before[k].x, K.before[k].y, params)); before = balls.map(b => Object.assign({}, b, { q: b.q.slice() }));
    st.power = Math.pow(Math.max(0, (K.shot.V - 0.35) / 7.65), 1 / 1.6); st.phi = K.shot.phi; st.a = K.shot.a; st.b = K.shot.b; st.stroke = K.shot.stroke; st.elev = Math.round(K.shot.elev * 180 / Math.PI); buildPos(); ui(); draw();
    res = BP.simulate(simParams({}), balls.map(b => Object.assign({}, b, { q: b.q.slice() })), K.shot); res.shot = K.shot; res.before = K.before; res.mode = 'three';
    res.settleT = settleTime(res); res.ballStop = ballStops(res); res.hopT = firstHop(res); last = res; return true; };
  const go = slow => { if (!setup()) return; startPlay(res); if (slow) { const t0 = res.near[K.o].t; play.t = Math.max(0, t0 - 0.7); play.evi = res.events.findIndex(e => e.t > play.t); if (play.evi < 0) play.evi = res.events.length; play.speed = 0.12;
      const back = () => { if (!play || play.res !== res) return; if (play.t > t0 + 0.35) play.speed = 1; else requestAnimationFrame(back); }; requestAnimationFrame(back); } };
  window.onShotEnd = r => { if (r !== res) return; setTimeout(() => HAK ? kkaeShow(hakThick(r, hakScored(r)) ?? 0.13, '👀 미리보기 — 실제 쿠폰은 발행되지 않아요', false, 'hak') : kkaeShow(kkaeGap(r) ?? K.g, '👀 미리보기 — 실제 쿠폰은 발행되지 않아요'), 500); };
  document.getElementById('kkGo').onclick = () => go(false); document.getElementById('kkSlow').onclick = () => go(true);
  setTimeout(() => { setup(); setTimeout(() => go(false), 900); }, 700);
})();
