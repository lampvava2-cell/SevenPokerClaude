// 느린 쿠션 충돌에서 회전이 반사각에 주는 영향 측정 (45° 입사, 레일 기준 반사각)
const B=require('./physics3d.js');const P=B.DEFAULTS;const deg=r=>r*180/Math.PI;
function reb(V,a){const b=[B.makeBall('w',0.9,0.75,P),B.makeBall('o',-5,-5,P),B.makeBall('r',-6,-6,P)];b[1].still=b[2].still=true;
 const r=B.simulate({},b,{phi:Math.PI/4,V,a,b:0.2,elev:0.09});const e=r.events.find(e=>e.type==='cushion');if(!e)return '  -  ';const f=r.frames,k=Math.round(e.t*240)+3;
 let j=k;while(j<f.length-1&&Math.hypot(f[j][0]-f[k][0],f[j][1]-f[k][1])<0.08)j++;return {ang:deg(Math.atan2(Math.abs(f[j][1]-f[k][1]),Math.abs(f[j][0]-f[k][0]))),vn:e.speed};}
console.log('큐속도 | 쿠션 충돌속도 | 순회전 / 무회전 / 역회전 | 회전에 의한 각도 폭');
for(const V of [0.5,0.8,1.2,2,3.5]){const r=[0.5,0,-0.5].map(a=>reb(V,a));console.log(String(V).padEnd(5),'|',r[1].vn.toFixed(2),'m/s |',r.map(x=>x.ang.toFixed(0)+'°').join(' / '),'|',(r[2].ang-r[0].ang).toFixed(0)+'°');}
