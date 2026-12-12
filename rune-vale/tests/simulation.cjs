'use strict';
const assert=require('node:assert/strict');
const V=global.Vale=require('../battle.js');
const M=require('../duel.js');
const {play,create,step,START}=V;
function run(g,t){for(let i=0;i<t;i++)step(g)}
let g=create();
assert.equal(play(g,0,1,123,172),false);
assert.equal(play(g,1,1,150,300),false);
assert.equal(play(g,0,1,100,300),true);
assert.equal(play(g,0,1,200,310),false);
assert.equal(play(g,0,0,200,310),false);
assert.equal(g.players[0].energy,1000);
assert.deepEqual(g.players[0].cards,[0,4,2,3,5,8,7,1]);
run(g,80);
assert(g.units[0].y<250&&Math.abs(g.units[0].x-104)<18);
g=create();play(g,0,3,104,123);run(g,15);assert.equal(g.towers[3].hp,1399);
g=create();g.towers[5].hp=50;play(g,0,3,200,67);run(g,20);assert.equal(g.winner,0);
g=create();run(g,V.TIME);assert.equal(g.winner,-1);
g=create();g.towers[0].hp=1450;run(g,V.TIME);assert.equal(g.winner,1);
g=create();g.towers[0].hp=0;g.towers[5].hp=3;run(g,V.TIME);assert.equal(g.winner,1);
let decks=[START,[3,2,1,0,7,6,9,10]].map(d=>({deck:V.toString(d)}));
const room={start:5000,a:decks[0],b:decks[1],moves:{a:{},b:{}}};
const a=M.replay(room),b=M.replay(room);
let seed=443;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let n=0;n<40;n++){
 const t=n*3627+101;
 let st=a.at(t);
 for(let s=0;s<2;s++){
   const k=s?'b':'a',i=st.players[s].cards[Math.floor(rnd()*4)];
   room.moves[k]['m'+n]={ts:room.start+M.INTRO+t,v:[i.toString(16),rnd()>.5?100:300,s?186:318].join(',')};
 }
 a.sync(room);a.at(t+600);
 // One remote action is received late, then a previous timestamp is corrected.
 let late=structuredClone(room);delete late.moves.b['m'+n];late.moves.a['m'+n].ts+=100;
 b.sync(late);b.at(t+1000);b.sync(room);
 assert.deepEqual(a.at(t+1800),b.at(t+1800));
}
assert.deepEqual(a.at(160000),b.at(160000));
for(let i=0;i<60;i++){
 const lvl=i%3,sim=create(START,V.bots[lvl].deck),due=[25,42];
 while(sim.winner===null){
  for(let s=0;s<2;s++)if(sim.tick>=due[s])due[s]+=V.think(sim,s?lvl:1,s,rnd);
  step(sim);
  assert(sim.tick<=V.TIME);
  for(const p of sim.players)assert(p.energy>=0&&p.energy<=10000&&new Set(p.cards).size===8);
  for(const u of sim.units)assert(Number.isFinite(u.x+u.y)&&u.hp>0);
 }
}
console.log('Passed: deployment, mana, cycling, bridges, spells, end conditions, 40 delayed inputs, 60 complete matches.');
