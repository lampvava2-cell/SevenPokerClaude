const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); await p.route(/script\.google|api\.github|fonts|cdnjs/, r => r.abort());
  await p.goto('file:///home/user/SevenPokerClaude/web/out/vs.html'); await new Promise(r => setTimeout(r, 2500));
  const o = await p.evaluate(() => JSON.stringify(params)); require('fs').writeFileSync(process.argv[2], o); console.log(o.slice(0, 300)); await b.close(); })();
