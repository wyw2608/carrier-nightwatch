const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const wires=[-63,-49,-35,-21], keys=new Set();
let g, message='', messageUntil=0, fx=()=>{};
function say(s,seconds=4){message=s;messageUntil=g.t+seconds}
const opposition={
  low: {label:'低',interval:6.5,weave:5,climb:1,spacing:7,simultaneous:1,shotSpeed:94},
  medium: {label:'中',interval:4,weave:9,climb:2,spacing:5,simultaneous:2,shotSpeed:115},
  high: {label:'高',interval:2.6,weave:17,climb:4,spacing:3.5,simultaneous:2,shotSpeed:138}
};
function makeGame(practice=false,difficulty='medium',timeOfDay='dusk'){
  g={phase:'deck',practice,difficulty,timeOfDay,t:0,x:7,y:16,z:-105,v:0,vy:0,vx:0,pitch:0,bank:0,throttle:0,gear:true,gearTravel:1,wheelAngle:0,hook:false,hp:100,kills:0,missiles:6,shots:[],foes:[],bursts:[],gun:0,rocket:0,locked:0,target:null,serial:0,spawn:1,wire:0,tries:0};
  Object.assign(g,{threat:false,inbound:false,smoke:[],rounds:240,fuel:100,hitAt:-10,approachFuel:null});
  keys.clear();message='';if(practice)approach();else say('按住 W 将油门推到 90%，再按 C 弹射。',8);
}
function approach(){
  Object.assign(g,{phase:'approach',z:-805,x:9,y:63,v:65,vy:-2.9,vx:0,pitch:0,bank:0,throttle:.43,gear:false,gearTravel:0,hook:false,shots:[],foes:[],locked:0,target:null});
  g.approachFuel??=g.fuel;
  g.threat=false;g.inbound=false;g.smoke=[];g.tries++;say('开始最后进近。G 放轮，F 放钩，用短按方向键修正偏差。',6)
}
function end(ok,reason){g.threat=false;g.inbound=false;g.phase=ok?'win':'lost';g.reason=reason;fx(ok?'win':'hit')}
function press(k){
  if(k==='KeyC'&&g.phase==='deck'){
    if(g.throttle<.9)return say('弹射器待命：继续按 W 增加油门。');
    g.phase='launch';fx('launch');say('沿轨道加速。速度超过 55 后按住 ↓ 抬头，保持在 5° 至 15°。',5)
  }
  if(['climb','combat','approach','return'].includes(g.phase)){
    if(k==='KeyG')g.gear=!g.gear;if(k==='KeyF')g.hook=!g.hook;
    if(k==='KeyT'&&['return','approach'].includes(g.phase))approach();
  }
  if(k==='KeyX'&&g.phase==='combat'){
    if(!g.target||g.target.hp<=0||g.locked<.65)return say('将敌机保持在中央锁定圈内。',1.5);
    if(g.missiles<=0)return say('导弹已用尽，按住空格使用机炮。',2);
    if(g.rocket>0||g.shots.some(b=>b.type==='missile'&&b.target===g.target))return;
    const side=g.missiles%2===0?-1:1;
    g.missiles--;g.rocket=1;
    g.shots.push({type:'missile',x:g.x+side*3.5,y:g.y-.6,z:g.z+2,life:5,target:g.target,dx:0,dy:0,dz:1,smokeIn:0});
    fx('missile')
  }
}
function burst(o){g.bursts.push({x:o.x,y:o.y,z:o.z,age:0})}
function trail(b,dt){
  b.smokeIn-=dt;
  if(b.smokeIn>0)return;
  b.smokeIn+=.035;
  g.smoke.push({x:b.x-3*b.dx,y:b.y-3*b.dy,z:b.z-3*b.dz,age:0,hostile:b.type==='incoming'})
}
function hitEnemy(e,dmg){
  if(e.hp<=0)return;e.hp-=dmg;if(e.hp<=0){burst(e);g.kills++;fx('hit');say('命中目标　'+g.kills+' / 3',2)}
}
function combat(dt){
  const enemy=opposition[g.difficulty];
  g.spawn-=dt;g.rocket-=dt;g.gun-=dt;
  if(g.foes.length<enemy.simultaneous && g.serial<3 && g.spawn<=0){
    const n=g.serial++;g.spawn=enemy.spacing;g.foes.push({n,x:g.x+(n===1?-75:42),y:g.y+8,z:g.z+600,hp:3,fire:enemy.interval*.8,age:0,lockTime:0})
  }
  let target=null,best=.24;
  for(const e of g.foes){
    if(e.z<g.z-24){e.z=g.z+540;e.x=g.x+(e.n%2?-50:50);e.y=g.y+10;e.fire=enemy.interval*.5;e.lockTime=0}
    e.age+=dt;
    const vz=-Math.max(28,g.v*.44);
    const vx=clamp((g.x-e.x)*.13,-14,14)+Math.cos(e.age*.62+e.n)*enemy.weave;
    const vy=clamp((g.y-e.y)*.09,-7,7)+Math.sin(e.age*.7)*enemy.climb;
    e.x+=vx*dt;e.y+=vy*dt;e.z+=vz*dt;
    e.heading=Math.atan2(vx,vz);
    e.pitch=Math.atan2(vy,Math.hypot(vx,vz))*180/Math.PI;
    const dz=e.z-g.z, error=Math.hypot((e.x-g.x)/dz,(e.y-g.y)/dz-Math.tan(g.pitch*Math.PI/180));
    if(dz>15&&error<best){best=error;target=e}
    e.fire=Math.max(0,e.fire-dt);
    const tracking=e.fire<1.45&&dz>65&&Math.hypot(e.x-g.x,e.y-g.y)<dz*.48;
    e.lockTime=tracking?e.lockTime+dt:0;
    if(e.fire===0&&e.lockTime>=1.05){e.fire=enemy.interval;e.lockTime=0;const t=dz/(enemy.shotSpeed+g.v);
      const x=e.x+(e.n%2?-2.4:2.4),y=e.y-.4;
      g.shots.push({type:'incoming',x,y,z:e.z,vx:(g.x+g.vx*t*.5-x)/t,vy:(g.y+g.vy*t*.5-y)/t,vz:-enemy.shotSpeed,life:6,smokeIn:0});say('导弹来袭！',1.5)}
  }
  g.locked=target===g.target&&target?g.locked+dt:0;g.target=target;
  if(keys.has('Space')&&g.gun<=0&&g.rounds>0){g.rounds--;g.gun=.105;fx('gun');g.shots.push({type:'gun',x:g.x,y:g.y,z:g.z+6,vx:g.vx*.45,vy:Math.tan(g.pitch*Math.PI/180)*350,vz:350+g.v,life:2.2})}
  for(const b of g.shots){
    const prev=b.z;b.life-=dt;
    if(b.type==='missile'){const e=b.target;if(e.hp<=0){b.life=0;continue}
      const d=Math.hypot(e.x-b.x,e.y-b.y,e.z-b.z),step=Math.min(260,112+(5-b.life)*290)*dt;
      if(d<step+7){hitEnemy(e,3);b.life=0;continue}
      b.dx=(e.x-b.x)/d;b.dy=(e.y-b.y)/d;b.dz=(e.z-b.z)/d;
      b.x+=b.dx*step;b.y+=b.dy*step;b.z+=b.dz*step;
      trail(b,dt)
    }else{
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
      if(b.type==='incoming'){
        const speed=Math.hypot(b.vx,b.vy,b.vz);
        b.dx=b.vx/speed;b.dy=b.vy/speed;b.dz=b.vz/speed;
        trail(b,dt);
        if(b.z<=g.z+5&&prev>=g.z-8&&Math.hypot(g.x-b.x,g.y-b.y)<9){
          b.life=0;g.hp-=25;g.hitAt=g.t;burst(b);
          if(g.hp<=0){end(false,'机体受损，无法继续飞行。');return}
          fx('hit')
        }
      }
      if(b.type==='gun')for(const e of g.foes)if(prev<=e.z+6&&b.z>=e.z-6&&Math.hypot(e.x-b.x,e.y-b.y)<10){hitEnemy(e,1);b.life=0;break}
    }
  }
  g.shots=g.shots.filter(b=>b.life>0);g.foes=g.foes.filter(e=>e.hp>0);
  g.threat=g.foes.some(e=>e.lockTime>=.25);
  g.inbound=g.shots.some(b=>b.type==='incoming'&&b.z>g.z);
  if(g.kills===3&&!g.inbound){g.phase='return';g.inbound=false;g.shots=[];say('空域已清。按 T 转场至航母后方，接手最后进近。',999)}
  else if(g.kills<3&&!g.rounds&&!g.missiles&&!g.shots.some(b=>b.type!=='incoming'))end(false,'导弹和机炮弹药已耗尽，拦截任务结束。')
}
function step(dt){
  if(['lost','win'].includes(g.phase))return;
  g.t+=dt;g.bursts.forEach(b=>b.age+=dt);g.bursts=g.bursts.filter(b=>b.age<1);
  for(const p of g.smoke)p.age+=dt;
  g.smoke=g.smoke.filter(p=>p.age<1.35);
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  g.throttle=clamp(g.throttle+axis('KeyW','KeyS')*.36*dt,0,1);
  if(g.phase!=='arrest'){
    g.fuel=Math.max(0,g.fuel-(.035+.29*g.throttle*g.throttle)*dt);
    if(g.fuel===0)return end(false,'燃油耗尽，任务结束。')
  }
  g.gearTravel+=clamp(Number(g.gear)-g.gearTravel,-dt,dt);
  if(['launch','roll','arrest'].includes(g.phase))g.wheelAngle=(g.wheelAngle+Math.max(0,g.v-(g.phase==='roll'?18:0))*dt/.56)%(Math.PI*2);
  if(g.phase==='deck'){g.y=16+Math.sin(g.t*.85)*.42;return}
  const deck=16+Math.sin(g.t*.85)*.42, previous=g.z;
  if(g.phase==='launch'){
    g.v+=26*dt;g.z+=g.v*dt;g.y=deck;
    if(g.v>27)g.pitch=clamp(g.pitch+axis('ArrowDown','ArrowUp')*12*dt,-4,22);
    if(g.pitch>11&&g.v<55)return end(false,'抬头过早，机尾擦碰甲板。等速度超过 55 再按 ↓。');
    if(g.z>=25){if(g.pitch<5||g.pitch>15)return end(false,'离舰姿态超出窗口。速度超过 55 时开始抬头，在甲板尽头保持 5° 至 15°。');
      g.phase='climb';g.vy=6;say('离舰成功。保持正爬升，按 G 收轮，升至高度 42。',7)}return
  }
  if(g.phase==='arrest'){g.v=Math.max(0,g.v-29*dt);g.z+=g.v*dt;g.y=deck;if(g.v===0)end(true,'成功挂上第 '+g.wire+' 道拦阻索。接地下降率 '+g.sink.toFixed(1)+'，中心线偏差 '+g.offset.toFixed(1)+'。');return}
  if(g.phase==='roll'){
    g.z+=(g.v-18)*dt;g.y=deck;
    const w=wires.findIndex(z=>previous<z&&g.z>=z);if(w>=0&&g.hook&&Math.abs(g.x+7)<8){g.phase='arrest';g.v-=18;g.wire=w+1;fx('trap');return}
    if(g.z>35){if(g.throttle>=.8){approach();say('复飞成功，已转回进近航线。',4)}else end(false,'错过拦阻索。接地前放下尾钩并对准虚线，漏钩后可推高油门复飞。')}return
  }
  const landing=g.phase==='approach';
  g.pitch=clamp(g.pitch+axis('ArrowDown','ArrowUp')*(landing?8:17)*dt,-25,28);
  g.bank=mix(g.bank,axis('ArrowRight','ArrowLeft')*(landing?26:49),1-Math.exp(-3*dt));
  g.vx=mix(g.vx,g.bank*(landing?.53:1.2)+(landing?1.2+Math.sin(g.t*.55)*1.4:0),1-Math.exp(-1.6*dt));
  g.v=mix(g.v,40+g.throttle*64-(g.gear?2:0),1-Math.exp(-.5*dt));
  g.vy=mix(g.vy,g.v*Math.sin(g.pitch*Math.PI/180)+(g.v-75)*.23-.65-Math.abs(g.bank)*.014,1-Math.exp(-1.8*dt));
  g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=(g.v-18)*dt;
  if(g.phase==='climb'&&g.y>42&&!g.gear){g.phase='combat';say('前方敌机。松开 ↓，用 ↑ 调平，再以 X 或空格迎击。',5)}
  if(g.phase==='combat')combat(dt);
  if(landing&&g.z>=-132&&g.z<125&&Math.abs(g.x)<28&&g.y<=deck){
    if(g.gearTravel<.99||!g.gear)return end(false,'接地时起落架未放稳。提前按 G 放轮，等仪表显示已放再接地。');
    if(g.z<-128&&g.y<deck-1)return end(false,'进近过低，撞上舰艉。稍微抬头，跟随下滑提示。');
    if(g.vy<-5.2||Math.abs(g.bank)>12||g.v>77||g.v<52)return end(false,'接地超限：速度 '+Math.round(g.v)+'，下降率 '+(-g.vy).toFixed(1)+'，坡度 '+Math.round(Math.abs(g.bank))+'°。目标速度 52–77，下降率低于 5.2，机翼接近平直。');
    g.phase='roll';g.sink=-g.vy;g.offset=Math.abs(g.x+7);say('已接地，等待挂索。漏钩时按住 W 复飞。')
  }else if(g.y<2)end(false,'飞机触海。参考高度与下滑提示，短按 ↓ 减小下降率。');
  else if(landing&&g.z>135){approach();say('飞越甲板，已转回进近航线。',4)}
}
