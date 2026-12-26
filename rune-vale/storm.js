'use strict';
// Five independent battles. The local checkpoint holds no live units, credentials or currency.
const Storm=(()=>{
 const V=typeof Vale==='undefined'?require('./battle.js'):Vale;
 const {HZ,BRIDGES}=V;
 const goal=42;
 const floors=[
  ['Врата',4,0,[4,8,7,0,1,6,2,12],35,'Отправь бойцов на оба моста. Быстрые отряды успеют первыми.'],
  ['Гнездо',10,0,[10,18,8,21,5,4,0,7],45,'С 10-й секунды каждые 15 секунд прилетают вороны. Сначала слева.'],
  ['Затишье',18,1,[18,21,6,17,1,13,16,2],55,'Каждые 15 секунд буря снимает оба флага. Захватывай мосты заново.'],
  ['Ураган',20,1,[20,10,5,14,9,7,11,15],70,'Двойная мана с первой секунды у обеих сторон. Опасайся быстрых атак.'],
  ['Вершина',19,2,[19,16,4,21,18,9,10,23],110,'На 12-й секунде справа выйдет Повелитель бурь. Пока он жив, молния бьёт по твоим отрядам каждые 8 секунд.']
 ].map(([name,pic,ai,hand,gold,desc],i)=>({name,pic,ai,hand,gold,desc,i}));
 const powers=[
  ['Первый щит',16,'Каждый твой боец выходит со щитом от первого удара.'],
  ['Искра',11,'При захвате моста получаешь 2 маны.'],
  ['Защитник',8,'В начале боя рыцарь бесплатно выходит на правый мост.'],
  ['Крылья',10,'Каждые 14 секунд два ворона летят к свободному или вражескому мосту.'],
  ['Роса',23,'Раз в 10 секунд твои бойцы восстанавливают до 100 здоровья.'],
  ['Дозорный',21,'Каждая четвёртая карта вызывает егеря на подмогу.'],
  ['Гром',2,'При захвате моста враги в радиусе 85 получают 140 урона.'],
  ['Оплот',12,'Башни и замок получают на 35% больше здоровья и урона.']
 ].map(([name,pic,desc],i)=>({name,pic,desc,i}));
 const books=[
  ['Стремительный натиск','Быстро займи мосты воронами. Кабана прикрой льдом.',[10,5,4,6,0,8,21,15]],
  ['Живая крепость','Голем принимает урон. Лекарь и друид держат строй.',[1,7,2,4,16,23,11,0]],
  ['Цепная реакция','Шаман и дракон зачищают группы. Сапёр прорывается в тыл.',[22,19,10,8,3,9,18,17]]
 ];
 function code(deck){return V.toString(deck).toUpperCase().replace(/^(.{4})/,'$1-')}
 function decode(text){
   const key=String(text).replace(/[\s-]/g,'').toLowerCase();
   if(!/^[0-9a-n]{8}$/.test(key)||new Set(key).size!==8)return null;
   return V.parseDeck(key);
 }
 const memory=new Map(),key=uid=>'glore.storm.1.'+(uid||'guest');
 const good=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 function load(uid){
   const k=key(uid);
   let p=memory.get(k);
   try{p=JSON.parse(localStorage.getItem(k))||p}catch{}
   if(!p||!good(p.floor,4)||!good(p.clears,999999)||!good(p.rev,Number.MAX_SAFE_INTEGER)||
      !Array.isArray(p.picks)||!Array.isArray(p.offer)||p.picks.length+(p.offer.length?1:0)!==p.floor||
      ![0,3].includes(p.offer.length)||!p.picks.concat(p.offer).every(i=>good(i,powers.length-1))||
      new Set(p.picks.concat(p.offer)).size!==p.picks.length+p.offer.length)
     return {floor:0,clears:0,picks:[],offer:[],wear:false,rev:0};
   return p;
 }
 function save(uid,p){
   const k=key(uid);
   p.rev++;
   memory.set(k,p);
   try{localStorage.setItem(k,JSON.stringify(p))}catch{}
   return p;
 }
 function choose(uid,id,rev){
   const p=load(uid);
   if(p.rev!==rev||!p.offer.includes(id))return false;
   save(uid,{...p,picks:[...p.picks,id],offer:[]});return true;
 }
 function equip(uid,wear){
   const p=load(uid);
   if(wear&&!p.clears)return false;
   if(p.wear!==wear)save(uid,{...p,wear});
   return true;
 }
 function finish(uid,g,random=Math.random){
   const s=g.storm,p=load(uid);
   if(g.winner!==0||s.rev!==p.rev||s.floor!==p.floor||p.offer.length)return 0;
   const floor=p.floor+1;
   if(floor===floors.length){
     save(uid,{...p,clears:Math.min(p.clears+1,999999),floor:0,picks:[],offer:[]});
   }else{
     const pool=powers.map(x=>x.i).filter(i=>!p.picks.includes(i)),offer=[];
     while(offer.length<3)offer.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
     save(uid,{...p,floor,offer});
   }
   return floors[s.floor].gold;
 }
 function start(deck,p){
   if(p.offer.length)throw Error('Choose a power first');
   const f=floors[p.floor],g=V.create(deck,f.hand,'storm');
   const has=powers.map(x=>p.picks.includes(x.i));
   g.limit=75*HZ;
   g.storm={floor:f.i,rev:p.rev,has,flags:[-1,-1],score:[0,0],swaps:[0,0],held:[0,0],blocked:0,used:0,
     next:[0,10,15,0,12][f.i]*HZ,haste:f.i===3};
   g.players[0].energy=10000;
   g.players[1].energy=6000+f.i*1000;
   if(has[7])for(const t of g.towers.slice(0,3)){
     t.hp=t.max=Math.round(t.hp*1.35);t.damage=Math.round(t.damage*1.35);
   }
   return g;
 }
 function zap(g,side,x,y,damage,area){
   V.note(g,'burst',x,y,side,{card:11,area,life:10,sound:'thunder'});
   for(const u of g.units)if(u.s!==side&&!u.building&&u.hp&&(u.x-x)**2+(u.y-y)**2<=area*area)V.hit(g,u,damage,8);
 }
 function support(g){
   const s=g.storm,now=g.tick+1;
   const deploy=(side,card,lane)=>V.deploy(g,side,card,BRIDGES[lane],side?153:326,'storm-'+now+'-'+side+'-'+card);
   const free=s.flags[0]===0?1:s.flags[1]===0?0:Math.floor(now/(14*HZ))%2;
   if(s.has[2]&&now===1)deploy(0,8,1);
   if(s.has[3]&&now%(14*HZ)===0)deploy(0,10,free);
   if(s.has[4]&&now%(10*HZ)===0)for(const u of g.units)if(!u.s&&!u.building&&u.hp<u.max)V.hit(g,u,-Math.min(100,u.max-u.hp));
   if(s.has[5]&&g.players[0].used>=s.used+4){s.used+=4;deploy(0,21,free)}
   if(now!==s.next)return;
   if(s.floor===1){deploy(1,10,(now-10*HZ)/(15*HZ)%2);s.next+=15*HZ}
   if(s.floor===2){s.flags.fill(-1);s.held.fill(0);s.next+=15*HZ}
   if(s.floor===4){
     if(!s.leader){
       deploy(1,19,1);const u=s.leader=g.units[g.units.length-1];
       u.boss=true;u.r+=4;u.hp=u.max=1550;
     }else if(s.leader.hp){
       let target;
       for(const u of g.units)if(!u.s&&!u.building&&u.hp&&(!target||u.y<target.y))target=u;
       if(target)zap(g,1,target.x,target.y,115,55);
     }
     s.next+=8*HZ;
   }
 }
 // Score actual uncontested time on each bridge, never display frames.
 function advance(g){
   if(g.winner!==null)return;
   support(g);V.step(g);
   const s=g.storm;
   if(!g.towers[2].hp||!g.towers[5].hp)return;
   s.blocked=0;
   for(let i=0;i<2;i++){
     let mask=0;
     const x=BRIDGES[i];
     for(const u of g.units)if(!u.building&&u.hp&&Math.abs(u.y-250)<=23&&Math.abs(u.x-x)<=30)mask|=1<<u.s;
     if(mask===3){s.blocked|=1<<i;continue}
     const owner=mask?mask-1:s.flags[i];
     if(owner<0)continue;
     if(owner!==s.flags[i]){
       s.swaps[owner]++;s.flags[i]=owner;s.held[i]=0;
       V.note(g,'burst',x,250,owner,{life:8,area:28,card:11,sound:owner?'steel':'gem'});
       if(!owner&&s.has[1])g.players[0].energy=Math.min(10000,g.players[0].energy+2000);
       if(!owner&&s.has[6])zap(g,0,x,250,140,85);
     }
     if(++s.held[i]>=HZ){s.held[i]=0;s.score[owner]++}
   }
   const [a,b]=s.score;
   if((a>=goal||b>=goal||g.tick>=g.limit)&&a!==b)g.winner=a>b?0:1;
 }
 return {goal,floors,powers,books,code,decode,load,choose,equip,start,advance,finish};
})();
if(typeof module!=='undefined')module.exports=Storm;
