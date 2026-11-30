// 역회전/순회전/무회전 반사각: 입사각(쿠션 기준)과 세기별. 거울반사 = 입사각, 90° 넘으면 들어온 쪽으로 되튐
const B=require('./physics3d.js');const P=B.DEFAULTS;const deg=r=>r*180/Math.PI;
function run(V,a,inc){const phi=inc*Math.PI/180;const b=[B.makeBall('w',1.0,inc<40?0.75:0.5,P),B.makeBall('o',-5,-5,P),B.makeBall('r',-6,-6,P)];b[1].still=b[2].still=true;
 const r=B.simulate({},b,{phi,V,a,b:0.15,elev:0.09});const e=r.events.find(e=>e.type==='cushion');if(!e)return '-';const f=r.frames,k=Math.round(e.t*240)+3;let j=k;while(j<f.length-1&&Math.hypot(f[j][0]-f[k][0],f[j][1]-f[k][1])<0.1)j++;
 return deg(Math.atan2(Math.abs(f[j][1]-f[k][1]),f[j][0]-f[k][0])).toFixed(0)+'°';}
console.log('입사각(쿠션 기준) | 큐 속도 | 순회전 / 무회전 / 역회전');
for(const inc of [80,70,45,30]) for(const V of [1.2,3,6]) console.log(String(inc).padStart(3)+'° |',String(V).padStart(3),'m/s |',[0.5,0,-0.5].map(a=>run(V,a,inc)).join(' / '));
