window.IS_MATCH = true;   // 실험실(lab2d_app.js)의 1인 연습 전용 동작 끄기

/* ===================== 샷 채팅창 (멀티플레이) =====================
   경기 기록 = 이벤트 목록(경기 시작 · 샷 · 한마디). 서버(구글 Apps Script + 시트)에 한 줄씩 쌓이고, 각 폰은 2~3초마다 새 줄만 받아옴.
   샷은 '데이터'(배치 + 조준·힘·당점·스트로크·미스큐 난수)만 저장 — 엔진이 결정적이라 썸네일·리플레이는 각 폰이 다시 계산해 그림.
   서버가 없으면(미리보기·시험) 같은 규칙으로 이 기기 안에 저장하는 '로컬 서버'로 동작. */
const MATCH_KEY = 'shotchat_v1';
// 친구 셋 전용 게임: 참가자 이름 고정 (다이 색도 사람에 붙음 — 이디렉 파랑 · 박도령 초록 · 김피디 보라)
const FRIENDS = ['이디렉', '박도령', '김피디'];
const pn = i => `${i + 1}${MT.players[i].name}`; // 화면 표시용 이름: 치는 순서 번호를 붙임 (1이디렉 · 2박도령 · 3김피디)
// 참가자마다 자기 다이 색으로 침: 1번 파랑(다이색깔01) · 2번 초록(02) · 3번 보라(06). 썸네일·플레이·리플레이 모두 그 색
const PLAYER_THEME = [0, 1, 5], userTheme = themeIdx;
const IDS = { three: ['w', 'o', 'r'], four: ['w', 'y', 'r', 'r2'] };
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// --- 서버 연결: Apps Script 웹앱 안에서 열리면 google.script.run, 아니면 이 기기 안의 로컬 서버 ---
const LOCAL_SRV = 'shotchat_srv_v2';
const BACKEND = (window.google && google.script && google.script.run) ? {
  kind: 'server', poll: 2500,
  call: req => new Promise((ok, no) => google.script.run.withSuccessHandler(ok).withFailureHandler(no).api(req)) } : {
  kind: 'local', poll: 1000,
  call: req => new Promise(ok => { let S; try { S = JSON.parse(localStorage.getItem(LOCAL_SRV) || 'null'); } catch (e) {}
    S = S || { matches: {} }; ok(srvHandle(S, req, () => { try { localStorage.setItem(LOCAL_SRV, JSON.stringify(S)); } catch (e) {} })); }) };
// 샷 고유번호 (v2.16): 서버가 붙인 g (모든 멀티 경기 통틀어 이어짐), 예전 샷·시험 방은 경기 안 순번
const sno = it => it.g || it.k + 1;
// 우승 기록 (서버 Code.gs 의 hof 탭과 같은 내용): 회차는 종목별 1부터 · 기간은 시작일·종료일 모두 셈
const HOF_PRIZE = '청년회 모임 비용 엔분의 일에서 5천원 공제 쿠폰';   // v2.44 1만원 → 5천원
const wonOf = v => { if (typeof v === 'number') return v; const t = String(v || ''); let m = t.match(/(?:([\d.]+)\s*만)?\s*(?:([\d.]+)\s*천)?\s*원/); if (m && (m[1] || m[2])) return Math.round((+m[1] || 0) * 10000 + (+m[2] || 0) * 1000); m = t.match(/([\d,]+)\s*원/); return m ? +m[1].replace(/,/g, '') : 0; };   /* 서버 won_ 과 같음 */
const hofDay = t => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const hofDays = (a, b) => Math.round((hofDay(b) - hofDay(a)) / 864e5) + 1;
const hofDate = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${z(d.getFullYear() % 100)}년${z(d.getMonth() + 1)}월${z(d.getDate())}일`; };
// 서버 규칙 (Apps Script Code.gs의 api()와 똑같은 동작): 경기 여러 개, 경기마다 이벤트 줄
function srvHandle(S, req, save) {
  if (req.op === 'list') return { matches: Object.values(S.matches).map(x => Object.assign({}, x.m, { last: undefined })).sort((a, b) => (b.lastT || 0) - (a.lastT || 0)) };
  if (req.op === 'sync') { const x = S.matches[req.mid]; if (!x) return { ok: false, reason: 'no-match' };
    const now = Date.now(), P = x.pres = x.pres || {}; if (req.pres && req.pres.who >= 0) { P[req.pres.who] = { s: req.pres.s, t: now }; save(); }
    return { mid: req.mid, last: x.m.last, events: x.rows.filter(r => r.seq > (req.since || 0)), pres: { now, who: P } }; }
  if (req.op === 'hof') return { ok: true, hof: (S.hof || []).find(h => h.mid === req.mid) || null };
  if (req.op === 'cpnCnt') { const o = { 0: {}, 1: {}, 2: {} }; (S.cpn || []).forEach(c => { const k = window.CPN ? CPN.key(c.kind, c.item) : c.kind, w = o[c.who] || (o[c.who] = {}); w[k] = (w[k] || 0) + 1; }); return { ok: true, cnt: o }; }   // v3.74
  if (req.op === 'cpnAdd') { S.cpn = S.cpn || []; if (!S.cpn.some(c => c.id === req.id)) { S.cpn.push(req); save(); } return { ok: true }; }
  if (req.op === 'prize') { const out = {}; (S.hof || []).forEach(h => { if (h.winner) out[h.winner] = (out[h.winner] || 0) + wonOf(h.prize); }); return { ok: true, prize: out }; }
  if (req.op === 'post') { const d = req.d, type = req.type; let x;
    if (type === 'match') { x = S.matches[d.id] = { m: { id: d.id, name: d.name || '', mode: d.mode, created: d.t, players: d.players, scores: [0, 0, 0], turn: 0, winner: null, shots: 0, lastT: d.t, last: 0, rules: d.rules || 1, chance: 1, cz: 1 }, rows: [] }; if (d.dev) x.m.dev = 1; if (d.fin4) x.m.fin4 = 1; if (isOrder(d.order)) { x.m.order = d.order; x.m.turn = d.order[0]; } if (d.solo != null) { x.m.solo = d.solo; x.m.turn = d.solo; } }
    else { x = S.matches[d.mid]; if (!x) return { ok: false, reason: 'no-match' }; }
    if (x.rows.some(r => r.d.id === d.id) && type !== 'match') return { ok: true, dup: true };
    if (type !== 'match' && type !== 'shot' && x.m.winner != null) return { ok: false, reason: 'over' };
    if (type === 'rules') { if ((x.m.rules || 1) >= 2) return { ok: false, reason: 'already' }; x.m.rules = 2; x.m.chance = 1; }
    if (type === 'fin4') { if (x.m.mode !== 'four' || x.m.fin4) return { ok: false, reason: 'already' }; x.m.fin4 = 1; }
    if (type === 'chalk') { const r = chalkUse(x.m, d); if (r) return { ok: false, reason: r }; }
    if (type === 'tea') { const r = teaUse(x.m, d); if (r) return { ok: false, reason: r }; }
    if (type === 'shot') { const m = x.m; if (d.k !== m.shots || m.winner != null) return { ok: false, reason: 'stale' };
      if (!m.dev) { if (!(S.g >= 0)) S.g = Math.max(0, ...Object.values(S.matches).filter(y => !y.m.dev).map(y => y.m.gLast || y.m.shots || 0)); d.g = ++S.g; m.gLast = d.g; if (!m.gFirst) m.gFirst = d.g; }
      chalkShot(m, d); m.shots++;
      if (fin4Step(m, d.by, d.sum)) { m.winner = d.by; if (!m.dev) { S.hof = S.hof || []; if (!S.hof.some(h => h.mid === m.id)) S.hof.push({ no: S.hof.filter(h => h.mode === m.mode).length + 1, mid: m.id, mode: m.mode, name: m.name, winner: (m.players[d.by] || {}).name || '', start: m.created, end: d.t, days: hofDays(m.created, d.t), prize: HOF_PRIZE }); } }
      else if (d.sum.kind !== 'ok') { if ((m.rules || 1) >= 2 && (m.chance || 1) === 1) m.chance = 2; else { m.chance = 1; m.turn = nextTurn(m); chalkTurnEnd(m); } } else m.chance = 1; }   // 득점하면 다음 샷은 다시 1회차
    const seq = ++x.m.last; x.rows.push({ seq, type, d }); x.m.lastT = d.t; save(); return { ok: true, seq }; }
  return { ok: false, reason: 'op' }; }
// ---- 초크바르기 규칙 (서버 Code.gs 와 똑같이): 모두 초크 1개로 시작(예전 경기는 업데이트 시점부터 1개씩)
// 한 턴에 3점 낼 때마다 초크 +1. 1회차일 때만 사용 가능 → 그 턴 동안 득점 ×1.5(2회차 득점도 ×1.5) + 초크 턴 득점 누적 2번마다 다방커피 이용권 1장. 2회차까지 실패하면 효과 끝
/* v2.86 4구 마무리 3쿠션 (서버 Code.gs fin4Step_ 와 똑같이): 새로 만든 4구 경기(fin4)만.
   목표 점수에 닿으면 m.fl[by] = 3 (남은 마무리 횟수) → 마무리 득점(sum.fin)마다 −1 → 0 이 되면 승리. 3쿠션·예전 4구 경기는 목표 점수 = 승리 */
function fin4Step(m, by, sum) { if (!(m.mode === 'four' && m.fin4)) return m.scores[by] >= m.players[by].target;
  m.fl = m.fl || [null, null, null];
  if (m.fl[by] != null) { if (sum && sum.fin && m.fl[by] > 0) m.fl[by]--; return m.fl[by] <= 0; }
  if (m.scores[by] >= m.players[by].target) m.fl[by] = 3; return false; }
function chalkInit(m) { if (!m.chalks) m.chalks = [1, 1, 1]; if (!m.cups) m.cups = [0, 0, 0]; if (m.boost === undefined) m.boost = null; m.tp = m.tp || 0; m.ta = m.ta || 0; }
// 다음 차례: 혼자 치는 방(개발자모드)은 턴이 끝나도 같은 사람, 보통은 1→2→3 순서
// 샷 순서: 경기 만들 때 무작위로 정한 m.order (예: [1,2,0] = 2박도령→3김피디→1이디렉), 경기 끝까지 그대로. 예전 경기는 1→2→3
const isOrder = o => Array.isArray(o) && o.length === 3 && [0, 1, 2].every(i => o.includes(i));
const orderOf = m => isOrder(m.order) ? m.order : [0, 1, 2];
function nextTurn(m) { if (m.solo != null) return m.solo; const o = orderOf(m); return o[(o.indexOf(m.turn) + 1) % 3]; }
function chalkUse(m, d) { chalkInit(m); if (m.winner != null) return 'over'; if (d.by !== m.turn) return 'turn'; if ((m.chance || 1) !== 1) return 'chance2';
  if (m.boost != null) return 'already'; if (d.ex && m.tea && m.tea.by === d.by) return 'tea'; if (d.ex && m.mode === 'four') return 'four'; if (d.k !== (Array.isArray(m.shots) ? m.shots.length : m.shots)) return 'stale'; if (m.chalks[d.by] < 1) return 'none'; m.chalks[d.by]--; m.boost = d.by; m.bh = 0; return null; }
function chalkGain(m, d) { const ok = d.sum && d.sum.kind === 'ok'; let pts = (d.sum && d.sum.pts) || 0;   // 이 샷으로 실제 더해지는 점수
  if (ok && m.boost === d.by) pts = pts * 1.5; if (ok && m.tea && m.tea.by === d.by && m.tea.kind !== 'ginseng') pts = m.tea.p2 ? (teaBonOk(m, d.by) ? (m.tea.kind === 'orbit' ? 5 : m.tea.p3 && m.tea.kind === 'cassia' ? 4 : pts * 2) : pts) : pts * 3; return pts; }   // v1.66(p3): 결명자차 일괄 4점   // v1.49: p2 주문은 점수 혜택 한 경기 1번만 (teaBon) — 받은 뒤엔 특수기능만, 점수는 일반   // v1.46(p2): 결명자차 ×2 · 둥글레차 일괄 5점 (p2 없는 예전 주문은 ×3 그대로)   // 결명자차·둥글레차 1샷 ×3 (초크와 겹침). 우롱차는 ×3 대신 빼앗기   // 2회차 득점도 1회차와 같은 점수 (v0.78: 예전 기록까지 소급)
// v1.49 다방커피 점수 혜택은 한 경기에 1번만 (p2 주문): teaBon[by]=1 이면 받은 것. 이용권은 계속 쓸 수 있지만 특수기능만, 점수는 일반
const teaBonOk = (m, by) => !(m.teaBon && m.teaBon[by]);
function chalkShot(m, d) { chalkInit(m); const by = d.by, pts = chalkGain(m, d), ok = d.sum && d.sum.kind === 'ok', out = { pts, cup: false, gain: 0 };
  const tp2 = m.tea && m.tea.by === by && m.tea.p2, bonOk = teaBonOk(m, by), base = (d.sum && d.sum.pts) || 0;
  if (ok && tp2) { if (!bonOk) out.nobon = true; else if (m.tea.kind !== 'ginseng' || base >= 2) { if (!m.teaBon) m.teaBon = [0, 0, 0]; m.teaBon[by] = 1; out.bon = true; } }
  m.scores[by] = m.fin4 ? m.scores[by] + pts : Math.max(0, m.scores[by] + pts); /* v2.88 새 4구: 0점에서 감점이면 −1 (채울 알이 목표+1개) */ if (m.tea && m.tea.by === by) { out.tea = m.tea.kind; if (d.g2 && out.tea === 'ginseng' && !ok && (m.rules || 1) >= 2 && (m.chance || 1) === 1) out.keep = true; else m.tea = null; }   // 다방커피 효과는 1샷만 — v1.11(g2): 우롱차는 1회차 실패면 2회차까지 유지
  // 우롱차: 2·3점짜리 샷(기본 점수 2 이상)으로 득점하면 나 +6, 나머지 두 사람 −3씩 (0점 아래로는 안 감)
  if (ok && out.tea === 'ginseng' && !out.nobon) { if (((d.sum && d.sum.pts) || 0) >= 2) { out.steal = []; m.scores[by] += 6; for (let i = 0; i < 3; i++) if (i !== by) { const was = m.scores[i]; m.scores[i] = Math.max(0, was - 3); out.steal.push([i, was, m.scores[i]]); } } else out.weak = true; }
  if (ok && m.boost === by) { let c; if (d.cc) { if (!m.bc) m.bc = [0, 0, 0]; c = ++m.bc[by]; } else c = m.bh = (m.bh || 0) + 1; out.n = c; if (c % 2 === 0) { m.cups[by]++; out.cup = true; } else out.half = true; }
  // 이용권: 초크 턴 득점 2번마다 1장. cc(v0.85~): 그 사람의 초크 턴 득점을 턴이 바뀌어도 이어서 셈(다른 초크 턴 1점 + 1점 = 1장). 예전 기록(cc 없음)은 턴마다 새로 셈
  if (d.cv && pts > 0 && !(d.tn && out.tea)) { m.tp += pts; while (m.tp >= 3 * (m.ta + 1)) { m.ta++; m.chalks[by]++; out.gain++; } }
  return out; }
// ---- 다방커피 (서버 Code.gs 의 teaUse_ 와 똑같이): 내 차례에 이용권 1장 → 다음 1샷에 효과 · 결명자차 일괄 4점 · 둥글레차 일괄 5점 · 우롱차 빼앗기. 한 번에 하나만
// cassia = 결명자차(긴 예상 경로), orbit = 둥글레차(수구 둘레 4R 궤도가 2적구에 닿으면 득점). 우롱차는 준비 중
// v1.09: 초크 모드와 다방커피는 함께 못 씀(ex 표시된 주문부터) · 4구는 우롱차 불가 · 다방커피 샷 점수는 초크 충전 등 다른 혜택에 안 셈(tn)
function teaUse(m, d) { chalkInit(m); if (m.winner != null) return 'over'; if (d.by !== m.turn) return 'turn'; if (m.tea) return 'already';
  if (d.ex && m.boost === d.by) return 'chalk'; if (m.mode === 'four') return 'four'; if ((d.c1 || (d.g2 && d.kind === 'ginseng')) && (m.chance || 1) !== 1) return 'chance2';
  if (d.k !== (Array.isArray(m.shots) ? m.shots.length : m.shots)) return 'stale'; if (d.kind !== 'cassia' && d.kind !== 'orbit' && d.kind !== 'ginseng') return 'kind'; if (m.cups[d.by] < 1) return 'none';
  m.cups[d.by]--; m.tea = { by: d.by, kind: d.kind, p2: d.p2 ? 1 : 0, p3: d.p3 ? 1 : 0 }; return null; }
function chalkTurnEnd(m) { chalkInit(m); m.boost = null; m.tp = 0; m.ta = 0; m.bh = 0; m.tno = (m.tno || 0) + 1; }
// ---- 접속 상태: 누가 어디서 뭘 하는 중인지 (sync 때마다 내 상태를 보내고 세 사람 상태를 받음) ----
const PRES_TXT = { chat: '대기실(샷 채팅창)', typing: '한마디 쓰는 중', aim: '큐 조준 중', shoot: '샷 치는 중', review: '지난 샷 복습 중', try: '지난 샷 따라 쳐보는 중', setup: '새 경기 만드는 중', away: '화면 꺼둠' };
const PRES_ON = 9000; // 9초 안에 소식이 있으면 접속 중으로 봄 (2.5초마다 확인)
let PRES = { now: 0, got: 0, who: {} }, lastStatus = '';
function myStatus() { if (document.visibilityState === 'hidden') return 'away';
  if (view === 'play') return play ? 'shoot' : 'aim'; if (view === 'rv') return 'review' + (rvItem && rvItem.k != null ? ':' + rvItem.k : ''); if (view === 'try') return 'try' + (rvItem && rvItem.k != null ? ':' + rvItem.k : '');
  if (view === 'setup') return 'setup'; const ae = document.activeElement; return ae && ae.dataset && ae.dataset.for && ae.value ? 'typing' : 'chat'; }
function presOf(i) { const p = PRES.who[i]; if (!p) return { on: false, txt: '오프라인' }; const age = PRES.now - p.t + (Date.now() - PRES.got);
  if (age > PRES_ON || p.s === 'away') { const m = Math.round(age / 60000); return { on: false, txt: '오프라인' + (age < 6 * 3600e3 ? ` · ${m < 1 ? '방금' : m < 60 ? m + '분 전' : Math.round(m / 60) + '시간 전'}` : '') }; }
  const [k, n] = p.s.split(':'); return { on: true, txt: (PRES_TXT[k] || '접속 중') + (n != null && MT ? ` (#${MT.shots[+n] ? sno(MT.shots[+n]) : +n + 1} 샷)` : '') }; }
function setPres(r) { const was = JSON.stringify(PRES.who); PRES = { now: r.now, got: Date.now(), who: r.who || {} }; if (JSON.stringify(PRES.who) !== was) presChanged(); }
function presChanged() { if (!MT) return; if (view === 'chat') renderBoard(); if (view === 'play' || view === 'try' || view === 'rv') renderWatch(); }
// 상태가 바뀌면 바로 한 번 알림 (다음 확인까지 기다리지 않게)
setInterval(() => { const s = myStatus(); if (s !== lastStatus) { lastStatus = s; if (NET.mid) NET.sync(); } else if (MT) presChanged(); }, 700);
const NET = { events: [], outbox: [], mid: null, last: 0, busy: false, online: true, onChange: null,
  open(mid) { this.mid = mid; this.events = []; this.outbox = []; this.last = 0; },
  async sync() { if (this.busy || !this.mid) return; this.busy = true; const mid = this.mid;
    try { const r = await BACKEND.call({ op: 'sync', mid, since: this.last, pres: me >= 0 ? { who: me, s: myStatus() } : null }); if (mid !== this.mid) return;
      if (r.pres) setPres(r.pres);
      if (r.ok === false) { this.online = true; if (r.reason === 'no-match' && MT) matchDeleted(); else netBadge(); return; }
      if (r.deleted) { this.online = true; matchDeleted(); return; } const before = this.events.length;
      for (const e of r.events) if (e.seq > this.last) this.events.push(e);
      if (r.events.length) this.last = Math.max(this.last, ...r.events.map(e => e.seq));
      const ids = new Set(this.events.map(e => e.d.id)); this.outbox = this.outbox.filter(o => !ids.has(o.d.id));
      this.online = true; if (this.events.length !== before) this.changed(); else netBadge();
    } catch (e) { this.online = false; netBadge(); } finally { this.busy = false; } },
  // 보내기: 화면엔 바로 반영(미리 보기), 서버 확인 후 정식 기록으로
  async post(type, d) { if (type === 'match') this.open(d.id); const o = { type, d }; this.outbox.push(o); this.changed();
    for (let tries = 0; tries < 6; tries++) { try { const r = await BACKEND.call({ op: 'post', type, d });
        if (!r.ok) { this.outbox = this.outbox.filter(x => x !== o); this.changed(); return r; }
        await this.sync(); return r; } catch (e) { this.online = false; netBadge(); await new Promise(z => setTimeout(z, 1500 * (tries + 1))); } }
    return { ok: false, reason: 'network' }; },
  changed() { const old = MT; MT = fold(this.events.concat(this.outbox.map(o => ({ seq: 1e12, type: o.type, d: o.d })))); netBadge(); if (this.onChange) this.onChange(old, MT); } };
// 누군가 메인 페이지에서 이 경기를 삭제함 → 안내하고 메인으로
let delShown = false;
function matchDeleted() { if (delShown) return; delShown = true; clearTimeout(pollT); NET.mid = null;
  $('leaveQ').textContent = '이 경기는 삭제되었습니다. 메인메뉴로 나갑니다.'; $('leaveNo').hidden = true; $('leaveBox').hidden = false; }
function netBadge() { const b = $('netBadge'); if (!b) return; const n = NET.outbox.length;
  b.textContent = BACKEND.kind === 'local' ? '이 기기만' : !NET.online ? '끊김·재시도' : n ? `보내는 중 ${n}` : '●'; b.title = b.textContent === '●' ? '서버 연결됨' : ''; b.className = 'chip ' + (BACKEND.kind === 'local' ? '' : NET.online ? 'ok' : 'bad'); }
// 한 샷으로 실제 더해지는 점수 (2회차 득점은 절반, 파울 감점은 그대로)
const fmtPt = v => (Math.round(v * 4) / 4).toString();   // 초크 ×1.5 (예전 기록의 2회차 ½ 포함) 0.25 단위까지
// 이벤트 목록 → 경기 상태 (점수·차례·이닝·배치·시스템 알림·샷별 한마디). 모든 폰이 같은 결과를 냄
// v1.63 턴 요약: 한 사람의 턴이 끝나면 대기실에 '몇 번째 턴 · 득점 · 샷 수 · 초크 · 다방커피' 한 줄 (모든 폰이 같은 기록으로 같은 글을 만듦)
function tsStart(m) { m.ts = { by: m.turn, s0: m.scores[m.turn], n: 0, chalk: 0, tea: 0 }; }
function tsEnd(m, by, id, t) { const z = m.ts; if (!z || z.by !== by) return; m.tno2 = m.tno2 || [0, 0, 0]; const no = ++m.tno2[by], pts = m.scores[by] - z.s0;
  m.items.push({ id: id + 'ts', kind: 'sys', tsum: true, t, text: `📋 ${by + 1}${m.players[by].name}님의 ${no}번째 턴 완료. 이번 턴의 총득점 ${fmtPt(pts)}점. 이번 턴의 총 샷 횟수 ${z.n}회. 초크 ${z.chalk}회 사용. 다방커피 ${z.tea}회 사용.` }); }
function fold(evs) { let m = null, cms = {}, seen = new Set();
  for (const e of evs) { const d = e.d; if (!d || seen.has(d.id)) continue; seen.add(d.id);
    if (e.type === 'match') { m = { id: d.id, name: d.name || '', mode: d.mode, engine: d.engine, created: d.t, players: d.players, scores: [0, 0, 0], turn: 0, inning: 1, winner: null, items: [], shots: [], rules: d.rules || 1, chance: 1, cueAlt: !!d.cueAlt, cue: 0 }; if (d.dev) m.dev = 1; if (d.fin4) m.fin4 = 1; if (isOrder(d.order) && d.solo == null) { m.order = d.order; m.turn = d.order[0];  } if (d.solo != null) { m.solo = d.solo; m.turn = d.solo; } chalkInit(m); cms = {};
      m.layout = startLayout(m); m.items.push({ id: d.id + 's', kind: 'sys', t: d.t, text: `${m.name ? '「' + m.name + '」 ' : ''}${m.mode === 'four' ? '4구' : '3쿠션'} 경기 시작 · ${orderOf(m).map(i => `${i + 1}${m.players[i].name}(${m.players[i].target}점)`).join(' → ')} · 첫 차례 ${m.turn + 1}${m.players[m.turn].name}${m.cueAlt ? ` (수구 흰 공) · 수구 2개를 차례마다 번갈아 사용` : ''}` }); if (isOrder(m.order)) m.items.push({ id: d.id + 'o', kind: 'sys', t: d.t, text: `🎲 이번 경기 샷 순서 (무작위로 정함): ${d.order.map(i => `${i + 1}${d.players[i].name}`).join(' → ')} · 경기 끝날 때까지 그대로` }); continue; }
    if (!m || d.mid !== m.id) continue;
    if (m.winner != null) continue;   // v2.17 경기가 끝난 대기실은 우승 카드가 마지막 — 그 뒤 기록(한마디 등)은 받지 않음
    if (!m.ts) tsStart(m);
    if (e.type === 'rules') { if (m.rules < 2) { m.rules = d.rules || 2; m.chance = 1; m.items.push({ id: d.id + 'r', kind: 'sys', t: d.t, text: '📢 이 경기도 지금부터 한 턴에 기회 2번 (2회차 득점도 1회차와 같은 점수)' }); } continue; }
    if (e.type === 'chalk') { const nm0 = `${d.by + 1}${m.players[d.by].name}`; if (!chalkUse(m, d)) { if (m.ts && m.ts.by === d.by) m.ts.chalk++; m.items.push({ id: d.id + 'k', kind: 'sys', chalk: true, t: d.t, text: `🧊 ${nm0} 초크바르기! 이번 턴 득점 ×1.5 · 미스큐·점프 없음 (남은 초크 ${m.chalks[d.by]}개)` }); } continue; }
    if (e.type === 'tea') { const nm0 = `${d.by + 1}${m.players[d.by].name}`, t = TEA[d.kind] || {}; if (!teaUse(m, d)) { if (m.ts && m.ts.by === d.by) m.ts.tea++; m.items.push({ id: d.id + 'e', kind: 'sys', t: d.t, text: `${t.icon || '☕'} ${nm0} 다방커피 ${t.name || ''} 주문! ${d.kind === 'ginseng' ? (d.g2 ? '1회차·2회차 중 2·3점짜리(빈쿠션)로 득점하면 상대 2명에게서 3점씩 빼앗아 +6' : '이번 1회차 샷 2·3점짜리로 득점하면 상대 2명에게서 3점씩 빼앗아 +6') : (d.kind === 'orbit' ? `이번 1샷 득점하면 ${d.p2 ? '일괄 5점' : '×3'} · 수구 궤도가 2적구에 닿아도 득점` : `이번 1샷 득점 ×${d.p2 ? 2 : 3} · 긴 예상 경로`)} (남은 이용권 ${m.cups[d.by]}장)` }); } continue; }
    if (e.type === 'fin4') { if (m.mode === 'four' && !m.fin4) { m.fin4 = 1; m.items.push({ id: d.id + 'n', kind: 'sys', t: d.t, text: '📢 이 경기도 지금부터 새 4구 규칙 — 빨강 둘 +1 · 상대 공 닿음 −1 · 빨강 못 맞힘 −1 (0점 아래로도 내려감) · 목표 점수를 채운 뒤 마무리 3쿠션 3회(마지막은 2·3점짜리만)까지 해야 승리. 지난 샷과 점수는 그대로' }); } continue; }
    if (e.type === 'cupzero') { chalkInit(m); m.cups = [0, 0, 0]; m.tea = null; continue; }   // v1.17: 대기실 공지(다방커피 오픈 안내)는 안 띄움 — 이용권 0장 맞춤만
    if (e.type === 'pend') { if (d.k === m.shots.length) m.pend = d; continue; }   // v4.35 친 샷의 입력값 (결과 기록 전)
    if (e.type === 'comment') { (cms[d.k] = cms[d.k] || []).push({ id: d.id, by: d.by, text: d.text, t: d.t }); continue; }
    if (e.type === 'shot' && d.k === m.shots.length && m.winner == null) { const by = d.by;
      const it = { id: d.id, kind: 'shot', by, t: d.t, k: d.k, g: d.g, inning: m.inning, cue: m.cueAlt ? m.cue : 0, boost: m.boost === by, before: d.before, shot: d.shot, sum: d.sum, pk: d.pk, comments: (cms[d.k] = cms[d.k] || []) };
      // 규칙 2(한 턴에 기회 2번): 1회차 득점 = 점수 그대로, 2회차 득점 = 점수 ÷ 2. 1회차 실패면 같은 사람이 2회차, 2회차 실패면 턴 끝
      it.chance = m.chance; it.fl = m.fin4 && m.fl ? m.fl[by] : null; m.items.push(it); m.shots.push(it); if (m.ts && m.ts.by === by) m.ts.n++; const cr = chalkShot(m, d); it.gain = cr.pts; it.tea = cr.tea || null; m.layout = d.after;
      const nm = i => `${i + 1}${m.players[i].name}`;
      if (d.auto) m.items.push({ id: d.id + 'au', kind: 'sys', t: d.t, text: `⏱ ${nm(by)}님이 공이 멈추기 전에 나가서, 남은 공 전개를 게임이 대신 마무리했어요 (${d.sum && d.sum.kind === 'ok' ? '득점 → 차례는 그대로' : '득점 실패'})` });
      if (cr.steal) m.items.push({ id: d.id + 'j', kind: 'sys', cup: true, by, t: d.t, text: `🥤 ${nm(by)} 우롱차 효과! ${d.sum.pts}점짜리 득점 → 상대 2명에게서 3점씩 빼앗아 +6점 (${cr.steal.map(([i, a, b]) => `${nm(i)} ${fmtPt(a)}→${fmtPt(b)}`).join(', ')})` });
      if (cr.keep) m.items.push({ id: d.id + 'k', kind: 'sys', t: d.t, text: `🥤 ${nm(by)} 우롱차 1회차 실패 — 효과는 2회차까지 그대로! 2회차에 2·3점짜리로 득점하면 +6` });
      if (cr.bon) m.items.push({ id: d.id + 'b', kind: 'sys', t: d.t, text: `☕ ${nm(by)} 다방커피 점수 혜택 사용 완료 (한 경기 1번) — 남은 이용권 ${m.cups[by]}장은 특수기능만, 점수는 일반 배점` });
      if (cr.nobon) m.items.push({ id: d.id + 'b', kind: 'sys', t: d.t, text: `☕ ${nm(by)} 다방커피 득점 — 점수 혜택은 이미 받아서 일반 점수로 계산` });
      if (cr.weak) m.items.push({ id: d.id + 'j', kind: 'sys', t: d.t, text: `🥤 ${nm(by)} 우롱차 — 1점짜리 득점이라 빼앗기 효과 없음 (2·3점짜리 샷이어야 해요)` });
      if (cr.half) m.items.push({ id: d.id + 'h', kind: 'sys', t: d.t, text: `☕ ${nm(by)} 초크 득점 ${d.cc ? '누적 ' : ''}${cr.n}번 — ${d.cc ? '초크 턴에서' : ''} 한 번 더 득점하면 다방커피 이용권!` });
      if (cr.cup) m.items.push({ id: d.id + 'q', kind: 'sys', cup: true, by, t: d.t, text: `☕ ${nm(by)} 초크 득점 ${d.cc ? '누적 ' : ''}${cr.n}번 → 다방커피 이용권 1장 획득! (보유 ${m.cups[by]}장)` });
      if (cr.gain) m.items.push({ id: d.id + 'g', kind: 'sys', t: d.t, text: `🧊 ${nm(by)} 이번 턴 ${fmtPt(m.tp)}점 → 초크 +${cr.gain} (보유 ${m.chalks[by]}개)` });
      const fl0 = m.fl ? m.fl[by] : null, won = fin4Step(m, by, d.sum);
      if (!won && m.fin4 && m.fl) { const f = m.fl[by];   // 4구 마무리 3쿠션 안내
        if (fl0 == null && f != null) m.items.push({ id: d.id + 'f', kind: 'sys', t: d.t, text: `🎯 ${nm(by)} 목표 ${m.players[by].target}점 달성! 이제 마무리 3쿠션 3회 (빨강 둘만 · 상대 공에 닿으면 불인정) — 1·2회차는 1·2·3점짜리 무엇이든, 마지막 3회차는 2·3점짜리만 인정` });
        else if (fl0 != null && f < fl0) m.items.push({ id: d.id + 'f', kind: 'sys', t: d.t, text: `🎯 ${nm(by)} 마무리 ${4 - fl0}회차 성공 (${d.sum.p3}점짜리) — 남은 ${f}회${f === 1 ? ' · 마지막은 2·3점짜리만 인정' : ''}` }); }
      if (won) { m.winner = by; tsEnd(m, by, d.id, d.t); m.items.push({ id: d.id + 'w', kind: 'sys', win: true, t: d.t, text: m.fin4 ? `🏆 ${nm(by)} 마무리 3쿠션까지 완료 — 승리! 경기 끝` : `🏆 ${nm(by)} 목표 ${m.players[by].target}점 달성 — 승리! 경기 끝` }); }
      else if (d.sum.kind === 'ok') { if (m.rules >= 2 && m.chance === 2) { m.chance = 1; m.items.push({ id: d.id + 'c1', kind: 'sys', t: d.t, text: `${nm(by)} 2회차 득점 → 다음 샷은 다시 1회차 (실패해도 같은 배치로 한 번 더)` }); } }   // 득점 실패할 때마다 같은 배치로 한 번 더 — 득점하면 기회가 새로 1회차부터
      else if (d.sum.kind !== 'ok') {
        if (m.rules >= 2 && m.chance === 1) { m.chance = 2; m.layout = d.before;   // 2회차 = 1회차 직전 배치로 되돌려 같은 공략 한 번 더
          m.items.push({ id: d.id + 'c', kind: 'sys', t: d.t, text: `${nm(by)} 1회차 실패 → 2회차 기회 · 공을 1회차 직전 자리로 되돌림 (${m.boost === by ? '초크 효과로 득점하면 그대로 ×1.5' : '득점하면 1회차와 같은 점수'})` }); }
        else { m.chance = 1; tsEnd(m, by, d.id, d.t); m.turn = nextTurn(m); chalkTurnEnd(m); tsStart(m); if (m.turn === orderOf(m)[0] || m.solo != null) m.inning++; if (m.cueAlt) m.cue ^= 1; m.items.push({ id: d.id + 't', kind: 'sys', t: d.t, text: `${nm(by)} ${m.rules >= 2 ? '2회차 실패 · ' : ''}턴 끝 → ${nm(m.turn)} 차례${m.cueAlt ? ` (수구 ${CUE_NM[m.mode][m.cue]})` : ''}` }); } } } }
  if (m && m.pend && m.pend.k !== m.shots.length) m.pend = null;
  if (m) m.pendingComments = (cms[m.shots.length] = cms[m.shots.length] || []);
  return m; }
let MT = null, me = 0, view = 'chat', rvItem = null; const expanded = new Set();
/* v3.42 나무틀 초크 자국: 그 경기에서 친 샷 수 ÷ 200 (경기마다 새 다이) · 무늬는 경기 id 로 정해 세 사람 화면이 같음 */
/* v3.86 멀티는 몇 주씩 이어지므로 나무틀 지저분함 = 시간·샷 수가 아니라 주판알 진척율: 사람마다 (지금 점수 / 목표, 4구 마무리 3쿠션도 3칸으로 셈),
   평균 60% + 가장 앞선 사람 40% 를 섞음 → 막판일수록 지저분, 누가 이기면 가득 */
function dirtProg(m) { if (!m || !m.players) return 0; if (m.winner != null) return 1; const F = m.mode === 'four' && m.fin4 ? 3 : 0;
  const ps = m.players.map((p, i) => { const t = Math.max(1, +p.target || 1), sc = Math.max(0, Math.min(t, +(m.scores || [])[i] || 0)), fl = F && m.fl && m.fl[i] != null ? Math.max(0, Math.min(F, m.fl[i])) : F;
    return Math.min(1, (sc + (F - fl)) / (t + F)); }).filter((v, i) => m.solo == null || i === m.solo);
  if (!ps.length) return 0; return Math.min(1, ps.reduce((a, b) => a + b, 0) / ps.length * 0.6 + Math.max(...ps) * 0.4); }
Object.defineProperty(window, 'TB_DIRT', { get: () => dirtProg(MT), configurable: true });
window.tbPropSrc = () => { if (!MT || !MT.shots) return null; const rv = (view === 'rv' || view === 'try') && rvItem && rvItem.k != null, n = rv ? rvItem.k : MT.shots.length, kn = new Set();   /* v3.43 나무틀 소품: 경기 샷 수 기준이라 세 사람 화면이 같음. 건드려서 날아간 소품은 그 샷 기록(pk)에 남겨 다음 샷부터 빠짐 */
  MT.shots.forEach((s, i) => { const k = s.k != null ? s.k : i; if (k < n && s.pk) s.pk.forEach(x => kn.add(x)); }); return { seed: 'M' + MT.id, n, knocked: kn }; };
Object.defineProperty(window, 'TB_DIRT_SEED', { get: () => MT ? MT.id : '', configurable: true });
function addComment(id, t) { if (MT.winner != null) return null; const it = id === 'pending' ? pendingItem() : MT.items.find(x => x.id === id); if (!it) return null; const k = id === 'pending' ? MT.shots.length : it.k;
  NET.post('comment', { id: uid('c'), mid: MT.id, by: me, t: nowT(), text: t.slice(0, 300), k }); return id === 'pending' ? pendingItem() : MT.items.find(x => x.id === id); }
const resCache = new Map();
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowT = () => Date.now();
const hhmm = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const matchParams = m => Object.assign({}, D, BALL[m.mode]);
function layoutOf(bs) { return bs.map(b => ({ x: +b.x.toFixed(6), y: +b.y.toFixed(6) })); }
function startLayout(m) { const P = matchParams(m);
  if (m.mode === 'four') return [[2 * DL, 1.5 * DW], [7 * DL, 2 * DW], [6 * DL, 2 * DW], [2 * DL, 2 * DW]].map(([x, y]) => ({ x, y }));
  return [{ x: L / 4, y: W / 2 - 0.1524 }, { x: L / 4, y: W / 2 }, { x: L * 3 / 4, y: W / 2 }]; }
// ---- 현실 규칙: 수구 2개 번갈아 (3쿠션 흰↔주황, 4구 흰↔노랑). 배치(before/after/layout)는 항상 '공 색깔 순서'로 저장.
// 물리엔진은 0번 공을 수구로 치므로, 주황(노랑) 수구 차례엔 0·1번을 맞바꿔 넣고(그릴 때 색도 맞바꿈) 결과는 다시 색 순서로 되돌림.
const CUE_NM = { three: ['흰 공', '주황 공'], four: ['흰 공', '노란 공'] };
const cuePerm = (cue, n) => { const a = [...Array(n).keys()]; if (cue) { a[0] = 1; a[1] = 0; } return a; };   // 물리 순서 k ↔ 색 번호 cm[k] (자기 자신이 역함수)
const permL = (arr, cue) => cuePerm(cue, arr.length).map(c => arr[c]);
const curCue = () => (MT && MT.cueAlt ? MT.cue : 0);
function simItem(it) { if (it.pending) { const cm = cuePerm(it.cue || 0, it.before.length), f = new Float32Array(it.before.length * 8); cm.forEach((c, k) => f.set([it.before[c].x, it.before[c].y, 0, 1, 0, 0, 0, 0], k * 8)); return { frames: [f], events: [], duration: 0, cm }; }
  if (resCache.has(it.id)) return resCache.get(it.id);
  const P = matchParams(MT), cm = cuePerm(it.cue || 0, it.before.length), bs = cm.map((c, k) => BP.makeBall(IDS[MT.mode][c], it.before[c].x, it.before[c].y, P));
  if (!it.shot.mz) P.mzV = 4.5;   /* v2.48 이전에 친 샷은 예전 미스큐 기준 그대로 재생 */
  const res = BP.simulate(it.shot.boost || it.shot.tg ? Object.assign({}, P, { noMiscue: true, glue: true }) : P, bs, it.shot); res.shot = it.shot; res.mode = MT.mode; res.before = it.before; res.cm = cm; if (it.shot.tea === 'orbit') res.orbitHit = orbitHit(res); resCache.set(it.id, res); return res; }

/* ---------- 썸네일: 당구대 + 공 궤적 + 멈춘 자리 ---------- */
function drawThumb(cvs, it, prog = 1, bold = false, glow = 0) { const res = simItem(it), cm = res.cm || cuePerm(0, it.before.length), r = cvs.getBoundingClientRect(), dp = window.devicePixelRatio || 1;
  const w = Math.max(200, Math.round((r.width || 320) * dp)), RL = 0.125, CU = 0.045, k = w / (L + 2 * RL), h = Math.round((W + 2 * RL) * k);
  if (cvs.width !== w) { cvs.width = w; cvs.height = h; } const c = cvs.getContext('2d'), TH = THEMES[PLAYER_THEME[it.by]];
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = TH.wood; c.fillRect(0, 0, w, h);
  c.setTransform(k, 0, 0, -k, RL * k, h - RL * k);
  c.fillStyle = TH.cushion; c.fillRect(-CU, -CU, L + 2 * CU, W + 2 * CU); c.fillStyle = TH.cloth; c.fillRect(0, 0, L, W);
  c.fillStyle = TH.diamond; for (let i = 0; i <= 8; i++) [-(CU + (RL - CU) / 2), W + CU + (RL - CU) / 2].forEach(y => { c.beginPath(); c.arc(i * DL, y, 0.012, 0, 7); c.fill(); });
  for (let j = 0; j <= 4; j++) [-(CU + (RL - CU) / 2), L + CU + (RL - CU) / 2].forEach(x => { c.beginPath(); c.arc(x, j * DW, 0.012, 0, 7); c.fill(); });
  const f = res.frames, n = Math.min(f.length - 1, Math.max(0, Math.floor((f.length - 1) * prog))), nb = f[0].length / 8, md = MODES[MT.mode], Rr = matchParams(MT).R;
  for (let b = 0; b < nb; b++) { c.strokeStyle = bold ? VIVID[MT.mode][cm[b]] : `rgba(${md.path[cm[b]]},${b ? .75 : .9})`; c.lineWidth = b ? 0.008 : 0.01; c.beginPath(); c.moveTo(f[0][b * 8], f[0][b * 8 + 1]);
    let moved = false; for (let i = 1; i <= n; i++) { if (f[i][b * 8 + 7] > 1.5) break; c.lineTo(f[i][b * 8], f[i][b * 8 + 1]); moved = moved || Math.abs(f[i][b * 8] - f[0][b * 8]) > 1e-4; } if (moved) c.stroke(); }
  c.lineWidth = 0.006; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(f[0][0], f[0][1], Rr * 1.15, 0, 7); c.stroke(); // 수구 출발 자리
  const fn = f[n]; for (let b = 0; b < nb; b++) { if (fn[b * 8 + 7] > 1.5) continue; const g = c.createRadialGradient(fn[b * 8] - Rr * .4, fn[b * 8 + 1] + Rr * .4, Rr * .1, fn[b * 8], fn[b * 8 + 1], Rr * 1.3);
    g.addColorStop(0, md.colors[cm[b]][0]); g.addColorStop(1, md.colors[cm[b]][1]); c.fillStyle = g; c.beginPath(); c.arc(fn[b * 8], fn[b * 8 + 1], Rr * 1.3, 0, 7); c.fill(); }
  if (glow > 0) { const x = f[0][0], y = f[0][1], pr = Rr * (2 + 2.2 * (1 - glow)); c.save(); c.globalAlpha = glow; c.strokeStyle = '#fff36b'; c.lineWidth = 0.012; c.shadowColor = '#fff36b'; c.shadowBlur = 12;   // 수구 반짝 (리플레이 시작 전)
    c.beginPath(); c.arc(x, y, pr, 0, 7); c.stroke(); c.globalAlpha = glow * 0.35; c.fillStyle = '#fff8b0'; c.beginPath(); c.arc(x, y, Rr * 2, 0, 7); c.fill(); c.restore(); } }
// 썸네일 안에서 바로 리플레이: 실제 진행 시간의 1.5배속, 궤적은 원래 굵기 그대로 + 뚜렷한 원색
const VIVID = { three: ['#ffffff', '#ff9a1f', '#ff2d2d'], four: ['#ffffff', '#ffe600', '#ff2d2d', '#ff7a5c'] };
const THUMB_DELAY = 1500;
const cueGlowAmt = ms => ms < 0 || ms > 1400 ? 0 : (1 - ms / 1400) * (0.6 + 0.4 * Math.cos(ms / 1400 * Math.PI * 6));   // 썸네일: 1.4초 동안 3번 깜빡이며 잦아듦
// 샷 채팅창 썸네일 리플레이만: 친 순간의 공 배치를 1.5초 보여준 뒤 시작
const liveReplay = new Map(); // 진행 중인 썸네일 리플레이(샷 id → 시작 시각): 화면을 다시 그려도 이어서 재생
function replayThumb(cvs, it, t0) { const res = simItem(it), tok = (cvs._tok = (cvs._tok || 0) + 1), dur = Math.max(1.2, res.duration / 1.5) * 1000;
  if (t0 == null) t0 = performance.now() + THUMB_DELAY; liveReplay.set(it.id, t0);
  const step = now => { if (cvs._tok !== tok) return; const u = Math.max(0, Math.min(1, (now - t0) / dur)), pre = t0 - now; drawThumb(cvs, it, u, true, pre > 0 ? cueGlowAmt(THUMB_DELAY - pre) : 0); if (u < 1) requestAnimationFrame(step);
    else { liveReplay.delete(it.id); if (loopOn && cvs.isConnected && cvs._vis) setTimeout(() => { if (cvs._tok === tok && loopOn && cvs.isConnected && cvs._vis) replayThumb(cvs, it); }, 900); } }; requestAnimationFrame(step); }
// 리플레이 자동연속: 켜면 화면에 보이는 모든 완료 샷 썸네일을 끝없이 반복 재생 (기본 끔, 기기별로 기억)
let loopOn = false; try { loopOn = localStorage.getItem(MATCH_KEY + '_loop') === '1'; } catch (e) {}
const loopObs = new IntersectionObserver(es => es.forEach(e => { const cv = e.target; cv._vis = e.isIntersecting; const it = MT && MT.items.find(x => x.id === cv.dataset.id);
  if (!it || !loopOn) return; if (e.isIntersecting) { if (!liveReplay.has(it.id) || cv._tok == null) replayThumb(cv, it, liveReplay.get(it.id)); } else { cv._tok = (cv._tok || 0) + 1; liveReplay.delete(it.id); drawThumb(cv, it); } }), { threshold: 0.3 });
function setLoop(on) { loopOn = on; try { localStorage.setItem(MATCH_KEY + '_loop', on ? '1' : '0'); } catch (e) {}
  $('loopBtn').textContent = '🔁 반복 ' + (on ? '켬' : '끔'); $('loopBtn').setAttribute('aria-pressed', on);
  document.querySelectorAll('#feed .shot:not(.pend) canvas').forEach(cv => { const it = MT && MT.items.find(x => x.id === cv.dataset.id); if (!it) return;
    if (on && cv._vis) replayThumb(cv, it); else if (!on) { cv._tok = (cv._tok || 0) + 1; liveReplay.delete(it.id); drawThumb(cv, it); } }); }
// 다른 사람이 샷을 끝내면 채팅창 썸네일에서 처음 1번 자동 리플레이 (이미 본 샷은 다시 안 함)
// 새 댓글 노란점: 이 기기(나)의 화면에 한 번도 안 보였던 남의 댓글 옆에 노란점 → 화면에 보이면 '봤음'으로 기록하고 잠시 뒤 점이 사라짐
// 기기별 localStorage 에 댓글 id 기록 (가벼운 기록 — 엄격하지 않음). 이 기능을 처음 쓰는 경기는 하루 넘은 댓글을 이미 본 것으로 침
const cmKey = () => MATCH_KEY + '_cms_' + (MT ? MT.id + '_' + me : me), cmShown = new Map();   // 이번에 처음 보인 댓글 → 보인 시각
let cmSet = null, cmSetKey = '';
function cmSeen() { const k = cmKey(); if (cmSet && cmSetKey === k) return cmSet; cmSetKey = k; let a = null; try { a = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
  if (!a) { const old = Date.now() - 864e5; a = []; if (MT) Object.values(MT.items).forEach(it => (it.comments || []).forEach(c => { if (c.t < old) a.push(c.id); })); (MT && MT.pendingComments || []).forEach(c => { if (c.t < old) a.push(c.id); }); try { localStorage.setItem(k, JSON.stringify(a)); } catch (e) {} }
  return cmSet = new Set(a); }
function cmMark(id) { const S = cmSeen(); if (S.has(id)) return; S.add(id); try { localStorage.setItem(cmKey(), JSON.stringify([...S].slice(-3000))); } catch (e) {} }
const cmNew = c => c.by !== me && (!cmSeen().has(c.id) || Date.now() - (cmShown.get(c.id) || 0) < 2600);
const cmObs = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting || document.visibilityState === 'hidden') return; const el = e.target, id = el.dataset.cid; cmObs.unobserve(el);
  if (!cmShown.has(id)) cmShown.set(id, Date.now()); cmMark(id); setTimeout(() => el.classList.add('gone'), Math.max(0, 2600 - (Date.now() - cmShown.get(id)))); }), { threshold: 0.6 });
function seenKey() { return MATCH_KEY + '_seen_' + (MT ? MT.id + '_' + me : me); }
function autoSeen() { try { return new Set(JSON.parse(localStorage.getItem(seenKey()) || '[]')); } catch (e) { return new Set(); } }
function markSeen(id) { const s = autoSeen(); s.add(id); try { localStorage.setItem(seenKey(), JSON.stringify([...s].slice(-500))); } catch (e) {} }
function animateThumb(cvs, it) { const t0 = performance.now(), dur = 1400;
  const step = now => { const u = Math.min(1, (now - t0) / dur); drawThumb(cvs, it, 1 - Math.pow(1 - u, 2)); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }

/* ---------- 규칙: 한 샷의 결과 → 점수·턴 ---------- */
function scoreShot(res) { const off = res.events.find(e => e.type === 'offtable');
  if (MT.mode === 'four') { const fl = MT.fin4 && MT.fl ? MT.fl[MT.turn] : 0; if (fl) return judgeFin(res, fl);   // 마무리 3쿠션 중
    const j = judge4(res);
    if (MT.fin4) {   /* v2.88 새 4구 기본 규칙: 빨강 둘(상대 공 안 닿음) +1 · 상대 공 닿음 −1 · 빨강 하나도 못 맞힘 −1 · 경기 첫 샷(초구)의 감점은 '초구미스' = 감점 없이 한 번 더 */
      const opp = `${tableCue ? '흰' : '노란'} 공(상대 수구) 맞힘`, pen = j.foul ? opp : !off && j.n === 0 && !res.orbitHit ? '빨강 못 맞힘' : null;
      if (pen && MT.shots.length === 0) return { kind: 'no', pts: 0, tag: '초구미스', name: pen + ' · 감점 없이 한 번 더' };
      if (pen) return { kind: 'foul', pts: -1, tag: '감점 −1', name: pen }; }
    if (j.foul) return { kind: 'foul', pts: -1, tag: '파울 −1', name: `${tableCue ? '흰' : '노란'} 공(상대 수구) 맞힘` };
    if (off) return { kind: 'no', pts: 0, tag: '실패', name: '장외' };
    if (j.ok) { const n = classify4(res); return { kind: 'ok', pts: 1, tag: '득점 +1', name: n[0] }; }
    if (res.orbitHit) return { kind: 'ok', pts: 1, tag: '득점 +1', name: '둥글레차 궤도' };
    return { kind: 'no', pts: 0, tag: '실패', name: j.n === 1 ? '빨강 하나만' : '빨강 못 맞힘' }; }
  if (off) return { kind: 'no', pts: 0, tag: '실패', name: '장외' };
  const j = judge(res);
  if (j.ok) { const n = classify3(res), p = points3(res); return { kind: 'ok', pts: p, tag: `득점 +${p}`, name: n[0] }; }
  if (res.orbitHit) { const p = points3(res); return { kind: 'ok', pts: p, tag: `득점 +${p}`, name: '둥글레차 궤도' }; }
  return { kind: 'no', pts: 0, tag: '실패', name: j.hit.length === 0 ? '적구 못 맞힘' : j.hit.length === 1 ? '제2적구 미스' : `쿠션 ${j.at2}회` }; }

/* ---------- 샷 채팅창 그리기 ---------- */
// 알 이동: 점수판이 화면에 보일 때만 움직임(치는 화면에 있다 돌아오면 그때 움직이는 걸 보게 됨).
// 여러 알이 옮겨갈 땐 오른쪽 끝 알부터 하나씩 '탁 탁' 시차를 두고 미끄러짐.
const AB_GO = 380, AB_GAP = 320;   // 알 하나 이동 시간, 도착 후 다음 알 출발까지 (스프링 연출 시간)
function abMove(row, anim, k, done) { k = k || 1; const want = row._want, up = want >= (row._shown ?? 0), els = [...row.querySelectorAll('.bd')], grp = new Map();
  els.forEach((e, n) => { const v = abHalf(row._tg, want, n >> 1, !(n & 1)).toFixed(3) + '%'; if (Math.abs(parseFloat(e.style.left) - parseFloat(v)) > 0.01) { const j = n >> 1; if (!grp.has(j)) grp.set(j, []); grp.get(j).push([e, v]); } });
  clearTimeout(row._tm); row._shown = want;
  const seq = [...grp.entries()].sort((a, b) => up ? b[0] - a[0] : a[0] - b[0]);
  if (!anim || !up) { seq.forEach(([, g]) => g.forEach(([e, v]) => { e.style.transition = anim ? 'left .4s ease' : 'none'; e.style.left = v; })); if (done) setTimeout(done, anim ? 450 : 0); return; }
  // 한 알씩 차례로: 출발 → 오른쪽 무리에 '딱' 부딪힘 → 무리 전체가 스프링처럼 눌렸다 튕기며 제자리 → 다음 알 출발
  const go = AB_GO * k, gap = AB_GAP * k;
  const next = i => { if (i >= seq.length) { if (done) done(); return; } const [j, g] = seq[i];
    g.forEach(([e, v]) => { e.style.transition = `left ${go}ms cubic-bezier(.4,.05,.8,.6)`; e.style.left = v; });
    row._tm = setTimeout(() => { abClick(0); abSpring(row, g.map(x => x[0])); row._tm = setTimeout(() => next(i + 1), gap); }, go); };
  next(0); }
// 오른쪽 무리 스프링: 벽(오른쪽 끝)에서 멀수록 더 많이 눌렸다가 제자리로 (한 번만). 왼쪽 무리는 안 건드림
function abSpring(row, hit) { const inW = row.querySelector('.abin').offsetWidth, bw = inW * ABW / 100, rail = inW - 0.5;
  const top = hit[0] && hit[0].classList.contains('t'), lefts = hit.map(e => parseFloat(e.style.left) * inW / 100), x0 = Math.min(...lefts);
  row.querySelectorAll('.bd').forEach(e => { if (!e.animate) return; const x = parseFloat(e.style.left) * inW / 100; if (x < x0 - 0.5) return;
    if (hit.length === 1 && hit[0].classList.contains('t') !== e.classList.contains('t') && x < x0 + bw - 0.5) return;   // ½알: 반대쪽 반쪽은 제외
    const r = (rail - x) / bw, d = Math.min(r * bw * 0.06, bw * 0.8), sx = 1 - Math.min(0.08, 0.08 * r / 8);
    const T = (dx, s1) => `translateX(${dx}px)` + (s1 ? ` scaleX(${s1})` : '');
    // 오른쪽(벽) 방향으로만 한 번 눌렸다가 그대로 제자리 — 반동·추가 진동 없음
    e.animate([{ transform: 'none', easing: 'cubic-bezier(.15,.7,.35,1)' }, { transform: T(d, sx), offset: 0.28, easing: 'cubic-bezier(.4,0,.3,1)' }, { transform: 'none' }], { duration: 420 }); }); }
// 알이 반대편 무리에 닿을 때 '딱' (플라스틱 주판알 부딪는 소리, 짧고 작게)
function abClick(dt) { dt = dt || 0; if (!st.sound) return; const C = audioInit(); if (!C) return; if (C.state === 'suspended') C.resume();
  const t0 = C.currentTime + dt, j = 1 + (Math.random() - 0.5) * 0.08;
  burst(t0, 0.007, 0.22, 'bandpass', 3200 * j, 1.4, 0.12); tone(t0, 2100 * j, 0.018, 0.13, 0.12); tone(t0, 950 * j, 0.03, 0.08, 0.15); }
// v2.12 내 턴이 끝나 대기실로 자동으로 나올 때: 점수판 번쩍 → 이번 턴 점수를 천천히 알로 옮김 → 다시 번쩍 (그 전엔 알을 안 움직임)
let abSeq = 0;
function abGlow(cls) { const bd = $('board'); if (!bd) return; cls = cls || 'abGlow'; ['abGlow', 'abHi', 'abOk'].forEach(c => bd.classList.remove(c)); void bd.offsetWidth; bd.classList.add(cls); }
/* v2.40 시작·끝 알림 소리 (짧게): 시작 = 띵-띵 두 번, 끝 = 올라가는 세 음 */
function abChime(up) { if (!st.sound) return; const C = audioInit(); if (!C) return; if (C.state === 'suspended') C.resume(); const t = C.currentTime;
  (up ? [[0, 880], [0.11, 1175], [0.22, 1568]] : [[0, 1320], [0.5, 1320]]).forEach(([d, f]) => { tone(t + d, f, 0.22, 0.09, 0.2); tone(t + d, f * 2, 0.12, 0.03, 0.15); }); }
// v2.40 내 턴이 끝나 대기실로 나올 때: 점수판으로 스크롤 → 금색 번쩍 2번(+소리) → 줄마다 강조하고 알을 천천히 왼→오 이동 → 끝나면 초록 번쩍 + 점수 숫자 톡(+소리)
const AB_SLOW = 3.2;   // 알 이동 속도 배율 (클수록 느림, 예전 1.8)
const abK = r => { const d = Math.abs((r._want || 0) - (r._hold || 0)); return d <= 3 ? AB_SLOW : Math.max(1.8, AB_SLOW * 3 / d); };   /* 점수가 많이 나면 조금 빠르게 (너무 길어지지 않게) */
function abStage() { abSeq = 1; const tk = abStage.tk = {}; setTimeout(() => { if (abStage.tk === tk && abSeq) { abSeq = 0; abFlush(); } }, 40000);   /* 혹시 멈춰도 40초 뒤엔 풀림 */
  setTimeout(() => { const bd = $('board'); if (!bd || !bd.offsetParent || view !== 'chat') { abSeq = 0; abFlush(); return; }
  const rows = [...bd.children].filter(r => r._want != null && r._shown !== r._want); if (!rows.length) { abSeq = 0; return; }
  rows.forEach(r => { r._hold = r._shown; });
  { const rc = bd.getBoundingClientRect(); if (rc.top < 0 || rc.bottom > innerHeight) bd.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  abGlow('abHi'); abChime(false); vib([30, 120, 30]);
  setTimeout(() => {
    const step = n => { if (n >= rows.length) { setTimeout(() => { abGlow('abOk'); abChime(true); vib(40); abSeq = 0; }, 300); return; } const r = rows[n]; r.classList.add('abMv');
      setTimeout(() => (abStyle === 'txt' ? abtMove : abMove)(r, true, abK(r), () => { const sp = r.querySelector('.abs span'); r._hold = null;
        if (sp) { sp.textContent = fmtPt(r._want); sp.classList.remove('pop'); void sp.offsetWidth; sp.classList.add('pop'); }
        setTimeout(() => { r.classList.remove('abMv'); step(n + 1); }, 650); }), 350); };
    step(0); }, 1600); }, 450); }
function vib(p) { try { if (st.sound && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
function abFlush() { if (abSeq) return; const bd = $('board'); if (!bd || !bd.offsetParent) return; [...bd.children].forEach(r => { if (r._want != null && r._shown !== r._want) (abStyle === 'txt' ? abtMove : abMove)(r, true); f3Sync(r, true); }); }
/* v3.65 멀티 4구 마무리 3쿠션 전용 특수 주판알 3개: 목표 점수를 다 채워 왼쪽이 비면 왼쪽 끝에 번쩍이는 금빛 알 3개가 생김.
   마무리 성공할 때마다 오른쪽 끝 것부터 하나씩 일반 알처럼 왼→오로 미끄러져 오른쪽 무리에 '딱' 붙음 (남은 알 = 번쩍번쩍, 옮겨 간 알 = 은은하게 빛남) */
function f3Left(i) { return MT && MT.mode === 'four' && MT.fin4 && MT.fl && MT.fl[i] != null ? (MT.winner === i ? 0 : Math.max(0, MT.fl[i])) : null; }
function f3Sync(row, anim) { const i = +row.dataset.i, fl = f3Left(i);
  if (abStyle === 'txt') { let el = row.querySelector('.abt3'); if (fl == null) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.className = 'abt3'; row.querySelector('.abt').before(el); }
    el.innerHTML = '<b class="on">◆</b>'.repeat(fl) + '<span class="arr">→</span>' + '<b class="done">◆</b>'.repeat(3 - fl); el.title = `마무리 3쿠션 ${fl}회 남음`; row._f3 = fl; return; }
  const inn = row.querySelector('.abin'); if (!inn) return; let els = [...inn.querySelectorAll('.bd3')];
  if (fl == null) { els.forEach(e => e.remove()); row._f3 = null; return; }
  const pos = (j, f) => (j < f ? j * ABW : 100 - ABN * ABW - (3 - j) * ABW).toFixed(3) + '%';
  if (!els.length) { inn.insertAdjacentHTML('beforeend', [0, 1, 2].map(j => `<i class="bd3" style="width:${ABW}%;left:${pos(j, fl)}"></i>`).join('')); els = [...inn.querySelectorAll('.bd3')]; row._f3 = fl; els.forEach((e, j) => e.classList.toggle('done', j >= fl)); return; }
  if (row._f3 === fl) return;
  if (!anim || abSeq || !row.offsetParent || fl > (row._f3 ?? 3)) { if (anim && (abSeq || !row.offsetParent)) return;   /* 점수판이 안 보이면 보일 때(abFlush) 움직임 */
    row._f3 = fl; els.forEach((e, j) => { e.style.transition = 'none'; e.style.left = pos(j, fl); e.classList.toggle('done', j >= fl); }); return; }
  const from = row._f3 ?? 3; row._f3 = fl; const seq = []; for (let j = from - 1; j >= fl; j--) seq.push(j);   /* 오른쪽 끝 알부터 차례로 */
  const next = n => { if (n >= seq.length) return; const e = els[seq[n]]; e.style.transition = `left ${AB_GO * 1.6}ms cubic-bezier(.4,.05,.8,.6)`; e.style.left = pos(seq[n], fl);
    setTimeout(() => { abClick(0); e.classList.add('done', 'hit'); setTimeout(() => { e.classList.remove('hit'); next(n + 1); }, AB_GAP * 1.4); }, AB_GO * 1.6); };
  next(0); }
// 점수판: 당구장 벽 주판식 — 한 사람당 한 줄, 알은 늘 30개(왼쪽부터 흰5·빨5 반복).
// 시작: 목표치만큼 알이 왼쪽에 몰리고 나머지는 오른쪽. 득점하면 그만큼 오른쪽으로 이동. ½점은 알을 위아래로 2등분해 위쪽 반만 이동.
const ABN = 30, ABW = 100 / (ABN / 0.72);
function abHalf(tg, s, j, top) { const t = Math.min(ABN, tg + Math.max(0, -s)), sc = Math.max(0, Math.min(t, s)), k = Math.floor(sc + 1e-9), half = sc - k > 1e-9,
    R = ABN - t + k + (top && half ? 1 : 0); return j >= ABN - R ? 100 - (ABN - j) * ABW : j * ABW; }
// ===== [주판알구현텍스트 ver1] — 글자(●◓◒─)만으로 그리는 가벼운 점수판. 이동은 한 칸씩 글자 위치만 바꿈 =====
// 칸: 왼쪽 무리 + 빈 막대(─) + 오른쪽 무리 = 30알 + 빈칸 ABT_GAP. ½점: 위쪽 반(◓)은 오른쪽, 아래쪽 반(◒)은 왼쪽에 남음.
const ABT_GAP = 10, ABT_N = ABN + ABT_GAP;
function abtCell(tg, s, j, top) { const t = Math.min(ABN, tg + Math.max(0, -s)), sc = Math.max(0, Math.min(t, s)), k = Math.floor(sc + 1e-9), half = sc - k > 1e-9,
    R = ABN - t + k + (top && half ? 1 : 0); return j >= ABN - R ? ABT_N - (ABN - j) : j; }
function abtDraw(row) { const T = row._pt, B = row._pb, cells = Array(ABT_N).fill(null), hit = row._hitFrom ?? 1e9;
  for (let j = 0; j < ABN; j++) { const col = Math.floor(j / 5) % 2 ? 'r' : 'w';
    if (T[j] === B[j]) cells[T[j]] = [col, '●']; else { cells[T[j]] = [col, '◓']; cells[B[j]] = [col, '◒']; } }
  row.querySelector('.abt').innerHTML = cells.map((c, x) => c ? `<b class="${c[0]}${x >= hit ? ' h' : ''}">${c[1]}</b>` : '<u>─</u>').join(''); }
function abtMove(row, anim, k, done) { k = k || 1; const want = row._want, tg = row._tg; clearInterval(row._iv); clearTimeout(row._tm); row._shown = want; row._hitFrom = null;
  const tT = [], tB = []; for (let j = 0; j < ABN; j++) { tT[j] = abtCell(tg, want, j, true); tB[j] = abtCell(tg, want, j, false); }
  if (!anim || !row._pt) { row._pt = tT; row._pb = tB; abtDraw(row); if (done) done(); return; }
  const js = []; for (let j = ABN - 1; j >= 0; j--) if (row._pt[j] !== tT[j] || row._pb[j] !== tB[j]) js.push(j);
  const next = i => { if (i >= js.length) { row._hitFrom = null; abtDraw(row); if (done) done(); return; } const j = js[i];
    row._iv = setInterval(() => { let moving = false;
      if (row._pt[j] !== tT[j]) { row._pt[j] += Math.sign(tT[j] - row._pt[j]); moving = true; }
      if (row._pb[j] !== tB[j]) { row._pb[j] += Math.sign(tB[j] - row._pb[j]); moving = true; }
      if (!moving || (row._pt[j] === tT[j] && row._pb[j] === tB[j])) { clearInterval(row._iv); abClick(0); row._hitFrom = Math.min(tT[j], tB[j]); abtDraw(row);
        row._tm = setTimeout(() => { row._hitFrom = null; abtDraw(row); row._tm = setTimeout(() => next(i + 1), 120 * k); }, 160 * k); return; }
      abtDraw(row); }, 28 * k); };
  next(0); }
// 점수판 방식: 'gfx' = [주판알구현그래픽 ver1], 'txt' = [주판알구현텍스트 ver1]. 점수판을 누르면 바뀜(기기별 기억)
/* v3.39 기본 = 그림 주판(gfx). 저장 이름을 바꿔 예전에 글자 주판으로 바꿔 둔 기기도 한 번은 그림 주판으로 시작 */
let abStyle = (() => { try { return localStorage.getItem('shotchat_abstyle2') || 'gfx'; } catch (e) { return 'gfx'; } })();
function setAbStyle(v) { abStyle = v; try { localStorage.setItem('shotchat_abstyle2', v); } catch (e) {} $('board').dataset.sig = ''; renderBoard(); }
function renderBoard() { const bd = $('board'), sig = MT.players.map(p => p.target).join(',') + '|' + me + '|' + abStyle + '|' + orderOf(MT).join('');
  if (bd.dataset.sig !== sig) { bd.dataset.sig = sig; bd.innerHTML = orderOf(MT).map(i => [MT.players[i], i]).map(([p, i]) => `<div class="abr p${i}" data-i="${i}"><div class="abn"><b><i class="dot"></i>${esc(pn(i))}${i === me ? ' (나)' : ''}</b><small class="pres"></small><small class="chk"></small></div>
    ${abStyle === 'txt' ? '<div class="abt"></div>' : `<div class="abf"><div class="abrod"></div><div class="abin">${Array.from({ length: ABN }, (_, j) => ['t', 'b'].map(h => `<i class="bd ${h} ${Math.floor(j / 5) % 2 ? 'r' : 'w'}" style="width:${ABW}%;left:${abHalf(p.target, 0, j, h === 't').toFixed(3)}%"></i>`).join('')).join('')}</div></div>`}
    <div class="abs"><span></span><small> / ${p.target}</small></div></div>`).join(''); }
  MT.players.forEach((p, i) => { const row = bd.querySelector(`.abr[data-i="${i}"]`), pr = presOf(i);   // 위에서부터 샷 순서대로 놓인 줄 중 이 사람 줄 row.hidden = MT.solo != null && i !== MT.solo;
    row.classList.toggle('turn', i === MT.turn && MT.winner == null); row.classList.toggle('won', MT.winner === i);
    row.querySelector('.abs span').textContent = fmtPt(abSeq && row._hold != null ? row._hold : abSeq && row._shown != null ? row._shown : MT.scores[i]);   /* 대기실 연출 중엔 알이 다 옮겨진 뒤 숫자 바뀜 */ { const cu = (MT.cups || [])[i] || 0; row.querySelector('.chk').innerHTML = noItems() ? '' : `<span title="보유 초크">🧊초크${(MT.chalks || [])[i] || 0}</span> <span class="cupb${cu ? ' on' : ''}${(MT.teaBon || [])[i] ? ' used' : ''}" title="다방커피 이용권${(MT.teaBon || [])[i] ? ' (점수 혜택은 이미 받음 — 특수기능만)' : ''}">☕다방커피${cu}</span>`; }
    const ps = row.querySelector('.pres'); ps.className = 'pres ' + (pr.on || i === me ? 'on' : 'off');
    ps.textContent = (MT.winner === i ? '🏆 승리 · ' : i === MT.turn && MT.winner == null ? '차례 · ' : '') + (MT.fin4 && MT.fl && MT.fl[i] != null && MT.winner == null ? `🎯 마무리 3쿠션 ${MT.fl[i]}회 남음 · ` : '') + (i === me ? PRES_TXT[myStatus().split(':')[0]] || '접속 중' : pr.txt);
    row._tg = p.target; row._want = MT.scores[i]; if (row._shown == null) (abStyle === 'txt' ? abtMove : abMove)(row, false); f3Sync(row, false); });
  abFlush();
  $('cTitle').textContent = MT.name ? `${MT.name}` : `샷 채팅창 · ${MT.mode === 'four' ? '4구' : '3쿠션'}`; }
// 아직 안 친(치는 중인) 다음 샷: 지금 배치를 보여주고, 치기 전부터 댓글을 받음 → 샷이 끝나면 그 샷에 붙음
function pendingItem() { return { id: 'pending', pending: true, kind: 'shot', by: MT.turn, cue: curCue(), t: nowT(), before: MT.layout, comments: MT.pendingComments, sum: { kind: 'wait', tag: MT.rules >= 2 ? (MT.chance === 2 ? '치는 중 · 2회차' : '치는 중 · 1회차') : '치는 중', name: `${pn(MT.turn)}의 다음 샷${MT.rules >= 2 && MT.chance === 2 ? (MT.boost === MT.turn ? ' (초크 ×1.5)' : ' (2회차)') : ''}` } }; }
// 샷 방법 표시: 당점(공 그림 위 타점) · 스트로크 · 큐 기울기(큣대 각도 그림)
const STROKE_KO = { push: '밀어', normal: '보통', snap: '끊어' };
function shotHow(sh) { const a = Math.max(-1, Math.min(1, sh.a || 0)), b = Math.max(-1, Math.min(1, sh.b || 0)), el = Math.round((sh.elev || 0) * 180 / Math.PI), r = 11;
  const ang = Math.max(3, el) * Math.PI / 180, lx = 26 * Math.cos(ang), ly = 26 * Math.sin(ang);
  return `<div class="how"><svg viewBox="-14 -14 28 28" width="30" height="30" aria-label="당점 좌우 ${a.toFixed(2)} 상하 ${b.toFixed(2)}" role="img"><circle r="${r}" fill="#f4f2ec" stroke="#9aa6b4" stroke-width="1"/>
    <line x1="-${r}" y1="0" x2="${r}" y2="0" stroke="#c9ced6" stroke-width=".6"/><line x1="0" y1="-${r}" x2="0" y2="${r}" stroke="#c9ced6" stroke-width=".6"/><circle cx="${(a * r).toFixed(2)}" cy="${(-b * r).toFixed(2)}" r="3" fill="#d6332a"/></svg>
    <span class="stk">${STROKE_KO[sh.stroke || 'normal']}</span>
    <svg viewBox="0 0 34 22" width="34" height="22" aria-label="큐 기울기 ${el}도" role="img"><line x1="2" y1="20" x2="32" y2="20" stroke="#5b6878" stroke-width="1.5"/><circle cx="5" cy="16.5" r="3.5" fill="#f4f2ec"/><line x1="8" y1="17" x2="${(8 + lx).toFixed(1)}" y2="${(17 - ly).toFixed(1)}" stroke="#d6a54a" stroke-width="2" stroke-linecap="round"/></svg><span class="el">${el}°</span></div>`; }
function itemNode(it) { const d = document.createElement('div');
  if (it.kind === 'sys') { d.className = 'sys' + (it.win ? ' win' : '') + (it.tsum ? ' tsum' : ''); d.textContent = it.text; return d; }
  const mine = it.by === me; d.className = 'msg' + (mine ? ' me' : '');
  const no = it.pending ? '?' : sno(it); // 샷 고유번호: 모든 멀티 경기를 통틀어 이어지는 번호 (치는 중인 샷은 칠 때 정해짐)
  const who = `<span class="who"><b class="sno">#${no}</b> ${esc(pn(it.by))} · ${it.pending ? '지금 차례' : hhmm(it.t)}</span>`;
  if (it.kind === 'text') return null; // 샷에 묶이지 않은 글은 쓰지 않음 (예전 기록은 숨김)
  const s = it.sum, cms = it.comments || [], shown = cms; // 댓글은 줄이지 않고 전부 보여줌
  d.innerHTML = who + `<div class="shot pc p${it.by}${it.pending ? " pend" : ""}"><div class="top"><button type="button" class="thumb" aria-label="${esc(pn(it.by))}의 샷 ${esc(s.tag)} — 한 번 누르면 여기서 리플레이, 두 번 누르면 당구대 화면"><canvas></canvas></button>
    <div class="res"><span class="sbig">#${no}</span><span class="pname p${it.by}">${esc(pn(it.by))}</span>${noItems() ? '' : `<span class="tchalk" title="${esc(pn(it.by))} 지금 보유 초크" aria-label="${esc(pn(it.by))} 보유 초크 ${(MT.chalks || [])[it.by] || 0}개">🧊 초크${(MT.chalks || [])[it.by] || 0}</span><span class="tcup${(MT.cups || [])[it.by] ? ' on' : ''}${(MT.teaBon || [])[it.by] ? ' used' : ''}" title="${esc(pn(it.by))} 지금 보유 다방커피 이용권" aria-label="${esc(pn(it.by))} 보유 다방커피 이용권 ${(MT.cups || [])[it.by] || 0}장">☕ 다방커피${(MT.cups || [])[it.by] || 0}</span>`}<span class="tagx ${s.kind}">${esc(s.tag)}</span>${MT.rules >= 2 && it.chance && !it.pending ? `<span class="chtag c${it.chance}">${it.chance}회차${it.chance === 2 ? ' (같은 배치 재도전)' : ''}</span>` : ''}${MT.cueAlt ? `<span class="cuetag c${it.cue || 0}">수구 ${CUE_NM[MT.mode][it.cue || 0]}</span>` : ''}<span class="nm">${esc(s.name)}</span>${it.pending ? '' : shotHow(it.shot)}</div></div>
    ${cms.length ? `<div class="cm">${shown.map(c => `<div data-cid="${esc(c.id)}"${cmNew(c) ? ' class="nw"' : ''}><b>${esc(pn(c.by))}</b> ${esc(c.text)}</div>`).join('')}</div>` : ''}
    <form class="rep" autocomplete="off" lang="ko"${MT.winner != null ? ' hidden' : ''}><input lang="ko" data-for="${it.id}" maxlength="120" placeholder="${it.pending ? '치는 중인 샷에 한마디' : '이 샷에 한마디'}" aria-label="이 샷에 댓글"><button type="submit">남기기</button></form></div>`;
  // 한 번 터치 = 썸네일 안에서 리플레이, 두 번 터치 = 당구대 화면으로 들어가 리플레이·댓글
  if (!it.pending) { const tb = d.querySelector('.thumb'); let tm = 0; tb.onclick = () => { if (tm) { clearTimeout(tm); tm = 0; openShot(it); return; }
      tm = setTimeout(() => { tm = 0; replayThumb(tb.querySelector('canvas'), it); }, 280); }; tb.ondblclick = e => e.preventDefault(); }
  d.querySelectorAll('.cm .nw').forEach(el => cmObs.observe(el));
  const mb = d.querySelector('.more'); if (mb) mb.onclick = () => { expanded.add(it.id); renderChat(); };
  d.querySelector('.rep').onsubmit = e => { e.preventDefault(); const inp = e.target.querySelector('input'), t = inp.value.trim(); if (!t) return; inp.value = ''; keepFor = it.id; addComment(it.id, t); keepFor = null; };
  return d; }
const thumbObs = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const cv = e.target; thumbObs.unobserve(cv);
  const it = MT.items.find(x => x.id === cv.dataset.id); if (!it) return;
  if (liveReplay.has(it.id)) replayThumb(cv, it, liveReplay.get(it.id));
  else if (cv.dataset.auto) { markSeen(it.id); replayThumb(cv, it); }
  else if (cv.dataset.anim) animateThumb(cv, it); else drawThumb(cv, it); }), { root: null, rootMargin: '0px', threshold: 0.6 });
let shownCount = 0, keepFor = null, autoFrom = null; // 남기기 버튼으로 보낸 샷 칸에 커서 유지
/* v2.90 한글 입력 보호: 한마디 칸에 글자를 조합/입력 중이면 대기실을 통째로 다시 그리지 않고 미뤘다가, 칸을 벗어나거나 보낼 때 한 번에 갱신 (칸이 새로 바뀌면 한글 조합이 끊기고 커서가 튐) */
let feedComposing = false, feedDirty = 0;
function feedTyping() { const ae = document.activeElement; return !!(ae && ae.matches && ae.matches('#feed .rep input') && (feedComposing || ae.value)); }
function feedFlush() { if (feedDirty && !feedTyping() && view === 'chat') { const an = feedDirty === 2; feedDirty = 0; const f = $('feed'), y = f.scrollTop; renderFeed(an); if (!an) f.scrollTop = Math.max(f.scrollTop, y); } }
{ const f = document.getElementById('feed'); if (f) { f.addEventListener('compositionstart', () => { feedComposing = true; }); f.addEventListener('compositionend', () => { feedComposing = false; });
  f.addEventListener('focusout', () => { feedComposing = false; setTimeout(feedFlush, 0); }); f.addEventListener('input', e => { if (!e.target.value && !feedComposing) setTimeout(feedFlush, 0); }); } }
function renderFeed(animateNew) { if (!keepFor && feedTyping()) { feedDirty = animateNew || feedDirty === 2 ? 2 : 1; return; } feedDirty = 0; const feed = $('feed'), atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80, top0 = feed.scrollTop;
  // 다시 그려도 쓰던 글·커서를 잃지 않게: 입력 중인 칸과 임시 글 보관
  const ae = document.activeElement, focusFor = keepFor || (ae && ae.dataset && ae.dataset.for), drafts = {};
  feed.querySelectorAll('.rep input').forEach(x => { if (x.value) drafts[x.dataset.for] = x.value; });
  // 쓰는 도중 '치는 중' 샷이 완료되면: 쓰던 글·커서는 그 샷(방금 완료된 카드)에 그대로 남음 — 다음 샷 칸으로 넘어가지 않음
  let focusTo = focusFor; const done = shownCount > 0 && MT.items.length > shownCount ? MT.items.slice(shownCount).find(x => x.kind === 'shot') : null;
  if (done) { if (drafts.pending) { drafts[done.id] = drafts.pending; delete drafts.pending; } if (focusTo === 'pending') focusTo = done.id; }
  const seen = autoSeen(), firstNew = autoFrom == null ? MT.items.length : autoFrom;
  { const fx = $('winFx'); if (fx && fx.parentNode === feed) { fx.hidden = true; fx.classList.remove('inFeed'); document.body.appendChild(fx); } }   /* v2.17 대기실을 다시 그릴 때 우승 카드는 지우지 않고 잠시 빼 둠 (다른 경기 방으로 옮겨도 살아 있게) */
  feed.innerHTML = ''; MT.items.forEach((it, i) => { const n = itemNode(it); if (!n) return; feed.appendChild(n); const cv = n.querySelector('canvas');
    if (cv) { cv.dataset.id = it.id; if (animateNew && i >= shownCount) cv.dataset.anim = '1';
      if (it.kind === 'shot' && it.by !== me && !seen.has(it.id) && shownCount > 0 && i >= firstNew) cv.dataset.auto = '1';
      thumbObs.observe(cv); if (it.kind === 'shot') loopObs.observe(cv); } });
  if (MT.winner == null) { const n = itemNode(pendingItem()); feed.appendChild(n); drawThumb(n.querySelector('canvas'), pendingItem()); }
  shownCount = MT.items.length;
  feed.querySelectorAll('.rep input').forEach(x => { if (drafts[x.dataset.for]) x.value = drafts[x.dataset.for]; });
  const won = MT.winner != null, first = won && winPlace(feed);   // 경기가 끝났으면 맨 끝 = 우승 카드
  if (won) feed.scrollTop = first || animateNew ? winTop() : top0; else if (atBottom || animateNew) feed.scrollTop = feed.scrollHeight;
  // 커서: 쓰던 칸이 있으면 다시 그려도 그 칸 유지 (처음부터 자동으로 칸에 넣지는 않음)
  const keep = focusTo && feed.querySelector(`.rep input[data-for="${focusTo}"]`), tgt = keep;   /* v2.22 자판은 필요할 때만: 내가 한마디 칸을 눌러 쓰던 중일 때만 커서를 되돌림 (그 외엔 자동으로 칸에 커서를 넣지 않음 → 폰 자판이 저절로 안 뜸) */
  const busy = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !focusFor && ae.offsetParent; // 다른 입력칸(이름 선택 등) 사용 중이면 뺏지 않음
  if (tgt && view === 'chat' && !busy && !won) { tgt.focus({ preventScroll: true }); if (!keep || atBottom) feed.scrollTop = feed.scrollHeight; } }
function renderFooter() { const myTurn = MT.winner == null && MT.turn === me;
  $('goPlay').hidden = !myTurn; $('waitMsg').hidden = myTurn; $('winBtn').hidden = MT.winner == null;
  $('waitMsg').textContent = MT.winner != null ? `${pn(MT.winner)} 승리로 경기 끝 · 이 대기실은 여기서 마감 · 새 경기는 새 대기실에서 열려요` : `${pn(MT.turn)} 차례${MT.rules >= 2 ? (MT.chance === 2 ? ' · 2회차(실패하면 다음 사람)' : ' · 1회차(실패해도 한 번 더)') : ''} · 맨 아래 샷에 미리 한마디 가능`; }
function renderChat(animateNew) { renderBoard(); renderFeed(animateNew); renderFooter(); winAuto();
  $('meSel').innerHTML = MT.players.map((p, i) => `<option value="${i}"${i === me ? ' selected' : ''}>${esc(pn(i))}</option>`).join(''); }
// 지나간 샷을 그 배치에서 내가 다시 쳐보기 (연습: 기록·점수·턴에 전혀 안 남음). 처음엔 원래 샷의 조준·힘·당점·스트로크·기울기 그대로
function trySh(it) { if (play) return; view = 'try'; if (window.setRefShot) setRefShot(null); $('chat').hidden = true; document.body.classList.add('match', 'try'); document.body.classList.remove('rv'); lockPlay(false);
  loadTable(it.before, it.by, it.cue || 0); const sh = it.shot; st.phi = sh.phi; st.a = sh.a; st.b = sh.b; st.elev = Math.round(sh.elev * 180 / Math.PI); $('elev').value = st.elev;
  st.power = Math.min(1, Math.pow(Math.max(0, (sh.V - 0.35) / 7.65), 1 / 1.6)); $('pow').value = Math.round(st.power * 1000);
  const sb = document.querySelector(`#strokeSeg button[data-s="${sh.stroke || 'normal'}"]`); if (sb) sb.click();
  $('mTurn').textContent = `연습 · #${sno(it)} ${pn(it.by)}의 배치 · 기록 안 남음`; $('verdict').textContent = '자유롭게 쳐보세요 (기록 안 남음)'; $('verdict').className = 'chip';
  drawSpin(); ui(); draw(); resize(); }
$('rvTry').onclick = () => { rvCdStop(); if (rvItem) { if (play) { play = null; rollSound(0); $('live').hidden = true; } trySh(rvItem); } };
function showChat(animateNew) { if (window.setRefShot) setRefShot(null); const backId = (view === 'rv' || view === 'try') && rvItem ? rvItem.id : null; rvCdStop(); if ($('chanceBadge')) $('chanceBadge').hidden = true; document.body.classList.remove('try'); lockPlay(false); if (view === 'play') saveOpts(); view = 'chat'; $('tableTalk').hidden = true; $('turnEnd').hidden = true; themeIdx = userTheme; document.body.classList.remove('match', 'rv'); $('chat').hidden = false; $('setup').hidden = true; renderChat(animateNew); if (backId) feedShow(backId); }
// 리플레이(두 번 터치)·내가 쳐보기에서 나오면 맨 아래로 내리지 않고, 방금 보고 나온 그 샷 카드가 화면 가운데쯤 보이게
function feedShow(id) { const feed = $('feed'), cv = feed.querySelector(`canvas[data-id="${id}"]`), el = cv && cv.closest('.shot'); if (!el) return;
  const fr = feed.getBoundingClientRect(), er = el.getBoundingClientRect(); feed.scrollTop += (er.top - fr.top) - Math.max(0, (fr.height - er.height) / 2); }

/* ---------- 경기 만들기 ---------- */
let setupMode = 'three';
const defaultName = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()} ${setupMode === 'four' ? '4구' : '3쿠션'}`; };
document.querySelectorAll('#sMode button').forEach(b => b.onclick = () => { setupMode = b.dataset.m; document.querySelectorAll('#sMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
// v2.52 참조: 내 2회차(1회차 실패 → 같은 배치)일 때만 바로 앞 샷(내 1회차)의 당점·강도·조준점
function multiRef() { if (!MT || MT.winner != null || MT.turn !== me || MT.chance !== 2) return null; const it = MT.shots[MT.shots.length - 1];
  if (!it || it.by !== MT.turn || !it.shot || !it.before || (it.sum && it.sum.kind === 'ok')) return null; const c = it.before[it.cue || 0]; return c ? { a: it.shot.a, b: it.shot.b, V: it.shot.V, phi: it.shot.phi, cx: c.x, cy: c.y } : null; }
function showSetup() { $('sName').placeholder = defaultName(); view = 'setup'; $('setup').hidden = false; $('chat').hidden = true; $('setupCancel').hidden = !MT; }
$('board').onclick = () => setAbStyle(abStyle === 'txt' ? 'gfx' : 'txt'); $('newMatch').onclick = showSetup; $('loopBtn').onclick = () => setLoop(!loopOn); $('setupCancel').onclick = () => showChat();
$('startBtn').onclick = async () => { const players = [0, 1, 2].map(i => ({ name: FRIENDS[i], target: Math.max(1, Math.min(30, +$('sT' + i).value || 10)) }));
  $('startBtn').disabled = true; $('gloadMsg').textContent = '새 경기를 만드는 중…'; $('gload').hidden = false; resCache.clear(); shownCount = 0;
  const nm = ($('sName').value.trim() || defaultName()).slice(0, 30);
  const order = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }   // 샷 순서 무작위
  const r = await NET.post('match', { id: uid('m'), name: nm, mode: setupMode, engine: APP_VERSION, t: nowT(), players, rules: 2, cueAlt: true, order, fin4: setupMode === 'four' ? 1 : undefined }); $('startBtn').disabled = false; $('gload').hidden = true;
  if (r && r.ok === false) { alertBox('경기를 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); return; } showChat(); orderIntro(); };

/* ---------- 내 차례: 실험실 화면에서 한 샷 ---------- */
let tableCue = 0;
function loadTable(layout, by, cue = 0) { syncChalkRail(by ?? MT.turn); themeIdx = PLAYER_THEME[by ?? MT.turn]; if (mode !== MT.mode) setMode(MT.mode); params = matchParams(MT); R = params.R; st.edit = false;
  const cm = cuePerm(cue, layout.length); tableCue = cue; COLORS = permL(MODES[mode].colors, cue); NAMES = permL(MODES[mode].names, cue); DOTCOL = permL(DOTS[mode], cue); traceCache = null;
  balls = cm.map((c, k) => BP.makeBall(IDS[MT.mode][c], layout[c].x, layout[c].y, params)); last = null; prev = null; before = null; aimAt(2); buildPos(); ui(); draw(); }
// 치는 화면·복습 화면 위쪽: 다른 두 사람이 지금 뭘 하는지
function renderWatch() { const el = $('mWatch'); if (!el || !MT) return; el.hidden = !(view === 'play' || view === 'try' || view === 'rv');
  const h = [0, 1, 2].filter(i => i !== me && MT.solo == null).map(i => { const p = presOf(i); return `<span class="${p.on ? 'on' : 'off'}"><i></i>${esc(pn(i))} ${esc(p.txt)}</span>`; }).join('');
  // 접속 안내는 다이를 가리므로 1초 보여주고 페이드아웃. 화면에 새로 들어오거나 누가 접속/퇴장(내용 변경)하면 다시 1초 표시 ('n분 전' 숫자만 바뀌면 안 띄움)
  const key = view + '|' + h.replace(/\d+(분|시간) 전|방금/g, '');
  if (el.innerHTML !== h) el.innerHTML = h; if (el.hidden) { watchKey = null; return; } if (key === watchKey) return; watchKey = key;
  el.classList.remove('gone'); clearTimeout(watchT); watchT = setTimeout(() => el.classList.add('gone'), 1000); }
let watchKey = null, watchT = null;
// 안내 상자를 다이 좌상단 모서리에 붙임 (가운데의 샷 이름·아깝다 문구와 안 겹치게)
// 수구 반짝: 치는 화면·리플레이 시작 때 이번 수구(흰/주황) 둘레에 노란 고리가 3번 깜빡이며 사라짐 (화면 위 덧그림, 물리엔진 안 건드림)
function cueFlash() { setTimeout(() => { const v = $('view'), b = balls && balls[0]; if (!v || !b) return; let g = $('cueGlow'); if (!g) { g = document.createElement('div'); g.id = 'cueGlow'; v.appendChild(g); }
  const p = new DOMPoint(b.x, b.y).matrixTransform(M), q = new DOMPoint(b.x + R, b.y).matrixTransform(M), rr = Math.max(8, Math.hypot(q.x - p.x, q.y - p.y) / dpr);
  g.style.left = (p.x / dpr) + 'px'; g.style.top = (p.y / dpr) + 'px'; g.style.width = g.style.height = (rr * 2) + 'px';
  g.textContent = ''; const t = document.createElement('span'); t.textContent = '수구 ' + (tableCue ? CUE_NM[MT.mode][1] : CUE_NM[MT.mode][0]); g.appendChild(t);
  g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); }, 120); }
function placeTE() { const te = $('turnEnd'), a = new DOMPoint(0, 0).matrixTransform(M), b = new DOMPoint(L, W).matrixTransform(M), tx = Math.min(a.x, b.x) / dpr, tw = Math.abs(b.x - a.x) / dpr, tbB = $('topbar').getBoundingClientRect().bottom - $('view').getBoundingClientRect().top;
  te.style.left = (tx + 6) + 'px'; te.style.top = Math.max(Math.min(a.y, b.y) / dpr + 6, tbB + 6) + 'px'; te.style.maxWidth = (tw - 12) + 'px'; }
// 샷 구성 초기화: 조준·당점·힘·스트로크·큐 기울기를 기본값으로, 직전 샷 궤적·리플레이도 지움 → 2회차·새 턴은 본인이 처음부터 다시 구성
function resetShotSetup() { st.a = 0; st.b = 0; tbElevApply();   /* v4.44 기울기는 원복 안 함 */ st.power = 0.6; $('pow').value = 600; st.tgtMode = 'auto';
  const nb = document.querySelector('#strokeSeg button[data-s="normal"]'); if (nb && st.stroke !== 'normal') nb.click();
  last = null; prev = null; before = null; aimAt(2); drawSpin(); ui(); draw(); }
function turnChip() { chanceBadge(); const p = MT.players[MT.turn]; $('mTurn').textContent = MT.winner != null ? `${pn(MT.winner)} 승리` : `${pn(MT.turn)} 차례${MT.rules >= 2 ? (MT.chance === 2 ? ' · 2회차' : ' · 1회차') : ''}${MT.cueAlt ? ' · 수구 ' + CUE_NM[MT.mode][MT.cue] : ''}${MT.boost === MT.turn && MT.winner == null ? ' · 🧊초크 ×1.5' : ''} · ${fmtPt(MT.scores[MT.turn])}/${p.target}점${MT.fin4 && MT.fl && MT.fl[MT.turn] != null ? ` · 🎯마무리 ${MT.fl[MT.turn]}회 남음` : ''}`; }
// 치는 동안 다른 사람이 '치는 중' 카드에 남긴 글 → 치는 사람 다이 바닥에 투명 글자로 전부 표시 (신경전)
function renderTalk() { const el = $('tableTalk'); if (!el) return; const cms = (view === 'play' && MT && MT.pendingComments) || [];
  if (!cms.length) { el.hidden = true; el.innerHTML = ''; return; }
  const a = new DOMPoint(0, 0).matrixTransform(M), b = new DOMPoint(L, W).matrixTransform(M), x0 = Math.min(a.x, b.x) / dpr, x1 = Math.max(a.x, b.x) / dpr, y0 = Math.min(a.y, b.y) / dpr, y1 = Math.max(a.y, b.y) / dpr;
  Object.assign(el.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
  const prevTop = el.scrollTop; el.innerHTML = cms.map(c => `<p><b>${esc(pn(c.by))}</b> ${esc(c.text)}</p>`).join(''); el.hidden = false;
  el.style.fontSize = Math.max(14, Math.min(26, (x1 - x0) / 16)) + 'px'; // 글자 크기는 고정
  // 다이를 넘치면 아래로 스크롤 — 오래된 글은 위로 밀려 사라지고 최신 글이 맨 아래
  const over = el.scrollHeight > el.clientHeight + 1; el.style.justifyContent = over ? 'flex-start' : 'center';
  if (over) { el.scrollTop = prevTop; el.scrollTo({ top: el.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
// 플레이어별 상단 옵션(궤적·조준·가이드·다이아 숫자·소리): 각자 바꾼 그대로 다음 턴에도 유지. 처음엔 궤적 꺼짐
const OPT_KEYS = ['pathMode', 'aimMode', 'guide', 'nums', 'sound'];
function optKey() { return MATCH_KEY + '_opts_' + (MT ? MT.players[me].name : me); }
function saveOpts() { const o = {}; OPT_KEYS.forEach(k => o[k] = st[k]); try { localStorage.setItem(optKey(), JSON.stringify(o)); } catch (e) {} }
function applyOpts() { let o = null; try { o = JSON.parse(localStorage.getItem(optKey()) || 'null'); } catch (e) {} o = Object.assign({ pathMode: 'off', aimMode: 'front', guide: true, nums: true, sound: true }, o || {}); if (o.pathMode === 'on') o.pathMode = 'last';
  for (let i = 0; i < 3 && st.pathMode !== o.pathMode; i++) $('pathBtn').click();
  if (o.aimMode && st.aimMode !== o.aimMode) $('aimModeBtn').click();
  [['guide', 'guideBtn'], ['nums', 'numBtn'], ['sound', 'soundBtn']].forEach(([k, id]) => { if (typeof o[k] === 'boolean' && st[k] !== o[k]) $(id).click(); }); }
// 득점 실패(턴 넘어감)·경기 끝: 리플레이 등 아무 조작 못 하고 샷 채팅창으로 강제 복귀
let playLocked = false;
function lockPlay(on) { playLocked = on; document.body.classList.toggle('locked', on); }
$('shotRow').addEventListener('click', e => { if (playLocked) { e.stopPropagation(); e.preventDefault(); } }, true);
// 스키드 마크(멀티): 자국이 생긴 샷부터 매 샷마다 조금씩 옅어지다가 15샷째에 완전히 사라짐 → 다음 사람들 다이에도 같은 자리에 보임. 치는 화면에서만 그림(리플레이·쳐보기엔 없음)
// 자국 모양은 '경기 id + 샷 번호'로 정한 씨앗 난수로 만들어 세 폰이 똑같이 그림 (게임 결과와는 무관)
window.skidVisible = () => view === 'play';
const SKID_KEEP = 15;
function seedRnd(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function syncSkids() { if (!MT) { skids = []; return; } const n = MT.shots.length, live = skids.filter(s => s.k >= n);
  skids = []; for (let k = Math.max(0, n - SKID_KEEP); k < n; k++) { const it = MT.shots[k], c = it.before[it.cue || 0]; if (!c || !it.shot) continue;
    const s = makeSkid(c.x, c.y, it.shot, seedRnd(MT.id + ':' + k)); if (s) { s.k = k; s.fade = Math.max(0, 1 - (n - k) / SKID_KEEP); skids.push(s); } }
  skids.push(...live); }
// v1.60 초크 가루(멀티): 초크 바른 샷(shot.boost)마다 남은 가루 자국 — 스키드 마크와 똑같이 15샷에 걸쳐 옅어짐, 씨앗 난수라 세 폰이 같은 자리
function syncDust() { if (!MT) { dusts = []; return; } const n = MT.shots.length, live = dusts.filter(d => d.k >= n), old = {}; dusts.forEach(d => { old[d.k] = d; });
  dusts = []; for (let k = Math.max(0, n - DUST_KEEP); k < n; k++) { const it = MT.shots[k], c = it.before && it.before[it.cue || 0]; if (!c || !it.shot || !it.shot.boost) continue;
    if (old[k]) { old[k].fade = Math.max(0, 1 - (n - k) / DUST_KEEP); dusts.push(old[k]); continue; }   // 방금 친 샷: 날리는 중인 가루를 그대로 이어서
    const d = settleDust(makeDust(c.x, c.y, it.shot.phi, seedRnd(MT.id + ':d' + k))); d.k = k; d.fade = Math.max(0, 1 - (n - k) / DUST_KEEP); dusts.push(d); }
  dusts.push(...live); }
window.dustLive = shot => { if (!MT || !shot.boost) return; const k = MT.shots.length, d = makeDust(balls[0].x, balls[0].y, shot.phi, seedRnd(MT.id + ':d' + k)); d.k = k; d.made = performance.now(); dusts.push(d); };
window.skidLive = shot => { if (!MT) return; const k = MT.shots.length, s = makeSkid(balls[0].x, balls[0].y, shot, seedRnd(MT.id + ':' + k)); if (s) { s.k = k; skids.push(s); } };
function enterPlay() { if (MT.winner != null || MT.turn !== me) return; syncSkids(); syncDust(); view = 'play'; if (window.setRefShot) setRefShot(multiRef()); $('chat').hidden = true; document.body.classList.add('match'); document.body.classList.remove('rv');
  lockPlay(false); applyOpts(); loadTable(MT.layout, MT.turn, curCue()); resetShotSetup(); cueFlash(); turnChip(); $('verdict').textContent = '내 차례 · 샷을 치세요'; $('verdict').className = 'chip'; resize(); setTimeout(renderTalk, 80); setTimeout(() => chanceBadge(true), 120); }
$('goPlay').onclick = enterPlay;
window.tbTurnKey = () => { if (!MT || !MT.shots) return null; let i = MT.shots.length - 1; while (i >= 0 && MT.shots[i].by === me) i--; return MT.id + ':' + i; };   // v4.34 샷 버튼 시안: 남이 친 마지막 샷이 바뀌면(= 내 차례가 새로 옴) 다른 시안
window.tbGateMy = () => view === 'try' || (view === 'play' && !!MT && MT.winner == null && MT.turn === me);   /* v4.50 샷버튼버전2: 내 차례 동안 기믹 유지·셔터 */
window.tbGateKey = () => view === 'try' ? 'try' : (window.tbTurnKey() || 'x');
window.tbHandWho = () => (me >= 0 ? me : null);   /* v4.76 장갑 커서 색 */
window.canShoot = () => view === 'try' || (view === 'play' && MT && MT.winner == null && MT.turn === me);
/* v4.67 다이 자동 회전 (독립판 v1.64): 내 차례가 끝나면(상대 차례·경기 끝) 다이를 처음 방향으로, 다시 내 차례가 되면 내 큐에 맞춰 돎 */
{ let was; setInterval(() => { const my = !!window.canShoot(); if (my === was) return; was = my; if (my) window.__oriMine && __oriMine(); else window.__oriHome && __oriHome(); }, 300); }
/* v4.35 득점 표시 문구(차·초크·2회차) — 샷 끝 처리와 자동 마감이 같이 씀 */
function tagSum(sum) {
  const chance = MT.chance || 1, bst = MT.boost === MT.turn, tk = MT.tea && MT.tea.by === MT.turn ? MT.tea.kind : null;
  const nob = tk && MT.tea.p2 && !teaBonOk(MT, MT.turn);   // v1.49: 점수 혜택 이미 받음 → 특수기능만, 일반 점수
  if (sum.kind === 'ok' && nob) { const v = sum.pts * (bst ? 1.5 : 1); sum.tag = `득점 +${fmtPt(v)} (${TEA[tk].name} · 점수 혜택은 이미 받아서 일반 점수${chance === 2 ? ' · 2회차' : ''})`; }
  else if (sum.kind === 'ok' && tk === 'ginseng') { const gs = sum.pts >= 2, v = sum.pts * (bst ? 1.5 : 1) + (gs ? 6 : 0); sum.tag = `득점 +${fmtPt(v)} (${gs ? '우롱차 빼앗기 +6' : '우롱차 효과 없음'}${bst ? ' · 초크 ×1.5' : ''}${chance === 2 ? ' · 2회차' : ''})`; }
  else if (sum.kind === 'ok' && tk) { const p2 = MT.tea.p2, b = sum.pts * (bst ? 1.5 : 1); sum.tag = p2 && tk === 'orbit' ? `득점 +5 (둥글레차 일괄 5점${chance === 2 ? ' · 2회차' : ''})` : MT.tea.p3 && tk === 'cassia' ? `득점 +4 (결명자차 일괄 4점${chance === 2 ? ' · 2회차' : ''})` : `득점 +${fmtPt(b * (p2 ? 2 : 3))} (${TEA[tk].name} ×${p2 ? 2 : 3}${bst ? ' · 초크 ×1.5' : ''}${chance === 2 ? ' · 2회차' : ''})`; }
  else if (sum.kind === 'ok' && bst) sum.tag = `득점 +${fmtPt(sum.pts * 1.5)} (초크 ×1.5${chance === 2 ? ' · 2회차' : ''})`; else if (sum.kind === 'ok' && MT.rules >= 2 && chance === 2) sum.tag += ' (2회차)'; else if (MT.rules >= 2 && chance === 2 && sum.kind !== 'ok') sum.tag += ' (2회차)';
  return sum; }
const shotOf = res => { const shot = { phi: res.shot.phi, V: res.shot.V, a: res.shot.a, b: res.shot.b, elev: res.shot.elev, stroke: res.shot.stroke, roll: res.shot.roll, mz: 5 }; if (res.shot.boost) shot.boost = 1; if (res.shot.tea) shot.tea = res.shot.tea; if (res.shot.tg) shot.tg = 1; return shot; };
/* v4.35 샷을 누르는 순간 입력값(배치·샷 설정)을 서버에 먼저 남김 → 치던 사람이 공이 멈추기 전에 나가 버려도 결과를 다시 계산해 마감할 수 있음 */
window.onShotStart = res => { if (view !== 'play' || !MT || MT.winner != null || MT.turn !== me) return; const before = permL(res.before.map(b => ({ x: +b.x.toFixed(6), y: +b.y.toFixed(6) })), tableCue);
  NET.post('pend', { id: uid('p'), mid: MT.id, by: me, t: nowT(), k: MT.shots.length, chance: MT.chance || 1, cue: tableCue, before, shot: shotOf(res) }).catch(() => {}); };
window.onShotEnd = res => { if (!res.fresh || view !== 'play' || !MT) return; res.fresh = false;
  const sum = tagSum(scoreShot(res)), chance = MT.chance || 1;
  const by = MT.turn, id = uid('s'), k = MT.shots.length, before = permL(res.before.map(b => ({ x: +b.x.toFixed(6), y: +b.y.toFixed(6) })), tableCue);
  resCache.set(id, Object.assign(res, { before, cm: cuePerm(tableCue, before.length) }));
  const shot = shotOf(res);   /* v2.48 mz:5 = 힘 미스큐 5.0m/s부터 (mz 없는 예전 기록은 4.5로 다시 재생) */
  const ptk = window.tbPropTaken ? tbPropTaken(res) : [], pd = { id, mid: MT.id, by, t: nowT(), k, chance, full2: 1, cc: 1, cv: 1, tn: 1, cue: tableCue, before, shot, sum, after: permL(layoutOf(balls), tableCue) }; if (ptk.length) pd.pk = ptk.map(x => x.id);
  NET.post('shot', pd).then(r => { if (r && (r.reason === 'deleted' || r.reason === 'no-match')) matchDeleted(); else if (r && r.ok === false) alertBox(r.reason === 'stale' ? '다른 기기에서 이미 이 차례의 샷이 올라와 있어 이 샷은 기록되지 않았습니다.' : '샷을 서버에 저장하지 못했습니다. 인터넷 연결을 확인해 주세요.'); });
  turnChip(); renderTalk(); saveOpts();
  if (window.setRefShot) { const c0 = before[tableCue] || before[0];   /* v3.85 위 resCache 줄에서 res.before 가 '공 색 순서'로 바뀌므로 수구 자리는 before[tableCue] (예전엔 [0] = 흰 공 → 노란 공이 수구일 때 엉뚱한 자리) */ setRefShot(MT.winner == null && MT.turn === me && MT.chance === 2 && sum.kind !== 'ok' && res.shot && c0 ? { a: res.shot.a, b: res.shot.b, V: res.shot.V, phi: res.shot.phi, cx: c0.x, cy: c0.y } : null); }   // v2.52 실패 뒤 같은 배치로 2회차를 칠 때만 방금(1회차) 샷을 참조 삼각형으로 — 득점(배치 바뀜)·턴 넘어감이면 지움
  { const km = sum.kind !== 'ok' && window.kkaeGap ? kkaeGap(res) : null;   // v2.53/2.77 깻잎 한 장(0.3mm) 차이로 실패(3쿠션·4구) → 이벤트 화면 + 위로 쿠폰(서버 coupons 탭 → 아카이브)
    const kf = km != null && CPN.full(me, 'kkae'); if (km != null && kf) setTimeout(() => kkaeShow(km, CPN.msg('kkae'), true, 'kkae', res), 900);   // v3.74 10장 다 모았으면 이벤트만, 쿠폰 없음
    if (km != null && !kf) { CPN.bump(me, 'kkae'); BACKEND.call({ op: 'cpnAdd', who: me, kind: 'kkae', id: 'm_' + MT.id + '_' + MT.shots.length, gap: km, where: '멀티 ' + (MT.name || '') + (MT.mode === 'four' ? ' · 4구' : ' · 3쿠션') }   /* v2.77 4구도 (조건은 lab2d kkaeGap) */).catch(() => {}); setTimeout(() => kkaeShow(km, '', false, 'kkae', res), 900); }
    const hm = km == null && sum.kind === 'ok' && window.hakThick ? hakThick(res, true) : null;   // v2.96 득점 인정된 샷에서 2적구 두께 0.2mm 이하 → 핥았다 이벤트 + 쿠폰
    const hf = hm != null && CPN.full(me, 'hak'); if (hm != null && hf) setTimeout(() => kkaeShow(hm, CPN.msg('hak'), true, 'hak', res), 900);
    if (hm != null && !hf) { CPN.bump(me, 'hak'); BACKEND.call({ op: 'cpnAdd', who: me, kind: 'hak', id: 'mh_' + MT.id + '_' + MT.shots.length, gap: hm, where: '멀티 ' + (MT.name || '') + (MT.mode === 'four' ? ' · 4구' : ' · 3쿠션') }).catch(() => {}); setTimeout(() => kkaeShow(hm, '', false, 'hak', res), 900); } }
  if (ptk.length && sum.kind === 'ok') { const pf = ptk.filter(x => CPN.full(me, 'smi', x.kind)), pg = ptk.filter(x => !pf.includes(x)); pg.forEach(x => CPN.bump(me, 'smi', x.kind)); pg.forEach(x => BACKEND.call({ op: 'cpnAdd', who: me, kind: 'smi', item: x.kind, id: 'ms_' + MT.id + '_' + k + '_' + x.kind, gap: 0, where: '멀티 ' + (MT.name || '') + (MT.mode === 'four' ? ' · 4구' : ' · 3쿠션') }).catch(() => {})); setTimeout(() => window.tbSmiToast && tbSmiToast(pg, pf), 1300); }   // v3.43 소품 건드리고 득점 → 스미마셍 쿠폰
  if (MT.winner == null && MT.turn === me && sum.kind !== 'ok' && MT.chance === 2) {   // 1회차 실패 → 1회차 직전 배치로 되돌려 2회차 (샷 구성도 처음부터 다시)
    cbHold = true; $('chanceBadge').hidden = true;   // 안내창이 떠 있는 동안은 숨겼다가, 공을 되돌릴 때 '2회차'로 크게 다시 등장
    setTimeout(() => { if (view === 'play' && !play) { $('turnEnd').hidden = true; loadTable(MT.layout, MT.turn, curCue()); resetShotSetup(); cueFlash(); } cbHold = false; chanceBadge(true); }, 3000);
    $('verdict').textContent += ' · 2회차 기회!'; const te = $('turnEnd'); te.innerHTML = `<b>1회차 실패 — 2회차 기회!</b><span>공을 1회차 직전 자리로 되돌려요 · 같은 배치로 한 번 더!</span><span>${MT.boost === me ? '🧊 초크 효과로 득점하면 그대로 ×1.5' : '득점하면 1회차와 같은 점수'}</span>`; te.hidden = false; placeTE(); }
  if (MT.winner != null || MT.turn !== me) { $('verdict').textContent += MT.winner != null ? ' · 경기 끝' : ` · ${pn(MT.turn)} 차례로 넘어감`;
    { const te = $('turnEnd'); te.innerHTML = MT.winner != null ? `<b>목표 달성!</b><span>경기가 끝났습니다. 샷 채팅창으로 이동합니다</span>` : `<b>득점 실패 하셨슴다</b><span>다음 선수(${esc(pn(MT.turn))}) 턴으로 넘어갑니다</span>`; te.hidden = false;
      placeTE(); }
    lockPlay(true);
    setTimeout(() => { if (view === 'play') { if (play) { play = null; rollSound(0); $('live').hidden = true; } abSeq = 1; showChat(true); abStage(); } }, 2200); } }; // 실패·경기 끝: 결과를 잠깐 보여준 뒤 샷 채팅창으로 자동 이동
/* v4.35 마감 안 된 샷 자동 마감: 친 사람 기기는 다시 열면 바로(굴러가는 공을 기다릴 필요 없음) · 다른 사람 기기는 샷 뒤 30분이 지나도 그대로면 대신 마감
   결과는 서버의 보통 샷 규칙 그대로 — 득점이면 차례 유지(그 샷만 기록, 재알림 시계가 그 사람에게 알림), 실패면 다음 사람(또는 2회차) */
const PEND_WAIT = 30 * 60 * 1000; let pendBusy = null;
function pendFinish(pd) { const cue = pd.cue || 0, it = { id: pd.id + 'x', before: pd.before, cue, shot: pd.shot }, res = simItem(it), tc = tableCue, keep = balls; let sum, after;
  try { tableCue = cue; sum = tagSum(scoreShot(res)); const bs = res.balls.map(b => ({ x: b.x, y: b.y, off: !!b.off })), cm = res.cm || cuePerm(cue, bs.length);
    let home = null; try { if (mode === MT.mode) home = breakBalls(); } catch (e) {}
    bs.forEach((b, k) => { if (!b.off) return; const h = home ? home[k] : pd.before[cm[k]]; let x = h.x, y = h.y, n = 0; while (bs.some((o, i) => i !== k && !o.off && Math.hypot(o.x - x, o.y - y) < 2 * R + 0.002) && n++ < 60) { x = h.x + (Math.random() - 0.5) * 0.4; y = h.y + (Math.random() - 0.5) * 0.3; } b.x = x; b.y = y; b.off = false; });
    after = permL(layoutOf(bs), cue); } finally { tableCue = tc; balls = keep; }
  return NET.post('shot', { id: 'a' + pd.id, mid: MT.id, by: pd.by, t: nowT(), k: pd.k, chance: pd.chance, full2: 1, cc: 1, cv: 1, tn: 1, cue, before: pd.before, shot: pd.shot, sum, after, auto: 1 }); }
function pendCheck() { const pd = MT && MT.pend; if (!pd || pendBusy === pd.id || MT.winner != null || pd.k !== MT.shots.length || MT.turn !== pd.by) return;
  if (pd.by === me ? play : nowT() - pd.t < PEND_WAIT) return;   // 내 샷: 지금 재생 중이 아니면 바로 · 남의 샷: 30분 뒤
  pendBusy = pd.id; try { pendFinish(pd).then(() => { if (view === 'chat') renderChat(); }).catch(() => { pendBusy = null; }); } catch (e) { pendBusy = null; console.warn(e); } }
setInterval(pendCheck, 5000);
// 샷 도중 화면을 떠나면(홈·다른 앱·뒤로가기로 나감) 그 자리에서 남은 공 전개를 끝내고 결과를 바로 서버에 보냄
const leaveFinish = () => { if (view === 'play' && window.tbFinishNow) try { window.tbFinishNow(); } catch (e) {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leaveFinish(); }, true); addEventListener('pagehide', leaveFinish, true);
// 상단 바: 채팅으로 돌아가기 + 차례 표시
{ const tb = $('topbar'), back = document.createElement('button'); back.type = 'button'; back.className = 'chip'; back.id = 'mBack'; back.textContent = '← 샷 채팅창';
  const tc = document.createElement('span'); tc.className = 'chip'; tc.id = 'mTurn'; back.hidden = tc.hidden = true; tb.prepend(tc); tb.prepend(back);
  const w = document.createElement('div'); w.id = 'mWatch'; w.hidden = true; w.setAttribute('aria-live', 'polite'); $('view').appendChild(w); if (window.__obsLayout) window.__obsLayout(w);
  back.onclick = () => { if (play) return; showChat(true); }; }
const syncTopbar = () => { renderWatch(); if (MT) chalkUI(); chanceBadge(); const on = view === 'play' || view === 'rv' || view === 'try'; $('mBack').hidden = !on; $('mTurn').hidden = view !== 'play' && view !== 'try'; };

/* ---------- 샷 보기: 리플레이 + 댓글 ---------- */
$('app').appendChild($('rvPanel'));
{ const tt = document.createElement('div'); tt.id = 'tableTalk'; tt.hidden = true; tt.setAttribute('aria-live', 'polite'); $('view').appendChild(tt); window.addEventListener('resize', () => setTimeout(renderTalk, 60)); }
// 1회차 / 2회차 큰 표시: 치는 화면 당구대 위쪽 가운데에 늘 떠 있음 (2회차는 빨갛게 깜빡여 눈에 띄게)
{ const cb = document.createElement('div'); cb.id = 'chanceBadge'; cb.hidden = true; cb.setAttribute('aria-live', 'polite'); $('view').appendChild(cb); window.addEventListener('resize', () => setTimeout(() => chanceBadge(), 60)); }
let cbHold = false;   // '2회차 기회' 안내창이 떠 있는 동안 숨김
// 1회차/2회차 안내는 약 1초만 보여주고 사라짐(공 치는 화면을 가리지 않게). 같은 턴·같은 회차엔 다시 안 띄움(pop 호출=다시 띄움)
let cbKey = null, cbT = null;
function chanceBadge(pop) { const cb = $('chanceBadge'); if (!cb) return; const on = !cbHold && view === 'play' && MT && MT.rules >= 2 && MT.winner == null && MT.turn === me;
  if (!on) { cb.hidden = true; clearTimeout(cbT); cbKey = null; return; } const key = `${MT.id}:${MT.tno || 0}:${MT.shots.length}:${MT.chance || 1}`;
  if (key === cbKey && !pop) return; cbKey = key; clearTimeout(cbT); cb.hidden = false; pop = true;
  cbT = setTimeout(() => { cb.classList.add('out'); cbT = setTimeout(() => { cb.hidden = true; cb.classList.remove('out'); }, 300); }, 1000);
  const two = (MT.chance || 1) === 2;
  cb.className = two ? 'two' : 'one'; cb.innerHTML = two ? `<b>2회차</b><span>마지막 기회 · 1회차와 같은 배치${MT.boost === me ? ' · 초크 ×1.5' : ''}</span>` : `<b>1회차</b><span>실패해도 같은 배치로 한 번 더</span>`;
  const a = new DOMPoint(0, 0).matrixTransform(M), b = new DOMPoint(L, W).matrixTransform(M), tx = Math.min(a.x, b.x) / dpr, tw = Math.abs(b.x - a.x) / dpr, ty = Math.min(a.y, b.y) / dpr;
  const tbB = $('topbar').getBoundingClientRect().bottom - $('view').getBoundingClientRect().top; cb.style.left = (tx + tw / 2) + 'px'; cb.style.top = Math.max(ty + 8, tbB + 6) + 'px';
  if (pop) { cb.classList.remove('pop'); void cb.offsetWidth; cb.classList.add('pop'); } }
{ const te = document.createElement('div'); te.id = 'turnEnd'; te.hidden = true; te.setAttribute('role', 'status'); $('view').appendChild(te); }
// 이 샷의 당점(수구 어디를 쳤는지) — 리플레이 화면 하단 + 카운트다운 상자에 표시
function tipBall(a, b, px) { const r = px / 2 - 2, c = px / 2, x = c + a * r, y = c - b * r;
  return `<svg width="${px}" height="${px}" viewBox="0 0 ${px} ${px}" aria-hidden="true"><defs><radialGradient id="tg${px}" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b9c0c9"/></radialGradient></defs><circle cx="${c}" cy="${c}" r="${r}" fill="url(#tg${px})"/><path d="M${c - r} ${c}H${c + r}M${c} ${c - r}V${c + r}" stroke="rgba(20,30,45,.35)" stroke-width="1"/><circle cx="${c}" cy="${c}" r="${r * 0.2}" fill="none" stroke="rgba(20,30,45,.2)"/><circle cx="${x}" cy="${y}" r="${Math.max(4, px * 0.11)}" fill="#c2362b" stroke="#fff" stroke-width="2"/></svg>`; }
function tipInfo(sh) { const pw = Math.round(Math.pow(Math.max(0, (sh.V - 0.35) / 7.65), 1 / 1.6) * 100), el = Math.round((sh.elev || 0) * 180 / Math.PI);
  return { label: spinLabel(sh.a || 0, sh.b || 0), more: `세기 ${pw}% · 기울기 ${el}°` }; }
function rvTipRender(it) { const el = $('rvTip'); if (!it || !it.shot || it.pending) { el.hidden = true; return; } const t = tipInfo(it.shot); el.hidden = false;
  el.innerHTML = tipBall(it.shot.a || 0, it.shot.b || 0, 46) + `<div class="tt"><small>당점</small><b>${esc(t.label)}</b><small>${esc(t.more)}</small></div>`; }
function rvRender() { const it = rvItem, s = it.sum; $('rvHead').textContent = `#${sno(it)} · ${pn(it.by)}의 샷 · ${s.tag}`; $('rvSub').textContent = `${s.name} · ${hhmm(it.t)} · ${it.inning}이닝`;
  $('rvForm').hidden = MT.winner != null; const cms = it.comments || []; $('rvList').innerHTML = cms.length ? cms.map(c => `<div class="c"><b>${esc(pn(c.by))}</b>${esc(c.text)}</div>`).join('') : '<div class="empty">아직 댓글이 없습니다. 첫 한마디를 남겨 보세요.</div>';
  $('rvList').scrollTop = $('rvList').scrollHeight; rvTipRender(it); }
function openShot(it) { if (play) return; rvItem = it; view = 'rv'; if (window.setRefShot) setRefShot(null); $('tableTalk').hidden = true; /* 바닥 신경전 글은 치는 그 순간에만 — 리플레이엔 안 보임 */ $('chat').hidden = true; document.body.classList.add('match', 'rv'); loadTable(it.before, it.by, it.cue || 0); cueFlash();
  const res = simItem(it); before = balls.map(b => Object.assign({}, b, { q: b.q.slice() })); last = res; $('verdict').textContent = `${pn(it.by)} · ${it.sum.tag} · ${it.sum.name}`; $('verdict').className = 'chip ' + (it.sum.kind === 'ok' ? 'good' : 'bad');
  rvRender(); resize(); rvCountdown(() => { if (view === 'rv' && rvItem === it && !play) { startPlay(res, true); play.human = true; } }); }
// 썸네일 두 번 눌러 들어오면 처음 공 배치를 볼 수 있게 2초 카운트다운(2.0 → 0.1) 뒤 리플레이 시작
let rvCdT = null;
function rvCdStop() { clearInterval(rvCdT); rvCdT = null; const c = $('rvCount'); if (c) c.hidden = true; if (window.feltText && window.feltText.rv) { window.feltText = null; if (!play) draw(); } }
// 리플레이 전 2초 카운트다운: 다이 바닥(천)에 반투명 글씨로 — 공보다 아래에 그려서 공 위치를 가리지 않음 (당점은 위쪽 rvTip에 따로)
function rvCountdown(go) { rvCdStop(); const t0 = performance.now(), D = 2000;
  const ft = () => { const left = Math.max(0, D - (performance.now() - t0));
    const p = [[0, 0], [L, W]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M)), fx = Math.abs(p[1].x - p[0].x), fy = Math.abs(p[1].y - p[0].y), vert = fy > fx * 1.3, along = vert ? fy : fx, across = vert ? fx : fy;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); if (vert) ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; const F = "'IBM Plex Sans KR', system-ui, sans-serif";
    const big = Math.min(across * 0.42, along * 0.22), sm = Math.max(11 * dpr, big * 0.26);
    ctx.globalAlpha = 0.34; ctx.font = `800 ${big}px ${F}`; ctx.fillText((left / 1000).toFixed(1), 0, -sm * 0.35);
    ctx.globalAlpha = 0.3; ctx.font = `800 ${sm}px ${F}`; ctx.fillText('초 뒤 리플레이', 0, big * 0.5 + sm * 0.3); ctx.fillText('처음 배치', 0, -big * 0.5 - sm * 0.9);
    ctx.restore(); };
  ft.rv = 1; window.feltText = ft;
  const tick = () => { const left = D - (performance.now() - t0); if (left <= 0) { rvCdStop(); go(); return; } if (!play) draw(); };
  tick(); rvCdT = setInterval(tick, 50); }
/* v2.86 4구 마무리 3쿠션: 남은 횟수 → 판정(fin4Left, lab2d showResult)·치는 화면 다이 바닥 글씨(finText) */
window.fourVerdict = res => { if (!MT || !MT.fin4 || MT.mode !== 'four') return null; if (view === 'play') return scoreShot(res); if (view === 'rv' && rvItem) return rvItem.sum || null; return null; };   /* v2.88 치는 화면 판정칩도 멀티 4구 규칙대로 */
window.fin4Left = () => { if (!MT || !MT.fin4) return 0; if (view === 'play') return (MT.winner == null && MT.fl && MT.fl[MT.turn]) || 0; if (view === 'rv' && rvItem) return rvItem.fl || 0; return 0; };
/* v3.64 멀티 4구 전용 깜짝 안내: 치는 사람 상태가 바뀌면 다이 바닥에 큰 반투명 글씨를 3.2초 띄움
   목표까지 2점 남음 → 쌍대 남꼬 · 1점 남음 → 돗대!! · 마무리 3쿠션 들어가면 남은 횟수 (마지막 1회 = 가락) → 쿠션N회 가락1회 남았습니다 */
const fl4Seen = {}; let fl4 = null, fl4Raf = 0;
function fl4State() { if (!MT || MT.mode !== 'four' || !MT.fin4 || MT.winner != null) return null; const by = MT.turn, pl = MT.players && MT.players[by]; if (!pl) return null;
  const f = MT.fl && MT.fl[by]; if (f != null) return f > 0 ? { k: 'f' + f, t: `쿠션${f - 1}회 가락1회\n남았습니다`, c: f === 1 ? '#ffd76a' : '#ffffff' } : null;
  const rem = pl.target - MT.scores[by]; return rem === 2 ? { k: 'r2', t: '쌍대 남꼬', c: '#ffffff' } : rem === 1 ? { k: 'r1', t: '돗대!!', c: '#ffd76a' } : { k: 'n' + rem }; }
function fl4Check() { const s = fl4State(); if (!s) return; const key = MT.id + '|' + MT.turn; if (fl4Seen[key] === s.k) return; const first = !(key in fl4Seen); fl4Seen[key] = s.k;
  if (!s.t || (first && s.k[0] === 'n')) return; fl4 = { t: s.t, c: s.c, t0: performance.now() };
  if (!fl4Raf) { const run = () => { if (!fl4 || performance.now() - fl4.t0 > 3300) { fl4Raf = 0; fl4 = null; if (!play) draw(); return; } if (!play) draw(); fl4Raf = requestAnimationFrame(run); }; fl4Raf = requestAnimationFrame(run); } }
function fl4Draw(p, vert, along, across) { const e = (performance.now() - fl4.t0) / 1000; if (e > 3.2) return false; const a = e < 0.3 ? e / 0.3 : e > 2.4 ? Math.max(0, (3.2 - e) / 0.8) : 1, pop = e < 0.3 ? 0.85 + 0.15 * (e / 0.3) : 1;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); if (vert) ctx.rotate(-Math.PI / 2); ctx.scale(pop, pop);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const F = "'Jua', 'IBM Plex Sans KR', system-ui, sans-serif"; const ls = fl4.t.split('\n'); let sz = across * (ls.length > 1 ? 0.27 : 0.34); ctx.font = `900 ${sz}px ${F}`;
  const w = Math.max(...ls.map(l => ctx.measureText(l).width)); if (w > along * 0.88) { sz *= along * 0.88 / w; ctx.font = `900 ${sz}px ${F}`; }
  ctx.globalAlpha = 0.42 * a; ctx.lineJoin = 'round'; ctx.lineWidth = sz * 0.08; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.fillStyle = fl4.c;
  ls.forEach((l, i) => { const y = (i - (ls.length - 1) / 2) * sz * 1.12; ctx.strokeText(l, 0, y); ctx.fillText(l, 0, y); }); ctx.restore(); return true; }
window.finText = () => { if (view !== 'play' || !M) return; fl4Check();
  if (fl4) { const p = [[0, 0], [L, W]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M)), fx = Math.abs(p[1].x - p[0].x), fy = Math.abs(p[1].y - p[0].y), vert = fy > fx * 1.3; if (fl4Draw(p, vert, vert ? fy : fx, vert ? fx : fy)) return; }   /* 깜짝 안내 중엔 늘 있는 마무리 글씨는 잠깐 숨김 */
  const left = window.fin4Left(); if (!left) return;
  const p = [[0, 0], [L, W]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M)), fx = Math.abs(p[1].x - p[0].x), fy = Math.abs(p[1].y - p[0].y), vert = fy > fx * 1.3, along = vert ? fy : fx, across = vert ? fx : fy;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); if (vert) ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = left === 1 ? '#ffd76a' : '#fff'; const F = "'IBM Plex Sans KR', system-ui, sans-serif";
  const big = Math.min(across * 0.2, along * 0.075), sm = Math.max(11 * dpr, big * 0.5);
  ctx.globalAlpha = 0.3; ctx.font = `800 ${big}px ${F}`; ctx.fillText(`마무리 3쿠션 ${left}회 남음`, 0, -sm * 0.6);
  ctx.globalAlpha = 0.28; ctx.font = `700 ${sm}px ${F}`; ctx.fillText(left === 1 ? '마지막 1회 · 2점·3점짜리만 인정' : '1·2·3점짜리 무엇이든 1회 인정', 0, big * 0.55 + sm * 0.2);
  ctx.restore(); };
{ const c = document.createElement('div'); c.id = 'rvCount'; c.hidden = true; c.setAttribute('aria-live', 'off'); $('view').appendChild(c); }
$('rvReplay').onclick = () => { rvCdStop(); if (!rvItem) return; if (play) { play = null; rollSound(0); $('live').hidden = true; } /* 재생 중이면 멈추고 처음 배치로 리셋 */ const it = rvItem; loadTable(it.before, it.by, it.cue || 0); last = simItem(it); const res = last; rvCountdown(() => { if (view === 'rv' && rvItem === it && !play) startPlay(res); }); };
$('rvBack').onclick = () => { rvCdStop(); if (play) { play = null; rollSound(0); $('live').hidden = true; } showChat(); };
$('rvForm').onsubmit = e => { e.preventDefault(); const t = $('rvIn').value.trim(); if (!t || !rvItem) return; const it = addComment(rvItem.id, t); if (it) rvItem = it; $('rvIn').value = ''; rvRender(); };

/* ---------- 글 보내기 / 보는 사람 바꾸기(시험판) / 실시간 반영 ---------- */
$('meSel').onchange = e => setMe(+e.target.value);

/* ---------- 초크바르기 ---------- */
// 다이 나무틀 위 초크 = 치는 사람이 가진 초크 개수만큼. 자리는 턴마다 새로 랜덤(세 폰 같게 씨앗 난수), 한 턴 안에서 개수가 바뀌어도 남은 초크는 그 자리 그대로
let chalkRailKey = '';
// v1.10: 4구는 초크·다방커피 없음 (버튼·다이 위 초크·대기실 표시 모두 숨김)
const noItems = () => !!(MT && MT.mode === 'four');
function syncChalkRail(by) { if (!MT) return; const n = noItems() ? 0 : Math.max(0, Math.min(12, ((MT.chalks || [1, 1, 1])[by]) | 0)), seed = MT.id + ':chalk:' + by + ':' + (MT.tno || 0), key = seed + ':' + n; if (key === chalkRailKey) return;
  chalkRailKey = key; chalks = makeChalks(seedRnd(seed), 12).slice(0, n); }
const boostOn = () => !!(MT && view === 'play' && MT.winner == null && MT.turn === me && MT.boost === me);
window.cueNeon = boostOn; window.shotBoost = boostOn;
{ const b = $('chalkBtn'); b.hidden = true; const t = $('mTurn'); t.after(b); b.onclick = () => chalkAsk(); }
// 다방커피 버튼(☕ 다방커피 (n))은 lab2d_app 이 만들고(초크 버튼 바로 옆), 멀티에선 아래 teaHost 로 주문·표시를 맡김
const myTea = () => (MT && view === 'play' && MT.winner == null && MT.turn === me && MT.tea && MT.tea.by === me) ? MT.tea.kind : null;
function chalkUI() { const b = $('chalkBtn'), on = view === 'play' && MT && !noItems(); b.hidden = !on;
  const tk = myTea(); if (tk !== pTea) { pTea = tk; teaG = null; if (!play) draw(); } teaUI();   // 주문한 차(내 차례)만 가이드·궤도로 보임
  if (!on) return;
  const n = (MT.chalks || [])[me] || 0; b.textContent = boostOn() ? '🧊 초크 ON' : `🧊 초크바르기 (${n})`; b.classList.toggle('on', boostOn()); }
// v1.13: 다방커피 버튼 잠금 (규칙은 다 들어가 있음 · 이용권은 정상 적립). 열 때는 false 로 — 서버 Code.gs 의 TEA_LOCK_ 도 같이
const TEA_LOCK = true;
window.teaHost = {
  ui(b) { const on = view === 'play' && MT && !noItems(); b.hidden = !on; if (!on) return; const n = (MT.cups || [])[me] || 0, tk = myTea();
    b.disabled = TEA_LOCK && !tk; b.title = b.disabled ? '다방커피는 아직 준비 중이에요 (이용권은 모아 둘 수 있어요)' : '';
    b.textContent = tk ? `${TEA[tk].icon} ${TEA[tk].name} ON` : `☕ 다방커피 (${n})${TEA_LOCK ? ' 🔒' : ''}`; b.classList.toggle('on', !!tk); b.classList.toggle('has', !tk && n > 0); b.classList.toggle('none', !tk && n < 1); b.classList.toggle('used', !!(MT.teaBon || [])[me]); },   // v1.49: 점수 혜택 받은 뒤엔 은색
  gate() { if (view !== 'play' || !MT || play || MT.winner != null || MT.turn !== me || noItems() || TEA_LOCK) return '';
    const tk = myTea(); if (tk) return `이미 ${TEA[tk].name}를 주문했어요. 이번 1회차 샷에만 효과가 있어요.`;
    if ((MT.chance || 1) !== 1) return '다방커피는 1회차 샷에서만 주문할 수 있어요.\n(실패하면 2회차는 일반 모드)';
    if (MT.boost === me) return '초크 모드에서는 다방커피를 쓸 수 없어요.\n초크 효과가 끝난 뒤(다음 턴부터) 주문하세요.';
    if (!((MT.cups || [])[me] > 0)) return '다방커피 이용권이 없어요.\n초크 턴에서 2번 득점할 때마다 이용권 1장이 생겨요.'; return null; },
  ask(k) { if ((MT.teaBon || [])[me]) return `<small>이용권 1장 사용 (보유 ${(MT.cups || [])[me] || 0}장) · ⚠️ 이번 경기 <b>점수 혜택은 이미 받았어요</b> — ${TEA[k].name} 특수기능은 쓰지만 득점해도 <b>일반 점수</b>예요 · 실패하면 해제, 2회차는 일반 모드</small>`;
    return `<small>이용권 1장 사용 (보유 ${(MT.cups || [])[me] || 0}장) · ${k === 'ginseng' ? '이번 1회차 샷 2·3점짜리 득점 시 상대 2명에게서 3점씩 빼앗기' : (k === 'orbit' ? '이번 1회차 샷 득점하면 일괄 5점' : '이번 1회차 샷 득점하면 일괄 4점')} · 점수 혜택은 <b>한 경기에 1번</b>만 · 실패하면 해제, 2회차는 일반 모드</small>`; },
  order(k) { if (this.gate() !== null) return false;
    NET.post('tea', { id: uid('e'), mid: MT.id, by: me, t: nowT(), k: MT.shots.length, kind: k, ex: 1, c1: 1, p2: 1, p3: 1 }).then(r => { if (r && r.ok === false && r.reason !== 'network') alertBox('다방커피 주문이 서버에 반영되지 않았어요 (' + r.reason + ')'); });
    return true; },
  done() { chalkUI(); draw(); } };
function chalkMsg(text) { $('chalkAsk').classList.remove('wide'); $('chalkQ').textContent = text; $('chalkBtns').className = 'btns one'; $('chalkNo').textContent = '확인'; $('chalkYes').hidden = true; $('chalkAsk').hidden = false; $('chalkNo').focus(); }
function chalkAsk() { if (view !== 'play' || !MT || play || MT.winner != null || MT.turn !== me || noItems()) return;
  if (MT.boost === me) return chalkMsg('이미 초크를 발랐어요. 이번 턴이 끝날 때까지 효과가 계속돼요.');
  if (myTea()) return chalkMsg('다방커피를 마신 샷에는 초크를 쓸 수 없어요. (둘은 함께 못 써요)');
  if ((MT.chance || 1) !== 1) return chalkMsg('초크바르기는 1회차 샷에서만 가능합니다');
  if (!((MT.chalks || [])[me] > 0)) return chalkMsg('초크가 없어요. 한 턴에 3점을 내면 초크 1개가 생겨요.');
  $('chalkQ').innerHTML = chalkInfoHtml(true, MT.chalks[me]); $('chalkAsk').classList.add('wide');   // v1.51 메뉴표
  $('chalkBtns').className = 'btns'; $('chalkNo').textContent = 'NO'; $('chalkYes').hidden = false; $('chalkAsk').hidden = false; $('chalkYes').focus(); }
$('chalkNo').onclick = () => { $('chalkAsk').hidden = true; };
$('chalkYes').onclick = () => { $('chalkAsk').hidden = true; if (view !== 'play' || !MT || MT.turn !== me || play) return;
  NET.post('chalk', { id: uid('k'), mid: MT.id, by: me, t: nowT(), k: MT.shots.length, ex: 1 }).then(r => { if (r && r.ok === false && r.reason !== 'network') alertBox('초크바르기가 서버에 반영되지 않았어요 (' + r.reason + ')'); });
  chalkArt(); $('chalkFx').hidden = false; $('chalkFxOk').focus(); if (!chalkPlay()) fxTune('chalk'); };   // 동영상이면 동영상 소리, 아니면 기본 팡파레
// 이벤트 화면 그림: 김피디가 GitHub bg 폴더에 올린 파일. chalk-event.mp4(동영상) → chalk-event.gif(움짤) → chalk-event.jpg(그림) 순서로 있는 걸 씀
// (덮어쓰면 교체, 10분 단위로 새로 받음). 하나도 못 받으면 기본 그림(SVG)
const FX_BASE = 'https://lampvava2-cell.github.io/SevenPokerClaude/bg/', fxVer = () => '?v=' + Math.floor(Date.now() / 600000);
const CHALK_IMG = () => FX_BASE + 'chalk-event.jpg' + fxVer();
let chalkKind = null, cupImgOk = false;
function chalkArt() { const k = chalkKind; $('chalkVid').hidden = k !== 'mp4'; $('chalkImg').hidden = !(k === 'gif' || k === 'jpg'); $('chalkSvg').style.display = k ? 'none' : ''; }
function chalkPlay() { const v = $('chalkVid'); if (chalkKind !== 'mp4') return false; v.currentTime = 0; v.muted = !st.sound; try { window.tbFitVol(v); } catch (e) {}
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); return true; }
function chalkStop() { const v = $('chalkVid'); try { v.pause(); } catch (e) {} }
{ const v = $('chalkVid'), im = $('chalkImg'), exts = ['gif', 'jpg']; let i = 0;
  const tryImg = () => { im.onload = () => { chalkKind = exts[i]; chalkArt(); }; im.onerror = () => { if (++i < exts.length) im.src = FX_BASE + 'chalk-event.' + exts[i] + fxVer(); else { chalkKind = null; chalkArt(); } }; im.src = FX_BASE + 'chalk-event.' + exts[i] + fxVer(); };
  v.onloadeddata = () => { chalkKind = 'mp4'; chalkArt(); }; v.onerror = () => { v.removeAttribute('src'); tryImg(); }; v.src = FX_BASE + 'chalk-event.mp4' + fxVer(); }
function cupArt() { $('cupImg').hidden = !cupImgOk; $('cupSvg').style.display = cupImgOk ? 'none' : ''; }
// 다방커피 이용권 획득 그림도 같은 방식: bg/cup-event.jpg
{ const im = $('cupImg'); im.onload = () => { cupImgOk = true; cupArt(); }; im.onerror = () => { cupImgOk = false; cupArt(); }; im.src = CHALK_IMG().replace('chalk-event', 'cup-event'); }
$('chalkFxOk').onclick = () => { $('chalkFx').hidden = true; fxStop(); chalkStop(); chalkUI(); turnChip(); syncChalkRail(me); draw(); };
$('cupFxOk').onclick = () => { $('cupFx').hidden = true; fxStop(); };
function cupShow(n) { $('cupFxTxt').textContent = `초크바르기 득점 2번 성공! 다방커피 이용권 보유 ${n}장 · 치는 화면 ☕ 다방커피 버튼에서 주문하세요`; cupArt(); $('cupFx').hidden = false; $('cupFxOk').focus(); fxTune('cup'); }
// 다이 위 초크를 직접 눌러도 초크바르기 (조준보다 먼저 가로챔)
$('view').addEventListener('pointerdown', e => { if (view !== 'play' || !MT || play || MT.turn !== me || e.target !== cv || !chalks.length) return;
  const p = toWorld(e); if (chalks.some(c => Math.hypot(c.x - p.x, c.y - p.y) < CHALK_S * 0.95)) { e.stopPropagation(); e.preventDefault(); chalkAsk(); } }, true);
// 이벤트 음악 (짧은 신스 팡파레). 소리 꺼짐이면 안 남
let fxNodes = [];
function fxStop() { fxNodes.forEach(o => { try { o.stop(); } catch (e) {} }); fxNodes = []; }
function fxTune(kind) { fxStop(); if (!st.sound) return; const C = audioInit(); if (!C) return; if (C.state === 'suspended') C.resume();
  const t0 = C.currentTime + 0.05, out = C.createGain(); out.gain.value = 0.16 * ({ chalk: 1.27, cup: 1.6, win: 1.35 }[kind] || 1.3); out.connect(C.destination);   // v1.57 밸런스
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const seq = kind === 'win' ? [[72, 0, .14], [72, .16, .14], [72, .32, .14], [76, .48, .4], [74, .9, .14], [76, 1.06, .14], [79, 1.22, .3], [84, 1.56, 1.1]]
    : kind === 'chalk'
    ? [[72, 0, .12], [76, .12, .12], [79, .24, .12], [84, .36, .3], [83, .72, .12], [79, .84, .12], [84, .96, .12], [88, 1.08, .5], [91, 1.6, .9]]
    : [[67, 0, .15], [72, .15, .15], [76, .3, .15], [79, .45, .35], [76, .85, .15], [79, 1.0, .6]];
  for (const [n, at, len] of seq) for (const [type, mul, vol] of [['square', 1, .35], ['triangle', 2, .5]]) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = N(n) * mul; const s = t0 + at;
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + 0.015); g.gain.exponentialRampToValueAtTime(0.001, s + len + 0.25);
    o.connect(g); g.connect(out); o.start(s); o.stop(s + len + 0.3); fxNodes.push(o); }
  if (kind === 'chalk') { const len = 0.5, buf = C.createBuffer(1, C.sampleRate * len, C.sampleRate), d = buf.getChannelData(0);   // 초크 문지르는 '사각사각'
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / C.sampleRate * 2 * Math.PI * 9)) * 0.5;
    const src = C.createBufferSource(), f = C.createBiquadFilter(); src.buffer = buf; f.type = 'highpass'; f.frequency.value = 2500; src.connect(f); f.connect(out); src.start(t0); fxNodes.push(src); } }
NET.onChange = (old, m) => { if (m && view === 'play') { syncChalkRail(MT.turn === me ? me : MT.turn); chalkUI(); } if (view === 'play') { syncSkids(); syncDust(); draw(); }
  if (old && m && old.id === m.id && ((old.cups || [])[me] || 0) < ((m.cups || [])[me] || 0)) setTimeout(() => cupShow(m.cups[me]), view === 'play' ? 900 : 200); if (old && m && old.id === m.id && old.rules < 2 && m.rules >= 2) setTimeout(ruleIntro, 300); if (!m) { if (view !== 'setup') showSetup(); return; }
  if (old && old.id !== m.id) { resCache.clear(); shownCount = 0; autoFrom = null; if (view !== 'chat' && view !== 'setup') { if (play) { play = null; rollSound(0); } } if (view !== 'setup') showChat(); return; }
  if (view === 'setup' && !old) { showChat(); return; }
  if (view === 'play') { renderTalk(); return; }
  const grew = !old || m.items.length > old.items.length; if (grew && old) autoFrom = Math.min(autoFrom ?? 1e9, old.items.length);
  if (view === 'chat') { const f = $('feed'), y = f.scrollTop; renderChat(grew); if (!grew) f.scrollTop = y; }
  else if (view === 'rv' && rvItem) { rvItem = m.items.find(x => x.id === rvItem.id) || rvItem; rvRender(); } };
// 실시간: 화면이 켜져 있는 동안 서버를 주기적으로 확인 (꺼져 있으면 쉼)
let pollT = 0; async function pollLoop() { clearTimeout(pollT);
  if (document.visibilityState === 'visible') { if (NET.mid) await NET.sync(); else if (view === 'setup' && !BOOT.isNew) await joinLatest(); }
  pollT = setTimeout(pollLoop, BACKEND.poll); }
// 들어갈 경기가 아직 없을 때: 누가 경기를 만들면 그 경기로 바로 들어감
async function joinLatest() { try { const r = await BACKEND.call({ op: 'list' }); const live = (r.matches || []).find(x => x.winner == null); if (live && !NET.mid) { NET.open(live.id); await NET.sync(); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pollLoop(); else if (NET.mid) { lastStatus = 'away'; NET.busy = false; NET.sync(); } });
window.addEventListener('storage', e => { if (e.key === LOCAL_SRV) NET.sync(); });
function alertBox(msg) { const b = $('alertBox'); b.textContent = msg; b.hidden = false; clearTimeout(b._t); b._t = setTimeout(() => b.hidden = true, 5000); }
const _ui = ui; setInterval(syncTopbar, 300); setInterval(abFlush, 300);

/* ---------- 시작 ---------- */
// 기회 2번 규칙 경기를 이 폰에서 처음 볼 때 한 번 규칙 안내 (중간에 규칙이 바뀐 경기도 마찬가지)
function ruleIntro() { if (!MT || MT.rules < 2 || me < 0) return; const k = 'shotchat_rule2_' + MT.id + '_' + me;
  try { if (localStorage.getItem(k)) return; } catch (e) {} $('ruleBox').hidden = false; $('ruleOk').focus();
  $('ruleOk').onclick = () => { $('ruleBox').hidden = true; try { localStorage.setItem(k, '1'); } catch (e) {} }; }
// 경기마다 처음 한 번: 무작위로 정해진 샷 순서 알려주기 (규칙 안내 창이 떠 있으면 닫힌 뒤에)
function orderIntro() { if (!MT || !isOrder(MT.order) || MT.solo != null || me < 0) return; const k = 'shotchat_order_' + MT.id + '_' + me;
  try { if (localStorage.getItem(k)) return; } catch (e) {}
  if (!$('ruleBox').hidden || !$('whoBox').hidden) { setTimeout(orderIntro, 400); return; }
  $('orderList').innerHTML = MT.order.map((i, n) => `<li class="p${i}"><b>${n + 1}번째</b> <span class="pname p${i}">${esc(pn(i))}</span>${i === me ? ' (나)' : ''}</li>`).join('');
  $('orderBox').hidden = false; $('orderOk').focus(); $('orderOk').onclick = () => { $('orderBox').hidden = true; try { localStorage.setItem(k, '1'); } catch (e) {} }; }
const BOOT = window.__BOOT || {};
// 누구인지는 '이번에 열 때만' 정함 — 기기에 고정해 두지 않음 (메인 페이지에서 이름을 골라 들어오거나, 주소로 바로 열면 매번 '누구세요?')
try { localStorage.removeItem('shotchat_me'); } catch (e) {}   // 예전 버전이 기억해 둔 사람은 지움
me = (BOOT.who === 0 || BOOT.who === 1 || BOOT.who === 2) ? BOOT.who : -1;
if (BACKEND.kind === 'local') { try { const v = sessionStorage.getItem('shotchat_me'); if (me < 0 && v != null) me = +v; } catch (e) {} }
$('loopBtn').textContent = '🔁 반복 ' + (loopOn ? '켬' : '끔'); $('loopBtn').setAttribute('aria-pressed', loopOn);
function setMe(i) { me = i; try { sessionStorage.setItem('shotchat_me', i); } catch (e) {} $('whoBox').hidden = true; if (MT) renderChat(); }
// 3김피디 본인 확인 (비밀번호 4자리의 SHA-256만 비교)
const PIN_HASH = { 2: '57fc39d20eb8fd0c128d8522979fef0e3e2fc90e5753258e01b640c4e948f6d1' };
async function sha256(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
document.querySelectorAll('#whoBox button[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i;
  if (!PIN_HASH[i]) return setMe(i); $('pinFor').value = i; $('pinRow').hidden = false; $('pinIn').value = ''; $('pinIn').focus(); });
$('pinRow').onsubmit = async e => { e.preventDefault(); const i = +$('pinFor').value;
  if (await sha256('shotchat-pin:' + $('pinIn').value.trim()) === PIN_HASH[i]) { $('pinRow').hidden = true; setMe(i); } else { $('pinErr').hidden = false; $('pinIn').value = ''; } };
const HOME_URL = 'https://lampvava2-cell.github.io/SevenPokerClaude/';
// ---- 폰 '뒤로가기': 플레이·리플레이·쳐보기 → 대기실(샷 채팅창), 대기실 → '메인메뉴로 나갈까요?' 확인 ----
// Apps Script 화면 안에서는 google.script.history, 그 밖에서는 브라우저 history로 '되돌아올 칸'을 하나 깔아 둠
const HIST = (window.google && google.script && google.script.history) ? {
  push: st => google.script.history.push(st), on: fn => google.script.history.setChangeHandler(e => fn(e && e.state)) } : {
  push: st => history.pushState(st, ''), on: fn => addEventListener('popstate', e => fn(e.state)) };
// v1.58: 크롬은 '터치 없이' 깐 칸을 뒤로가기 때 건너뜀 → 리플레이에서 뒤로 나온 뒤 터치 없이 또 뒤로가기 하면 확인 없이 나가 버렸음
//   → 화면을 누를 때마다 지킴 칸을 3개까지 미리 쌓아 둠(gi = 몇 번째 칸). 뒤로가기는 칸 번호로 남은 개수를 정확히 앎
const GUARD = 3; let gTop = 0;
const gPush = () => { try { HIST.push({ gi: ++gTop, g: Date.now() }); } catch (e) { gTop--; } };
const armBack = () => { let k = 0; while (gTop < GUARD && k++ < GUARD) gPush(); };
['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, armBack, true));
function onBack(state) { gTop = (state && state.gi) || 0; if (gTop < 1) gPush();   // 칸이 바닥나면 하나 더 (다음 터치 때 3개로 다시 채움)
  if (!$('leaveBox').hidden) { $('leaveBox').hidden = true; return; }
  if (window.tbBackClose && tbBackClose()) return;   /* v2.85 떠 있는 창(깻잎·우승·안내·차 주문 등)부터 하나씩 닫음 */
  if (view === 'play') { if (play && !playLocked) return; if (play) { play = null; rollSound(0); $('live').hidden = true; } showChat(true); return; }   // 공이 굴러가는 중엔 무시
  if (view === 'rv' || view === 'try') { if (play) { play = null; rollSound(0); $('live').hidden = true; } showChat(); return; }
  if (view === 'setup' && MT) { showChat(); return; }
  $('leaveBox').hidden = false; $('leaveYes').focus(); }
$('leaveYes').onclick = () => { $('leaveBox').hidden = true; const go = h => { const a = document.createElement('a'); a.href = HOME_URL + (h || ''); a.target = '_top'; document.body.appendChild(a); a.click(); }; try { window.quitSnd('yes', go); } catch (e) { go(); } };   // v1.41 YES/NO 소리 (bg/sfx/yes · no)
$('leaveNo').onclick = () => { $('leaveBox').hidden = true; try { window.quitSnd('no'); } catch (e) {} };
try { gPush(); HIST.on(onBack); } catch (e) {}
$('homeBtn').href = HOME_URL;
$('homeBtn').addEventListener('click', e => { e.preventDefault(); $('leaveBox').hidden = false; $('leaveYes').focus(); });   // v1.58 대기실 '← 메인'도 바로 나가지 않고 YES/NO 확인
if (BACKEND.kind === 'server') $('meSel').closest('label').hidden = true;
(async () => { $('chat').hidden = false; $('feed').innerHTML = '<div class="sys">경기 기록을 불러오는 중…</div>'; netBadge();
  if (me < 0) { me = 0; $('whoBox').hidden = false; }
  let mid = BOOT.mid || null;
  if (BOOT.dev) { me = 2; $('whoBox').hidden = true; document.body.classList.add('devmode'); const t = document.createElement('div'); t.id = 'devTag'; t.setAttribute('aria-hidden', 'true'); t.textContent = '🛠 개발자모드'; document.body.appendChild(t); }
  // 개발자모드: 3김피디 혼자 치는 시험 방으로 바로 (없거나 끝났으면 새로 만듦) / 보통: 개발자모드 방은 건너뜀
  if (!mid && !BOOT.isNew) { try { const r = await BACKEND.call({ op: 'list' }); const ms = (r.matches || []).filter(x => !x.dev === !BOOT.dev && !x.hidden && (!BOOT.dev || x.solo === 2));
      const live = ms.find(x => x.winner == null) || (BOOT.dev ? null : ms[0]); if (live) mid = live.id; } catch (e) {} }
  if (BOOT.dev && !mid) { $('feed').innerHTML = '<div class="sys">개발자모드 시험 방(3김피디 혼자)을 만드는 중…</div>';
    const id = uid('m'), r = await NET.post('match', { id, name: '개발자모드 · 3김피디 혼자', mode: 'three', engine: APP_VERSION, t: nowT(), players: [0, 1, 2].map(i => ({ name: FRIENDS[i], target: 30 })), rules: 2, cueAlt: false, dev: 1, solo: 2 });
    if (r && r.ok) mid = id; }
  if (mid && !BOOT.isNew) { if (NET.mid !== mid) NET.open(mid); await NET.sync(); }
  $('gload').hidden = true; if (MT) showChat(); else showSetup(); pollLoop(); ruleIntro(); orderIntro(); })();

/* ---------- v1.19: 경기 종료 이벤트 (우승 축하 + 통계 차트 + 마무리) ----------
   한 폰에서 경기마다 한 번 자동으로 뜨고(tb_win_<경기id>), 대기실 아래 '🏆 경기 결과 · 통계 보기' 로 다시 볼 수 있음
   그림: bg/win-event.jpg (없으면 트로피 그림). 통계는 저장된 샷 데이터로 계산 — 뱅크샷 여부만 샷을 다시 굴려서 판단(경기마다 한 번, 폰에 저장) */
const WIN_COL = ['#3b8cf0', '#39b061', '#9466db'];   // 1이디렉 파랑 · 2박도령 초록 · 3김피디 보라 (색각 검사 통과)
let winImgOk = false;
{ const im = $('winImg'); im.onload = () => { winImgOk = true; im.hidden = false; $('winSvg').hidden = true; }; im.onerror = () => { winImgOk = false; im.hidden = true; $('winSvg').hidden = false; }; im.src = FX_BASE + 'win-event.jpg' + fxVer(); }
$('winHome').href = HOME_URL;
const winKey = () => 'tb_win_' + MT.id;
// v2.16 우승 이벤트·경기 결과는 대기실(샷 채팅창) 맨 끝 카드로: 그 경기는 더 칠 샷이 없으니 마지막 줄 = 우승 카드
// 처음 볼 때(기기마다 한 번)는 주판 연출이 끝난 뒤 카드로 스크롤 + 축하 음악. 폭죽은 카드 윗부분이 화면에 보일 때만 터짐
function winPlace(feed) { const fx = $('winFx'), key = MT.id + ':' + MT.winner; fx.classList.add('inFeed'); fx.hidden = false; feed.appendChild(fx);
  if (fx.dataset.key === key) return false; fx.dataset.key = key; winFill(); return true; }
const winTop = () => { const fx = $('winFx'), feed = $('feed'); return fx.parentNode === feed ? Math.max(0, fx.getBoundingClientRect().top - feed.getBoundingClientRect().top + feed.scrollTop - 8) : feed.scrollHeight; };
function winScroll() { const feed = $('feed'); if (!feed) return; feed.scrollTo({ top: winTop(), behavior: 'smooth' }); }
function winAuto() { if (!MT || MT.winner == null || MT.dev) return; let seen = null; try { seen = localStorage.getItem(winKey()); } catch (e) {} if (seen) return;
  try { localStorage.setItem(winKey(), '1'); } catch (e) {} const id = MT.id;
  const go = () => { if (!MT || MT.id !== id || view !== 'chat') return; if (abSeq) return setTimeout(go, 300); winScroll(); fxTune('win'); fwKick(); };
  setTimeout(go, 600); }
function winFill() { $('winH').innerHTML = `경기종료.<br>${esc(pn(MT.winner))} 님이 우승하였습니다!!<br>짝짝짝 👏👏👏`;
  { const cb = $('winCharBox'), src = typeof WIN_CHAR !== 'undefined' && WIN_CHAR[MT.winner]; cb.hidden = !src; if (src) { $('winChar').src = src; cb.style.animation = 'none'; void cb.offsetWidth; cb.style.animation = ''; } }
  winStatsRender(); winHof(); }
function winShow(tune) { if (!MT || MT.winner == null) return; if (view !== 'chat') showChat(); winScroll(); if (tune) fxTune('win'); fwKick(); }
// 폭죽: 우승 카드 윗부분(트로피)이 보이면 시작, 안 보이면 멈춤
const fwObs = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && view === 'chat') { if (!fwRaf) fwStart(); } else fwStop(); }), { threshold: 0.25 }) : null;
{ const h = document.querySelector('#winFx .whero'); if (fwObs && h) fwObs.observe(h); }
function fwKick() { fwStop(); fwStart(); }
// v2.15 폭죽: 아래에서 불꽃이 솟아올라 '펑' 하고 여러 색 불똥으로 퍼짐 (화면 위 덧그림 · 처음 7초는 연달아, 그 뒤엔 가끔)
let fwRaf = 0;
function fwStart() { fwStop(); if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('winFw'), c = cv.getContext('2d'), dp = Math.min(2, window.devicePixelRatio || 1), t0 = performance.now(); let W = 0, H = 0, next = 0, last = t0; const rk = [], pt = [];
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dp; cv.height = H * dp; c.setTransform(dp, 0, 0, dp, 0, 0); }; size();
  const HUES = [0, 30, 48, 120, 190, 280, 320];
  const launch = () => { const x = W * (0.12 + Math.random() * 0.76); rk.push({ x, y: H + 10, vx: (Math.random() - 0.5) * 60, vy: -(H * (0.95 + Math.random() * 0.45)), ty: H * (0.12 + Math.random() * 0.33), h: HUES[Math.random() * HUES.length | 0] }); };
  const boom = r => { const n = 70 + (Math.random() * 50 | 0), ring = Math.random() < 0.35, sp = 120 + Math.random() * 120, h2 = Math.random() < 0.4 ? HUES[Math.random() * HUES.length | 0] : r.h;
    for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n + Math.random() * 0.1, v = ring ? sp : sp * (0.25 + Math.random() * 0.85);
      pt.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: 0.45 + Math.random() * 0.35, h: i % 3 ? r.h : h2, s: 1.4 + Math.random() * 1.6, tw: Math.random() < 0.3 }); }
    pt.push({ flash: 1, x: r.x, y: r.y, life: 1, dec: 4 }); };
  const step = now => { const dt = Math.min(0.05, (now - last) / 1000), el = now - t0; last = now;
    if (cv.clientWidth !== W || cv.clientHeight !== H) size();
    if (now >= next) { launch(); if (el < 7000 && Math.random() < 0.4) launch(); next = now + (el < 7000 ? 260 + Math.random() * 420 : 900 + Math.random() * 1400); }
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';   /* 매 장면 깨끗이 지우고 꼬리는 지난 자리에서 선으로 (잔상이 남지 않게) */
    for (let i = rk.length - 1; i >= 0; i--) { const r = rk[i]; r.vy += 380 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      c.strokeStyle = `hsla(${r.h},100%,70%,.55)`; c.lineWidth = 2.4; c.beginPath(); c.moveTo(r.x, r.y); c.lineTo(r.x - r.vx * 0.05, r.y - r.vy * 0.05); c.stroke();
      c.fillStyle = `hsl(${r.h},100%,82%)`; c.beginPath(); c.arc(r.x, r.y, 2.2, 0, 7); c.fill();
      if (r.y <= r.ty || r.vy >= -40) { boom(r); rk.splice(i, 1); } }
    for (let i = pt.length - 1; i >= 0; i--) { const q = pt[i]; q.life -= q.dec * dt; if (q.life <= 0) { pt.splice(i, 1); continue; }
      if (q.flash) { const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 70); g.addColorStop(0, `rgba(255,250,220,${q.life * 0.8})`); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(q.x - 70, q.y - 70, 140, 140); continue; }
      q.vx *= 1 - 1.6 * dt; q.vy = q.vy * (1 - 1.6 * dt) + 90 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const al = q.tw ? q.life * (0.4 + 0.6 * Math.abs(Math.sin(now / 45 + i))) : q.life;
      c.strokeStyle = `hsla(${q.h},100%,${55 + 25 * q.life}%,${al})`; c.lineWidth = q.s * (0.6 + q.life * 0.9); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 0.06, q.y - q.vy * 0.06); c.stroke(); }
    fwRaf = requestAnimationFrame(step); };
  fwRaf = requestAnimationFrame(step); }
function fwStop() { cancelAnimationFrame(fwRaf); fwRaf = 0; const cv = $('winFw'); if (cv && cv.width) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); }
// 우승 기록 카드: 서버 hof 탭에 남은 기록(회차·날짜·기간·상품). 방금 끝난 경기는 기록이 늦게 올 수 있어 몇 번 다시 물어봄
let hofJob = 0;
function winHof() { const el = $('winHof'), id = MT.id, my = ++hofJob, md = MT.mode === 'four' ? '4구' : '3쿠션';
  const draw = h => { if (my !== hofJob || !MT || MT.id !== id) return;
    if (!h) { el.innerHTML = MT.dev ? '<p class="hq">개발자모드 시험 경기는 우승 기록을 남기지 않아요</p>' : '<p class="hq">우승 기록 불러오는 중…</p>'; return; }
    el.innerHTML = `<p class="hh">🏆 <b>${h.no}회차</b> 멀티 ${h.mode === 'four' ? '4구' : '3쿠션'} 경기에서 <b>${esc(h.winner)}</b> 님이 우승했습니다</p>
      <dl><dt>경기시작날짜</dt><dd>${hofDate(h.start)}</dd><dt>경기종료날짜</dt><dd>${hofDate(h.end)}</dd><dt>총 기간</dt><dd>${h.days} 일</dd></dl>
      <p class="hp">🎁 상품 : ${esc(h.prize || HOF_PRIZE)}</p>`; };
  draw(null); if (MT.dev) return;
  const ask = n => BACKEND.call({ op: 'hof', mid: id }).then(r => { if (r && r.hof) draw(r.hof); else if (n < 6) setTimeout(() => ask(n + 1), 1500); else el.innerHTML = `<p class="hq">우승 기록을 아직 못 받았어요 (${md}) — 잠시 뒤 다시 열어 주세요</p>`; })
    .catch(() => { if (n < 6) setTimeout(() => ask(n + 1), 1500); });
  ask(0); }
const winHide = () => { fxStop(); };
$('winX').onclick = winHide; $('winClose').onclick = winHide; $('winBtn').onclick = () => { winScroll(); fwKick(); };
// 샷 1개 → 미스큐 여부(난수·당점·힘으로 바로 계산) / 뱅크샷 시도(수구가 공보다 쿠션을 먼저 맞음: 다시 굴려 봄) / 당점 거리
function winShot(it) { const P = matchParams(MT), sh = it.shot || {}, off = Math.hypot(sh.a || 0, sh.b || 0);
  const pm = (sh.boost || sh.tg) ? 0 : BP.miscueProb(P, off, sh.V), mis = (sh.roll ?? 1) < pm;
  let bank = false; try { const res = simItem(it); const e = res.events.find(e => (e.type === 'cushion' && e.i === 0) || (e.type === 'ball' && (e.i === 0 || e.j === 0))); bank = !!(e && e.type === 'cushion'); } catch (e) {}
  return { by: it.by, ok: it.sum && it.sum.kind === 'ok', mis, bank, off: Math.min(off, 0.92) }; }
let winJob = 0;
function winStatsRender() { const box = $('winStats'), id = MT.id, shots = MT.shots.filter(it => !it.pending), my = ++winJob; let rows = null;
  try { const c = JSON.parse(localStorage.getItem('tb_wst_' + id) || 'null'); if (c && c.n === shots.length) rows = c.rows; } catch (e) {}
  if (rows) return winDraw(rows);
  box.innerHTML = '<p class="sub" style="text-align:center">샷을 다시 굴려 통계를 내는 중… <b id="winPct">0</b>%</p>'; rows = []; let k = 0;
  const step = () => { if (my !== winJob) return; const t0 = performance.now(); while (k < shots.length && performance.now() - t0 < 40) rows.push(winShot(shots[k++]));
    const pc = $('winPct'); if (pc) pc.textContent = Math.floor(k / Math.max(1, shots.length) * 100);
    if (k < shots.length) return setTimeout(step, 0);
    try { localStorage.setItem('tb_wst_' + id, JSON.stringify({ n: shots.length, rows })); } catch (e) {} winDraw(rows); };
  setTimeout(step, 30); }
function winDraw(rows) { const run = [0, 0, 0], best = [0, 0, 0]; rows.forEach(x => { run[x.by] = x.ok ? run[x.by] + 1 : 0; best[x.by] = Math.max(best[x.by], run[x.by]); });   // 최대 연속 득점: 같은 사람이 실패 없이 이어서 득점한 횟수 (1회차 실패도 끊김)
  const P = [0, 1, 2], S = P.map(i => { const r = rows.filter(x => x.by === i), n = r.length, ok = r.filter(x => x.ok).length, bk = r.filter(x => x.bank), bok = bk.filter(x => x.ok).length;
    return { n, ok, hit: n ? ok / n : 0, mis: n ? r.filter(x => x.mis).length / n : 0, misN: r.filter(x => x.mis).length, bank: n ? bk.length / n : 0, bankN: bk.length, bankOk: bk.length ? bok / bk.length : 0, bokN: bok, spin: n ? r.reduce((a, x) => a + x.off, 0) / n : 0, run: best[i] }; });
  const pct = v => Math.round(v * 100) + '%';
  const chart = (title, sub, val, max, txt, note) => `<div class="wc"><h4>${title}</h4><p class="sub">${sub}</p>${P.map(i => { const v = val(S[i]), w = max > 0 ? Math.max(0, Math.min(1, v / max)) * 100 : 0;
      return `<div class="wr" title="${esc(pn(i))} · ${txt(S[i])}${note ? ' · ' + note(S[i]) : ''}"><span class="nm${i === MT.winner ? ' win' : ''}">${i === MT.winner ? '🏆' : ''}${esc(pn(i))}</span><span class="tr"><span class="bar" style="width:${w}%;background:${WIN_COL[i]}${w ? '' : ';min-width:0'}"></span></span><span class="v">${txt(S[i])}${note ? `<small>${note(S[i])}</small>` : ''}</span></div>`; }).join('')}</div>`;
  const maxN = Math.max(1, ...S.map(s => s.n)), maxSpin = Math.max(0.62, ...S.map(s => s.spin));
  $('winStats').innerHTML = `<div class="wkey">${P.map(i => `<span><i style="background:${WIN_COL[i]}"></i>${esc(pn(i))}</span>`).join('')}</div>`
    + chart('🎱 총 샷 횟수', '경기 동안 친 샷 수 (1회차·2회차 모두)', s => s.n, maxN, s => s.n + '번')
    + chart('🎯 득점 타율', '득점 횟수 ÷ 시도 횟수', s => s.hit, 1, s => s.n ? pct(s.hit) : '—', s => `${s.ok}/${s.n}`)
    + chart('🔥 최대 연속 득점', '실패 없이 이어서 득점한 가장 긴 횟수 (1회차 실패도 끊김)', s => s.run, Math.max(1, ...S.map(s => s.run)), s => s.n ? s.run + '연속' : '—')
    + chart('💥 미스큐 비율', '미스큐 난 샷 ÷ 전체 샷 (초크·다방커피 샷은 미스큐 없음)', s => s.mis, Math.max(0.2, ...S.map(s => s.mis)), s => s.n ? pct(s.mis) : '—', s => `${s.misN}/${s.n}`)
    + chart('↩️ 뱅크샷 시도 비율', '수구가 공보다 쿠션을 먼저 맞힌 샷 ÷ 전체 샷', s => s.bank, 1, s => s.n ? pct(s.bank) : '—', s => `${s.bankN}/${s.n}`)
    + chart('✅ 뱅크샷 득점 성공 비율', '뱅크샷으로 득점 ÷ 뱅크샷 시도', s => s.bankOk, 1, s => s.bankN ? pct(s.bankOk) : '—', s => `${s.bokN}/${s.bankN}`)
    + chart('🌀 스핀 강도', '당점이 공 중심에서 평균 얼마나 떨어졌나 (공 반지름 대비 · 0.62R 넘으면 미스큐 위험)', s => s.spin, maxSpin, s => s.n ? s.spin.toFixed(2) + 'R' : '—'); }
setTimeout(() => BACKEND.call({ op: 'cpnCnt' }).then(r => { if (r && r.ok && window.CPN) CPN.set(r.cnt); }).catch(() => {}), 2500);   // v3.74 쿠폰 종류별 개수 (10장 다 모았으면 더 안 줌)
