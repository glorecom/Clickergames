'use strict';
// Exercise the real frame loop at fixed and uneven display cadences without a browser.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
let now=500,next,world,frames=0,lite=false,underLoad=false,canvasTick=-1;
const storage=new Map();let heartbeat;
const Arena={info(){return "test"},size(){},draw(g,side,selection,pointer,time,alpha,light,low){
  assert(alpha>=0&&alpha<=1);
  world=g;canvasTick=g.tick;frames++;lite=light;underLoad=low;
}};
const node=()=>({dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(k,v){this[k]=v},focus(){this.focused=true},pause(){},replaceChildren(){}});
const nodes=Object.fromEntries([...read('index.html').matchAll(/\sid="([^"]+)"/g)].map(m=>[m[1],node()]));
nodes.hand.children=Array.from({length:5},node);nodes.hand.children[4].firstElementChild=node();
const env={Arena,setTimeout(f){if(f.name==="check")heartbeat=f},clearTimeout(){},performance:{now:()=>now},requestAnimationFrame:cb=>{next=cb;return 1},cancelAnimationFrame(){},
  navigator:{userAgent:'test'},document:{body:node(),getElementById:k=>nodes[k],querySelectorAll:()=>[],addEventListener(){}},
  window:{...node(),matchMedia:()=>({matches:true})},location:{hash:'',pathname:'/'},ResizeObserver:class{observe(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
vm.runInNewContext(['battle.js','duel.js','audio.js','account.js','events.js','isles.js','storm.js','replays.js','game.js'].map(read).join('\n'),env);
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
const scheduled=next,at=world.tick;
now+=190;heartbeat();assert(world.tick>at);assert.equal(next,scheduled);
const continued=world.tick;
env.document.hidden=true;now+=110;heartbeat();assert.equal(world.tick,continued);
env.document.hidden=false;cycle(1,[17]);
const resumed=world.tick;
now+=50;heartbeat();assert.equal(world.tick,resumed);
console.log('Pacing OK. 120 uneven callbacks → 120 frames, 90 Hz → 90 FPS, 120 Hz → 60 FPS. Mode switch OK.');

// Exercise lobby callbacks and end-of-battle navigation with controlled outcomes.
for(const id of ['collect','toFaces','depart','again','exit','close','cont'])nodes[id]=node();
nodes.stop.onclick();nodes.exit.onclick();
const tabs={arena:'arenaTab',modes:'modesTab',rewards:'rewardsTab',duels:'duelsTab',deck:'deckBtn'};
function checkPage(page){
  assert.equal(nodes.home.dataset.page,page);
  assert(nodes.overlay.hidden);
  for(const [name,id] of Object.entries(tabs)){
    assert.equal(nodes[id]['aria-selected'],String(name===page));
    assert.equal(nodes[id].tabIndex,name===page?0:-1);
    assert.equal(nodes[name+'Page'].hidden,name!==page);
  }
}
nodes.duelsTab.onclick();checkPage('duels');
nodes.duelsTab.onkeydown({key:'ArrowRight',preventDefault(){}});
checkPage('rewards');assert(nodes.rewardsTab.focused);
assert.equal(nodes.rewardDot.hidden,false);
assert.equal(nodes.skyName.textContent,'Буря');nodes.sky.onclick();assert.equal(nodes.skyName.textContent,'Долина');
nodes.chest.onclick();nodes.collect.onclick();
assert.equal(nodes.chestMeter.textContent,'✓');
assert(nodes.rewardDot.hidden);assert.equal(nodes.starBank.textContent,'★ 1');
nodes.close.onclick();
checkPage('rewards');
nodes.modesTab.onclick();checkPage('modes');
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
nodes.close.onclick();checkPage('modes');
nodes.arenaTab.onclick();checkPage('arena');nodes.fight.onclick();
assert.equal(world.event,'');assert(!nodes.opponent.innerHTML.includes('Поход'));
console.log('Home, campaign and normal match navigation OK.');

for(const id of ['defend','relic0','relic1','relic2','restartRift','choice','forgeBtn','bookBtn','trial','kit0','kit1','kit2','book','detail','done'])nodes[id]=node();
nodes.book.querySelectorAll=()=>[];
nodes.stop.onclick();nodes.exit.onclick();
nodes.deckBtn.onclick();checkPage('deck');nodes.kit1.onclick();
assert(nodes.book.innerHTML.includes('Вышка'));
nodes.done.onclick();
checkPage('arena');nodes.modesTab.onclick();
const cups=nodes.cups.textContent;
nodes.rift.onclick();nodes.defend.onclick();cycle(12,[150]);
assert(world.raid);assert.equal(world.players[0].cards[0],12);
nodes.meteor.onclick();cycle(2,[120]);assert.equal(world.raid.charges,0);
world.winner=0;cycle(6,[150]);assert.match(nodes.panelBody.innerHTML,/Выбери усиление/);
nodes.relic0.onclick();assert.equal(world.raid.wave,2);
world.winner=1;cycle(6,[150]);assert.match(nodes.panelBody.innerHTML,/Ещё раз/);
nodes.exit.onclick();checkPage('modes');assert.equal(nodes.cups.textContent,cups);
nodes.deckBtn.onclick();nodes.kit0.onclick();nodes.done.onclick();nodes.fight.onclick();
assert.equal(world.players[0].cards[0],V.START[0]);assert.equal(world.towers.length,6);
assert(nodes.meteor.hidden);assert(nodes.threat.hidden);
console.log('Rift HUD, intermission, slot switching and exit OK');

// Economy uses separate storage and captures the roster once per battle.
const purseKey='glore.training.1.guest';
const gold=()=>JSON.parse(storage.get(purseKey)).gold;
const initial=gold();
world.winner=0;cycle(9,[160]);
assert.equal(gold(),initial+60);
nodes.exit.onclick();
nodes.smithDone=node();
V.cards.forEach((c,i)=>{if(!c.spell&&!c.building)nodes['raise'+i]=node()});
nodes.wallet.onclick();
assert(!nodes.panelBody.innerHTML.includes('Улучшить — Вышка'));
nodes.raise0.onclick();assert.equal(gold(),initial+10);
nodes.smithDone.onclick();nodes.fight.onclick();
assert.equal(world.training[0],2);
assert(V.play(world,0,0,104,350));
assert.equal(world.units[0].level,2);
assert.equal(world.units[0].max,247);
assert.equal(V.cards[0].hp,235);
world.winner=1;cycle(9,[160]);nodes.exit.onclick();
assert.equal(gold(),initial+25);
nodes.wallet.onclick();
for(let i=0;i<10;i++)nodes.raise0.onclick();
assert(gold()>=0);
assert(gold()<150);
const after=gold();nodes.raise0.onclick();assert.equal(after,gold());
nodes.smithDone.onclick();
nodes.rift.onclick();nodes.defend.onclick();
assert(world.training[0]>=2);
world.winner=0;cycle(9,[160]);assert.equal(gold(),after+15);
console.log('Gold payouts, purchase, deployed HP and insufficient gold OK');
nodes.exit.onclick();
const tiles=Array.from({length:24},node);
nodes.book.querySelectorAll=()=>tiles;nodes.trainCard=node();
nodes.deckBtn.onclick();
tiles[1].onclick();
assert.match(nodes.choice.innerHTML,/Голем/);
assert.match(nodes.choice.innerHTML,/1190 → 1250/);
const beforeGold=gold();
if(beforeGold>=50){
 nodes.trainCard.onclick();
 assert.equal(gold(),beforeGold-50);
 assert.match(nodes.choice.innerHTML,/Голем · 2 ур/);
}
tiles[1].onclick();assert.equal(nodes.choice.innerHTML,'');
console.log('Quick upgrade and selection OK');

nodes.trial.onclick();assert.deepEqual(Array.from(world.players[0].cards),[20,21,22,23,16,17,18,19]);
nodes.exit.onclick();checkPage('deck');nodes.arenaTab.onclick();nodes.fight.onclick();assert(!world.players[0].cards.includes(16));
console.log('Trial preserves the equipped deck');

for(const id of ['sail','land','mapSkins','mapStatus','runeInfo','backMap','returnMap','wear','toMap','rune0','rune1','rune2'])nodes[id]=node();
for(let i=0;i<9;i++)nodes['isle'+i]=node();
for(let i=0;i<5;i++)nodes['terrain'+i]=node();
nodes.exit.onclick();nodes.modesTab.onclick();nodes.isles.onclick();
assert.match(nodes.panelBody.innerHTML,/Причал/);nodes.sail.onclick();nodes.rune2.onclick();nodes.land.onclick();
assert.equal(world.island.rune,2);assert(!nodes.runeButton.hidden);
world.players[0].used=4;nodes.runeButton.onclick();assert.equal(world.island.casts,1);
assert.deepEqual(Array.from(world.units,u=>u.card),[8,0]);
const prior=gold(),priorCups=nodes.cups.textContent;
world.winner=0;cycle(8,[150]);
assert.equal(gold(),prior+65);assert.equal(nodes.cups.textContent,priorCups);
nodes.again.onclick();nodes.land.onclick();assert.equal(world.island.index,1);
world.winner=1;cycle(8,[150]);nodes.again.onclick();nodes.land.onclick();
assert.equal(world.island.index,1);world.winner=0;cycle(8,[150]);
nodes.again.onclick();nodes.land.onclick();world.winner=0;cycle(8,[150]);
nodes.wear.onclick();nodes.exit.onclick();nodes.arenaTab.onclick();nodes.fight.onclick();
assert.equal(nodes.battle.dataset.ground,1);assert(nodes.runeButton.hidden);
assert(!world.island);assert.equal(nodes.cups.textContent,priorCups);
console.log('Campaign UI: map, rune, rewards, defeat retry, boss cosmetic and regular battle OK');
for(const id of ['cont','climb','perk0','perk1','perk2','equipStorm','filmExit','tape0','copyDeck','myDeckCode','deckCode','previewDeck','returnDeck','pattern0','pattern1','pattern2','anotherDeck','applyDeck'])nodes[id]=node();
nodes.stop.onclick();nodes.exit.onclick();nodes.modesTab.onclick();nodes.storm.onclick();assert.match(nodes.panelBody.innerHTML,/Врата/);
nodes.climb.onclick();cycle(20,[150]);assert.equal(world.storm.floor,0);
const goldAtStorm=gold();
world.storm.flags[1]=0;world.storm.score[0]=41;world.storm.held[1]=19;
cycle(10,[150]);assert.equal(gold(),goldAtStorm+35);
nodes.again.onclick();nodes.perk1.onclick();nodes.climb.onclick();cycle(20,[150]);assert.equal(world.storm.floor,1);
nodes.stop.onclick();nodes.cont.onclick();cycle(6,[150]);
const costs=gold();
world.winner=1;cycle(8,[150]);nodes.exit.onclick();
nodes.films.onclick();assert.match(nodes.panelBody.innerHTML,/Гнездо/);
nodes.tape0.onclick();cycle(8,[90]);assert.equal(nodes.viewer.hidden,false);
nodes.filmRate.onclick();assert.equal(nodes.filmRate.textContent,'×2');
nodes.filmPlay.onclick();nodes.seek.value=5;nodes.seek.oninput();
assert.equal(world.tick,5);
nodes.filmPlay.onclick();cycle(100,[120]);assert.equal(nodes.filmPlay.textContent,'Заново');
nodes.filmBack.onclick();assert.equal(gold(),costs);
assert.equal(nodes.viewer.hidden,true);assert.equal(nodes.tray.hidden,false);
nodes.filmExit.onclick();
nodes.deckBtn.onclick();nodes.bookBtn.onclick();nodes.deckCode.value='A546-08LF';nodes.previewDeck.onclick();
assert.match(nodes.panelBody.innerHTML,/A546-08LF/);
nodes.applyDeck.onclick();checkPage('deck');nodes.done.onclick();nodes.fight.onclick();
assert.equal(V.toString(world.players[0].cards),'a54608lf');assert(nodes.stormHUD.hidden);
console.log('Storm, boosts, playback controls, no double reward, deck import, return to normal fighting OK');
