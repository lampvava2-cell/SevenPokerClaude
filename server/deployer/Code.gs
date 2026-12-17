/* =====================================================================
   탑 당구장 — 원터치 배포기 (게임 서버와 따로 있는 작은 Apps Script)
   - 폰에서 이 웹앱을 열고 [배포] 한 번 → GitHub의 최신 server/Code.gs 를
     게임 서버 프로젝트에 그대로 넣고 "새 버전"으로 배포 (게임 주소는 그대로)
   - 웹앱은 '나만 접근' → 내 구글 계정으로 로그인한 폰에서만 열림
   - 직전 배포 버전을 기억 → [되돌리기] 로 바로 복구
   - 필요: script.google.com/home/usersettings 에서 "Google Apps Script API" 켜기 (한 번)
   ===================================================================== */
var OWNER = 'lampvava2-cell', REPO = 'SevenPokerClaude', SRC_PATH = 'server/Code.gs';
var DEFAULT_BRANCH = 'ccr-da1f290a-4ohk91';
var MUST = [/function\s+doGet\s*\(/, /function\s+api\s*\(/, /GAME_FILE/];   // 게임 서버 코드가 맞는지 확인용

function doGet() {
  return HtmlService.createHtmlOutput(PAGE_).setTitle('탑 당구장 배포기')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* 처음 한 번 편집기에서 실행 → 구글 권한 허용 화면이 뜸 */
function 처음_권한허용() {
  ScriptApp.getOAuthToken();
  UrlFetchApp.fetch('https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + DEFAULT_BRANCH + '/' + SRC_PATH, { muteHttpExceptions: true });
  Logger.log('권한 허용 완료. 이제 배포 → 새 배포 → 웹 앱 으로 배포하세요.');
}

/* ---------- 설정 ---------- */
function props_() { return PropertiesService.getScriptProperties(); }
function cfg_() {
  var p = props_();
  return { scriptId: p.getProperty('SCRIPT_ID') || '', depId: p.getProperty('DEP_ID') || '',
           branch: p.getProperty('BRANCH') || DEFAULT_BRANCH, prev: p.getProperty('PREV') || '' };
}
function saveSetup(o) {
  var p = props_(), id = String(o.scriptId || '').trim();
  var m = id.match(/\/projects\/([A-Za-z0-9_-]{20,})/); if (m) id = m[1];   // 편집기 주소를 통째로 붙여도 됨
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) throw new Error('스크립트 ID 모양이 아니에요 (프로젝트 설정 → ID)');
  if (id === ScriptApp.getScriptId()) throw new Error('이건 배포기 자신의 ID예요. 게임 서버 프로젝트의 스크립트 ID를 넣어 주세요');
  var changed = id !== p.getProperty('SCRIPT_ID'); if (changed) { p.deleteProperty('DEP_ID'); p.deleteProperty('PREV'); }   // 프로젝트를 바꾸면 예전 배포 선택은 버림
  p.setProperty('SCRIPT_ID', id);
  if (o.branch) p.setProperty('BRANCH', String(o.branch).trim());
  if (o.depId && !changed) p.setProperty('DEP_ID', String(o.depId));
  return status();
}

/* ---------- 구글 Apps Script API ---------- */
function api_(method, path, body) {
  var o = { method: method, muteHttpExceptions: true, contentType: 'application/json',
            headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (body) o.payload = JSON.stringify(body);
  var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/' + path, o), c = r.getResponseCode(), t = r.getContentText(), j = {};
  try { j = JSON.parse(t || '{}'); } catch (e) {}
  if (c >= 300) {
    var m = (j.error && j.error.message) || String(t).slice(0, 200);
    if (/User has not enabled/i.test(m))
      throw new Error('[1번] 내 계정의 Apps Script API 스위치가 꺼져 있어요 → script.google.com/home/usersettings 에서 켜 주세요');
    var pj = m.match(/project (\d+)/);
    if (/not been used|is disabled/i.test(m))
      throw new Error('[클라우드 프로젝트] 배포기에 연결된 구글 클라우드 프로젝트' + (pj ? '(' + pj[1] + ')' : '') + '에서 Apps Script API 가 꺼져 있어요 → 안내 파일 "클라우드 프로젝트 연결" 순서대로 해 주세요');
    if (c === 404) throw new Error('게임 서버 프로젝트를 못 찾았어요. 스크립트 ID를 확인해 주세요');
    throw new Error('구글 API 오류 ' + c + ': ' + m);
  }
  return j;
}
function webDeps_(id) {
  var j = api_('get', 'projects/' + id + '/deployments?pageSize=50');
  return (j.deployments || []).filter(function (d) {
    return d.deploymentConfig && d.deploymentConfig.versionNumber &&
      (d.entryPoints || []).some(function (e) { return e.entryPointType === 'WEB_APP'; });
  }).map(function (d) {
    var w = (d.entryPoints || []).filter(function (e) { return e.entryPointType === 'WEB_APP'; })[0];
    return { id: d.deploymentId, ver: d.deploymentConfig.versionNumber, desc: d.deploymentConfig.description || '',
             at: d.updateTime || '', url: (w && w.webApp && w.webApp.url) || '' };
  }).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
}
function codeFile_(files) {
  var js = files.filter(function (f) { return f.type === 'SERVER_JS'; });
  var f = js.filter(function (f) { return f.name === 'Code' || f.name === 'code'; })[0] || (js.length === 1 ? js[0] : null);
  if (!f) throw new Error('게임 서버 프로젝트에서 Code.gs 파일을 못 찾았어요');
  return f;
}

/* ---------- GitHub ---------- */
function gh_(url) {   // raw.githubusercontent.com 만 사용 (GitHub API 는 구글 서버 IP를 여럿이 같이 써서 금방 403 으로 막힘)
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'Cache-Control': 'no-cache' } });
  if (r.getResponseCode() === 404) return null;
  if (r.getResponseCode() !== 200) throw new Error('GitHub 읽기 실패 (' + r.getResponseCode() + ') — 1~2분 뒤 [새로고침]');
  return r.getContentText('UTF-8');
}
function raw_(branch, path) { return gh_('https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + encodeURIComponent(branch) + '/' + path + '?t=' + Date.now()); }
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)
  .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
/* 최신 서버 코드 + 한 줄 설명(server/deploy_note.txt). 코드 내용의 해시로 "같은 코드인지" 확인 */
function latest_(branch) {
  var src = raw_(branch, SRC_PATH); if (src == null) throw new Error('GitHub 에서 ' + SRC_PATH + ' 를 못 찾았어요 (브랜치: ' + branch + ')');
  var note = String(raw_(branch, 'server/deploy_note.txt') || '').trim().split('\n')[0] || '서버 코드';
  return { sha: hash_(src), msg: note.slice(0, 80), at: '', src: src };
}
function check_(src) {
  if (src.length < 3000) throw new Error('받은 코드가 너무 짧아요 (' + src.length + '자) — 배포 중단');
  if (/^\s*</.test(src)) throw new Error('받은 내용이 코드가 아니라 웹페이지예요 — 배포 중단');
  MUST.forEach(function (re) { if (!re.test(src)) throw new Error('게임 서버 코드가 아닌 것 같아요 (' + re + ' 없음) — 배포 중단'); });
  try { new Function(src); } catch (e) { if (e instanceof SyntaxError) throw new Error('코드 문법 오류: ' + e.message + ' — 배포 중단'); }
}
function diff_(a, b) {   // 바뀐 줄 수 (대략)
  var A = String(a).split('\n'), B = String(b).split('\n'), ca = {}, cb = {}, add = 0, del = 0;
  A.forEach(function (l) { ca[l] = (ca[l] || 0) + 1; }); B.forEach(function (l) { cb[l] = (cb[l] || 0) + 1; });
  Object.keys(cb).forEach(function (l) { add += Math.max(0, cb[l] - (ca[l] || 0)); });
  Object.keys(ca).forEach(function (l) { del += Math.max(0, ca[l] - (cb[l] || 0)); });
  return { add: add, del: del, lines: B.length };
}

/* ---------- 화면에서 부르는 함수 ---------- */
function status() {
  var c = cfg_(), out = { cfg: c, hist: JSON.parse(props_().getProperty('HIST') || '[]') };
  if (!c.scriptId) { out.need = 'setup'; return out; }
  if (c.scriptId === ScriptApp.getScriptId()) { out.need = 'setup'; out.self = true; return out; }
  var deps = webDeps_(c.scriptId); out.deps = deps;
  if (!deps.length) { out.need = 'deploy'; return out; }
  var dep = deps.filter(function (d) { return d.id === c.depId; })[0];
  if (!dep) { if (deps.length > 1) { out.need = 'pick'; return out; } dep = deps[0]; props_().setProperty('DEP_ID', dep.id); out.cfg.depId = dep.id; }
  out.dep = dep;
  var cur = codeFile_(api_('get', 'projects/' + c.scriptId + '/content?versionNumber=' + dep.ver).files || []).source || '';
  var lt = latest_(c.branch), src = lt.src; delete lt.src;
  out.latest = lt; out.diff = diff_(cur, src); out.same = cur.replace(/\r/g, '') === src.replace(/\r/g, '');
  try { check_(src); out.ok = true; } catch (e) { out.ok = false; out.bad = e.message; }
  return out;
}

function deploy(sha) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var c = cfg_(); if (!c.scriptId || !c.depId) throw new Error('설정을 먼저 마쳐 주세요');
    var lt = latest_(c.branch);
    if (sha && sha !== lt.sha) throw new Error('그 사이 GitHub 코드가 또 바뀌었어요. [새로고침] 후 다시 눌러 주세요');
    var src = lt.src; check_(src);
    var dep = webDeps_(c.scriptId).filter(function (d) { return d.id === c.depId; })[0];
    if (!dep) throw new Error('웹앱 배포를 못 찾았어요. [설정]에서 다시 골라 주세요');
    var files = api_('get', 'projects/' + c.scriptId + '/content').files || [];
    codeFile_(files).source = src;                                   // Code.gs 만 교체, 나머지 파일은 그대로
    api_('put', 'projects/' + c.scriptId + '/content', { files: files });
    var desc = ('배포기 · ' + lt.msg).slice(0, 90) + ' · ' + lt.sha.slice(0, 7);
    var v = api_('post', 'projects/' + c.scriptId + '/versions', { description: desc }).versionNumber;
    setDep_(c.scriptId, c.depId, v, desc);
    props_().setProperty('PREV', String(dep.ver));
    log_({ at: new Date().toISOString(), kind: '배포', from: dep.ver, to: v, sha: lt.sha.slice(0, 7), msg: lt.msg });
    return { ok: true, ver: v, from: dep.ver, msg: lt.msg };
  } finally { lock.releaseLock(); }
}

function rollback() {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var c = cfg_(); if (!c.prev) throw new Error('되돌릴 이전 버전 기록이 없어요');
    var dep = webDeps_(c.scriptId).filter(function (d) { return d.id === c.depId; })[0];
    if (!dep) throw new Error('웹앱 배포를 못 찾았어요');
    var to = +c.prev, old = api_('get', 'projects/' + c.scriptId + '/content?versionNumber=' + to).files || [];
    api_('put', 'projects/' + c.scriptId + '/content', { files: old });   // 편집기 코드도 그 버전으로
    setDep_(c.scriptId, c.depId, to, '배포기 · 되돌리기 → v' + to);
    props_().setProperty('PREV', String(dep.ver));                       // 한 번 더 누르면 다시 앞으로
    log_({ at: new Date().toISOString(), kind: '되돌리기', from: dep.ver, to: to });
    return { ok: true, ver: to, from: dep.ver };
  } finally { lock.releaseLock(); }
}

function setDep_(id, depId, v, desc) {
  api_('put', 'projects/' + id + '/deployments/' + depId,
    { deploymentConfig: { scriptId: id, versionNumber: v, manifestFileName: 'appsscript', description: desc } });
}
function log_(e) {
  var h = JSON.parse(props_().getProperty('HIST') || '[]'); h.unshift(e);
  props_().setProperty('HIST', JSON.stringify(h.slice(0, 10)));
}

/* ---------- 화면 ---------- */
var PAGE_ = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>' +
':root{--bg:#10151b;--card:#18202a;--fg:#e9eef3;--sub:#9aa7b4;--line:#2a3542;--gold:#e3b25a;--ok:#5cc488;--bad:#ef7a6e}' +
'*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,"Noto Sans KR",sans-serif}' +
'main{max-width:520px;margin:0 auto;padding:18px 16px 40px}h1{font-size:20px;margin:0 0 4px}.sub{color:var(--sub);font-size:13px}' +
'.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin:12px 0}' +
'.row{display:flex;justify-content:space-between;gap:10px;margin:4px 0;font-size:14.5px}.row span{color:var(--sub)}.row b{text-align:right;word-break:break-all}' +
'button{font:inherit;font-weight:700;border-radius:12px;border:1px solid var(--line);background:#222c38;color:var(--fg);padding:12px;width:100%;margin-top:8px}' +
'button.go{background:var(--gold);color:#1a1206;border-color:var(--gold);font-size:18px;padding:16px}button:disabled{opacity:.45}' +
'input,select{font:inherit;width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:#0e1318;color:var(--fg);margin:4px 0 8px}' +
'.msg{padding:10px 12px;border-radius:10px;margin:10px 0;font-weight:600}.msg.ok{background:rgba(92,196,136,.15);color:var(--ok)}.msg.bad{background:rgba(239,122,110,.15);color:var(--bad)}.msg.info{background:rgba(227,178,90,.12);color:var(--gold)}' +
'ul{padding-left:18px;margin:6px 0;font-size:13px;color:var(--sub)}a{color:var(--gold)}[hidden]{display:none!important}' +
'</style></head><body><main><h1>🚀 탑 당구장 배포기</h1><div class="sub">GitHub 최신 서버 코드 → 게임 서버에 새 버전으로 배포</div>' +
'<div id="msg" class="msg info">확인하는 중…</div>' +
'<div id="setup" class="card" hidden><b>⚙ 설정</b>' +
'<div class="sub">게임 서버 프로젝트 → ⚙ 프로젝트 설정 → <b>스크립트 ID</b> 복사 (편집기 주소를 통째로 붙여도 돼요)</div>' +
'<input id="sid" placeholder="스크립트 ID" autocomplete="off"><div id="pickBox" hidden><div class="sub">게임 웹앱 배포를 골라 주세요</div><select id="dep"></select></div>' +
'<details><summary class="sub">브랜치 (보통 그대로)</summary><input id="br"></details>' +
'<button id="saveB">저장</button></div>' +
'<div id="stat" class="card" hidden><b>지금 상태</b><div id="rows"></div>' +
'<button id="goB" class="go" disabled>🚀 배포</button><button id="reB">🔄 새로고침</button><button id="rbB" hidden>↩ 되돌리기</button></div>' +
'<div id="histC" class="card" hidden><b>최근 기록</b><ul id="hist"></ul></div>' +
'<button id="cfgB" class="sub" style="background:none;border:none;color:var(--sub);font-weight:400">⚙ 설정 바꾸기</button>' +
'</main><script>' +
'var S=null,$=function(i){return document.getElementById(i)};' +
'function say(t,k){var m=$("msg");m.textContent=t;m.className="msg "+(k||"info");m.hidden=!t}' +
'function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]})}' +
'function kst(s){if(!s)return"";var d=new Date(s);return (d.getMonth()+1)+"/"+d.getDate()+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")}' +
'function busy(b){["goB","reB","rbB","saveB"].forEach(function(i){$(i).disabled=b})}' +
'function run(fn,arg,ok){busy(true);var r=google.script.run.withSuccessHandler(function(x){busy(false);ok(x)}).withFailureHandler(function(e){busy(false);say("❌ "+(e&&e.message||e),"bad");if(S)draw(S,true)});arg===undefined?r[fn]():r[fn](arg)}' +
'function load(){say("확인하는 중…");run("status",undefined,function(x){draw(x)})}' +
'function showSetup(x){$("setup").hidden=false;$("sid").value=(x&&x.cfg.scriptId)||"";$("br").value=(x&&x.cfg.branch)||"";' +
' var d=(x&&x.deps)||[];$("pickBox").hidden=d.length<2;$("dep").innerHTML=d.map(function(p){return"<option value=\\""+p.id+"\\""+(p.id===x.cfg.depId?" selected":"")+">v"+p.ver+" · "+esc(p.desc||"(설명 없음)")+" · "+kst(p.at)+"</option>"}).join("")}' +
'function draw(x,keepMsg){S=x;$("setup").hidden=true;$("stat").hidden=true;' +
' var h=x.hist||[];$("histC").hidden=!h.length;$("hist").innerHTML=h.map(function(e){return"<li>"+kst(e.at)+" · "+e.kind+" v"+e.from+" → v"+e.to+(e.msg?" · "+esc(e.msg):"")+"</li>"}).join("");' +
' if(x.need==="setup"){say(x.self?"❌ 지금 들어간 ID는 배포기 자신의 ID예요. 게임 서버 프로젝트의 스크립트 ID로 바꿔 주세요":"처음이에요. 게임 서버 스크립트 ID를 넣어 주세요",x.self?"bad":"");showSetup(x);return}' +
' if(x.need==="deploy"){say("게임 서버에 웹앱 배포가 없어요. 편집기에서 한 번 배포해 주세요","bad");showSetup(x);return}' +
' if(x.need==="pick"){say("웹앱 배포가 여러 개예요. 게임에 쓰는 것을 골라 주세요");showSetup(x);return}' +
' $("stat").hidden=false;var L=x.latest,D=x.diff,d=x.dep;' +
' $("rows").innerHTML="<div class=row><span>지금 게임 서버</span><b>v"+d.ver+" · "+kst(d.at)+"</b></div>"+' +
'  "<div class=row><span>GitHub 최신</span><b>"+esc(L.msg)+"</b></div><div class=row><span></span><b class=sub>"+kst(L.at)+" · "+L.sha.slice(0,7)+" · "+D.lines+"줄</b></div>"+' +
'  (x.same?"":"<div class=row><span>바뀌는 줄</span><b>+"+D.add+" / −"+D.del+"</b></div>");' +
' $("goB").disabled=x.same||!x.ok;$("goB").textContent=x.same?"✅ 이미 최신이에요":"🚀 v"+(d.ver)+" → 새 버전 배포";' +
' $("rbB").hidden=!x.cfg.prev;$("rbB").textContent="↩ 되돌리기 (v"+x.cfg.prev+" 로)";' +
' if(!keepMsg){if(!x.ok)say("❌ "+x.bad,"bad");else if(x.same)say("✅ 게임 서버가 이미 최신 코드예요","ok");else say("새 서버 코드가 있어요. [배포]를 누르세요")}}' +
'$("goB").onclick=function(){if(!S||!confirm("게임 서버에 새 코드를 배포할까요?\\n\\n"+S.latest.msg))return;say("배포하는 중… (10~20초)");' +
' run("deploy",S.latest.sha,function(r){say("✅ 배포 완료: v"+r.from+" → v"+r.ver+" · 게임 주소는 그대로예요","ok");run("status",undefined,function(x){draw(x,true)})})};' +
'$("rbB").onclick=function(){if(!S||!confirm("v"+S.cfg.prev+" 로 되돌릴까요?"))return;say("되돌리는 중…");' +
' run("rollback",undefined,function(r){say("↩ 되돌리기 완료: v"+r.from+" → v"+r.ver,"ok");run("status",undefined,function(x){draw(x,true)})})};' +
'$("reB").onclick=load;$("cfgB").onclick=function(){showSetup(S)};' +
'$("saveB").onclick=function(){say("저장하는 중…");run("saveSetup",{scriptId:$("sid").value,branch:$("br").value,depId:$("pickBox").hidden?"":$("dep").value},function(x){draw(x)})};' +
'load();</script></body></html>';
