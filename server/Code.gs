/* =====================================================================
   탑 당구장 — 구글 Apps Script 서버
   - 게임 화면: 내 드라이브의 'shotchat_game.html' 파일을 그대로 내려줌 (게임을 고칠 땐 이 파일만 바꾸면 됨)
   - 경기 기록: '샷채팅당구 기록' 구글 시트(처음 실행 때 자동 생성)
       · matches 탭: 경기 목록 (경기마다 한 줄: 이름·종목·시작일·점수·차례·승자)
       · m_<경기ID> 탭: 그 경기의 이벤트(경기 시작·샷·한마디)를 한 줄씩
   - 여러 경기를 동시에 진행 가능. 각 폰은 2~3초마다 api({op:'sync'})로 자기 경기의 새 줄만 받아감
   - 메인 페이지(GitHub)는 ?op=list 로 경기 목록을 받아감
   ===================================================================== */
var GAME_FILE = 'shotchat_game.html';
// 멀티플레이-개발자모드(3김피디 전용 시험 방)는 이 파일을 먼저 찾고, 없으면 위 GAME_FILE 을 그대로 씀
var GAME_FILE_DEV = 'shotchat_game_dev.html';
// 3김피디 본인 확인: 비밀번호의 SHA-256 (원문은 코드에 두지 않음)
var PIN_HASH = { '2': '57fc39d20eb8fd0c128d8522979fef0e3e2fc90e5753258e01b640c4e948f6d1' };

function doGet(e) {
  var p = (e && e.parameter) || {};
  gFix_();   // v2.69 샷 고유번호 한 번 정리 (+예전 순번 개수)
  fin4Mig_();   // v2.89 진행 중인 4구 경기도 지금부터 새 4구 규칙 (한 번만)
  prizeMig_();   // v2.98 예전 우승 상금 1만원 → 5천원 (한 번만)
  // 메인 페이지·알림용 작은 요청들 (cb가 있으면 <script>로 받는 방식 — 다른 사이트에서도 막히지 않음)
  try { remind_(); } catch (e) {}   // v3.23 재알림 덤 확인 (5분에 한 번까지)
  var r = null, okWho = p.who === '0' || p.who === '1' || (p.who === '2' && p.k === PIN_HASH['2']);
  if (p.op === 'list') r = { ok: true, ver: 2, matches: listMatches_() };
  if (p.op === 'vapid') r = { ok: true, key: vapid_().pub };
  if (p.op === 'mine') r = { ok: true, next: shotGPeek_() + 1, matches: listMatches_().filter(function (m) { return !m.dev && m.winner == null && String(m.turn) === p.who; }) };   // next: 다음에 칠 샷의 고유번호 (v2.27)   // 개발자모드 시험 방은 '내 차례' 대상 아님
  if (p.op === 'sub') r = okWho ? subscribe_(+p.who, p.sub) : { ok: false, reason: 'who' };
  if (p.op === 'unsub') r = unsubscribe_(p.endpoint);
  if (p.op === 'delete') r = (p.who === '2' && p.k === PIN_HASH['2']) ? deleteMatch_(p.m, 2) : { ok: false, reason: 'who' };   // 삭제는 3김피디(비밀번호 확인)만
  if (p.op === 'rules') r = (p.who === '2' && p.k === PIN_HASH['2'] && p.m) ? post_({ type: 'rules', d: { id: 'r' + Date.now().toString(36), mid: p.m, t: Date.now(), rules: 2 } }) : { ok: false, reason: 'who' };   // 진행 중 경기에 2회차 규칙 적용 (3김피디만)
  if (p.op === 'prize') r = prizeAll_();   // v2.43 메인 화면 이름 버튼의 누적우승상금
  if (p.op === 'hofAll') r = hofAll_();   // v2.49 아카이브: 우승 기록 전체 (트로피·쿠폰)
  if (p.op === 'cpnCnt') r = cpnCnt_();
  if (p.op === 'cpnTrim') r = (p.who === '2' && p.k === PIN_HASH['2']) ? cpnTrim_(+(p.t || 2), String(p.kind || 'smi'), p.go === '1') : { ok: false, reason: 'who' };   // v3.81 3김피디만: 한 사람의 같은 종류 안 쓴 쿠폰을 1장씩만 남김 (go=1 없으면 미리보기)   // v3.74 쿠폰 종류별 개수 (10장 다 모았는지)
  if (p.op === 'memoSet') r = memoSet_(p);   // v3.13 아카이브: 캐릭터 말풍선 멘트 저장
  if (p.op === 'cpnAdd') r = okWho ? cpnAdd_(p) : { ok: false, reason: 'who' };   // v2.53 깻잎 위로 쿠폰 (컴터 1대1)
  if (p.op === 'vsShot') r = okWho ? vsShot_(p) : { ok: false, reason: 'who' };
  if (p.op === 'vsShotSolo') r = vsShot_(p, true);   // v4.11 독립판(TopBilliardsCPU) 김피디 연습 샷도 같은 vs_shots 탭에 (샷 기록만 받음, 쿠폰·전적 등은 안 받음)   // v2.91 컴터 1대1: 사람이 친 샷 기록 (컴터 샷 스타일 개선용 자료)
  if (p.op === 'tunes') r = { ok: true, tunes: tunesList_() };   // 당구엔진 시뮬레이터: 저장된 튜닝버전 목록
  if (p.op === 'tuneSave') r = tuneSave_(p);
  if (p.op === 'tuneDel') r = tuneDel_(p.id);
  if (p.op === 'shot') r = shotGet_(p.m, +p.n);   // 샷 분석기: 경기 하나의 샷 #n 기록 (배치·샷 설정·결과·댓글)
  if (p.op === 'vsGet') r = { ok: true, st: vsGet_(), full: vsFull_() };   // 컴터와 1대1 매치: 세 사람 현황 요약
  if (p.op === 'vsDel') r = (p.who === '2' && p.k === PIN_HASH['2'] && /^[012]$/.test(p.x || '')) ? (props_().deleteProperty('VS_' + p.x), props_().deleteProperty('VSF_' + p.x), { ok: true }) : { ok: false, reason: 'who' };   // 현황 한 줄 지우기 (김피디만)
  if (p.op === 'vsPut') r = okWho ? vsPut_(p.who, p.s) : { ok: false, reason: 'who' };
  if (p.op === 'testpush') r = okWho ? { ok: true, sent: pushTo_(+p.who) } : { ok: false, reason: 'who' };
  if (r) {
    var body = JSON.stringify(r);
    if (p.cb && /^[A-Za-z_$][\w$.]{0,40}$/.test(p.cb)) return ContentService.createTextOutput(p.cb + '(' + body + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  }
  // 같은 이름 파일이 여러 개면 가장 최근에 바뀐 파일을 씀 (새 버전을 올리기만 하면 됨)
  var dev = p.dev === '1' && p.who === '2' && p.k === PIN_HASH['2'];   // 개발자모드는 3김피디 비밀번호 확인된 경우만
  var pick = function (name) { var fs = DriveApp.getFilesByName(name), b = null; while (fs.hasNext()) { var f = fs.next(); if (!b || f.getLastUpdated() > b.getLastUpdated()) b = f; } return b; };
  var best = (dev && pick(GAME_FILE_DEV)) || pick(GAME_FILE);
  if (!best) return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:20px">게임 파일(' + GAME_FILE + ')이 내 드라이브에 없습니다. 파일을 드라이브에 올린 뒤 다시 열어 주세요.</p>');
  var html = best.getBlob().getDataAsString('UTF-8'), pre = {};
  // 메인 페이지에서 고른 사람(?who=0/1/2, 3김피디는 비밀번호 확인값 k 필요) · 경기(?m=경기ID) · 새 경기(?new=1)
  if (p.who === '0' || p.who === '1' || (p.who === '2' && p.k === PIN_HASH['2'])) pre.who = +p.who;
  if (p.m && /^[a-z0-9]{4,40}$/i.test(p.m)) pre.mid = p.m;
  if (p['new'] === '1') pre.isNew = true;
  if (dev) pre.dev = true;
  html = '<script>window.__BOOT=' + JSON.stringify(pre) + ';</script>' + html;
  return HtmlService.createHtmlOutput(html)
    .setTitle('탑 당구장 🟠')
    .setFaviconUrl('https://lampvava2-cell.github.io/SevenPokerClaude/icons/tab/o2_32.png')   // v3.92 탭 아이콘 = 그림자 제복 (멀티 창은 구글 틀 안이라 탭 글자 흐르기는 안 됨)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// 처음 한 번 실행: 권한 허용 + 기록 시트 만들기 + 게임 파일 확인 (편집기에서 'setup' 선택 후 ▶ 실행)
function setup() {
  var ss = ss_(), has = DriveApp.getFilesByName(GAME_FILE).hasNext(); try { vapid_(); Logger.log('알림 열쇠 준비됨'); } catch (e) { Logger.log('알림 열쇠를 만들지 못함 (알림 기능만 영향, 게임은 정상): ' + e); }
  try { UrlFetchApp.fetch('https://fcm.googleapis.com', { muteHttpExceptions: true }); } catch (e) {}   // 외부 연결 권한 허용용
  Logger.log('기록 시트 준비됨: ' + ss.getUrl());
  Logger.log(has ? '게임 파일 확인됨: ' + GAME_FILE : '게임 파일이 아직 없습니다: ' + GAME_FILE + ' 을 내 드라이브에 올려 주세요');
}

/* ----- 당구엔진 시뮬레이터: 튜닝버전 저장 ('tunes' 시트, 한 줄 = [id, JSON{name, by, t, memo, params}]) ----- */
function tuneSheet_() { var ss = ss_(), sh = ss.getSheetByName('tunes'); if (!sh) { sh = ss.insertSheet('tunes'); sh.appendRow(['id', 'data']); } return sh; }
function tunesList_() { var sh = tuneSheet_(), n = sh.getLastRow() - 1; if (n <= 0) return [];
  var rows = sh.getRange(2, 1, n, 2).getValues(), out = []; for (var i = 0; i < rows.length; i++) { if (!rows[i][0]) continue; try { var t = JSON.parse(rows[i][1]); t.id = String(rows[i][0]); out.push(t); } catch (e) {} }
  out.sort(function (a, b) { return (b.t || 0) - (a.t || 0); }); return out; }
function tuneSave_(p) {
  var who = +p.who; if (!(who === 0 || who === 1 || who === 2)) return { ok: false, reason: 'who' };
  var name = String(p.name || '').trim().slice(0, 40); if (!name) return { ok: false, reason: 'name' };
  var raw = String(p.params || '{}'); if (raw.length > 8000) return { ok: false, reason: 'too-big' };
  var src; try { src = JSON.parse(raw); } catch (e) { return { ok: false, reason: 'json' }; }
  var prm = {}, k; for (k in src) if (/^[A-Za-z][A-Za-z0-9.]{0,40}$/.test(k) && typeof src[k] === 'number' && isFinite(src[k])) prm[k] = src[k];
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { var id = 't' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), t = Date.now();
    tuneSheet_().appendRow([id, JSON.stringify({ name: name, by: who, t: t, memo: String(p.memo || '').slice(0, 200), params: prm })]); return { ok: true, id: id, t: t }; }
  finally { lock.releaseLock(); } }
function tuneDel_(id) { if (!id) return { ok: false, reason: 'id' }; var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { var sh = tuneSheet_(), n = sh.getLastRow() - 1; if (n <= 0) return { ok: false, reason: 'no' }; var ids = sh.getRange(2, 1, n, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) { sh.deleteRow(i + 2); return { ok: true }; } return { ok: false, reason: 'no' }; }
  finally { lock.releaseLock(); } }
function props_() { return PropertiesService.getScriptProperties(); }
// ---- 컴터와 1대1 매치 현황 (사람마다 요약 한 줄: 단계·경기수·승패·진행 중 점수·마지막 시각). 실제 기록은 각자 폰에 있고 여기엔 보여주기용 요약만 ----
// ----- 샷 분석기: 경기 m 의 n번째 샷(#n) 원본 기록 -----
function shotGet_(mid, n) {
  if (!/^[a-z0-9]{4,40}$/i.test(mid || '') || !(n >= 1)) return { ok: false, reason: 'arg' };
  var f = findMatch_(mid); if (!f || f.m.hidden) return { ok: false, reason: 'no-match' };
  var m = f.m, sh = ss_().getSheetByName('m_' + mid), last = sh ? sh.getLastRow() - 1 : 0; if (last <= 0) return { ok: false, reason: 'no-shot' };
  var rows = sh.getRange(2, 1, last, 4).getValues(), shot = null, cms = [], md = {}, ds = [];
  for (var i = 0; i < rows.length; i++) { var t = rows[i][2]; if (t !== 'shot' && t !== 'comment' && t !== 'match') continue; var d; try { d = JSON.parse(rows[i][3]); } catch (e) { continue; }
    if (t === 'match') { md = d; continue; } ds.push([t, d]); if (t === 'shot' && !shot && (d.g === n || (d.g == null && d.k === n - 1))) shot = d; }   // 샷 번호: 고유번호(g) 또는 예전 샷은 경기 안 순번
  if (shot) ds.forEach(function (x) { if (x[0] === 'comment' && x[1].k === shot.k) cms.push({ by: x[1].by, t: x[1].t, text: x[1].text }); });
  if (!shot) return { ok: false, reason: 'no-shot', shots: m.shots };
  return { ok: true, m: { id: m.id, name: m.name, mode: m.mode, created: m.created, players: (m.players || []).map(function (p) { return p && p.name; }), rules: m.rules || 1, cueAlt: !!(m.cueAlt || md.cueAlt), engine: md.engine || m.engine || '', shots: m.shots, gFirst: m.gFirst || 0, gLast: m.gLast || 0, winner: m.winner, dev: !!m.dev }, shot: shot, comments: cms };
}
function vsGet_() { var o = {}; ['0', '1', '2'].forEach(function (w) { var v = props_().getProperty('VS_' + w); if (v) { try { o[w] = JSON.parse(v); } catch (e) {} } }); return o; }
// 컴터와 1대1 매치 전체 기록(단계·전적·진행 중 경기 배치까지) — 기기가 바뀌어도 이어서 치게 (v1.96)
function vsFull_() { var o = {}; ['0', '1', '2'].forEach(function (w) { var v = props_().getProperty('VSF_' + w); if (v) { try { o[w] = JSON.parse(v); } catch (e) {} } }); return o; }
function vsPut_(who, raw) { raw = String(raw || ''); if (raw.length > 8500) return { ok: false, reason: 'big' }; var s; try { s = JSON.parse(raw); } catch (e) { return { ok: false, reason: 'json' }; } if (!s || typeof s !== 'object') return { ok: false, reason: 'json' };
  var n = function (x) { x = Math.floor(+x); return isFinite(x) && x >= 0 ? Math.min(x, 1e7) : 0; };
  var o = { level: Math.max(1, Math.min(10, n(s.level))), free: !!s.free, matchNo: n(s.matchNo), shotNo: n(s.shotNo), wins: n(s.wins), losses: n(s.losses), t: Math.min(Math.floor(+s.t) || 0, Date.now() + 864e5) || Date.now() };   // t 는 밀리초 시각 (1e7 제한 받지 않음)
  if (s.cur && s.cur.sc && !s.cur.winner) o.cur = { no: n(s.cur.no), level: Math.max(1, Math.min(10, n(s.cur.level))), h: n(s.cur.sc.h), c: n(s.cur.sc.c) };
  var old = props_().getProperty('VS_' + who); if (old) { try { if (JSON.parse(old).t > o.t) return { ok: true, older: true }; } catch (e) {} }   // 더 오래된 기록은 덮어쓰지 않음
  props_().setProperty('VS_' + who, JSON.stringify(o)); if (s.full) { s.t = o.t; delete s.full; props_().setProperty('VSF_' + who, JSON.stringify(s)); } return { ok: true, t: o.t }; }
function cache_() { return CacheService.getScriptCache(); }

function ss_() {
  var p = props_(), id = p.getProperty('SHEET_ID2'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('샷채팅당구 기록');
    var sh = ss.getSheets()[0]; sh.setName('matches'); sh.appendRow(['id', 'summary']);
    p.setProperty('SHEET_ID2', ss.getId());
  }
  return ss;
}

// ----- 경기 목록 -----
function listSheet_() { return ss_().getSheetByName('matches'); }
// 경기 목록은 캐시에 보관 → 메인 페이지가 기록 시트(경기가 쌓일수록 무거워짐)를 열지 않고 바로 받음.
// 경기가 바뀔 때(샷·초크·경기 생성·삭제)마다 캐시를 지우고, 다음 요청 때 한 번만 시트에서 다시 만듦
function listMatches_() {
  var c = cache_(), hit = c.get('LIST'); if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var out = listFromSheet_(), s = JSON.stringify(out); if (s.length < 90000) c.put('LIST', s, 1800);
  return out;
}
function listFromSheet_() {
  var sh = listSheet_(), n = sh.getLastRow() - 1; if (n <= 0) return [];
  var rows = sh.getRange(2, 1, n, 2).getValues(), out = [];
  var lk = null; for (var j = 0; j < rows.length; j++) if (rows[j][0] && rows[j][1].indexOf('"f2"') < 0) { lk = LockService.getScriptLock(); if (!lk.tryLock(5000)) lk = null; break; }   // v0.78 소급이 안 된 경기가 있으면 한 번 보정
  for (var i = 0; i < rows.length; i++) { if (rows[i][0]) { var m = JSON.parse(rows[i][1]); if (lk && !m.f2) { try { fix2_({ row: i + 2, m: m }); } catch (e) {} } if (m.hidden) continue; delete m.last; out.push(m); } }
  if (lk) lk.releaseLock();   // 삭제(숨김)한 경기는 목록에서 뺌
  out.sort(function (a, b) { return (b.lastT || 0) - (a.lastT || 0); });
  return out;
}
function findMatch_(mid) {
  var c = cache_(), r = c.get('R_' + mid), sh = listSheet_();
  if (r) { var v = sh.getRange(+r, 1, 1, 2).getValues()[0]; if (v[0] === mid) return { row: +r, m: JSON.parse(v[1]) }; }
  var n = sh.getLastRow() - 1; if (n <= 0) return null;
  var ids = sh.getRange(2, 1, n, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === mid) { c.put('R_' + mid, String(i + 2), 21600); return { row: i + 2, m: JSON.parse(sh.getRange(i + 2, 2).getValue()) }; }
  return null;
}
// 경기 삭제 (3김피디만): 시트에서 완전히 지움 — matches 탭의 그 줄 + 그 경기 기록 탭(m_경기ID). 되살릴 수 없음
function deleteMatch_(mid, who) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { var f = findMatch_(mid); if (!f) return { ok: false, reason: 'no-match' };
    listSheet_().deleteRow(f.row);
    var ss = ss_(), sh = ss.getSheetByName('m_' + mid); if (sh) ss.deleteSheet(sh);
    var c = cache_(); c.put('DEL_' + mid, '1', 21600); c.remove('R_' + mid); c.remove('L_' + mid); c.remove('LIST');
    return { ok: true }; }
  finally { lock.releaseLock(); }
}
function saveMatch_(f) { listSheet_().getRange(f.row, 1, 1, 2).setValues([[f.m.id, JSON.stringify(f.m)]]); var c = cache_(); c.put('L_' + f.m.id, String(f.m.last), 21600); c.remove('LIST'); }

// ----- v2.69 샷 고유번호 정리 (한 번만): v2.16 에서 카운터가 0부터 시작해 예전 순번 #1~#137 과 겹쳤음
//   → 고유번호(g)가 있는 모든 샷·경기 기록(gFirst/gLast/lastShot)·카운터(SHOT_G)에 '고유번호 없는 예전 샷 개수'를 더해 #138 부터 이어지게
function gFix_() { var P = props_(); if (P.getProperty('GFIX1')) return; var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try { if (P.getProperty('GFIX1')) return;
    var ss = ss_(), sh = listSheet_(), n = sh.getLastRow() - 1, rows = n > 0 ? sh.getRange(2, 1, n, 2).getValues() : [], old = 0, todo = [];
    for (var i = 0; i < rows.length; i++) { if (!rows[i][0]) continue; var m = JSON.parse(rows[i][1]); if (m.dev) continue;
      var es = ss.getSheetByName('m_' + m.id); if (!es) continue; var L = es.getLastRow() - 1; if (L <= 0) continue;
      var ev = es.getRange(2, 3, L, 2).getValues(), fix = [];
      for (var j = 0; j < ev.length; j++) if (ev[j][0] === 'shot') { var d = JSON.parse(ev[j][1]); if (d.g == null) { if (!m.hidden) old++; } else fix.push([j, d]); }
      todo.push({ row: i + 2, m: m, es: es, ev: ev, fix: fix }); }
    if (old > 0) { todo.forEach(function (t) {
        if (t.fix.length) { t.fix.forEach(function (x) { x[1].g += old; t.es.getRange(x[0] + 2, 4, 1, 1).setValues([[JSON.stringify(x[1])]]); }); }
        var m = t.m, ch = false; if (m.gFirst) { m.gFirst += old; ch = true; } if (m.gLast) { m.gLast += old; ch = true; if (m.lastShot && m.lastShot.no === m.gLast - old) m.lastShot.no = m.gLast; }
        if (ch) sh.getRange(t.row, 2, 1, 1).setValues([[JSON.stringify(m)]]); });
      var g = +P.getProperty('SHOT_G'); if (g >= 0) P.setProperty('SHOT_G', String(g + old)); }
    P.setProperty('GFIX1', String(old)); cache_().remove('LIST');
  } finally { lock.releaseLock(); } }
// ----- v2.89 진행 중인 4구 경기(끝나지 않은 것)도 지금부터 새 4구 규칙(감점 0점 아래·마무리 3쿠션 3회) — 한 번만
//   경기 기록 맨 뒤에 'fin4' 한 줄을 붙이고 m.fin4 = 1 → 화면도 그 줄부터 새 규칙 (지난 샷·점수는 그대로)
// v2.98 우승 상금 소급: hof 탭 '상품' 칸에 '1만원'이 들어간 예전 줄을 5천원으로 (한 번만, PRZMIG). 트로피(회차·우승자)는 그대로
function prizeMig_() { var P = props_(); if (P.getProperty('PRZMIG')) return; var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try { if (P.getProperty('PRZMIG')) return; var sh = ss_().getSheetByName('hof'), done = 0;
    if (sh) { var n = sh.getLastRow() - 1, rows = n > 0 ? sh.getRange(2, 9, n, 1).getValues() : [];
      for (var i = 0; i < rows.length; i++) { var v = String(rows[i][0] || ''); if (/1\s*만\s*원/.test(v)) { sh.getRange(i + 2, 9, 1, 1).setValues([[v.replace(/1\s*만\s*원/g, '5천원')]]); done++; } else if (rows[i][0] === 10000) { sh.getRange(i + 2, 9, 1, 1).setValues([[5000]]); done++; } } }
    P.setProperty('PRZMIG', String(done));
  } finally { lock.releaseLock(); } }
function fin4Mig_() { var P = props_(); if (P.getProperty('FIN4MIG')) return; var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try { if (P.getProperty('FIN4MIG')) return;
    var ss = ss_(), sh = listSheet_(), n = sh.getLastRow() - 1, rows = n > 0 ? sh.getRange(2, 1, n, 2).getValues() : [], done = 0;
    for (var i = 0; i < rows.length; i++) { if (!rows[i][0]) continue; var m = JSON.parse(rows[i][1]); if (m.mode !== 'four' || m.fin4 || m.winner != null || m.hidden) continue;
      var es = ss.getSheetByName('m_' + m.id); if (!es) continue; var seq = (m.last || 0) + 1, t = Date.now();
      es.getRange(seq + 1, 1, 1, 4).setValues([[seq, new Date(), 'fin4', JSON.stringify({ id: 'f4' + m.id, mid: m.id, t: t })]]);
      m.fin4 = 1; m.last = seq; m.lastT = t; sh.getRange(i + 2, 2, 1, 1).setValues([[JSON.stringify(m)]]); cache_().put('L_' + m.id, String(seq), 21600); done++; }
    P.setProperty('FIN4MIG', String(done)); cache_().remove('LIST');
  } finally { lock.releaseLock(); } }
// ----- 샷 고유번호 (v2.16): 어느 멀티 경기에서 치든 직전 샷 다음 번호 (경기 안에서는 7, 9, 24 처럼 띄엄띄엄일 수 있음)
// 처음 쓸 때는 지금까지 경기들의 가장 큰 샷 수 다음부터 (예전 샷들은 경기 안 순번 #1, #2 … 그대로). 개발자모드 시험 방은 경기 안 순번
function shotG_() { var P = props_(), g = +P.getProperty('SHOT_G');
  if (!(g >= 0)) { g = 0; listFromSheet_().forEach(function (m) { if (!m.dev) g = Math.max(g, m.gLast || 0, m.shots || 0); }); }
  g++; P.setProperty('SHOT_G', String(g)); return g; }
// 지금까지 매겨진 마지막 샷 고유번호 (올리지 않고 보기만) — '내 차례' 알림에 '다음 샷 #n' 표시용
function shotGPeek_() { var g = +props_().getProperty('SHOT_G'); if (g >= 0) return g; g = 0; listFromSheet_().forEach(function (m) { if (!m.dev) g = Math.max(g, m.gLast || 0, m.shots || 0); }); return g; }
// ----- 우승 기록 (나중에 'Hall of fame' 목록으로 보여 줄 데이터) -----
// 'hof' 탭: 경기가 끝날 때마다 한 줄. 회차는 종목(3쿠션/4구)별로 1부터. 개발자모드 시험 방은 안 남김.
// 탭이 처음 생길 때, 이미 끝나 있던 경기들도 끝난 순서대로 먼저 채워 넣음 (잘못 들어간 줄은 시트에서 지우면 됨)
var HOF_PRIZE = '청년회 모임 비용 엔분의 일에서 5천원 공제 쿠폰';   // v2.44 1만원 → 5천원 · v2.98 이미 hof 탭에 남은 1만원 기록도 5천원으로 (prizeMig_, 한 번만)
function hofDays_(a, b) { var f = function (t) { return Utilities.formatDate(new Date(t), 'Asia/Seoul', 'yyyy-MM-dd'); }, d = function (s) { var x = s.split('-'); return Date.UTC(+x[0], +x[1] - 1, +x[2]); };
  return Math.round((d(f(b)) - d(f(a))) / 864e5) + 1; }   // 시작한 날과 끝난 날을 모두 셈 (같은 날이면 1일)
function hofRow_(m, no, end) { var w = m.players[m.winner] || {}; return [no, m.id, m.mode, m.name || '', w.name || '', new Date(m.created), new Date(end), hofDays_(m.created, end), HOF_PRIZE, new Date()]; }
function hofSheet_(skip) { var ss = ss_(), sh = ss.getSheetByName('hof'); if (sh) return sh;
  sh = ss.insertSheet('hof'); sh.appendRow(['회차', '경기ID', '종목', '경기 이름', '우승', '시작', '종료', '기간(일)', '상품', '기록한 때']);
  var old = listFromSheet_().filter(function (m) { return !m.dev && m.winner != null && m.id !== skip; }).sort(function (a, b) { return (a.lastT || 0) - (b.lastT || 0); }), cnt = {};
  old.forEach(function (m) { cnt[m.mode] = (cnt[m.mode] || 0) + 1; sh.appendRow(hofRow_(m, cnt[m.mode], m.lastT || m.created)); });
  return sh; }
function hofAdd_(m, end) { if (m.dev || m.winner == null) return; var sh = hofSheet_(m.id), n = sh.getLastRow() - 1, rows = n > 0 ? sh.getRange(2, 1, n, 3).getValues() : [], no = 1;
  for (var i = 0; i < rows.length; i++) { if (rows[i][1] === m.id) return; if (rows[i][2] === m.mode) no++; }
  sh.appendRow(hofRow_(m, no, end)); m.hof = no; }
// 누적 우승 상금: hof 탭의 '우승'·'상품' 칸으로 사람별 합계 (상품 글에서 "1만원"·"5000원" 같은 금액을 읽음. 숫자만 적어도 됨)
// 상품을 쓰거나 바꾸면 hof 탭의 그 줄 '상품' 칸을 고치면 바로 반영 (예: 0 또는 "사용함")
function won_(v) { if (typeof v === 'number') return v; var s = String(v || ''), m = s.match(/(?:([\d.]+)\s*만)?\s*(?:([\d.]+)\s*천)?\s*원/);   // 1만원 · 5천원 · 1만5천원 · 5000원
  if (m && (m[1] || m[2])) return Math.round((+m[1] || 0) * 10000 + (+m[2] || 0) * 1000);
  m = s.match(/([\d,]+)\s*원/); return m ? +m[1].replace(/,/g, '') : 0; }
function prizeAll_() { var sh = ss_().getSheetByName('hof'), out = {}; if (!sh) return { ok: true, prize: out }; var n = sh.getLastRow() - 1; if (n <= 0) return { ok: true, prize: out };
  sh.getRange(2, 5, n, 5).getValues().forEach(function (r) { var w = String(r[0] || '').trim(); if (w) out[w] = (out[w] || 0) + won_(r[4]); });
  return { ok: true, prize: out }; }
// v2.49 아카이브: hof 탭 전체 (회차·종목·경기 이름·우승·시작·종료·기간·상품, 상품 금액은 won 으로)
// v2.53 위로 쿠폰: 'coupons' 탭에 한 줄씩 (같은 id는 한 번만). 상태 칸을 '사용함'으로 고치면 아카이브에서 사용 완료 도장
var CPN_NAME = { kkae: '깻잎쿠폰', hak: '핥았다 쿠폰', smi: '스미마셍 쿠폰' };   // v3.43 스미마셍 쿠폰: 나무틀 위 소품을 수구가 건드리고 득점 (같은 소품 10장 = 청년회 5천원 공제)
var SMI_ITEM = { coffee: '커피', tea: '녹차', pack: '담배곽', cig: '담배', jjajang: '짜장면', tang: '탕수육' };   // v2.96 핥았다 쿠폰: 득점 샷에서 2적구 두께 0.2mm 이하   // v2.94 이름 바꿈 (예전 줄은 '청년회 모임에서 깻잎 무제한 드세요, 쿠폰')
// v2.91 컴터 1대1 사람 샷 기록 — 'vs_shots' 탭에 한 줄씩 (게임 화면에는 안 쓰임, 나중에 컴터 샷 스타일 개선 자료). 마지막 칸 '기록'에 배치·샷 설정·결과 전체 JSON
function vsShotSheet_() { var ss = ss_(), sh = ss.getSheetByName('vs_shots'); if (!sh) { sh = ss.insertSheet('vs_shots'); sh.appendRow(['ID', '시각', '사람', '단계', '경기', '샷번호', '회차', '성공', '점수', '샷이름', '세기V', '당점a', '당점b', '기울기', '스트로크', '기록(JSON)']); } return sh; }
function vsShot_(p, solo) { var raw = String(p.d || ''); if (raw.length > 6000) return { ok: false, reason: 'bad' }; var d; try { d = JSON.parse(raw); } catch (e) { return { ok: false, reason: 'bad' }; }
  if (solo && d && d.id) { d.who = 2; d.src = 'solo'; d.id = 'S' + String(d.id).slice(0, 58); raw = JSON.stringify(d); p = { who: '2' }; }   // 독립판 = 김피디 한 사람
  var who = +p.who, id = String((d && d.id) || '').slice(0, 60); if (!d || !id || !d.shot || +d.who !== who) return { ok: false, reason: 'bad' };
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try { var sh = vsShotSheet_(), n = sh.getLastRow() - 1, k = Math.min(n, 500), ids = k > 0 ? sh.getRange(n - k + 2, 1, k, 1).getValues() : [];
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return { ok: true, dup: true };
    var s1 = d.shot, rs = d.res || {};
    sh.appendRow([id, new Date(+d.t || Date.now()), ['이디렉', '박도령', '김피디'][who] + (solo ? ' (독립판)' : ''), +d.lv || '', +d.mn || '', +d.sn || '', +d.ch || '', rs.ok ? 'O' : 'X', +rs.pts || 0, String(rs.name || '').slice(0, 40), +s1.V || 0, +s1.a || 0, +s1.b || 0, Math.round((+s1.elev || 0) * 1800 / Math.PI) / 10, String(s1.stroke || '').slice(0, 20), raw]);
    return { ok: true }; }
  finally { lk.releaseLock(); } }
function cpnSheet_() { var ss = ss_(), sh = ss.getSheetByName('coupons'); if (!sh) { sh = ss.insertSheet('coupons'); sh.appendRow(['ID', '발행', '받은 사람', '쿠폰', '사유', '어디서', '차이(mm)', '상태']); } return sh; }
function cpnAdd_(p) { var who = +p.who, kind = String(p.kind || ''), id = String(p.id || '').slice(0, 80), gap = Math.round((+p.gap || 0) * 1000) / 1000;
  if (!(who >= 0 && who <= 2) || !CPN_NAME[kind] || !id || !(gap >= 0 && gap <= 0.3)) return { ok: false, reason: 'bad' };
  var item = String(p.item || ''); if (kind === 'smi' && !SMI_ITEM[item]) return { ok: false, reason: 'bad' };
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try { var sh = cpnSheet_(), n = sh.getLastRow() - 1, ids = n > 0 ? sh.getRange(2, 1, n, 1).getValues() : [];
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return { ok: true, dup: true };
    var nm = kind === 'smi' ? CPN_NAME.smi + ' · ' + SMI_ITEM[item] : CPN_NAME[kind], c = cpnCnt_().cnt[who] || {}; if ((c[nm] || 0) >= CPN_MAX) return { ok: true, full: true };   // v3.74 같은 종류 10장(아직 안 쓴 것)이면 더 안 줌
    sh.appendRow([id, new Date(), ['이디렉', '박도령', '김피디'][who], kind === 'smi' ? CPN_NAME.smi + ' · ' + SMI_ITEM[item] : CPN_NAME[kind], kind === 'smi' ? SMI_ITEM[item] + ' 건드리고 득점' : kind === 'hak' ? '2적구를 두께 ' + gap.toFixed(3) + 'mm로 핥아 득점' : '2적구와 ' + gap.toFixed(3) + 'mm 차이로 득점실패', String(p.where || '').slice(0, 80), gap, '']); return { ok: true }; }
  finally { lk.releaseLock(); } }
// v3.74 쿠폰은 같은 종류 10장까지: 사람별·종류별 아직 안 쓴 쿠폰 수 { cnt: { 0: { '깻잎쿠폰': 3, '스미마셍 쿠폰 · 담배': 10 }, ... } }
var CPN_MAX = 10;
// v3.81 쿠폰 개수 맞추기: t번 사람의 kind 쿠폰 중 안 쓴 것을 이름(소품)별로 가장 먼저 받은 1장만 남기고 나머지 줄은 지움. go=false 면 지울 개수만 알려 줌
function cpnTrim_(t, kind, go) { var nm = ['이디렉', '박도령', '김피디'][t], pre = kind === 'smi' ? CPN_NAME.smi + ' · ' : CPN_NAME[kind]; if (!nm || !pre) return { ok: false, reason: 'arg' };
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try { var sh = cpnSheet_(), n = sh.getLastRow() - 1; if (n <= 0) return { ok: true, del: 0 }; var v = sh.getRange(2, 1, n, 8).getValues(), seen = {}, rows = [], keep = {};
    for (var i = 0; i < v.length; i++) { var w = String(v[i][2] || '').trim(), name = String(v[i][3] || ''); if (w !== nm || name.indexOf(pre) !== 0 || /사용/.test(String(v[i][7] || ''))) continue;
      if (seen[name]) rows.push(i + 2); else { seen[name] = 1; keep[name] = 1; } }
    var cnt = {}; rows.forEach(function (r) { var k = String(v[r - 2][3]); cnt[k] = (cnt[k] || 0) + 1; });
    if (go) for (var j = rows.length - 1; j >= 0; j--) sh.deleteRow(rows[j]);
    return { ok: true, go: !!go, del: rows.length, byName: cnt, kept: Object.keys(keep) }; }
  finally { lk.releaseLock(); } }
function cpnCnt_() { var o = { 0: {}, 1: {}, 2: {} }, nm = ['이디렉', '박도령', '김피디'];
  cpnAll_().forEach(function (c) { var w = nm.indexOf(c.winner); if (w < 0 || c.used) return; o[w][c.name] = (o[w][c.name] || 0) + 1; }); return { ok: true, max: CPN_MAX, cnt: o }; }
function cpnAll_() { var sh = ss_().getSheetByName('coupons'); if (!sh) return []; var n = sh.getLastRow() - 1; if (n <= 0) return [];
  return sh.getRange(2, 1, n, 8).getValues().filter(function (r) { return String(r[2] || '').trim(); }).map(function (r) {
    return { id: String(r[0]), t: r[1] instanceof Date ? r[1].getTime() : +r[1] || 0, winner: String(r[2]).trim(), name: String(r[3] || ''), why: String(r[4] || ''), where: String(r[5] || ''), gap: +r[6] || 0, used: /사용/.test(String(r[7] || '')) }; }); }
function hofAll_() { var sh = ss_().getSheetByName('hof'); if (!sh) return { ok: true, hof: [], cpn: cpnAll_(), memo: memoAll_() }; var n = sh.getLastRow() - 1; if (n <= 0) return { ok: true, hof: [], cpn: cpnAll_(), memo: memoAll_() };
  var t = function (v) { return v instanceof Date ? v.getTime() : +v || 0; };
  return { ok: true, hof: sh.getRange(2, 1, n, 9).getValues().filter(function (r) { return String(r[4] || '').trim(); }).map(function (r) {
    return { no: +r[0], mid: String(r[1] || ''), mode: r[2], name: String(r[3] || ''), winner: String(r[4]).trim(), start: t(r[5]), end: t(r[6]), days: +r[7] || 0, prize: String(r[8] || ''), won: won_(r[8]) }; }), cpn: cpnAll_(), memo: memoAll_() }; }
// v3.13 아카이브 말풍선: 세 사람 캐릭터마다 한마디 (누구나 고쳐 쓸 수 있고, 마지막으로 쓴 사람·시각을 같이 남김)
// v3.82 말풍선은 캐릭터마다 · 쓴 사람마다 하나씩: MEMO_x_w (x = 캐릭터, w = 쓴 사람). 예전 MEMO_x 한 개는 그 쓴 사람(모르면 3김피디) 것으로 보여 줌
function memoAll_() { var o = {}, pr = props_(); ['0', '1', '2'].forEach(function (x) { var m = {}, v = pr.getProperty('MEMO_' + x);
    if (v) try { var a = JSON.parse(v); m[a.by >= 0 && a.by <= 2 ? a.by : 2] = a; } catch (e) {}
    ['0', '1', '2'].forEach(function (w) { var u = pr.getProperty('MEMO_' + x + '_' + w); if (u) try { m[w] = JSON.parse(u); } catch (e) {} }); if (Object.keys(m).length) o[x] = m; }); return o; }
function memoSet_(p) { if (!/^[012]$/.test(p.x || '') || !/^[012]$/.test(p.who || '')) return { ok: false, reason: 'bad' }; if (p.who === '2' && p.k !== PIN_HASH['2']) return { ok: false, reason: 'who' };
  var t = String(p.t || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 80), w = +p.who, pr = props_(), old = pr.getProperty('MEMO_' + p.x);
  if (old) try { var a = JSON.parse(old), ob = a.by >= 0 && a.by <= 2 ? a.by : 2; if (!pr.getProperty('MEMO_' + p.x + '_' + ob)) pr.setProperty('MEMO_' + p.x + '_' + ob, old); pr.deleteProperty('MEMO_' + p.x); } catch (e) {}   // 예전 한 개짜리 → 쓴 사람 칸으로 옮김
  if (!t) pr.deleteProperty('MEMO_' + p.x + '_' + w); else pr.setProperty('MEMO_' + p.x + '_' + w, JSON.stringify({ t: t, by: w, at: Date.now() }));
  return { ok: true, memo: memoAll_() }; }
function hofGet_(mid) { var sh = ss_().getSheetByName('hof'); if (!sh || !mid) return { ok: true, hof: null }; var n = sh.getLastRow() - 1; if (n <= 0) return { ok: true, hof: null };
  var rows = sh.getRange(2, 1, n, 9).getValues();
  for (var i = 0; i < rows.length; i++) if (rows[i][1] === mid) { var r = rows[i], t = function (v) { return v instanceof Date ? v.getTime() : +v || 0; };
    return { ok: true, hof: { no: +r[0], mode: r[2], name: r[3], winner: r[4], start: t(r[5]), end: t(r[6]), days: +r[7], prize: r[8] } }; }
  return { ok: true, hof: null }; }

// ----- 화면(게임)에서 부르는 단 하나의 입구 -----
function api(req) {
  gFix_(); fin4Mig_(); prizeMig_(); try { remind_(); } catch (e) {}
  if (req.op === 'list') return { matches: listMatches_() };
  if (req.op === 'sync') return sync_(req);
  if (req.op === 'post') return post_(req);
  if (req.op === 'hof') return hofGet_(req.mid);
  if (req.op === 'prize') return prizeAll_();
  if (req.op === 'cpnAdd') return cpnAdd_(req);   // v2.53 깻잎 위로 쿠폰 (멀티)
  if (req.op === 'cpnCnt') return cpnCnt_();   // v3.74
  return { ok: false, reason: 'op' };
}

// 접속 상태: 각 폰이 sync 때마다 '나는 지금 어디서 뭐 하는 중'을 알려 줌 (캐시에만 둠, 시트 안 씀)
function presence_(c, mid, me) {
  var now = Date.now();
  if (me && (me.who === 0 || me.who === 1 || me.who === 2) && typeof me.s === 'string') c.put('P_' + mid + '_' + me.who, JSON.stringify({ s: me.s.slice(0, 40), t: now }), 21600);
  var all = c.getAll(['P_' + mid + '_0', 'P_' + mid + '_1', 'P_' + mid + '_2']), out = {};
  for (var i = 0; i < 3; i++) { var v = all['P_' + mid + '_' + i]; if (v) out[i] = JSON.parse(v); }
  return { now: now, who: out };
}

function sync_(req) {
  var mid = req.mid; if (!mid) return { ok: false, reason: 'no-match' };
  var c = cache_(), pres = presence_(c, mid, req.pres), last = c.get('L_' + mid);
  if (c.get('DEL_' + mid)) return { mid: mid, last: 0, events: [], pres: pres, deleted: true };
  if (last == null) { var f = findMatch_(mid); if (!f) return { ok: false, reason: 'no-match' }; if (f.m.hidden) return { mid: mid, last: 0, events: [], pres: pres, deleted: true }; last = f.m.last; c.put('L_' + mid, String(last), 21600); }
  if (!c.get('F2_' + mid) || !c.get('CZ_' + mid)) { var lk = LockService.getScriptLock(); if (lk.tryLock(5000)) { try { var f2 = findMatch_(mid); fix2_(f2); if (cz_(f2)) last = f2.m.last; c.put('F2_' + mid, '1', 21600); c.put('CZ_' + mid, '1', 21600); } finally { lk.releaseLock(); } } }   // v0.78 소급 · v0.91 이용권 0장 (경기마다 한 번)
  last = +last; var from = +req.since || 0;
  if (from >= last) return { mid: mid, last: last, events: [], pres: pres };   // 새 줄 없음: 시트를 읽지 않음
  var rows = ss_().getSheetByName('m_' + mid).getRange(from + 2, 1, last - from, 4).getValues(), out = [];
  for (var i = 0; i < rows.length; i++) { var seq = +rows[i][0]; if (seq > from) out.push({ seq: seq, type: rows[i][2], d: JSON.parse(rows[i][3]) }); }
  return { mid: mid, last: last, events: out, pres: pres };
}

// 초크바르기 (게임 화면 match_app.js 의 chalkUse/chalkShot/chalkTurnEnd 와 똑같이)
// 모두 초크 1개로 시작(예전 경기는 이 코드가 올라간 시점부터 1개씩). 한 턴에 3점 낼 때마다 +1개.
// 1회차일 때만 사용 → 그 턴 동안 득점 ×1.5(2회차 득점도 ×1.5), 초크 턴 득점 누적 2번마다 다방커피 이용권 1장(다른 초크 턴끼리도 합산). 2회차까지 실패하면 효과 끝
function chalkInit_(m) { if (!m.chalks) m.chalks = [1, 1, 1]; if (!m.cups) m.cups = [0, 0, 0]; if (m.boost === undefined) m.boost = null; m.tp = m.tp || 0; m.ta = m.ta || 0; }
function isOrder_(o) { return Object.prototype.toString.call(o) === '[object Array]' && o.length === 3 && o.indexOf(0) >= 0 && o.indexOf(1) >= 0 && o.indexOf(2) >= 0; }
// 다음 차례: 혼자 방은 같은 사람, 순서(order)가 있으면 그 순서, 예전 경기는 1→2→3
function nextTurn_(m) { if (m.solo != null) return m.solo; var o = isOrder_(m.order) ? m.order : [0, 1, 2]; return o[(o.indexOf(m.turn) + 1) % 3]; }
function chalkUse_(m, d) { chalkInit_(m); if (m.winner != null) return 'over'; if (d.by !== m.turn) return 'turn'; if ((m.chance || 1) !== 1) return 'chance2';
  if (m.boost != null) return 'already'; if (d.ex && m.tea && m.tea.by === d.by) return 'tea'; if (d.ex && m.mode === 'four') return 'four';   // v1.10: 4구는 초크 없음   // v1.09(ex): 다방커피 마신 샷엔 초크 불가
  if (d.k !== m.shots) return 'stale'; if (m.chalks[d.by] < 1) return 'none'; m.chalks[d.by]--; m.boost = d.by; m.bh = 0; return null; }
function chalkShot_(m, d) { chalkInit_(m); var by = d.by, ok = d.sum && d.sum.kind === 'ok', pts = (d.sum && d.sum.pts) || 0;
  if (ok && m.boost === by) pts = pts * 1.5;   // 초크 턴은 ×1.5 (2회차 포함) / 2회차 득점도 1회차와 같은 점수 (v0.78: 예전 기록까지 소급 — fix2_)
  var tk = m.tea && m.tea.by === by ? m.tea.kind : null, tp2 = tk && m.tea.p2, bonOk = !(m.teaBon && m.teaBon[by]), base = (d.sum && d.sum.pts) || 0, nobon = false;
  // v1.49: p2 주문의 점수 혜택은 한 경기에 1번만 (teaBon[by]) — 받은 뒤엔 특수기능만 쓰고 점수는 일반 배점
  if (ok && tp2) { if (!bonOk) nobon = true; else if (tk !== 'ginseng' || base >= 2) { if (!m.teaBon) m.teaBon = [0, 0, 0]; m.teaBon[by] = 1; } }
  if (ok && tk && tk !== 'ginseng' && !nobon) pts = m.tea.p2 ? (tk === 'orbit' ? 5 : m.tea.p3 && tk === 'cassia' ? 4 : pts * 2) : pts * 3;   // v1.66(p3): 결명자차 일괄 4점   // v1.46(p2): 결명자차 ×2 · 둥글레차 일괄 5점 / p2 없는 예전 주문은 ×3
  if (tk && !(d.g2 && tk === 'ginseng' && !ok && (m.rules || 1) >= 2 && (m.chance || 1) === 1)) m.tea = null;   // 다방커피 효과는 1샷만 — v1.11(g2): 인삼즙은 1회차 실패면 2회차까지 유지
  m.scores[by] = m.fin4 ? m.scores[by] + pts : Math.max(0, m.scores[by] + pts);   // v2.88 새 4구: 0점에서 감점이면 −1 (채울 알이 목표+1개)
  // 인삼즙: 2·3점짜리 샷(기본 점수 2 이상)으로 득점하면 나 +6, 나머지 두 사람 −3씩 (0점 아래로는 안 감, 나는 그래도 6점)
  if (ok && tk === 'ginseng' && !nobon && ((d.sum && d.sum.pts) || 0) >= 2) { m.scores[by] += 6; for (var gi = 0; gi < 3; gi++) if (gi !== by) m.scores[gi] = Math.max(0, m.scores[gi] - 3); }
  if (ok && m.boost === by) { var c; if (d.cc) { if (!m.bc) m.bc = [0, 0, 0]; c = ++m.bc[by]; } else c = m.bh = (m.bh || 0) + 1; if (c % 2 === 0) m.cups[by]++; }   // 초크 턴 득점 2번마다 이용권 1장 — cc(v0.85~)는 그 사람 초크 턴 득점을 턴 넘어서 누적, 예전 기록은 턴마다
  if (d.cv && pts > 0 && !(d.tn && tk)) { m.tp += pts; while (m.tp >= 3 * (m.ta + 1)) { m.ta++; m.chalks[by]++; } } }   // v1.09(tn): 다방커피 샷 점수는 초크 충전에 안 셈
// v0.78 소급: 예전에 2회차 득점을 ½로 더했던 경기는 기록을 처음부터 훑어 빠진 ½만큼 점수에 더해 줌 (경기마다 한 번, m.f2 표시)
function fix2_(f) {
  if (!f || f.m.f2) return false; var m = f.m, sh = ss_().getSheetByName('m_' + m.id), add = [0, 0, 0];
  if (sh && m.last > 0) {
    var rows = sh.getRange(2, 1, m.last, 4).getValues(), two = false, chance = 1, boost = null;
    for (var i = 0; i < rows.length; i++) { var t = rows[i][2], d; try { d = JSON.parse(rows[i][3]); } catch (e) { continue; }
      if (t === 'match') { two = (d.rules || 1) >= 2; chance = 1; }
      else if (t === 'rules') { two = true; chance = 1; }
      else if (t === 'chalk') boost = d.by;
      else if (t === 'shot') { var ok = d.sum && d.sum.kind === 'ok', ch = d.chance || chance;
        if (ok && two && ch === 2 && boost !== d.by && !d.full2 && d.by >= 0 && d.by <= 2) add[d.by] += ((d.sum && d.sum.pts) || 0) / 2;
        if (!ok) { if (two && ch === 1) chance = 2; else { chance = 1; boost = null; } } else chance = 1; } }
  }
  for (var k = 0; k < 3; k++) if (add[k]) { m.scores[k] += add[k]; if (m.winner == null && m.players[k] && m.scores[k] >= m.players[k].target) m.winner = k; }
  m.f2 = 1; saveMatch_(f); return true;
}
// v2.86 4구 마무리 3쿠션 (match_app.js fin4Step 과 똑같이): 목표 점수에 닿으면 남은 마무리 3회 → 마무리 득점(sum.fin)마다 −1 → 0 이면 승리
function fin4Step_(m, by, sum) { if (!(m.mode === 'four' && m.fin4)) return m.scores[by] >= m.players[by].target;
  m.fl = m.fl || [null, null, null];
  if (m.fl[by] != null) { if (sum && sum.fin && m.fl[by] > 0) m.fl[by]--; return m.fl[by] <= 0; }
  if (m.scores[by] >= m.players[by].target) m.fl[by] = 3; return false; }
function chalkTurnEnd_(m) { chalkInit_(m); m.boost = null; m.tp = 0; m.ta = 0; m.bh = 0; }
// 다방커피 주문 (게임 화면 match_app.js 의 teaUse 와 똑같이): 내 차례 · 이용권 1장 → 다음 1샷에 효과 (결명자차 cassia / 둥글레차 orbit / 인삼즙 ginseng). 한 번에 하나만
var TEA_LOCK_ = true;   // v1.13: 다방커피 주문 잠금 (이용권 적립은 그대로). 열 때는 false + 게임 화면 TEA_LOCK 도 false
function teaUse_(m, d) { chalkInit_(m); if (TEA_LOCK_) return 'locked'; if (m.winner != null) return 'over'; if (d.by !== m.turn) return 'turn'; if (m.tea) return 'already';
  if (d.ex && m.boost === d.by) return 'chalk'; if (m.mode === 'four') return 'four'; if ((d.c1 || (d.g2 && d.kind === 'ginseng')) && (m.chance || 1) !== 1) return 'chance2';   // v1.12(c1): 다방커피는 1회차에만 주문 (실패하면 해제 → 2회차 일반 모드). g2는 잠깐 있던 v1.11 기록용   // v1.10: 4구는 다방커피 없음   // v1.09: 초크 모드엔 다방커피 불가 · 4구는 인삼즙 불가
  if (d.k !== m.shots) return 'stale'; if (d.kind !== 'cassia' && d.kind !== 'orbit' && d.kind !== 'ginseng') return 'kind'; if (m.cups[d.by] < 1) return 'none';
  m.cups[d.by]--; m.tea = { by: d.by, kind: d.kind, p2: d.p2 ? 1 : 0, p3: d.p3 ? 1 : 0 }; return null; }
// v0.91: 다방커피 정식 시작 — 진행 중인 경기는 세 사람 이용권을 0장으로 (경기마다 한 번, 기록에 'cupzero' 한 줄 + m.cz 표시)
function cz_(f) {
  if (!f || f.m.cz) return false; var m = f.m; m.cz = 1;
  var sh = ss_().getSheetByName('m_' + m.id);
  if (sh && m.winner == null) { chalkInit_(m); m.cups = [0, 0, 0]; m.tea = null; var seq = m.last + 1, t = Date.now();
    sh.getRange(seq + 1, 1, 1, 4).setValues([[seq, new Date(), 'cupzero', JSON.stringify({ id: 'cz' + m.id, mid: m.id, t: t })]]); m.last = seq; m.lastT = t; }
  saveMatch_(f); return true;
}

function post_(req) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var d = req.d || {}, type = req.type, c = cache_();
    if (['match', 'shot', 'comment', 'rules', 'chalk', 'tea', 'pend'].indexOf(type) < 0) return { ok: false, reason: 'type' };   // v4.35 pend = 친 샷의 입력값 (결과 전, 차례는 그대로)
    if (c.get('ID_' + d.id)) return { ok: true, dup: true };              // 재전송된 같은 글·샷은 한 번만
    var json = JSON.stringify(d); if (json.length > 45000) return { ok: false, reason: 'too-big' };
    var f, notify = null;
    if (type === 'match') {
      if (!/^[a-z0-9]{4,40}$/i.test(d.id)) return { ok: false, reason: 'id' };
      var sh = ss_().insertSheet('m_' + d.id); sh.appendRow(['seq', 'time', 'type', 'data']);
      var m = { id: d.id, name: d.name || '', mode: d.mode, created: d.t, players: d.players, scores: [0, 0, 0], turn: 0, winner: null, shots: 0, lastT: d.t, last: 0, rules: d.rules || 1, chance: 1, f2: 1, cz: 1 };
      if (d.dev) m.dev = 1;                                                       // 개발자모드 시험 방: 실제 경기 목록·알림과 분리
      if (d.fin4 && d.mode === 'four') m.fin4 = 1;                               // v2.86 4구 마무리 3쿠션 규칙 (새 4구 경기부터)
      if (isOrder_(d.order)) { m.order = d.order; m.turn = d.order[0]; }       // 샷 순서: 경기 만들 때 무작위로 정함 → 경기 끝까지 그대로
      if (d.solo === 0 || d.solo === 1 || d.solo === 2) { m.solo = d.solo; m.turn = d.solo; }   // 혼자 치는 방: 턴이 끝나도 계속 같은 사람
      listSheet_().appendRow([d.id, JSON.stringify(m)]); f = findMatch_(d.id); notify = m.dev ? null : m.turn;
    } else {
      f = findMatch_(d.mid); if (!f) return { ok: false, reason: 'no-match' }; if (f.m.hidden) return { ok: false, reason: 'deleted' }; fix2_(f); cz_(f);
      if (type !== 'shot' && f.m.winner != null) return { ok: false, reason: 'over' };   // v2.17 끝난 경기 대기실은 마감 — 우승 카드 뒤로 더 쌓이지 않음
      if (type === 'rules') { if ((f.m.rules || 1) >= 2) return { ok: false, reason: 'already' }; f.m.rules = 2; f.m.chance = 1; }   // 지금부터 기회 2번 (지난 기록은 그대로)
      if (type === 'chalk') { var cr = chalkUse_(f.m, d); if (cr) return { ok: false, reason: cr }; }
      if (type === 'tea') { var tr = teaUse_(f.m, d); if (tr) return { ok: false, reason: tr }; }
      if (type === 'pend' && (d.k !== f.m.shots || d.by !== f.m.turn)) return { ok: false, reason: 'stale' };
      if (type === 'shot') {
        if (d.k !== f.m.shots || f.m.winner != null) return { ok: false, reason: 'stale' };
        var by = d.by, mm = f.m, ok = d.sum && d.sum.kind === 'ok', two = (mm.rules || 1) >= 2;
        // 규칙 2: 샷마다 기회 2번 — 2회차 득점도 1회차와 같은 점수(full2, 예전 기록은 ÷ 2), 1회차 실패면 같은 사람이 같은 배치로 2회차, 득점하면 다시 1회차 / 초크바르기 턴이면 득점 ×1.5
        if (!mm.dev) { d.g = shotG_(); json = JSON.stringify(d); mm.gLast = d.g; if (!mm.gFirst) mm.gFirst = d.g; }   // 샷 고유번호: 모든 멀티 경기를 통틀어 이어지는 번호
        chalkShot_(mm, d); mm.shots++;
        mm.lastShot = { by: by, no: d.g || d.k + 1, tag: (d.sum && d.sum.tag) || '', name: (d.sum && d.sum.name) || '' };
        if (fin4Step_(mm, by, d.sum)) { mm.winner = by; try { hofAdd_(mm, d.t || Date.now()); } catch (e) {} }   // 우승 기록(명예의 전당) 한 줄
        else if (!ok) { if (two && (mm.chance || 1) === 1) mm.chance = 2; else { mm.chance = 1; mm.turn = nextTurn_(mm); chalkTurnEnd_(mm); notify = mm.dev ? null : mm.turn; } }
        else mm.chance = 1;   // 득점하면 다음 샷은 다시 1회차 (턴 안에서 득점 실패할 때마다 같은 배치로 한 번 더)
      }
    }
    var seq = f.m.last + 1, mid = f.m.id;
    ss_().getSheetByName('m_' + mid).getRange(seq + 1, 1, 1, 4).setValues([[seq, new Date(), type, json]]);
    f.m.last = seq; f.m.lastT = d.t || Date.now(); saveMatch_(f); c.put('ID_' + d.id, '1', 21600);
    var res = { ok: true, seq: seq };
  } finally { lock.releaseLock(); }
  // 차례가 넘어가면 다음 사람에게 '내 차례' 알림 — v2.26: 게임을 보고 있든 꺼져 있든 늘 보냄 (김피디 결정)
  if (notify != null) { try { pushTo_(notify); } catch (e) {} }
  // v3.23 재알림 시계: 첫 알림 시각부터 · v3.24 샷을 칠 때마다 다시 4시간 (다음 샷 번호를 칠 때까지 알림, v4.46 예전 1시간)
  if (notify != null || type === 'shot') { try { if (!f.m.dev && f.m.winner == null) props_().setProperty('RMD_' + mid, JSON.stringify({ w: f.m.turn, t: Date.now() })); } catch (e) {} }
  return res;
}

/* =====================================================================
   '내 차례' 폰 알림 (웹 푸시)
   - 메인 페이지에서 '알림 받기'를 누른 폰의 알림 주소를 PUSH_<사람번호> 스크립트 속성에 저장
   - 차례가 오면 그 주소로 내용 없는 신호를 보냄 → 폰의 알림 담당(sw.js)이 깨어나 '내 차례' 알림을 띄움
   - 크롬 알림 서버가 요구하는 서명(VAPID, P-256 ES256)을 아래에서 직접 계산. 열쇠는 처음 쓸 때 서버가 만들어 스크립트 속성에만 보관
   ===================================================================== */
function isOnline_(mid, who) {
  var v = cache_().get('P_' + mid + '_' + who); if (!v) return false; v = JSON.parse(v);
  return v.s !== 'away' && Date.now() - v.t < 15000;
}
function subscribe_(who, subJson) {
  var sub; try { sub = JSON.parse(subJson); } catch (e) { return { ok: false, reason: 'sub' }; }
  if (!sub || !/^https:\/\//.test(sub.endpoint || '')) return { ok: false, reason: 'sub' };
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { var key = 'PUSH_' + who, list = JSON.parse(props_().getProperty(key) || '[]').filter(function (x) { return x.endpoint !== sub.endpoint; });
    list.push({ endpoint: sub.endpoint, t: Date.now() }); props_().setProperty(key, JSON.stringify(list.slice(-5))); }
  finally { lock.releaseLock(); }
  return { ok: true };
}
function unsubscribe_(endpoint) {
  for (var i = 0; i < 3; i++) { var key = 'PUSH_' + i, list = JSON.parse(props_().getProperty(key) || '[]'), nl = list.filter(function (x) { return x.endpoint !== endpoint; });
    if (nl.length !== list.length) props_().setProperty(key, JSON.stringify(nl)); }
  return { ok: true };
}
/* v3.23 '내 차례' 재알림: 첫 알림 뒤에도 아직 안 쳤으면 4시간마다 다시 알림 (v4.46, 예전 1시간) (모든 멀티 경기 공통)
   - 경기마다 RMD_<경기ID> = { w: 차례인 사람, t: 마지막 알림 시각 } — 차례가 바뀌면 새로 시작
   - v3.24 그 사람이 게임을 보고 있든 말든 상관없이, 그 샷을 칠 때까지 계속 (처음 알림과 같은 규칙)
   - 한 사람에게 여러 경기가 밀려 있어도 한 번에 알림 1개
   - 언제 확인하나: ① 시간 트리거 remindTick (10분마다 — Apps Script 편집기 '트리거'에서 한 번 추가) ② 누가 서버를 부를 때 덤으로 (5분에 한 번까지) */
var RMD_GAP_ = 4 * 3600000;   // v4.46 재알림 주기 4시간 (김피디 결정, 예전 1시간)
function remindTick() { remind_(); }
function remind_() { var c = cache_(); if (c.get('RMD_CK')) return; c.put('RMD_CK', '1', 240);
  var lock = LockService.getScriptLock(); if (!lock.tryLock(3000)) return; var due = {};
  try { var P = props_(), all = P.getProperties(), now = Date.now(), open = {};
    listMatches_().forEach(function (m) { if (m.dev || m.winner != null || m.turn == null) return; var k = 'RMD_' + m.id, r = null; open[k] = 1;
      try { r = JSON.parse(all[k] || 'null'); } catch (e) {}
      if (!r || r.w !== m.turn) { P.setProperty(k, JSON.stringify({ w: m.turn, t: now })); return; }   // 처음 보거나 차례가 바뀜 → 지금부터 4시간
      if (now - r.t < RMD_GAP_ - 90000) return;                                                        // 4시간 안 됨 (트리거 오차 1분 반 허용)
      r.t = now; P.setProperty(k, JSON.stringify(r)); due[m.turn] = 1; });   // v3.24 게임을 보고 있든 말든 칠 때까지 계속
    Object.keys(all).forEach(function (k) { if (/^RMD_/.test(k) && !open[k]) P.deleteProperty(k); });   // 끝났거나 지운 경기
  } finally { lock.releaseLock(); }
  Object.keys(due).forEach(function (w) { try { pushTo_(+w); } catch (e) {} }); }
function pushTo_(who) {
  var key = 'PUSH_' + who, list = JSON.parse(props_().getProperty(key) || '[]'), keep = [], sent = 0;
  for (var i = 0; i < list.length; i++) {
    var code = sendPush_(list[i].endpoint);
    if (code === 404 || code === 410) continue;                       // 더 이상 없는 알림 주소는 지움
    keep.push(list[i]); if (code >= 200 && code < 300) sent++;
  }
  if (keep.length !== list.length) props_().setProperty(key, JSON.stringify(keep));
  return sent;
}
function sendPush_(endpoint) {
  var aud = (endpoint.match(/^https:\/\/[^\/]+/) || [''])[0], v = vapid_();
  var jwt = vapidJwt_(aud, v);
  var resp = UrlFetchApp.fetch(endpoint, { method: 'post', payload: '', muteHttpExceptions: true,
    headers: { TTL: '86400', Urgency: 'high', Authorization: 'vapid t=' + jwt + ', k=' + v.pub } });
  return resp.getResponseCode();
}

// ---- P-256 ECDSA (ES256) — BigInt로 직접 계산 ----
var EC_ = (function () {
  // 주의: Apps Script 편집기는 숫자 뒤에 n을 붙인 BigInt 글자 표기를 못 읽음 → BigInt(숫자)로 만들어 씀
  var B0_ = BigInt(0), B1_ = BigInt(1), B2_ = BigInt(2), B3_ = BigInt(3), B4_ = BigInt(4), B8_ = BigInt(8);
  var P = BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
      N = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
      GX = BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
      GY = BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5');
  function md(a, m) { a %= m; return a < B0_ ? a + m : a; }
  function inv(a, m) { var t = B0_, nt = B1_, r = m, nr = md(a, m); while (nr !== B0_) { var q = r / nr, x = t - q * nt; t = nt; nt = x; x = r - q * nr; r = nr; nr = x; } return md(t, m); }
  // 야코비안 좌표 (X, Y, Z), 무한원점은 Z = 0
  function dbl(p1) { if (p1[2] === B0_ || p1[1] === B0_) return [B0_, B1_, B0_];
    var X = p1[0], Y = p1[1], Z = p1[2], YY = md(Y * Y, P), S = md(B4_ * X * YY, P), ZZ = md(Z * Z, P), M = md(B3_ * (X - ZZ) * (X + ZZ), P);
    var X3 = md(M * M - B2_ * S, P), Y3 = md(M * (S - X3) - B8_ * YY * YY, P), Z3 = md(B2_ * Y * Z, P); return [X3, Y3, Z3]; }
  function add(p1, p2) { if (p1[2] === B0_) return p2; if (p2[2] === B0_) return p1;
    var Z1Z1 = md(p1[2] * p1[2], P), Z2Z2 = md(p2[2] * p2[2], P), U1 = md(p1[0] * Z2Z2, P), U2 = md(p2[0] * Z1Z1, P),
        S1 = md(p1[1] * p2[2] * Z2Z2, P), S2 = md(p2[1] * p1[2] * Z1Z1, P);
    if (U1 === U2) return S1 === S2 ? dbl(p1) : [B0_, B1_, B0_];
    var H = md(U2 - U1, P), R = md(S2 - S1, P), HH = md(H * H, P), HHH = md(H * HH, P), V = md(U1 * HH, P);
    var X3 = md(R * R - HHH - B2_ * V, P), Y3 = md(R * (V - X3) - S1 * HHH, P), Z3 = md(p1[2] * p2[2] * H, P); return [X3, Y3, Z3]; }
  function mul(k, pt) { var r = [B0_, B1_, B0_], q = [pt[0], pt[1], B1_]; while (k > B0_) { if (k & B1_) r = add(r, q); q = dbl(q); k >>= B1_; } return r; }
  function aff(p1) { var zi = inv(p1[2], P), zi2 = md(zi * zi, P); return [md(p1[0] * zi2, P), md(p1[1] * zi2 * zi, P)]; }
  function b2i(b) { var h = ''; for (var i = 0; i < b.length; i++) h += ('0' + (b[i] & 255).toString(16)).slice(-2); return BigInt('0x' + (h || '0')); }
  function i2b(x) { var h = x.toString(16); while (h.length < 64) h = '0' + h; var b = []; for (var i = 0; i < 64; i += 2) { var v = parseInt(h.substr(i, 2), 16); b.push(v > 127 ? v - 256 : v); } return b; }
  function sha(b) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b); }
  function hmac(key, data) { return Utilities.computeHmacSha256Signature(data, key); }
  // RFC 6979: 같은 메시지·열쇠면 늘 같은 k (난수 품질에 기대지 않음)
  function nonce(d, h1) { var x = i2b(d), h = i2b(md(b2i(h1), N)), V = [], K = [], i;
    for (i = 0; i < 32; i++) { V.push(1); K.push(0); }
    K = hmac(K, V.concat([0], x, h)); V = hmac(K, V); K = hmac(K, V.concat([1], x, h)); V = hmac(K, V);
    while (true) { V = hmac(K, V); var k = b2i(V); if (k > B0_ && k < N) return k; K = hmac(K, V.concat([0])); V = hmac(K, V); } }
  function sign(msgBytes, d) { var h1 = sha(msgBytes), z = md(b2i(h1), N), k = nonce(d, h1), R = aff(mul(k, [GX, GY])), r = md(R[0], N);
    var s2 = md(inv(k, N) * (z + r * d), N); return i2b(r).concat(i2b(s2)); }
  function pubOf(d) { var Q = aff(mul(d, [GX, GY])); return [4].concat(i2b(Q[0]), i2b(Q[1])); }
  function newKey() { var seed = [], i; for (i = 0; i < 4; i++) seed = seed.concat(sha(Utilities.newBlob(Utilities.getUuid() + Date.now() + i).getBytes())); return md(b2i(sha(seed)), N - B1_) + B1_; }
  return { sign: sign, pubOf: pubOf, newKey: newKey, i2b: i2b, b2i: b2i };
})();
function b64u_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function strBytes_(s) { var b = []; for (var i = 0; i < s.length; i++) b.push(s.charCodeAt(i)); return b; }
// 알림 열쇠: 처음 한 번 만들어 스크립트 속성에만 보관 (공개키만 밖으로 나감)
function vapid_() {
  var p = props_(), d = p.getProperty('VAPID_D');
  if (!d) { d = EC_.newKey().toString(16); p.setProperty('VAPID_D', d); }
  var dd = BigInt('0x' + d), pub = p.getProperty('VAPID_PUB');
  if (!pub) { pub = b64u_(EC_.pubOf(dd)); p.setProperty('VAPID_PUB', pub); }
  return { d: dd, pub: pub };
}
function vapidJwt_(aud, v) {
  var c = cache_(), ck = 'JWT_' + aud, hit = c.get(ck); if (hit) return hit;
  var head = b64u_(strBytes_(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))),
      body = b64u_(strBytes_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://lampvava2-cell.github.io/SevenPokerClaude/' })));
  var jwt = head + '.' + body + '.' + b64u_(EC_.sign(strBytes_(head + '.' + body), v.d));
  c.put(ck, jwt, 6 * 3600); return jwt;
}
