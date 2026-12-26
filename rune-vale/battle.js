/* Run the Glore. One simulation for solo, online and replay. No DOM or wall clock. */
'use strict';
const Vale = (() => {
  const HZ=20, TIME=150*HZ, BRIDGES=[104,296], START=[0,1,2,3,4,5,8,7];
  // mana, hp, damage, reach, speed, attack interval in ticks, atlas index
  function troop(name,cost,hp,damage,reach,speed,delay,art,desc,more={}){
    return {name,cost,hp,damage,reach,speed,delay,art,desc,n:1,size:40,r:11,...more};
  }
  function spell(name,cost,damage,area,desc,ice=0){
    return {name,cost,damage,area,desc,ice,spell:true};
  }
  const cards=[
    troop('Лучник',3,235,77,91,36,17,4,'Стреляет издалека. Держи его за спиной голема.'),
    troop('Голем',5,1190,135,6,22,32,5,'Атакует постройки. Ударная волна наносит 54 урона бойцам рядом с целью.',{shock:48,ratio:.4,buildings:true,size:53,r:16}),
    troop('Маг',4,305,93,76,32,25,6,'Бьёт по цели и всем врагам рядом.',{splash:39,size:44}),
    spell('Огонь',4,335,59,'Наносит урон по кругу, постройкам достаётся 30%.'),
    troop('Разбойники',2,107,39,4,49,16,7,'Трое разбойников быстро окружают и атакуют цель.',{n:3,size:28,r:8}),
    troop('Кабан',4,550,103,7,63,20,8,'Бежит прямо к башне, обходя защитников.',{buildings:true,size:44,r:13}),
    spell('Лёд',3,75,70,'На 3 секунды замораживает башни и отряды в круге.',60),
    troop('Лекарь',3,285,45,68,31,19,9,'Лечит ближайшего раненого союзника на 72 здоровья. Иначе атакует.',{heal:72}),
    troop('Рыцарь',4,690,118,7,33,23,10,'Наносит 118 урона цели и 59 другим бойцам рядом с ней.',{shock:29,ratio:.5,size:46,r:14}),
    troop('Дракон',5,525,115,57,38,26,11,'Огненное дыхание обжигает сразу несколько целей.',{splash:35,size:46,r:13}),
    troop('Вороны',2,126,60,8,66,15,12,'Два ворона быстро перехватывают врага на мосту.',{n:2,size:29,r:8}),
    spell('Молния',2,145,43,'Бьёт молнией и оглушает врагов на полсекунды.',10),
    troop('Вышка',3,535,64,108,0,18,16,'Стреляет по ближайшему врагу каждые 0,9 с. Стоит 24 с.',{building:true,size:54,r:16,life:24*HZ,sound:'steel'}),
    troop('Казарма',4,635,0,0,0,5*HZ,17,'Выпускает одного разбойника сразу после постройки и затем каждые 5 с. Стоит 24 с.',{building:true,size:55,r:20,life:24*HZ,recruit:4,sound:'rock'}),
    troop('Командир',5,820,105,8,31,23,18,'Усиливает удары других бойцов в радиусе 72 на 20%. Бонусы двух командиров не складываются.',{size:48,r:14,aura:72,portrait:12,sound:'in14'}),
    troop('Валькирия',4,575,104,10,39,24,19,'Каждым взмахом поражает всех врагов вокруг себя. Эффективна против толпы у моста.',{size:46,r:13,sweep:32,sound:'in15'}),
    troop('Паладин',4,625,78,8,30,22,20,'Золотой щит полностью блокирует первый удар, включая заморозку. Выставляй его перед стрелками.',{size:48,r:14,guard:true}),
    troop('Жнец',4,485,111,10,49,20,21,'Восстанавливает 40% фактического урона по бойцам. От ударов по зданиям не лечится.',{size:46,r:12,drain:.4}),
    troop('Криомант',3,245,58,87,34,27,22,'Каждый выстрел замораживает одного бойца на 0,45 с. На постройки действует только урон.',{size:42,frost:9}),
    troop('Шаман',5,355,96,79,31,26,23,'Молния перескакивает на двух ближайших бойцов с шагом до 48. Каждый скачок ослабляет разряд на 30%.',{size:46,chain:48}),
    troop('Берсерк',4,570,88,9,42,20,24,'Когда остаётся половина здоровья или меньше, бьёт вдвое чаще. Лечение выше половины снимает ярость.',{size:46,r:13,rage:true}),
    troop('Егерь',3,218,59,91,36,19,25,'Стреляет сразу в двух разных врагов. Второй болт поражает ближайшего свободного бойца в радиусе стрельбы.',{size:41,twin:true}),
    troop('Сапёр',3,345,64,7,44,21,26,'При гибели взрывается и задевает всех врагов поблизости. По постройкам наносит половину урона взрыва.',{size:41,blast:160,area:45}),
    troop('Друид',4,310,67,76,32,21,27,'При выходе на арену один раз лечит раненых союзников рядом. Затем атакует издалека.',{size:44,bloom:135,area:70})
  ];
  const bots=[
    {name:'Страж',rank:'Легко',pic:14,deck:[4,0,8,6,7,2,1,10]},
    {name:'Вожак',rank:'Средне',pic:13,deck:[8,0,5,12,15,3,7,1]},
    {name:'Капитан',rank:'Сложно',pic:15,deck:[1,9,10,0,11,14,13,6]}
  ];
  const recruits=[20,21,22,23,16,17,18,19];
  const trial=recruits.slice();
  function opponent(level,random=Math.random){
    const d=bots[level].deck.slice();
    if(random()<.5){
      const pairs=[[16,18],[17,19],[20,21],[16,23],[22,19],[20,18],[22,21],[17,23]];
      const picks=pairs[Math.floor(random()*pairs.length)];
      d[0]=picks[0];d[1]=picks[1];
    }
    return d;
  }
  const toString=d=>d.map(i=>i.toString(36)).join('');
  function parseDeck(s){
    if(typeof s!=='string'||!/^[0-9abcdefghijklmn]{8}$/.test(s)||new Set(s).size!==8)return [...START];
    return Array.from(s,c=>parseInt(c,36));
  }
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  const dist=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2);
  const orient=(y,s)=>s?500-y:y;
  const lane=x=>x<200?0:1;
  function mirrorDeck(random){
    const shuffle=list=>{
      for(let i=list.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    };
    const pool=shuffle(cards.map((_,i)=>i));
    const fighters=pool.filter(i=>!cards[i].spell&&!cards[i].building).slice(0,5);
    return shuffle(fighters.concat(pool.filter(i=>!fighters.includes(i)).slice(0,3)));
  }
  function create(d0=START,d1=START,event='',random=Math.random){
    if(event==='mirror')d0=d1=mirrorDeck(random);

    let st={tick:0,event,limit:event==='rush'?60*HZ:TIME,players:[d0,d1].map(d=>({cards:d.slice(),energy:event==='rush'?10000:6000,bonus:0,used:0})),
      towers:[],units:[],shots:[],fx:[],serial:10,winner:null,gem:-1,aiAt:42};
    for(let s=0;s<2;s++) for(let i=0;i<3;i++){
      let main=i===2,hp=main?2300:1500;
      st.towers.push({s,id:s*3+i,tower:true,main,x:main?200:BRIDGES[i],y:orient(main?433:377,s),hp,max:hp,
        r:main?26:21,reach:main?103:99,delay:main?18:19,damage:main?64:53,cd:0,ice:0,hit:-10,attack:-10});
    }
    return st;
  }
  // Rift is local only. Each wave is a fresh world. Carry over just the
  // fortifications, relics and run totals, never pending projectiles or troops.
  const relics=[
    {name:'Горн',art:14,desc:'Бойцы и здания наносят на 15% больше урона.'},
    {name:'Латы',art:8,desc:'Новые бойцы получают на 20% больше здоровья.'},
    {name:'Родник',art:6,desc:'Восстановление маны ускоряется на 20%.'},
    {name:'Бастион',art:12,desc:'Башни и замок наносят на 25% больше урона.'},
    {name:'Кузница',art:1,desc:'Сразу восстанови 600 здоровья каждой постройке, даже разрушенной башне.'},
    {name:'Звездопад',art:3,desc:'Ещё один бесплатный метеор в каждой волне.'},
    {name:'Иней',art:10,desc:'Враги передвигаются на 12% медленнее.'},
    {name:'Эхо',art:11,desc:'Заклинания и метеоры наносят на 30% больше урона.'}
  ];
  const raids=[
    ['Разведка',4,0,10,8,4,0],
    ['Налёт',10,5,4,0,8,2],
    ['Каменный страж',1,4,0,8,10,2],
    ['Огненный дождь',2,9,10,17,0,5],
    ['Авангард',8,14,21,7,22,15],
    ['Крылатый ужас',9,10,18,4,5,0],
    ['Натиск',5,1,23,10,20,2],
    ['Стальная гвардия',15,16,14,4,0,19],
    ['Алый маршал',14,8,15,7,2,9]
  ];
  function offers(r,random=Math.random){
    const choices=relics.map((_,i)=>i).filter(i=>i===4||r.buffs[i]<(i===5?2:4));
    for(let i=choices.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];
    }
    return choices.slice(0,3);
  }
  function siege(deck,prior=null,pick=null){
    if(prior&&(!prior.raid||prior.winner!==0||!relics[pick]))throw Error('Wave incomplete');
    const g=create(deck,START,'rift'),last=prior?.raid,wave=(last?.wave||0)+1;
    const buffs=last?last.buffs.slice():relics.map(()=>0);
    if(last)buffs[pick]++;
    const [name,...roster]=raids[(wave-1)%raids.length],boss=wave%3===0;
    const total=Math.min(16,3+wave),plan=[];
    let remaining=0;
    for(let i=0;i<total;i++){
      const id=roster[i%roster.length],elite=boss&&i===0;
      const lane=(wave+Math.floor(i/2)+i)%2;
      plan.push({id,lane,at:1+i*Math.max(24,62-wave*3),elite});
      remaining+=cards[id].n;
    }
    g.raid={name,wave,boss,buffs,plan,remaining,next:0,defeated:last?.defeated||0,
      charges:1+buffs[5],breaches:last?.breaches||0};
    g.limit=plan[total-1].at+HZ*34;
    g.players[0].energy=8000;
    g.towers.length=3;
    for(const t of g.towers){
      if(prior)t.hp=Math.min(t.max,prior.towers[t.id].hp+(pick===4?600:0));
      t.damage=Math.round(t.damage*(1+.25*buffs[3]));
    }
    return g;
  }
  function invade(g){
    const r=g.raid,entry=r.plan[r.next];
    if(!entry||entry.at>g.tick)return;
    const count=g.units.length;
    deploy(g,1,entry.id,BRIDGES[entry.lane],88,'wave-'+r.next++);
    for(let i=count;i<g.units.length;i++){
      const u=g.units[i];
      u.boss=entry.elite;
      if(u.boss){u.r+=4;r.leader=u}
      u.max=u.hp=Math.round(u.hp*(1+(r.wave-1)*.095)*(u.boss?2.15:1));
    }
  }
  function meteor(g){
    const r=g.raid;
    if(!r||!r.charges||g.winner!==null)return false;
    let target=null;
    for(const u of g.units)if(u.s&&u.hp&&(!target||u.y>target.y))target=u;
    if(!target)return false;
    g.record?.moves.push([g.tick,3]);
    r.charges--;
    const {x,y}=target;
    g.shots.push({s:0,id:3,spell:true,x,y,at:g.tick+6,from:g.tick});
    note(g,'cast',x,y,0,{life:6,area:cards[3].area,card:3,sound:'in3'});
    return true;
  }
  const attacks=['bow','rock','arc',null,'blade','ram',null,'light','steel','flame','wing'];
  attacks[14]='steel';attacks[15]='blade';
  attacks.push('steel','blade','light','arc','blade','bow','rock','light');
  const impacts=['arrow',null,'orb','meteor',null,null,'ice','light',null,'burn',null,'thunder'];
  impacts[18]='ice';impacts[19]='orb';impacts[21]='arrow';impacts[23]='light';
  function note(g,type,x,y,s,extra={}){
    // Stable keys suppress duplicate sounds after network replay.
    if(extra.sound&&!extra.cue)extra.cue=type+'-'+s+'-'+g.tick+'-'+Math.round(x)+'-'+Math.round(y);
    g.fx.push({type,x,y,s,t:g.tick,life:11,...extra});
  }
  function valid(g,s,id,x,y){
    let card=cards[id],p=g.players[s];
    if(!card||g.winner!==null||!p.cards.slice(0,4).includes(id)||!Number.isFinite(x+y))return false;
    if(x<0||x>400||y<0||y>500||p.energy<card.cost*1000)return false;
    if(card.building){
      const ry=orient(y,s),pos={x,y};
      if(x<51||x>349||ry<304||ry>468)return false;
      for(const t of g.towers)if(t.hp>0&&dist(pos,t)<card.r+t.r+9)return false;
      for(const t of g.units)if(t.building&&t.hp>0&&dist(pos,t)<card.r+t.r+10)return false;
      return true;
    }
    return card.spell||orient(y,s)>=282;
  }
  function play(g,s,id,x,y){
    if(!valid(g,s,id,x,y))return false;
    const c=cards[id], p=g.players[s],slot=p.cards.indexOf(id);
    g.record?.moves.push([g.tick,s,id,x,y]);
    p.energy-=c.cost*1000; p.used++;
    p.cards[slot]=p.cards.splice(4,1)[0];p.cards.push(id);
    if(c.spell){
      const dur=id===3?10:4;
      g.shots.push({s,id,spell:true,x,y,at:g.tick+dur,from:g.tick});
      note(g,'cast',x,y,s,{life:dur,area:c.area,card:id,sound:'in'+id,cue:'cast-'+s+'-'+p.used});
      return true;
    }
    if(c.building){
      g.units.push({s,id:g.serial++,card:id,building:true,lane:lane(x),x,y,hp:c.hp,max:c.hp,
        r:c.r,cd:8,ice:0,hit:-10,attack:-10,born:g.tick,expires:g.tick+c.life,dx:1,walk:0});
      note(g,'spawn',x,y,s,{card:id,sound:c.sound,cue:'drop-'+s+'-'+p.used});
      return true;
    }
    deploy(g,s,id,x,y,'drop-'+s+'-'+p.used);
    return true;
  }
  // Solo levels are captured when a match starts. Network replicas stay at level one.
  function scaled(value,level=1){return Math.round(value*(100+5*(level-1))/100)}
  function train(g,u){
    const level=u.s?1:g.training?.[u.card]||1;
    u.level=level;
    u.hp=u.max=scaled(u.max,level);
  }
  function deploy(g,s,id,x,y,cue){
    const c=cards[id];
    x=clamp(x,51,349);y=clamp(y,24,476);
    for(let j=0;j<c.n;j++){
      const u={s,id:g.serial++,card:id,lane:lane(x),x:x+((j-(c.n-1)/2)*21),y:y+(j===1&&c.n===3?13:0)*(s?-1:1),
        hp:c.hp,max:c.hp,r:c.r,cd:7,ice:0,hit:-10,attack:-10,born:g.tick,dx:x>200?-1:1,walk:0};
      train(g,u);
      if(c.guard||(!s&&g.storm?.has[0]))u.guard=true;
      if(g.raid&&!s)u.hp=u.max=Math.round(u.hp*(1+.2*g.raid.buffs[1]));
      for(const b of g.towers)if(b.hp>0 && dist(u,b)<u.r+b.r+1)u.y=b.y+(s?1:-1)*(u.r+b.r+2);
      u.y=orient(clamp(orient(u.y,s),282,476),s);
      g.units.push(u);note(g,'spawn',u.x,u.y,s,{card:id,sound:j?null:'in'+id,cue});
      if(c.bloom){
        const amount=scaled(c.bloom,u.level);
        for(const v of g.units)if(v.s===s&&!v.building&&v.hp>0&&v.hp<v.max&&dist(v,u)<=c.area)
          hit(g,v,-Math.min(amount,v.max-v.hp));
        note(g,'splash',u.x,u.y,s,{card:id,area:c.area,life:12});
      }
    }
    return true;
  }
  function hit(g,t,dmg,ice=0){
    if(t.hp<=0)return;
    if(dmg<0){t.hp=Math.min(t.max,t.hp-dmg);note(g,'heal',t.x,t.y,t.s,{amount:-dmg,sound:'heal',vol:.53});return}
    if(t.guard&&dmg>0){
      t.guard=false;
      note(g,'guard',t.x,t.y,t.s,{sound:'steel',life:8});
      return;
    }
    t.previous=t.hp;t.hp=Math.max(0,t.hp-dmg);t.hit=g.tick;t.ice=Math.max(t.ice,ice);
    if(!t.hp){
      if(g.raid&&t.s){g.raid.remaining--;g.raid.defeated++}
      const structure=t.tower||t.building;
      note(g,structure?'collapse':'poof',t.x,t.y,t.s,{life:structure?22:10,sound:structure?'ruin':null});
      const c=cards[t.card];
      if(c?.blast){
        const damage=scaled(c.blast,t.level);
        note(g,'burst',t.x,t.y,t.s,{life:12,area:c.area,card:t.card,sound:'meteor',vol:.62});
        for(const list of [g.units,g.towers])for(const v of list)
          if(v.s!==t.s&&v.hp>0&&dist(v,t)<=c.area+v.r*.65)
            hit(g,v,v.tower||v.building?Math.round(damage/2):damage);
      }
    }
  }
  // The closest unvisited enemy wins. Spawn order breaks exact ties in replays.
  function arc(g,b){
    const visited=[b.target];
    let last=b.target,damage=b.damage;
    for(let i=0;i<2;i++){
      let nearest=null,best=cards[b.card].chain**2;
      for(const u of g.units){
        if(u.s===b.s||u.hp<=0||u.building||visited.includes(u))continue;
        const d=(last.x-u.x)**2+(last.y-u.y)**2;
        if(d>best||d===best&&nearest)continue;
        best=d;nearest=u;
      }
      if(!nearest)break;
      damage=Math.round(damage*.7);
      hit(g,nearest,damage);
      note(g,'arc',last.x,last.y,b.s,{endX:nearest.x,endY:nearest.y,life:6});
      visited.push(nearest);last=nearest;
    }
  }
  function impact(g,b){
    if(b.spell){
      const c=cards[b.id];
      note(g,'burst',b.x,b.y,b.s,{life:15,card:b.id,area:c.area,sound:impacts[b.id]});
      for(const list of [g.towers,g.units])for(let t of list)if(t.s!==b.s&&dist(t,b)<=c.area+t.r*.65)hit(g,t,Math.round(c.damage*(g.raid?1+.3*g.raid.buffs[7]:1)*((t.tower||t.building) ? .3 : 1)),c.ice);
    }else{
      const t=b.target;
      if(t.hp>0){
        const c=cards[b.card];
        hit(g,t,b.damage,!t.tower&&!t.building&&c?.frost||0);
        if(c?.chain)arc(g,b);
        if(!b.heal)note(g,'contact',t.x,t.y,b.s,{life:5,card:b.card,sound:t.tower||t.building?'wall':b.tower?'arrow':impacts[b.card],vol:.44});
      }
      if(b.splash){
        note(g,'splash',t.x,t.y,b.s,{area:b.splash,life:8,card:b.card});
        for(let v of g.units)if(v!==t&&v.s!==b.s&&dist(t,v)<=b.splash)hit(g,v,b.damage);
      }
    }
  }
  function fire(g,u,t,c,heal=false){
    u.cd=c.delay;u.attack=g.tick;u.dx=t.x>u.x?1:-1;
    if(c.rage&&u.hp*2<=u.max){
      u.cd=Math.ceil(c.delay/2);
      note(g,'splash',u.x,u.y,u.s,{card:u.card,area:25,life:6});
    }
    u.strikeX=t.x-u.x;u.strikeY=t.y-u.y;
    let damage=scaled(c.damage,u.level);
    if(u.inspired)damage=Math.round(damage*1.2);
    if(g.raid&&!u.tower)damage=Math.round(damage*(u.s?(1+.075*(g.raid.wave-1))*(u.boss?1.55:1):1+.15*g.raid.buffs[0]));
    if(c.reach<15){
      const before=t.hp;
      hit(g,t,damage);
      if(c.drain&&!t.tower&&!t.building&&u.hp<u.max){
        const heal=Math.min(u.max-u.hp,Math.round((before-t.hp)*c.drain));
        if(heal>0)hit(g,u,-heal);
      }
      if(c.shock){
        const secondary=Math.round(damage*c.ratio),radius2=c.shock*c.shock;
        for(const v of sides[1-u.s]){
          if(v!==t&&!v.building&&v.hp>0&&(v.x-t.x)**2+(v.y-t.y)**2<=radius2)hit(g,v,secondary);
        }
        note(g,'splash',t.x,t.y,u.s,{area:c.shock,life:7,card:u.card});
      }
      if(c.sweep){
        for(const list of [g.units,g.towers])for(const v of list)
          if(v!==t&&v.s!==u.s&&v.hp>0&&dist(u,v)<=c.sweep+v.r)hit(g,v,damage);
        note(g,'splash',u.x,u.y,u.s,{area:c.sweep,life:7,card:u.card});
      }
      note(g,'spark',t.x,t.y,u.s,{life:7,card:u.card,sound:attacks[u.card],vol:u.card===4||u.card===10?.43:.77,angle:Math.atan2(t.y-u.y,t.x-u.x)});
      return;
    }
    const d=dist(u,t);
    note(g,'launch',u.x,u.y,u.s,{life:5,card:u.card,sound:u.tower||u.building?'tower':attacks[u.card],vol:(u.tower||u.building) ? .37 : .55});
    g.shots.push({s:u.s,x:u.x,y:u.y,target:t,from:g.tick,at:g.tick+Math.max(3,Math.round(d/17)),
      damage:heal?-scaled(c.heal,u.level):damage,heal,splash:c.splash,card:u.card,tower:u.tower||u.building});
    if(c.twin){
      let second=null,range=Infinity;
      for(const v of sides[1-u.s]){
        if(v===t||v.building||v.hp<=0)continue;
        const distance=dist(u,v);
        if(distance<=u.r+c.reach+v.r&&distance<range){second=v;range=distance}
      }
      if(second)g.shots.push({s:u.s,x:u.x,y:u.y,target:second,from:g.tick,
        at:g.tick+Math.max(3,Math.round(range/17)),damage,card:u.card});
    }
  }
  function approach(u,target){
    // Crossing the water always requires entering the nearest end of the lane's bridge.
    const by=orient(u.y,u.s),ty=orient(target.y,u.s);
    if(by>282&&ty<263)return {x:BRIDGES[u.lane],y:orient(281,u.s)};
    if(by<218&&ty>237)return {x:BRIDGES[u.lane],y:orient(219,u.s)};
    if(by>=218&&by<=282&&Math.abs(ty-250)>28)return {x:BRIDGES[u.lane],y:orient(ty<250?216:284,u.s)};
    return target;
  }
  function advance(g,u,c,t){
    let p=approach(u,t),d=dist(u,p)||1,step=Math.min(d,c.speed/HZ);
    if(g.raid&&u.s)step*=1-.12*g.raid.buffs[6];
    if(Math.abs(p.x-u.x)>2)u.dx=p.x>u.x?1:-1;
    u.x+=step*(p.x-u.x)/d;u.y+=step*(p.y-u.y)/d;u.walk+=step;
  }
  // The bridges are 192 units apart. Use opposing rosters in spawn order,
  // with an overlap at the middle for units that can still reach both lanes.
  // Scratch data is rebuilt for each step, never saved in a replay.
  const sides=[[],[]],left=[[],[]],right=[[],[]];
  const margin=Math.max(...cards.filter(c=>!c.spell).map(c=>c.r+c.speed/HZ));
  function indexUnit(u){
    sides[u.s].push(u);
    if(u.x<=200+margin)left[u.s].push(u);
    if(u.x>=200-margin)right[u.s].push(u);
  }
  function indexUnits(units){
    for(let i=0;i<2;i++)sides[i].length=left[i].length=right[i].length=0;
    for(let i=0;i<units.length;i++)if(units[i].hp>0)indexUnit(units[i]);
  }
  function act(g,u){
    if(u.hp<=0)return;
    if((u.tower||u.building)&&u.cd>0&&!u.ice&&!(u.building&&cards[u.card].recruit!==undefined)){u.cd--;if(u.cd)return}
    if(u.ice>0){u.ice--;return}
    if(u.cd>0)u.cd--;
    const c=u.tower?u:cards[u.card];
    if(!u.tower&&g.tick-u.born<7)return;
    if(u.building&&c.recruit!==undefined){
      if(u.cd)return;
      const recruit=cards[c.recruit],x=u.x,y=u.y+(u.s?1:-1)*(u.r+recruit.r+2);
      u.cd=c.delay;
      g.units.push({s:u.s,id:g.serial++,card:c.recruit,lane:u.lane,x,y,hp:recruit.hp,max:recruit.hp,
        r:recruit.r,cd:7,ice:0,hit:-10,attack:-10,born:g.tick,dx:u.dx,walk:0});
      train(g,g.units[g.units.length-1]);
      indexUnit(g.units[g.units.length-1]);
      note(g,'spawn',x,y,u.s,{card:c.recruit,sound:'in4',vol:.48});
      return;
    }
    let best=Infinity,enemy=null;
    const sight=u.tower||u.building?c.reach:Math.max(c.reach+12,69)+u.r;
    const opponents=(u.x+sight<=200?left:u.x-sight>=200?right:sides)[1-u.s];
    for(let i=0;i<opponents.length;i++){
      const t=opponents[i];
      if(t.hp<=0||(c.buildings&&!t.building))continue;
      const range=sight+t.r;
      if(Math.abs(t.x-u.x)>range||Math.abs(t.y-u.y)>range)continue;
      const distance2=(u.x-t.x)**2+(u.y-t.y)**2;
      if(distance2>range*range+1e-8)continue;
      let d=Math.sqrt(distance2)-t.r;
      if(d<best&&d<=sight){
        if(c.reach<15&&Math.abs(u.y-250)>33&&Math.abs(t.y-250)>33&&(u.y-250)*(t.y-250)<0&&Math.abs(u.x-t.x)>52)continue;
        // A unit reloading in range cannot advance or attack this tick.
        // Any still closer target is also in range.
        if(u.cd&&dist(u,t)<=u.r+c.reach+t.r)return;
        best=d;enemy=t;
      }
    }
    if(u.tower||u.building){if(enemy&&!u.cd)fire(g,u,enemy,c);return}
    if(c.heal&&!u.cd){
      let nearest=null,min=90;
      for(const v of sides[u.s])if(v!==u&&!v.building&&v.hp>0&&v.hp<v.max){
        const d=dist(v,u);if(d<min){nearest=v;min=d}
      }
      if(nearest){fire(g,u,nearest,c,true);return}
    }
    if(g.raid&&!u.s&&!enemy){
      const gate={x:BRIDGES[u.lane],y:65};
      if(dist(gate,u)>21)advance(g,u,c,gate);
      else{
        u.hp=0;g.raid.breaches++;
        g.players[0].energy=Math.min(10000,g.players[0].energy+1000);
        note(g,'gem',u.x,u.y,0,{sound:'gem'});
      }
      return;
    }
    let base=(1-u.s)*3,post=g.towers[base+u.lane],goal=post?.hp>0?post:g.towers[base+2];
    let t=enemy||goal;
    if(dist(t,u)<=u.r+c.reach+t.r){if(!u.cd)fire(g,u,t,c)}
    else advance(g,u,c,t);
  }
  function spread(g){
    let list=g.units;
    for(let i=0;i<list.length;i++){
      let u=list[i];if(u.hp<=0)continue;
      for(let j=i+1;j<list.length;j++){
        let v=list[j],edge=u.r+v.r;
        if(v.hp<=0||Math.abs(u.x-v.x)>=edge||Math.abs(u.y-v.y)>=edge)continue;
        const d=dist(u,v);
        if(d>=edge)continue;
        let dx=d?(u.x-v.x)/d:1,dy=d?(u.y-v.y)/d:0,delta=(edge-d)*.37;
        // Allies can use their own gate, including at the narrow bridge exits.
        if((u.building||v.building)&&u.s===v.s)continue;
        if(u.building){v.x-=dx*(edge-d);v.y-=dy*(edge-d);continue}
        if(v.building){u.x+=dx*(edge-d);u.y+=dy*(edge-d);continue}
        u.x+=dx*delta;u.y+=dy*delta;v.x-=dx*delta;v.y-=dy*delta;
      }
      if(u.building)continue;
      u.x=clamp(u.x,36,364);u.y=clamp(u.y,18,482);
      if(Math.abs(u.y-250)<31)u.x=clamp(u.x,BRIDGES[u.lane]-17,BRIDGES[u.lane]+17);
    }
  }
  function score(g,s){
    return g.towers.filter(t=>t.s!==s&&t.hp<=0).reduce((a,t)=>a+(t.main?3:1),0);
  }
  function result(g){
    if(g.raid){
      if(!g.towers[2].hp)g.winner=1;
      else if(!g.raid.remaining)g.winner=0;
      else if(g.tick>=g.limit)g.winner=1;
      return;
    }
    let a=g.towers[2].hp,b=g.towers[5].hp;
    if(!a||!b){g.winner=a===b?-1:a?0:1;return}
    if(g.tick>=g.limit){
      let diff=score(g,0)-score(g,1)||g.towers.reduce((n,t)=>n+(t.s?-t.hp:t.hp),0);
      g.winner=diff===0?-1:diff>0?0:1;
    }
  }
  // The aura is sampled once per tick, independent of render rate and action order.
  function rally(units){
    let active=false;
    for(const u of units){u.inspired=false;if(u.card===14&&u.hp>0)active=true}
    if(!active)return;
    for(const lead of units)if(lead.card===14&&lead.hp>0){
      const radius=cards[lead.card].aura;
      for(const u of sides[lead.s])if(u!==lead&&!u.building&&
        (u.x-lead.x)**2+(u.y-lead.y)**2<=radius*radius)u.inspired=true;
    }
  }
  function retain(list,keep,tick){
    let pos=0;
    for(let i=0;i<list.length;i++)if(keep(list[i],tick))list[pos++]=list[i];
    list.length=pos;
  }
  const flying=(b,t)=>b.at>t,alive=u=>u.hp>0,visible=(f,t)=>t-f.t<f.life;
  function step(g){
    if(g.winner!==null)return;
    // Visual interpolation only. Simulation and network commands use x/y.
    for(const u of g.units){u.prevX=u.x;u.prevY=u.y;u.prevWalk=u.walk}
    ++g.tick;
    if(g.raid)invade(g);
    for(const u of g.units)if(u.building&&u.expires<=g.tick)hit(g,u,u.hp);
    if(g.event==='flock'&&g.tick%(20*HZ)===0){
      const x=BRIDGES[(g.tick/(20*HZ)-1)%2];
      for(let s=0;s<2;s++)deploy(g,s,10,x,orient(321,s),'flock-'+s+'-'+g.tick);
    }
    const refill=g.storm?(g.storm.haste||g.tick>=g.limit-20*HZ?48:24):g.island?.haste?48:g.raid?Math.round(34*(1+.2*g.raid.buffs[2])):g.event==='rush'||g.tick>=TIME-900?48:24;
    for(let p of g.players)p.energy=Math.min(10000,p.energy+refill);
    if(!g.raid&&!g.storm&&g.tick%400===160)g.gem=(Math.floor(g.tick/400))%2;
    if(g.gem>=0){
      const gem={x:BRIDGES[g.gem],y:250};
      let u=g.units.find(u=>!u.building&&u.hp>0&&dist(u,gem)<25);
      if(u){let p=g.players[u.s];p.bonus++;p.energy=Math.min(10000,p.energy+2000);
        note(g,'gem',gem.x,gem.y,u.s,{life:22,sound:'gem'});g.gem=-1;}
    }
    if(g.shots.length){
      for(const b of g.shots)if(b.at<=g.tick)impact(g,b);
      retain(g.shots,flying,g.tick);
    }
    const count=g.units.length;
    indexUnits(g.units);
    rally(g.units);
    for(const u of g.towers)act(g,u);
    // Recruits wait until the next tick, as in the original snapshot.
    for(let i=0;i<count;i++)act(g,g.units[i]);
    retain(g.units,alive);spread(g);
    if(g.fx.length)retain(g.fx,visible,g.tick);
    result(g);
  }
  function think(g,level=1,s=1,rand=Math.random){
    const p=g.players[s],hand=p.cards.slice(0,4).filter(i=>cards[i].cost*1000<=p.energy);
    if(!hand.length)return 10;
    const danger=g.units.filter(u=>u.s!==s).sort((a,b)=>orient(b.y,s)-orient(a.y,s));
    let def=danger.length&&orient(danger[0].y,s)>208;
    let ally=g.units.find(u=>u.s===s&&u.hp>=300);
    let enemy=g.towers.filter(t=>t.s!==s&&t.hp>0).sort((a,b)=>a.hp-b.hp)[0];
    let l=def?danger[0].lane:ally?ally.lane:g.gem>=0?g.gem:rand()<.52?lane(enemy.x):+(rand()<.5);
    if(g.storm&&!def&&rand()<.72){
      const flags=g.storm.flags;
      if(flags[0]===s&&flags[1]!==s)l=1;
      else if(flags[1]===s&&flags[0]!==s)l=0;
      else if(flags[0]!==flags[1])l=flags[1]===1-s?1:0;
    }
    function priority(i){
      const c=cards[i];
      let value=rand()*(level===0?6:2);
      if(c.building)return g.units.some(u=>u.s===s&&u.card===i)?-4:value+(c.recruit===undefined?(def?3:0):1);
      if(c.spell){
        if(enemy.hp<=c.damage*.3)return 50;
        if(!danger.length)return -2;
        let group=danger.filter(u=>dist(u,danger[0])<c.area).length;
        value+=group>1&&i!==6?4:0;
        if(i===6&&!ally)value-=2;
      }else if(def)value+=c.buildings?-3:(c.splash||c.sweep||c.chain)?3:1;
      else value+=ally?(c.aura||c.heal||c.reach>40?3:0):(c.buildings||c.hp>500?2:0);
      return value;
    }
    let id=hand.map(i=>[i,priority(i)]).sort((a,b)=>b[1]-a[1])[0][0],c=cards[id];
    let x=BRIDGES[l]+rand()*44-22,y=orient(def?335:ally?292:c.speed>40?290:355,s);
    if(c.spell){let t=enemy.hp<=c.damage*.3?enemy:danger[0]||enemy;x=t.x;y=t.y}
    if(c.building){
      const spots=c.recruit===undefined?[[0,317],[48,335],[-48,335],[0,439]]:[[0,444],[55,395],[-55,395],[0,320]];
      for(const [offset,ry] of spots)if(play(g,s,id,BRIDGES[l]+offset,orient(ry,s)))return 65;
      return 21;
    }
    play(g,s,id,x,y);
    return Math.round([123,64,21][level]+rand()*[74,46,12][level]);
  }
  return {deploy,note,hit,trial,recruits,opponent,scaled,siege,offers,relics,meteor,HZ,TIME,BRIDGES,START,cards,bots,toString,parseDeck,clamp,orient,create,play,valid,step,score,think};
})();
if(typeof module!=='undefined')module.exports=Vale;
