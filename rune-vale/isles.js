'use strict';
// Separate from the daily route. Each digit stores the three achievements of one battle.
const Isles=(()=>{
 const V=typeof Vale==='undefined'?require('./battle.js'):Vale;
 const regions=['Зелёный берег','Ледяной хребет','Пепельный край'];
 const arenas=['Зима',...regions];
 const runes=[
   {name:'Гроза',art:11,desc:'Бьёт по всем вражеским бойцам на 105 урона и оглушает их на 1 секунду.'},
   {name:'Родник',art:7,desc:'Восстанавливает бойцам до 200 здоровья, а уцелевшим башням и замку — до 120.'},
   {name:'Дозор',art:8,desc:'На помощь приходит Рыцарь с Лучником. Они выходят на более слабую линию.'}
 ];
 const goals=[
   ['Применить руну',g=>g.island.casts>0],
   ['Разрушить обе боковые башни',g=>!g.towers[3].hp&&!g.towers[4].hp],
   ['Победить за 90 секунд',g=>g.tick<=90*V.HZ],
   ['Подобрать кристалл на мосту',g=>g.players[0].bonus>0],
   ['Победить до двойной маны',g=>g.tick<g.limit-45*V.HZ],
   ['Разрушить замок',g=>!g.towers[5].hp],
   ['Применить руну дважды',g=>g.island.casts>=2]
 ];
 // Name, map position, portrait, AI level, enemy hand, extra objective, reinforcements.
 const levels=[
   ['Причал',15,79,4,0,[4,0,8,7,10,5,3,2],0,'Начни с полной маной. Замок разбойников ослаблен.'],
   ['Переправа',48,73,21,0,[21,5,0,13,7,10,6,16],3,'Каждые 20 секунд из леса выбегают разбойники. Мосты чередуются.',4,20],
   ['Бастион',82,67,16,1,[16,8,21,0,4,7,3,1],5,'На 12-й секунде справа выходит Паладин с двойным запасом здоровья.',16,0],
   ['Перевал',75,45,18,1,[18,8,0,1,6,15,12,10],0,'Криомант замораживает передовую линию. Каждые 25 секунд к нему спешат вороны.',10,25],
   ['Белый шторм',45,40,9,1,[9,10,18,20,7,4,2,11],2,'Обе стороны с первой секунды получают ману вдвое быстрее.'],
   ['Ледяной трон',18,37,1,1,[1,7,2,6,12,18,10,4],1,'На 12-й секунде слева появится Голем с двойным здоровьем. Он идёт прямо к башням.',1,0],
   ['Кальдера',29,15,22,2,[22,20,4,9,5,2,11,7],4,'Каждые 30 секунд поочерёдно с разных сторон атакуют Сапёры. Держи дистанцию.',22,30],
   ['Огненный мост',57,21,17,2,[17,19,1,22,23,3,4,8],6,'Враг получает подкрепление из Жнецов каждые 32 секунды. Защити стрелков.',17,32],
   ['Чёрный шпиль',85,13,9,2,[9,19,16,23,18,3,20,4],5,'На 12-й секунде справа вылетает Дракон с двойным здоровьем. Его замок укреплён.',9,0]
 ].map(([name,x,y,pic,ai,hand,goal,desc,ally,period],id)=>({
    id,name,x,y,pic,ai,hand,goal,desc,ally,period,region:Math.floor(id/3),boss:id%3===2
 }));
 const valid=m=>typeof m==='string'&&/^[1357]{0,9}0*$/.test(m)&&m.length===9;
 const clean=p=>({marks:valid(p?.marks)?p.marks:'000000000',
   rune:Number.isInteger(p?.rune)&&runes[p.rune]?p.rune:0,
   arena:Number.isInteger(p?.arena)&&arenas[p.arena]&&valid(p.marks)&&+p.marks[p.arena*3-1]?p.arena:0});
 const count=m=>(m&1)+((m>>1)&1)+((m>>2)&1);
 const stars=p=>[...p.marks].reduce((n,m)=>n+count(m),0);
 const cleared=p=>p.marks.replace(/0+$/,'').length;
 const unlocked=(p,id)=>!!levels[id]&&id<=cleared(p);
 const key=uid=>'glore.isles.1.'+(uid||'guest');
 const cache=new Map();
 function load(uid){
   const k=key(uid);
   if(!cache.has(k)){
     let p;
     try{p=JSON.parse(localStorage.getItem(k))}catch{}
     cache.set(k,{...clean(p),dirty:p?.dirty&7});
   }
   return cache.get(k);
 }
 function save(uid,p){
   const k=key(uid);
   cache.set(k,p);
   try{localStorage.setItem(k,JSON.stringify(p))}catch{}
   return p;
 }
 function choose(uid,field,n){
   const p=load(uid);
   if(!['rune','arena'].includes(field)||clean({...p,[field]:n})[field]!==n)return false;
   save(uid,{...p,[field]:n,dirty:p.dirty|(uid?(field==='rune'?2:4):0)});
   return true;
 }
 function merge(a,b){
   const local=clean(a),remote=clean(b);
   const marks=[...local.marks].map((n,i)=>n|remote.marks[i]).join('');
   return {marks,rune:a.dirty&2?local.rune:remote.rune,arena:a.dirty&4?local.arena:remote.arena};
 }
 function inherit(uid){
   if(uid)save(uid,{...merge({...load(''),dirty:7},load(uid)),dirty:7});
 }
 // Record online changes atomically. Never overwrite another device's badges.
 async function sync(user){
   if(!user)return;
   if(user.mapSync)return user.mapSync;
   const {uid,api:{db,d}}=user,ref=d.ref(db,'runeValeIsles/'+uid);
   user.mapSync=(async()=>{
     for(;;){
       const p=load(uid);
       const result=p.dirty?await d.runTransaction(ref,remote=>merge(p,remote),{applyLocally:false}):await d.get(ref);
       const remote=(result.snapshot||result).val();
       // The player may have completed another battle while this request was pending.
       if(load(uid)!==p)continue;
       const next=merge(p,remote);
       save(uid,{...next,dirty:0});
       return next;
     }
   })();
   try{return await user.mapSync}finally{user.mapSync=null}
 }
 function start(deck,index,rune){
   const l=levels[index];
   const g=V.create(deck,l.hand,'isles');
   g.island={index,rune,spent:0,casts:0,next:l.boss?12*V.HZ:l.period?l.period*V.HZ:0,lane:index%2===0?1:0};
   g.ground=l.region+1;
   if(index===0){g.players[0].energy=10000;g.towers[5].max=g.towers[5].hp=1550}
   if(index===4)g.island.haste=true;
   if(index===8)g.towers[5].max=g.towers[5].hp=2850;
   return g;
 }
 function advance(g){
   const s=g.island,l=levels[s.index];
   if(s.next&&s.next===g.tick+1&&g.winner===null){
     const n=g.units.length;
     V.deploy(g,1,l.ally,V.BRIDGES[s.lane],94,'isles-'+s.next);
     if(l.boss){
       const leader=g.units[n];
       leader.boss=true;leader.max=leader.hp*=2;leader.r+=4;
       s.leader=leader;
     }
     s.lane=1-s.lane;s.next=l.period?s.next+l.period*V.HZ:0;
   }
   V.step(g);
 }
 const charge=g=>Math.min(4,g.players[0].used-g.island.spent);
 function cast(g){
   if(!g?.island||g.winner!==null||charge(g)<4)return false;
   const s=g.island;
   if(s.rune===0){
     const targets=g.units.filter(u=>u.s===1&&!u.building&&u.hp>0);
     if(!targets.length)return false;
     for(const u of targets){
       V.hit(g,u,105,V.HZ);
       V.note(g,'burst',u.x,u.y,0,{card:11,area:25,life:9});
     }
   }else if(s.rune===1){
     let any=false;
     for(const list of [g.units,g.towers])for(const u of list){
       if(!u.s&&!u.building&&u.hp>0&&u.hp<u.max){
         V.hit(g,u,-Math.min(u.max-u.hp,u.tower?120:200));any=true;
       }
     }
     if(!any)return false;
   }else{
     const x=V.BRIDGES[g.towers[1].hp<g.towers[0].hp?1:0];
     V.deploy(g,0,8,x,299,'knight-'+s.casts);
     V.deploy(g,0,0,x,330,'bow-'+s.casts);
   }
   g.record?.moves.push([g.tick,2]);
   s.spent=g.players[0].used;s.casts++;
   return true;
 }
 function objectives(index){
   return ['Победить','Сохранить обе башни',goals[levels[index].goal][0]];
 }
 function finish(uid,g){
   const id=g.island.index,l=levels[id],p=load(uid);
   if(g.winner!==0||!unlocked(p,id))return {mask:0,extra:0,gold:0};
   const mask=1+(g.towers[0].hp&&g.towers[1].hp?2:0)+(goals[l.goal][1](g)?4:0);
   const extra=mask&~p.marks[id],list=[...p.marks];
   list[id]=mask|list[id];
   if(extra)save(uid,{...p,marks:list.join(''),dirty:p.dirty|(uid?1:0)});
   return {mask,extra,gold:(l.boss?40:25)+((extra&1)?20:0)+10*count(extra&6)};
 }
 return {levels,runes,regions,arenas,load,choose,sync,inherit,stars,count,cleared,unlocked,start,advance,charge,cast,objectives,finish};
})();
if(typeof module!=='undefined')module.exports=Isles;
