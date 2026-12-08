// 특정 샷 비교 리플레이: 지금 게임(튜닝) 엔진 vs 튜닝 없는 오리지널 물리 — 두 경로를 겹쳐 연속 재생하는 HTML 을 만듦
// 사용: node engine/shot_compare/compare.js shot.txt --no 66 --out <폴더> [--note "추가 설명 한 줄"]...
//   shot.txt = 게임의 '샷 데이터 복사' 글 그대로 (CAROM_SHOT {...})
// 결과: <out>/compare.html (아티팩트 게시용, 문서 뼈대 없음) · <out>/<번호>번샷_튜닝비교.html (공유용 단독 파일)
const fs = require('fs'), path = require('path'), B = require('../physics3d.js');
const argv = process.argv.slice(2), opt = { notes: [] }; let file = null;
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--no') opt.no = argv[++i]; else if (a === '--out') opt.out = argv[++i]; else if (a === '--note') opt.notes.push(argv[++i]); else file = a; }
const raw = fs.readFileSync(file || 0, 'utf8'), j = JSON.parse(raw.slice(raw.indexOf('{')));
const out = opt.out || '.', no = opt.no ? String(opt.no).replace(/^#/, '') : '';
const D0 = B.DEFAULTS;
// 오리지널 = 현장 체감·아케이드 보정을 모두 이론값(0 또는 1)으로. 천·공·쿠션 기본 물성, 스쿼트·점프·착지는 그대로.
const GROUPS = [
  ['스트로크 체감 보정', { strokeFeel: 0 }, () => `${D0.strokeFeel}`, '0'],
  ['직진성 (밀어/끊어)', { strokeStraight: { push: 0, normal: 0, snap: 0 } }, () => `밀어 ${D0.strokeStraight.push} / 끊어 ${D0.strokeStraight.snap}`, '0'],
  ['당점 회전 효율', { tipSpinEff: 1 }, () => `${D0.tipSpinEff}`, '1'],
  ['스워브 세기', { swerveK: 1 }, () => `${D0.swerveK}`, '1 (이론)'],
  ['쿠션 눌림', { cushComp: 0 }, () => `${D0.cushComp * 1000}mm/(m/s)`, '0'],
  ['세게 박을 때 반발 감소', { eSpeedK: 0 }, () => `${+(D0.eSpeedK * 100).toFixed(1)}%`, '0'],
  ['쿠션 미끄럼 마찰 증폭', { slipGrip: 0 }, () => `${D0.slipGrip}`, '0'],
  ['역회전 쿠션 보정 (그립·되튐 한계·회전 감소)', { revGrip0: 1, revGripSpeed: 0, revGripNormal: 0, revGripMin: 1, revGripMax: 1, revBackMax: 99, revHeadOn: 99, revSpinLoss: 1 }, () => `그립 ${D0.revGrip0}~${D0.revGripMax}배 · 회전 감소 ${D0.revSpinLoss * 100}%만`, '없음 (1배·100%)'],
  ['그 외 쿠션 회전 감소', { cushSpinLoss: 1 }, () => `${D0.cushSpinLoss * 100}%만`, '100%']];
const PURE = Object.assign({}, ...GROUPS.map(g => g[1]));
const four = j.mode === 'four', ids = four ? ['w', 'y', 'r', 'r2'] : ['w', 'o', 'r'];
const names = j.before.map(b => b.ball), RAILS = ['왼쪽 단쿠션', '오른쪽 단쿠션', '아래 장쿠션', '위 장쿠션'];
const colorOf = n => /흰/.test(n) ? '#f7f7f2' : /주황/.test(n) ? '#ff9a1f' : /노랑/.test(n) ? '#ffd23a' : /빨강/.test(n) ? '#e8322b' : '#bbbbbb';
const run = extra => { const P = Object.assign({}, D0, j.params, extra); const balls = j.before.map((b, k) => B.makeBall(ids[k], b.x, b.y, P));
  const s = j.shot; return B.simulate(P, balls, { phi: s.phiDeg * Math.PI / 180, V: s.V, a: s.a, b: s.b, elev: s.elevDeg * Math.PI / 180, stroke: s.stroke, roll: s.roll }); };
const R = (j.params && j.params.R) || D0.R;
const evs = r => r.events.filter(e => e.type === 'ball' || e.type === 'cushion');
// 3쿠션 판정 (수구 = 0번 공): 두 적구를 모두 맞히고, 두 번째 적구 전에 수구 쿠션 3번 이상
function judge(r) { if (four) return null; const hit = []; let cush = 0, ok = false;
  for (const e of evs(r)) { if (e.type === 'cushion' && e.i === 0) cush++; if (e.type === 'ball' && (e.i === 0 || e.j === 0)) { const o = e.i === 0 ? e.j : e.i; if (!hit.includes(o)) { hit.push(o); if (hit.length === 2) { ok = cush >= 3; break; } } } }
  return { ok, hit, cush, why: ok ? '득점' : hit.length === 0 ? '적구 미스' : hit.length === 1 ? '제2적구 미스' : `쿠션 ${cush}번 (3번 미만)` }; }
const T = run({}), Pu = run(PURE);
// 기록 재현 확인
const rec = j.result && j.result.final ? T.balls.map((b, k) => Math.hypot(b.x - j.result.final[k].x, b.y - j.result.final[k].y) * 100) : [];
const pack = r => { const step = 4, fr = []; for (let i = 0; i < r.frames.length; i += step) { const f = r.frames[i]; fr.push(names.map((_, b) => [+f[b * 8].toFixed(4), +f[b * 8 + 1].toFixed(4)])); }
  const l = r.frames[r.frames.length - 1]; fr.push(names.map((_, b) => [+l[b * 8].toFixed(4), +l[b * 8 + 1].toFixed(4)]));
  return { hz: 240 / step, dur: +r.duration.toFixed(2), fr, ev: evs(r).map(e => ({ t: +e.t.toFixed(3), type: e.type, i: e.i, j: e.j, side: e.side })) }; };
const dT = pack(T), dP = pack(Pu);
const evTxt = e => e.type === 'ball' ? `${names[e.i]}↔${names[e.j]}` : `${names[e.i]} ${RAILS[e.side]}`;
const f2 = x => x.toFixed(2);
// --- 요약 ---
const S = [];
const fb = r => evs(r).find(e => e.type === 'ball');
{ const a = fb(T), b = fb(Pu); if (a && b) S.push(`첫 충돌(${evTxt(a)}) 속도: 튜닝 ${f2(a.speed)} vs 오리지널 ${f2(b.speed)} m/s.`); }
{ const A = dT.ev, Bv = dP.ev; let k = 0; while (k < A.length && k < Bv.length && evTxt(A[k]) === evTxt(Bv[k]) && Math.abs(A[k].t - Bv[k].t) < 0.03) k++;
  if (k >= A.length && k >= Bv.length) S.push('컨택 순서·시점이 두 엔진에서 같아요.');
  else S.push(`처음 갈리는 지점: ${k + 1}번째 컨택 — 튜닝 ${A[k] ? `${f2(A[k].t)}s ${evTxt(A[k])}` : '(없음)'} / 오리지널 ${Bv[k] ? `${f2(Bv[k].t)}s ${evTxt(Bv[k])}` : '(없음)'}.`); }
{ const seq = d => d.ev.filter(e => e.type === 'cushion' && e.i === 0).map(e => RAILS[e.side].replace(/ .*$/, '')); const a = seq(dT), b = seq(dP);
  S.push(`${names[0]} 쿠션 순서: 튜닝 ${a.join('→') || '없음'} (${a.length}번) / 오리지널 ${b.join('→') || '없음'} (${b.length}번)${a.join() === b.join() ? ' — 순서는 같음' : ''}.`); }
{ const key = e => e.type === 'ball' ? [e.i, e.j].sort().join('-') : null, kt = new Set(dT.ev.map(key).filter(Boolean)), kp = new Set(dP.ev.map(key).filter(Boolean));
  dP.ev.filter(e => e.type === 'ball' && !kt.has(key(e))).forEach(e => S.push(`오리지널에서만: ${f2(e.t)}s <b>${evTxt(e)}</b> 충돌 (튜닝에선 없음).`));
  dT.ev.filter(e => e.type === 'ball' && !kp.has(key(e))).forEach(e => S.push(`튜닝에서만: ${f2(e.t)}s <b>${evTxt(e)}</b> 충돌 (오리지널에선 없음).`)); }
const jt = judge(T), jp = judge(Pu);
if (jt) { // 수구가 제2적구(튜닝에서 먼저 안 맞은 공)에 가장 가까이 간 틈
  const other = [1, 2].find(o => o !== (jt.hit[0] ?? 2)); const gap = d => { let m = 9; d.fr.forEach(f => { m = Math.min(m, Math.hypot(f[0][0] - f[other][0], f[0][1] - f[other][1])); }); return Math.max(0, (m - 2 * R) * 100); };
  S.push(`${names[0]}이 ${names[other]}에 가장 가까이 간 틈: 튜닝 ${gap(dT).toFixed(1)}cm, 오리지널 ${gap(dP).toFixed(1)}cm.`);
  S.push(jt.ok === jp.ok && jt.why === jp.why ? `판정: <b>두 엔진 모두 ${jt.why}</b>.` : `판정이 달라요: 튜닝 <b>${jt.why}</b> / 오리지널 <b>${jp.why}</b>.`); }
S.push('멈춘 위치 차이: ' + names.map((n, k) => `${n} ${(Math.hypot(T.balls[k].x - Pu.balls[k].x, T.balls[k].y - Pu.balls[k].y) * 100).toFixed(1)}cm`).join(' · ') + '.');
// 튜닝을 하나씩 오리지널로 돌렸을 때 수구 멈춤 위치가 얼마나 달라지나
const abl = GROUPS.map(g => { const r = run(g[1]); const w = r.balls[0]; return [g[0], Math.hypot(w.x - T.balls[0].x, w.y - T.balls[0].y) * 100, judge(r)]; }).sort((a, b) => b[1] - a[1]);
const big = abl.filter(a => a[1] >= 0.5), none = abl.filter(a => a[1] < 0.5);
S.push(`튜닝을 하나씩 빼 보면 ${names[0]} 멈춤 위치가 이만큼 달라져요: ` + (big.length ? big.map((a, i) => (i ? '' : '<b>') + `${a[0]} ${a[1].toFixed(0)}cm` + (i ? '' : '</b>')).join(' · ') : '거의 없음') + (none.length ? `. 영향 없음: ${none.map(a => a[0]).join(', ')}.` : '.'));
if (jt) { const flip = abl.filter(a => a[2] && a[2].why !== jt.why); if (flip.length) S.push(`하나만 빼도 판정이 바뀌는 튜닝: ${flip.map(a => `${a[0]} (→ ${a[2].why})`).join(', ')}.`); }
opt.notes.forEach(n => S.push(n.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))));
const who = (j.result && j.result.verdict || '').split('·').map(s => s.trim()).filter((s, i) => i === 0 || /회차/.test(s)).map(s => s.replace(/^실패 \(|^득점 \(|\)$/g, '')).join(' · ');
const meta = { R, names, colors: names.map(colorOf), summary: S, knobs: GROUPS.map(g => [g[0], g[2](), g[3]]) };
const title = no ? `${no}번 샷 튜닝 비교` : '샷 튜닝 비교', h1 = no ? `${no}번 샷 · 튜닝 vs 오리지널` : '샷 · 튜닝 vs 오리지널';
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tpl = fs.readFileSync(path.join(__dirname, 'tpl.html'), 'utf8');
const body = tpl.replace('__TITLE__', escH(title)).replace('__H1__', escH(h1)).replace('__WHO__', escH(who || '기록된 샷'))
  .replace('__DATA__', () => JSON.stringify({ tuned: dT, pure: dP, meta }).replace(/</g, '\\u003c'));
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'compare.html'), body);
const solo = path.join(out, `${no || 'shot'}번샷_튜닝비교.html`);
fs.writeFileSync(solo, '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + body.replace('<div class="wrap">', '</head><body><div class="wrap">') + '\n</body></html>\n');
console.log(`기록 재현: ${rec.length ? rec.map(x => x.toFixed(2) + 'cm').join(' / ') : '(기록 없음)'}  ${rec.every(x => x < 0.5) ? 'OK' : '⚠ 기록과 다름 — 게임 엔진이 바뀌었을 수 있음'}`);
console.log('튜닝:', dT.ev.map(e => `${f2(e.t)} ${evTxt(e)}`).join(' | '));
console.log('오리지널:', dP.ev.map(e => `${f2(e.t)} ${evTxt(e)}`).join(' | '));
S.forEach(s => console.log(' -', s.replace(/<\/?b>/g, '')));
console.log('→', path.join(out, 'compare.html'), '·', solo);
