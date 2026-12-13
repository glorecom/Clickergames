'use strict';
const assert=require('node:assert/strict'),V=require('../battle.js'),S=require('../events.js');
const idle=V.siege(V.START);
assert.equal(idle.towers.length,3);
assert.equal(V.meteor(idle),false);
assert.throws(()=>V.siege(V.START,idle,1));
V.step(idle);
const energy=idle.players[0].energy;
assert(V.meteor(idle));assert.equal(idle.players[0].energy,energy);
assert(!V.meteor(idle));
for(let t=0;t<6;t++)V.step(idle);
assert.equal(idle.raid.defeated,3);
const timeout=V.siege(V.START);timeout.limit=1;V.step(timeout);assert.equal(timeout.winner,1);
const kill=V.siege(V.START);kill.towers[2].hp=0;V.step(kill);assert.equal(kill.winner,1);
function fight(g){
  let next=1;
  while(g.winner===null){
    if(g.tick>=next){
      const enemy=g.units.find(u=>u.s);
      if(enemy)for(const id of g.players[0].cards.slice(0,4))
        if(V.play(g,0,id,enemy.x,V.cards[id].spell?enemy.y:330))break;
      next+=20;
    }
    V.step(g);
    const r=g.raid;
    const queued=r.plan.slice(r.next).reduce((a,e)=>a+V.cards[e.id].n,0);
    assert.equal(r.remaining,queued+g.units.filter(u=>u.s).length);
    assert(g.tick<=g.limit);
  }
}
const first=V.siege(V.START);
fight(first);assert.equal(first.winner,0);
const run=V.siege(V.START,first,0);
assert.deepEqual(run.towers.map(t=>t.hp),first.towers.map(t=>t.hp));
fight(run);assert.equal(run.winner,0);
const boss=V.siege(V.START,run,1);V.step(boss);
assert.equal(boss.raid.wave,3);assert(boss.units[0].boss);
assert(boss.units[0].hp>2*V.cards[1].hp);
assert(V.play(boss,0,0,104,300));assert.equal(boss.units.at(-1).hp,282);
assert.equal(boss.raid.buffs[0],1);assert.equal(run.raid.buffs[1],0);
run.towers[0].hp=0;
assert.equal(V.siege(V.START,run,4).towers[0].hp,600);
assert.equal(V.siege(V.START,run,3).towers[0].damage,66);
assert.equal(V.siege(V.START,run,5).raid.charges,2);
assert.equal(new Set(V.offers(run.raid)).size,3);
assert.equal(S.rift('a',3,21,true).earned,1);assert.equal(S.rift('a',3,21,true).earned,0);
assert.equal(S.rift('a',1,12,false).earned,0);
assert.deepEqual(S.load('a').seals,[3]);assert.equal(S.load('a').bestWave,3);
assert.deepEqual(S.load('a','tomorrow').seals,[]);assert.equal(S.load('a','tomorrow').bestKills,21);
assert.equal(S.load('b').bestWave,0);assert.equal(V.create().towers.length,6);
console.log('Rift waves, boss, ramp, meteor, carryover, relics, records, reward isolation OK');
