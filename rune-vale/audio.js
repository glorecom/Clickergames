'use strict';
// Single audio context. Music is crossfaded and effects share one decoded sprite.
const Sound=(()=>{
 const marks={"in0":[0.01188,0.91875],"in1":[0.9775,1.24875],"in2":[2.27312,1.15875],"in3":[3.47875,0.83875],"in4":[4.36437,1.08875],"in5":[5.5,1.08875],"in6":[6.63563,0.82875],"in7":[7.51125,1.39875],"in8":[8.95688,0.99875],"in9":[10.0025,1.51875],"in10":[11.56813,1.04875],"in11":[12.66375,0.59875],"bow":[13.30937,0.58875],"arrow":[13.945,0.42875],"rock":[14.42062,0.78875],"arc":[15.25625,0.64875],"orb":[15.95187,0.67875],"meteor":[16.6775,1.19875],"blade":[17.92312,0.53875],"ram":[18.50875,0.73875],"ice":[19.29437,1.05875],"light":[20.4,0.70875],"heal":[21.15563,0.88875],"steel":[22.09125,0.77875],"flame":[22.91688,0.77875],"burn":[23.7425,0.66875],"wing":[24.45812,0.51875],"thunder":[25.02375,1.24875],"tower":[26.31938,0.51875],"wall":[26.885,0.51875],"ruin":[27.45062,1.57875],"pick":[29.07625,0.39875],"gem":[29.52188,0.87875],"start":[30.4475,1.47875],"win":[31.97312,2.13875],"loss":[34.15875,2.13875]};
 const tracks={citadel:'citadel.mp3',siege:'siege.mp3',arsenal:'arsenal.mp3'};
 let ctx,volume,master,musicBus,effectsBus,meter,paused=false,scene='citadel',playing,enabled=true;
 const sources=new Set(),pending=new Map(),buffers={},cooldown=new Map(),seen=new Map();
 let requested=0,unlocked=false,route,player,media=false,blocked=false;
 // A second output path for mobile browsers that silence the default Web Audio output.
 function output(useMedia){
   if(!ctx)return;
   if(!useMedia){
     media=false;blocked=false;
     if(player)player.pause();
     meter.disconnect();meter.connect(ctx.destination);
     return;
   }
   try{
     if(!player){
       route=ctx.createMediaStreamDestination();
       const el=new Audio();
       el.setAttribute('playsinline','');
       el.srcObject=route.stream;player=el;
     }
     if(!media){meter.disconnect();meter.connect(route);media=true}
     player.play().then(()=>{blocked=false}).catch(()=>{if(media){output(false);blocked=true}});
   }catch{output(false);blocked=true}
 }
 function toggleOutput(){
   unlock();
   output(!media);
   try{localStorage.setItem("rune.output",media?"media":"default")}catch{}
   test();
 }
 function test(){
   unlock();
   if(!ctx||!enabled)return;
   // Give immediate feedback even while the sound bank is downloading.
   if(!buffers.arsenal){
     const n=ctx.createOscillator(),v=gain(effectsBus,0),t=ctx.currentTime;
     n.frequency.value=392;n.connect(v);v.gain.linearRampToValueAtTime(.32,t+.018);
     v.gain.exponentialRampToValueAtTime(.0001,t+.32);n.start();n.stop(t+.34);
     n.onended=()=>{n.disconnect();v.disconnect()};
   }
   sample('in9',.85);
 }
 const fetchAudio=async name=>{
   const res=await fetch(tracks[name]+'?v=4');
   if(!res.ok)throw Error('audio '+name);
   return res.arrayBuffer();
 };
 function decode(name){
   if(buffers[name])return Promise.resolve(buffers[name]);
   if(!pending.has(name)){
     const task=fetchAudio(name).then(b=>ctx.decodeAudioData(b)).then(b=>buffers[name]=b)
       .catch(()=>null).finally(()=>pending.delete(name));
     pending.set(name,task);
   }
   return pending.get(name);
 }
 function gain(out,v=1){
   const n=ctx.createGain();n.gain.value=v;n.connect(out);return n;
 }
 function ramp(node,v,seconds=.022){
   if(!node)return;
   node.gain.setTargetAtTime(v,ctx.currentTime,seconds);
 }
 function levels(prefs){
   enabled=prefs.audio;
   volume={music:prefs.music/100,effects:prefs.effects/100};
   if(!ctx)return;
   ramp(master,enabled?1:0);
   ramp(musicBus,Math.pow(volume.music,1.35)*(paused?.29:.74));
   ramp(effectsBus,Math.pow(volume.effects,1.4)*.85);
   if(enabled)unlock();else if(media)player.pause();
 }
 function unlock(){
   if(!enabled||document.hidden)return;
   try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch{}
   try{
     if(!ctx){
       const AC=window.AudioContext||window.webkitAudioContext;
       if(!AC)return;
       try{ctx=new AC({latencyHint:'interactive'})}catch{ctx=new AC()}
       meter=ctx.createAnalyser();meter.fftSize=512;meter.connect(ctx.destination);
       const limit=ctx.createDynamicsCompressor();limit.threshold.value=-10;limit.knee.value=9;limit.ratio.value=5;
       limit.attack.value=.004;limit.release.value=.165;limit.connect(meter);
       master=gain(limit);musicBus=gain(master,Math.pow(volume.music,1.35)*.74);
       effectsBus=gain(master,Math.pow(volume.effects,1.4)*.85);
     }
     if(!unlocked)try{if(localStorage.getItem("rune.output")==="media")output(true)}catch{}
     if(media&&player.paused)output(true);
     if(!unlocked||ctx.state!=='running'){
       ctx.resume().catch(()=>{});
       const one=ctx.createBufferSource();one.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
       one.connect(master);one.start();
     }

     if(!unlocked||!buffers.arsenal||(!playing&&scene)){
       unlocked=true;decode('arsenal');setMusic(scene);
     }
   }catch{}
 }
 function setMusic(track){
   scene=track;
   if(!ctx)return;
   if(playing?.name===track)return;
   const seq=++requested;
   if(playing){
     ramp(playing.level,0,.1);
     playing.src.stop(ctx.currentTime+.55);playing=null;
   }
   if(!track||!enabled)return;
   decode(track).then(buf=>{
     if(!buf||seq!==requested||scene!==track)return;
     const src=ctx.createBufferSource(),level=gain(musicBus,0);
     src.buffer=buf;src.loop=true;src.connect(level);src.start();
     playing={src,level,name:track};
     ramp(level,1,.13);
   });
 }
 function sample(name,amp=1,x=200,rate=1,delayed=false){
   if(!enabled||!volume.effects||!ctx||!marks[name]||document.hidden)return;
   if(!buffers.arsenal){
     if(!delayed){
       const now=performance.now();
       decode('arsenal').then(data=>{if(data&&performance.now()-now<850)sample(name,amp,x,rate,true)});
     }
     return;
   }
   const t=ctx.currentTime;
   if((cooldown.get(name)??-1)>t||sources.size>=21)return;
   cooldown.set(name,t+(name==='tower'||name==='arrow'?.105:.055));
   let src=ctx.createBufferSource();src.buffer=buffers.arsenal;
   let out=effectsBus;
   if(ctx.createStereoPanner&&x!==200){
     const pan=ctx.createStereoPanner();pan.pan.value=Math.max(-.55,Math.min(.55,(x-200)/305));
     pan.connect(effectsBus);out=pan;
   }
   const level=gain(out,amp);
   src.connect(level);src.playbackRate.value=rate;
   const [start,len]=marks[name];
   src.start(t,start,len);sources.add(src);
   src.onended=()=>{sources.delete(src);src.disconnect();level.disconnect();if(out!==effectsBus)out.disconnect()};
 }
 function begin(){
   paused=false;seen.clear();cooldown.clear();setMusic('siege');
   if(ctx)ramp(musicBus,Math.pow(volume.music,1.35)*.74);
   sample('start',.78);
 }
 function menu(){paused=false;setMusic('citadel');if(ctx)ramp(musicBus,Math.pow(volume.music,1.35)*.74)}
 function pause(v){paused=v;if(ctx)ramp(musicBus,Math.pow(volume.music,1.35)*(v?.29:.74),.08)}
 function process(g,us){
   for(const f of g.fx){
     if(!f.sound||f.t<g.tick-5||seen.has(f.cue))continue;
     seen.set(f.cue,g.tick);
     const own=f.s===us;
     const rate=f.sound.startsWith('in')?1:1+(.5-Math.random())*.086;
     sample(f.sound,(f.vol??.76)*(own?1:.8),f.x,rate);
   }
   if(seen.size>96)for(const [id,t] of seen)if(t<g.tick-50)seen.delete(id);
 }
 const wave=new Uint8Array(512);
 function peak(){
   if(!meter||ctx.state!=='running')return 0;
   meter.getByteTimeDomainData(wave);
   let v=0;for(let i=0;i<wave.length;i++)v+=Math.abs(wave[i]-128);
   return Math.min(1,Math.sqrt(v/(wave.length*14)));
 }
 function status(){
   if(!enabled)return 'Звук выключен';
   if(blocked)return 'Доступен основной выход';
   if(!ctx)return 'Коснись экрана для звука';
   if(ctx.state!=='running')return 'Звук на паузе';
   if(pending.size)return 'Загрузка звука…';
   if(!buffers.arsenal||scene&&!playing)return 'Не удалось загрузить звук';
   return scene==='siege'?'Осада':'Цитадель';
 }
 document.addEventListener('visibilitychange',()=>{
   if(!ctx)return;
   if(document.hidden){player?.pause();ctx.suspend().catch(()=>{})}else unlock();
 });
 window.addEventListener('pageshow',()=>{if(ctx)unlock()});
 // Touch end and click are user gestures in Safari even after pointerdown.
 for(const type of ['pointerdown','touchend','click','keydown'])window.addEventListener(type,unlock,{capture:true,passive:true});
 return {test,toggleOutput,alternate:()=>media,levels,unlock,menu,begin,pause,process,sample,peak,status};
})();
