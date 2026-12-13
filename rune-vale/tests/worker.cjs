'use strict';
// Run the production command stream through both sides of the worker protocol.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const Vale=require('../battle.js');
let now=1000;
let blits=0,transfers=0,worker;
const brush=new Proxy({isContextLost:()=>false,getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4).fill(255)}),drawImage(...a){assert(a[0]);blits++},setTransform(...a){assert(a.every(Number.isFinite))}},
 {get:(t,k)=>t[k]??(()=>brush)});
function tile(width=300,height=150){
 return {width,height,clientWidth:390,clientHeight:573,hidden:true,getContext:t=>t==='webgl'?null:brush};
}
const board=tile(),offscreen=tile(),gpu={hidden:true,transferControlToOffscreen(){transfers++;return offscreen}};
const queue=[];
const local={self:{postMessage(data,transfer){worker.onmessage({data:structuredClone(data,{transfer})})}},importScripts(){},OffscreenCanvas:tile};
vm.runInNewContext(read('batch.js')+'\n'+read('painter.js'),local);
class Worker{
 constructor(){worker=this}
 postMessage(data,transfer){
   if(data.target)local.self.onmessage({data});
   else queue.push(structuredClone(data,{transfer}));
 }
 terminate(){this.closed=true}
}
const env={Vale,document:{getElementById:name=>name==='board'?board:gpu,createElement:()=>tile()},
  Image:class{get naturalWidth(){return 1024}},devicePixelRatio:3,Worker,createImageBitmap:async c=>tile(c.width,c.height),
  matchMedia:s=>({matches:s.includes('coarse')}),requestAnimationFrame:f=>f(),setTimeout,clearTimeout,performance:{now:()=>now}};
const arena=vm.runInNewContext(read('batch.js')+'\n'+read('view.js')+'\nArena',env);
setImmediate(()=>{
  assert.equal(transfers,1);arena.size(true);
  assert(board.width>=780&&board.height>=1146);
  const g=Vale.create([14,15,...Vale.START.slice(0,6)]);
  const draw=()=>arena.draw(g,0,g.tick%16,{x:160,y:339},g.tick*50,.5,true,g.tick>=1);
  function paint(w=board.width,h=board.height){
    const data=queue.shift();
    assert.equal(data.w,w);assert.equal(data.h,h);
    assert(data.cmd.subarray(0,data.used).every(Number.isFinite));
    local.self.onmessage({data});
  }
  assert(draw());Vale.step(g);assert(draw());assert.equal(draw(),false);
  assert.equal(queue.length,2);paint(780,1146);paint();
  assert(Vale.play(g,0,14,104,300));g.players[0].energy=10000;
  assert(Vale.play(g,0,15,114,299));assert(Vale.play(g,1,1,105,200));
  const before=blits;
  for(let i=0;i<100;i++){Vale.step(g);assert(draw());paint()}
  assert(blits>before);assert(!gpu.hidden);assert.equal(offscreen.width,644);
  assert.equal(transfers,1);assert.equal(queue.length,0);
  assert(draw());assert(draw());now+=80;
  const old=blits;assert(draw());assert(gpu.hidden);assert(blits>old);
  paint();assert(draw());assert(gpu.hidden);paint();
  assert(draw());paint();assert(draw());paint();assert(!gpu.hidden);
  worker.onerror();assert(worker.closed);draw();assert(gpu.hidden);
  console.log('HD worker, 2-frame limit, 100 combat frames, buffer reuse and recovery OK');
});
