'use strict';
// Exercise the real frame loop at fixed and uneven display cadences without a browser.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
let now=500,next,world,frames=0,lite=false,canvasTick=-1;
const Arena={size(){},draw(g,side,selection,pointer,time,alpha,light){
  assert(alpha>=0&&alpha<=1);
  world=g;canvasTick=g.tick;frames++;lite=light;
}};
const node=()=>({dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},pause(){},replaceChildren(){}});
const nodes=Object.fromEntries([...read('index.html').matchAll(/\sid="([^"]+)"/g)].map(m=>[m[1],node()]));
nodes.hand.children=Array.from({length:5},node);nodes.hand.children[4].firstElementChild=node();
const env={Arena,performance:{now:()=>now},requestAnimationFrame:cb=>{next=cb;return 1},cancelAnimationFrame(){},
  navigator:{userAgent:'test'},document:{body:node(),getElementById:k=>nodes[k],querySelectorAll:()=>[],addEventListener(){}},
  window:node(),location:{hash:'',pathname:'/'},ResizeObserver:class{observe(){}},localStorage:{getItem(){},setItem(){}}};
vm.runInNewContext(['battle.js','duel.js','audio.js','account.js','game.js'].map(read).join('\n'),env);
const V=vm.runInNewContext('Vale',env);
function cycle(n,dt){
  frames=0;
  for(let i=0;i<n;i++){now+=dt[i%dt.length];next(now)}
  return frames;
}
nodes.fight.onclick();
world.aiAt=5000;
cycle(84,[1000/60]);
assert(V.play(world,0,1,104,448));
cycle(10,[33.33]);assert(lite);
const tick=canvasTick;
assert.equal(cycle(120,[15,18,17]),120);
assert.equal(canvasTick-tick,40);
assert.match(nodes.hand.children[1].outerHTML,/Разбойники/);
assert.match(nodes.hand.children[4].firstElementChild.outerHTML,/Кабан/);
assert.equal(cycle(120,[1000/120]),60);
assert(world.units[0].walk>0);
console.log('Pacing OK. 120 uneven callbacks → 120 frames, 120 Hz → 60 frames. Mana and card cycle updated.');
