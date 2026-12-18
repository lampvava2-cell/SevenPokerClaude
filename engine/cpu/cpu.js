/* =====================================================================
   컴터 두뇌 (컴터와 1대1 대전모드 — 1단계: 두뇌 시험)
   - 우리 물리엔진(physics3d.js)으로 후보 샷을 미리 쳐보고(빠른 시뮬) 득점되는 샷을 고른 뒤,
     캐릭터마다 다른 '버릇'(오차·힘 치우침·당점 취향·판단 실수)을 넣어 실제로 침
   - 브라우저(BilliardPhysics 전역)와 node(require) 양쪽에서 동작. 엔진은 고치지 않음 (결정론 유지)
   - 미스큐 0 영역만 사용: 당점 거리 ≤ 0.44, 속도 ≤ 4.5 m/s (physics3d miscueProb 기준)
     → v2.93: 사람처럼 세게 칠 수 있게 속도 ≤ 5.6 m/s (힘 막대 약 80%, 5.0 넘으면 미스큐 확률 1% 안팎)
   ===================================================================== */
const CPU = (() => {
  const B = typeof BilliardPhysics !== 'undefined' ? BilliardPhysics : require('../physics3d.js');
  let D = B.DEFAULTS; const R0 = 0.03075, IDS = ['w', 'o', 'r'];
  const FAST = { dt: 4e-4, maxTime: 6, recordHz: 30 };   // 후보 고르기용 빠른 시뮬 (실제 샷은 게임과 같은 정밀 시뮬)
  const deg = Math.PI / 180;
  // 게임과 같은 판정 (lab2d_app.js judge / points3 그대로)
  function judge(res) { let cush = 0, hit = [], at2 = null;
    for (const e of res.events) { if (e.type === 'cushion' && e.i === 0) { if (hit.length < 2) cush++; }
      if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!hit.includes(o)) { hit.push(o); if (hit.length === 2) at2 = cush; } } }
    return { ok: hit.length === 2 && at2 >= 3, cush, at2, hit }; }
  function points3(res) { let pre = 0; for (const e of res.events) { if (e.type === 'cushion' && e.i === 0) pre++; if (e.type === 'ball' && (e.i === 0 || e.j === 0)) break; } return pre >= 3 ? 3 : pre >= 1 ? 2 : 1; }
  const off = res => res.events.some(e => e.type === 'offtable');
  // pos = [[x,y] 수구, [x,y] 적구1, [x,y] 적구2] (수구가 항상 0번 — 주황이 수구면 주황을 앞에)
  // 빠른 시뮬은 수구가 두 적구를 다 맞힌 순간(성패 결정) 멈춤 — 엔진의 stopFn 훅 사용
  const decided = (t, ev) => { const h = new Set(); for (const e of ev) if (e.type === 'ball' && (e.i === 0 || e.j === 0)) h.add(e.i === 0 ? e.j : e.i); return h.size >= 2; };
  function sim(pos, s, fast, extra) { const P = Object.assign({}, D, fast ? FAST : null, fast ? { stopFn: decided } : null, extra);
    const balls = pos.map((p, k) => B.makeBall(IDS[k], p[0], p[1], P));
    return B.simulate(P, balls, { phi: s.phi, V: s.V, a: s.a, b: s.b, elev: (s.elev ?? 5) * deg, stroke: s.stroke || 'normal', roll: 0.5 }); }
  // 놓친 샷이 얼마나 아까웠나: 1적구 뒤 수구 쿠션 3번 채운 다음 2적구와 가장 가까웠던 틈 (m) — 득점 못 찾았을 때 차선 고르기용
  function nearGap(res) { const ev = res.events; let first = null, c = 0, t3 = null;
    for (const e of ev) { if (e.type === 'ball' && (e.i === 0 || e.j === 0) && first == null) first = e.i === 0 ? e.j : e.i; if (first != null && e.type === 'cushion' && e.i === 0) { c++; if (c === 3) { t3 = e.t; break; } } }
    if (first == null || t3 == null) return 9; const o = first === 1 ? 2 : 1, f = res.frames, hz = res.params.recordHz; let g = 9;
    for (let i = Math.floor(t3 * hz); i < f.length; i++) g = Math.min(g, Math.hypot(f[i][0] - f[i][o * 8], f[i][1] - f[i][o * 8 + 1]) - 2 * R0);
    return Math.max(0, g); }
  // 시드 난수 (같은 시드 → 같은 결정: 리플레이·시험 재현용)
  function rng(seed) { let h = (seed >>> 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;   // 시드 섞기 (연속 시드의 첫 난수가 비슷해지지 않게)
    let s = ((h >>> 0) % 2147483646) + 1; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    r.n = () => { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }; return r; }
  /* 후보 샷 만들기 — 샷 종류 4가지를 섞음 (김피디 결정 2026-12-10)
     direct 적구 먼저 (보통 1점) · bank 쿠션 먼저 (2·3점) · push 밀어치기(오시: 상단당점 + 밀어 스트로크) · draw 극단 하단당점 끌어치기
     KIND_MIX = 후보 비율 겸 '이번 샷은 이걸로 쳐보자' 하는 마음의 비율 */
  const KIND_MIX = { direct: 0.4, bank: 0.35, push: 0.2, draw: 0.05 };   /* v2.93 사람 샷 분석: 끌어치기(아래 당점)는 사람 3.7%뿐 → 줄이고 밀어치기 늘림 */
  const KINDS = Object.keys(KIND_MIX);
  function rayFirstBall(pos, phi) { const c = pos[0], dx = Math.cos(phi), dy = Math.sin(phi);
    for (const o of [1, 2]) { const ox = pos[o][0] - c[0], oy = pos[o][1] - c[1], t = ox * dx + oy * dy; if (t > 0 && ox * ox + oy * oy - t * t < 4 * R0 * R0) return true; } return false; }
  function candidates(pos, ch, r, want) { const pool = { direct: [], bank: [], push: [], draw: [] };
    const TH = [-0.85, -0.65, -0.45, -0.25, 0, 0.25, 0.45, 0.65, 0.85], A = [-0.4, -0.2, 0, 0.2, 0.4], Bv = [0.3, 0.15, 0, -0.2], V = [2.6, 3.6, 4.4, 5.2];   /* v2.93 사람처럼: 힘 막대 55~85% 중심 · '살짝 위' 당점 */
    for (const o of [1, 2]) { const dx = pos[o][0] - pos[0][0], dy = pos[o][1] - pos[0][1], d = Math.hypot(dx, dy), base = Math.atan2(dy, dx);
      for (const t of TH) { const phi = base + Math.asin(Math.max(-1, Math.min(1, t * 2 * R0 / d)));
        for (const a of A) for (const b of Bv) { if (Math.hypot(a, b) > 0.44) continue; for (const v of V) pool.direct.push({ kind: 'direct', o, th: t, phi, a, b, V: v }); }
        for (const [a, b] of [[0, 0.44], [-0.2, 0.39], [0.2, 0.39]]) for (const v of [3.2, 4.2, 5.0]) pool.push.push({ kind: 'push', o, th: t, phi, a, b, V: v, stroke: 'push' });
        for (const [a, b] of [[0, -0.44], [-0.2, -0.39], [0.2, -0.39]]) for (const v of [3.8, 4.6]) pool.draw.push({ kind: 'draw', o, th: t, phi, a, b, V: v }); } }
    for (let k = 0; k < 90; k++) { const phi = k * 4 * deg; if (rayFirstBall(pos, phi)) continue;   // 쿠션부터 맞히는 방향 (4° 간격)
      for (const a of [-0.35, 0, 0.35]) for (const v of [3.8, 4.6, 5.4]) pool.bank.push({ kind: 'bank', o: 0, th: 0, phi, a, b: 0, V: v }); }
    const out = [];
    for (const k of KINDS) { const p = pool[k]; for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      out.push(...p.slice(0, Math.max(1, Math.round(ch.breadth * ((want ? 0.5 : 1) * KIND_MIX[k] + (k === want ? 0.5 : 0)))))); }   // 이번에 마음먹은 종류(want)는 탐색의 절반 이상
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out.slice(0, ch.breadth); }
  // 캐릭터 취향 점수 (같은 득점 샷이면 어떤 걸 고르나)
  function taste(c, ch) { let s = 0; const p = ch.pref || {};
    if (p.power) s += p.power * (c.V - 4.4); if (p.spin) s += p.spin * (Math.abs(c.a) - 0.2); if (p.simple) s -= p.simple * (c.pts - 1) + p.simple * 0.3 * Math.abs(c.th); return s; }
  /* v2.93 현실성 (멀티 사람 3쿠션 샷 189개 분석 → docs/cpu_style_report.html)
     - 근본없는 길(키스·1적구 재접촉·쿠션 6번 이상 헤맴)은 사람에겐 우연일 뿐 → 알고 고르지 않게 큰 감점
     - 대회전(1적구 뒤 네 쿠션을 다 돎) 가산 · 빈쿠션(쿠션 3번 먼저) 조금 가산 · 걸어치기(쿠션 1~2번 먼저) 감점
     - 힘은 사람 습관(힘 막대 가운데값 74%)에 가까울수록 · 2적구에 겨우 닿는(0.2m/s 미만) 샷 감점 */
  const VMAX = 5.6, powOf = V => Math.pow(Math.max(0, (V - 0.35) / 7.65), 1 / 1.6);
  function realFx(res) { let hits = [], pre = 0, cush = 0, kiss = false, reHit = 0, sp2 = 1, seq = [];
    for (const e of res.events) { if (e.type === 'cushion' && e.i === 0) { if (!hits.length) pre++; else seq.push(e.side); if (hits.length < 2) cush++; }
      if (e.type === 'ball' && e.i !== 0 && e.j !== 0 && hits.length === 1) kiss = true;
      if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!hits.length) hits.push(o); else if (o === hits[0]) reHit++; else { sp2 = e.speed; break; } } }
    const around = seq.length >= 4 && new Set(seq.slice(0, 4)).size === 4;
    return { fluke: kiss || reHit > 0 || cush >= 6, around, hook: pre >= 1 && pre <= 2, bank: pre >= 3, sp2 }; }
  function realism(c) { const f = c.fx; if (!f) return 0; let s = 0;
    if (f.fluke) s -= 6; if (f.around) s += 1.5; if (f.bank) s += 0.6; if (f.hook) s -= 1.2;
    s -= 3 * Math.abs(powOf(c.V) - 0.74); if (f.sp2 < 0.2) s -= (0.2 - f.sp2) * 10; return s; }
  // 한 번의 결정 + 실제 샷. 반환: { plan(노린 샷), shot(실제로 친 샷), res(정밀 시뮬 결과), ok, pts, found(득점 샷을 찾았나), ms }
  function decide(pos, ch, seed) { const t0 = Date.now(), r = rng(seed); let sims = 0;
    // 이번 샷은 어떤 종류로 쳐볼까 (KIND_MIX 비율) — 그 종류의 득점 샷을 찾으면 우선, 없으면 아무 득점 샷
    let want = KINDS[KINDS.length - 1]; { let x = r(); for (const k of KINDS) { x -= KIND_MIX[k]; if (x < 0) { want = k; break; } } }
    // 1) 훑어보기: 후보 일부를 빠르게 쳐봄  2) 다듬기: 아깝게 놓친 샷 주변(두께·힘 조금씩)을 다시 쳐봄 — 사람이 '조금만 더 얇게' 하듯
    const scanN = Math.round(ch.breadth * 0.6), cands = candidates(pos, Object.assign({}, ch, { breadth: scanN }), r, want), good = [], misses = []; let bestMiss = null;
    const test = c => { const res = sim(pos, c, true); sims++; if (off(res)) return; const j = judge(res);
      if (j.ok) { if (!good.some(g => Math.abs(g.phi - c.phi) < 0.05 * deg && g.V === c.V && g.a === c.a && g.b === c.b)) good.push(Object.assign(c, { pts: points3(res), fx: realFx(res) })); }
      else { const g = nearGap(res); c.g = g; misses.push(c); if (!bestMiss || g < bestMiss.g) bestMiss = c; } };
    cands.forEach(test);
    const STEPS = [[0.3, 1], [-0.3, 1], [0.6, 1], [-0.6, 1], [0, 1.1], [0, 0.9], [0.15, 1.05], [-0.15, 0.95]];
    misses.sort((x, y) => (x.g + (x.kind === want ? 0 : 0.08)) - (y.g + (y.kind === want ? 0 : 0.08)));   // 마음먹은 종류의 아까운 샷부터 다듬기
    for (const m of misses.slice(0, 8)) { if (m.g > 0.25 || sims >= ch.breadth) break;
      for (const [dp, kv] of STEPS) { if (sims >= ch.breadth) break; test({ kind: m.kind, stroke: m.stroke, o: m.o, th: m.th, phi: m.phi + dp * deg, V: Math.min(VMAX, m.V * kv), a: m.a, b: m.b }); } }
    // 튼튼한 샷 우선: 상위 후보를 작은 오차로 몇 번 더 쳐봄 (조금 빗나가도 들어가나)
    if (ch.robust && good.length) { good.sort((x, y) => taste(y, ch) + realism(y) + (y.kind === want ? 3 : 0) - taste(x, ch) - realism(x) - (x.kind === want ? 3 : 0)); for (const c of good.slice(0, ch.robust)) { let k = 0;
      for (let i = 0; i < 4; i++) { const res = sim(pos, Object.assign({}, c, { phi: c.phi + r.n() * 0.6 * deg, V: c.V * (1 + r.n() * 0.04) }), true); sims++; if (judge(res).ok && !off(res)) k++; } c.rob = k / 4; } }
    const score = c => taste(c, ch) + realism(c) + (c.rob != null ? 2 * c.rob : 0) + (c.kind === want || (want === 'bank' && c.pts > 1) ? (c.rob == null || c.rob >= 0.5 ? 3 : 0.8) : 0);   // 마음먹은 종류라도 튼튼하지 않으면 덜 고집
    let plan, found = good.length > 0;
    if (found && r() >= ch.blunder) { good.sort((x, y) => score(y) - score(x)); plan = good[Math.min(good.length - 1, Math.floor(Math.pow(r(), 3) * Math.min(3, good.length)))]; }
    else if (bestMiss && r() >= ch.blunder) plan = bestMiss;   // 득점 샷이 없으면 가장 아까운 샷
    else plan = cands[Math.floor(r() * cands.length)];   // 판단 실수: 아무 샷이나 (왕초보 버릇)
    // 실행: 캐릭터 오차·치우침
    const e = ch.err, V = Math.min(VMAX, Math.max(1.2, plan.V * (ch.vBias || 1) * (1 + r.n() * e.v)));
    let a = plan.a + r.n() * e.s, b = plan.b + r.n() * e.s; const h = Math.hypot(a, b); if (h > 0.44) { a *= 0.44 / h; b *= 0.44 / h; }
    const shot = { phi: plan.phi + r.n() * e.phi * deg, V, a, b, elev: 5, stroke: plan.stroke || 'normal' };
    const res = sim(pos, shot, false); const j = judge(res), ok = j.ok && !off(res);
    return { want, plan: { kind: plan.kind || 'direct', stroke: plan.stroke || 'normal', phi: plan.phi, V: plan.V, a: plan.a, b: plan.b, o: plan.o, th: plan.th, pts: plan.pts }, shot, res, ok, pts: ok ? points3(res) : 0, found, sims, ms: Date.now() - t0 }; }
  /* 샷 성향 (낮은 실력을 다채롭게 · 최고 단계(10단계) 한 샷 득점률 약 50% — 김피디 결정 2026-12-10)
     정석형 각도 오차 0.25° ≈ 37%, 동네 고수 0.15° ≈ 57% (같은 배치 30개 실측)
     breadth 탐색 폭(후보 수) · blunder 판단 실수 확률 · err 실행 오차(각도°, 힘 비율, 당점) · vBias 힘 치우침 · pref 취향 · robust 튼튼함 검사 후보 수 */
  /* v2.93 현실성 점수·센 힘을 넣은 뒤 단계별 득점률을 예전과 같게 다시 맞춤 (사람 배치 189개×2회 실측): 왕초보 각도 오차 1.2→1.6° · 소심형 0.7→0.86° · 회전 마니아 0.6→1.05°
     성향별 득점률 실측(새): 왕초보 7% · 소심형 11% · 힘자랑형 16% · 회전 마니아 11% · 정석형 40% · 동네 고수 56% → 단계별 예상 1단계 ≈ 10% … 10단계 ≈ 51% (예전과 ±0.4%p) */
  const CHARS = {
    rookie: { name: '왕초보', breadth: 40, blunder: 0.3, err: { phi: 1.6, v: 0.15, s: 0.1 }, note: '두께를 자주 틀리고 힘이 들쭉날쭉 · 생각도 대충' },
    timid: { name: '소심형', breadth: 100, blunder: 0.1, err: { phi: 0.86, v: 0.07, s: 0.05 }, vBias: 0.85, pref: { power: -1 }, note: '늘 약하게 쳐서 쿠션이 모자람' },
    power: { name: '힘자랑형', breadth: 100, blunder: 0.1, err: { phi: 0.8, v: 0.1, s: 0.06 }, vBias: 1.18, pref: { power: 1 }, note: '무조건 세게 — 공은 많이 도는데 정확도가 낮음' },
    spin: { name: '회전 마니아', breadth: 130, blunder: 0.08, err: { phi: 1.05, v: 0.07, s: 0.15 }, pref: { spin: 2 }, note: '당점을 과하게 — 가끔 멋진 샷, 자주 엉뚱한 샷' },
    basic: { name: '정석형', breadth: 200, blunder: 0.03, err: { phi: 0.2, v: 0.025, s: 0.025 }, pref: { simple: 1 }, robust: 3, note: '쉬운 1점짜리 위주 · 실수가 적음' },
    local: { name: '동네 고수', breadth: 320, blunder: 0.02, err: { phi: 0.1, v: 0.015, s: 0.015 }, robust: 5, note: '튼튼한 샷을 골라 정확하게 침 (최고 난이도)' } };
  /* 컴터 한 명 = 6가지 샷 성향을 확률로 섞은 선수 (김피디 결정 2026-12-10)
     - 샷마다 그 단계의 비율로 성향 하나를 뽑아 그 성향대로 생각하고 침
     - 하수 단계일수록 열등한 성향 비중↑, 고수 단계일수록 우등한 성향 비중↑
     - 1대1 경기를 할수록 단계가 하나씩 올라감 (1번째 경기 = 1단계 … 10번째 경기부터 10단계 유지)
     ORDER: 열등 → 우등 (득점률 실측 순) · LEVELS[n] = 성향별 비율(%) — 이 표만 고치면 실력 곡선이 바뀜 */
  const ORDER = ['rookie', 'timid', 'power', 'spin', 'basic', 'local'];
  const LEVELS = [null,         // 예상 한 샷 득점률 (성향별 실측 × 비율)
    [50, 25, 15, 10, 0, 0],    // 1단계  ≈ 5%
    [38, 24, 20, 15, 3, 0],    // 2     ≈ 7%
    [30, 22, 20, 18, 8, 2],    // 3     ≈ 10%
    [22, 18, 18, 18, 16, 8],   // 4     ≈ 16%
    [15, 14, 16, 17, 22, 16],  // 5     ≈ 22%
    [10, 10, 14, 15, 26, 25],  // 6     ≈ 28%
    [6, 7, 10, 12, 28, 37],    // 7     ≈ 34%
    [3, 4, 7, 9, 27, 50],      // 8     ≈ 40%
    [1, 2, 4, 7, 24, 62],      // 9     ≈ 46%
    [0, 0, 0, 5, 20, 75]];     // 10단계 (최고) ≈ 50%
  const MAX_LEVEL = LEVELS.length - 1;
  const levelForMatch = n => Math.max(1, Math.min(MAX_LEVEL, n | 0));   // n = 몇 번째 1대1 경기인가 (1부터)
  function pickStyle(level, r) { const w = LEVELS[Math.max(1, Math.min(MAX_LEVEL, level))], tot = w.reduce((x, y) => x + y, 0); let x = r() * tot;
    for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return ORDER[i]; } return ORDER[ORDER.length - 1]; }
  // 한 샷 결정: 이 단계 비율로 성향을 뽑고 → 그 성향으로 decide. 반환에 style(뽑힌 성향 키) 추가
  function decideMix(pos, level, seed) { const r = rng((seed * 7919 + 17) >>> 0), k = pickStyle(level, r); return Object.assign(decide(pos, CHARS[k], seed), { style: k, level }); }
  /* 연출 (김피디 결정 2026-12-10) — 단계와 무관하게
     THINK_MS: 생각하는 시간 4~6초 (실제 계산이 빨리 끝나도 이만큼은 기다림, 더 걸리면 그대로)
     AIM_MS: 치기 직전 노린 방향 가이드를 약 1초 보여줌 (실제 샷은 실행 오차만큼 빗나감) */
  const THINK_MS = [4000, 6000], AIM_MS = 1000;
  // 게임 화면의 물리값(params)으로 생각하게 함 — 컴터가 노린 샷과 실제 화면 물리가 어긋나지 않게 (숫자 값만 덮어씀)
  function setBase(p) { const o = Object.assign({}, B.DEFAULTS); if (p) for (const k in p) if (typeof p[k] === 'number' || typeof p[k] === 'boolean') o[k] = p[k]; D = o; }
  return { decide, decideMix, pickStyle, levelForMatch, sim, judge, points3, rng, CHARS, ORDER, LEVELS, MAX_LEVEL, FAST, THINK_MS, AIM_MS, KIND_MIX, setBase };
})();
if (typeof module !== 'undefined') module.exports = CPU;
