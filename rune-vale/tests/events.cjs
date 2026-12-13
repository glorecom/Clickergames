'use strict';
const assert=require('node:assert/strict');
const V=require('../battle.js'),S=require('../events.js');
const run=(g,n)=>{for(let i=0;i<n;i++)V.step(g)};
const rush=V.create(undefined,undefined,'rush');
assert.equal(rush.players[0].energy,10000);
assert.equal(rush.players[1].energy,10000);
rush.players[0].energy=1000;V.step(rush);assert.equal(rush.players[0].energy,1048);
run(rush,1198);assert.equal(rush.winner,null);V.step(rush);assert.equal(rush.winner,-1);
const normal=V.create();run(normal,1200);assert.equal(normal.winner,null);
const d=V.START.slice();
for(let i=0;i<100;i++){
 const g=V.create(d,undefined,'mirror');
 const [a,b]=g.players;assert.deepEqual(a.cards,b.cards);assert.notEqual(a.cards,b.cards);
 assert.equal(new Set(a.cards).size,8);
 assert(a.cards.filter(id=>!V.cards[id].spell&&!V.cards[id].building).length>=5);
}
assert.deepEqual(d,V.START);
const flock=V.create(d,d,'flock');
run(flock,399);assert.equal(flock.units.length,0);
V.step(flock);assert.equal(flock.units.length,4);assert(flock.units.every(u=>u.card===10&&u.lane===0));
assert(flock.players.every(p=>!p.used&&p.energy===10000));
run(flock,400);assert.equal(flock.units.filter(u=>u.born===800&&u.lane===1).length,4);
assert(!S.equip('a',9));
assert.deepEqual(S.record('a','rush',8,true),{earned:1,unlocked:['Лучник']});
assert.equal(S.record('a','mirror',4,true).earned,2);assert(S.equip('a',9));
assert.equal(S.record('a','flock',18,true).earned,0);
assert.deepEqual(S.load('a','tomorrow').progress,[0,0,0]);assert.equal(S.load('a','tomorrow').face,9);
assert.equal(S.load('a','tomorrow').stars,3);assert.equal(S.load('b').stars,0);
for(const {id} of S.modes)for(let i=0;i<12;i++){
 const g=V.create(d,V.bots[i%3].deck,id),due=[25,42];
 while(g.winner===null){
  for(let s=0;s<2;s++)if(g.tick>=due[s])due[s]+=V.think(g,s?i%3:1,s);
  V.step(g);assert(g.tick<=g.limit);
 }
}
console.log('Events OK: 36 matches, rush, mirrored decks, flocks, progress, reward limits and reset.');

assert.deepEqual(S.claim('traveler'),{earned:1,unlocked:['Лучник']});
assert.equal(S.claim('traveler'),null);
assert(S.equip('traveler',0));
const day=S.load('traveler').day,route=S.route(day);
assert.equal(new Set(route.map(m=>m.id)).size,3);
assert.notDeepEqual(S.route('2026-12-31'),S.route('2027-1-1'));
const trip={uid:'traveler',day,stage:0};
const match=(win,attempt)=>S.record('traveler',route[attempt.stage].id,0,win,attempt);
match(false,trip);
match(true,{...trip,day:'yesterday'});
match(true,{...trip,stage:1});
match(true,{...trip,uid:'someone'});
assert.equal(S.load('traveler').stage,0);
for(let stage=0;stage<3;stage++){
  const result=match(true,{...trip,stage});
  assert.equal(result.earned,stage===2?2:0);
  assert.equal(match(true,{...trip,stage}).earned,0);
  assert.equal(S.load('traveler').stage,stage+1);
}
assert.equal(S.claim('traveler'),null);
const tomorrow=S.load('traveler','tomorrow');
assert.equal(tomorrow.stage,0);assert(!tomorrow.claimed);
assert.equal(tomorrow.face,0);assert.equal(tomorrow.stars,S.load('traveler').stars);
assert(!S.load('someone').claimed);
console.log('Daily route, chest, retry and progress isolation OK.');
