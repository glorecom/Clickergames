'use strict';
// Direct file playback is independent of AudioContext, including on iOS.
const Sound=(()=>{
 const clips={"in0":[0,9764],"in1":[9764,13004],"in2":[22768,12284],"in3":[35052,9044],"in4":[44096,11564],"in5":[55660,11564],"in6":[67224,9044],"in7":[76268,14444],"in8":[90712,10484],"in9":[101196,15884],"in10":[117080,11204],"in11":[128284,6524],"bow":[134808,6524],"arrow":[141332,4724],"rock":[146056,8324],"arc":[154380,7244],"orb":[161624,7244],"meteor":[168868,12644],"blade":[181512,5804],"ram":[187316,7964],"ice":[195280,11204],"light":[206484,7604],"heal":[214088,9404],"steel":[223492,8324],"flame":[231816,8324],"burn":[240140,7244],"wing":[247384,5804],"thunder":[253188,13004],"tower":[266192,5804],"wall":[271996,5804],"ruin":[277800,16244],"pick":[294044,4724],"gem":[298768,9404],"start":[308172,15524],"win":[323696,22004],"loss":[345700,22004]};
 let enabled=false,started=false,paused=false,scene='citadel',music=0,effects=0,web=false;
 const seen=new Map(), cooldown=new Map(),urls={},buffers={},loading={};
 let bank,failed=false,problem='',context,bus,webTrack,webScene,version=0,voices=0;
 const native=document.getElementById('musicPlayer');
 const pool=[];
 const fixed=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 // The iPhone media player uses the hardware volume. Use pre-mixed tracks
 // so music can be adjusted independently of combat sounds.
 const file=()=>scene+(fixed?(music<.34?'-quiet':music<.67?'-mid':'-soft'):'')+'.mp3';
 const title=()=>scene==='siege'?'Осада':'Цитадель';
 const active=()=>enabled&&started&&!document.hidden;
 // Keep streamed music. Short combat sounds share one mixer, with native
 // playback available if the OS suspends it or the player requests MP3.
 let nativeOnly=false,raw,warming=false;
 try{
   const engine=localStorage.getItem('rune.engine');
   web=engine==='web';nativeOnly=engine==='native';
 }catch{}
 function loadBank(){
   if(!bank){
     failed=false;
     bank=fetch('effects.bin').then(r=>{
       if(!r.ok)throw Error('effects');
       return r.arrayBuffer();
     }).then(b=>{
       raw=b;
       for(const [name,[start,length]] of Object.entries(clips)){
         const blob=new Blob([b.slice(start,start+length)],{type:'audio/mpeg'});
         urls[name]=URL.createObjectURL(blob);
       }
       return true;
     }).catch(()=>{bank=null;failed=true;return false});
   }
   return bank;
 }
 function prepare(){
   if(pool.length)return;
   // Give each reusable channel its first play() in the user's tap handler.
   const wav=new Uint8Array(844),d=new DataView(wav.buffer);
   wav.set([82,73,70,70,68,3,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,64,31,0,0,64,31,0,0,1,0,8,0,100,97,116,97]);
   d.setUint32(40,800,true);wav.fill(128,44);
   const intro=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));
   for(let i=0;i<5;i++){
     const a=new Audio();a.playsInline=true;a.setAttribute('playsinline','');
     pool.push(a);a.src=intro;a.play().catch(()=>{});
   }
 }
 function direct(){
   if(!active()||!music||web){native.pause();return}
   const src=file();
   if(native.getAttribute('src')!==src){native.src=src;problem=''}
   if(!fixed)native.volume=music*(paused?.16:.40);
   native.muted=false;
   if(native.paused)native.play().then(()=>{problem=''}).catch(e=>{
     if(e.name!=='AbortError'&&native.paused&&!web)problem='Нажми ▶ в плеере';
   });
 }
 function decode(name,src){
   if(buffers[name])return Promise.resolve(buffers[name]);
   if(!loading[name]){
     const clip=clips[name];
     const bytes=clip&&raw?Promise.resolve(raw.slice(clip[0],clip[0]+clip[1])):fetch(src).then(r=>r.arrayBuffer());
     loading[name]=bytes.then(b=>context.decodeAudioData(b))
       .then(b=>buffers[name]=b).catch(()=>{if(web)problem='Ошибка аудио'}).finally(()=>delete loading[name]);
   }
   return loading[name];
 }
 async function warmEffects(){
   if(warming||!context||nativeOnly||!effects)return;
   warming=true;
   if(!await loadBank()){warming=false;return}
   // One small decode at a time. Never start a new decoder per impact.
   const order=new Set(['tower','arrow','blade','bow','rock','wall','steel','orb','arc',...Object.keys(clips)]);
   for(const name of order){
     if(!active()||!effects||nativeOnly){warming=false;return}
     if(!buffers[name])await decode(name,urls[name]);
   }
 }
 function stopWeb(){
   version++;webTrack?.stop();webTrack=null;webScene=null;
 }
 function mix(){
   if(!active()||!web||!music||!context){stopWeb();return}
   bus.gain.setTargetAtTime(music*(paused?.14:.36),context.currentTime,.05);
   if(webScene===scene)return;
   stopWeb();const id=version;webScene=scene;
   decode(scene,scene+'.mp3').then(buf=>{
     if(version!==id)return;
     if(!buf){webScene=null;return}
     const src=context.createBufferSource();src.buffer=buf;src.loop=true;
     src.connect(bus);src.start();webTrack=src;
   });
 }
 function unlock(){
   if(!enabled||document.hidden)return;
   started=true;
   try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
   if(web||(!nativeOnly&&effects)){
     try{
       if(!context){
         context=new (window.AudioContext||window.webkitAudioContext)();
         bus=context.createGain();bus.connect(context.destination);
       }
       if(context.state!=='running')context.resume().catch(()=>{});
     }catch{web=false}
   }
   if(!web&&effects)prepare();
   direct();
   if(web)mix();
   if(effects){loadBank();warmEffects()}
 }
 function levels(prefs){
   enabled=prefs.audio;music=prefs.music/100;effects=prefs.effects/100;
   if(!enabled||!effects)pool.forEach(a=>a.pause());
   if(!enabled){native.pause();stopWeb();context?.suspend().catch(()=>{});return}
   if(started){direct();if(web)mix()}
 }
 function toggleOutput(){
   web=!web;nativeOnly=!web;problem='';cooldown.clear();
   if(web){native.pause();pool.forEach(a=>a.pause())}
   else{stopWeb();context?.suspend().catch(()=>{})}
   unlock();
   try{localStorage.setItem('rune.engine',web?'web':'native')}catch{}
   test();
 }
 const variants={in16:['in8',1.18],in17:['in10',.73],in18:['in6',1.27],in19:['in11',.81],in20:['in4',.78],in21:['in0',1.22],in22:['in3',.76],in23:['in7',1.18]};
 let lastSound=0,lastImpact=-100;
 function sample(name,amp=1,x=200,rate=1){
   // Short pitch variants share predecoded buffers with the original sounds.
   const variant=variants[name];
   if(variant)rate*=variant[1];
   const voice=variant?variant[0]:name==='in14'?'in8':name==='in15'?'in4':name;
   if(name==='in14')rate*=.74;
   if(name==='in15')rate*=1.24;
   if(!active()||!effects||!clips[voice])return;
   const now=performance.now();
   if((cooldown.get(name)||0)>now)return;
   cooldown.set(name,now+(['arrow','tower'].includes(name)?140:75));
   const priority=name.startsWith('in')||['win','loss','start','pick','ruin'].includes(name);
   if(!urls[voice]){
     if(priority)loadBank().then(ok=>{
       if(ok&&performance.now()-now<3000&&cooldown.get(name)===now+75){cooldown.delete(name);sample(name,amp,x,1)}
     });
     return;
   }
   if(!nativeOnly&&context&&(web||(buffers[voice]&&context.state==='running'))){
     if(voices>=(priority?9:5))return;
     const play=buf=>{
       if(!buf||!active()||!effects||nativeOnly||performance.now()-now>500)return;
       const src=context.createBufferSource(),gain=context.createGain();
       gain.gain.value=effects*amp;src.buffer=buf;src.playbackRate.value=rate;
       src.connect(gain);
       let pan;
       if(web&&context.createStereoPanner){
         pan=context.createStereoPanner();pan.pan.value=Math.max(-.55,Math.min(.55,(x-200)/305));
         gain.connect(pan);pan.connect(context.destination);
       }else gain.connect(context.destination);
       src.start();voices++;lastSound=performance.now();
       src.onended=()=>{voices--;src.disconnect();gain.disconnect();pan?.disconnect()};
     };
     if(buffers[voice])play(buffers[voice]);
     else decode(voice,urls[voice]).then(play);
     return;
   }
   // Coalesce overlapping battle impacts on native players. Deployment
   // and menu feedback still play immediately.
   if(!priority&&now-lastImpact<85)return;
   if(!priority)lastImpact=now;
   // Avoid reloading the same MP3 during repeated hits.
   let a=pool.find(p=>p.dataset.clip===name&&(p.ended||p.paused))
     ||pool.find(p=>!p.dataset.tick);
   if(!a)for(const ch of pool){
     if((ch.paused||ch.ended)&&(!a||+ch.dataset.tick<+a.dataset.tick))a=ch;
   }
   if(!a&&priority)a=pool.reduce((a,b)=>+a.dataset.tick<+b.dataset.tick?a:b);
   if(!a)return;
   a.dataset.tick=now;
   if(a.dataset.clip===name&&!a.error)a.currentTime=0;
   else{a.src=urls[voice];a.dataset.clip=name}
   if(!fixed)a.volume=Math.min(1,amp*effects);
   if('preservesPitch' in a)a.preservesPitch=false;
   a.playbackRate=rate;
   a.play().then(()=>{lastSound=performance.now()}).catch(e=>{
     if(e.name!=='AbortError'&&!web)problem='Эффекты на паузе';
   });
 }
 function test(){unlock();cooldown.delete('in9');sample('in9',.85)}
 function setScene(name){
   scene=name;paused=false;problem='';seen.clear();cooldown.clear();lastStrike=lastImpact=-Infinity;
   if(started){direct();if(web)mix()}
 }
 function begin(){setScene('siege');sample('start',.78)}
 function menu(){setScene('citadel')}
 function pause(v){paused=v;if(started){direct();if(web)mix()}}
 let lastStrike=-Infinity;
 function process(g,us){
   if(!enabled||!effects)return;
   let strike=null,weight=-1;
   for(const f of g.fx){
     if(!f.sound||f.t<g.tick-5||seen.has(f.cue))continue;
     seen.set(f.cue,g.tick);
     if(f.type==='spark'||f.type==='contact'||f.type==='launch'){
       const score=(f.type==='launch'?0:2)+(f.s===us?1:0)+(f.vol??.76);
       if(score>weight){weight=score;strike=f}
       continue;
     }
     sample(f.sound,(f.vol??.76)*(f.s===us?1:.8),f.x);
   }
   // One distinct impact per audio window. Never queue a backlog of late hits.
   const now=performance.now();
   const swarm=g.units?.length>=9;
   const player=fixed&&(!context||context.state!=='running'||nativeOnly);
   const spacing=player?(swarm?275:180):(swarm?145:95);
   if(strike&&now-lastStrike>=spacing){
     lastStrike=now;
     sample(strike.sound,(strike.vol??.76)*(strike.s===us?1:.8),strike.x);
   }
   if(seen.size>96)for(const [id,t] of seen)if(t<g.tick-50)seen.delete(id);
 }

 function status(){
   if(!enabled||(!music&&!effects))return 'Звук выключен';
   if(!started)return 'Нажми «Проверить»';
   if(problem)return problem;
   if(failed&&effects)return 'Ошибка загрузки эффектов';
   if(web&&context?.state!=='running')return 'Нажми «Проверить»';
   if(!music)return 'Только эффекты';
   if(web)return webTrack?title():'Загрузка…';
   if(native.paused)return 'Нажми ▶ в плеере';
   return title()+' · 0:'+String(Math.floor(native.currentTime)).padStart(2,'0');
 }
 function peak(){
   if(!active())return 0;
   if(effects&&performance.now()-lastSound<500)return 1;
   if(!music)return 0;
   if(web)return webTrack&&context?.state==='running'?music:0;
   return !native.paused&&native.duration?native.currentTime/native.duration:0;
 }
 function sleep(){native.pause();pool.forEach(a=>a.pause());context?.suspend().catch(()=>{})}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)sleep();else if(started)unlock()});
 window.addEventListener('pagehide',sleep);
 window.addEventListener('pageshow',()=>{if(started)unlock()});
 for(const type of ['touchend','click','keydown'])window.addEventListener(type,e=>{
   if(e.target===native||e.target?.id==='mute'||e.target?.id==='output')return;
   if(started&&(!music||web||!native.paused)&&(!context||nativeOnly||context.state==='running')&&(!effects||bank))return;
   unlock();
 },{capture:true,passive:true});
 return {test,toggleOutput,alternate:()=>web,levels,unlock,menu,begin,pause,process,sample,peak,status,fixed};
})();
