const B=require('./physics3d.js');const P=B.DEFAULTS;
function draw(extra,bv,V,d,stroke){const balls=[B.makeBall('w',0.5,0.6,P),B.makeBall('o',0.5+d,0.6,P),B.makeBall('r',-5,-5,P)];balls[2].still=true;
 const r=B.simulate(extra,balls,{phi:0,V,a:0,b:bv,elev:5*Math.PI/180,stroke});const e=r.events.find(e=>e.type==='ball');const f=r.frames,k=Math.round(e.t*240);
 let mn=f[k][0];const e2=r.events.find(x=>x.type==="ball"&&x.t>e.t+0.01);const lim=e2?Math.round(e2.t*240):f.length;for(let i=k;i<lim;i++)mn=Math.min(mn,f[i][0]);return ((mn-f[k][0])*100).toFixed(0);}
for(const [nm,ex] of [['A + 회전효율0.9',{tipSpinEff:0.9,strokes:{...P.strokes,snap:{mass:0.44,tipE:0.70,roll:-0.08,spin:1.05}}}]]){console.log('== '+nm+' : 정면 충돌 후 뒤로 끌려온 거리(cm, -=후진)');
 for(const stroke of ['normal','snap']) for(const d of [0.5,1.0]) {let s=`  ${stroke} 거리${d}m 큐3m/s: `;for(const bv of [-0.1,-0.2,-0.3,-0.5])s+=` 하${Math.round(-bv*100)}→${draw(ex,bv,3,d,stroke)}`;console.log(s);}}
