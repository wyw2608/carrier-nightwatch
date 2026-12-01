let audio=null,master=null,flightBus=null,engine=null,muted=false,nextWarning=0;
const callouts={};
let voiceSource=null,warningStage='';
function loadCallouts(){
  for(const [name,clip] of Object.entries(voiceClips)){
    const raw=atob(clip.pcm),buffer=audio.createBuffer(1,raw.length/2,clip.rate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){
      const sample=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);
      data[i]=(sample<32768?sample:sample-65536)/32768
    }
    callouts[name]=buffer
  }
}
function stopCallout(){
  if(voiceSource){voiceSource.stop();voiceSource=null}
  warningStage='';nextWarning=0
}
function playCallout(name){
  if(voiceSource)voiceSource.stop();
  const source=audio.createBufferSource(),level=audio.createGain();
  source.buffer=callouts[name];level.gain.value=.54;
  source.connect(level);level.connect(flightBus);source.start();
  voiceSource=source;
  source.onended=()=>{source.disconnect();level.disconnect();if(voiceSource===source)voiceSource=null}
}
function enableAudio(){
  try{
    if(!audio){
      audio=new AudioContext();
      master=audio.createGain();master.connect(audio.destination);
      flightBus=audio.createGain();flightBus.gain.value=0;flightBus.connect(master);
      engine=makeEngine();loadCallouts();
    }
    audio.resume().catch(()=>{})
  }catch{/* Browsers without Web Audio still display the warning in the HUD. */}
}
function makeEngine(){
  const turbine=audio.createOscillator(),rumble=audio.createOscillator();
  const whine=audio.createGain(),bass=audio.createGain(),wind=audio.createGain();
  turbine.type='triangle';rumble.type='sine';
  whine.gain.value=0;bass.gain.value=0;wind.gain.value=0;
  turbine.frequency.value=145;rumble.frequency.value=38;
  turbine.connect(whine);rumble.connect(bass);whine.connect(flightBus);bass.connect(flightBus);
  const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
  const channel=buffer.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
  const noise=audio.createBufferSource(),filter=audio.createBiquadFilter();
  noise.buffer=buffer;noise.loop=true;filter.type='lowpass';filter.Q.value=.65;
  noise.connect(filter);filter.connect(wind);wind.connect(flightBus);
  noise.start();turbine.start();rumble.start();
  return {turbine,rumble,filter,whine,bass,wind,throttle:-1}
}
function glide(param,value,time=.11){
  const now=audio.currentTime;param.cancelScheduledValues(now);param.setTargetAtTime(value,now,time)
}
function setFlightAudio(active){
  stopCallout();
  if(flightBus){glide(flightBus.gain,active?1:0,.018);if(active)engine.throttle=-1}
}
function tone(hz,length,type='sine',endHz=hz,bus=master,delay=0,level=.034){
  if(!audio||muted||!bus)return;
  const o=audio.createOscillator(),amp=audio.createGain(),t=audio.currentTime+delay;
  o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(endHz,t+length);
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(level,t+.009);amp.gain.exponentialRampToValueAtTime(.0001,t+length);
  o.connect(amp);amp.connect(bus);o.onended=()=>{o.disconnect();amp.disconnect()};o.start(t);o.stop(t+length)
}
function flightSound(){
  if(!engine)return;
  const p=g.throttle;
  if(p!==engine.throttle){
    glide(engine.turbine.frequency,145+465*p);glide(engine.rumble.frequency,38+46*p);
    glide(engine.filter.frequency,330+2350*p*p);glide(engine.whine.gain,.004+.023*p*p);
    glide(engine.bass.gain,.015+.042*p);glide(engine.wind.gain,.024+.14*p*p);
    engine.throttle=p
  }
  const stage=g.inbound?'incoming':g.threat?'lock':'';
  if(!stage||muted){if(warningStage)stopCallout();return}
  if(stage!==warningStage||g.t>=nextWarning){
    playCallout(stage);warningStage=stage;
    nextWarning=g.t+(stage==='incoming'?1.55:1.2)
  }
}
const sounds={gun:[104,.065,'sawtooth',36],hit:[120,.35,'sawtooth',27],launch:[65,.7,'triangle',280],missile:[290,.35,'sawtooth',70],trap:[125,.4,'square',42],win:[420,.4,'sine',810]};
fx=n=>tone(...sounds[n]);
