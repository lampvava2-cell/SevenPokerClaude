// 개발용: Apps Script(Code.gs)를 Node에서 돌려보기 위한 가짜 구글 서비스 (시트·속성·캐시·잠금·드라이브)
const fs = require('fs'), vm = require('vm'), path = require('path');
function makeGAS(gameHtml) {
  const sheets = {}; let ssCount = 0;
  const mkSheet = name => { const rows = []; const sh = { name, rows,
    setName(n) { sh.name = n; }, appendRow(r) { rows.push(r.slice()); }, getLastRow: () => rows.length, deleteRow(r) { rows.splice(r - 1, 1); },
    getRange(r, c, nr = 1, nc = 1) { return { getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] ?? '')); } return out; },
      getValue() { return (rows[r - 1] || [])[c - 1] ?? ''; },
      setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, j) => rows[r - 1 + i][c - 1 + j] = x instanceof Date ? x.toISOString() : x); }); } }; } }; return sh; };
  const SpreadsheetApp = { create(name) { const id = 'ss' + (++ssCount), list = [mkSheet('Sheet1')];
      sheets[id] = { getId: () => id, getUrl: () => 'https://docs/' + id, getSheets: () => list, getSheetByName: n => list.find(x => x.name === n) || null,
        deleteSheet(sh) { const i = list.indexOf(sh); if (i >= 0) list.splice(i, 1); }, insertSheet(n) { if (list.some(x => x.name === n)) throw new Error('dup sheet'); const sh = mkSheet(n); list.push(sh); return sh; } }; return sheets[id]; },
    openById(id) { if (!sheets[id]) throw new Error('no'); return sheets[id]; } };
  const ContentService = { createTextOutput: t => { const o = { text: t, setMimeType() { return o; } }; return o; }, MimeType: { JSON: 'json' } };
  const P = {}; const PropertiesService = { getScriptProperties: () => ({ getProperty: k => P[k] ?? null, getProperties: () => Object.assign({}, P), setProperties(o) { Object.assign(P, o); }, setProperty(k, v) { P[k] = v; }, deleteProperty(k) { delete P[k]; } }) };
  const C = {}; const CacheService = { getScriptCache: () => ({ get: k => C[k] ?? null, put(k, v) { C[k] = v; }, remove(k) { delete C[k]; }, getAll: ks => Object.fromEntries(ks.filter(k => k in C).map(k => [k, C[k]])) }) };
  const LockService = { getScriptLock: () => ({ waitLock() {}, tryLock() { return true; }, releaseLock() {} }) };
  const DriveApp = { getFilesByName: () => { let done = !gameHtml; return { hasNext: () => !done, next() { done = true; return { getLastUpdated: () => new Date(), getBlob: () => ({ getDataAsString: () => gameHtml }) }; } }; } };
  const HtmlService = { createHtmlOutput: h => { const o = { html: h, setTitle() { return o; }, addMetaTag() { return o; }, setXFrameOptionsMode() { return o; } }; return o; }, XFrameOptionsMode: { ALLOWALL: 1 } };
  const nc = require('crypto'), toBuf = v => typeof v === 'string' ? Buffer.from(v, 'utf8') : Buffer.from(v.map(x => x & 255)), toSigned = b => [...b].map(x => x > 127 ? x - 256 : x);
  const Utilities = { DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: (alg, v) => toSigned(nc.createHash(alg).update(toBuf(v)).digest()),
    computeHmacSha256Signature: (v, k) => toSigned(nc.createHmac('sha256', toBuf(k)).update(toBuf(v)).digest()),
    base64EncodeWebSafe: b => toBuf(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), getUuid: () => nc.randomUUID(), newBlob: str => ({ getBytes: () => toSigned(Buffer.from(String(str), 'utf8')) }) };
  const fetches = []; let pushCode = 201; const UrlFetchApp = { fetch: (url, o) => { fetches.push({ url, o }); return { getResponseCode: () => typeof pushCode === 'function' ? pushCode(url) : pushCode }; } };
  const Logger = { log: m => logs.push(m) }, logs = [];
  const ctx = vm.createContext({ BigInt, Utilities, UrlFetchApp, Logger, ContentService, SpreadsheetApp, PropertiesService, CacheService, LockService, DriveApp, HtmlService, JSON, Math, Date, String });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
  return { fetches, setPushCode: f => pushCode = f, ctx, logs, setup: () => ctx.setup(), api: req => JSON.parse(JSON.stringify(ctx.api(JSON.parse(JSON.stringify(req))))), doGet: e => ctx.doGet(e), sheets, P }; }
module.exports = { makeGAS };
