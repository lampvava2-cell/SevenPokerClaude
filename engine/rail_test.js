// 쿠션 반사각(속도·회전별), 쿠션 튐 높이, 점프 높이 측정
const B=require('./physics3d.js');const P=B.DEFAULTS;const deg=r=>r*180/Math.PI;
function rebound(V,a){const b=[B.makeBall('w',0.9,0.3,P),B.makeBall('o',-5,-5,P),B.makeBall('r',-6,-6,P)];b[1].still=b[2].still=true;
 const r=B.simulate({},b,{phi:Math.PI/4,V,a,b:0.25,elev:0.09});const e=r.events.find(e=>e.type==='cushion');if(!e)return '-';const f=r.frames,k=Math.round(e.t*240)+3;
 let j=k;while(j<f.length-1&&Math.hypot(f[j][0]-f[k][0],f[j][1]-f[k][1])<0.15)j++;let mz=0;for(let i=k-3;i<Math.min(f.length,k+120);i++)mz=Math.max(mz,f[i][2]-P.R);
 return deg(Math.atan2(Math.abs(f[j][1]-f[k][1]),Math.abs(f[j][0]-f[k][0]))).toFixed(0)+'°'+(mz>0.0005?'(튐 '+(mz*1000).toFixed(0)+'mm)':'');}
console.log('45° 입사 → 반사각(레일 기준) [순회전 / 무회전 / 역회전]');
for(const V of [1.5,3,5,7]) console.log('  큐',V,'m/s:',[0.5,0,-0.5].map(a=>rebound(V,a)).join(' / '));
function jump(V,el){const b=[B.makeBall('w',0.5,0.6,P),B.makeBall('o',-5,-5,P),B.makeBall('r',-6,-6,P)];b[1].still=b[2].still=true;
 const r=B.simulate({},b,{phi:0,V,a:0,b:0,elev:el*Math.PI/180});let mz=0;for(const f of r.frames.slice(0,240))mz=Math.max(mz,f[2]-P.R);const off=r.events.filter(e=>e.type==='offtable').length;return (mz*1000).toFixed(0)+'mm'+(off?' 장외!':'');}
console.log('큐 기울기별 최고 점프 높이 [큐 3 / 6 / 8 m/s]');
for(const el of [5,10,15,25,35]) console.log('  ',el+'°:',[3,6,8].map(V=>jump(V,el)).join(' / '));
