'use strict';
// Exercise the iPhone renderer with a recording GL context and retained forts.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const folder=process.argv[2]||path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(folder,f),'utf8');
const V=require(path.join(folder,'battle.js'));
let total=0,peak=0,uploads=0,frames=0;
const gl=new Proxy({
 getParameter:()=>4096,getProgramParameter:()=>true,getError:()=>0,NO_ERROR:0,
 texImage2D(){uploads++},
 drawElements(type,n){const q=n/6;total+=q;peak=Math.max(peak,q);frames++},
 bufferData(target,a){if(a.BYTES_PER_ELEMENT===4)assert(a.every(Number.isFinite))}
},{get:(t,k)=>t[k]??(()=>{})});
const brush=new Proxy({},{get:(t,k)=>t[k]??(()=>brush)});
const tile=()=>({clientWidth:390,clientHeight:573,width:300,height:150,hidden:true,
 getContext:t=>t==='webgl'?gl:brush,style:{},addEventListener(){}});
const board=tile(),fastBoard=tile(),forts={tagName:'DIV',hidden:true,children:[],appendChild(n){this.children.push(n)}};
const env={Vale:V,document:{getElementById:id=>({board,fastBoard,forts})[id],createElement:tile},
 navigator:{userAgent:'iPhone'},Image:class{get naturalWidth(){return 1024}},devicePixelRatio:3,
 matchMedia:s=>({matches:s.includes('coarse')}),requestAnimationFrame:f=>f()};
if(!process.argv[2])Object.assign(env,{Worker:class{constructor(){throw Error('wrong path')}},createImageBitmap(){}});
if(!process.argv[2])fastBoard.transferControlToOffscreen=()=>{throw Error('iPhone does not need worker')};
const arena=vm.runInNewContext(read('batch.js')+'\n'+read('view.js')+'\nArena',env);
setImmediate(()=>{
  arena.size(true);
  const g=V.create();let units=0;
  for(let f=0;f<720;f++){
    if(f%180===0)for(let s=0;s<2;s++)for(const id of [4,4,0,1,2,14,15]){
      const p=g.players[s];p.cards=[id,...V.START.filter(v=>v!==id)].slice(0,8);p.energy=10000;
      V.play(g,s,id,104+(id%3-1)*15,V.orient(295+id%4*11,s));
    }
    if(f%3===0)V.step(g);
    units=Math.max(units,g.units.length);
    arena.draw(g,0,-1,null,1000*f/60,f%3/3,true,false);
  }
  assert.equal(uploads,1);assert.equal(frames,720);
  console.log({peakFighters:units,frames,totalQuads:total,peak,buffer:board.width*board.height});
  if(process.argv[2])return;
  assert.equal(forts.hidden,false);assert.equal(forts.children.length,12);
  assert(total<720*120);assert.equal(fastBoard.hidden,false);
  g.towers[0].hp=0;g.towers[1].hp=740;V.step(g);arena.draw(g,0,-1,null,12200,1,true,true);
  assert(forts.children[1].hidden);assert.equal(forts.children[3].value,740);
  assert.equal(board.width,644);
  arena.draw(g,1,-1,null,12300,1,true,false);
  assert.equal(forts.children[3].side,1);
  arena.draw(g,1,-1,null,12400,1,false,false);
  assert(forts.hidden);
  const rift=V.siege(V.START);V.step(rift);arena.draw(rift,0,-1,null,12500,1,true,false);
  assert(forts.children.slice(6).every(t=>t.hidden));
  arena.draw(V.create(),0,-1,null,12600,1,true,false);assert(forts.children.every(t=>!t.hidden));
  console.log('iOS direct WebGL path, cached castles, HP, destruction, switching sides and fallback OK');
});
