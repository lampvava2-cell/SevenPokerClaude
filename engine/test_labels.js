// 제작자가 알려준 '정답 샷'(shot_labels/*.txt)으로 샷 이름 판정을 검사
// 파일 형식: '# label: <정답 이름 일부>' 줄 + 'CAROM_SHOT {...}' 줄.  사용: node test_labels.js
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => { const dir = path.join(__dirname, 'shot_labels'), files = fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort();
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.join(__dirname, 'index.html')); await p.waitForTimeout(300);
  let pass = 0;
  for (const f of files) { const txt = fs.readFileSync(path.join(dir, f), 'utf8'), label = (txt.match(/# label:\s*(.+)/) || [])[1].trim(), j = JSON.parse(txt.slice(txt.indexOf('{')));
    const got = await p.evaluate(j => { const P = Object.assign({}, params, j.params), ids = j.mode === 'four' ? ['w', 'y', 'r', 'r2'] : ['w', 'o', 'r'];
      const bs = j.before.map((b, k) => BP.makeBall(ids[k], b.x, b.y, P)), s = j.shot;
      const shot = { phi: s.phiDeg * Math.PI / 180, V: s.V, a: s.a, b: s.b, elev: s.elevDeg * Math.PI / 180, stroke: s.stroke, roll: s.roll };
      const res = BP.simulate(P, bs, shot); res.shot = shot; res.mode = j.mode; return (j.mode === 'four' ? classify4(res) : classify3(res)).join(' · '); }, j);
    // 정답은 '주 이름'(첫 번째 이름)에 있어야 통과
    const ok = got.split(' · ')[0].includes(label); if (ok) pass++; console.log(`${ok ? '✅' : '❌'} ${f}: 정답 '${label}' / 판정 '${got}'`); }
  console.log(`${pass}/${files.length} 통과`); await b.close(); process.exit(pass === files.length ? 0 : 1); })();
