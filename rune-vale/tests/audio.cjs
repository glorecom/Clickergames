'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f));
async function test(mixer){
 let clock=500,decodes=0,plays=0,samples=0,session;
 const live=[];
 class Audio{
   constructor(){this.paused=true;this.dataset={}}
   play(){this.paused=false;plays++;return Promise.resolve()}
   pause(){this.paused=true}
   setAttribute(){}
   getAttribute(k){return this[k]}
 }
 class Context{
   constructor(){session=this;this.state='running'}
   createGain(){return {gain:{},connect(){},disconnect(){}}}
   createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(){samples++;live.push(this)}}}
   decodeAudioData(bytes){assert(bytes.byteLength>0);decodes++;return Promise.resolve({})}
   suspend(){this.state='suspended';return Promise.resolve()}
 }
 const music=new Audio(),events={};
 const env={Audio,Blob,URL,window:{AudioContext:mixer?Context:null,addEventListener:(k,fn)=>events[k]=fn},
   navigator:{userAgent:'iPhone',audioSession:{}},performance:{now:()=>clock},
   document:{getElementById:()=>music,addEventListener(){}},
   fetch:async()=>({ok:true,arrayBuffer:async()=>Uint8Array.from(read('effects.bin')).buffer})};
 const s=vm.runInNewContext(read('audio.js').toString()+';Sound',env);
 s.levels({music:50,effects:78,audio:true});events.touchend({target:{}});
 await new Promise(resolve=>setImmediate(resolve));
 s.begin();assert.equal(music.src,'siege-mid.mp3');assert(!music.paused);
 const before=plays,loads=decodes;
 for(let i=0;i<5;i++){clock+=200;live.shift()?.onended();s.sample('tower')}
 if(mixer){
   assert(loads>=36);assert.equal(decodes,loads);assert.equal(samples,6);assert.equal(plays,before);
   const fx=['bow','blade','arrow','ram','tower','wall','orb'].map((sound,i)=>({
     type:'spark',s:i%2,t:5,cue:'hit'+i,sound,x:100
   }));
   clock+=200;s.process({tick:5,fx},0);assert.equal(samples,7);
   clock+=200;s.process({tick:6,fx},0);assert.equal(samples,7);
   const units=Array(18);
   for(let i=0;i<6;i++){
     clock+=50;s.process({tick:10+i,units,fx:[{type:'contact',t:10+i,sound:'orb',s:0,cue:'mass'+i,x:10}]},0);
   }
   assert.equal(samples,9);
   session.state='suspended';clock+=200;s.sample('arrow');assert(plays>before);
 }else assert(plays>before);
 s.levels({music:50,effects:78,audio:false});assert(music.paused);
}
(async()=>{await test(true);await test(false);console.log('Audio OK. Predecoded hits, MP3 fallback, mute.')})();
