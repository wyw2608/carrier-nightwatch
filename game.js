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
function card(kind,tag,title,description,buttons){view=kind;setFlightAudio(false);panel.classList.toggle('hangar',kind==='home');el('bindings').hidden=kind!=='home';el('settings').hidden=kind!=='home';keys.clear();panel.hidden=false;el('tag').textContent=tag;el('title').textContent=title;el('copy').textContent=description;const slot=el('actions');slot.replaceChildren();buttons.forEach(([label,fn],i)=>{let b=document.createElement('button');b.textContent=label;b.className=i===0?'primary':'';b.onclick=fn;slot.append(b)});el('pause').hidden=true;notice.textContent=''}
function home(){resetFlight(false);hud.hidden=true;card('home','CARRIER NIGHTWATCH','海上回线','三架无人敌机逼近舰队。从弹射轨道起飞，清空空域，再把飞机带回这条随海浪起伏的甲板。',[['出击任务',()=>start(false)],['着舰训练',()=>start(true)]])}
function resume(){view='play';setFlightAudio(true);panel.hidden=true;el('pause').hidden=false;hud.hidden=false;keys.clear();last=0;carry=0}
function start(practice){enableAudio();mode=practice;resetFlight(practice);resume()}
function pauseGame(){if(view==='play')card('pause','FLIGHT HOLD','飞行暂停','飞机与任务计时已暂停。',[['继续飞行',resume],['重新开始',()=>start(mode)],['返回机库',home]]);else if(view==='pause')resume()}
function helpPage(){if(view==='help'){back();return}from=view;card('help','PILOT GUIDE','飞行操作','↑ 压低机头，↓ 抬头，← → 横滚移动。W / S 增减油门，松键保持设定。V 切换座舱与外部视角。C 弹射，G 收放起落架，F 收放尾钩。空战时按住空格发射机炮，绿色 LOCK 出现后按 X 发射导弹。着舰时跟随下滑偏差，瞄准甲板左侧虚线。T 可在返航或进近时重新切入航线。',[['返回',back]])}
function back(){if(from==='play')resume();else if(from==='pause'){resume();pauseGame()}else if(from==='result')result();else home()}
function result(){let win=g.phase==='win';card('result',win?'RECOVERY COMPLETE':'FLIGHT REPORT',win?'安全返舰':'飞行结束',g.reason,[[win?'再次出击':'再试一次',()=>start(mode)],...(!mode&&!win&&g.tries?[['从进近重试',()=>{g.fuel=g.approachFuel;approach();resume()}]]:[]),['返回机库',home]])}
el('pause').onclick=pauseGame;el('help').onclick=helpPage;el('sound').onclick=()=>{enableAudio();muted=!muted;if(muted)stopCallout();if(master)glide(master.gain,muted?0:1,.01);el('sound').textContent='音效 '+(muted?'关':'开');if(!muted)tone(400,.12)};
window.addEventListener('keydown',e=>{if(e.code==='KeyV'){if(!e.repeat)toggleCamera();return}if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(view==='help')back();else pauseGame();return}
 if(view!=='play')return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);if(!e.repeat)press(e.code)});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(view==='play')pauseGame()});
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
 hud.textContent=rows.join('\n');notice.textContent=g.t<messageUntil?message:({deck:'W 增加油门　·　C 弹射',launch:'↓ 抬头至 5°–15°',climb:'↓ 爬升至 42　·　G 收起起落架',combat:'瞄准敌机，空格开炮　·　绿色 LOCK 后按 X 发射导弹',approach:'目标速度 52–77　·　下降率低于 5.2　·　T 重飞进近',return:'按 T 进入最后进近'}[g.phase]||'')
}
function frame(ms){const dt=last?Math.min((ms-last)/1000,.09):0;last=ms;clock+=dt;
 if(view==='play'){carry+=dt;while(carry>=1/90){step(1/90);carry-=1/90}flightSound();instruments();if(g.phase==='win'||g.phase==='lost')result()}
 let demo=view==='home'||view==='help'&&from==='home';render(demo?clock:g.t,demo);requestAnimationFrame(frame)}
showCamera();home();requestAnimationFrame(frame);
