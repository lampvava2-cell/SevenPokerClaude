/* =====================================================================
   샷 채팅 당구 — 구글 Apps Script 서버
   - 게임 화면: 내 드라이브의 'shotchat_game.html' 파일을 그대로 내려줌 (게임을 고칠 땐 이 파일만 바꾸면 됨)
   - 경기 기록: '샷채팅당구 기록' 구글 시트(처음 실행 때 자동 생성)
       · matches 탭: 경기 목록 (경기마다 한 줄: 이름·종목·시작일·점수·차례·승자)
       · m_<경기ID> 탭: 그 경기의 이벤트(경기 시작·샷·한마디)를 한 줄씩
   - 여러 경기를 동시에 진행 가능. 각 폰은 2~3초마다 api({op:'sync'})로 자기 경기의 새 줄만 받아감
   - 메인 페이지(GitHub)는 ?op=list 로 경기 목록을 받아감
   ===================================================================== */
var GAME_FILE = 'shotchat_game.html';
// 3김피디 본인 확인: 비밀번호의 SHA-256 (원문은 코드에 두지 않음)
var PIN_HASH = { '2': '57fc39d20eb8fd0c128d8522979fef0e3e2fc90e5753258e01b640c4e948f6d1' };

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.op === 'list') {   // 메인 페이지용 경기 목록 (cb가 있으면 <script>로 받는 방식 — 다른 사이트에서도 막히지 않음)
    var body = JSON.stringify({ ok: true, ver: 2, matches: listMatches_() });
    if (p.cb && /^[A-Za-z_$][\w$.]{0,40}$/.test(p.cb)) return ContentService.createTextOutput(p.cb + '(' + body + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  }
  // 같은 이름 파일이 여러 개면 가장 최근에 바뀐 파일을 씀 (새 버전을 올리기만 하면 됨)
  var files = DriveApp.getFilesByName(GAME_FILE), best = null;
  while (files.hasNext()) { var f = files.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; }
  if (!best) return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:20px">게임 파일(' + GAME_FILE + ')이 내 드라이브에 없습니다. 파일을 드라이브에 올린 뒤 다시 열어 주세요.</p>');
  var html = best.getBlob().getDataAsString('UTF-8'), pre = {};
  // 메인 페이지에서 고른 사람(?who=0/1/2, 3김피디는 비밀번호 확인값 k 필요) · 경기(?m=경기ID) · 새 경기(?new=1)
  if (p.who === '0' || p.who === '1' || (p.who === '2' && p.k === PIN_HASH['2'])) pre.who = +p.who;
  if (p.m && /^[a-z0-9]{4,40}$/i.test(p.m)) pre.mid = p.m;
  if (p['new'] === '1') pre.isNew = true;
  html = '<script>window.__BOOT=' + JSON.stringify(pre) + ';</script>' + html;
  return HtmlService.createHtmlOutput(html)
    .setTitle('샷 채팅 당구')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// 처음 한 번 실행: 권한 허용 + 기록 시트 만들기 + 게임 파일 확인 (편집기에서 'setup' 선택 후 ▶ 실행)
function setup() {
  var ss = ss_(), has = DriveApp.getFilesByName(GAME_FILE).hasNext();
  Logger.log('기록 시트 준비됨: ' + ss.getUrl());
  Logger.log(has ? '게임 파일 확인됨: ' + GAME_FILE : '게임 파일이 아직 없습니다: ' + GAME_FILE + ' 을 내 드라이브에 올려 주세요');
}

function props_() { return PropertiesService.getScriptProperties(); }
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
function listMatches_() {
  var sh = listSheet_(), n = sh.getLastRow() - 1; if (n <= 0) return [];
  var rows = sh.getRange(2, 1, n, 2).getValues(), out = [];
  for (var i = 0; i < rows.length; i++) { if (rows[i][0]) { var m = JSON.parse(rows[i][1]); delete m.last; out.push(m); } }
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
function saveMatch_(f) { listSheet_().getRange(f.row, 1, 1, 2).setValues([[f.m.id, JSON.stringify(f.m)]]); cache_().put('L_' + f.m.id, String(f.m.last), 21600); }

// ----- 화면(게임)에서 부르는 단 하나의 입구 -----
function api(req) {
  if (req.op === 'list') return { matches: listMatches_() };
  if (req.op === 'sync') return sync_(req);
  if (req.op === 'post') return post_(req);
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
  if (last == null) { var f = findMatch_(mid); if (!f) return { ok: false, reason: 'no-match' }; last = f.m.last; c.put('L_' + mid, String(last), 21600); }
  last = +last; var from = +req.since || 0;
  if (from >= last) return { mid: mid, last: last, events: [], pres: pres };   // 새 줄 없음: 시트를 읽지 않음
  var rows = ss_().getSheetByName('m_' + mid).getRange(from + 2, 1, last - from, 4).getValues(), out = [];
  for (var i = 0; i < rows.length; i++) { var seq = +rows[i][0]; if (seq > from) out.push({ seq: seq, type: rows[i][2], d: JSON.parse(rows[i][3]) }); }
  return { mid: mid, last: last, events: out, pres: pres };
}

function post_(req) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var d = req.d || {}, type = req.type, c = cache_();
    if (['match', 'shot', 'comment'].indexOf(type) < 0) return { ok: false, reason: 'type' };
    if (c.get('ID_' + d.id)) return { ok: true, dup: true };              // 재전송된 같은 글·샷은 한 번만
    var json = JSON.stringify(d); if (json.length > 45000) return { ok: false, reason: 'too-big' };
    var f;
    if (type === 'match') {
      if (!/^[a-z0-9]{4,40}$/i.test(d.id)) return { ok: false, reason: 'id' };
      var sh = ss_().insertSheet('m_' + d.id); sh.appendRow(['seq', 'time', 'type', 'data']);
      var m = { id: d.id, name: d.name || '', mode: d.mode, created: d.t, players: d.players, scores: [0, 0, 0], turn: 0, winner: null, shots: 0, lastT: d.t, last: 0 };
      listSheet_().appendRow([d.id, JSON.stringify(m)]); f = findMatch_(d.id);
    } else {
      f = findMatch_(d.mid); if (!f) return { ok: false, reason: 'no-match' };
      if (type === 'shot') {
        if (d.k !== f.m.shots || f.m.winner != null) return { ok: false, reason: 'stale' };
        var by = d.by, pts = (d.sum && d.sum.pts) || 0, mm = f.m;
        mm.scores[by] = Math.max(0, mm.scores[by] + pts); mm.shots++;
        if (mm.scores[by] >= mm.players[by].target) mm.winner = by;
        else if (!d.sum || d.sum.kind !== 'ok') mm.turn = (mm.turn + 1) % 3;
      }
    }
    var seq = f.m.last + 1, mid = f.m.id;
    ss_().getSheetByName('m_' + mid).getRange(seq + 1, 1, 1, 4).setValues([[seq, new Date(), type, json]]);
    f.m.last = seq; f.m.lastT = d.t || Date.now(); saveMatch_(f); c.put('ID_' + d.id, '1', 21600);
    return { ok: true, seq: seq };
  } finally { lock.releaseLock(); }
}
