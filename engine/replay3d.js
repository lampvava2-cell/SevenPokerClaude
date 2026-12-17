/* =====================================================================
   3D 리플레이 (v2.72) — 샷 분석기에서 고른 구간(3D 시작 ~ 3D 끝)을 Three.js 로 다시 보여 줌
   Replay3D.open({ frames, hz, duration, events, colors, names, theme, L, W, R, RAIL, CUSH, s, e, title })
   frames: 물리엔진 기록(공마다 x, y, z, 자세 쿼터니언 w x y z, 상태) · 카메라 5가지 · 손가락 회전/확대 · 속도 · 반복
   맛보기: engine/replay3d_mvp.html (샷 #77) 과 같은 그림
   ===================================================================== */
window.Replay3D = (() => {
  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const SPEEDS = [[1, '1배'], [0.5, '½배'], [0.25, '¼배'], [0.1, '⅒배']], SIDES = ['왼쪽 짧은 쿠션', '오른쪽 짧은 쿠션', '아래 긴 쿠션', '위 긴 쿠션'];
  const CAMS = [['behind', '🎯 큐 뒤'], ['follow', '🏃 따라가기'], ['low', '👀 옆 낮게'], ['top', '⬇ 위에서'], ['wide', '🏟 비스듬히 전체']];
  const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  let V = null, D = null, loading = null;
  const load = () => loading || (loading = new Promise((ok, no) => { if (window.THREE) return ok(); const s = document.createElement('script'); s.src = THREE_URL; s.onload = () => ok(); s.onerror = () => { loading = null; no(new Error('three')); }; document.head.appendChild(s); }));
  const css = `#r3d{position:fixed;inset:0;z-index:200;background:#06080b;display:none;font-family:"IBM Plex Sans KR",sans-serif;color:#e9eef4}#r3d.on{display:block}
#r3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
#r3d .top{position:absolute;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top,0px)) 8px 6px;display:grid;gap:6px;background:linear-gradient(#000a,#0000)}
#r3d .hd{display:flex;justify-content:space-between;align-items:center;gap:8px}#r3d .hd b{font-size:14px}
#r3d .x{width:38px;height:38px;border-radius:50%;border:1px solid #2c3642;background:#1d2530cc;color:#e9eef4;font-size:17px}
#r3d .chip{font:600 13px "IBM Plex Sans KR",sans-serif;background:#1d2530d9;color:#e9eef4;border:1px solid #2c3642;border-radius:999px;padding:6px 11px;white-space:nowrap}#r3d .chip.on{background:#e2b04a;color:#1b1203;border-color:#e2b04a}
#r3d .cams{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
#r3d .bot{position:absolute;left:0;right:0;bottom:0;padding:6px 10px calc(10px + env(safe-area-inset-bottom,0px));background:linear-gradient(#0000,#000c 40%);display:grid;gap:6px}
#r3d .tl{display:grid;grid-template-columns:auto auto 1fr;gap:8px;align-items:center;background:#161c24e6;border:1px solid #2c3642;border-radius:12px;padding:6px 10px;user-select:none}
#r3d .pp{width:38px;height:38px;border-radius:50%;border:0;background:#e2b04a;color:#1b1203;font-size:16px;padding:0}
#r3d .tt{font:700 16px/1 "Barlow Condensed",sans-serif;font-variant-numeric:tabular-nums;color:#ffd77a;white-space:nowrap}#r3d .tt small{color:#9aa6b2;font-size:12.5px;font-weight:600}
#r3d .tr{position:relative;height:34px;touch-action:none}#r3d .tb{position:absolute;left:0;right:0;top:15px;height:4px;border-radius:2px;background:#2c3642}
#r3d .tf{position:absolute;left:0;top:15px;height:4px;border-radius:2px;background:#e2b04a;width:0}#r3d .tk{position:absolute;top:11px;width:2px;height:12px;margin-left:-1px;border-radius:1px}
#r3d .th{position:absolute;top:7px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:#ffd77a;box-shadow:0 0 0 4px rgba(255,215,122,.25)}
#r3d .spd{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}#r3d .hint{font-size:11.5px;color:#9aa6b2;text-align:center}
#r3d .ev{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font:800 20px "IBM Plex Sans KR",sans-serif;color:#ffd77a;text-shadow:0 2px 8px #000;pointer-events:none;opacity:0;transition:opacity .25s;white-space:nowrap}`;
  function dom() { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const el = document.createElement('div'); el.id = 'r3d'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '3D 리플레이');
    el.innerHTML = `<canvas></canvas><div class="ev"></div><div class="top"><div class="hd"><b class="ttl">🎥 3D 리플레이</b><button type="button" class="x" aria-label="닫기">✕</button></div><div class="cams">${CAMS.map(([k, n]) => `<button type="button" class="chip" data-k="${k}">${n}</button>`).join('')}</div></div>
      <div class="bot"><div class="tl"><button type="button" class="pp" aria-label="정지">⏸</button><span class="tt"></span><div class="tr" role="slider" aria-label="3D 구간 시간"><div class="tb"></div><div class="tks"></div><div class="tf"></div><div class="th"></div></div></div>
      <div class="spd">${SPEEDS.map(([v, n]) => `<button type="button" class="chip" data-v="${v}">${n}</button>`).join('')}<button type="button" class="chip on lp">🔁 반복</button></div><div class="hint">한 손가락으로 끌면 돌려 보기 · 두 손가락으로 확대/축소</div></div>`;
    document.body.appendChild(el); return el; }
  const q$ = s => V.el.querySelector(s);
  function posAt(t) { const F = D.frames, fi = Math.max(0, Math.min(F.length - 1, t * D.hz)), a = Math.floor(fi), b = Math.min(F.length - 1, a + 1), u = fi - a, fa = F[a], fb = F[b], out = [];
    for (let k = 0; k < fa.length / 8; k++) { const o = k * 8; out.push({ x: fa[o] + (fb[o] - fa[o]) * u, y: fa[o + 1] + (fb[o + 1] - fa[o + 1]) * u, z: fa[o + 2] + (fb[o + 2] - fa[o + 2]) * u, qa: [fa[o + 3], fa[o + 4], fa[o + 5], fa[o + 6]], qb: [fb[o + 3], fb[o + 4], fb[o + 5], fb[o + 6]], u, off: fa[o + 7] > 1.5 }); }
    return out; }
  const W3 = (x, y, z) => new THREE.Vector3(x, z, -y);   // 물리 좌표(x 긴 쪽, y 짧은 쪽, z 위) → 3D 화면 좌표
  function cueDir(t) { const a = posAt(t)[0], b = posAt(Math.min(D.duration, t + 0.06))[0]; let dx = b.x - a.x, dy = b.y - a.y; if (Math.hypot(dx, dy) < 1e-4) { const c = posAt(Math.max(0, t - 0.06))[0]; dx = a.x - c.x; dy = a.y - c.y; } const n = Math.hypot(dx, dy) || 1; return [dx / n, dy / n]; }
  function ballTex(c0, dot) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = c0; g.fillRect(0, 0, 256, 128);
    g.fillStyle = dot; [[32, 64], [96, 64], [160, 64], [224, 64], [64, 26], [192, 26], [64, 102], [192, 102], [128, 8], [128, 120]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, y < 20 || y > 108 ? 30 : 9, 9, 0, 0, 7); g.fill(); });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  function init() { V = { el: dom(), loop: true, spd: 0.25 }; const c = q$('canvas'), r = V.r = new THREE.WebGLRenderer({ canvas: c, antialias: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    V.cam = new THREE.PerspectiveCamera(45, 1, 0.01, 40);
    let pts = new Map(), pd = 0; c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); V.goal = null; });
    c.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const p0 = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { V.o.az -= (e.clientX - p0[0]) * 0.008; V.o.el = Math.max(0.03, Math.min(1.53, V.o.el + (e.clientY - p0[1]) * 0.006)); }
      else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) V.o.r = Math.max(0.15, Math.min(6, V.o.r * pd / d)); pd = d; } });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pd = 0; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); V.o.r = Math.max(0.15, Math.min(6, V.o.r * (1 + e.deltaY * 0.001))); }, { passive: false });
    const tr = q$('.tr'); let drag = false; const at = e => { const b = tr.getBoundingClientRect(); V.t = V.s + Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * (V.e - V.s); };
    tr.addEventListener('pointerdown', e => { drag = true; tr.setPointerCapture(e.pointerId); V.wp = V.play; V.play = false; at(e); }); tr.addEventListener('pointermove', e => { if (drag) at(e); });
    const tup = () => { if (drag) { drag = false; if (V.wp) V.play = true; pp(); } }; tr.addEventListener('pointerup', tup); tr.addEventListener('pointercancel', tup);
    q$('.pp').onclick = () => { if (!V.play && V.t >= V.e - 1e-3) V.t = V.s; V.play = !V.play; pp(); };
    q$('.x').onclick = close;
    V.el.querySelectorAll('.spd [data-v]').forEach(b => b.onclick = () => { V.spd = +b.dataset.v; spd(); });
    q$('.lp').onclick = () => { V.loop = !V.loop; q$('.lp').classList.toggle('on', V.loop); };
    V.el.querySelectorAll('.cams [data-k]').forEach(b => b.onclick = () => setCam(b.dataset.k));
    window.addEventListener('resize', size); requestAnimationFrame(loop); }
  const pp = () => { const b = q$('.pp'); b.textContent = V.play ? '⏸' : '▶'; b.setAttribute('aria-label', V.play ? '정지' : '재생'); };
  const spd = () => V.el.querySelectorAll('.spd [data-v]').forEach(b => b.classList.toggle('on', +b.dataset.v === V.spd));
  function size() { if (!V || !V.r) return; const w = innerWidth, h = innerHeight; V.r.setSize(w, h, false); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); }
  function scene() {   // 공 색·다이 색이 샷마다 달라질 수 있어 열 때마다 새로 만듦
    if (V.sc) V.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });   // 지난번 장면 정리
    const { L, W, R, RAIL, CUSH, theme } = D, sc = V.sc = new THREE.Scene(); sc.background = new THREE.Color(0x06080b); sc.fog = new THREE.Fog(0x06080b, 6, 14);
    sc.add(new THREE.HemisphereLight(0xfff4e0, 0x1a1410, 0.45));
    const lamp = new THREE.DirectionalLight(0xffffff, 0.9); lamp.position.set(L / 2 - 0.4, 2.6, -W / 2 + 0.5); lamp.target.position.set(L / 2, 0, -W / 2); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 1024);
    Object.assign(lamp.shadow.camera, { left: -1.8, right: 1.8, top: 1.1, bottom: -1.1, near: 0.5, far: 5 }); lamp.shadow.bias = -0.0005; sc.add(lamp, lamp.target);
    const fill = new THREE.PointLight(0xffe6c0, 0.35, 8); fill.position.set(L / 2 + 0.8, 1.6, -W / 2 - 0.6); sc.add(fill);
    const G = V.G = new THREE.Group(); G.rotation.x = -Math.PI / 2; sc.add(G);
    const std = (col, rough, metal) => new THREE.MeshStandardMaterial({ color: col, roughness: rough ?? .8, metalness: metal ?? 0 });
    const box = (w, h, d, x, y, z, m, shadow) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.receiveShadow = true; if (shadow) o.castShadow = true; G.add(o); return o; };
    const cloth = std(theme.cloth, .95), cush = std(theme.cushion, .9), wood = std(theme.wood, .55, .05), dark = std(0x1c120a, .7);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(L + 2 * CUSH, W + 2 * CUSH), cloth); cl.position.set(L / 2, W / 2, 0); cl.receiveShadow = true; G.add(cl);
    const ch = 0.037; box(L + 2 * CUSH, CUSH, ch, L / 2, -CUSH / 2, ch / 2, cush); box(L + 2 * CUSH, CUSH, ch, L / 2, W + CUSH / 2, ch / 2, cush); box(CUSH, W, ch, -CUSH / 2, W / 2, ch / 2, cush); box(CUSH, W, ch, L + CUSH / 2, W / 2, ch / 2, cush);
    const rw = RAIL - CUSH, rt = 0.05, rh = 0.16; box(L + 2 * RAIL, rw, rh, L / 2, -CUSH - rw / 2, rt - rh / 2, wood, true); box(L + 2 * RAIL, rw, rh, L / 2, W + CUSH + rw / 2, rt - rh / 2, wood, true);
    box(rw, W + 2 * CUSH, rh, -CUSH - rw / 2, W / 2, rt - rh / 2, wood, true); box(rw, W + 2 * CUSH, rh, L + CUSH + rw / 2, W / 2, rt - rh / 2, wood, true);
    box(L + 2 * RAIL - 0.04, W + 2 * RAIL - 0.04, 0.55, L / 2, W / 2, -0.11 - 0.275, dark);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), std(0x15100c, 1)); fl.position.set(L / 2, W / 2, -0.75); fl.receiveShadow = true; G.add(fl);
    const dmat = new THREE.MeshStandardMaterial({ color: theme.diamond, roughness: .3, metalness: .4 }), dg = new THREE.CylinderGeometry(0.008, 0.008, 0.002, 16), dm = CUSH + rw / 2;
    const dia = (x, y) => { const o = new THREE.Mesh(dg, dmat); o.rotation.x = Math.PI / 2; o.position.set(x, y, rt + 0.001); G.add(o); };
    for (let i = 0; i <= 8; i++) { dia(i * L / 8, -dm); dia(i * L / 8, W + dm); } for (let j = 0; j <= 4; j++) { dia(-dm, j * W / 4); dia(L + dm, j * W / 4); }
    V.balls = D.colors.map((c, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), new THREE.MeshStandardMaterial({ map: ballTex(c[0], k === 0 ? '#d23a2e' : 'rgba(30,10,5,.55)'), roughness: .18 })); m.castShadow = true; G.add(m); return m; });
    // 지나온 길(진하게) · 갈 길(흐리게) · 맞는 순간 고리
    const F = D.frames, a = Math.floor(V.s * D.hz), b = Math.min(F.length - 1, Math.ceil(V.e * D.hz)); V.trails = [];
    for (let k = 0; k < V.balls.length; k++) { const p = []; for (let i = a; i <= b; i++) p.push(F[i][k * 8], F[i][k * 8 + 1], 0.0015);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      G.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: D.colors[k][0], transparent: true, opacity: .22 }))); const done = new THREE.Line(g.clone(), new THREE.LineBasicMaterial({ color: D.colors[k][0], transparent: true, opacity: .9 })); done.userData.n = b - a + 1; G.add(done); V.trails.push(done); }
    V.rings = V.evs.filter(e => e.t >= V.s && e.t <= V.e).map(e => { const p = posAt(e.t)[0], m = new THREE.Mesh(new THREE.RingGeometry(R * 1.2, R * 1.55, 40), new THREE.MeshBasicMaterial({ color: e.type === 'ball' ? 0xffb43a : 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      m.position.set(p.x, p.y, 0.002); G.add(m); return { m, e }; }); }
  function setCam(k, snap) { V.camKey = k; V.el.querySelectorAll('.cams [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k)); V.follow = k === 'follow'; V.track = k === 'follow' || k === 'low' || k === 'behind';
    const { L, W, R } = D, p = posAt(V.t)[0], [dx, dy] = cueDir(V.t), back = Math.atan2(-dx, dy), side = back + Math.PI / 2, portrait = innerHeight > innerWidth;
    const G = { tgt: W3(p.x, p.y, R), r: 0.85, az: back, el: 0.32 };
    if (k === 'follow') Object.assign(G, { r: 0.6, el: 0.38 });
    if (k === 'low') { const c = W3(L / 2, W / 2, 0), s1 = [Math.sin(side), Math.cos(side)], toC = [c.x - G.tgt.x, c.z - G.tgt.z]; Object.assign(G, { r: 0.7, az: s1[0] * toC[0] + s1[1] * toC[1] > 0 ? side : side + Math.PI, el: 0.07 }); }
    if (k === 'top') Object.assign(G, { tgt: W3(L / 2, W / 2, 0), r: portrait ? 4.6 : 2.9, az: portrait ? Math.PI / 2 : 0, el: 1.55 });
    if (k === 'wide') Object.assign(G, { tgt: W3(L / 2, W / 2, 0), r: portrait ? 3.4 : 2.3, az: 0.5, el: 0.62 });
    V.goal = G; if (snap) { V.o = { tgt: G.tgt.clone(), r: G.r, az: G.az, el: G.el }; V.goal = null; } }
  const lerpAng = (a, b, u) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * u; };
  function loop(now) { requestAnimationFrame(loop); if (!V.on) return; const dt = Math.min(0.05, (now - V.lt) / 1000); V.lt = now; const { L, W, R } = D;
    if (V.play) { V.t += dt * V.spd; if (V.t >= V.e) { if (V.loop) V.t = V.s; else { V.t = V.e; V.play = false; pp(); } } }
    const ps = posAt(V.t), q = new THREE.Quaternion(), qb = new THREE.Quaternion();
    ps.forEach((b, k) => { const m = V.balls[k]; if (!m) return; m.visible = !b.off; m.position.set(b.x, b.y, b.z); q.set(b.qa[1], b.qa[2], b.qa[3], b.qa[0]); qb.set(b.qb[1], b.qb[2], b.qb[3], b.qb[0]); m.quaternion.copy(q.slerp(qb, b.u)); });
    const n = Math.max(1, Math.round((V.t - V.s) * D.hz) + 1); V.trails.forEach(o => o.geometry.setDrawRange(0, Math.min(n, o.userData.n)));
    let txt = ''; V.rings.forEach(({ m, e }) => { const age = V.t - e.t, on = age >= 0 && age < 0.35; m.material.opacity = on ? 0.9 * (1 - age / 0.35) : 0; m.scale.setScalar(on ? 1 + age * 1.6 : 1);
      if (on && age < 0.25) txt = e.type === 'ball' ? `💥 ${D.names[e.i === 0 ? e.j : e.i] || '공'} 맞음` : `🧱 ${SIDES[e.side] || '쿠션'}`; });
    const et = q$('.ev'); if (txt && et.textContent !== txt) et.textContent = txt; et.style.opacity = txt ? 1 : 0;
    if (V.track) { const p = ps[0]; if (V.goal) V.goal.tgt = W3(p.x, p.y, R); else V.o.tgt.lerp(W3(p.x, p.y, R), 0.15); if (V.follow && !V.goal) { const [dx, dy] = cueDir(V.t); V.o.az = lerpAng(V.o.az, Math.atan2(-dx, dy), 0.04); } }
    if (V.goal) { const g = V.goal, u = 0.12; V.o.tgt.lerp(g.tgt, u); V.o.r += (g.r - V.o.r) * u; V.o.az = lerpAng(V.o.az, g.az, u); V.o.el += (g.el - V.o.el) * u; if (Math.abs(g.r - V.o.r) < 0.002 && Math.abs(g.el - V.o.el) < 0.002) V.goal = null; }
    const o = V.o, cam = V.cam; cam.position.set(o.tgt.x + o.r * Math.cos(o.el) * Math.sin(o.az), o.tgt.y + o.r * Math.sin(o.el), o.tgt.z + o.r * Math.cos(o.el) * Math.cos(o.az));
    if (cam.position.y < 0.14) { cam.position.x = Math.max(0.04, Math.min(L - 0.04, cam.position.x)); cam.position.z = Math.max(-W + 0.04, Math.min(-0.04, cam.position.z)); cam.position.y = Math.max(R * 1.2, cam.position.y); }   // 낮은 카메라는 다이 안쪽에서
    cam.lookAt(o.tgt);
    const u = Math.max(0, Math.min(1, (V.t - V.s) / (V.e - V.s))) * 100; q$('.tf').style.width = u + '%'; q$('.th').style.left = u + '%';
    q$('.tt').innerHTML = fmt(V.t) + ' <small>/ ' + fmt(V.e) + ' · ' + (SPEEDS.find(s => s[0] === V.spd) || [0, ''])[1] + '</small>';
    V.r.render(V.sc, cam); }
  function close() { if (!V) return; V.on = false; V.el.classList.remove('on'); if (V.onClose) V.onClose(); }
  async function open(data) { await load(); D = data; if (!V) init();
    V.s = data.s; V.e = data.e; V.t = data.s; V.play = true; V.on = true; V.onClose = data.onClose; V.lt = performance.now();
    V.evs = (data.events || []).filter(e => (e.type === 'ball' || e.type === 'cushion') && (e.i === 0 || e.j === 0));
    q$('.ttl').textContent = (data.title ? data.title + ' · ' : '🎥 ') + fmt(V.s) + ' ~ ' + fmt(V.e);
    q$('.tks').innerHTML = V.evs.filter(e => e.t >= V.s && e.t <= V.e).map(e => `<i class="tk" style="left:${((e.t - V.s) / (V.e - V.s) * 100).toFixed(2)}%;background:${e.type === 'ball' ? '#ffb43a' : '#e9eef4'}"></i>`).join('');
    scene(); V.el.classList.add('on'); size(); setCam(V.camKey || 'behind', true); pp(); spd(); }
  return { open, close, fmt, isOpen: () => !!(V && V.on) };
})();
