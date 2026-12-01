const el=id=>document.getElementById(id),panel=el('panel'),hud=el('hud'),notice=el('notice');
const timeLabels={day:'白天',dusk:'黄昏',night:'夜晚'};
function selected(name){return document.querySelector('input[name="'+name+'"]:checked').value}
function resetFlight(practice){makeGame(practice,selected('difficulty'),selected('timeOfDay'))}
el('settings').addEventListener('change',()=>{if(view==='home')resetFlight(false)});
let cockpit=true;
function showCamera(){document.querySelector('main').classList.toggle('inside',cockpit);el('camera').textContent=cockpit?'视角：座舱':'视角：机外';el('camera').setAttribute('aria-pressed',String(cockpit))}
function toggleCamera(){cockpit=!cockpit;showCamera()}
el('camera').onclick=toggleCamera;
let view='home',mode=false,from='home',last=0,clock=0,carry=0;
const main=document.querySelector('main'),pad=el('touch-controls');
const touchLayout=matchMedia('(any-pointer: coarse), (max-width: 760px)');
const keyboardHeld=new Set(),pointerHeld=new Map();
const controlButtons=new Map([...pad.querySelectorAll('button')].map(b=>[b.dataset.code,b]));
function clearInputs(){
  keys.clear();keyboardHeld.clear();pointerHeld.clear();
  for(const b of controlButtons.values())b.classList.remove('held')
}
function updateLayout(){clearInputs();main.classList.toggle('touch',touchLayout.matches)}
updateLayout();touchLayout.addEventListener('change',updateLayout);
function releaseControl(e){
  const code=pointerHeld.get(e.pointerId);
  if(!code)return;
  pointerHeld.delete(e.pointerId);
  if([...pointerHeld.values()].includes(code))return;
  controlButtons.get(code).classList.remove('held');
  if(!keyboardHeld.has(code))keys.delete(code)
}
pad.addEventListener('pointerdown',e=>{
  const button=e.target.closest('button');
  if(view!=='play'||!button||button.disabled||e.button!==0)return;
  e.preventDefault();button.setPointerCapture(e.pointerId);
  const code=button.dataset.code,wasHeld=keys.has(code);
  pointerHeld.set(e.pointerId,code);keys.add(code);button.classList.add('held');
  if(!wasHeld)press(code)
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,releaseControl);
pad.addEventListener('contextmenu',e=>e.preventDefault());
pad.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(view==='play'&&b&&!b.disabled&&e.detail===0)press(b.dataset.code)
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&view==='play')pauseGame()});
function refreshPad(){
  const airborne=['climb','combat','return','approach'].includes(g.phase);
  const enabled={KeyC:g.phase==='deck',Space:g.phase==='combat',KeyX:g.phase==='combat',KeyG:airborne,KeyF:airborne,KeyT:g.phase==='return'||g.phase==='approach'};
  for(const [code,on] of Object.entries(enabled)){
    const b=controlButtons.get(code);if(b.disabled===on)b.disabled=!on
  }
}
const touchNames={W:'油门＋',S:'油门−',G:'起落架',F:'尾钩',C:'弹射',T:'进近',X:'导弹','↑':'压头','↓':'抬头','空格':'机炮'};
function inputHint(text){
  if(!touchLayout.matches)return text;
  return text.replace(/\b[WSGFCTX]\b|[↑↓]|空格/g,key=>'「'+touchNames[key]+'」')
}
function card(kind,tag,title,description,buttons){view=kind;main.classList.remove('flying');setFlightAudio(false);panel.classList.toggle('hangar',kind==='home');el('bindings').hidden=kind!=='home';el('settings').hidden=kind!=='home';clearInputs();panel.hidden=false;el('tag').textContent=tag;el('title').textContent=title;el('copy').textContent=inputHint(description);const slot=el('actions');slot.replaceChildren();buttons.forEach(([label,fn],i)=>{let b=document.createElement('button');b.textContent=label;b.className=i===0?'primary':'';b.onclick=fn;slot.append(b)});el('pause').hidden=true;notice.textContent=''}
function home(){resetFlight(false);hud.hidden=true;card('home','CARRIER NIGHTWATCH','海上回线','三架无人敌机逼近舰队。从弹射轨道起飞，清空空域，再把飞机带回这条随海浪起伏的甲板。',[['出击任务',()=>start(false)],['着舰训练',()=>start(true)]])}
function resume(){view='play';main.classList.add('flying');refreshPad();setFlightAudio(true);panel.hidden=true;el('pause').hidden=false;hud.hidden=false;clearInputs();last=0;carry=0}
function start(practice){enableAudio();mode=practice;resetFlight(practice);resume()}
function pauseGame(){if(view==='play')card('pause','FLIGHT HOLD','飞行暂停','飞机与任务计时已暂停。',[['继续飞行',resume],['重新开始',()=>start(mode)],['返回机库',home]]);else if(view==='pause')resume()}
function helpPage(){if(view==='help'){back();return}from=view;card('help','PILOT GUIDE','飞行操作',touchLayout.matches?'用底部左侧按钮控制方向和油门。右侧按钮可弹射、收放起落架和尾钩、发射导弹或按住机炮连发。灰色按钮将在相应飞行阶段启用。顶部可切换视角、暂停或继续。':'↑ 压低机头，↓ 抬头，← → 横滚移动。W / S 增减油门，松键保持设定。V 切换座舱与外部视角。C 弹射，G 收放起落架，F 收放尾钩。空战时按住空格发射机炮，绿色 LOCK 出现后按 X 发射导弹。着舰时跟随下滑偏差，瞄准甲板左侧虚线。T 可在返航或进近时重新切入航线。',[['返回',back]])}
function back(){if(from==='play')resume();else if(from==='pause'){resume();pauseGame()}else if(from==='result')result();else home()}
function result(){let win=g.phase==='win';card('result',win?'RECOVERY COMPLETE':'FLIGHT REPORT',win?'安全返舰':'飞行结束',g.reason,[[win?'再次出击':'再试一次',()=>start(mode)],...(!mode&&!win&&g.tries?[['从进近重试',()=>{g.fuel=g.approachFuel;approach();resume()}]]:[]),['返回机库',home]])}
el('pause').onclick=pauseGame;el('help').onclick=helpPage;el('sound').onclick=()=>{enableAudio();muted=!muted;if(muted)stopCallout();if(master)glide(master.gain,muted?0:1,.01);el('sound').textContent='音效 '+(muted?'关':'开');if(!muted)tone(400,.12)};
window.addEventListener('keydown',e=>{if(e.code==='KeyV'){if(!e.repeat)toggleCamera();return}if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(view==='help')back();else pauseGame();return}
 if(view!=='play')return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();const wasHeld=keys.has(e.code);keyboardHeld.add(e.code);keys.add(e.code);if(!e.repeat&&!wasHeld)press(e.code)});
window.addEventListener('keyup',e=>{keyboardHeld.delete(e.code);if(![...pointerHeld.values()].includes(e.code))keys.delete(e.code)});window.addEventListener('blur',()=>{clearInputs();if(view==='play')pauseGame()});
const names={deck:'弹射准备',launch:'弹射滑跑',climb:'离舰爬升',combat:'空域拦截',return:'返航集合',approach:'最后进近',roll:'甲板滑跑',arrest:'拦阻减速',win:'着舰完成',lost:'飞行结束'};
function instruments(){
 let rows=[names[g.phase]+'　 /　'+timeLabels[g.timeOfDay]+(g.practice?'':' · 难度'+opposition[g.difficulty].label),'速度 '+Math.round(g.v)+'　 高度 '+Math.round(g.y),'油门 '+Math.round(g.throttle*100)+'%　 俯仰 '+g.pitch.toFixed(1)+'°','起落架 '+gearIndication()+'　 尾钩 '+(g.hook?'已放':'已收')];
 if(cockpit)rows.length=1;
 if(g.phase==='combat')rows.push('机体 '+g.hp+'%　 导弹 '+g.missiles,'击落 '+g.kills+' / 3');
 if(g.inbound)rows.push('⚠ MISSILE INCOMING · 导弹来袭');
 else if(g.threat)rows.push('⚠ WARNING · 本机被锁定');
 if(!cockpit)rows.push('机炮 '+g.rounds+' 发　 燃油 '+Math.ceil(g.fuel)+'%');
 if(g.fuel<=20)rows.push('燃油低');
 hud.classList.toggle('threat',g.threat||g.inbound);
 if(g.phase==='approach'){const dx=g.x+7,ideal=16+Math.max(0,-75-g.z)*.060,err=g.y-ideal;rows.push('中心线　'+(Math.abs(dx)<2?'对准':dx>0?'向左修正 '+dx.toFixed(0):'向右修正 '+(-dx).toFixed(0)),'下滑道　'+(Math.abs(err)<2?'在轨':err>0?'偏高 '+err.toFixed(0):'偏低 '+(-err).toFixed(0)),'下降率　'+(-g.vy).toFixed(1))}
 notice.classList.toggle('return-call',g.phase==='return');
 hud.textContent=rows.join('\n');notice.textContent=inputHint(g.t<messageUntil?message:({deck:'W 增加油门　·　C 弹射',launch:'↓ 抬头至 5°–15°',climb:'↓ 爬升至 42　·　G 收起起落架',combat:'瞄准敌机，空格开炮　·　绿色 LOCK 后按 X 发射导弹',approach:'目标速度 52–77　·　下降率低于 5.2　·　T 重飞进近',return:'按 T 进入最后进近'}[g.phase]||''));
 if(touchLayout.matches)refreshPad()
}
function frame(ms){const dt=last?Math.min((ms-last)/1000,.09):0;last=ms;clock+=dt;
 if(view==='play'){carry+=dt;while(carry>=1/90){step(1/90);carry-=1/90}flightSound();instruments();if(g.phase==='win'||g.phase==='lost')result()}
 let demo=view==='home'||view==='help'&&from==='home';render(demo?clock:g.t,demo);requestAnimationFrame(frame)}
showCamera();home();requestAnimationFrame(frame);
