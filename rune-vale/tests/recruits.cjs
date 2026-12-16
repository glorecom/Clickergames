'use strict';
const assert=require('node:assert/strict');
const V=global.Vale=require('../battle.js'),Match=require('../duel.js');
const rules=require('../rules.fragment.json');
assert.equal(V.toString(V.trial),'klmnghij');
assert.deepEqual(V.parseDeck('klmnghij'),V.trial);
for(const root of [rules.runeValeTraining,rules.runeValeGuests]){
 const rx=new RegExp(root.$uid.levels['.validate'].split('/')[1]);
 assert(rx.test('1'.repeat(16)));assert(rx.test('1'.repeat(24)));assert(!rx.test('1'.repeat(25)));
 assert(rx.test('1'.repeat(16)+'5984'));
 for(const tail of ['5','555','0051','12345'])assert(!rx.test('1'.repeat(16)+tail));
}
const roomRules=rules.runeVale.$code;
for(const node of [rules.runeValeSaves.$uid.deck,roomRules.a,roomRules.b]){
 const r=new RegExp(node['.validate'].split('/')[1]);
 assert(r.test('klmnghij'));assert(!r.test('ghio4073'));
}
const wire=new RegExp(roomRules.moves.$side.$key.v['.validate'].split('/')[1]);
function make(){const g=V.create();g.towers.forEach(t=>t.cd=300);return g}
function add(g,s,id,x,y){
 const p=g.players[s];p.cards=[id,...V.START.filter(n=>n!==id)].slice(0,8);p.energy=10000;
 assert(V.play(g,s,id,x,s?190:310));
 const u=g.units.at(-1);Object.assign(u,{x,y,born:-20,cd:200});return u;
}
for(const side of [0,1]){
 const enemy=1-side;
 let g=make(),p=add(g,side,16,104,300),r=add(g,enemy,17,104,276);
 r.cd=0;r.hp=200;V.step(g);
 assert.equal(p.hp,p.max);assert(!p.guard);assert.equal(r.hp,200);
 r.cd=0;V.step(g);assert.equal(p.hp,p.max-111);assert.equal(r.hp,244);
 p.hp=10;r.cd=0;V.step(g);assert.equal(r.hp,248);
 g=make();
 const frost=add(g,side,18,104,300),foe=add(g,enemy,8,104,245);
 frost.cd=0;
 for(let i=0;i<5;i++)V.step(g);
 assert(foe.ice>0);assert.equal(foe.hp,foe.max-58);
 g=make();
 const mage=add(g,side,19,104,300);mage.cd=0;
 const line=[245,205,165,125].map(y=>add(g,enemy,8,104,y));
 const ally=add(g,side,8,140,245);
 for(let i=0;i<6;i++)V.step(g);
 assert.equal(ally.hp,ally.max);
 assert.deepEqual(line.map(u=>u.max-u.hp),[96,67,47,0]);
 assert.equal(g.fx.filter(f=>f.type==='arc').length,2);
 g=make();
 const berserk=add(g,side,20,104,300),tank=add(g,enemy,8,104,275);
 berserk.cd=0;V.step(g);assert.equal(berserk.cd,20);
 berserk.hp=Math.floor(berserk.max/2);berserk.cd=0;V.step(g);
 assert.equal(berserk.cd,10);assert.equal(tank.hp,tank.max-176);
 g=make();
 const ranger=add(g,side,21,104,300);ranger.cd=0;
 const targets=[254,224,195].map(y=>add(g,enemy,8,104,y));
 for(let i=0;i<8;i++)V.step(g);
 assert.deepEqual(targets.map(u=>u.max-u.hp),[59,59,0]);
 g=make();
 const sapper=add(g,side,22,104,300);sapper.hp=1;
 const killer=add(g,enemy,8,104,275),near=add(g,enemy,0,140,300);
 const far=add(g,enemy,0,212,300),friend=add(g,side,0,74,300);
 const post=g.towers[(1-side)*3];post.x=104;post.y=343;
 killer.cd=0;V.step(g);
 assert.equal(sapper.hp,0);assert.equal(killer.max-killer.hp,160);
 assert.equal(near.max-near.hp,160);assert.equal(far.hp,far.max);
 assert.equal(friend.hp,friend.max);assert.equal(post.max-post.hp,80);
 assert.equal(g.fx.filter(f=>f.type==='burst').length,1);
 g=make();
 const y=side?190:310;
 const wounded=add(g,side,8,136,y),full=add(g,side,0,76,y);
 const distant=add(g,side,8,271,y),hostile=add(g,enemy,8,104,y-30);
 wounded.hp=full.hp=distant.hp=hostile.hp=125;
 add(g,side,23,104,y);
 assert.equal(wounded.hp,260);assert.equal(full.hp,full.max);
 assert.equal(distant.hp,125);assert.equal(hostile.hp,125);
 V.step(g);assert.equal(wounded.hp,260);
}
const room={start:1,a:{deck:'klmnghij'},b:{deck:'klmnghij'},moves:{a:{},b:{}}};
const live=Match.replay(room);
for(let s of [0,1])for(let i=0;i<4;i++){
 const v='klmn'[i]+',104,'+(s?180:320);assert(wire.test(v));
 room.moves[s?'b':'a']['m0'+i]={ts:room.start+Match.INTRO+i*10000,v};
}
live.at(38000);live.sync(room);
const late=Match.replay(room);late.sync(room);
assert.deepEqual(live.at(41000),late.at(41000));
assert.equal(late.at(41000).players[0].used,4);
console.log('All recruits, both sides, shield, healing, freeze, chain, level migration and late replay OK');
