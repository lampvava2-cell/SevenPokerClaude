// 쿠션과 70°(법선에서 20°)로 입사. 반사 방향을 '레일 기준 각도'로: +면 정상 진행(입사의 반대쪽으로 나감), -면 들어온 쪽으로 되돌아감
const B=require('./physics3d.js');const P=B.DEFAULTS;const deg=r=>r*180/Math.PI;
function run(V,a,ex={},inc=70){const th=inc*Math.PI/180, phi=th; // +x 방향 성분(접선)과 +y(위 장쿠션 쪽)
 const b=[B.makeBall('w',1.0,0.6,P),B.makeBall('o',-5,-5,P),B.makeBall('r',-6,-6,P)];b[1].still=b[2].still=true;
 const r=B.simulate(ex,b,{phi,V,a,b:0.15,elev:0.09});const e=r.events.find(e=>e.type==='cushion');const f=r.frames,k=Math.round(e.t*240)+3;
 let j=k;while(j<f.length-1&&Math.hypot(f[j][0]-f[k][0],f[j][1]-f[k][1])<0.1)j++;const dx=f[j][0]-f[k][0],dy=f[j][1]-f[k][1];
 const ang=deg(Math.atan2(Math.abs(dy),dx)); // 0..180, 70=거울반사, >90 = 들어온 쪽으로 되돌아감
 return ang.toFixed(0)+'°'+(ang>90?'(역방향!)':'');}
for(const ex of [['현재',{}],['A 쿠션마찰0.11, 증폭0.3',{muCushion:0.11,slipGrip:0.3}],['B 쿠션마찰0.10, 증폭0',{muCushion:0.10,slipGrip:0}],['C 쿠션마찰0.12, 증폭0',{muCushion:0.12,slipGrip:0}]]) { console.log('== '+ex[0]+' (거울반사 = 70°, 90° 넘으면 들어온 쪽으로 되돌아감)');
 for(const V of [1.5,3,5]) console.log('  큐',V,'m/s  순회전(3시):',run(V,0.5,ex[1]),' 무회전:',run(V,0,ex[1]),' 역회전(9시):',run(V,-0.5,ex[1]));}
