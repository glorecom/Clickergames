'use strict';
const assert=require('node:assert/strict');
const V=require('../battle.js'),S=require('../storm.js');
for(const [,,deck] of S.books){
  assert.deepEqual(S.decode(S.code(deck)),deck);
  assert.deepEqual(S.decode(V.toString(deck)),deck);
}
for(const bad of ['','00000000','ABCXYZ01','abc00001','<script>','012345678'])assert.equal(S.decode(bad),null);
const world=(floor=0,picks=[])=>S.start(V.START,{floor,picks,offer:[],rev:0});
function cross(g,side,lane=0){
  V.deploy(g,side,8,V.BRIDGES[lane],V.orient(300,side));
  const u=g.units.at(-1);u.y=side?237:263;u.ice=100;
  return u;
}
{
 const g=world(),ally=cross(g,0);
 for(let i=0;i<20;i++)S.advance(g);
 assert.deepEqual(g.storm.score,[1,0]);
 const rival=cross(g,1);
 for(let i=0;i<21;i++)S.advance(g);
 assert.equal(g.storm.blocked,1);
 assert.deepEqual(g.storm.score,[1,0]);
 ally.hp=0;S.advance(g);assert.equal(g.storm.flags[0],1);
 rival.hp=0;
 for(let i=1;i<20;i++)S.advance(g);
 assert.deepEqual(g.storm.score,[1,1]);
 assert.equal(g.storm.swaps[1],1);
 g.storm.score[1]=S.goal-1;g.storm.held[0]=19;S.advance(g);
 assert.equal(g.winner,1);
}
{
 const g=world(1,[0,1,2,3,4,5,6,7]);
 assert.equal(g.towers[0].hp,2025);
 const unit=cross(g,0);assert(unit.guard);
 const enemy=cross(g,1);enemy.y=198;
 g.players[0].energy=0;S.advance(g);assert.equal(g.players[0].energy,2024);
 assert(enemy.hp<enemy.max);assert(g.units.some(u=>u.lane===1&&u.card===8));
 g.players[0].used=4;S.advance(g);assert(g.units.some(u=>u.card===21));
 unit.hp=200;g.tick=199;S.advance(g);assert(unit.hp>200);
 assert(g.units.some(u=>u.s===1&&u.card===10));
 g.tick=279;S.advance(g);assert(g.units.some(u=>u.s===0&&u.card===10));
}
{
 const g=world(2);g.storm.flags=[0,1];g.tick=299;S.advance(g);assert.deepEqual(g.storm.flags,[-1,-1]);
 const rush=world(3);rush.players[0].energy=0;S.advance(rush);assert.equal(rush.players[0].energy,48);
 const boss=world(4);boss.tick=239;S.advance(boss);assert(boss.storm.leader.boss);
 const v=cross(boss,0);boss.tick=399;S.advance(boss);assert(v.hp<v.max);
 const timed=world();timed.tick=timed.limit-1;timed.towers[0].hp=30;timed.storm.score[0]=5;S.advance(timed);assert.equal(timed.winner,0);
 const loss=world();loss.towers[2].hp=0;loss.storm.score[0]=42;S.advance(loss);assert.equal(loss.winner,1);
}
let money=0;
for(const f of S.floors){
 const p=S.load('a');assert.equal(p.floor,f.i);
 const g=S.start(V.START,p);g.winner=1;assert.equal(S.finish('a',g),0);
 g.winner=0;money+=S.finish('a',g,()=>.5);assert.equal(S.finish('a',g),0);
 const next=S.load('a');
 if(f.i<4){
  assert.equal(next.offer.length,3);assert.equal(new Set([...next.picks,...next.offer]).size,3+f.i);
  assert(!S.choose('a',-1,next.rev));assert(S.choose('a',next.offer[1],next.rev));
  assert(!S.choose('a',next.offer[1],next.rev));assert.equal(S.load('a').picks.length,f.i+1);
 }
}
assert.equal(money,315);assert.equal(S.load('a').clears,1);assert.equal(S.load('a').floor,0);
assert(!S.equip('b',true));assert(S.equip('a',true));assert(!S.load('').wear);
assert(S.load('a').wear);assert(S.equip('a',false));assert(!S.load('a').wear);
console.log('Storm: flags, contested bridges, timers, boss, 8 powers, win conditions, checkpoint, 315 gold once, unlock, deck codes OK');
