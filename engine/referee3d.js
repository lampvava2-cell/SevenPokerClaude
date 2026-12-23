/* =====================================================================
   3D 리플레이 심판 (v3.60 시안) — 꾸미기 전용, 역할 없음
   Referee3D.make(THREE, kind) → THREE.Group (y 위쪽, 발바닥 = 0, 단위 m, 앞 = +z)
   kind: lego · mc · classic · chibi · robot   ·   g.userData.head = 고개 (공 쪽으로 돌리기용), g.userData.tick(t) = 숨쉬기 움직임
   복장: 당구 시합 심판 — 흰 셔츠 · 검은 조끼 · 검은 바지 · 나비넥타이 · 흰 장갑
   ===================================================================== */
window.Referee3D = (() => {
  const KINDS = [['lego', '레고'], ['mc', '마인크래프트'], ['classic', '클래식 신사'], ['chibi', '2등신 꼬마'], ['robot', '로봇']];
  function make(T, kind) {
    const g = new T.Group(), M = (c, r, m, e) => new T.MeshStandardMaterial({ color: c, roughness: r ?? 0.6, metalness: m ?? 0, emissive: e || 0 });
    const add = (geo, mat, x, y, z, par) => { const o = new T.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true; (par || g).add(o); return o; };
    const box = (w, h, d, mat, x, y, z, par) => add(new T.BoxGeometry(w, h, d), mat, x, y, z, par);
    const cyl = (rt, rb, h, mat, x, y, z, par, seg) => add(new T.CylinderGeometry(rt, rb, h, seg || 24), mat, x, y, z, par);
    const sph = (r, mat, x, y, z, par) => add(new T.SphereGeometry(r, 24, 16), mat, x, y, z, par);
    const piv = (x, y, z, par) => { const p = new T.Group(); p.position.set(x, y, z); (par || g).add(p); return p; };
    /* 나비넥타이: 삼각 날개 둘 + 매듭 (s = 크기, 앞쪽 z 위치) */
    /* v3.61 나비넥타이: 또렷한 빨간 리본 — 날개 둘(바깥이 넓은 사다리꼴 + 가운데 주름 홈) + 둥근 매듭, 살짝 빛나게. s = 전체 폭 */
    const RED = new T.MeshStandardMaterial({ color: 0xe0161f, roughness: 0.35, metalness: 0.05, emissive: 0x5a0408 }), RED2 = new T.MeshStandardMaterial({ color: 0xa50e15, roughness: 0.4, emissive: 0x2a0204 });
    const bow = (s, mat, x, y, z, par) => { const b = piv(x, y, z, par), h = s * 0.5, d = s * 0.16;
      const wing = new T.Shape(); wing.moveTo(0.06 * s, -0.12 * h); wing.lineTo(0.5 * s, -0.5 * h); wing.quadraticCurveTo(0.56 * s, 0, 0.5 * s, 0.5 * h); wing.lineTo(0.06 * s, 0.12 * h); wing.lineTo(0.06 * s, -0.12 * h);
      const wg = new T.ExtrudeGeometry(wing, { depth: d, bevelEnabled: true, bevelThickness: d * 0.35, bevelSize: s * 0.025, bevelSegments: 2, curveSegments: 8 }); wg.translate(0, 0, -d / 2);
      for (const sd of [-1, 1]) { const w = add(wg, RED, 0, 0, 0, b); w.scale.x = sd; w.rotation.y = sd * 0.18;
        const f = box(s * 0.26, s * 0.035, d * 0.5, RED2, sd * s * 0.3, 0, d * 0.75, b); f.rotation.z = sd * 0.05; }   // 가운데 주름
      const k = add(new T.SphereGeometry(s * 0.13, 16, 12), RED2, 0, 0, d * 0.35, b); k.scale.set(1, 1.25, 0.8); return b; };
    const pix = (w, h, rows, pal) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      rows.forEach((r, j) => [...r].forEach((ch, i) => { x.fillStyle = pal[ch] || '#f0f'; x.fillRect(i, j, 1, 1); }));
      const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; return t; };
    const WHITE = M(0xf4f2ec, 0.55), BLACK = M(0x16171b, 0.5), GLOVE = M(0xffffff, 0.45), SHOE = M(0x0b0b0d, 0.25, 0.1), TIE = M(0x101012, 0.35), SKIN = M(0xf1c7a2, 0.6);
    let head = null, breath = null;

    if (kind === 'lego') {   /* 레고 미니피규어 비율 (1단위 ≈ 4.4cm) */
      const u = 0.0447, Y = M(0xf6c90e, 0.3), P = M(0x1b1b1f, 0.3), Wp = M(0xf7f7f2, 0.3), Rd = M(0xb21d1d, 0.3); const L = piv(0, 0, 0);
      for (const sd of [-1, 1]) { box(5.8 * u, 11 * u, 6.5 * u, P, sd * 3.05 * u, 5.5 * u, 0.4 * u, L); box(5.8 * u, 1.2 * u, 7.6 * u, P, sd * 3.05 * u, 0.6 * u, 0.9 * u, L); }
      box(12.2 * u, 3 * u, 6.5 * u, P, 0, 12.5 * u, 0, L);
      const B = breath = piv(0, 14 * u, 0); const tor = add(new T.CylinderGeometry(6.2 * u * Math.SQRT2, 7.8 * u * Math.SQRT2, 12 * u, 4).rotateY(Math.PI / 4), P, 0, 6 * u, 0, B); tor.scale.set(1, 1, 0.52);
      { const sv = new T.Shape(); sv.moveTo(-2.6 * u, 12 * u); sv.lineTo(0, 3 * u); sv.lineTo(2.6 * u, 12 * u); sv.lineTo(-2.6 * u, 12 * u);   // 셔츠 앞판 (조끼 사이 V) — 앞면 기울기를 따라 붙임
        const vm = add(new T.ShapeGeometry(sv), Wp, 0, 0, 3.27 * u, B); vm.rotation.x = -0.07; vm.position.z = 3.27 * u + 0.84 * u; vm.geometry.translate(0, 0, 0); vm.position.set(0, 0, 4.1 * u); }
      for (let k = 0; k < 3; k++) sph(0.45 * u, Wp, 0, (1.3 + k * 1.1) * u, 3.95 * u + (1.3 + k * 1.1) * 0.07 * u * -1, B);
      bow(5.6 * u, Rd, 0, 11.1 * u, 3.9 * u, B);
      for (const sd of [-1, 1]) { const A = piv(sd * 6.6 * u, 11 * u, 0, B); A.rotation.z = sd * 0.12; A.rotation.x = -0.25; const ar = cyl(1.9 * u, 2.2 * u, 9 * u, Wp, 0, -4 * u, 0, A); ar.rotation.z = sd * 0.08;
        const hd = add(new T.TorusGeometry(1.4 * u, 0.75 * u, 10, 20, Math.PI * 1.5), Y, sd * 0.3 * u, -9.6 * u, 1 * u, A); hd.rotation.x = Math.PI / 2; hd.rotation.z = Math.PI * 0.25; }
      const H = head = piv(0, 26 * u, 0); cyl(2.4 * u, 2.4 * u, 1 * u, Y, 0, 0.5 * u, 0, H);
      cyl(4.9 * u, 4.9 * u, 9 * u, Y, 0, 5.5 * u, 0, H, 32); cyl(2.6 * u, 2.6 * u, 1.8 * u, Y, 0, 10.9 * u, 0, H, 24);
      const face = new T.Mesh(new T.CylinderGeometry(4.92 * u, 4.92 * u, 6 * u, 32, 1, true, -0.9, 1.8), new T.MeshStandardMaterial({ map: pix(18, 12, [
        '..................', '..................', '...bbb......bbb...', '..................', '....bb......bb....', '....bb......bb....', '..................', '..................',
        '....b........b....', '.....bb....bb.....', '.......bbbb.......', '..................'], { '.': 'rgba(0,0,0,0)', b: '#1a1a1a' }), transparent: true, roughness: 0.3 }));
      face.position.set(0, 5.5 * u, 0); H.add(face);
      const hair = cyl(5.25 * u, 5.25 * u, 3.4 * u, M(0x3a2414, 0.5), 0, 9.6 * u, -0.25 * u, H, 32); hair.scale.set(1, 1, 1.02);
    } else if (kind === 'mc') {   /* 마인크래프트: 1픽셀 ≈ 5.5cm, 모든 면에 픽셀 그림 */
      const p = 0.0547, NE = T.NearestFilter;
      const mats = faces => faces.map(f => typeof f === 'string' ? M(f, 0.8) : new T.MeshStandardMaterial({ map: f, roughness: 0.8 }));   // 순서: +x -x +y -y +z(앞) -z
      const pal = { s: '#e8b48c', h: '#4a2d16', e: '#ffffff', i: '#2b3fa8', m: '#9c5a46', w: '#f2f2ee', k: '#1c1c20', g: '#d9d9d4', b: '#111111', r: '#9d1c1c' };
      const faceT = pix(8, 8, ['hhhhhhhh', 'hhhhhhhh', 'hsssssss', 'ssssssss', 'seisseis', 'ssssssss', 'ssmmmmss', 'ssssssss'].map(r => r), pal);
      const backT = pix(8, 8, ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhs', 'ssssssss', 'ssssssss'], pal), sideT = pix(8, 8, ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhssss', 'hhssssss', 'ssssssss', 'ssssssss', 'ssssssss'], pal), topT = pix(8, 8, Array(8).fill('hhhhhhhh'), pal);
      const bodyF = pix(8, 12, ['kkwwwwkk', 'kkwwwwkk', 'kkwbbwkk', 'kkkwwkkk', 'kkkwwkkk', 'kkkbwkkk', 'kkkwwkkk', 'kkkbwkkk', 'kkkwwkkk', 'kkkkkkkk', 'kkkkkkkk', 'kkkkkkkk'], pal);
      const bodyB = pix(8, 12, Array(12).fill('kkkkkkkk'), pal), sideB = pix(4, 12, Array(12).fill('kkkk'), pal);
      const armF = pix(4, 12, ['wwww', 'wwww', 'wwww', 'wwww', 'wwww', 'wwww', 'wwww', 'wwww', 'gggg', 'eeee', 'eeee', 'eeee'], { ...pal, e: '#ffffff' });
      const legF = pix(4, 12, ['kkkk', 'kkkk', 'kkkk', 'kkkk', 'kkkk', 'kkkk', 'kkkk', 'kkkk', 'kkkk', 'kkkk', 'bbbb', 'bbbb'], pal);
      for (const sd of [-1, 1]) { const Lg = piv(sd * 2 * p, 12 * p, 0); add(new T.BoxGeometry(4 * p, 12 * p, 4 * p), mats([legF, legF, '#1c1c20', '#111', legF, legF]), 0, -6 * p, 0, Lg); }
      const B = breath = piv(0, 12 * p, 0); add(new T.BoxGeometry(8 * p, 12 * p, 4 * p), mats([sideB, sideB, bodyB, bodyB, bodyF, bodyB]), 0, 6 * p, 0, B);
      for (const sd of [-1, 1]) { const A = piv(sd * 6 * p, 12 * p, 0, B); A.rotation.x = -0.12; add(new T.BoxGeometry(4 * p, 12 * p, 4 * p), mats([armF, armF, '#f2f2ee', '#ffffff', armF, armF]), 0, -6 * p, 0, A); }
      const H = head = piv(0, 24 * p, 0); add(new T.BoxGeometry(8 * p, 8 * p, 8 * p), mats([sideT, sideT, topT, '#e8b48c', faceT, backT]), 0, 4 * p, 0, H);
      bow(3.6 * p, TIE, 0, 11.2 * p, 2.25 * p, B);   // 나비넥타이 (입체)
      void NE;
    } else if (kind === 'classic') {   /* 클래식 신사 심판: 실제 사람 비율 1.75m, 뒷짐 */
      const VEST = M(0x15161a, 0.45), PANTS = M(0x1b1c21, 0.6), HAIR = M(0x2a1d14, 0.5);
      for (const sd of [-1, 1]) { cyl(0.068, 0.058, 0.82, PANTS, sd * 0.1, 0.46, 0); const sh = box(0.1, 0.06, 0.25, SHOE, sd * 0.1, 0.03, 0.04); sh.geometry.translate(0, 0, 0); }
      cyl(0.17, 0.16, 0.12, PANTS, 0, 0.9, 0);
      const B = breath = piv(0, 0.92, 0);
      const tor = cyl(0.19, 0.165, 0.55, WHITE, 0, 0.29, 0, B); tor.scale.set(1, 1, 0.68);
      const vest = cyl(0.197, 0.172, 0.5, VEST, 0, 0.26, -0.004, B, 32); vest.scale.set(1, 1, 0.7);
      const vf = add(new T.CylinderGeometry(0.2, 0.175, 0.5, 32, 1, true, -0.38, 0.76), WHITE, 0, 0.27, 0.0, B); vf.scale.set(1.01, 1, 0.71);   // 셔츠가 보이는 V 앞판
      for (let k = 0; k < 3; k++) sph(0.009, M(0x222222, 0.3, 0.4), 0, 0.12 + k * 0.08, 0.13, B);
      cyl(0.05, 0.055, 0.08, SKIN, 0, 0.6, 0, B); cyl(0.058, 0.06, 0.04, WHITE, 0, 0.56, 0, B);   // 목 · 칼라
      const shd = sph(0.19, WHITE, 0, 0.555, 0, B); shd.scale.set(1.04, 0.3, 0.7);   // 둥근 어깨선
      bow(0.13, TIE, 0, 0.6, 0.085, B);
      for (const sd of [-1, 1]) { const A = piv(sd * 0.215, 0.5, 0, B); A.rotation.x = 0.35; A.rotation.z = sd * 0.1;   // 뒷짐: 팔을 뒤로
        cyl(0.05, 0.045, 0.3, WHITE, 0, -0.15, 0, A); const F = piv(0, -0.3, 0, A); F.rotation.x = 0.9; F.rotation.z = -sd * 0.6; cyl(0.043, 0.038, 0.27, WHITE, 0, -0.13, 0, F); sph(0.045, GLOVE, 0, -0.29, 0, F); }
      const H = head = piv(0, 0.62, 0, B); const hd = sph(0.11, SKIN, 0, 0.11, 0, H); hd.scale.set(0.92, 1.08, 1); H.scale.setScalar(1.12);
      const hr = add(new T.SphereGeometry(0.114, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), HAIR, 0, 0.125, -0.008, H); hr.scale.set(0.95, 1.05, 1.03); hr.rotation.x = -0.25;
      for (const sd of [-1, 1]) { sph(0.022, SKIN, sd * 0.1, 0.105, 0, H); sph(0.011, M(0x1a1a1a, 0.3), sd * 0.038, 0.13, 0.1, H); box(0.04, 0.008, 0.01, HAIR, sd * 0.038, 0.155, 0.1, H); }
      sph(0.016, SKIN, 0, 0.1, 0.112, H); box(0.045, 0.008, 0.01, M(0x9c5a46, 0.5), 0, 0.065, 0.102, H);
    } else if (kind === 'chibi') {   /* 2등신 꼬마: 큰 머리, 키 1.15m */
      const VEST = M(0x1d1e24, 0.5), HAIR = M(0x3b2416, 0.5);
      for (const sd of [-1, 1]) { cyl(0.06, 0.055, 0.26, VEST, sd * 0.075, 0.17, 0); const s = sph(0.07, SHOE, sd * 0.075, 0.035, 0.03); s.scale.set(0.9, 0.55, 1.3); }
      const B = breath = piv(0, 0.28, 0); const bd = sph(0.17, WHITE, 0, 0.13, 0, B); bd.scale.set(1, 1.05, 0.85);
      const vt = add(new T.SphereGeometry(0.173, 32, 16, Math.PI * 0.72, Math.PI * 1.56, Math.PI * 0.18, Math.PI * 0.6), VEST, 0, 0.13, 0, B); vt.scale.set(1, 1.05, 0.86);
      bow(0.075, M(0xc0262d, 0.35), 0, 0.28, 0.11, B);
      for (const sd of [-1, 1]) { const A = piv(sd * 0.16, 0.22, 0, B); A.rotation.z = sd * 0.5; cyl(0.04, 0.035, 0.16, WHITE, 0, -0.08, 0, A); sph(0.048, GLOVE, 0, -0.18, 0, A); }
      const H = head = piv(0, 0.58, 0); sph(0.27, SKIN, 0, 0.27, 0, H);
      const hr = add(new T.SphereGeometry(0.285, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), HAIR, 0, 0.3, -0.02, H); hr.rotation.x = -0.3;
      for (const sd of [-1, 1]) { const e = sph(0.045, M(0x1a1a22, 0.2), sd * 0.1, 0.25, 0.235, H); e.scale.set(0.8, 1.1, 0.5); sph(0.014, M(0xffffff, 0.1, 0, 0x666666), sd * 0.1 + 0.012, 0.27, 0.258, H);
        const ck = sph(0.035, M(0xf39a9a, 0.7), sd * 0.17, 0.18, 0.2, H); ck.scale.set(1, 0.6, 0.4); }
      const mo = add(new T.TorusGeometry(0.03, 0.007, 8, 16, Math.PI), M(0x7a3a2a, 0.5), 0, 0.17, 0.255, H); mo.rotation.z = Math.PI;
    } else {   /* robot: 은색 깡통 로봇, 조끼를 칠한 몸통 */
      const MET = M(0xb9c2cc, 0.35, 0.8), DARK = M(0x2a2f36, 0.4, 0.6), VEST = M(0x15161a, 0.4, 0.3), EYE = M(0x55e0ff, 0.2, 0, 0x2aa8d8);
      for (const sd of [-1, 1]) { cyl(0.06, 0.06, 0.62, MET, sd * 0.12, 0.38, 0); box(0.15, 0.08, 0.24, DARK, sd * 0.12, 0.04, 0.03); for (let k = 0; k < 3; k++) cyl(0.068, 0.068, 0.02, DARK, sd * 0.12, 0.2 + k * 0.17, 0); }
      const B = breath = piv(0, 0.72, 0); box(0.46, 0.56, 0.3, MET, 0, 0.3, 0, B);
      box(0.47, 0.5, 0.305, VEST, 0, 0.3, 0, B).scale.set(1, 1, 1); const sf = box(0.16, 0.5, 0.01, M(0xf4f2ec, 0.5), 0, 0.31, 0.156, B); sf.geometry.translate(0, 0, 0);
      for (let k = 0; k < 3; k++) sph(0.016, M(0xffcc33, 0.3, 0.5, 0x553300), 0, 0.16 + k * 0.09, 0.165, B);
      bow(0.07, M(0xc0262d, 0.3, 0.2), 0, 0.53, 0.17, B);
      for (const sd of [-1, 1]) { const A = piv(sd * 0.27, 0.52, 0, B); A.rotation.z = sd * 0.12; sph(0.06, DARK, 0, 0, 0, A); cyl(0.04, 0.04, 0.42, MET, 0, -0.22, 0, A); sph(0.06, GLOVE, 0, -0.46, 0, A); }
      const H = head = piv(0, 1.3, 0); cyl(0.05, 0.06, 0.06, DARK, 0, 0.02, 0, H); box(0.32, 0.26, 0.28, MET, 0, 0.18, 0, H);
      for (const sd of [-1, 1]) { const e = cyl(0.045, 0.045, 0.02, EYE, sd * 0.075, 0.2, 0.142, H); e.rotation.x = Math.PI / 2; cyl(0.03, 0.03, 0.05, DARK, sd * 0.17, 0.18, 0, H).rotation.z = Math.PI / 2; }
      box(0.14, 0.03, 0.01, DARK, 0, 0.1, 0.142, H); cyl(0.008, 0.008, 0.14, DARK, 0, 0.38, 0, H); sph(0.025, M(0xff4444, 0.3, 0, 0xaa1111), 0, 0.46, 0, H);
    }
    g.userData.head = head; const by = breath ? breath.position.y : 0;
    g.userData.tick = t => { if (breath) { breath.position.y = by + Math.sin(t * 1.7) * 0.004; breath.rotation.x = Math.sin(t * 1.7) * 0.01; } };
    return g; }
  /* v4.08 나무 입간판 심판: 얇은 나무판(두께 2.5cm, 나무 테두리) 앞면에 그림을 붙이고, 뒤에 받침다리로 세움. img = 그림 주소 (세로로 긴 그림 권장)
     그림 비율에 맞춰 판 크기를 정함 (높이 최대 1.7m, 폭 최대 1.0m). 고개 없음 → 판 전체가 다이 가운데를 봄 */
  function board(T, img) { const g = new T.Group(), M = (c, r, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r ?? 0.7 }, o || {}));
    const WOOD = M(0x9a6a3c, 0.75), EDGE = M(0x6e4524, 0.6), BACK = M(0x8a5c33, 0.85), th = 0.025, lift = 0.06;
    const add = (geo, mat, x, y, z, par) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (par || g).add(o); return o; };
    const fit = (ar) => { const h = Math.min(1.7, 1.0 * ar), w = h / ar; return [w, h]; };
    const pan = new T.Group(); g.add(pan); pan.rotation.x = -0.07;   // 살짝 뒤로 기댄 입간판
    let face = null;
    const build = (ar, tx) => { while (pan.children.length) pan.remove(pan.children[0]); const [w, h] = fit(ar), fr = 0.03;
      add(new T.BoxGeometry(w + 2 * fr, h + 2 * fr, th), [EDGE, EDGE, EDGE, EDGE, WOOD, BACK], 0, lift + h / 2 + fr, 0, pan);   // 나무판 (+ 둘레 테두리)
      face = add(new T.PlaneGeometry(w, h), tx ? new T.MeshStandardMaterial({ map: tx, roughness: 0.55 }) : M(0xf4ecd8, 0.8), 0, lift + h / 2 + fr, th / 2 + 0.0015, pan); face.castShadow = false;
      for (const sx of [-1, 1]) add(new T.BoxGeometry(0.08, 0.05, 0.3), EDGE, sx * w * 0.32, 0.025, -0.04);   // 바닥 받침 둘
      const leg = add(new T.BoxGeometry(0.06, h * 0.75, 0.02), BACK, 0, lift + h * 0.36, -0.2, pan); leg.rotation.x = 0.42;   // 뒤 받침다리
      ms.length = 0; g.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => ms.includes(m) || ms.push(m)); }); };
    const ms = []; g.userData.mats = ms; build(1.6, null);
    if (img) new T.TextureLoader().load(img, tx => { tx.encoding = T.sRGBEncoding; tx.anisotropy = 8; build(tx.image.height / tx.image.width, tx); g.userData.onMats && g.userData.onMats(ms); });
    g.userData.head = null; g.userData.tick = null; return g; }
  return { KINDS, make, board }; })();
