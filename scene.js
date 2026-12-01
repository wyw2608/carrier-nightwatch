const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');let W,H,f,horizon,cx,cam,yaw,faces=[];
let seed=202608;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const ripples=Array.from({length:1250},()=>[random(),random(),random()]),clouds=Array.from({length:140},()=>[random(),random(),random()]);
function poly(points,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fill()}
function line(a,b,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()}
function cameraPoint([x,y,z]){x-=cam[0];z-=cam[2];return [x*Math.cos(yaw)-z*Math.sin(yaw),y-cam[1],z*Math.cos(yaw)+x*Math.sin(yaw)]}
function screen(p){return [cx+p[0]*f/p[2],horizon-p[1]*f/p[2]]}
function at(x,y,z){let p=cameraPoint([x,y,z]);return p[2]>1?screen(p):null}
function face(points,color,layer=0){let pts=points.map(cameraPoint),cut=[];for(let i=0;i<pts.length;i++){let a=pts[i],b=pts[(i+1)%pts.length];if(a[2]>=1)cut.push(a);if((a[2]>=1)!==(b[2]>=1)){let t=(1-a[2])/(b[2]-a[2]);cut.push([mix(a[0],b[0],t),mix(a[1],b[1],t),1])}}if(cut.length>=3)faces.push({d:cut.reduce((s,p)=>s+p[2],0)/cut.length,layer,pts:cut.map(screen),color})}
const nightMaterials=new Map();
function moonlit(color){
 if(nightMaterials.has(color))return nightMaterials.get(color);
 let rgb=color.startsWith('#')?color.slice(1,7).match(/../g).map(c=>parseInt(c,16)):color.match(/[.\d]+/g).map(Number);
 const alpha=color.length===9&&color[0]==='#'?parseInt(color.slice(7),16)/255:(rgb[3]??1);
 const value='rgba('+Math.round(rgb[0]*.31)+','+Math.round(rgb[1]*.41)+','+Math.round(rgb[2]*.56)+','+alpha+')';
 nightMaterials.set(color,value);return value
}
function flush(){faces.sort((a,b)=>a.layer-b.layer||b.d-a.d);for(const a of faces)poly(a.pts,g.timeOfDay==='night'?moonlit(a.color):a.color);faces=[]}
const atmospheres={
 day:{sky:['#357ec0','#75b7e0','#afd8e9','#d0edf0'],sea:['#95cdd4','#59a9bf','#2e849f','#22627e'],body:'#ffffe9',halo:'#fffae1bc',height:.30,radius:.032,coast:'#779da8',cloud:'#f4faff70',glint:'#eaffffb0',ripple:'#bce3df60',shade:'#245b722a'},
 dusk:{sky:['#31556e','#849ca7','#eab399','#ffd199'],sea:['#9eaaaa','#6c9193','#346c79','#183f52'],body:'#ffedbc',halo:'#fff0bde0',height:.095,radius:.041,coast:'#75838b',cloud:'#d7b0a449',glint:'#ffd1989c',ripple:'#c1d9d245',shade:'#1d52674a'},
 night:{sky:['#081027','#132444','#273d5b','#345069'],sea:['#29465b','#1c354a','#11283b','#091b2d'],body:'#e0edfb',halo:'#c6e1ff45',height:.19,radius:.022,coast:'#1a2d40',cloud:'#7e96ad22',glint:'#accee970',ripple:'#789bb129',shade:'#05172855'}
};
const stars=Array.from({length:110},()=>[random(),random(),random()]);
function scenery(t){
  const palette=atmospheres[g.timeOfDay],night=g.timeOfDay==='night';
  const sky=ctx.createLinearGradient(0,0,0,horizon);
  [0,.55,.84,1].forEach((stop,i)=>sky.addColorStop(stop,palette.sky[i]));
  ctx.fillStyle=sky;ctx.fillRect(-W,-H,W*3,H+horizon+1);
  if(night){for(const [x,y,b] of stars){ctx.fillStyle=b>.6?'#d4e3f6a8':'#a6bed56b';ctx.fillRect(W*x,horizon-H*y*.68,1+b,1+b)}}
  const sunX=W*.78,sunY=horizon-H*palette.height,r=H*palette.radius;
  const halo=ctx.createRadialGradient(sunX,sunY,1,sunX,sunY,H*(night?.13:.26));halo.addColorStop(0,palette.halo);halo.addColorStop(1,'transparent');ctx.fillStyle=halo;ctx.fillRect(0,0,W,horizon);
  ctx.fillStyle=palette.body;ctx.beginPath();ctx.arc(sunX,sunY,r,0,7);ctx.fill();
  for(const [a,b,c] of clouds){let x=((a+t*.0006)%1.1-.05)*W,y=horizon*(.23+b*.68);ctx.fillStyle=palette.cloud;ctx.beginPath();ctx.ellipse(x,y,W*(.013+c*.06),H*(.001+c*.005),0,0,7);ctx.fill()}
  let coast=[[0,horizon+3]];for(let i=0;i<=120;i++){let x=i/120;coast.push([W*x,horizon-H*(.006+.018*Math.sin(x*19)**4+.006*Math.sin(i*1.19))])}coast.push([W,horizon+3]);poly(coast,palette.coast);
  const sea=ctx.createLinearGradient(0,horizon,0,H);[0,.17,.59,1].forEach((stop,i)=>sea.addColorStop(stop,palette.sea[i]));ctx.fillStyle=sea;ctx.fillRect(-W,horizon,W*3,2*H-horizon);
  for(const [a,b,c] of ripples){let q=(b+t*.013)%1,y=horizon+(H-horizon)*q*q,x=W*((a+Math.sin(t*.4+c*22)*.002)%1),glint=Math.abs(x-sunX)<W*(.025+.15*q)*c;ctx.fillStyle=glint?palette.glint:c>.5?palette.ripple:palette.shade;ctx.fillRect(x,y,1+(3+26*c)*q*q,.65+q*1.5)}
}
function deckLights(height){
 function lamp(x,z,color){
  const pos=cameraPoint([x,height+.13,z]);if(pos[2]<2)return;const [sx,sy]=screen(pos);
  const r=clamp(f*.13/pos[2],.68,3.4);ctx.beginPath();ctx.fillStyle=color;ctx.arc(sx,sy,r,0,TAU);ctx.fill()
 }
 ctx.save();ctx.shadowBlur=6;ctx.shadowColor='#7adad7';
 for(let z=-125;z<=104;z+=14){lamp(-19,z,'#9acfe7');lamp(17,z,'#9acfe7');lamp(-7,z,'#99edba')}
 for(let x=-17;x<=3;x+=4)lamp(x,-128,'#ffc07b');ctx.restore()
}
function carrier(t){
 const y=14+Math.sin(t*.85)*.42;
 const outline=[[-22,-132],[22,-132],[27,-104],[27,-63],[32,-48],[32,47],[22,57],[19,115],[12,128],[-14,128],[-20,112],[-21,36],[-33,16],[-33,-63],[-24,-81]];
 const dp=(x,z,l=0)=>[x,y+l,z];
 for(let i=0;i<outline.length;i++){let a=outline[i],b=outline[(i+1)%outline.length];face([dp(...a),dp(...b),[b[0]*.74,1,b[1]*.95],[a[0]*.74,1,a[1]*.95]],i%4===0?'#455764':'#394c59')}
 face(outline.map(p=>dp(...p)),'#535d62',1);
 function strip(x1,z1,x2,z2,w,col){let l=Math.hypot(x2-x1,z2-z1),dx=(z2-z1)/l*w/2,dz=(x1-x2)/l*w/2;face([dp(x1-dx,z1-dz),dp(x2-dx,z2-dz),dp(x2+dx,z2+dz),dp(x1+dx,z1+dz)],col,2)}
 for(let side of [-18,4])strip(side,-130,side,100,.65,'#e5ddd1');
 for(let z=-128;z<105;z+=13)strip(-7,z,-7,z+6,.85,'#fff3cd');
 for(let z=-126;z<104;z+=11){strip(-21,z,-21,z+1,.95,'#ffcf71');strip(18,z,18,z+1,.95,'#ffcf71')}
 strip(7,-110,7,106,.65,'#e8bc6f');strip(8,-110,8,106,.35,'#212f39');
 for(const z of wires)strip(-19,z,5,z,1.35,'#171f24');
 for(let x=-16;x<=3;x+=3)strip(x,-127,x,-116,1.25,'#f3ecdb');
 function box(x,z,w,d,bot,top,cols){
 const b=[[x-w,bot,z-d],[x+w,bot,z-d],[x+w,bot,z+d],[x-w,bot,z+d]],a=b.map(p=>[p[0],top,p[2]]);
 for(let i=0;i<4;i++)face([a[i],a[(i+1)%4],b[(i+1)%4],b[i]],cols[i%cols.length],3);
 face(a,'#a6aca7',3)}
 box(22,9,5,20,y,y+11,['#69808a','#516570']);box(22,9,4,12,y+11,y+21,['#80949a','#5d707b']);box(22,8,5,11,y+16,y+19,['#354951','#405965']);box(22,10,1,2,y+21,y+37,['#5c747b']);box(22,10,6,.55,y+30,y+31,['#687c80']);
 for(const side of [-1,1])face([[side*16,.2,-122],[side*32,.2,-185],[side*47,.2,-310],[side*34,.2,-255]],'#b6d5c67a',-1);
 flush();if(g.timeOfDay==='night')deckLights(y)
}
const TAU=2*Math.PI;
function shade(rgb,k){return 'rgb('+rgb.map(c=>Math.round(clamp(c*k,0,255))).join(',')+')'}
function jet(x,y,z,s,bank,pitch,enemy=false,angle=0,gear=0,hook=false,power=0,time=0,spin=0){
 const B=bank*Math.PI/180,P=pitch*Math.PI/180;
 function v([a,b,c]){let bx=a*Math.cos(B)+b*Math.sin(B),by=-a*Math.sin(B)+b*Math.cos(B),yy=by*Math.cos(P)+c*Math.sin(P),zz=c*Math.cos(P)-by*Math.sin(P);return [x+s*(bx*Math.cos(angle)+zz*Math.sin(angle)),y+s*yy,z+s*(zz*Math.cos(angle)-bx*Math.sin(angle))]}
 const part=(p,col)=>face(p.map(v),col);
 function join(rings,palette){for(let j=1;j<rings.length;j++)for(let i=0;i<rings[j].length;i++){let n=(i+1)%rings[j].length;part([rings[j-1][i],rings[j-1][n],rings[j][n],rings[j][i]],palette(i,j))}}
 // Cross sections also define the canopy and the engine casings.
 function loft(cx,sections,base,count=14){
  let rings=sections.map(([z,cy,w,h])=>Array.from({length:count},(_,i)=>[cx+w*Math.cos(i*TAU/count),cy+h*Math.sin(i*TAU/count),z]));
  join(rings,(i,j)=>shade(base,.78+.23*Math.sin((i+.5)*TAU/count)+.12*Math.cos((i+.5)*TAU/count)+.025*(j%2)));
 }
 function rod(a,b,r,c){const len=Math.hypot(...b.map((n,i)=>n-a[i])),d=b.map((n,i)=>(n-a[i])/len);
  const l=Math.hypot(d[1],d[2])||1,u=[0,d[2]/l,-d[1]/l],w=[d[1]*u[2]-d[2]*u[1],-d[0]*u[2],d[0]*u[1]];
  join([a,b].map(pt=>Array.from({length:8},(_,i)=>pt.map((n,j)=>n+r*(u[j]*Math.cos(i*TAU/8)+w[j]*Math.sin(i*TAU/8))))),i=>shade(c,.82+.18*Math.cos(i*TAU/8)))}
 function wheel(wx,wy,wz,r,width){
  const count=20;
  const profile=[[-1,.09],[-1,.48],[-.94,.56],[-1,.73],[-.8,.93],[-.46,1],[.46,1],[.8,.93],[1,.73],[.94,.56],[1,.48],[1,.09]];
  const rings=profile.map(([u,h])=>Array.from({length:count},(_,i)=>[wx+u*width,wy+r*h*Math.cos(i*TAU/count+spin),wz+r*h*Math.sin(i*TAU/count+spin)]));
  join(rings,(i,j)=>{const hub=j<=2||j>=10;return shade(hub?(j===1||j===11?i%4===0?[68,78,80]:[161,165,156]:[94,99,96]):[36,40,42],.85+.18*Math.cos((i+.5)*TAU/count+spin)+.06*(j%3))});
  part(rings[0],'#49514f');part(rings.at(-1),'#49514f')
 }
 const skin=enemy?[154,107,91]:[153,164,166];
 loft(0,[[-5.6,0,.7,.48],[-3,.05,1.27,.72],[.6,.12,1.22,.77],[3.6,.18,.81,.62],[5.65,.13,.53,.43],[8,.06,.025,.025]],skin);
 loft(0,[[.12,.66,.42,.12],[.8,.8,.68,.49],[1.95,.87,.71,.67],[3.12,.77,.54,.39],[3.8,.68,.22,.09]], [67,107,122]);
 loft(0,[[1,.83,.70,.56],[1.11,.83,.70,.58]],skin);
 for(const k of [-1,1]){
  const wing=(coords,col)=>part(coords.map(([a,b,c])=>[a*k,b,c]),col);
  wing([[.85,.23,3],[2.3,.12,1.15],[7.2,-.12,-2.7],[7.05,-.14,-3.5],[2.1,.03,-3.05],[.8,.18,-2.4]],shade(skin,k===1?1.01:.9));
  wing([[2.5,.06,-2.2],[6.76,-.1,-3.03],[6.74,-.12,-3.4],[2.4,.05,-2.94]],'#74858a');
  wing([[6.72,-.08,-2.4],[7.2,-.11,-2.7],[7.05,-.12,-3.5],[6.62,-.1,-3.46]],'#a9794e');
  wing([[.85,.14,-3.4],[3.85,.1,-5.5],[3.53,.08,-6.21],[1,.23,-5.63]],'#89999f');
  wing([[1,.5,-4.8],[1.53,2.8,-5.65],[2.07,3.13,-5.62],[2.11,3.18,-4.95],[1.22,.62,-2.84]],'#6a808a');
  wing([[1.56,2.72,-5.52],[2.04,3.07,-5.5],[2.08,2.94,-4.98],[1.54,2.58,-5.12]],'#bac3c1');
  loft(k*.88,[[-5.74,-.05,.52,.52],[-5.12,-.04,.67,.62],[-3.9,.01,.70,.66],[-.85,-.03,.67,.55],[1.5,-.13,.47,.39]],skin);
  loft(k*.88,[[-5.85,-.05,.47,.45],[-5.35,-.05,.59,.54],[-4.95,-.04,.62,.56]],[82,86,89]);
  const ring=Array.from({length:16},(_,i)=>[k*.88+.45*Math.cos(i*TAU/16),-.05+.43*Math.sin(i*TAU/16),-5.86]);
  part(ring,power>.65?'#c27957':'#303336');
 }
 if(gear>.025){
  for(const k of [-1,1]){const ax=k*(1.05+gear*.62),ay=-.22-1.22*gear,az=-1.44+(1-gear)*1.25;
   rod([k*1.02,-.13,-.84],[ax,ay,az],.095,[182,192,189]);rod([k*.98,-.1,-2.23],[ax,ay+.22,az],.065,[119,134,137]);wheel(ax,ay,az,.56,.195)}
  const ny=-.27-gear*1.32,nz=3.52-(1-gear)*1.35;
  rod([0,-.24,3.05],[0,ny,nz],.09,[184,190,187]);rod([0,-.2,3.95],[0,ny+.27,nz],.055,[125,143,145]);
  for(const k of [-1,1])wheel(k*.155,ny,nz,.40,.105)
 }
 if(hook)rod([0,-.25,-4.65],[0,-1.64,-6.65],.065,[185,178,151]);
 flush();
 if(power>.04){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const k of [-1,1]){
   const pulse=.93+.07*Math.sin(time*37+k),length=(.36+5.1*power**2)*pulse;
   const project=(dx,dy,dz)=>at(...v([k*.88+dx,-.05+dy,-5.88-dz]));
   const root=project(0,0,0),tip=project(0,0,length),side=project(.45,0,0);
   if(!root||!tip||!side)continue;const radius=Math.max(1,Math.hypot(side[0]-root[0],side[1]-root[1]));
   const dx=tip[0]-root[0],dy=tip[1]-root[1],span=Math.hypot(dx,dy);
   if(span>1){const nx=-dy/span,ny=dx/span;
    for(const [width,opacity] of [[1.1,.20],[.64,.34]]){let a=radius*width;
     const flow=ctx.createLinearGradient(...root,...tip);flow.addColorStop(0,'rgba(255,186,132,'+opacity*power+')');flow.addColorStop(.28,'rgba(164,175,255,'+opacity*power+')');flow.addColorStop(1,'rgba(96,143,242,0)');
     ctx.beginPath();ctx.moveTo(root[0]+nx*a,root[1]+ny*a);ctx.quadraticCurveTo(root[0]+dx*.58+nx*a*.8,root[1]+dy*.58+ny*a*.8,...tip);ctx.quadraticCurveTo(root[0]+dx*.58-nx*a*.8,root[1]+dy*.58-ny*a*.8,root[0]-nx*a,root[1]-ny*a);ctx.closePath();ctx.fillStyle=flow;ctx.fill()
    }
   }
   for(let i=12;i>=0;i--){const u=i/12,pos=project(0,0,length*u),r=radius*(1.24-.9*u);if(!pos)continue;
    const glow=ctx.createRadialGradient(...pos,0,...pos,r);glow.addColorStop(0,i<4?'rgba(255,178,86,'+power*.68+')':'rgba(125,172,255,'+power*.20+')');glow.addColorStop(.56,'rgba(104,116,240,'+power*.17+')');glow.addColorStop(1,'rgba(85,110,230,0)');ctx.fillStyle=glow;ctx.fillRect(pos[0]-r,pos[1]-r,r*2,r*2)}
  }ctx.restore()
 }
}
function cockpitPanel(){
 const tint=ctx.createLinearGradient(0,H*.68,0,H);tint.addColorStop(0,'#354347');tint.addColorStop(.2,'#1b292e');tint.addColorStop(1,'#0c151a');
 // The canopy bows stay fixed to the aircraft as the sea horizon banks.
 for(let side of [-1,1]){ctx.save();if(side===1){ctx.translate(W,0);ctx.scale(-1,1)}
  ctx.beginPath();ctx.moveTo(0,H*.86);ctx.bezierCurveTo(W*.022,H*.53,W*.12,H*.23,W*.28,0);ctx.lineTo(W*.30,0);ctx.bezierCurveTo(W*.15,H*.26,W*.055,H*.61,W*.035,H*.88);ctx.closePath();ctx.fillStyle='#2d3c42';ctx.fill();ctx.strokeStyle='#8a9896';ctx.lineWidth=2;ctx.stroke();ctx.restore()}
 poly([[0,H*.84],[W*.19,H*.77],[W*.32,H*.73],[W*.68,H*.73],[W*.81,H*.77],[W,H*.84],[W,H],[0,H]],tint);
 line([W*.32,H*.731],[W*.68,H*.731],'#9fa7a0',2);
 // Combiner glass and a fixed reference mark for judging deck alignment.
 const glass=[[W*.425,H*.725],[W*.413,H*.485],[W*.43,H*.446],[W*.57,H*.446],[W*.587,H*.485],[W*.575,H*.725]];
 poly(glass,'rgba(95,174,147,.07)');for(let i=0;i<glass.length;i++)line(glass[i],glass[(i+1)%glass.length],'rgba(173,219,195,.45)',1);
 const my=H*.53;line([W*.469,my],[W*.49,my],'#b8f5bb',1.6);line([W*.51,my],[W*.531,my],'#b8f5bb',1.6);line([W*.5,my-4],[W*.5,my+3],'#b8f5bb',1.4);ctx.textAlign='start';
 drawFlightInstruments()
}
function missileSmoke(){
 for(const p of g.smoke){
  const drift=p.age*p.age;
  const depth=cameraPoint([p.x+drift*Math.sin(p.z*.05),p.y+drift*.6,p.z]);
  if(depth[2]<2)continue;
  const [x,y]=screen(depth),fade=1-p.age/1.35;
  const radius=clamp((.6+p.age*2.5)*f/depth[2],1,48);
  const mist=ctx.createRadialGradient(x,y,0,x,y,radius);
  mist.addColorStop(0,(p.hostile?'rgba(235,211,185,':'rgba(212,219,218,')+(.46*fade)+')');
  mist.addColorStop(.5,'rgba(185,194,195,'+(.24*fade)+')');
  mist.addColorStop(1,'rgba(171,183,187,0)');
  ctx.fillStyle=mist;ctx.fillRect(x-radius,y-radius,2*radius,2*radius)
 }
}
function drawMissile(b,t){
 // The game projectile's mesh follows its current direction of travel.
 const horizontal=Math.hypot(b.dx,b.dz);
 const rx=horizontal>.001?b.dz/horizontal:1,rz=horizontal>.001?-b.dx/horizontal:0;
 function point(x,y,z){return [b.x+rx*x+b.dy*rz*y+b.dx*z,b.y+horizontal*y+b.dy*z,b.z+rz*x-b.dy*rx*y+b.dz*z]}
 const ring=(z,r)=>Array.from({length:8},(_,i)=>point(r*Math.cos(i*TAU/8),r*Math.sin(i*TAU/8),z));
 const body=[ring(-2,.23),ring(-1.65,.31),ring(.62,.31),ring(.83,.31),ring(1.35,.27),ring(2.5,.025)];
 const hostile=b.type==='incoming';
 const paint=[[91,100,103],[195,207,205],hostile?[187,74,50]:[204,153,79],[190,204,207],[114,134,146]];
 for(let j=1;j<body.length;j++)for(let i=0;i<8;i++){
  const n=(i+1)%8;face([body[j-1][i],body[j-1][n],body[j][n],body[j][i]],shade(paint[j-1],.84+.17*Math.sin((i+.5)*TAU/8)))
 }
 for(let i=0;i<4;i++){
  const a=(i+.5)*TAU/4;
  const fin=(r,z)=>point(Math.cos(a)*r,Math.sin(a)*r,z);
  face([fin(.23,-1.82),fin(.82,-1.94),fin(.75,-1.52),fin(.28,-.45)],i%2?'#99a7ae':'#7d919a')
 }
 face(body[0],'#9b6b4d');
 if(!hostile)flush();
 const base=at(...point(0,0,-2)),tip=at(...point(0,0,-4.9-.65*Math.sin(t*48)));
 if(base&&tip){
  const depth=cameraPoint([b.x,b.y,b.z])[2];
  const r=clamp(f*.29/Math.max(1,depth),1.6,22);
  const glow=ctx.createRadialGradient(...base,0,...base,r*2.4);
  glow.addColorStop(0,'#fff2a8');glow.addColorStop(.28,'#ffb867df');glow.addColorStop(1,'#ff7a2600');
  ctx.save();ctx.globalCompositeOperation='lighter';line(base,tip,'#f9bc7788',r*1.2);ctx.fillStyle=glow;ctx.fillRect(base[0]-r*2.4,base[1]-r*2.4,r*4.8,r*4.8);ctx.restore()
 }
 if(hostile){
  // From ahead the body occludes the core of the exhaust.
  flush();
  const p=at(b.x,b.y,b.z);
  if(p&&b.z>g.z){
    const size=clamp(f/(b.z-g.z)*1.7,5,16);
    ctx.strokeStyle='#ff9b77';ctx.lineWidth=1.4;
    for(let i=0;i<4;i++){const a=i*Math.PI/2;ctx.beginPath();ctx.arc(p[0],p[1],size+3,a+.16,a+.66);ctx.stroke()}
  }
 }
}
function render(t,demo){
 let dpr=Math.min(1.6,devicePixelRatio||1);W=canvas.clientWidth;H=canvas.clientHeight;
 if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)}ctx.setTransform(dpr,0,0,dpr,0,0);
 const inside=cockpit,showcase=demo&&!inside;
 f=Math.min(W*.83,H*.98);horizon=showcase?H*.40:inside?H*.53+f*Math.tan(g.pitch*Math.PI/180):H*(.43+g.pitch*.006);
 cx=W*(showcase?.60:.5);
 const offset=clamp((32-g.y)/16,0,1)*8;
 yaw=showcase?.32:inside?0:-Math.atan2(offset,24);
 cam=showcase?[-89,66,-194]:inside?[g.x,g.y+1.62,g.z+2.05]:[g.x+offset,g.y+mix(6.2,2.7,offset/8),g.z-24];
 ctx.save();
 if(inside){ctx.translate(W/2,H*.53);ctx.rotate(-g.bank*Math.PI/180);ctx.translate(-W/2,-H*.53)}
 scenery(t);carrier(t);
 if(showcase){jet(-27+Math.sin(t*.22)*2,52,-106,2,-8,3,false,-.67,1,false,.76,t);ctx.restore();return}
 if(!inside&&Math.abs(g.x)<21&&Math.abs(g.z)<117&&g.y<34){
  const h=14+Math.sin(t*.85)*.42+.01;
  face(Array.from({length:32},(_,i)=>[g.x+.9+5.8*Math.cos(TAU*i/32),h,g.z-.7+5*Math.sin(TAU*i/32)]),'rgba(17,28,32,'+(.3*clamp((34-g.y)/18,0,1))+')');flush()
 }
 missileSmoke();
 for(const e of g.foes){jet(e.x,e.y,e.z,1,Math.sin(e.age)*18,e.pitch,true,e.heading);const p=at(e.x,e.y,e.z);if(p){const r=clamp(4500/(e.z-cam[2]),10,38);ctx.strokeStyle=e===g.target&&g.locked>=.65?'#b8ffab':'#ffac83';ctx.lineWidth=1.5;ctx.strokeRect(p[0]-r,p[1]-r,2*r,2*r);ctx.fillStyle=ctx.strokeStyle;ctx.font='12px Consolas';ctx.fillText(e===g.target&&g.locked>=.65?'LOCK':'UAV',p[0]+r+3,p[1])}}
 for(const b of g.shots){
  if(b.type!=='gun'){drawMissile(b,t);continue}
  let a=at(b.x,b.y,b.z),end=at(b.x,b.y,b.z-8);if(a&&end)line(a,end,'#fff3a5',3)
 }
 for(const b of g.bursts){let p=at(b.x,b.y,b.z);if(p)for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#ffaa55':'#ffde87';ctx.globalAlpha=1-b.age;ctx.beginPath();ctx.arc(p[0]+Math.sin(i*12)*b.age*37,p[1]+Math.cos(i*9)*b.age*37,2+(1-b.age)*5,0,7);ctx.fill()}ctx.globalAlpha=1}
 if(!inside)jet(g.x,g.y,g.z,1,g.bank,g.pitch,false,0,g.gearTravel,g.hook,g.throttle,t,g.wheelAngle);
 if(g.phase==='combat'){let aim=at(g.x+g.vx*.45,g.y+Math.tan(g.pitch*Math.PI/180)*350,g.z+350+g.v);ctx.strokeStyle='#d3ffe1';ctx.beginPath();ctx.arc(...aim,10,0,7);ctx.stroke();line([aim[0]-16,aim[1]],[aim[0]-5,aim[1]],'#daffe4');line([aim[0]+5,aim[1]],[aim[0]+16,aim[1]],'#daffe4')}
 ctx.restore();if(inside)cockpitPanel();
 if(g.t-g.hitAt<.34){
  const flash=ctx.createRadialGradient(W/2,H/2,H*.18,W/2,H/2,Math.max(H,W)*.7);
  flash.addColorStop(0,'transparent');flash.addColorStop(1,'rgba(255,124,52,'+(.65*(1-(g.t-g.hitAt)/.34))+')');
  ctx.fillStyle=flash;ctx.fillRect(0,0,W,H)
 }
}
