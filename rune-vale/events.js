'use strict';
// Daily rewards are cosmetic and local. They never alter Firebase stats.
const Season=(()=>{
  const modes=[
    {id:'rush',name:'Блиц',art:11,time:'1:00',desc:'Полная мана на старте и двойное восстановление весь бой.'},
    {id:'mirror',name:'Зеркало',art:2,time:'2:30',desc:'У тебя и бота одинаковые восемь карт. В каждом бою новый набор.'},
    {id:'flock',name:'Налёт',art:10,time:'2:30',desc:'Каждые 20 секунд обе стороны получают по два ворона. Мосты чередуются.'}
  ];
  const goals=[
    {name:'Заверши бой в событии',target:1},
    {name:'Разыграй 12 карт',target:12},
    {name:'Одержи 2 победы',target:2}
  ];
  const faces=[
    [12,0,'Командир'],[0,1,'Лучник'],[8,2,'Рыцарь'],[9,3,'Дракон'],[4,5,'Разбойник'],
    [2,7,'Маг'],[7,9,'Лекарь'],[1,12,'Голем'],[15,15,'Капитан'],[13,18,'Вожак']
  ];
  const key=uid=>'glore.daily.1.'+(uid||'guest');
  const memory=new Map();
  function today(now=new Date()){
    return [now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
  }
  function load(uid,day=today()){
    let raw=memory.get(key(uid))||{};
    try{raw=JSON.parse(localStorage.getItem(key(uid)))||raw}catch{}
    const stars=Number.isSafeInteger(raw.stars)&&raw.stars>0?raw.stars:0;
    const face=faces.some(([id,n])=>id===raw.face&&stars>=n)?raw.face:12;
    const progress=goals.map(({target},i)=>{
      const v=raw.day===day&&raw.progress?.[i];
      return Number.isInteger(v)?Math.max(0,Math.min(target,v)):0;
    });
    const claimed=raw.day===day&&raw.claimed===true;
    const stage=raw.day===day&&Number.isInteger(raw.stage)&&raw.stage>=0&&raw.stage<=3?raw.stage:0;
    const bestWave=Number.isSafeInteger(raw.bestWave)&&raw.bestWave>0?raw.bestWave:0;
    const bestKills=Number.isSafeInteger(raw.bestKills)&&raw.bestKills>0?raw.bestKills:0;
    const seals=raw.day===day&&Array.isArray(raw.seals)?[3,6,9].filter(n=>raw.seals.includes(n)):[];
    return {day,stars,face,progress,claimed,stage,bestWave,bestKills,seals};
  }
  function save(uid,data){
    memory.set(key(uid),data);
    try{localStorage.setItem(key(uid),JSON.stringify(data))}catch{}
  }
  function claim(uid){
    const data=load(uid);
    if(data.claimed)return null;
    data.claimed=true;
    data.stars++;
    return award(uid,data,data.stars-1);
  }
  function route(day){
    const [y,m,d]=day.split('-').map(Number);
    const offset=Date.UTC(y,m-1,d)/86400000;
    return modes.map((_,i)=>modes[(i+offset)%modes.length]);
  }
  function record(uid,event,used,win,trip){
    const data=load(uid),added=[+!!event,used,+win],prior=data.stars;
    data.progress=data.progress.map((v,i)=>{
      const next=Math.min(goals[i].target,v+added[i]);
      if(next>v&&next===goals[i].target)data.stars++;
      return next;
    });
    if(win&&trip&&trip.uid===uid&&trip.day===data.day&&trip.stage===data.stage&&
       data.stage<3&&route(data.day)[data.stage].id===event){
      if(++data.stage===3)data.stars+=2;
    }
    return award(uid,data,prior);
  }
  function award(uid,data,prior){
    save(uid,data);
    return {earned:data.stars-prior,unlocked:faces.filter(([,n])=>n>prior&&n<=data.stars).map(f=>f[2])};
  }
  function rift(uid,wave,kills,won){
    const data=load(uid),prior=data.stars;
    data.bestWave=Math.max(data.bestWave,wave);
    data.bestKills=Math.max(data.bestKills,kills);
    if(won&&[3,6,9].includes(wave)&&!data.seals.includes(wave)){
      data.seals.push(wave);data.stars++;
    }
    return award(uid,data,prior);
  }
  function equip(uid,id){
    const data=load(uid);
    if(!faces.some(([f,n])=>f===id&&n<=data.stars))return false;
    data.face=id;save(uid,data);return true;
  }
  return {modes,goals,faces,load,record,equip,claim,route,rift};
})();
if(typeof module!=='undefined')module.exports=Season;
