/* =====================================================================
   Carom 3-Cushion Physics Core (3D rigid balls, deterministic)
   Coordinate frame: x = long axis [0,L], y = short axis [0,W], z = up.
   References:
   - Cloth: sliding / rolling / spinning model (Leckie & Greenspan; pooltool)
   - Cue: impulse along cue axis at tip contact, cue elevation, squirt (Alciatore)
   - Ball-ball: impulse with speed-dependent friction -> cut/spin throw (Alciatore)
   - Cushion: impulse integration with cushion & table friction, energy restitution
     (Mathavan, Jackson & Parkin 2010)
   ===================================================================== */
const BilliardPhysics = (() => {
  const DEFAULTS = {
    // 한국 일반 당구장 국내식 중대: 내경 2448 x 1224 mm, 4구/3구 겸용 쿠션 높이 40mm, 3구 공 61.5mm
    R: 0.03075, m: 0.21, L: 2.448, W: 1.224, g: 9.81,
    muS: 0.20,            // cloth sliding friction
    muR: 0.0085,          // cloth rolling resistance
    spinDecel: 10.0,      // rad/s^2, vertical-axis spin decay on cloth
    eBall: 0.94,          // ball-ball restitution
    ballMuA: 9.951e-3, ballMuB: 0.108, ballMuC: 1.088, // ball-ball friction mu(v)=a+b*exp(-c v)
    cushionH: 0.040,      // cushion nose height from cloth (중대 겸용 40mm, 3구 전용 38mm)
    eCushion: 0.86,       // cushion restitution (energy based)
    muCushion: 0.16,      // ball-cushion friction
    muTableImpact: 0.20,  // ball-cloth friction during cushion impact
    eTable: 0.45,         // ball-slate bounce restitution (landing)
    cueMass: 0.52, cueTipE: 0.78, cueEndMass: 0.0015, miscue: 0.62, // 큐 끝 질량(스쿼트 크기): 현장 체감에 맞춰 1.5g
    // 스트로크: 유효 큐 질량(그립·손목이 함께 미는 정도), 팁 반발, 현장 체감 회전 보정
    // 스트로크 (현장 지도서 공통 내용 반영):
    //  밀어치기(가속하며 통과): 큐가 공을 오래 밀어 '전진력' 추가 → 앞으로 잘 밀림, 하단은 덜 끌려옴, 진로 길고 힘참, 회전 영향은 상대적으로 작음
    //  끊어치기(임팩트 직후 정지): 전진력 억제(스턴 성향) → 분리각 커짐, 진로 짧고 약함, 하단은 강하게 끌려옴, 회전 변화 극적
    //  roll: 자연 구름 대비 추가 전진회전 비율, spin: 당점 회전 배율, mass/tipE: 유효 큐 질량·팁 반발
    strokes: { push: { mass: 0.66, tipE: 0.80, roll: 0.22, spin: 0.90 }, normal: { mass: 0.52, tipE: 0.78, roll: 0, spin: 1 }, snap: { mass: 0.44, tipE: 0.70, roll: -0.08, spin: 1.05 } },
    strokeFeel: 1.0,
    // 직진성(아케이드): 밀어치기는 1적구·첫 쿠션 맞은 뒤에도 원래 진행 방향으로 더 나아가려 해 꺾이는 각이 작고, 끊어치기는 더 크게 꺾임
    //  = 첫 공 충돌 / 첫 쿠션 직후, 충돌 전 진행 방향의 구름 회전을 (충돌 전 속도 × 값)만큼 더하거나(+) 뺌(-)
    strokeStraight: { push: 0.3, normal: 0, snap: -0.25 },
    tipSpinEff: 0.9,      // 당점 회전 전달 효율 (1 = 이론값; 현장 체감에 맞춰 0.9)
    swerveK: 0.5,
    // --- 아케이드 현장감 보강 ---
    cushComp: 0.0016,     // 쿠션 눌림: 법선 속도 1m/s당 접촉점이 1.6mm 위로 (최대 8mm) → 세게 칠수록 '먹는' 느낌
    eSpeedK: 0.035,       // 세게 박을수록 쿠션 반발 감소 (1m/s 초과분당 3.5%)
    slipGrip: 0.9,        // (순회전·무회전) 쿠션 미끄럼이 클 때 쿠션 마찰 증폭 — v2.5 값
    // 역회전으로 쿠션에 걸릴 때만: 쿠션 천의 미끄러움 반영. 그립 = 기본 + 세기 보너스 + 직각도 보너스 (쿠션 마찰 배율)
    revGrip0: 0.35, revGripSpeed: 0.25, revGripNormal: 0.45, revGripMin: 0.35, revGripMax: 1.0, revBackMax: 0.15, revSpinLoss: 0.3, cushSpinLoss: 0.65, revHeadOn: 0.55, // 역회전 그립(쿠션 마찰 배율)과 되튐 한계(세고 직각일 때 진행속도의 15%까지만 반대로)
    hopV: 2.2, hopK: 0.11, // 쿠션 튐: 법선 속도 2.2m/s 초과분 × 0.11 만큼 위로 튐
    jumpK: 0.9,
    landSpinK: 0.9, landSpinMax: 0.6, landKick: 0.03, // 착지할 때 회전 손실·진로 꺾임           // 큐를 세워 세게 치면 슬레이트 반동으로 공이 뜸
    railTop: 0.052,       // 레일(나무) 윗면 높이: 공 바닥이 이보다 높게 쿠션선을 넘으면 장외
         // 스워브(들린 큐 + 좌우회전 → 휘어짐) 세기. 1 = 이론값, 현장 체감에 맞춰 낮춤
      // 0 = 순수 충격량 물리만, 1 = 지도서 기준 효과 전부
    dt: 1e-4, recordHz: 240, maxTime: 40
  };

  // ---------- small vector helpers (arrays [x,y,z]) ----------
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]);

  function makeBall(id, x, y, P) {
    return { id, x, y, z: P.R, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0,
             q: [1, 0, 0, 0], air: false, still: true };
  }

  function ballMu(P, v) { return P.ballMuA + P.ballMuB * Math.exp(-P.ballMuC * v); }

  // 미스큐 확률 = 당점(중심에서 거리) × 힘(큐 속도) 결합
  //  - 당점만: 0.5R부터 서서히, 한계(0.62R) 약 16%, 0.9R 약 89%
  //  - 힘만: 큐 5.0m/s 초과부터(v2.48, 예전 4.5 — P.mzV 로 바꿀 수 있음), 최대 힘(8m/s) 정중앙 약 12%
  //  - 둘 다 극단: 힘이 셀수록 당점 위험 구간이 안쪽으로 넓어지고(최대 0.06R) 당점 확률도 최대 2.2배
  function miscueProb(P, off, V) {
    if (P.noMiscue) return 0;   // 초크바르기: 미스큐 없음
    const v0 = P.mzV ?? 5.0, f = Math.min(1, Math.max(0, ((V ?? 0) - v0) / (8 - v0)));
    const s = P.miscue - 0.12 - 0.06 * f;
    const ps = off <= s ? 0 : Math.min(0.97, 0.95 * Math.pow(Math.min(1, (off - s) / (0.92 - s)), 1.4) * (1 + 1.2 * f));
    const pv = 0.12 * Math.pow(f, 1.5);
    return Math.min(0.97, 1 - (1 - ps) * (1 - pv)); }

  // ---------- cue strike ----------
  // shot: {phi (rad), V (cue speed m/s), a (side, +right, fraction of R), b (vertical, +top, fraction of R), elev (rad)}
  function strike(P, ball, shot) {
    const { R, m } = P, I = 0.4 * m * R * R;
    let a = shot.a || 0, b = shot.b || 0;
    // 미스큐는 확률: 당점이 바깥일수록 확률↑ (shot.roll: 0~1 난수, 없으면 미스큐 없음)
    const off = Math.hypot(a, b), pm = miscueProb(P, off, shot.V); let miscue = (shot.roll ?? 1) < pm;
    if (miscue && off > P.miscue) { a *= P.miscue / off; b *= P.miscue / off; }
    if (off > 0.92) { a *= 0.92 / off; b *= 0.92 / off; }
    const ce = Math.cos(shot.elev || 0), se = Math.sin(shot.elev || 0);
    const d = [ce * Math.cos(shot.phi), ce * Math.sin(shot.phi), -se];
    const rgt = [Math.sin(shot.phi), -Math.cos(shot.phi), 0];
    const up = cross(rgt, d);
    const c = Math.sqrt(Math.max(0, 1 - a*a - b*b)) * R;
    const p = [0, 1, 2].map(k => a*R*rgt[k] + b*R*up[k] - c*d[k]);
    const pxd = cross(p, d);
    const invMeff = 1/m + dot(pxd, pxd) / I;
    const S = (P.strokes && P.strokes[shot.stroke || 'normal']) || { mass: P.cueMass, tipE: P.cueTipE, roll: 0, spin: 1 };
    const cueM = shot.stroke && shot.stroke !== 'normal' ? S.mass : P.cueMass, tipE = shot.stroke && shot.stroke !== 'normal' ? S.tipE : P.cueTipE;
    let J = (1 + tipE) * shot.V / (1/cueM + invMeff);
    if (miscue) J *= 0.35;
    const Jv = d.map(k => k * J);
    ball.vx += Jv[0]/m; ball.vy += Jv[1]/m; ball.vz += Jv[2]/m;
    const dw = cross(p, Jv);
    const fe = P.strokeFeel || 0, sk = (1 + ((S.spin || 1) - 1) * fe) * (P.tipSpinEff ?? 1), rk = (S.roll || 0) * fe;
    // 좌우 당점이 만드는 회전축 기울기(스워브 성분: 진행방향 축의 수평 회전)를 swerveK 만큼만 남김
    const sideH = a * R * J * se / I * (1 - (P.swerveK ?? 1));
    dw[0] -= sideH * I * Math.cos(shot.phi); dw[1] -= sideH * I * Math.sin(shot.phi);
    ball.wx += sk * dw[0]/I; ball.wy += sk * dw[1]/I; ball.wz += sk * dw[2]/I;
    // 전진력(+)/스턴(-) 성분: 진행 방향 자연 구름 회전의 일정 비율을 더하거나 뺌
    ball.wx += rk * (-ball.vy / R); ball.wy += rk * (ball.vx / R);
    // squirt: cue ball deflects away from the side of english
    const aa = Math.max(-0.95, Math.min(0.95, a));
    const sq = Math.atan(2.5 * Math.abs(aa) * Math.sqrt(1 - aa*aa) / (1 + m / P.cueEndMass + 2.5 * (1 - aa*aa))) * Math.sign(aa);
    const cs = Math.cos(sq), sn = Math.sin(sq);
    const vx = ball.vx * cs - ball.vy * sn, vy = ball.vx * sn + ball.vy * cs;
    ball.vx = vx; ball.vy = vy;
    // downward component goes into the slate (no jump for normal elevations)
    // 큐의 하향 성분은 슬레이트에 맞고 일부 튀어오름 (큐를 세우고 세게 칠수록 점프)
    // 보통 기울기(6° 이하)에선 거의 안 뜨고, 6~18°에서 점점, 그 이상은 충분히 뜸
    if (ball.vz < 0) { const el = (shot.elev || 0) * 180 / Math.PI, k = Math.min(1, Math.max(0, (el - 6) / 12));
      const up = -ball.vz * P.eTable * (P.jumpK ?? 0) * (0.15 + 0.85 * k * k); ball.vz = up > 0.15 ? up : 0; }
    if (ball.vz > 0.05) ball.air = true;
    ball.stk = (P.strokeStraight && P.strokeStraight[shot.stroke || 'normal'] || 0) * (P.strokeFeel ?? 1); ball.stkB = ball.stkC = false;
    ball.still = false;
    return { miscue, miscueProb: pm, squirtDeg: sq * 180 / Math.PI };
  }

  // ---------- cloth interaction for one step ----------
  function cloth(P, b, dt) {
    const { R, g } = P;
    if (b.air) { b.vz -= g * dt; return; }
    const ux = b.vx - R * b.wy, uy = b.vy + R * b.wx, u = Math.hypot(ux, uy);
    const kSlide = P.muS * g;
    if (u > 3.5 * kSlide * dt) {
      const ax = -kSlide * ux / u, ay = -kSlide * uy / u;
      b.vx += ax * dt; b.vy += ay * dt;
      b.wx += 2.5 / R * ay * dt; b.wy -= 2.5 / R * ax * dt;
    } else {
      b.vx -= (2/7) * ux; b.vy -= (2/7) * uy;
      const sp = Math.hypot(b.vx, b.vy), dec = P.muR * g * dt;
      if (sp <= dec) { b.vx = 0; b.vy = 0; } else { b.vx *= (sp - dec) / sp; b.vy *= (sp - dec) / sp; }
      b.wx = -b.vy / R; b.wy = b.vx / R;
    }
    const dw = P.spinDecel * dt;
    b.wz = Math.abs(b.wz) <= dw ? 0 : b.wz - Math.sign(b.wz) * dw;
  }

  // ---------- landing on slate ----------
  function land(P, b, ev, t, i) {
    const { R, m } = P, I = 0.4 * m * R * R;
    b.z = R;
    const vin = -b.vz;
    const Jn = m * (1 + P.eTable) * vin;
    b.vz = P.eTable * vin;
    // friction impulse at contact (Coulomb, limited to sticking)
    const ux = b.vx - R * b.wy, uy = b.vy + R * b.wx, u = Math.hypot(ux, uy);
    if (u > 1e-9) {
      const Jt = Math.min(P.muS * Jn, m * u / 3.5);
      const fx = -Jt * ux / u, fy = -Jt * uy / u;
      b.vx += fx / m; b.vy += fy / m;
      b.wx += R * fy / I; b.wy -= R * fx / I;
    }
    // 아케이드 보강: 바닥에 떨어질 때마다 회전이 크게 깎이고, 남아 있던 좌우회전이 진로를 옆으로 틀어버림
    if (vin > 0.05) { const k = Math.min(P.landSpinMax ?? 0.6, (P.landSpinK ?? 0.9) * vin);   // 회전 손실 비율 (세게 떨어질수록 큼)
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0.02) { const kick = (P.landKick ?? 0.12) * R * b.wz * Math.min(1, vin * 2); // 좌우회전 → 옆으로 꺾임
        b.vx += -b.vy / sp * kick; b.vy += b.vx / sp * kick; }
      b.wz *= 1 - k;
      const rwx = -b.vy / R, rwy = b.vx / R; b.wx = rwx + (b.wx - rwx) * (1 - k); b.wy = rwy + (b.wy - rwy) * (1 - k); } // 앞뒤 회전도 구름 쪽으로 정리
    if (vin > 0.1) ev.push({ t, type: 'land', i, speed: vin });
    if (b.vz < 0.06) { b.vz = 0; b.air = false; }
  }

  // ---------- ball-ball ----------
  function straightKick(P, X, vx0, vy0, kind) { if (!X.stk || X[kind]) return; X[kind] = true; X.wx += X.stk * (-vy0 / P.R); X.wy += X.stk * (vx0 / P.R); }
  function ballBall(P, A, B, ev, t, i, j) {
    const { R, m } = P, I = 0.4 * m * R * R;
    let nx = B.x - A.x, ny = B.y - A.y, nz = B.z - A.z; const d = Math.hypot(nx, ny, nz);
    if (d >= 2 * R || d === 0) return;
    nx /= d; ny /= d; nz /= d; const n = [nx, ny, nz];
    const vrel = [A.vx - B.vx, A.vy - B.vy, A.vz - B.vz];
    const vn = dot(vrel, n);
    // separate overlap
    const ov = (2 * R - d) / 2;
    A.x -= ov * nx; A.y -= ov * ny; B.x += ov * nx; B.y += ov * ny;
    if (vn <= 0) return;
    const avx = A.vx, avy = A.vy, bvx = B.vx, bvy = B.vy;
    const Jn = (1 + P.eBall) / 2 * m * vn;
    // contact-point relative velocity: (vA - vB) + R (wA + wB) x n
    const wsum = [A.wx + B.wx, A.wy + B.wy, A.wz + B.wz];
    const wxn = cross(wsum, n);
    const u = [vrel[0] + R * wxn[0], vrel[1] + R * wxn[1], vrel[2] + R * wxn[2]];
    const un = dot(u, n); const ut = [u[0] - un*nx, u[1] - un*ny, u[2] - un*nz]; const utl = len(ut);
    let Jt = 0, th = [0, 0, 0];
    if (utl > 1e-9) { Jt = Math.min(ballMu(P, utl) * Jn, m * utl / 7); th = ut.map(k => k / utl); }
    // impulse on A: -Jn n - Jt th ; on B: opposite
    const JA = [-Jn*nx - Jt*th[0], -Jn*ny - Jt*th[1], -Jn*nz - Jt*th[2]];
    A.vx += JA[0]/m; A.vy += JA[1]/m; A.vz += JA[2]/m;
    B.vx -= JA[0]/m; B.vy -= JA[1]/m; B.vz -= JA[2]/m;
    const fA = th.map(k => -Jt * k);
    const tA = cross([R*nx, R*ny, R*nz], fA);          // torque on A from friction at +R n
    const tB = cross([-R*nx, -R*ny, -R*nz], fA.map(k => -k));
    A.wx += tA[0]/I; A.wy += tA[1]/I; A.wz += tA[2]/I;
    B.wx += tB[0]/I; B.wy += tB[1]/I; B.wz += tB[2]/I;
    straightKick(P, A, avx, avy, 'stkB'); straightKick(P, B, bvx, bvy, 'stkB');
    for (const X of [A, B]) { X.still = false; if (!X.air && X.vz > 0.05) X.air = true; else if (!X.air) X.vz = Math.max(0, X.vz); }
    ev.push({ t, type: 'ball', i, j, speed: vn, nx, ny, vr: len(vrel) });   // v2.96 vr: 부딪힌 순간 두 공 상대 속력 (기록만, 움직임 영향 없음) → 접촉 두께 = 2R(1 − √(1 − (speed/vr)²)) '핥았다' 이벤트용
  }

  // ---------- ball-cushion (Mathavan-style impulse integration) ----------
  function cushion(P, b, n, ev, t, i, side) {
    const { R, m } = P, I = 0.4 * m * R * R;
    // 진입 법선 속도(대략)로 쿠션 눌림 깊이를 정해 접촉점을 높임
    const vn0 = Math.max(0, b.vx * n[0] + b.vy * n[1]), cvx = b.vx, cvy = b.vy;
    const comp = Math.min(0.008, (P.cushComp || 0) * vn0);
    const sinT = Math.max(-0.95, Math.min(0.95, (P.cushionH + comp - b.z) / R));
    const cosT = Math.sqrt(1 - sinT * sinT);
    const rI = [R * cosT * n[0], R * cosT * n[1], R * sinT];          // centre -> cushion contact
    const rh = rI.map(k => k / R);                                      // unit, pointing into cushion
    const rC = [0, 0, -R];
    const s0 = dot([b.vx, b.vy, b.vz], rh) + dot(cross([b.wx, b.wy, b.wz], rI), rh);
    if (s0 <= 0) return;
    const onTable = !b.air, vz0 = b.vz;
    const N = 600, dP = m * s0 / N * 1.0;
    let Wc = 0, Wr = 0, phase = 0, it = 0;
    const eC = Math.max(0.55, P.eCushion * (1 - (P.eSpeedK || 0) * Math.max(0, s0 - 1)));
    const e2 = eC * eC;
    // 접촉점 미끄럼이 진입 속도보다 크면(역회전 등) 쿠션 마찰을 키움
    const u0 = cross([b.wx, b.wy, b.wz], rI); u0[0] += b.vx; u0[1] += b.vy; u0[2] += b.vz;
    const un0 = dot(u0, rh), slip0 = Math.hypot(u0[0] - un0 * rh[0], u0[1] - un0 * rh[1], u0[2] - un0 * rh[2]);
    // 역회전 판정: 좌우회전(wz)이 쿠션 접촉점에서 만드는 미끄럼이 공의 쿠션 방향 진행과 같은 방향으로 더해질 때(진행을 거스르는 회전)
    const vxy = Math.hypot(b.vx, b.vy), tx = -n[1], ty = n[0], vtc = b.vx * tx + b.vy * ty, spinT = b.wz * R * cosT;
    // v2.5 쿠션 마찰 (역회전일수록 증폭)
    const boost = Math.min(2.2, 1 + (P.slipGrip || 0) * Math.max(0, slip0 / (s0 + 0.3) - 1)) - 1;
    let muC = P.muCushion * (1 + boost), revCap = null, wz0 = null, wzIn = b.wz;
    if (Math.sign(spinT) === Math.sign(vtc) && Math.abs(spinT) > 0.05 && Math.abs(vtc) > 0.02) {
      // 역회전: 쿠션 천이 매끄러워 '회전 때문에 더해지는 마찰'만 깎음 (무회전보다 덜 서지는 않음)
      //  세게 박을수록(탄성체 기여↑) / 쿠션에 직각에 가깝게 들어올수록 회전이 잘 걸리고, 비스듬할수록 미끄러짐
      const speedF = Math.min(1, Math.max(0, (vn0 - 0.5) / 2.5)), normF = vxy > 1e-6 ? vn0 / vxy : 1;
      const g = Math.min(P.revGripMax ?? 0.8, Math.max(P.revGripMin ?? 0.3, (P.revGrip0 ?? 0.3) + (P.revGripSpeed ?? 0.3) * speedF + (P.revGripNormal ?? 0.3) * normF * normF * normF));
      muC = P.muCushion * Math.max(1, (1 + boost) * g); revCap = (P.revBackMax ?? 0.15) * speedF * normF; wz0 = b.wz; }
    while (it++ < 20000) {
      const w = [b.wx, b.wy, b.wz], v = [b.vx, b.vy, b.vz];
      const uI = cross(w, rI); uI[0] += v[0]; uI[1] += v[1]; uI[2] += v[2];
      const s = dot(uI, rh);
      if (phase === 0) { if (s <= 0) phase = 1; else Wc += s * dP; }
      if (phase === 1) { Wr += -s * dP; if (Wr >= e2 * Wc) break; }
      // normal impulse on ball (points out of cushion, into ball)
      const JN = rh.map(k => -k * dP);
      // cushion friction opposing slip at I
      const ut = [uI[0] - s * rh[0], uI[1] - s * rh[1], uI[2] - s * rh[2]]; const utl = len(ut);
      const fI = utl > 1e-9 ? ut.map(k => -muC * dP * k / utl) : [0, 0, 0];
      // slate reaction & friction
      let Pz = 0, fC = [0, 0, 0];
      const Jz = JN[2] + fI[2];
      if (onTable && b.z <= R + 1e-6 && b.vz <= 1e-6 && Jz < 0) {
        Pz = -Jz;
        const ux = b.vx - R * b.wy, uy = b.vy + R * b.wx, u = Math.hypot(ux, uy);
        if (u > 1e-9) fC = [-P.muTableImpact * Pz * ux / u, -P.muTableImpact * Pz * uy / u, 0];
      }
      const J = [JN[0] + fI[0] + fC[0], JN[1] + fI[1] + fC[1], JN[2] + fI[2] + fC[2] + Pz];
      b.vx += J[0]/m; b.vy += J[1]/m; b.vz += J[2]/m;
      const tI = cross(rI, fI), tC = cross(rC, fC);
      b.wx += (tI[0] + tC[0])/I; b.wy += (tI[1] + tC[1])/I; b.wz += (tI[2] + tC[2])/I;
    }
    // 역회전이라도 천이 매끄러워 공이 들어온 쪽으로 크게 되튀지는 않음: 쿠션 방향 속도가 반대로 뒤집히는 정도를 제한
    // 역회전 첫 쿠션에서 좌우회전이 너무 많이 죽지 않게: 계산된 회전 감소량의 일부(revSpinLoss)만 적용 (반사각·속도는 그대로)
    // 그 밖의 쿠션(순회전·무회전)도 좌우회전 감소량의 일부(cushSpinLoss)만 적용 → 2·3번째 쿠션까지 스핀이 살아 있음 (아케이드 손맛)
    if (wz0 !== null) b.wz = wz0 - (wz0 - b.wz) * (P.revSpinLoss ?? 1);
    else if (Math.abs(b.wz) < Math.abs(wzIn)) b.wz = wzIn - (wzIn - b.wz) * (P.cushSpinLoss ?? 1);
    //  단, 거의 직각(입사각 15° 미만)으로 박을 때는 순/역 구분이 무의미하므로 회전에 의한 옆 꺾임을 그대로 허용 (v4.2: 쿠션 정면 강타 시 스핀이 안 먹던 문제)
    if (revCap !== null) { const inc = Math.atan2(Math.abs(vtc), Math.max(1e-6, vn0)), head = Math.min(1, Math.max(0, (0.262 - inc) / 0.21)); // 15°→0, 3° 이하→1
      const vt1 = b.vx * tx + b.vy * ty, vn1 = Math.abs(b.vx * n[0] + b.vy * n[1]), lim = -Math.sign(vtc) * Math.max(revCap * Math.abs(vtc), (P.revHeadOn ?? 0.7) * head * vn1);
      if (Math.sign(vt1) !== Math.sign(vtc) && Math.abs(vt1) > Math.abs(lim)) { const d = lim - vt1; b.vx += d * tx; b.vy += d * ty; } }
    straightKick(P, b, cvx, cvy, 'stkC');
    // 세게 박으면 고무가 공을 위로 튕겨 올림 (떠 있던 공이 쿠션에 맞아 과하게 솟구치지 않도록 상한)
    const hop = s0 > (P.hopV ?? 99) ? (P.hopK || 0) * (s0 - P.hopV) : 0;
    b.vz = Math.min(b.vz, Math.max(0, vz0) * 0.7 + hop) + (b.vz <= 0 ? 0 : 0);
    if (b.vz < hop) b.vz = Math.max(b.vz, hop);
    if (b.vz > 0.05) b.air = true; else if (!b.air) b.vz = 0;
    b.still = false;
    ev.push({ t, type: 'cushion', i, side, speed: s0, sp: spinT, vt: vtc });   // v1.56 sp·vt: 쿠션에 닿는 순간 좌우회전이 만드는 미끄럼 · 쿠션 따라가는 속도 (기록만, 움직임 영향 없음) → 부호가 같으면 역회전
  }

  // ---------- quaternion integration for visible ball rotation ----------
  function rotate(b, dt) {
    const [w, x, y, z] = b.q, ox = b.wx, oy = b.wy, oz = b.wz;
    const h = 0.5 * dt;
    const nw = w + h * (-ox*x - oy*y - oz*z), nx = x + h * (ox*w + oy*z - oz*y),
          ny = y + h * (-ox*z + oy*w + oz*x), nz = z + h * (ox*y - oy*x + oz*w);
    const l = Math.hypot(nw, nx, ny, nz); b.q = [nw/l, nx/l, ny/l, nz/l];
  }

  const SIDES = [ // [normal into cushion, axis, limit fn]
    { n: [-1, 0, 0], test: (P, b, lim) => b.x < lim, fix: (P, b, lim) => { b.x = lim; } },
    { n: [ 1, 0, 0], test: (P, b, lim) => b.x > P.L - lim, fix: (P, b, lim) => { b.x = P.L - lim; } },
    { n: [ 0,-1, 0], test: (P, b, lim) => b.y < lim, fix: (P, b, lim) => { b.y = lim; } },
    { n: [ 0, 1, 0], test: (P, b, lim) => b.y > P.W - lim, fix: (P, b, lim) => { b.y = P.W - lim; } },
  ];

  function moving(P, b) {
    return b.air || Math.hypot(b.vx, b.vy) > 1e-3 || Math.abs(b.wz) > 0.3 ||
      Math.hypot(b.vx - P.R * b.wy, b.vy + P.R * b.wx) > 2e-3;
  }

  // ---------- simulate whole shot ----------
  function simulate(params, balls, shot, cueIndex = 0) {
    const P = Object.assign({}, DEFAULTS, params || {});
    const B = balls.map(b => Object.assign({}, b, { q: b.q.slice() }));
    const ev = [];
    const info = strike(P, B[cueIndex], shot);
    const glue = !!P.glue, stick = b => { if (b.air || b.vz) { b.air = false; b.vz = 0; b.z = P.R; } };   // 초크바르기: 공이 늘 다이 바닥에 붙음(점프·장외 없음)
    if (glue) B.forEach(stick);
    const frames = [], recEvery = Math.max(1, Math.round(1 / (P.recordHz * P.dt)));
    const rec = t => { const f = new Float32Array(B.length * 8); B.forEach((b, k) => { f.set([b.x, b.y, b.z, b.q[0], b.q[1], b.q[2], b.q[3], b.off ? 2 : b.air ? 1 : 0], k * 8); }); frames.push(f); };
    rec(0);
    const near = B.map(() => ({ g: Infinity, t: 0 }));   // v2.53 수구와 각 공의 가장 가까웠던 틈(표면 사이, m)과 그 시각 — 깻잎 이벤트용
    let t = 0, step = 0;
    const maxSteps = Math.round(P.maxTime / P.dt);
    while (step < maxSteps) {
      step++; t = step * P.dt;
      let any = false;
      for (const b of B) {
        if (b.still) continue;
        if (glue) stick(b);
        cloth(P, b, P.dt);
        b.x += b.vx * P.dt; b.y += b.vy * P.dt; if (b.air) b.z += b.vz * P.dt;
        rotate(b, P.dt);
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const A = B[i], C = B[j];
        if ((A.still && C.still) || A.off || C.off) continue;
        const dx = C.x - A.x, dy = C.y - A.y; if (i === cueIndex || j === cueIndex) { const dz = C.z - A.z, g = Math.sqrt(dx*dx + dy*dy + dz*dz) - 2 * P.R, o = i === cueIndex ? j : i; if (g < near[o].g) { near[o].g = g; near[o].t = t; } } if (dx*dx + dy*dy < 4 * P.R * P.R) ballBall(P, A, C, ev, t, i, j);
      }
      B.forEach((b, i) => {
        if (b.still) return;
        // 공 바닥이 쿠션 코보다 높으면 쿠션에 안 걸리고 넘어감 → 레일 높이보다 높게 완전히 넘어가면 장외
        const over = b.z - P.R > P.cushionH;
        if (over) { const out = b.x < -P.R || b.x > P.L + P.R || b.y < -P.R || b.y > P.W + P.R;
          if (out && b.z - P.R > (P.railTop ?? 0.052) - 0.004) { ev.push({ t, type: 'offtable', i, speed: Math.hypot(b.vx, b.vy), x: b.x, y: b.y, z: b.z, dx: b.vx, dy: b.vy, q: b.q.slice() }); b.off = true; b.still = true; b.air = false; b.vx = b.vy = b.vz = 0; return; }
          if (!out) return; }
        const sinT = Math.max(-0.95, Math.min(0.95, (P.cushionH - b.z) / P.R));
        const lim = P.R * Math.sqrt(1 - sinT * sinT);
        SIDES.forEach((S, k) => { if (S.test(P, b, lim)) { S.fix(P, b, lim); const pre = P.onCush && { vx: b.vx, vy: b.vy, wx: b.wx, wy: b.wy, wz: b.wz }; cushion(P, b, S.n, ev, t, i, k); if (pre) P.onCush(t, i, k, pre, b); } });
        if (b.air && b.z <= P.R && b.vz < 0) land(P, b, ev, t, i);
      });
      for (const b of B) { if (b.still || b.off) continue; if (moving(P, b)) any = true; else { b.vx = b.vy = b.vz = 0; b.wx = b.wy = b.wz = 0; b.still = true; } }
      if (step % recEvery === 0) rec(t);
      if (!any) break;
      if (P.stopFn && P.stopFn(t, ev)) break;   // 미리보기(결명자차 가이드)용: 필요한 만큼만 굴리고 멈춤
    }
    rec(t);
    return { frames, events: ev, balls: B, duration: t, strike: info, params: P, near };
  }

  /* 물리엔진 리비전: 공 움직임(마찰·쿠션·충돌·큐 타격·미스큐 계산)이 바뀔 때만 +1 (그때 메인화면 버전 vN.NN 도 함께 올림).
     물리 외 변경(화면·메뉴·규칙)은 메인화면 버전만 올리고 이 번호는 그대로.
     Rev.1 11-27 3D 강체 공 · 한국 중대(2448x1224) · 쿠션 40mm
     Rev.2 11-27 밀어/보통/끊어 스트로크 (큐 유효질량 · 팁 반발)
     Rev.3 11-28 스워브·스쿼트 낮춤, 확률 미스큐, 끌기 효율 0.9
     Rev.4 11-30 쿠션 속도 의존 · 역회전 강화 · 공 튐/점프/장외, 미스큐=당점+힘
     Rev.5 11-30 천 씌운 쿠션: 역회전 쿠션 그립이 속도·입사각에 따라 달라짐
     Rev.6 11-30 쿠션 스핀 감소 완화 (역회전 0.3 / 그 외 0.65), 정면 역회전 꺾임 수정
     Rev.7 11-30 밀어/보통/끊어 직진성 차이 (1적구·첫 쿠션 후 꺾임각)
     Rev.8 12-03 초크(결명자) 글루: 미스큐 없음 · 점프 없음
     Rev.9 12-17 힘 미스큐 시작 5.0 m/s (강도바 경계 5.0 / 6.7) */
  const PHYS_REV = 9;
  return { PHYS_REV, DEFAULTS, makeBall, simulate, strike, miscueProb, _int: { cloth, ballBall, cushion, land } };
})();
if (typeof module !== 'undefined') module.exports = BilliardPhysics;
