/* =====================================================================
   샷 채팅 당구 — 구글 Apps Script 서버
   - 게임 화면: 내 드라이브의 'shotchat_game.html' 파일을 그대로 내려줌 (게임을 고칠 땐 이 파일만 바꾸면 됨)
   - 경기 기록: 처음 실행할 때 '샷채팅당구 기록' 구글 시트를 자동으로 만들고, 이벤트(경기 시작·샷·한마디)를 한 줄씩 쌓음
   - 각 폰은 2~3초마다 api({op:'sync'})로 새 줄만 받아감
   ===================================================================== */
var GAME_FILE = 'shotchat_game.html';
var SHEET_NAME = 'events';

function doGet(e) {
  // 같은 이름 파일이 여러 개면 가장 최근에 바뀐 파일을 씀 (새 버전을 올리기만 하면 됨)
  var files = DriveApp.getFilesByName(GAME_FILE), best = null;
  while (files.hasNext()) { var f = files.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; }
  if (!best) {
    return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:20px">게임 파일(' + GAME_FILE + ')이 내 드라이브에 없습니다. 파일을 드라이브에 올린 뒤 다시 열어 주세요.</p>');
  }
  var html = best.getBlob().getDataAsString('UTF-8');
  // 메인 페이지의 '이름으로 입장' 링크(?who=0/1/2)로 들어오면 그 사람으로 고정
  var who = e && e.parameter && e.parameter.who;
  if (who === '0' || who === '1' || who === '2') html = '<script>window.__WHO=' + who + ';</script>' + html;
  return HtmlService.createHtmlOutput(html)
    .setTitle('샷 채팅 당구')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// 처음 한 번 실행: 권한 허용 + 기록 시트 만들기 + 게임 파일 확인 (편집기에서 'setup' 선택 후 ▶ 실행)
function setup() {
  var sh = sheet_(), has = DriveApp.getFilesByName(GAME_FILE).hasNext();
  Logger.log('기록 시트 준비됨: ' + sh.getParent().getUrl());
  Logger.log(has ? '게임 파일 확인됨: ' + GAME_FILE : '게임 파일이 아직 없습니다: ' + GAME_FILE + ' 을 내 드라이브에 올려 주세요');
}

function props_() { return PropertiesService.getScriptProperties(); }

function sheet_() {
  var p = props_(), id = p.getProperty('SHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('샷채팅당구 기록');
    var sh0 = ss.getSheets()[0]; sh0.setName(SHEET_NAME); sh0.appendRow(['seq', 'time', 'match', 'type', 'data']);
    p.setProperties({ SHEET_ID: ss.getId(), LAST: '0', CUR: '', START: '1', SHOTS: '0' });
  }
  return ss.getSheetByName(SHEET_NAME);
}

// 서버 상태(마지막 번호·현재 경기·시작 번호·샷 수): 자주 읽으므로 캐시에 먼저 둠
function state_() {
  var c = CacheService.getScriptCache(), v = c.get('STATE');
  if (v) return JSON.parse(v);
  var p = props_().getProperties();
  var s = { last: +(p.LAST || 0), cur: p.CUR || null, start: +(p.START || 1), shots: +(p.SHOTS || 0) };
  c.put('STATE', JSON.stringify(s), 21600); return s;
}
function saveState_(s) {
  props_().setProperties({ LAST: String(s.last), CUR: s.cur || '', START: String(s.start), SHOTS: String(s.shots) });
  CacheService.getScriptCache().put('STATE', JSON.stringify(s), 21600);
}

// 화면(게임)에서 부르는 단 하나의 입구
function api(req) {
  sheet_();
  if (req.op === 'sync') return sync_(req);
  if (req.op === 'post') return post_(req);
  return { ok: false, reason: 'op' };
}

function sync_(req) {
  var s = state_(), reset = req.mid !== s.cur, from = reset ? s.start - 1 : Math.max(+req.since || 0, s.start - 1);
  if (from >= s.last) return { mid: s.cur, last: s.last, reset: reset, events: [] };   // 새 줄 없음: 시트를 읽지 않음
  var n = s.last - from, rows = sheet_().getRange(from + 2, 1, n, 5).getValues(), out = [];
  for (var i = 0; i < rows.length; i++) {
    var seq = +rows[i][0]; if (!seq || seq <= from) continue;
    out.push({ seq: seq, type: rows[i][3], d: JSON.parse(rows[i][4]) });
  }
  return { mid: s.cur, last: s.last, reset: reset, events: out };
}

function post_(req) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var s = state_(), d = req.d || {}, type = req.type;
    if (['match', 'shot', 'comment'].indexOf(type) < 0) return { ok: false, reason: 'type' };
    if (type !== 'match' && d.mid !== s.cur) return { ok: false, reason: 'old-match' };
    if (type === 'shot' && d.k !== s.shots) return { ok: false, reason: 'stale' };
    // 같은 글·샷이 두 번 오면(재전송) 한 번만 기록
    var c = CacheService.getScriptCache(); if (c.get('ID_' + d.id)) return { ok: true, dup: true };
    var seq = s.last + 1, json = JSON.stringify(d);
    if (json.length > 45000) return { ok: false, reason: 'too-big' };
    sheet_().getRange(seq + 1, 1, 1, 5).setValues([[seq, new Date(), type === 'match' ? d.id : d.mid, type, json]]);
    s.last = seq;
    if (type === 'match') { s.cur = d.id; s.start = seq; s.shots = 0; }
    if (type === 'shot') s.shots++;
    saveState_(s); c.put('ID_' + d.id, '1', 21600);
    return { ok: true, seq: seq };
  } finally { lock.releaseLock(); }
}
