// 보고서 공통 그림 도구: make_reports.py 가 각 보고서의 COMMON 자리표시에 넣음. D = 데이터 (mm, y 위쪽이 +)
const $ = id => document.getElementById(id);
const PT = 306, fmtP = x => (x / PT).toFixed(1) + 'P', ballN = mm => Math.max(1, Math.round(Math.abs(mm) / 61.5));
const sy = y => D.W - y, poly = p => p.map(q => q[0] + ',' + sy(q[1])).join(' ');
function frame(o) { o = o || {}; const { L, W } = D, r = 110, s = [];
  s.push(`<rect x="${-r}" y="${-r}" width="${L + 2 * r}" height="${W + 2 * r}" rx="40" fill="#4b2c16"/><rect x="-14" y="-14" width="${L + 28}" height="${W + 28}" rx="6" fill="#0d5a37"/><rect x="0" y="0" width="${L}" height="${W}" fill="#13784a"/>`);
  for (let i = 1; i < 8; i++) { const x = i * PT; s.push(`<path d="M${x} ${-r / 2 - 14}l10 14-10 14-10-14z M${x} ${W + r / 2 - 14}l10 14-10 14-10-14z" fill="#f4e3c0"/>`); if (o.nums !== false) s.push(`<text x="${x}" y="${W + r + 66}" text-anchor="middle" font-size="${o.nf || 50}" font-weight="700" fill="${o.nc || '#cfe0d4'}">${i}</text>`); }
  for (let i = 1; i < 4; i++) { const y = i * PT; s.push(`<path d="M${-r / 2} ${y - 14}l10 14-10 14-10-14z M${L + r / 2} ${y - 14}l10 14-10 14-10-14z" fill="#f4e3c0"/>`); }
  return s.join(''); }
const ball = (x, y, c, op) => `<circle cx="${x}" cy="${sy(y)}" r="${D.R}" fill="${c}" stroke="#0b3d24" stroke-width="3"${op ? ` opacity="${op}"` : ''}/>`;
const pline = (p, c, w, extra) => `<polyline points="${poly(p)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra || ''}/>`;
const label = (x, y, t, fs, anchor) => `<text x="${x}" y="${y}" text-anchor="${anchor || 'middle'}" font-size="${fs}" font-weight="800" fill="#fff" stroke="#0b4f30" stroke-width="10" paint-order="stroke">${t}</text>`;
/* 쿠션 이름 + 포인트: side 0 왼쪽 단쿠션, 1 오른쪽 단쿠션, 2 아래 장쿠션, 3 위 장쿠션 */
const railName = c => !c ? '멈춤' : c.side === 2 ? '아래 장쿠션 ' + fmtP(c.x) : c.side === 3 ? '위 장쿠션 ' + fmtP(c.x) : (c.side === 1 ? '오른쪽' : '왼쪽') + ' 단쿠션 ' + fmtP(c.y);
const railShort = c => !c ? '멈춤' : (c.side === 2 ? '아래 ' : c.side === 3 ? '위 ' : c.side === 1 ? '오른쪽 ' : '왼쪽 ') + fmtP(c.side >= 2 ? c.x : c.y);
