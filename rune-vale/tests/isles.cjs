'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const V=require('../battle.js'),I=require('../isles.js');
const rules=require('../rules.fragment.json').runeValeIsles.$uid;
const auth=(uid,provider='password')=>({uid,token:{firebase:{sign_in_provider:provider}}});
const allowed=(rule,user)=>vm.runInNewContext(rule,{$uid:'a',auth:user,newData:{exists:()=>true}});
for(const op of ['.read','.write']){
 for(const user of [null,auth('b'),auth('a','anonymous')])assert(!allowed(rules[op],user));
 assert(allowed(rules[op],auth('a')));
}
assert.equal(rules.$other['.validate'],false);
const mapPattern=new RegExp(rules.marks['.validate'].split('/')[1]);
for(const val of ['100000003','200000000','a00000000'])assert(!mapPattern.test(val));
function charge(rune){
 const g=I.start(V.START,0,rune);g.players[0].used=3;
 assert.equal(I.charge(g),3);assert(!I.cast(g));g.players[0].used++;return g;
}
{
 const g=charge(0);assert(!I.cast(g));assert.equal(I.charge(g),4);
 V.deploy(g,1,1,111,135);V.deploy(g,0,1,111,350);
 const [enemy,friend]=g.units;
 assert(I.cast(g));assert.equal(enemy.ice,20);assert.equal(enemy.max-enemy.hp,105);
 assert.equal(friend.hp,friend.max);assert(!I.cast(g));assert.equal(I.charge(g),0);
}
{
 const g=charge(1);assert(!I.cast(g));g.towers[0].hp=0;g.towers[1].hp=635;
 V.deploy(g,0,1,111,350);g.units[0].hp=200;
 assert(I.cast(g));assert.equal(g.towers[1].hp,755);assert(!g.towers[0].hp);
 assert.equal(g.units[0].hp,400);assert.equal(g.towers[3].hp,1500);
}
{
 const g=charge(2);g.training=Array(24).fill(3);g.towers[1].hp--;
 assert(I.cast(g));assert.deepEqual(g.units.map(u=>u.card),[8,0]);
 assert(g.units.every(u=>u.level===3&&u.lane===1&&u.s===0));assert.equal(g.players[0].used,4);
}
assert.equal(I.load('').marks,'000000000');
assert(!I.choose('','arena',1));
for(const level of I.levels){
 const id=level.id,g=I.start(V.START,id,0);
 assert.equal(new Set(level.hand).size,8);
 assert(I.unlocked(I.load(''),id));assert(!I.unlocked(I.load(''),id+1));
 if(level.boss){
   for(let j=0;j<240;j++)I.advance(g);
   assert(g.island.leader.boss);assert.equal(g.island.leader.max,V.cards[level.ally].hp*2);
   assert.equal(g.island.next,0);
 }
 g.winner=1;assert.equal(I.finish('',g).gold,0);assert.equal(I.cleared(I.load('')),id);
 g.winner=0;g.tick=V.TIME;g.towers[0].hp=0;assert.equal(I.finish('',g).mask,1);
 g.towers[0].hp=200;g.tick=800;g.players[0].bonus=1;g.island.casts=2;g.towers[3].hp=g.towers[4].hp=g.towers[5].hp=0;
 const prize=I.finish('',g);assert.equal(prize.extra,6);assert(prize.gold<=80);
 assert.equal(I.finish('',g).extra,0);assert.equal(I.finish('',g).gold,level.boss?40:25);
 assert(mapPattern.test(I.load('').marks));
 if(level.boss)assert(I.choose('','arena',level.region+1));
}
assert.equal(I.stars(I.load('')),27);assert(!I.stars(I.load('a')));
I.inherit('new');assert.equal(I.stars(I.load('new')),27);
const source=fs.readFileSync(require.resolve('../isles.js'),'utf8');
function client(storage=new Map()){
 return vm.runInNewContext(source+'\nIsles',{Vale:V,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
}
(async()=>{
 let remote=null;
 const snap=()=>({val:()=>remote});
 const d={ref:(db,path)=>{assert.equal(path,'runeValeIsles/a');return path},get:async()=>snap(),
   runTransaction:async(ref,update)=>{remote=update(remote);return {snapshot:snap()}}};
 const user={uid:'a',api:{d}},a=client(),memory=new Map(),b=client(memory);
 a.choose('a','rune',1);await a.sync(user);await b.sync(user);
 assert.equal(b.load('a').rune,1);
 let g=charge(1);g.winner=0;a.finish('a',g);
 g.island.casts=1;g.towers[1].hp=0;b.finish('a',g);b.choose('a','rune',2);
 await b.sync(user);await a.sync(user);
 assert.equal(a.load('a').marks,'700000000');assert.equal(a.load('a').rune,2);
 const unavailable={...d,runTransaction:async()=>{throw Error('offline')}};
 b.choose('a','rune',0);
 await assert.rejects(b.sync({uid:'a',api:{d:unavailable}}));
 const again=client(memory);await again.sync(user);
 assert.equal(remote.rune,0);assert.equal(remote.marks,'700000000');
 const pending=again.sync(user);again.choose('a','rune',2);await pending;
 assert.equal(remote.rune,2);assert.equal(again.load('a').dirty,0);
 console.log('Isles: nine stages, all runes, boss HP, arenas, stars, retry, private rules, guest transfer, offline and two-device merge OK');
})().catch(err=>{console.error(err);process.exitCode=1});
