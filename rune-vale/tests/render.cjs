'use strict';
// Run the production batch builder and battle against a recording WebGL context.
// This verifies geometry, uploads, switchovers and context loss, not GPU timings.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const Vale=require('../battle.js');
let uploads=0,draws=0,quads=0,lose,paint=0;
const gl=new Proxy({
  getParameter:()=>4096,getProgramParameter:()=>true,getError:()=>0,NO_ERROR:0,
  texImage2D(...args){const tile=args.at(-1);assert(tile.height<=2048);uploads++},
  bufferData(target,points){
    if(!(points instanceof Float32Array)&&points.BYTES_PER_ELEMENT!==4)return;
    assert.equal(points.length%32,0);
    for(const n of points)assert(Number.isFinite(n));
    quads=points.length/32;
  },
  drawElements(type,n){assert.equal(n,quads*6);assert(quads>=12);draws++}
},{get:(target,k)=>target[k]??(()=>{})});
const brush=new Proxy({drawImage(){paint++}},{get:(target,k)=>target[k]??(()=>brush)});
function tile(){return {width:300,height:150,clientWidth:390,clientHeight:573,
  getContext:mode=>mode==='webgl'?gl:brush,hidden:true,
  addEventListener(name,cb){if(name==='webglcontextlost')lose=cb}}}
const gpu=tile(),board=tile();
const env={Vale,document:{getElementById:name=>name==='board'?board:gpu,createElement:tile},
  Image:class{get naturalWidth(){return 1024}},devicePixelRatio:3,
  matchMedia:s=>({matches:s.includes('coarse')}),requestAnimationFrame:f=>f()};
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const arena=vm.runInNewContext(read('batch.js')+'\n'+read('view.js')+'\nArena',env);
setImmediate(()=>{
  assert.equal(uploads,1);
  arena.size(true);
  const g=Vale.create();
  let max=0;
  for(let i=0;i<350;i++){
    if(i%12===0)for(let s of [0,1]){
      const id=[4,4,0,8,2,4,6,11,4,3,2,4,13,12,10,9,7,5,14,15,16,17,18,19,20,21,22,23][i/12%28|0];
      const p=g.players[s];p.energy=10000;p.cards=[id,...Vale.START.filter(v=>v!==id)].slice(0,8);
      Vale.play(g,s,id,104,[3,6,11].includes(id)?(s?285:215):(s?194:306));
    }
    Vale.step(g);
    arena.draw(g,0,i%24,{x:160,y:350},i*50,.5,true,i>150);
    assert(!gpu.hidden);assert.equal(draws,i+1);max=Math.max(quads,max);
  }
  assert.equal(uploads,1);assert(max>80);
  const before=paint;
  lose({preventDefault(){}});
  arena.draw(g,0,-1,null,18100,1,true);
  assert(gpu.hidden);assert(paint>before);assert.equal(draws,350);
  console.log('350 frames, one batch/frame, peak quads:',max,'one atlas upload, Canvas fallback OK');
});
