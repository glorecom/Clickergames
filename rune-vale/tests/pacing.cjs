'use strict';
// Exercise the real frame loop at fixed and uneven display cadences without a browser.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
let now=500,next,world,frames=0,lite=false,underLoad=false,canvasTick=-1;
const storage=new Map();
const Arena={size(){},draw(g,side,selection,pointer,time,alpha,light,low){
  assert(alpha>=0&&alpha<=1);
  world=g;canvasTick=g.tick;frames++;lite=light;underLoad=low;
}};
const node=()=>({dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},pause(){},replaceChildren(){}});
const nodes=Object.fromEntries([...read('index.html').matchAll(/\sid="([^"]+)"/g)].map(m=>[m[1],node()]));
nodes.hand.children=Array.from({length:5},node);nodes.hand.children[4].firstElementChild=node();
const env={Arena,setTimeout(){},clearTimeout(){},performance:{now:()=>now},requestAnimationFrame:cb=>{next=cb;return 1},cancelAnimationFrame(){},
  navigator:{userAgent:'test'},document:{body:node(),getElementById:k=>nodes[k],querySelectorAll:()=>[],addEventListener(){}},
  window:{...node(),matchMedia:()=>({matches:true})},location:{hash:'',pathname:'/'},ResizeObserver:class{observe(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
vm.runInNewContext(['battle.js','duel.js','audio.js','account.js','events.js','game.js'].map(read).join('\n'),env);
const V=vm.runInNewContext('Vale',env);
function cycle(n,dt){
  frames=0;
  for(let i=0;i<n;i++){now+=dt[i%dt.length];next(now)}
  return frames;
}
nodes.fight.onclick();
assert(lite); // smooth mode on mobile from the first paint
world.aiAt=5000;
cycle(84,[1000/60]);
assert(V.play(world,0,1,104,448));
cycle(10,[33.33]);assert(lite&&underLoad);
const tick=canvasTick;
assert.equal(cycle(120,[15,18,17]),120);
assert.equal(canvasTick-tick,40);
assert.match(nodes.hand.children[1].outerHTML,/Разбойники/);
assert.match(nodes.hand.children[4].firstElementChild.outerHTML,/Кабан/);
assert.equal(cycle(120,[1000/120]),60);
assert(world.units[0].walk>0);
assert.equal(nodes.rate.textContent,'60');
assert.equal(cycle(190,[1000/90]),190);
assert.equal(nodes.rate.textContent,'90');
nodes.fps.onclick();
assert.equal(storage.get('glore.smooth'),'off');
cycle(3,[1000/60]);assert(!lite&&!underLoad);
nodes.fps.onclick();
assert.equal(storage.get('glore.smooth'),'on');
cycle(3,[1000/60]);assert(lite);
console.log('Pacing OK. 120 uneven callbacks → 120 frames, 90 Hz → 90 FPS, 120 Hz → 60 FPS. Mode switch OK.');

// Exercise lobby callbacks and end-of-battle navigation with controlled outcomes.
for(const id of ['collect','toFaces','depart','again','exit','close'])nodes[id]=node();
nodes.sky.onclick();assert.equal(nodes.skyName.textContent,'Сияние');
nodes.chest.onclick();nodes.collect.onclick();
assert.equal(nodes.chestMeter.textContent,'✓');
nodes.close.onclick();
const selectedBot=nodes.rival.innerHTML;
nodes.trip.onclick();
for(const [stage,winner] of [[0,1],[0,0],[1,0],[2,0]]){
  assert.match(nodes.panelBody.innerHTML,new RegExp('В бой · этап '+(stage+1)));
  nodes.depart.onclick();
  assert(nodes.opponent.innerHTML.includes(V.bots[stage].name));
  world.winner=winner;cycle(5,[160]);
  assert.match(nodes.panelBody.innerHTML,/К карте похода/);
  nodes.again.onclick();
  assert.equal(nodes.rival.innerHTML,selectedBot);
}
assert.match(nodes.panelBody.innerHTML,/Поход завершён/);
assert.equal(nodes.tripMeter.textContent,'✓');
nodes.close.onclick();nodes.fight.onclick();
assert.equal(world.event,'');assert(!nodes.opponent.innerHTML.includes('Поход'));
console.log('Home, campaign and normal match navigation OK.');
