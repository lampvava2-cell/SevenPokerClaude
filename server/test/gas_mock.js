// 개발용: Apps Script(Code.gs)를 Node에서 돌려보기 위한 가짜 구글 서비스 (시트·속성·캐시·잠금·드라이브)
const fs = require('fs'), vm = require('vm'), path = require('path');
function makeGAS(gameHtml) {
  const sheets = {}; let ssCount = 0;
  const mkSheet = name => { const rows = []; return { name, rows,
    setName(n) { this.name = n; }, appendRow(r) { rows.push(r.slice()); },
    getRange(r, c, nr, nc) { return { getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] ?? '')); } return out; },
      setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, j) => rows[r - 1 + i][c - 1 + j] = x instanceof Date ? x.toISOString() : x); }); } }; } }; };
  const SpreadsheetApp = { create(name) { const id = 'ss' + (++ssCount), sh = mkSheet('Sheet1'); sheets[id] = { getId: () => id, getSheets: () => [sh], getSheetByName: n => sh.name === n ? (sh.getParent = () => ({ getUrl: () => 'https://docs/' + id }), sh) : null }; return sheets[id]; },
    openById(id) { if (!sheets[id]) throw new Error('no'); return sheets[id]; } };
  const P = {}; const PropertiesService = { getScriptProperties: () => ({ getProperty: k => P[k] ?? null, getProperties: () => Object.assign({}, P), setProperties(o) { Object.assign(P, o); }, setProperty(k, v) { P[k] = v; } }) };
  const C = {}; const CacheService = { getScriptCache: () => ({ get: k => C[k] ?? null, put(k, v) { C[k] = v; } }) };
  const LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
  const DriveApp = { getFilesByName: () => { let done = !gameHtml; return { hasNext: () => !done, next() { done = true; return { getLastUpdated: () => new Date(), getBlob: () => ({ getDataAsString: () => gameHtml }) }; } }; } };
  const HtmlService = { createHtmlOutput: h => { const o = { html: h, setTitle() { return o; }, addMetaTag() { return o; }, setXFrameOptionsMode() { return o; } }; return o; }, XFrameOptionsMode: { ALLOWALL: 1 } };
  const Logger = { log: m => logs.push(m) }, logs = [];
  const ctx = vm.createContext({ Logger, SpreadsheetApp, PropertiesService, CacheService, LockService, DriveApp, HtmlService, JSON, Math, Date, String });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
  return { logs, setup: () => ctx.setup(), api: req => JSON.parse(JSON.stringify(ctx.api(JSON.parse(JSON.stringify(req))))), doGet: () => ctx.doGet(), sheets, P }; }
module.exports = { makeGAS };
