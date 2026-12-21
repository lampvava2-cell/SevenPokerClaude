/* =====================================================================
   3D 리플레이 (v2.72) — 샷 분석기에서 고른 구간(3D 시작 ~ 3D 끝)을 Three.js 로 다시 보여 줌
   Replay3D.open({ frames, hz, duration, events, colors, names, theme, L, W, R, RAIL, CUSH, s, e, title })
   frames: 물리엔진 기록(공마다 x, y, z, 자세 쿼터니언 w x y z, 상태) · 카메라 5가지 · 손가락 회전/확대 · 속도 · 반복
   맛보기: engine/replay3d_mvp.html (샷 #77) 과 같은 그림
   ===================================================================== */
window.Replay3D = (() => {
  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const SPEEDS = [[1, '1배'], [0.5, '½배'], [0.25, '¼배'], [0.1, '⅒배']], SIDES = ['왼쪽 짧은 쿠션', '오른쪽 짧은 쿠션', '아래 긴 쿠션', '위 긴 쿠션'];
  const CAMS = [['behind', '🎯 큐 뒤'], ['follow', '🏃 따라가기'], ['low', '👀 옆 낮게'], ['top', '⬇ 위에서'], ['wide', '🏟 비스듬히 전체'], ['fly', '🚀 장외']];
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
  /* v2.84 3D 공 무늬: 실제 당구공처럼 작고 동그란 점 6개만(위·아래·앞·뒤·좌·우). 공 표면 기준으로 그려서 극 쪽에서도 타원으로 퍼지지 않음.
     (2D 화면의 점 표시는 lab2d 쪽이라 그대로) */
  function ballTex(c0, dot) { const w = 512, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = c0; g.fillRect(0, 0, w, h);
    g.fillStyle = dot; g.fillRect(0, 0, 1, 1); const dc = g.getImageData(0, 0, 1, 1).data; g.fillStyle = c0; g.fillRect(0, 0, 1, 1);
    const img = g.getImageData(0, 0, w, h), px = img.data, rad = 0.085, soft = 0.012, cr = Math.cos(rad + soft), A = dc[3] / 255;
    const C = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let j = 0; j < h; j++) { const th = (j + 0.5) / h * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let i = 0; i < w; i++) { const ph = (i + 0.5) / w * 2 * Math.PI, x = -Math.cos(ph) * st, y = ct, z = Math.sin(ph) * st; let best = -1;
        for (const d of C) { const dd = x * d[0] + y * d[1] + z * d[2]; if (dd > best) best = dd; }
        if (best < cr) continue; const ang = Math.acos(Math.min(1, best)), k = A * Math.max(0, Math.min(1, (rad + soft - ang) / (2 * soft))), o = (j * w + i) * 4;
        px[o] += (dc[0] - px[o]) * k; px[o + 1] += (dc[1] - px[o + 1]) * k; px[o + 2] += (dc[2] - px[o + 2]) * k; } }
    g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
  /* v2.82 장외 공: 물리엔진은 공이 쿠션선을 넘는 순간 계산을 멈춤 → 3D 화면에서만 그 순간 속도로 포물선을 이어 그림
     (레일 윗면·옆면에 부딪히면 튕기고, 당구장 바닥(다이 윗면 -0.75m)에 떨어져 몇 번 튀다 굴러 멈춤). 판정·물리엔진과는 무관. */
  const FLOOR = -0.75, ROOM = 1.5;   // 바닥 높이(다이 천 기준) · 레일 바깥에서 벽까지 거리(m)
  function flights() { const { L, W, R, RAIL, CUSH } = D, hz = D.hz, F = D.frames, rt = 0.05, zf = FLOOR + R, dt = 1 / 240;
    return (D.events || []).filter(e => e.type === 'offtable' && e.x !== undefined).map(e => { const k = e.i, o = k * 8;
      const i1 = Math.max(0, Math.min(F.length - 1, Math.floor(e.t * hz) - 1)), i0 = Math.max(0, i1 - 3);
      let x = e.x, y = e.y, z = e.z, vx = e.dx || 0, vy = e.dy || 0, vz = i1 > i0 ? (F[i1][o + 2] - F[i0][o + 2]) * hz / (i1 - i0) : 0, ang = 0, rest = false, floorT = null;
      const sp = Math.hypot(vx, vy) || 1, ax = [-vy / sp, vx / sp], pts = [];
      for (let n = 0; n < 240 * 5 && !rest; n++) { pts.push(x, y, z, ang);
        vz -= 9.81 * dt; x += vx * dt; y += vy * dt; z += vz * dt;
        const cx = Math.max(-RAIL, Math.min(L + RAIL, x)), cy = Math.max(-RAIL, Math.min(W + RAIL, y)), over = cx === x && cy === y, inPlay = x > -CUSH && x < L + CUSH && y > -CUSH && y < W + CUSH;
        const top = inPlay ? R : rt + R;   // 다이 안쪽이면 천, 바깥 테두리면 나무 레일 윗면
        if (over && z < top && z > top - 2 * R && vz < 0) { z = top; vz = -vz * 0.45; vx *= 0.85; vy *= 0.85; }
        else if (!over && z < rt) { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d < R && d > 0) { const nx = dx / d, ny = dy / d, vn = vx * nx + vy * ny; x = cx + nx * R; y = cy + ny * R; if (vn < 0) { vx -= 1.5 * vn * nx; vy -= 1.5 * vn * ny; } } }
        if (z < zf) { z = zf; if (vz < -0.3) { if (floorT === null) floorT = n * dt; vz = -vz * 0.5; vx *= 0.8; vy *= 0.8; }
          else { vz = 0; const s0 = Math.hypot(vx, vy), s1 = Math.max(0, s0 - 1.6 * dt); if (s0 > 0) { vx *= s1 / s0; vy *= s1 / s0; } if (s1 < 0.01) rest = true; } }
        const wx = RAIL + ROOM - R; if (x < -wx) { x = -wx; vx = Math.abs(vx) * 0.5; } if (x > L + wx) { x = L + wx; vx = -Math.abs(vx) * 0.5; } if (y < -wx) { y = -wx; vy = Math.abs(vy) * 0.5; } if (y > W + wx) { y = W + wx; vy = -Math.abs(vy) * 0.5; }   // 당구장 벽
        ang += Math.hypot(vx, vy) * dt / R; }
      return { k, t0: e.t, pts, n: pts.length / 4, T: pts.length / 4 * dt, floorT, ax, q0: e.q || [1, 0, 0, 0] }; }); }
  function flyAt(f, t) { if (!f || t < f.t0) return null; const i = Math.min(f.n - 1, Math.floor((t - f.t0) * 240)) * 4; return { x: f.pts[i], y: f.pts[i + 1], z: f.pts[i + 2], a: f.pts[i + 3] }; }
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
  function size() { if (!V || !V.r) return; const w = V.el.clientWidth || innerWidth, h = V.el.clientHeight || innerHeight; V.sw = V.el.clientWidth; V.sh = V.el.clientHeight;   /* v3.32 창분리 땐 오른쪽 칸 크기 */ V.r.setSize(w, h, false); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); }
  function scene() {   // 공 색·다이 색이 샷마다 달라질 수 있어 열 때마다 새로 만듦
    if (V.sc) V.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });   // 지난번 장면 정리
    const { L, W, R, RAIL, CUSH, theme } = D, sc = V.sc = new THREE.Scene(); sc.background = new THREE.Color(0x06080b); sc.fog = new THREE.Fog(0x06080b, 6, 14);
    sc.add(new THREE.HemisphereLight(0xfff4e0, 0x1a1410, 0.45)); { const rm = new THREE.PointLight(0xffe2b8, 0.55, 9); rm.position.set(L / 2, 1.9, -W / 2); sc.add(rm); }   // 방 전체 은은한 조명(바닥·벽)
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
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), std(0x4e3a28, .9)); fl.position.set(L / 2, W / 2, FLOOR);
    { const wm = std(0x4a3c30, .95), wd = RAIL + ROOM, wh = 2.4, lx = L + 2 * wd, ly = W + 2 * wd; box(lx, 0.04, wh, L / 2, -wd - 0.02, FLOOR + wh / 2, wm); box(lx, 0.04, wh, L / 2, W + wd + 0.02, FLOOR + wh / 2, wm); box(0.04, ly, wh, -wd - 0.02, W / 2, FLOOR + wh / 2, wm); box(0.04, ly, wh, L + wd + 0.02, W / 2, FLOOR + wh / 2, wm); }   /* 당구장 벽 */ fl.receiveShadow = true; G.add(fl);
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
      m.position.set(p.x, p.y, 0.002); G.add(m); return { m, e }; });
    V.ftr = V.fl.map(f => { const g = new THREE.BufferGeometry(), p = []; for (let i = 0; i < f.n; i++) p.push(f.pts[i * 4], f.pts[i * 4 + 1], f.pts[i * 4 + 2]); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: D.colors[f.k][0], transparent: true, opacity: .85 })); G.add(ln); return ln; });
    /* v3.61 심판 (꾸미기 전용, 역할 없음): 레고 · 마인크래프트 · 클래식 신사 중 하나가 열 때마다 무작위로, 다이 건너편 긴 쿠션 쪽 두 곳·왼쪽 짧은 쿠션 쪽 중 한 곳 바닥에 서서 다이 가운데를 봄 */
    V.ref = null;
    if (window.Referee3D) { const ks = ['lego', 'mc', 'classic'], g = Referee3D.make(THREE, ks[Math.floor(Math.random() * ks.length)]);
      const spots = [[L * 0.22, W + RAIL + 0.5], [L * 0.78, W + RAIL + 0.5], [-RAIL - 0.5, W * 0.75]]   /* 넓게 보기 카메라(앞쪽 오른편)와 먼 곳에만 → 배경에 보이기 쉬움 */, sp = spots[Math.floor(Math.random() * spots.length)];
      const p = W3(sp[0], sp[1], FLOOR), c = W3(L / 2, W / 2, 0); g.position.copy(p); g.rotation.y = Math.atan2(c.x - p.x, c.z - p.z);
      const ms = []; g.traverse(o => { if (o.isMesh) ms.push(o.material); }); sc.add(g); V.ref = { g, ms, op: 1, hy: 0 }; } }
  /* v3.61 심판이 공·다이를 가리지 않게: 카메라 → (보는 곳·공 셋·날아가는 공) 시선 중 하나라도 심판 몸(세로 막대 둘레 0.5m) 근처를 지나거나 카메라가 심판 가까이 오면
     빠르게 투명해졌다가 사라짐. 시선이 비면 천천히 다시 나타남. 고개는 수구를 따라 돌아감 */
  function refUpd(ps, fly0, now) { const r = V.ref; if (!r) return; const g = r.g, cam = V.cam.position, b0 = g.position.y, b1 = b0 + 1.85, RR = 0.5;
    const near = (x, y, z) => { const cy = Math.max(b0, Math.min(b1, y)); return Math.hypot(x - g.position.x, z - g.position.z, y - cy) < RR; };
    const tg = [V.o.tgt]; ps.forEach(b => { if (!b.off) tg.push(W3(b.x, b.y, b.z)); }); if (fly0) tg.push(W3(fly0.x, fly0.y, fly0.z));
    let block = near(cam.x, cam.y, cam.z);
    for (const t of tg) { if (block) break; for (let i = 1; i < 24; i++) { const u = i / 24; if (near(cam.x + (t.x - cam.x) * u, cam.y + (t.y - cam.y) * u, cam.z + (t.z - cam.z) * u)) { block = true; break; } } }
    r.op += ((block ? 0 : 1) - r.op) * (block ? 0.35 : 0.06); if (r.op < 0.02) r.op = block ? 0 : r.op;
    g.visible = r.op > 0.02; const tr = r.op < 0.99; r.ms.forEach(m => { if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = r.op; m.depthWrite = !tr; });
    if (!g.visible) return; g.userData.tick && g.userData.tick(now / 1000); const hd = g.userData.head;
    if (hd && ps[0]) { const lp = g.worldToLocal(W3(ps[0].x, ps[0].y, ps[0].z)); r.hy += (Math.max(-1, Math.min(1, Math.atan2(lp.x, lp.z))) - r.hy) * 0.08; hd.rotation.y = r.hy; } }
  function setCam(k, snap) { V.camKey = k; V.el.querySelectorAll('.cams [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k)); V.follow = k === 'follow'; V.track = k === 'follow' || k === 'low' || k === 'behind'; if (k === 'fly' && !V.fly) k = 'wide';
    const { L, W, R } = D, p = posAt(V.t)[0], [dx, dy] = cueDir(V.t), back = Math.atan2(-dx, dy), side = back + Math.PI / 2, portrait = (V.el.clientHeight || innerHeight) > (V.el.clientWidth || innerWidth);
    const G = { tgt: W3(p.x, p.y, R), r: 0.85, az: back, el: 0.32 };
    if (k === 'follow') Object.assign(G, { r: 0.6, el: 0.38 });
    if (k === 'low') { const c = W3(L / 2, W / 2, 0), s1 = [Math.sin(side), Math.cos(side)], toC = [c.x - G.tgt.x, c.z - G.tgt.z]; Object.assign(G, { r: 0.7, az: s1[0] * toC[0] + s1[1] * toC[1] > 0 ? side : side + Math.PI, el: 0.07 }); }
    if (k === 'top') Object.assign(G, { tgt: W3(L / 2, W / 2, 0), r: portrait ? 4.6 : 2.9, az: portrait ? Math.PI / 2 : 0, el: 1.55 });
    if (k === 'wide') Object.assign(G, { tgt: W3(L / 2, W / 2, 0), r: portrait ? 3.4 : 2.3, az: 0.5, el: 0.62 });
    if (k === 'fly' && V.fly) { const f = V.fly, i = Math.min(f.n - 1, Math.round((f.floorT ?? f.T) * 240)) * 4, ex = f.pts[0], ey = f.pts[1], lx = f.pts[i], ly = f.pts[i + 1];   // 공이 나간 자리 뒤·위(다이 쪽)에서 날아가는 쪽을 내려다봄
      let dx = lx - ex, dy = ly - ey, d = Math.hypot(dx, dy); if (d < 0.05) { dx = f.ax[1]; dy = -f.ax[0]; d = 1e-9 + Math.hypot(dx, dy); }
      let top = f.pts[2]; for (let j = 2; j < i; j += 4) top = Math.max(top, f.pts[j]); const span = Math.hypot(lx - ex, ly - ey);   // 가장 높이 뜬 높이까지 화면에 들어오게
      Object.assign(G, { tgt: W3(ex + dx * 0.6, ey + dy * 0.6, (top + FLOOR) / 2), r: 1.0 + span * 0.9 + (top - FLOOR) * 1.1, az: Math.atan2(-dx / d, dy / d), el: 0.95 }); }
    V.goal = G; if (snap) { V.o = { tgt: G.tgt.clone(), r: G.r, az: G.az, el: G.el }; V.goal = null; } }
  const lerpAng = (a, b, u) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * u; };
  function loop(now) { requestAnimationFrame(loop); if (!V.on) return; if (V.el.clientWidth !== V.sw || V.el.clientHeight !== V.sh) size(); const dt = Math.min(0.05, (now - V.lt) / 1000); V.lt = now; const { L, W, R } = D;
    if (V.play) { V.t += dt * V.spd; if (V.t >= V.e) { if (V.loop) V.t = V.s; else { V.t = V.e; V.play = false; pp(); } } }
    const ps = posAt(V.t), q = new THREE.Quaternion(), qb = new THREE.Quaternion();
    ps.forEach((b, k) => { const m = V.balls[k]; if (!m) return; m.visible = !b.off; m.position.set(b.x, b.y, b.z); q.set(b.qa[1], b.qa[2], b.qa[3], b.qa[0]); qb.set(b.qb[1], b.qb[2], b.qb[3], b.qb[0]); m.quaternion.copy(q.slerp(qb, b.u)); });
    const qr = new THREE.Quaternion(), axv = new THREE.Vector3(); let fly0 = null;
    V.fl.forEach((f, j) => { const m = V.balls[f.k], fp = flyAt(f, V.t); V.ftr[j].geometry.setDrawRange(0, fp ? Math.min(f.n, Math.floor((V.t - f.t0) * 240) + 1) : 0); if (!m || !fp) return;
      m.visible = true; m.position.set(fp.x, fp.y, fp.z); axv.set(f.ax[0], f.ax[1], 0); qr.setFromAxisAngle(axv, fp.a); q.set(f.q0[1], f.q0[2], f.q0[3], f.q0[0]); m.quaternion.copy(qr.multiply(q)); if (f.k === 0) fly0 = fp; });
    const n = Math.max(1, Math.round((V.t - V.s) * D.hz) + 1); V.trails.forEach(o => o.geometry.setDrawRange(0, Math.min(n, o.userData.n)));
    let txt = ''; V.rings.forEach(({ m, e }) => { const age = V.t - e.t, on = age >= 0 && age < 0.35; m.material.opacity = on ? 0.9 * (1 - age / 0.35) : 0; m.scale.setScalar(on ? 1 + age * 1.6 : 1);
      if (on && age < 0.25) txt = e.type === 'ball' ? `💥 ${D.names[e.i === 0 ? e.j : e.i] || '공'} 맞음` : `🧱 ${SIDES[e.side] || '쿠션'}`; });
    V.fl.forEach(f => { const a = V.t - f.t0; if (a >= 0 && a < 0.6) txt = `🚀 ${D.names[f.k] || '공'} 장외!`; if (f.floorT !== null && a >= f.floorT && a < f.floorT + 0.6) txt = `💥 ${D.names[f.k] || '공'} 바닥에 떨어짐`; });
    const et = q$('.ev'); if (txt && et.textContent !== txt) et.textContent = txt; et.style.opacity = txt ? 1 : 0;
    if (V.track) { const p = fly0 || ps[0]; if (V.goal) V.goal.tgt = W3(p.x, p.y, fly0 ? p.z : R); else V.o.tgt.lerp(W3(p.x, p.y, fly0 ? p.z : R), 0.15); if (V.follow && !V.goal) { const [dx, dy] = cueDir(V.t); V.o.az = lerpAng(V.o.az, Math.atan2(-dx, dy), 0.04); } }
    if (V.goal) { const g = V.goal, u = 0.12; V.o.tgt.lerp(g.tgt, u); V.o.r += (g.r - V.o.r) * u; V.o.az = lerpAng(V.o.az, g.az, u); V.o.el += (g.el - V.o.el) * u; if (Math.abs(g.r - V.o.r) < 0.002 && Math.abs(g.el - V.o.el) < 0.002) V.goal = null; }
    const o = V.o, cam = V.cam; cam.position.set(o.tgt.x + o.r * Math.cos(o.el) * Math.sin(o.az), o.tgt.y + o.r * Math.sin(o.el), o.tgt.z + o.r * Math.cos(o.el) * Math.cos(o.az));
    if (cam.position.y < 0.14 && o.tgt.y > -0.02) { cam.position.x = Math.max(0.04, Math.min(L - 0.04, cam.position.x)); cam.position.z = Math.max(-W + 0.04, Math.min(-0.04, cam.position.z)); cam.position.y = Math.max(R * 1.2, cam.position.y); }   // 낮은 카메라는 다이 안쪽에서
    cam.lookAt(o.tgt);
    refUpd(ps, fly0, now);
    const u = Math.max(0, Math.min(1, (V.t - V.s) / (V.e - V.s))) * 100; q$('.tf').style.width = u + '%'; q$('.th').style.left = u + '%';
    q$('.tt').innerHTML = fmt(V.t) + ' <small>/ ' + fmt(V.e) + ' · ' + (SPEEDS.find(s => s[0] === V.spd) || [0, ''])[1] + '</small>';
    V.r.render(V.sc, cam); big(); }
  /* v3.32 창분리 ON: 왼쪽 큰 다이 칸(#splitView)에도 같은 3D 장면을 같은 카메라 위치로 크게 (렌더러 하나 더, 장면은 공유) */
  let B = null;
  function big() { const sv = document.getElementById('splitView'), on = V.on && sv && sv.isConnected && document.body.classList.contains('split') && sv.clientWidth > 50 && sv.clientHeight > 50;
    if (!on) { if (B && B.c.style.display !== 'none') { B.c.style.display = 'none'; if (B.c.parentNode) { B.c.parentNode.querySelectorAll('.oriBtn').forEach(b => b.style.visibility = ''); B.c.remove(); } } return; }
    if (!B) { const c = document.createElement('canvas'); c.id = 'r3dBig'; c.setAttribute('aria-label', '3D 리플레이 크게 보기'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:3;background:#06080b';
      const r = new THREE.WebGLRenderer({ canvas: c, antialias: true }); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; B = { c, r, cam: V.cam.clone(), w: 0, h: 0 }; }
    if (B.c.parentNode !== sv) { sv.appendChild(B.c); sv.querySelectorAll('.oriBtn').forEach(b => b.style.visibility = 'hidden'); } B.c.style.display = 'block';
    const w = sv.clientWidth, h = sv.clientHeight; if (B.w !== w || B.h !== h) { B.r.setSize(w, h, false); B.w = w; B.h = h; }
    B.cam.position.copy(V.cam.position); B.cam.quaternion.copy(V.cam.quaternion); B.cam.fov = V.cam.fov; B.cam.aspect = w / h; B.cam.updateProjectionMatrix(); B.r.render(V.sc, B.cam); }
  function close() { if (!V) return; V.on = false; V.el.classList.remove('on'); big(); if (V.onClose) V.onClose(); }
  async function open(data) { await load(); D = data; if (!V) init();
    V.s = data.s; V.e = data.e; V.t = data.s; V.play = true; V.on = true; V.onClose = data.onClose; V.lt = performance.now();
    V.fl = flights(); V.fl.forEach(f => { if (data.e >= f.t0 - 0.03 && data.s <= f.t0 + f.T) V.e = Math.max(V.e, f.t0 + f.T + 0.4); });   // 장외 장면이 끝까지 보이게 구간 연장
    V.evs = (data.events || []).filter(e => (e.type === 'ball' || e.type === 'cushion') && (e.i === 0 || e.j === 0));
    V.fly = V.fl.filter(f => f.t0 >= V.s - f.T && f.t0 <= V.e).sort((a, b) => a.k - b.k)[0] || null; const fc = q$('.cams [data-k="fly"]'); if (fc) fc.hidden = !V.fly;
    q$('.ttl').textContent = (data.title ? data.title + ' · ' : '🎥 ') + fmt(V.s) + ' ~ ' + fmt(V.e) + (V.e > data.e + 1e-3 ? ' (장외 비행 포함)' : '');
    q$('.tks').innerHTML = V.evs.filter(e => e.t >= V.s && e.t <= V.e).map(e => `<i class="tk" style="left:${((e.t - V.s) / (V.e - V.s) * 100).toFixed(2)}%;background:${e.type === 'ball' ? '#ffb43a' : '#e9eef4'}"></i>`).join('') + V.fl.filter(f => f.t0 >= V.s && f.t0 <= V.e).map(f => `<i class="tk" style="left:${((f.t0 - V.s) / (V.e - V.s) * 100).toFixed(2)}%;background:#ff5a4a"></i>`).join('');
    scene(); V.el.classList.add('on'); size(); setCam(V.fly ? 'fly' : V.camKey && V.camKey !== 'fly' ? V.camKey : 'behind', true);   /* 장외가 들어 있으면 장외 카메라로 시작 */ pp(); spd(); }
  return { open, close, fmt, isOpen: () => !!(V && V.on), _v: () => V };
})();
