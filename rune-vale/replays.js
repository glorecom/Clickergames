'use strict';
// Store the starting state and accepted commands, not rendered frames.
// Version the key whenever deterministic battle rules change.
const Replays=(()=>{
 const V=typeof Vale==='undefined'?require('./battle.js'):Vale;
 const I=typeof Isles==='undefined'?require('./isles.js'):Isles;
 const S=typeof Storm==='undefined'?require('./storm.js'):Storm;
 const memory=new Map(),key=uid=>'glore.replays.9a.'+(uid||'guest');
 function begin(g,ground){
   g.record={initial:JSON.stringify(g),ground,moves:[]};
 }
 function list(uid){
   const k=key(uid);let items;
   try{items=JSON.parse(localStorage.getItem(k))}catch{}
   if(memory.has(k))return memory.get(k);
   return Array.isArray(items)?items.filter(t=>t&&typeof t.initial==='string'&&Array.isArray(t.moves)&&
     t.moves.length<1000&&Number.isInteger(t.end)&&t.end>0&&t.end<=V.TIME&&Number.isFinite(t.date)&&
     Number.isInteger(t.ground)&&t.ground>=0&&t.ground<=4).slice(0,5):[];
 }
 function save(uid,g){
   if(!g.record||g.winner===null||!g.tick)return;
   const t=g.record;delete g.record;
   t.end=g.tick;t.winner=g.winner;t.date=Date.now();
   const k=key(uid),items=[t,...list(uid)].slice(0,5);
   memory.set(k,items);
   try{localStorage.setItem(k,JSON.stringify(items))}catch{}
 }
 function open(t){
   let g,cursor;
   const reset=()=>{g=JSON.parse(t.initial);cursor=0};
   reset();
   return function seek(to){
     to=V.clamp(Math.floor(to),0,t.end);
     if(to<g.tick)reset();
     while(g.tick<to&&g.winner===null){
       while(cursor<t.moves.length&&t.moves[cursor][0]===g.tick){
         const [,side,id,x,y]=t.moves[cursor++];
         if(side===2)I.cast(g);
         else if(side===3)V.meteor(g);
         else V.play(g,side,id,x,y);
       }
       if(g.storm)S.advance(g);
       else if(g.island)I.advance(g);
       else V.step(g);
     }
     return g;
   };
 }
 return {begin,save,list,open};
})();
if(typeof module!=='undefined')module.exports=Replays;
