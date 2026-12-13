'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const Vale=require('../battle.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
async function scene(mode){
 const images=[],timers=[],direct=[],decoded=[];
 let probes=0,broken=false;
 class Image{
   constructor(){images.push(this);this.events={}}
   get complete(){return mode!=='late'||!this.src.startsWith('band')||!!this.done}
   get naturalWidth(){return mode==='missing'&&this.src.startsWith('band')?0:1024}
   addEventListener(k,fn){this.events[k]=fn}
 }
 const gl=new Proxy({
   drawingBufferWidth:300,getParameter:()=>4096,getProgramParameter:()=>true,getError:()=>0,NO_ERROR:0,
   readPixels(x,y,w,h,t,u,data){
     probes++;data.fill(255);
     if(mode==='blank')for(let j=0;j<h;j++)data.fill(0,j*w*4,(j*w+12)*4);
   },
   drawElements(){if(broken)throw Error('GPU stopped')}
 },{get:(t,k)=>t[k]??(()=>{})});
 const brush=new Proxy({
   drawImage(img){
     if(img instanceof Image){assert(img.complete&&img.naturalWidth);decoded.push(img.src)}
   }
 },{get:(t,k)=>t[k]??(()=>brush)});
 const display=new Proxy({drawImage(img){if(img instanceof Image)direct.push(img.src)}},{get:(t,k)=>t[k]??brush[k]});
 const tile=()=>({width:300,height:150,clientWidth:375,clientHeight:535,hidden:true,addEventListener(){},getContext:k=>k==='webgl'?gl:brush});
 const board=tile(),fastBoard=tile();board.getContext=()=>display;
 const env={Image,Vale,devicePixelRatio:3,matchMedia:()=>({matches:false}),requestAnimationFrame:cb=>cb(),setTimeout:cb=>timers.push(cb),
   document:{getElementById:id=>({board,fastBoard})[id],createElement:tile}};
 const arena=vm.runInNewContext(read('batch.js')+'\n'+read('view.js')+'\nArena',env);
 await new Promise(r=>setImmediate(r));
 arena.size(true);
 const g=Vale.create();assert(Vale.play(g,0,0,104,300));
 const draw=()=>arena.draw(g,0,-1,null,1000,1,true,false);
 const band=images.find(i=>i.src.startsWith('band'));
 if(mode==='late'||mode==='missing'){
   assert.equal(probes,0);draw();assert(fastBoard.hidden);
   assert(!decoded.includes(band.src));
   assert(direct.some(src=>src.startsWith('pieces')));
   if(mode==='missing'){
     while(timers.length){timers.shift()();band.events.error()}
     assert(band.src.endsWith('retry=2'));return;
   }
   band.done=true;band.events.load();await new Promise(r=>setImmediate(r));
 }
 draw();assert.equal(probes,1);
 if(mode==='blank'){assert(fastBoard.hidden);assert(direct.includes(band.src));return}
 assert(!fastBoard.hidden);
 arena.compatibility(true);draw();assert(fastBoard.hidden);assert(direct.includes(band.src));
 arena.compatibility(false);draw();assert(!fastBoard.hidden);
 direct.length=0;broken=true;draw();assert(fastBoard.hidden);assert(direct.includes(band.src));
 draw();assert.equal(probes,1);
}
(async()=>{
 for(const mode of ['late','missing','blank','normal'])await scene(mode);
 console.log('Delayed and missing sheets, transparent sprite, GPU failure and manual 2D switch OK');
})().catch(e=>{console.error(e);process.exitCode=1});
