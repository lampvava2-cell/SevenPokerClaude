/* =====================================================================
   v4.07 3D 리플레이 심판 시안 2 — 드래곤볼 캐릭터 (꾸미기 전용, 시안)
   RefereeDB.make(THREE, kind) → THREE.Group (y 위쪽, 발바닥 = 0, 단위 m, 앞 = +z)
   kind: ann(천하제일무도회 아나운서) · roshi(무천도사) · satan(미스터 사탄) · piccolo(피콜로)
   레고처럼 네모 블록이 아니라, 매끈한 몸통(회전체) + 굵기가 변하는 팔다리 + 관절 구 로 사람 체형을 만듦
   g.userData.head = 고개(공 쪽으로 돌리기용), g.userData.tick(t) = 숨쉬기
   ===================================================================== */
window.RefereeDB = (() => {
  const KINDS = [['ann', '무도회 아나운서'], ['roshi', '무천도사'], ['satan', '미스터 사탄'], ['piccolo', '피콜로']];
  function make(T, kind) {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const M = (c, r, m, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r ?? 0.6, metalness: m ?? 0 }, o || {}));
    const mesh = (geo, mat, par) => { const o = new T.Mesh(geo, mat); o.castShadow = true; o.receiveShadow = true; (par || body).add(o); return o; };
    const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
    const sph = (r, mat, p, s, par, seg) => { const o = mesh(new T.SphereGeometry(r, seg || 32, Math.round((seg || 32) * 0.7)), mat, par); o.position.copy(p); if (s) o.scale.set(s[0], s[1], s[2]); return o; };
    /* 굵기가 a→b 로 변하는 원기둥 + 양끝 관절 구 (매끈한 팔다리) */
    const limb = (a, b, ra, rb, mat, par, cap) => { const d = b.clone().sub(a), L = d.length(), o = mesh(new T.CylinderGeometry(rb, ra, L, 28, 1, true), mat, par);
      o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); if (cap !== false) { sph(ra, mat, a, null, par, 24); sph(rb, mat, b, null, par, 24); } return o; };
    /* 회전체 (몸통·머리카락·수염 등): pts = [[반지름, 높이]...], sz = 앞뒤 납작 비율 */
    const lathe = (pts, mat, sz, par, y0) => { const o = mesh(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 40), mat, par); o.scale.z = sz || 1; if (y0) o.position.y = y0; return o; };
    const piv = (p, par) => { const q = new T.Group(); q.position.copy(p); (par || body).add(q); return q; };
    const tex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };

    /* ---------- 캐릭터별 설정 ---------- */
    const C = {
      ann: { h: 1.0, skin: 0xf2c9a5, top: 0x8c8f96, pants: 0x5d6067, shoe: 0x1b1b1e, hand: 'skin', sleeve: 'top' },
      roshi: { h: 0.9, skin: 0xf0c49c, top: 'aloha', pants: 0xd9c49a, shoe: 0x6b4a2a, hand: 'skin', sleeve: 'top', bare: true },
      satan: { h: 1.04, skin: 0xe8b88e, top: 0xf2efe6, pants: 0xf2efe6, shoe: 0x262626, hand: 'skin', sleeve: 'skin', broad: 1.15 },
      piccolo: { h: 1.1, skin: 0x5fae3f, top: 0x4a2f6e, pants: 0x4a2f6e, shoe: 0x6b3e1c, hand: 'skin', sleeve: 'skin' } }[kind] || {};
    const SKIN = M(C.skin, 0.55, 0, { roughness: 0.62 }), SHOE = M(C.shoe, 0.3, 0.05), PANTS = M(C.pants, 0.75);
    const TOP = C.top === 'aloha' ? M(0xffffff, 0.7, 0, { map: tex(256, 256, (x, w, h) => { x.fillStyle = '#e8732a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const cx = (i * 97) % w, cy = (i * 53 + (i % 3) * 40) % h; x.fillStyle = ['#fff3c4', '#ffd23a', '#2f9e63', '#ff9fb8'][i % 4];
        for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + Math.cos(k * 1.256) * 9, cy + Math.sin(k * 1.256) * 9, 8, 5, k * 1.256, 0, 7); x.fill(); } x.fillStyle = '#c0391b'; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill(); } }) }) : M(C.top, 0.72);
    const SLV = C.sleeve === 'skin' ? SKIN : TOP, br = C.broad || 1;
    const DARK = M(0x111113, 0.35), WHITE = M(0xffffff, 0.4), GLASS = M(0x0c0c10, 0.08, 0.6, { envMapIntensity: 1 });

    /* ---------- 몸 (키 1.75m 기준 비율) ---------- */
    const hipY = 0.92, shY = 1.42, shX = 0.19 * br, hipX = 0.095 * br;
    // 다리 · 신발
    for (const s of [-1, 1]) { const hp = V(s * hipX, hipY, 0), kn = V(s * (hipX + 0.01), 0.5, 0.02), an = V(s * (hipX + 0.015), 0.1, 0);
      const pw = kind === 'satan' || kind === 'piccolo' ? 1.45 : 1; limb(hp, kn, 0.075 * br * pw, 0.058 * pw, PANTS); limb(kn, an, 0.058 * pw, 0.05 * (pw > 1 ? 1.25 : 0.8), kind === 'roshi' ? SKIN : PANTS);
      if (kind === 'roshi') limb(V(s * hipX, hipY, 0), V(s * (hipX + 0.008), 0.62, 0.015), 0.08, 0.068, PANTS);   // 반바지
      const f = sph(0.05, SHOE, V(s * (hipX + 0.02), 0.045, 0.05), [1, 0.62, 2.1]); f.rotation.y = s * 0.08; }
    // 엉덩이 · 몸통 (회전체, 앞뒤로 납작)
    lathe([[0, 0.84], [0.13 * br, 0.86], [0.165 * br, 0.93], [0.15 * br, 1.0]], PANTS, 0.68);
    const torso = lathe([[0.15 * br, 0.98], [0.145 * br, 1.06], [0.16 * br, 1.18], [0.18 * br, 1.3], [0.185 * br, 1.38], [0.15 * br, 1.44], [0.06, 1.485], [0, 1.49]], TOP, 0.62);
    if (C.top === 'aloha') torso.material.map.repeat.set(2, 1), torso.material.map.wrapS = T.RepeatWrapping;
    limb(V(0, 1.46, 0), V(0, 1.56, 0.005), 0.045, 0.042, SKIN);   // 목
    if (kind === 'roshi') { // 앞섶 V (살)
      const v = mesh(new T.CircleGeometry(0.06, 3), SKIN); v.position.set(0, 1.42, 0.112); v.rotation.z = Math.PI / 2 * 3; v.scale.set(1, 0.8, 1); }

    /* ---------- 팔 (자세는 캐릭터마다) ---------- */
    const P = {
      ann: [[V(-0.24, 1.17, 0.06), V(-0.11, 1.43, 0.17)], [V(0.24, 1.15, 0.0), V(0.25, 0.9, 0.05)]],
      roshi: [[V(-0.26, 1.14, 0.06), V(-0.3, 0.98, 0.2)], [V(0.25, 1.15, -0.08), V(0.08, 1.02, -0.16)]],
      satan: [[V(-0.36, 1.2, -0.02), V(-0.2, 1.02, 0.06)], [V(0.36, 1.2, -0.02), V(0.2, 1.02, 0.06)]],
      piccolo: [[V(-0.22, 1.16, 0.13), V(0.12, 1.25, 0.2)], [V(0.22, 1.18, 0.14), V(-0.1, 1.28, 0.22)]] }[kind];
    const hands = [];
    [-1, 1].forEach((s, i) => { const sh = V(s * shX, shY, 0), [el, wr] = P[i]; el.x *= br; wr.x = kind === 'satan' ? wr.x * br : wr.x;
      sph(0.065 * br, kind === 'satan' || kind === 'piccolo' ? SKIN : TOP, sh, [1, 0.9, 0.9]);   // 어깨
      const up = kind === 'roshi' || kind === 'ann' ? TOP : SLV; limb(sh, el, 0.055 * br, 0.045 * br, up); limb(el, wr, 0.045 * br, 0.034, kind === 'ann' ? TOP : SLV);
      if (kind === 'roshi') limb(el, wr, 0.04, 0.032, SKIN, null, false);
      if (kind === 'piccolo') { const m = el.clone().lerp(wr, 0.45); sph(0.04, M(0xe89aa0, 0.6), m, [1.05, 1.05, 1.05]); }   // 팔뚝 분홍 무늬
      if (kind === 'satan') limb(el.clone().lerp(wr, 0.7), wr, 0.04, 0.038, M(0x1a1a1a, 0.6), null, false);   // 손목 밴드
      const d = wr.clone().sub(el).normalize(), hp = wr.clone().addScaledVector(d, 0.045), hd = sph(0.04, SKIN, hp, [0.85, 1.25, 0.6]); hd.quaternion.setFromUnitVectors(UP, d);
      sph(0.016, SKIN, hp.clone().add(V(-s * 0.028, 0.005, 0.02)), [1, 1.6, 1]);   // 엄지
      hands.push(hp); });

    /* ---------- 머리 ---------- */
    const head = piv(V(0, 1.565, 0.01)); const HR = 0.105;
    sph(HR, SKIN, V(0, 0.085, 0), [0.92, 1.08, 1], head, 48);                          // 머리통
    sph(0.07, SKIN, V(0, 0.045, 0.018), [1, 0.85, 0.92], head, 32);                          // 턱
    sph(0.016, SKIN, V(0, 0.075, 0.1), [1, 1.15, 1.2], head);                           // 코
    for (const s of [-1, 1]) { const e = sph(0.022, SKIN, V(s * 0.095, 0.08, 0), [0.45, 1, 0.8], head);   // 귀
      if (kind === 'piccolo') { e.scale.set(0.4, 1.9, 0.8); e.position.y = 0.11; e.rotation.z = -s * 0.5; } }
    const eyes = (sung) => { for (const s of [-1, 1]) { if (sung) continue; sph(0.017, WHITE, V(s * 0.035, 0.1, 0.085), [1.15, 0.75, 0.5], head); sph(0.008, DARK, V(s * 0.035, 0.099, 0.094), null, head); } };
    const brows = (mat, th) => { for (const s of [-1, 1]) { const b = mesh(new T.CylinderGeometry(0.008 * th, 0.006 * th, 0.042, 10), mat, head); b.position.set(s * 0.036, 0.125, 0.09); b.rotation.z = Math.PI / 2 + s * 0.25; } };
    const mouth = (w, y) => { const m = mesh(new T.TorusGeometry(w, 0.0035, 6, 16, Math.PI), M(0x6e2a22, 0.6), head); m.position.set(0, y || 0.035, 0.088); m.rotation.z = Math.PI; m.scale.y = 0.5; };
    const sunglasses = (round) => { for (const s of [-1, 1]) { const l = mesh(round ? new T.CircleGeometry(0.026, 24) : new T.PlaneGeometry(0.05, 0.028), GLASS, head); l.position.set(s * 0.036, 0.1, 0.1); l.rotation.y = s * 0.2;
        const r = mesh(new T.TorusGeometry(round ? 0.026 : 0.027, 0.003, 6, 24), DARK, head); r.position.copy(l.position); r.rotation.y = l.rotation.y; if (!round) r.scale.set(1, 0.6, 1);
        limb(V(s * 0.06, 0.103, 0.09), V(s * 0.092, 0.1, 0.0), 0.0025, 0.0025, DARK, head, false); }
      limb(V(-0.012, 0.103, 0.104), V(0.012, 0.103, 0.104), 0.003, 0.003, DARK, head, false); };

    if (kind === 'ann') {   // 금발 + 검은 선글라스 + 회색 정장 + 넥타이 + 마이크
      const HAIR = M(0xf0c84a, 0.45, 0.05); sph(HR * 1.04, HAIR, V(0, 0.105, -0.012), [0.95, 0.95, 1.02], head, 48).scale.y = 0.85;
      const fr = sph(0.075, HAIR, V(0.015, 0.17, 0.04), [1.25, 0.55, 1.05], head, 32); fr.rotation.z = -0.15; fr.rotation.x = -0.2;   // 앞머리 (옆으로 넘긴 금발)
      sunglasses(false); mouth(0.02, 0.035);
      const sh = mesh(new T.CircleGeometry(0.07, 3), WHITE); sh.position.set(0, 1.39, 0.117); sh.rotation.z = -Math.PI / 2; sh.scale.set(1, 0.7, 1);   // 셔츠 V
      const tie = limb(V(0, 1.43, 0.118), V(0, 1.24, 0.13), 0.012, 0.02, M(0xb3202a, 0.5), null, false); tie.scale.z = 0.35;
      for (const s of [-1, 1]) { const lp = mesh(new T.PlaneGeometry(0.05, 0.2), M(0x77797f, 0.7)); lp.position.set(s * 0.055, 1.34, 0.12); lp.rotation.z = s * 0.35; }   // 깃
      const mic = hands[0].clone(); limb(mic.clone().add(V(0.0, -0.04, 0)), mic.clone().add(V(0.04, 0.07, 0.02)), 0.012, 0.014, M(0x2a2a2e, 0.3, 0.5), null, false);
      sph(0.026, M(0x9a9da3, 0.35, 0.8), mic.clone().add(V(0.05, 0.095, 0.025)));   // 마이크 머리
    }
    if (kind === 'roshi') {   // 대머리 + 흰 수염·눈썹 + 둥근 선글라스 + 알로하 셔츠 + 거북 등껍질 + 지팡이
      const BEARD = M(0xf7f5ef, 0.85);
      lathe([[0.0, -0.16], [0.03, -0.12], [0.06, -0.06], [0.075, 0.0], [0.07, 0.04], [0.0, 0.05]], BEARD, 0.55, head).position.set(0, 0.0, 0.07);   // 수염
      for (const s of [-1, 1]) { const m = limb(V(s * 0.005, 0.055, 0.103), V(s * 0.05, 0.035, 0.085), 0.008, 0.005, BEARD, head); sph(0.02, BEARD, V(s * 0.04, 0.135, 0.088), [1.4, 0.6, 0.8], head); }   // 콧수염 · 눈썹
      for (const s of [-1, 1]) sph(0.028, BEARD, V(s * 0.09, 0.09, -0.02), [0.7, 1.1, 1.3], head);   // 옆머리
      sunglasses(true);
      const SHELL = M(0x2f8a3c, 0.5, 0, { map: tex(256, 256, (x, w, h) => { x.fillStyle = '#3c9a46'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7a5a20'; x.lineWidth = 7;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const cx = i * 64 + (j % 2) * 32, cy = j * 64 + 32; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(cx + Math.cos(k * 1.047) * 30, cy + Math.sin(k * 1.047) * 30); x.closePath(); x.stroke(); } }) });
      const sh = sph(0.24, SHELL, V(0, 1.2, -0.12), [0.95, 1.15, 0.5]); sh.material.side = T.FrontSide;   // 등껍질
      const st = hands[0]; limb(V(st.x, 0.0, st.z + 0.01), V(st.x, 1.45, st.z - 0.01), 0.012, 0.014, M(0x7a4b23, 0.6), null, false); sph(0.025, M(0x6b3f1c, 0.6), V(st.x, 1.47, st.z));   // 지팡이
      body.position.z = -0.02; body.rotation.x = 0.06;   // 살짝 구부정
    }
    if (kind === 'satan') {   // 검은 아프로 + 두꺼운 콧수염 + 흰 도복 + 챔피언 벨트
      const HAIR = M(0x141210, 0.95);
      for (let i = 0; i < 40; i++) { const a = i * 2.4, yy = 0.11 + ((i * 37) % 11) / 11 * 0.12, rr = 0.1 + Math.sin(i) * 0.012; const p = V(Math.sin(a) * rr, yy, Math.cos(a) * rr * 0.9 - 0.02);
        if (p.z > 0.05 && yy < 0.17) continue; sph(0.05, HAIR, p, null, head, 14); }
      sph(0.13, HAIR, V(0, 0.16, -0.03), [1, 0.78, 0.95], head, 24);
      for (const s of [-1, 1]) { limb(V(s * 0.004, 0.055, 0.104), V(s * 0.055, 0.045, 0.085), 0.013, 0.009, HAIR, head); sph(0.011, HAIR, V(s * 0.06, 0.045, 0.08), null, head); }   // 콧수염
      eyes(false); brows(HAIR, 1.6); mouth(0.018, 0.028);
      const BELT = M(0x1a1a1a, 0.6), GOLD = M(0xe2b23a, 0.25, 0.85);
      limb(V(0, 1.0, 0), V(0, 1.06, 0), 0.158 * br, 0.152 * br, BELT, null, false).scale.z = 0.7;
      const bk = sph(0.07, GOLD, V(0, 1.03, 0.105), [1.25, 0.8, 0.35]); sph(0.035, M(0xc2262e, 0.3, 0.3), V(0, 1.03, 0.128), [1, 1, 0.4]);   // 챔피언 버클
      for (const s of [-1, 1]) { const lp = mesh(new T.PlaneGeometry(0.06, 0.3), M(0xe3dfd3, 0.8)); lp.position.set(s * 0.04, 1.3, 0.118); lp.rotation.z = -s * 0.42; }   // 도복 깃
      const v = mesh(new T.CircleGeometry(0.06, 3), SKIN); v.position.set(0, 1.42, 0.114); v.rotation.z = -Math.PI / 2; v.scale.set(1.2, 0.8, 1);
    }
    if (kind === 'piccolo') {   // 초록 피부 + 더듬이 + 흰 터번 + 보라 도복 + 파란 띠 + 흰 망토(어깨 패드)
      const TURB = M(0xf4f3ee, 0.75); sph(HR * 1.08, TURB, V(0, 0.175, -0.015), [0.98, 0.72, 1.04], head, 40);
      mesh(new T.TorusGeometry(0.1, 0.022, 12, 40), M(0x8a2433, 0.6), head).position.set(0, 0.15, -0.008); head.children[head.children.length - 1].rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) { const c = new T.CatmullRomCurve3([V(s * 0.025, 0.14, 0.085), V(s * 0.03, 0.19, 0.11), V(s * 0.04, 0.245, 0.1), V(s * 0.065, 0.27, 0.07)]);
        mesh(new T.TubeGeometry(c, 16, 0.006, 8), SKIN, head); sph(0.008, SKIN, V(s * 0.065, 0.27, 0.07), null, head); }   // 더듬이
      eyes(false); brows(M(0x3d7a2a, 0.6), 1.8); mouth(0.016, 0.03);
      const SASH = M(0x2f5fb5, 0.6); limb(V(0, 0.98, 0), V(0, 1.06, 0), 0.155, 0.15, SASH, null, false).scale.z = 0.7;
      const CAPE = M(0xf4f3ee, 0.8, 0, { side: T.DoubleSide });
      for (const s of [-1, 1]) sph(0.1, CAPE, V(s * 0.2, 1.47, -0.01), [1.15, 0.45, 1.05]);   // 어깨 패드
      const cp = mesh(new T.CylinderGeometry(0.22, 0.36, 1.25, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76), CAPE); cp.position.set(0, 0.86, -0.02);   // 망토 (등 뒤 반원)
    }

    g.scale.setScalar(C.h || 1);
    g.userData.head = head;
    g.userData.tick = t => { body.position.y = Math.sin(t * 1.6) * 0.004; torso.scale.x = 1 + Math.sin(t * 1.6) * 0.008; };
    return g;
  }
  return { KINDS, make };
})();
