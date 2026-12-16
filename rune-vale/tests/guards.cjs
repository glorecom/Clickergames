'use strict';
const assert=require('node:assert/strict');
const V=global.Vale=require('../battle.js'),Match=require('../duel.js');
const deck=[14,15,0,4,8,7,6,12];
const code=V.toString(deck);
assert.equal(code,'ef04876c');
assert.deepEqual(V.parseDeck(code),deck);
assert.deepEqual(V.parseDeck('ee04876c'),V.START);
assert.deepEqual(V.parseDeck('of04876c'),V.START);
const rules=require('../rules.fragment.json');
const room=rules.runeVale.$code;
for(const r of [room.a,room.b,room.moves.$side.$key.v,rules.runeValeSaves.$uid.deck])
  assert.match(r['.validate'],/0-9abcdef/);
function recruit(g,s,id,x,y){
  const p=g.players[s];
  p.energy=10000;p.cards=[id,...deck.filter(n=>n!==id)].slice(0,8);
  assert(V.play(g,s,id,x,y));
  const unit=g.units.at(-1);
  unit.cd=0;unit.born=-10;return unit;
}
for(const s of [0,1]){
  const y=V.orient(320,s);
  const g=V.create(deck,deck);
  const leader=recruit(g,s,14,145,y);
  const leader2=recruit(g,s,14,75,y);
  const ally=recruit(g,s,0,104,y);
  const far=recruit(g,s,8,290,y);
  const watch=recruit(g,s,12,190,y);
  const foe=recruit(g,1-s,1,104,V.orient(210,s));
  foe.y=V.orient(264,s);
  V.step(g);assert(ally.inspired);assert(leader.inspired&&leader2.inspired);
  assert(!watch.inspired&&!far.inspired&&!foe.inspired);
  assert.equal(g.shots.find(b=>b.card===0).damage,92);
  leader.hp=leader2.hp=0;V.step(g);assert(!ally.inspired);
  const duel=V.create(deck,deck);
  const val=recruit(duel,s,15,104,y),friend=recruit(duel,s,0,87,y);
  const enemies=[0,1,2].map(n=>recruit(duel,1-s,8,104+n*30,V.orient(187,s)));
  for(const [i,t] of enemies.entries()){t.y=V.orient(289,s);t.x=[104,128,220][i];t.cd=20}
  V.step(duel);
  assert.equal(friend.hp,friend.max);
  assert.equal(enemies[0].hp,enemies[0].max-104);
  assert.equal(enemies[1].hp,enemies[1].max-104);
  assert.equal(enemies[2].hp,enemies[2].max);
  assert.equal(val.hp,val.max);
}
const snap={start:123456,a:{deck:code},b:{deck:code},moves:{a:{},b:{}}};
const live=Match.replay(snap);live.at(7800);
snap.moves.a.m00={ts:snap.start+Match.INTRO+820,v:'e,104,300'};
snap.moves.b.m00={ts:snap.start+Match.INTRO+900,v:'f,104,200'};
const peer=Match.replay(snap);live.sync(snap);peer.sync(snap);
assert.deepEqual(live.at(7900),peer.at(7900));
assert.equal(peer.at(7900).serial,12);
console.log('Commander, Valkyrie, both orientations, saves, delayed duel and rules OK');
for(const side of [0,1])for(const id of [1,8]){
  const g=V.create(deck,deck),y=V.orient(320,side),other=1-side;
  const striker=recruit(g,side,id,104,y);
  const target=recruit(g,other,id===1?12:8,104,V.orient(188,side));
  target.y=V.orient(290,side);target.cd=20;
  const extra=recruit(g,other,8,129,V.orient(188,side));
  const far=recruit(g,other,8,170,V.orient(188,side));
  const ally=recruit(g,side,8,99,y);
  for(const u of [extra,far,ally]){u.y=target.y;u.cd=20}
  V.step(g);
  assert.equal(target.hp,target.max-V.cards[id].damage);
  assert.equal(extra.hp,extra.max-(id===1?54:59));
  assert.equal(far.hp,far.max);assert.equal(ally.hp,ally.max);
  assert.equal(striker.hp,striker.max);
  assert(g.fx.some(f=>f.type==='splash'&&f.card===id));
}
console.log('Golem and Knight splash, single primary hit, sides, allies and distance OK');
