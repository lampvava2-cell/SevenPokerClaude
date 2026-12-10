// 컴터 30샷 데모 만들기: 고른 단계의 컴터가 공이 멈춘 자리에서 30샷을 이어서 치는 걸 브라우저에서 실제로 생각하며 보여줌
// 사용: node engine/cpu/demo.js --out <폴더>   (→ <폴더>/cpu_demo.html 아티팩트용 · <폴더>/컴터30샷데모.html 공유용)
const fs = require('fs'), path = require('path'), C = require('./cpu.js');
const argv = process.argv.slice(2), opt = { out: '.' };
for (let i = 0; i < argv.length; i++) if (argv[i] === '--out') opt.out = argv[++i];
const tpl = fs.readFileSync(path.join(__dirname, 'demo_tpl.html'), 'utf8');
const lib = fs.readFileSync(path.join(__dirname, '..', 'physics3d.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'cpu.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'talk.js'), 'utf8');
const meta = { order: C.ORDER, levels: C.LEVELS, think: C.THINK_MS, aim: C.AIM_MS };
const body = tpl.replace('__META__', () => JSON.stringify(meta)).replace('/*__LIB__*/', () => lib.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync(opt.out, { recursive: true }); fs.writeFileSync(path.join(opt.out, 'cpu_demo.html'), body);
fs.writeFileSync(path.join(opt.out, '컴터30샷데모.html'), '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + body.replace('<div class="wrap">', '</head><body><div class="wrap">') + '\n</body></html>\n');
console.log('→', path.join(opt.out, 'cpu_demo.html'));
