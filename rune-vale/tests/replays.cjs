'use strict';
const assert=require('node:assert/strict');
const V=require('../battle.js'),I=require('../isles.js'),S=require('../storm.js'),R=require('../replays.js');
let seed=47;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function state(g){
 return JSON.stringify([g.tick,g.winner,g.players,g.towers,g.units,g.fx,g.gem,g.shots,g.island,g.storm,g.raid]);
}
let n=0;
function test(g){
 g.training=V.cards.map((c,i)=>1+i%8);
 const next=[10,20];
 R.begin(g,0);
 while(g.winner===null){
  for(let i=0;i<(g.raid?0:2);i++)if(g.tick>=next[i])next[i]=g.tick+V.think(g,2,i,rand);
  if(g.raid&&g.tick===20)V.play(g,0,1,104,300);
  if(g.raid&&g.tick===40)V.meteor(g);
  if(g.island)I.cast(g);
  if(g.island)I.advance(g);
  else if(g.storm)S.advance(g);
  else V.step(g);
 }
 R.save('a',g);
 const tape=R.list('a')[0],seek=R.open(tape);
 assert(tape.moves.length);
 seek(51);seek(1);seek(g.tick-1);
 assert(state(seek(g.tick))===state(g),'mismatch at '+g.event+' / '+n);
 seek(0);assert(state(seek(g.tick))===state(g));
 n++;
}
for(const mode of ['','trial','rush','mirror','flock'])test(V.create(V.START,V.opponent(2,rand),mode,rand));
for(const f of S.floors)test(S.start(S.books[f.i%3][2],{picks:[0,1,2,3,4,5,6,7],offer:[],floor:f.i,rev:1}));
for(const f of I.levels)test(I.start(V.START,f.id,f.id%3));
test(V.siege(V.START));
assert.equal(R.list('a').length,5);assert.equal(R.list('b').length,0);
console.log(n+' replays: identical outcomes, units, towers, special abilities and projectiles after seeking. Isolation and limit OK');
