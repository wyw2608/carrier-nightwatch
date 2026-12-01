// Display geometry is in panel coordinates. The simulation owns all instrument readings.
function gearIndication(){
  if(g.gear && g.gearTravel>=.99)return '已放稳';
  if(!g.gear && g.gearTravel<=.01)return '已收起';
  return g.gear?'放下中':'收起中';
}

const cockpitFooter=document.querySelector('footer');
function drawFlightInstruments(){
  const night=g.timeOfDay==='night';
  const ink=night?'#bdcebd':'#e0e6d8', muted=night?'#859e99':'#9dada7';
  const green=night?'#81d8a0':'#a2f3b6',amber='#eeb46b';
  const gear=gearIndication();
  const moving=gear==='放下中'||gear==='收起中';
  const captured=g.wire>0&&(g.phase==='arrest'||g.phase==='win');
  const hook=captured?'已挂索':g.hook?'已放下':'已收起';
  const gearLight=moving?amber:g.gear?green:null;
  const air=['climb','combat','return','approach'].includes(g.phase);
  const vertical=air?g.vy:0;
  const signed=n=>(n>0?'+':'')+n.toFixed(1);
  const throttle=Math.round(g.throttle*100);
  const bottom=H-cockpitFooter.offsetHeight-3;
  const compact=W<840;
  const width=compact?410:1128, height=compact?136:156;
  const availableWidth=compact?W-12:W*.9;
  const scale=Math.min(availableWidth/width,(H*.32-cockpitFooter.offsetHeight)/height,1.45);
  ctx.save();
  ctx.translate((W-width*scale)/2,bottom-height*scale);
  ctx.scale(scale,scale);
  ctx.textBaseline='middle';

  function plate(x,y,w,h,r,fill,edge){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke()}
  }
  function label(x,y,value,size,color=ink,align='center',bold=false){
    ctx.font=(bold?'bold ':'')+size+'px Consolas,"Microsoft YaHei",monospace';
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y)
  }
  function disc(x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color;ctx.fill()
  }
  function lamp(x,y,color){
    disc(x,y,6.6,'#050b0e');disc(x,y,5.3,'#54615f');
    ctx.save();if(color){ctx.shadowBlur=7;ctx.shadowColor=color}
    disc(x,y,4.2,color||'#233134');ctx.restore()
  }
  const metal=ctx.createLinearGradient(0,0,0,height);
  metal.addColorStop(0,night?'#26363a':'#49565a');metal.addColorStop(.14,'#2d393d');metal.addColorStop(1,'#17252b');
  plate(0,0,width,height,8,metal,'#667376');

  if(compact){
    plate(8,8,394,120,4,'#101c20','#455651');
    label(18,23,'高度 '+Math.round(g.y)+' m',16,ink,'left',true);
    label(175,23,'速度 '+Math.round(g.v),15,ink,'left');
    label(300,23,'油门 '+throttle+'%',15,ink,'left');
    label(18,49,'升降 '+signed(vertical)+' m/s',15,ink,'left');
    label(217,49,'俯仰 '+signed(g.pitch)+'°',15,ink,'left');
    line([17,65],[392,65],'#425457');
    lamp(24,83,gearLight);label(38,83,'起落架 '+gear,15,ink,'left');
    lamp(216,83,g.hook?green:null);label(231,83,'尾钩 '+hook,15,ink,'left');
    line([17,98],[392,98],'#425457');
    label(18,113,'导弹 '+g.missiles,15,g.missiles?green:amber,'left');
    label(139,113,'机炮 '+g.rounds,15,g.rounds?green:amber,'left');
    label(277,113,'燃油 '+Math.ceil(g.fuel)+'%',15,g.fuel<=20?amber:green,'left');
    ctx.restore();return
  }

  // Each dial has an engraved bezel, a fixed scale and a live numeric window.
  const cy=68,r=54;
  function bezel(x){
    disc(x,cy,r+5,'#111a1e');disc(x,cy,r+3,night?'#4b595b':'#687778');
    disc(x,cy,r+1,'#202a2e');disc(x,cy,r,'#0e191c')
  }
  function dial(x,title,value,min,max,fullCircle,readout){
    bezel(x);
    const start=fullCircle?-Math.PI/2:.76*Math.PI, sweep=fullCircle?TAU:1.48*Math.PI;
    const n=fullCircle?50:30;
    for(let i=0;i<=(fullCircle?n-1:n);i++){
      const theta=start+sweep*i/n,dx=Math.cos(theta),dy=Math.sin(theta),major=i%5===0;
      const inner=major?r-9:r-5;
      line([x+dx*inner,cy+dy*inner],[x+dx*(r-2),cy+dy*(r-2)],major?ink:muted,major?1.8:1);
      if(major)label(x+dx*(r-17),cy+dy*(r-17),String(Math.round(min+(max-min)*i/n)),11,ink)
    }
    label(x,cy+16,title,12,muted);
    const fraction=fullCircle?((value-min)%(max-min))/(max-min):clamp((value-min)/(max-min),0,1);
    const a=start+sweep*fraction,dx=Math.cos(a),dy=Math.sin(a);
    poly([[x-dy*2-dx*8,cy+dx*2-dy*8],[x+dy*2-dx*8,cy-dx*2-dy*8],[x+dx*(r-9),cy+dy*(r-9)]],ink);
    disc(x,cy,4,'#84908d');
    plate(x-45,130,90,21,3,'#051013','#485959');label(x,141,readout,16,green,'center',true)
  }
  dial(86,'速度',g.v,0,120,false,Math.round(g.v)+' m/s');
  // Zero is at twelve o'clock. Each pointer revolution covers 100 metres.
  dial(374,'海拔高度',Math.max(0,g.y),0,100,true,String(Math.round(g.y)).padStart(4,'0')+' m');
  const ax=230;
  bezel(ax);ctx.save();ctx.beginPath();ctx.arc(ax,cy,r-2,0,TAU);ctx.clip();
  ctx.translate(ax,cy);ctx.rotate(-g.bank*Math.PI/180);ctx.translate(0,g.pitch*1.55);
  ctx.fillStyle=night?'#3c626e':'#527e90';ctx.fillRect(-150,-200,300,200);
  ctx.fillStyle=night?'#695344':'#846b53';ctx.fillRect(-150,0,300,200);
  line([-130,0],[130,0],ink,2);
  for(const degrees of [-20,-10,10,20]){const yy=-degrees*1.55;line([-12,yy],[12,yy],ink,1.2)}
  ctx.restore();
  line([ax-31,cy],[ax-9,cy],amber,3);line([ax+9,cy],[ax+31,cy],amber,3);disc(ax,cy,2.5,amber);
  label(ax,143,'姿态 · 俯仰 '+signed(g.pitch)+'°',13,ink);

  plate(455,13,202,129,5,'#111e21','#556561');
  label(469,33,'垂直速度',14,muted,'left');label(641,33,'m/s',13,muted,'right');
  label(469,58,signed(vertical),27,vertical< -5.2&&g.phase==='approach'?amber:green,'left',true);
  line([468,81],[645,81],'#39494b');
  label(469,101,'油门',14,muted,'left');label(642,101,throttle+'%',18,ink,'right',true);
  for(let i=0;i<20;i++){ctx.fillStyle=(i+.5)*5<=throttle?(i>=17?amber:green):'#2c3b3c';ctx.fillRect(469+i*8.6,117,6.2,10)}

  plate(673,13,269,129,5,'#172327','#566463');
  label(689,36,'起落架',16,ink,'left',true);
  label(689,61,gear,16,gearLight||muted,'left');
  // Nose and main gear share the single gear actuator used by this airframe.
  line([859,53],[888,53],'#586864',2);line([873.5,40],[873.5,53],'#586864',2);
  lamp(873.5,36,gearLight);lamp(855,55,gearLight);lamp(892,55,gearLight);
  line([687,81],[928,81],'#405153');
  label(689,111,'尾钩',16,ink,'left',true);label(755,111,hook,16,g.hook?green:muted,'left');
  lamp(892,111,g.hook?green:null);
  plate(954,13,157,129,5,'#101c20','#556561');
  label(966,35,'导弹',15,muted,'left');label(1098,35,g.missiles+' 枚',18,g.missiles?green:amber,'right',true);
  label(966,65,'机炮',15,muted,'left');label(1098,65,g.rounds+' 发',18,g.rounds?green:amber,'right',true);
  line([966,84],[1098,84],'#405153');
  label(966,103,'燃油',15,muted,'left');label(1098,103,Math.ceil(g.fuel)+'%',18,g.fuel<=20?amber:green,'right',true);
  ctx.fillStyle='#344448';ctx.fillRect(966,120,132,6);
  ctx.fillStyle=g.fuel<=20?amber:green;ctx.fillRect(966,120,132*g.fuel/100,6);
  for(const x of [8,width-8])for(const y of [8,height-8]){
    disc(x,y,3.1,'#83908f');line([x-1.7,y+1],[x+1.7,y-1],'#293739',1)
  }
  ctx.restore()
}
