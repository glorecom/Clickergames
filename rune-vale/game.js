'use strict';
(()=>{
const $=id=>document.getElementById(id);
const {cards,bots,TIME,HZ}=Vale;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const hues=['#46845c','#8c6955','#3653a1','#b04922','#666987','#996442','#2580ad','#258f8d','#376ab3','#739742','#675596','#b77931','#4569a2','#9d3e35','#6f7257','#845ba2','#b16c31','#704179','#3589af','#19645c','#8c4334','#52723c','#99603c','#628e55'];
const pic=id=>'<i class="art'+(id>=16?' recruit':'')+'" style="--hue:'+hues[id]+';--x:'+(id%4)*100/3+'%;--y:'+(id>=16?(id>=20?100:0):Math.floor(id/4)*100/3)+'%"></i>';
function card(id,slot,viewOnly=false,levels=g?.training){
  let c=cards[id],tag=viewOnly?'div':'button';
  const face=c.building?'<i class="art outpost post'+id+'"></i>':pic(c.portrait??id);
  return '<'+tag+' class="card'+(c.spell?' spell':c.building?' structure':'')+'" data-slot="'+slot+'" aria-label="'+c.name+', '+c.cost+' маны">'+face+(fighter(c)?'<em class="lv">'+(levels?.[id]||1)+'</em>':'')+'<span>'+c.name+'</span><b>'+c.cost+'</b></'+tag+'>';
}
const defaults={level:1,deck:Vale.toString(Vale.START),audio:true,music:50,effects:78,played:0,wins:0,run:0,best:0,cups:0};
let prefs={...defaults,alias:"Гость"};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('rune.vale.v1')))}catch{}
if(!prefs.winterMix){
  prefs.music=Math.min(50,prefs.music);
  prefs.winterMix=true;
}
const deck=Vale.parseDeck(prefs.deck);
if(!bots[prefs.level])prefs.level=1;
const guest={...prefs};
function save(){
  prefs.deck=Vale.toString(deck);
  if(!Vault.user)Object.assign(guest,prefs);
  else{
    Object.assign(guest,{audio:prefs.audio,music:prefs.music,effects:prefs.effects});
    Vault.queue(prefs);
  }
  try{localStorage.setItem('rune.vale.v1',JSON.stringify(guest))}catch{}
  refreshHome();
}
function rival(){
  const b=bots[prefs.level];
  $('bounty').innerHTML=icon('prize')+'+'+10*(prefs.level+1);
  $('rival').innerHTML=pic(b.pic)+'<span>'+b.name+'<small>'+b.rank+'</small></span>';
}
function audioUI(){
  Sound.levels(prefs);
  document.querySelectorAll('.audio').forEach(el=>{
    el.innerHTML=icon(prefs.audio&&(prefs.music||prefs.effects)?'sound':'silent');
    el.onclick=mixer;
  });
}
function mixer(){
  const local=mode==='play'&&!net;
  if(local){mode='pause';drag=aim=null;cancelAnimationFrame(frameId)}
  const exit=()=>{if(local)resume();else close()};
  const slider=(key,name)=>'<label class="volume"><span>'+name+'<output id="'+key+'Val"></output></span><input aria-label="'+name+'" type="range" min="0" max="100" step="1" id="'+key+'"></label>';
  modal('Звук','<div class="song"><i class="art a12"></i><div><small id="engine">MP3</small><h3 id="song"></h3></div><b id="bars" aria-hidden="true"></b></div>'+
    '<div id="soundOptions"></div>'+
    '<div class="row">'+action('mute','','')+action('listen','Проверить','green')+'</div>'+
    '<p>Нажми «Проверить», чтобы услышать дракона. Если в чате тихо, открой игру в Safari.</p>'+action('output','Переключить на Web Audio','green')+
    action('okSound','Готово'),exit);
  const bars=$('bars'),song=$('song');
  let kind;
  function options(){
    const mobile=Sound.fixed&&!Sound.alternate();
    if(kind===mobile)return;
    kind=mobile;
    $('soundOptions').innerHTML=mobile?
      '<p id="musicLabel">Музыка</p><div class="mix" role="group" aria-labelledby="musicLabel">'+
      ['Выкл.','Тихо','Средне','Громко'].map((label,i)=>'<button data-mix="'+[0,25,50,100][i]+'">'+label+'</button>').join('')+'</div>'+action('switchFx','','green'):
      slider('music','Музыка')+slider('effects','Эффекты');
    if(mobile){
      for(const btn of $('soundOptions').querySelectorAll('[data-mix]'))btn.onclick=()=>{
        prefs.music=Number(btn.dataset.mix);if(prefs.music)prefs.audio=true;apply();Sound.unlock();
      };
      $('switchFx').onclick=()=>{prefs.effects=prefs.effects?0:78;prefs.audio=true;apply();Sound.unlock();Sound.sample('steel')};
    }else{
      for(const id of ['music','effects']){
        $(id).oninput=()=>{prefs[id]=Number($(id).value);if(prefs[id])prefs.audio=true;apply();Sound.unlock()};
      }
      $('effects').onchange=()=>Sound.sample('steel',.72);
    }
  }
  let last=-200;
  function show(t){
    if(!bars.isConnected)return;
    if(t-last>70){
      const label=Sound.status();
      const hide=Sound.alternate()||!prefs.audio||!prefs.music;
      if($('musicPlayer').hidden!==hide)$('musicPlayer').hidden=hide;
      const engine=Sound.alternate()?'WEB AUDIO':'MP3';
      if($('engine').textContent!==engine)$('engine').textContent=engine;
      const out=Sound.alternate()?'Включить MP3-плеер':'Переключить на Web Audio';
      if($('output').textContent!==out)$('output').textContent=out;
      if(song.textContent!==label)song.textContent=label;
      bars.style.setProperty('--level',Math.round(Sound.peak()*100)+'%');
      last=t;
    }
    requestAnimationFrame(show);
  }
  show(performance.now());
  function apply(){
    $('mute').textContent=prefs.audio?'Выключить':'Включить';
    options();
    if(kind){
      const mix=!prefs.audio||!prefs.music?0:prefs.music<34?25:prefs.music<67?50:100;
      for(const btn of $('soundOptions').querySelectorAll('[data-mix]'))btn.setAttribute('aria-pressed',String(+btn.dataset.mix===mix));
      $('switchFx').textContent='Эффекты '+(prefs.effects&&prefs.audio?'✓':'—');
    }else for(let id of ['music','effects']){
      $(id).value=prefs[id];$(id+'Val').textContent=prefs[id]+'%';
      $(id).style.setProperty('--value',prefs[id]+'%');
    }
    audioUI();save();
  }
  function ensureSound(){
    prefs.audio=true;
    if(!prefs.effects)prefs.effects=72;
    if(!prefs.music)prefs.music=50;
    apply();Sound.unlock();
  }
  $('listen').onclick=()=>{ensureSound();Sound.test()};
  $('output').onclick=()=>{ensureSound();Sound.toggleOutput();apply()};
  $('mute').onclick=()=>{prefs.audio=!prefs.audio;if(prefs.audio&&!prefs.music&&!prefs.effects){prefs.music=50;prefs.effects=72}apply();Sound.unlock();Sound.sample('pick')};
  $('okSound').onclick=exit;
  apply();
}
let toastId;
function toast(message){
  clearTimeout(toastId);$('toast').hidden=false;$('toast').textContent=message;
  toastId=setTimeout(()=>$('toast').hidden=true,2000);
}
function close(){
  $('overlay').hidden=true;$('panelTop').replaceChildren();$('panelBody').replaceChildren();$('musicPlayer').hidden=true;$('home').inert=false;$('battle').inert=false;
  modalClose=null;
}
let modalClose=null;
function modal(title,html,onClose=close){
  $('home').inert=true;$('battle').inert=true;modalClose=onClose;
  $('overlay').hidden=false;
  $('musicPlayer').hidden=true;
  $('panelTop').innerHTML='<div class="header"><h2 id="modalName">'+title+'</h2>'+
   (onClose?'<button id="close" class="square" aria-label="Закрыть">'+icon('x')+'</button>':'')+'</div>';
  $('panelBody').innerHTML=html;
  $('panel').scrollTop=0;
  if($('close'))$('close').onclick=onClose;
}
function action(id,label,cls='gold'){return '<button class="big '+cls+'" id="'+id+'">'+label+'</button>'}
$('overlay').onclick=e=>{if(e.target===$('overlay'))modalClose?.()};
const ranks=[['Рекрут',0],['Оруженосец',50],['Рыцарь',150],['Командор',350],['Маршал',700],['Магистр',1200],['Легенда',2000]];
function rankIndex(c){return ranks.filter(r=>r[1]<=c).length-1}
const localPlayer=()=>Vault.user?.uid||'';
const prices=[50,90,150,230,340,480,650,850];
const fighter=c=>!c.spell&&!c.building;
let battleOwner='',walletKey='',wallet;
function purse(){
  const key='glore.training.1.'+(localPlayer()||'guest');
  if(key===walletKey)return wallet;
  walletKey=key;
  let data;
  try{data=JSON.parse(localStorage.getItem(key))}catch{}
  wallet={guestUid:data?.guestUid,offset:Number.isSafeInteger(data?.offset)?data.offset:0,gold:Number.isSafeInteger(data?.gold)&&data.gold>=0?data.gold:150,
    levels:cards.map((c,i)=>{
      const n=data?.levels?.[i];
      return fighter(c)&&Number.isInteger(n)&&n>=1&&n<=9?n:1;
    })};
  return wallet;
}
function balance(){
  $('wallet').classList.toggle('longGold',purse().gold>=100000);
  $('goldCount').textContent=purse().gold.toLocaleString('ru-RU');
}
const ownerUid='3sZSFcDlVlcyr88nHqeJnvsbS4A3';
const isOwner=()=>localPlayer()===ownerUid;
const trainingPath='runeValeTraining';
function trainingRef(u){
  const {d,db}=u.api;
  return d.ref(db,trainingPath+'/'+u.uid);
}
function encodeGold(u,rev){
  const p=purse();
  return {alias:u.saved.alias,levels:p.levels.join(''),gold:p.gold,rev};
}
function loadGold(data){
  wallet={gold:data.gold,levels:cards.map((c,i)=>Number(data.levels[i])||1)};
  cacheGold();
}
function pendingKey(u){return 'glore.pending.1.'+u.uid}
function persistQueue(u){
  try{localStorage.setItem(pendingKey(u),JSON.stringify(u.changes))}catch{}
}
async function syncGold(u){
  if(!u||u!==Vault.user||u.writing||!u.changes?.length||u.stale)return;
  u.writing=true;
  try{
    while(u===Vault.user&&u.changes.length){
      await u.api.d.set(trainingRef(u),u.changes[0]);
      u.changes.shift();persistQueue(u);
    }
  }catch{
    u.stale=true;
    toast('Прокачка не синхронизирована. Открой профиль и сверь прогресс.');
  }finally{u.writing=false}
}
let guestReady=false,guestTag='',guestTimer;
function applyGuestBalance(uid,offset){
  if(Vault.user)return;
  const p=purse(),next=offset??0;
  if(p.guestUid===uid&&p.offset===next)return;
  const delta=next-(p.guestUid===uid?p.offset:0);
  p.guestUid=uid;p.offset=next;
  p.gold=Math.max(0,Math.min(99999999,p.gold+delta));
  cacheGold();
  if(delta)notifyGold();
}
function notifyGold(){
  if($('choice'))collection();
  if($('smithDone'))openForge();
  toast('Баланс обновлён · '+purse().gold+' золота');
}
function reportGuest(){
  if(!guestReady||Vault.user)return;
  clearTimeout(guestTimer);
  guestTimer=setTimeout(async()=>{
    if(Vault.user)return;
    const tag=await Vault.guestReport(()=>{
      const {gold,levels}=purse(),{played,wins,cups}=prefs;
      return {gold,levels:levels.join(''),played,wins,cups};
    },applyGuestBalance);
    if(Vault.user||!tag)return;
    guestTag=tag;
    if($('guestTag'))$('guestTag').textContent='Гость · '+tag;
  },350);
}
function startGuest(){
  if(Vault.user)return;
  guestReady=true;
  toast('Администратор видит статистику гостя и может менять баланс золота.');
  reportGuest();
}
function storeGold(){
  const u=Vault.user;
  cacheGold();
  if(!u){reportGuest();return}
  if(!u.trainingRev){toast('Сверь прогресс в профиле');return}
  u.changes.push(encodeGold(u,++u.trainingRev));
  persistQueue(u);syncGold(u);
}
async function openGold(importGuest){
  const u=Vault.user;
  if(u.writing)throw Error('pending');
  const {d}=u.api,ref=trainingRef(u);
  walletKey='';purse();
  let remote=(await d.get(ref)).val();
  if(Vault.user!==u)throw Error('session');
  if(!remote){
    if(importGuest)wallet={gold:importGuest.gold,levels:importGuest.levels.slice()};
    remote=encodeGold(u,1);
    await d.set(ref,remote);
  }
  if(Vault.user!==u)throw Error('session');
  let pending=[];
  try{pending=JSON.parse(localStorage.getItem(pendingKey(u)))||[]}catch{}
  if(!Array.isArray(pending))pending=[];
  const match=pending.find(p=>p.rev===remote.rev);
  if(pending.length&&pending[0].rev<=remote.rev&&(!match||match.gold!==remote.gold||match.levels!==remote.levels)){
    pending=[];toast('Загружена более новая прокачка с другого устройства');
  }
  u.changes=pending.filter(p=>p.rev>remote.rev);
  const latest=u.changes.slice(-1)[0]||remote;
  u.trainingRev=latest.rev;u.stale=false;
  loadGold(latest);persistQueue(u);syncGold(u);
  u.stopGold?.();
  u.stopGold=d.onValue(ref,snap=>{
    const incoming=snap.val();
    if(Vault.user!==u||!incoming||u.adjusting||incoming.rev<=u.trainingRev)return;
    if(u.writing||u.changes.length)return;
    u.trainingRev=incoming.rev;loadGold(incoming);notifyGold();
  });
}
function upgrade(i){
  const p=purse(),cost=prices[p.levels[i]-1];
  if(!fighter(cards[i])||!cost||p.gold<cost)return false;
  p.gold-=cost;p.levels[i]++;storeGold();Sound.sample('gem');
  toast(cards[i].name+' · уровень '+p.levels[i]);
  return true;
}
function cacheGold(){
  try{localStorage.setItem(walletKey,JSON.stringify(wallet))}
  catch{toast('Золото доступно только до закрытия страницы')}
  balance();
}
function pay(amount){
  if(!amount||battleOwner!==localPlayer())return '';
  amount=Math.min(amount,99999999-purse().gold);purse().gold+=amount;storeGold();
  return '<div class="payout"><i class="coin"></i> +'+amount+' золота</div>';
}
function forge(back=close){
  const owner=localPlayer();
  function show(){
    const {gold,levels}=purse();
    const order=[...deck,...cards.map((_,i)=>i).filter(i=>!deck.includes(i))].filter(i=>fighter(cards[i]));
    const rows=order.map(i=>{
      const c=cards[i],n=levels[i],cost=prices[n-1];
      const stat=v=>Vale.scaled(v,n)+(cost?' → '+Vale.scaled(v,n+1):'');
      return '<div class="smith">'+pic(c.portrait??i)+'<div><b>'+c.name+' · '+n+' ур.</b><small>Здоровье '+stat(c.hp)+'<br>Урон '+stat(c.damage)+(c.heal?'<br>Лечение '+stat(c.heal):'')+'</small></div>'+
        '<button id="raise'+i+'" '+(!cost||gold<cost?'disabled':'')+' aria-label="Улучшить — '+c.name+'">'+(cost?'↑ '+(n+1)+' ур.<br><i class="coin"></i> '+cost:'Макс.')+'</button></div>';
    }).join('');
    const scroll=$('panel').scrollTop;
    modal('Прокачка','<div class="treasury"><i class="coin"></i> '+gold+' золота</div><p>+5% к базовому здоровью, урону и лечению за уровень. В дуэлях у всех 1-й уровень.</p>'+rows+
      '<p>Победа приносит 40–80 золота, ничья — 25, поражение — 15. Волна Разлома — 15, волна с боссом — 45. '+(owner?'Золото и уровни сохраняются в профиле.':'Гостевой баланс хранится в этом браузере.')+'</p>'+action('smithDone','Готово'),back);
    $('smithDone').onclick=back;
    for(const i of order)$('raise'+i).onclick=()=>{
      if(owner!==localPlayer())return close();
      if(upgrade(i))show();
    };
    $('panel').scrollTop=scroll;
  }
  $('panel').scrollTop=0;show();
}
window.addEventListener('storage',e=>{
  if(e.key!==walletKey)return;
  walletKey='';balance();
  if(mode==='menu'&&$('smithDone'))openForge();
  if(mode==='menu'&&$('choice'))collection();
});
$('wallet').onclick=openForge;
function updateTasks(){
  balance();islandBadge();stormBadge();
  const data=Season.load(localPlayer());
  const done=Season.goals.filter((goal,i)=>data.progress[i]>=goal.target).length;
  $('riftBest').textContent=data.bestWave?'Рекорд · '+data.bestWave:'Оборона замка';
  $('taskMeter').textContent=done===3?'✓':done+'/3';
  $('chestMeter').textContent=data.claimed?'✓':'+1 ★';
  $('chest').dataset.taken=data.claimed;
  $('rewardDot').hidden=data.claimed;
  $('rewardsTab').setAttribute('aria-description',data.claimed?'Сундук получен':'Доступен сундук дня');
  $('starBank').textContent='★ '+data.stars;
  const unlocked=Season.faces.filter(([,n])=>n<=data.stars);
  $('faceFan').innerHTML=pic(data.face);
  $('faceCount').textContent='Открыто '+unlocked.length+' из '+Season.faces.length;
  $('tripMeter').textContent=data.stage===3?'✓':data.stage+'/3';
  const face=data.face;
  club?.face(face);
  $('portrait').style.cssText='--x:'+(face%4)*100/3+'%;--y:'+Math.floor(face/4)*100/3+'%;--hue:'+hues[face];
}
const themes=['Долина','Сияние','Цитадель','Затмение','Рассвет','Буря'];
let theme=0;
try{theme=Number(localStorage.getItem('glore.sky')??5)}catch{}
function paintTheme(){
  if(!Number.isInteger(theme)||!themes[theme])theme=0;
  $('scene').dataset.sky=theme;
  $('skyName').textContent=themes[theme];
  $('sky').setAttribute('aria-label','Сменить фон. Сейчас — '+themes[theme]);
}
$('sky').onclick=()=>{
  theme=(theme+1)%themes.length;
  try{localStorage.setItem('glore.sky',theme)}catch{}
  paintTheme();Sound.sample('pick');
  if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    $('scene').animate?.([{opacity:.42},{opacity:1}],{duration:420,easing:'ease-out'});
};
paintTheme();

function treasure(reward){
  updateTasks();
  const data=Season.load(localPlayer());
  const message=reward?.unlocked.length?'Открыт портрет «'+reward.unlocked[0]+'»':
    data.claimed?'Новый сундук появится в полночь.':'Собирай звёзды и открывай портреты для профиля.';
  modal('Сундук дня','<div class="vaultArt'+(data.claimed?' claimed':'')+(reward?' shine':'')+'">'+
    '<svg viewBox="0 0 80 80" aria-hidden="true"><use href="#reliquary"/></svg><strong>★</strong></div>'+
    '<h3 aria-live="polite">'+(reward?'Получено +1 ★':data.claimed?'Награда получена':'Внутри 1 ★')+'</h3>'+
    '<p>'+message+'</p><div class="statline">Твои звёзды<b>'+data.stars+' ★</b></div>'+
    (data.claimed?action('toFaces','Выбрать портрет'):action('collect','Открыть сундук')));
  if(data.claimed)$('toFaces').onclick=()=>quests('portraits');
  else $('collect').onclick=()=>{
    const result=Season.claim(localPlayer());
    if(result)Sound.sample('gem');
    treasure(result);
  };
}
function campaign(){
  updateTasks();
  const uid=localPlayer(),data=Season.load(uid),route=Season.route(data.day),step=data.stage;
  const nodes=route.map((m,i)=>{
    const done=i<step,active=i===step;
    return '<div class="stop '+(active?'active':done?'cleared':'')+'"><i>'+(done?'✓':i+1)+'</i>'+
      pic(bots[i].pic)+'<span>'+bots[i].name+'<small>'+m.name+' · '+bots[i].rank+'</small></span><b>'+
      (done?'Пройдено':'+'+10*(i+1)+icon('prize'))+'</b></div>';
  }).join('');
  modal('Поход дня','<div class="mapHead"><span>'+(step===3?'Поход завершён':'Победы · '+step+' / 3')+
    '</span><b>'+(step===3?'Получено':'За финал')+' +2 ★</b></div><div class="route">'+nodes+'</div>'+
    (step===3?'<p>Все три соперника побеждены! Новый маршрут откроется в полночь.</p>'+action('toFaces','Выбрать портрет'):
    '<p><b>'+route[step].name+' · '+route[step].time+'</b><br>'+route[step].desc+'</p>'+
    action('depart','В бой · этап '+(step+1))+'<p class="localNote">Поражение не сбрасывает этап. Новый поход в полночь.</p>'));
  if(step===3)$('toFaces').onclick=()=>quests('portraits');
  else $('depart').onclick=()=>{
    const latest=Season.load(localPlayer());
    if(uid!==localPlayer()||latest.day!==data.day||latest.stage!==step)return campaign();
    start(null,0,route[step].id,{uid,day:data.day,stage:step});
  };
}
function events(){
  modal('События','<div class="eventHead">Соперник · '+bots[prefs.level].name+' · '+bots[prefs.level].rank+'</div>'+
    Season.modes.map(m=>'<button class="eventTile '+m.id+'" id="event-'+m.id+'" aria-label="'+m.name+'">'+pic(m.art)+
      '<span><b>'+m.name+' <em>'+m.time+'</em></b><small>'+m.desc+'</small></span>'+icon('back')+'</button>').join('')+
    '<p class="localNote">Победа даёт '+10*(prefs.level+1)+' кубков. Твоя колода сохранится.</p>'+action('dailyLink','Задания дня','green'));
  for(const m of Season.modes)$('event-'+m.id).onclick=()=>start(null,0,m.id);
  $('dailyLink').onclick=quests;
}
function quests(view){
  updateTasks();
  const data=Season.load(localPlayer());
  const next=Season.faces.find(f=>f[1]>data.stars);
  const tasks='<div class="stars"><strong>★ '+data.stars+'</strong><span>За каждое задание +1 ★<small>Новый день в полночь</small></span></div>'+
    Season.goals.map(({name,target},i)=>{
      const v=data.progress[i],done=v===target;
      return '<div class="questLine'+(done?' complete':'')+'"><b>'+name+'</b><strong>'+(done?'✓ ': '')+v+'/'+target+'</strong>'+
      '<i><em style="width:'+100*v/target+'%"></em></i></div>';
    }).join('');
  const looks=view==='portraits';
  modal(looks?'Портреты':'Задания дня',(looks?'<p>Твои звёзды · '+data.stars+' ★</p>':tasks+'<h3 class="look">Портреты</h3>')+'<div class="looks">'+
    Season.faces.map(([id,n,title])=>'<button id="look'+id+'" aria-label="'+title+'" aria-pressed="'+(data.face===id)+'" '+(n>data.stars?'disabled':'')+'>'+pic(id)+
       (n>data.stars?'<span>'+n+' ★</span>':'')+'</button>').join('')+'</div>'+
    '<p class="localNote">'+(next?'Следующий портрет «'+next[2]+'» за '+next[1]+' ★. ':'Все портреты открыты. ')+
    'Звёзды и портреты хранятся на этом устройстве.</p>'+ (looks?action('listEvents','Готово'):action('listEvents','К событиям')));
  for(const [id,,title] of Season.faces)$('look'+id).onclick=()=>{
    if(Season.equip(localPlayer(),id)){
      updateTasks();
      for(const [n] of Season.faces)$('look'+n).setAttribute('aria-pressed',String(n===id));
      Sound.sample('gem');toast('Портрет · '+title);
    }
  };
  $('listEvents').onclick=looks?close:events;
}
function refreshHome(){
  onlineFriends();updateTasks();
  const n=rankIndex(prefs.cups),[title,start]=ranks[n],goal=ranks[n+1]?.[1];
  $('cups').textContent=prefs.cups;
  $('totalGames').textContent=prefs.played;
  $('totalWins').textContent=prefs.wins;
  $('maxStreak').textContent=prefs.best;
  $('alias').textContent=Vault.user?prefs.alias:'Гость';
  $('account').textContent=Vault.user?(Vault.status==='Сохранено'?'Профиль':Vault.status==='Сохраняем…'?'Запись…':'Проверить'):'Войти';
  $('rankTitle').textContent=title;
  $('rankGoal').textContent=goal?prefs.cups+' / '+goal:'Высший ранг';
  $('rankFill').style.width=(goal?100*(prefs.cups-start)/(goal-start):100)+'%';
  if($('sync'))$('sync').textContent=Vault.status;
}
function journey(){
  const n=rankIndex(prefs.cups);
  modal('Путь славы','<p>Победа приносит 10, 20 или 30 кубков по сложности. Дуэль с другом даёт 20.</p>'+
    ranks.map(([name,score],i)=>'<div class="statline tier '+(i===n?'current':'')+'">'+icon('crest')+name+'<b>'+(i===n?'Твой ранг':i<n?'Открыто':score+' кубков')+'</b></div>').join('')+action('backTier','Готово'));
  $('backTier').onclick=close;
}
// Access to the collection and large grants also require a recent login in RTDB rules.
let lockTimer;
function adminLogin(){
  if(!isOwner())return;
  modal('Управление','<form id="ownerForm"><p>Подтверди пароль игры для доступа на 5 минут.</p><input type="password" id="adminPw" autocomplete="current-password" placeholder="Пароль игры" required><p id="adminNote" role="alert"></p>'+action('unlock','Открыть панель')+'</form>',profile);
  const form=$('ownerForm'),u=Vault.user;
  form.onsubmit=async e=>{
    e.preventDefault();
    const {auth,b,d,db}=u.api;
    const user=auth.currentUser;
    if(!isOwner()||user?.uid!==ownerUid||$('unlock').disabled)return;
    $('unlock').disabled=true;
    const cred=b.EmailAuthProvider.credential(user.email,$('adminPw').value);
    $('adminPw').value='';
    try{
      await b.reauthenticateWithCredential(user,cred);
      await user.getIdToken(true);
      const until=Date.now()+290000;
      const snapshot=await readRoster(u.api);
      if(form.isConnected&&u===Vault.user)adminPanel(u,snapshot,until);
    }catch{
      if(form.isConnected){$('adminNote').textContent='Проверь пароль и подключение.';$('unlock').disabled=false}
    }
  };
}
function rosterData(ranks,training,guests){
  const profiles=Object.entries({...ranks,...training}).map(([uid])=>({
    ...ranks[uid],...training[uid],uid,guest:false
  }));
  return profiles.concat(Object.entries(guests).map(([uid,g])=>({
    ...g,uid,alias:'Гость · '+uid.slice(-8),guest:true
  }))).sort((a,b)=>(b.gold??-1)-(a.gold??-1)||a.alias.localeCompare(b.alias));
}
async function adjustOther(api,row,delta){
  if(!isOwner()||row.uid===ownerUid||!Number.isInteger(delta)||!delta||Math.abs(delta)>1000000)throw Error('amount');
  const gold=row.gold+delta;
  if(!Number.isSafeInteger(gold)||gold<0||gold>99999999)throw Error('balance');
  const {d,db}=api;
  const path=(row.guest?'runeValeGuests':trainingPath)+'/'+row.uid;
  const patch=row.guest?{gold,offset:(row.offset??0)+delta}:{gold,rev:row.rev+1};
  await d.update(d.ref(db,path),patch);
  return patch;
}
async function readRoster(api){
  const {d,db}=api;
  return Promise.all(['runeValeRanks',trainingPath,'runeValeGuests'].map(async path=>
    (await d.get(d.ref(db,path))).val()||{}));
}
function adminPanel(u,[ranks,rows,guests],until){
  if(!isOwner()||Vault.user!==u||Date.now()>=until)return close();
  const lock=()=>{clearTimeout(lockTimer);close()};
  modal('Управление','<div class="treasury" id="funds"></div>'+
    '<form id="grantForm"><input type="number" inputmode="numeric" min="1" max="1000000" required placeholder="Сумма от 1 до 1 000 000">'+
    '<div class="ownerActions">'+action('grant','+ Начислить')+action('subtract','− Списать','')+'</div></form>'+
    '<p id="grantNote" role="status">Для изменения чужого баланса раскрой карточку игрока.</p>'+
    '<div class="statline"><b>Игроки</b><button id="refreshRoster">Обновить</button></div>'+
    '<div class="kitBar" id="playerFilter"></div><input id="findPlayer" placeholder="Поиск по нику или коду гостя">'+
    '<div id="roster"></div><p>Гости учитываются по браузерам. Указаны последние полученные данные. Для старых профилей без синхронизации золото и уровни неизвестны.</p>'+
    action('lockPanel','Закрыть панель','green'),lock);
  const form=$('grantForm'),list=$('roster'),note=$('grantNote');
  clearTimeout(lockTimer);lockTimer=setTimeout(()=>{if(form.isConnected)lock()},until-Date.now());
  $('lockPanel').onclick=lock;
  let filter=0,all=[],busy=false;
  function show(){
    const query=$('findPlayer').value.toLowerCase().trim();
    list.replaceChildren();
    for(const row of all){
      if((filter===1&&row.guest)||(filter===2&&!row.guest)||!row.alias.toLowerCase().includes(query))continue;
      const item=document.createElement('details'),head=document.createElement('summary');
      head.textContent=row.alias+' · '+(row.gold==null?'нет данных о золоте':row.gold+' золота');item.append(head);
      function line(text){
        const div=document.createElement('div');div.className='statline';div.textContent=text;item.append(div);
      }
      line(row.guest?'Гостевой профиль':'Зарегистрирован');
      if(row.played!=null)line('Кубки '+row.cups+' · Бои '+row.played+' · Победы '+row.wins);
      if(row.uid!==u.uid&&row.gold!=null)playerControls(item,row);
      if(row.levels)cards.forEach((c,i)=>{if(fighter(c))line(c.name+' · '+(row.levels[i]||1)+' ур.')});
      else line('Уровни пока не синхронизированы');
      list.append(item);
    }
    if(!list.children.length)list.textContent='Нет совпадений';
  }
  function playerControls(item,row){
    const box=document.createElement('div');
    box.className='playerGold';
    box.innerHTML='<input type="number" inputmode="numeric" min="1" max="1000000" required aria-label="Сумма золота" placeholder="От 1 до 1 000 000">'+
      '<div class="ownerActions"><button class="big gold">+ Начислить</button><button class="big debit">− Списать</button></div>'+
      '<p role="status"></p><button class="big green" hidden>Подтвердить</button>';
    item.append(box);
    const input=box.querySelector('input'),status=box.querySelector('p');
    const [add,sub,confirm]=box.querySelectorAll('button');
    let delta=0;
    function reset(){delta=0;confirm.hidden=true;status.textContent=''}
    input.oninput=reset;
    function preview(sign){
      reset();
      if(busy||!valid()||!input.reportValidity())return;
      const change=sign*input.valueAsNumber,after=row.gold+change;
      if(after<0||after>99999999){status.textContent=after<0?'Недостаточно золота':'Превышен лимит баланса';return}
      delta=change;
      status.textContent=row.alias+' · '+(delta>0?'+':'')+delta+' золота. Баланс '+row.gold+' → '+after;
      confirm.hidden=false;
    }
    add.onclick=()=>preview(1);sub.onclick=()=>preview(-1);
    confirm.onclick=async()=>{
      if(!valid()||busy||!delta||Math.abs(delta)!==input.valueAsNumber)return;
      pending(true);input.disabled=confirm.disabled=true;
      const change=delta;
      try{
        const patch=await adjustOther(u.api,row,change);
        if(!valid())return;
        Object.assign((row.guest?guests:rows)[row.uid],patch);
        Object.assign(row,patch);
        item.querySelector('summary').textContent=row.alias+' · '+row.gold+' золота';
        input.value='';reset();status.textContent='Сохранено · '+row.gold+' золота';
        note.textContent=row.alias+' · '+(change>0?'+':'')+change+' золота';
      }catch{
        reset();status.textContent='Изменение не подтверждено. Обнови список и проверь баланс.';
      }finally{if(valid()){pending(false);input.disabled=confirm.disabled=false}}
    };
  }
  function render(){
    $('funds').textContent='Мой баланс · '+purse().gold;
    all=rosterData(ranks,rows,guests);
    const n=Object.keys(guests).length;
    $('playerFilter').innerHTML=['Все '+all.length,'Аккаунты '+(all.length-n),'Гости '+n].map((s,i)=>'<button aria-pressed="'+(i===filter)+'">'+s+'</button>').join('');
    $('playerFilter').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{filter=i;render()});
    show();
  }
  $('findPlayer').oninput=show;render();
  const valid=()=>form.isConnected&&isOwner()&&Vault.user===u&&Date.now()<until;
  function pending(value){
    busy=value;
    $('findPlayer').disabled=value;
    $('playerFilter').querySelectorAll('button').forEach(b=>b.disabled=value);
    for(const id of ['grant','subtract','refreshRoster'])$(id).disabled=value;
  }
  $('refreshRoster').onclick=async()=>{
    if(!valid()||busy)return;
    pending(true);
    try{
      const data=await readRoster(u.api);
      if(!valid())return;
      [ranks,rows,guests]=data;render();note.textContent='Список обновлён';
    }catch{note.textContent='Не удалось обновить список. Проверь подключение.'}
    finally{if(valid())pending(false)}
  };
  form.onsubmit=e=>e.preventDefault();
  $('grant').onclick=e=>adjust(e,false);
  $('subtract').onclick=e=>adjust(e,true);
  async function adjust(e,debit){
    e.preventDefault();
    if(!valid()||busy||!form.reportValidity())return;
    const amount=form.querySelector('input').valueAsNumber;
    if(!Number.isInteger(amount)||amount<1||amount>1000000)return;

    if(u.writing||u.changes?.length||!u.trainingRev){note.textContent='Сначала сверь прогресс в профиле.';return}
    const data=encodeGold(u,u.trainingRev+1);
    data.gold+=debit?-amount:amount;
    if(data.gold<0){note.textContent='Недостаточно золота. На счёте '+purse().gold;return}
    if(data.gold>99999999){note.textContent='Лимит баланса — 99 999 999';return}
    pending(true);$('lockPanel').disabled=true;$('close').disabled=true;modalClose=null;
    try{
      u.adjusting=true;
      await u.api.d.set(trainingRef(u),data);
      if(Vault.user!==u)return;
      u.trainingRev=data.rev;loadGold(data);rows[u.uid]=data;
      if(valid()){render();form.reset();note.textContent=(debit?'Списано −':'Начислено +')+amount}
    }catch{if(valid())note.textContent='Сверь прогресс и заново открой панель.'}
    finally{u.adjusting=false;if(form.isConnected){pending(false);$('lockPanel').disabled=false;$('close').disabled=false;modalClose=lock}}
  };
}
function profile(){
  const u=Vault.user;
  modal('Профиль','<div class="playerTitle">'+pic(Season.load(localPlayer()).face)+'<div><h3 id="nickname"></h3><span id="sync"></span></div></div>'+
    [['Кубки',prefs.cups],['Сыграно боёв',prefs.played],['Победы',prefs.wins],['Лучшая серия',prefs.best]].map(([k,v])=>'<div class="statline">'+k+'<b>'+v+'</b></div>').join('')+
    (u?(isOwner()?action('ownerAccess','Управление',''):'')+action('syncNow','Сверить прогресс','green')+action('logout','Выйти из аккаунта',''):
      '<p><b id="guestTag">Гость'+(guestTag?' · '+guestTag:'')+'</b><br>Администратор видит код гостя, золото, уровни, кубки, бои и победы и может менять баланс золота. Прогресс хранится на этом устройстве. Войди, чтобы играть на разных телефонах и попасть в рейтинг.</p>'+action('register','Регистрация')+action('login','Войти','green')));
  $('nickname').textContent=u?prefs.alias:'Гость';
  $('sync').textContent=u?Vault.status:'На устройстве';
  if(u){

    if(isOwner())$('ownerAccess').onclick=adminLogin;
    $('logout').onclick=async()=>{
      if(u.writing||u.changes?.length||u.conflict||u.flight||Vault.status!=='Сохранено'){toast('Сначала синхронизируй прогресс');return}
      try{await Vault.logout();install(guest);syncMap();startGuest()}catch{toast('Не удалось выйти')}
    };
    $('syncNow').onclick=async()=>{
      if(u.flight||u.writing){toast('Ждём подтверждения от сервера');return}
      if(u.conflict){conflict();return}
      if(Vault.status!=='Сохранено'){Vault.flush();return}
      await accountTask('resume');
    };
  }else{
    $('register').onclick=()=>authForm('create');
    $('login').onclick=()=>authForm('login');
  }
}
function install(data){
  const audio={audio:prefs.audio,music:prefs.music,effects:prefs.effects};
  Object.assign(prefs,defaults,data,audio);
  deck.splice(0,deck.length,...Vale.parseDeck(prefs.deck));
  rival();save();close();
  if($('home').dataset.page==='deck')collection();
}
function conflict(){
  modal('Два сохранения','<p>Прогресс изменился на другом устройстве. Выбери версию, которую нужно оставить. Вторая версия будет заменена.</p>'+
    action('keepCloud','Облако · '+Vault.user.saved.cups+' кубков')+action('keepPhone','Телефон · '+prefs.cups+' кубков','green'));
  for(const key of ['keepCloud','keepPhone'])$(key).onclick=async()=>{
    $('keepCloud').disabled=$('keepPhone').disabled=true;
    try{install(await Vault.resolve(key==='keepPhone'))}catch{conflict();toast('Проверь подключение')}
  };
}
function authForm(method='login'){
  const create=method==='create',nameOnly=method==='resume',alias=create||nameOnly;
  modal(nameOnly?'Новый профиль':create?'Регистрация':'Вход',
    '<form id="authForm">'+
    '<label>Ник<input id="nicknameInput" name="username" required maxlength="'+(alias?14:254)+'" minlength="3" placeholder="'+(alias?'3–14 символов':'Твой ник')+'" autocapitalize="off" autocomplete="username" autocorrect="off" spellcheck="false"></label>'+
    (nameOnly?'':'<label>Пароль<input type="password" id="pw" required autocomplete="'+(create?'new':'current')+'-password" minlength="'+(create?8:1)+'" placeholder="'+(create?'От 8 символов':'Введи пароль')+'"></label>')+
    (alias?'<p class="notice">В рейтинге видны ник, кубки и результаты боёв. Сохрани пароль в менеджере паролей. Сбросить его по почте нельзя.</p><label class="import"><input type="checkbox" id="import" checked>Перенести колоду и прогресс гостя ('+guest.cups+' кубков)</label>':
     '<p>После входа загрузятся твоя колода и прогресс. Для старого аккаунта введи прежний логин.</p>')+
    '<p role="alert" id="authError"></p>'+action('submitAuth',nameOnly?'Сохранить':create?'Создать аккаунт':'Войти')+'</form>'+
    (nameOnly?'':action('switchAuth',create?'Уже есть аккаунт':'Регистрация','green')));
  if($('switchAuth'))$('switchAuth').onclick=()=>{
    const old=$('nicknameInput').value;
    authForm(create?'login':'create');
    if(!old.includes('@'))$('nicknameInput').value=old;
  };
  $('authForm').onsubmit=e=>{
    e.preventDefault();
    let initial;
    const name=$('nicknameInput').value.trim().normalize('NFC');
    if(!Vault.valid(name)&&(alias||!name.includes('@'))){
      $('authError').textContent='Ник от 3 до 14 символов. Подойдут буквы, цифры, дефис и подчёркивание.';return
    }
    if(alias)initial=Vault.pack({...($('import').checked?guest:defaults),alias:name});
    accountTask(method,name,$('pw')?.value,initial);
  };
}
async function accountTask(method,name,pass,initial){
  const form=$('authForm');
  if(form){
    modalClose=null;document.activeElement?.blur();
    $('authError').textContent='Подключение…';
    $('panel').querySelectorAll('input,button').forEach(el=>el.disabled=true);
  }else modal('Профиль','<p>Загружаем прогресс…</p>',null);
  try{
    const transfer=initial&&$('import')?.checked?purse():null;
    const data=await Vault.open(method,name,pass,initial);

    if(data?.needsName){authForm('resume');return}
    if(!data){close();return}
    try{await openGold(transfer)}
    catch(e){
      if(Vault.user&&!Vault.user.trainingRev)await Vault.logout();
      throw e;
    }
    if(transfer)Isles.inherit(localPlayer());
    install(data);syncMap();
    if(Vault.user.conflict)conflict();
    else if(method!=='resume'||initial)toast('Прогресс сохранён');
  }catch(e){
    const reason=({'auth/email-already-in-use':'Ник занят. Выбери другой или войди.','auth/invalid-email':'Проверь ник.','auth/weak-password':'Придумай более сложный пароль.','auth/invalid-credential':'Проверь ник и пароль.','auth/too-many-requests':'Слишком много попыток. Попробуй позже.'})[e.code]||'Не удалось подключиться. Проверь интернет и повтори вход.';
    if(form){
      modalClose=close;$('authError').textContent=reason;
      $('panel').querySelectorAll('input,button').forEach(el=>el.disabled=false);
    }else{close();toast(reason)}
  }
}
async function leaderboard(){
  modal('Рейтинг','<div class="rankHead"><span>Игрок</span><span>Бои</span><span>Победы</span><span>Серия</span><span>Кубки</span></div><div id="standings"></div><p id="rankNote"></p>'+action('more','Показать ещё','green')+(!Vault.user?action('participate','Войти в рейтинг'):''));
  const box=$('standings'),note=$('rankNote'),more=$('more');
  let cursor,index=0;
  async function load(){
    more.hidden=true;note.textContent='Загрузка…';
    try{
      const data=await Vault.leaders(cursor);
      if(!box.isConnected)return;
      for(const row of data.slice(0,25)){
        cursor=row;
        const add=Vault.user&&Vault.user.uid!==row.uid;
        const line=document.createElement(add?'button':'div');line.className='rankRow'+(Vault.user?.uid===row.uid?' mine':'');
        if(add)line.onclick=()=>contacts(row);
        for(const v of [(++index)+'. '+row.alias,row.played,row.wins,row.best,row.cups]){
          const cell=document.createElement('span');cell.textContent=v;line.appendChild(cell);
        }
        box.appendChild(line);
      }
      note.textContent=index?(Vault.user?'Коснись ника, чтобы добавить игрока в друзья.':'Серия — лучший результат подряд.'):'Пока нет участников. Стань первым в рейтинге.';
      more.textContent='Показать ещё';more.hidden=data.length<=25;
    }catch{note.textContent='Рейтинг недоступен. Проверь интернет.';more.textContent='Повторить';more.hidden=false}
  }
  more.onclick=load;
  if($('participate'))$('participate').onclick=()=>authForm('create');
  load();
}
function help(){
  modal('Как играть',[
  '<b>Вкладки внизу.</b> В «Режимах» выбери приключение или событие. В «Дуэлях» найди друзей и рейтинг. В «Наградах» забери ежедневный сундук.',
  '<b>Твои башни синие.</b> Разрушь красный замок. Через 2:30 побеждает тот, кто снёс больше башен. При равенстве решает сумма здоровья построек.',
  '<b>Выбери карту</b> и коснись своей половины поля. Можно перетащить её пальцем.',
  '<b>Здания</b> ставь на свободном месте на своей стороне. Вышка стреляет, а казарма отправляет разбойников в бой. Обе стоят 24 секунды и не влияют на счёт башен.',
  '<b>Заклинания</b> можно направлять куда угодно. Урон по постройкам составляет 30%.',
  '<b>Собирай кристаллы.</b> Каждые 20 секунд на одном из мостов появляется кристалл. Первый отряд получает 2 маны для команды. Последние 45 секунд мана прибывает вдвое быстрее.',
  '<b>Башня бурь.</b> Веди отряды через мосты. Твой мост даёт одно очко в секунду, пока за него не идёт бой. Набери 42 очка или разрушь замок. Пройди пять этажей, выбирая усиления после побед.',
  '<b>Повторы.</b> Вверху вкладки «Режимы» можно посмотреть последние пять одиночных боёв на этом устройстве. Повторы не влияют на награды.',
  '<b>Код колоды.</b> Открой «Колода» → «Обмен» и скопируй код или введи код друга. Состав можно посмотреть до замены.',
  '<b>Архипелаг.</b> Победи на девяти островах. После каждых четырёх карт нажимай на руну справа внизу. За прохождение получишь золото, за победы над боссами — арены. Кубки не меняются. Звёзды можно добрать при повторном прохождении.',
  '<b>Разлом.</b> Победи всех до конца волны. За прорыв союзника к порталу получишь 1 ману. Нажми «Метеор», чтобы ударить по ближайшей к замку группе. Усиления действуют до конца забега.',
  '<b>Наборы.</b> В колоде три независимых набора. Последний выбранный становится активным. Запасные хранятся на устройстве.',
  '<b>FPS</b> показывает частоту отрисовки во время движения. Если бойцов не видно, нажми на счётчик и выбери «Совместимость 2D». Повторное нажатие вернёт режим «Плавность».',
  '<b>Первый ход.</b> Отправь голема к мосту, а за ним — лучника. Меняй соперника стрелками в меню.'
  ].map(p=>'<p class="left">'+p+'</p>').join('')+action('got','Понятно'));
  $('got').onclick=close;
}
function libraryDeck(slot,apply){
  const back=backToDeck,code=Storm.code(deck);
  const book=Storm.books.map(([name,desc,list],i)=>'<button class="perkChoice" id="pattern'+i+'">'+pic(list[0])+'<span><b>'+name+'</b>'+desc+'</span>'+icon('back')+'</button>').join('');
  modal('Обмен колодами','<div class="codeBox"><div><small>ТВОЯ КОЛОДА</small><strong id="myDeckCode">'+code+'</strong></div><button id="copyDeck">Копировать</button></div>'+
    '<p class="localNote">Передай код другу. Он получит состав и порядок карт. Уровни у каждого свои.</p>'+
    '<div class="codeBox entry"><input id="deckCode" aria-label="Код колоды" spellcheck="false" autocorrect="off" autocomplete="off" maxlength="16" placeholder="Код друга"><button id="previewDeck">Открыть</button></div>'+
    '<h3>Готовые колоды</h3>'+book+action('returnDeck','Назад к колоде',''),back);
  $('copyDeck').onclick=async()=>{
    try{await navigator.clipboard.writeText(code);toast('Код скопирован')}
    catch{$('deckCode').value=code;$('deckCode').select();toast('Скопируй выделенный код')}
  };
  $('returnDeck').onclick=back;
  function preview(list,name){
    if(!list){toast('Нужны 8 разных символов от 0 до 9 и от A до N');return}
    const again=()=>libraryDeck(slot,apply);
    const avg=(list.reduce((v,i)=>v+cards[i].cost,0)/8).toFixed(1).replace('.',',');
    modal(name,'<div class="deckHead"><b>'+Storm.code(list)+'</b><span>'+avg+' маны</span></div><div class="grid">'+
      list.map((i,k)=>card(i,k,true,purse().levels)).join('')+'</div>'+
      '<p>Заменить набор '+['I','II','III'][slot]+'? Два других набора сохранятся.</p>'+
      action('applyDeck','Использовать колоду')+action('anotherDeck','Назад',''),again);
    $('anotherDeck').onclick=again;$('applyDeck').onclick=()=>apply(list);
  }
  $('previewDeck').onclick=()=>preview(Storm.decode($('deckCode').value),'Колода друга');
  $('deckCode').onkeydown=e=>{if(e.key==='Enter')$('previewDeck').onclick()};
  Storm.books.forEach(([name,desc,list],i)=>$('pattern'+i).onclick=()=>preview(list,name));
}

// The current tab stays mounted under dialogs and through a match.
const pages=['deck','modes','arena','duels','rewards'];
const tabFor=name=>$(name==='deck'?'deckBtn':name+'Tab');
function showPage(name){
  if(mode!=='menu')return;
  const previous=$('home').dataset.page;
  $(name+'Page').scrollTop=0;
  if(previous===name)return;
  $('home').dataset.page=name;
  for(const key of pages){
    const active=key===name,tab=tabFor(key);
    $(key+'Page').hidden=!active;
    tab.setAttribute('aria-selected',String(active));
    tab.tabIndex=active?0:-1;
  }
  if(previous==='deck')$('deckContents').replaceChildren();
  if(name==='deck')collection();
  else updateTasks();
}
function backToDeck(){
  close();
  if($('home').dataset.page==='deck')collection();
}
function openForge(){
  forge($('home').dataset.page==='deck'?backToDeck:close);
}
for(const [i,name] of pages.entries()){
  const tab=tabFor(name);
  tab.onclick=()=>showPage(name);
  tab.onkeydown=e=>{
    const n=pages.length;
    const target={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
    if(!Number.isInteger(target))return;
    e.preventDefault();
    showPage(pages[target]);
    tabFor(pages[target]).focus();
  };
}

function collection(){
  const owner=localPlayer();
  let selected=-1;
  $('deckContents').innerHTML='<div class="kitBar">'+['I','II','III'].map((n,i)=>'<button id="kit'+i+'">Набор '+n+'</button>').join('')+'</div><div id="quick"><button id="forgeBtn"></button><div id="choice"></div></div><div class="deckTools"><button id="bookBtn">Обмен и колоды</button><button id="trial" class="trial"><span class="faces">'+Vale.recruits.slice(0,4).map(pic).join('')+'</span><span>Испытать восьмёрку</span></button></div><div id="book"></div><div id="detail"></div>'+action('done','К арене','green');
  $('trial').onclick=()=>start(null,0,'trial');
  $('forgeBtn').onclick=openForge;
  $('done').onclick=()=>showPage('arena');
  // Only the active deck syncs to the profile. Stash it before switching.
  const key='glore.hands.1.'+(localPlayer()||'guest');
  let kit={slot:0,sets:[Vale.toString(deck),'c2048f37','501b9ea4']};
  try{
    const existing=JSON.parse(localStorage.getItem(key));
    if([0,1,2].includes(existing?.slot)&&Array.isArray(existing.sets)&&existing.sets.length===3&&
       existing.sets.every(s=>typeof s==='string'&&Vale.toString(Vale.parseDeck(s))===s))kit=existing;
  }catch{}
  $('bookBtn').onclick=()=>libraryDeck(kit.slot,list=>{
    if(owner!==localPlayer())return close();
    deck.splice(0,deck.length,...list);stash();save();backToDeck();Sound.sample('gem');toast('Колода обновлена');
  });
  const active=Vale.toString(deck);
  const known=kit.sets.indexOf(active);
  if(known!==-1&&kit.sets[kit.slot]!==active)kit.slot=known;
  function stash(){
    kit.sets[kit.slot]=Vale.toString(deck);
    try{localStorage.setItem(key,JSON.stringify(kit))}catch{toast('Набор доступен до закрытия колоды')}
  }
  stash();
  for(let i=0;i<3;i++)$('kit'+i).onclick=()=>{
    if(kit.slot===i)return;
    kit.slot=i;selected=-1;
    deck.splice(0,deck.length,...Vale.parseDeck(kit.sets[i]));
    stash();save();refresh();Sound.sample('pick');
  };
  function refresh(){
    $('forgeBtn').innerHTML='<i class="coin"></i> '+purse().gold+' · Все улучшения';
    $('choice').innerHTML='';
    for(let i=0;i<3;i++)$('kit'+i).setAttribute('aria-pressed',String(i===kit.slot));
    let all=deck.concat([...Vale.recruits,14,15,12,13,...Array.from({length:12},(_,i)=>i)].filter(i=>!deck.includes(i)));
    function grid(from,to){return '<div class="grid">'+all.slice(from,to).map((id,i)=>card(id,i+from,false,purse().levels)).join('')+'</div>'}
    let avg=deck.reduce((a,i)=>a+cards[i].cost,0)/8;
    $('book').innerHTML='<div class="deckHead"><b>В бою · 8/8</b><span>В среднем '+avg.toFixed(1).replace('.',',')+' маны</span></div>'+grid(0,8)+
      '<div class="deckHead"><b>В запасе</b><span>'+ (cards.length-8) +' карт</span></div>'+grid(8,all.length);
    $('detail').innerHTML='<h3>Способности бойцов</h3><p>Берсерк ускоряет атаки, Егерь стреляет по двум целям, Сапёр взрывается при гибели, а Друид лечит отряд при выходе на арену. Для замены выбери бойца и коснись карты в колоде.</p>';
    $('book').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
      if(selected===i){selected=-1;refresh();return}
      if(selected>=0&&(i<8||selected<8)){
        if(i<8)deck[i]=all[selected];if(selected<8)deck[selected]=all[i];
        selected=-1;stash();save();refresh();Sound.sample('gem',.64);return;
      }
      selected=i;Sound.sample(cards[all[i]].sound||'in'+all[i],.8);
      describe(i,el);
    });
    function describe(i,el){
      $('book').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b===el));
      let c=cards[all[i]];
      $('choice').innerHTML='';
      if(fighter(c)){
        const id=all[i],p=purse(),n=p.levels[id],cost=prices[n-1];
        const stat=v=>Vale.scaled(v,n)+(cost?' → '+Vale.scaled(v,n+1):'');
        $('choice').innerHTML='<div class="quickRow"><div><b>'+c.name+' · '+n+' ур.</b><small>ОЗ '+stat(c.hp)+' · Урон '+stat(c.damage)+(c.heal?'<br>Лечение '+stat(c.heal):'')+'</small></div><button id="trainCard" '+(!cost||p.gold<cost?'disabled':'')+'>'+(cost?'Улучшить<br><i class="coin"></i> '+cost:'Макс.')+'</button></div>';
        if(Vale.recruits.includes(id))$('choice').innerHTML+='<div class="talent">'+c.desc+'</div>';
        $('trainCard').onclick=()=>{
          if(owner!==localPlayer())return close();
          if(!upgrade(id))return;
          refresh();describe(i,$('book').querySelectorAll('button')[i]);
        };
      }
      if(fighter(c)){
        const n=purse().levels[all[i]],scale=v=>Vale.scaled(v,n);
        c={...c,name:c.name+' · '+n+' ур.',hp:scale(c.hp),damage:scale(c.damage),
          desc:c.heal?c.desc.replace('72',scale(c.heal)):c.shock?c.desc.replace('54',Math.round(scale(c.damage)*c.ratio)):c.desc};
      }
      $('detail').innerHTML='<h3>'+c.name+' · '+(c.spell?'Заклинание':(c.building?'Здание · ':'')+c.hp+' ОЗ'+(c.n>1?' × '+c.n:''))+(c.damage?' · Урон '+c.damage:'')+'</h3><p>'+((c.shock||c.splash||c.sweep)?'<b>По площади · радиус '+(c.shock||c.splash||c.sweep)+'</b><br>':'')+c.desc+'</p><p><b>Коснись '+(i<8?'другой карты':'карты в боевой колоде')+' для замены.</b></p>';
    }
  }
  refresh();
}
let attempt=0,net=null,side=0,g=null,mode='menu',selected=-1,aim=null,drag=null,acc=0,last=0,prevPaint=0,
    lastHand=null,frameId=0,endSeen=0,lostAt=0;
function cancelRoom(){
  attempt++;Online.leave();close();
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
}
let club=null,noticeKey='';
function onlineFriends(){
  if((club?.uid||'')!==localPlayer()){
    club?.stop();club=null;noticeKey='';
    if(Vault.user)club=socialFor(Vault.user,refreshFriends);
    refreshFriends();
  }
  club?.face(Season.load(localPlayer()).face);
}
function refreshFriends(error){
  if(error){if(mode==='menu')toast(error);return}
  const all=club?[...club.people.values()]:[];
  const incoming=all.filter(p=>p.state==='in');
  const calls=club?[...club.calls].filter(([,c])=>club.people.get(c.from)?.state==='friends'):[];
  const count=incoming.length+calls.length;
  $('alerts').hidden=!count;$('alerts').textContent=calls.length?'⚔':count;
  $('friendState').textContent=count?'Входящих заявок и вызовов · '+count:'Добавить друга или вызвать на бой';
  $('duelsTab').setAttribute('aria-description',count?'Входящих заявок и вызовов · '+count:'Друзья, комнаты и рейтинг');
  $('socialBtn').setAttribute('aria-label',count?'Друзья · Входящих '+count:'Друзья');
  const person=calls.length?club.people.get(calls[0][1].from):incoming[0];
  const key=calls[0]?.[0]||person?.uid||'';
  if(!key)noticeKey='';
  if(key&&key!==noticeKey&&person?.alias&&mode==='menu'&&$('overlay').hidden){
    noticeKey=key;Sound.sample('gem',.55);
    toast(person.alias+(calls.length?' вызывает на дуэль! Открой «Дуэли» → «Друзья».':' хочет дружить. Открой «Дуэли» → «Друзья».'));
  }
  if(!$('roster')||!club)return;
  const list=$('roster');list.replaceChildren();
  for(const [code,c] of calls)friendRow(list,club.people.get(c.from),code);
  for(const state of ['in','friends','sent'])for(const p of all){
    if(p.state===state&&!calls.some(([,c])=>c.from===p.uid))friendRow(list,p);
  }
  if(!all.length)list.innerHTML='<p>Введи точный ник друга или выбери игрока в рейтинге.</p>';
}
function friendRow(list,p,code){
  const row=document.createElement('div'),id=p.uid,service=club;
  row.className='contact'+(code?' challenge':'');
  const caption=code?'Вызов на дуэль':p.state==='sent'?'Заявка отправлена':p.state==='in'?'Заявка в друзья':p.cups+' кубков';
  row.innerHTML=pic(p.face??12)+'<span><b></b><small>'+caption+'</small></span>';
  row.querySelector('b').textContent=p.alias||'…';
  const button=(label,fn,minor=false)=>{
    const el=document.createElement('button');el.className=minor?'minor':'';
    el.textContent=label;
    el.onclick=async()=>{
      if(service!==club)return;
      el.disabled=true;
      try{await fn()}catch{toast('Не удалось выполнить действие. Проверь подключение.')}
      finally{el.disabled=false}
    };
    row.appendChild(el);
  };
  if(code){
    button('Принять',()=>link(code,null,true));
    button('Отклонить',()=>club.decline(code),true);
  }else if(p.state==='friends'){
    button('Вызвать',()=>link('',p));
    button('Удалить',()=>{
      modal('Удалить друга?','<p id="removeName"></p>'+action('unfriend','Удалить')+action('stay','Отмена',''),contacts);
      $('removeName').textContent=p.alias;
      $('stay').onclick=contacts;
      $('unfriend').onclick=async()=>{
        try{await service.change(id,null);if($('unfriend'))contacts()}catch{toast('Ошибка удаления')}
      };
    },true);
  }else if(p.state){
    if(p.state==='in')button('Принять',()=>club.change(id,'friends'));
    button(p.state==='sent'?'Отозвать':'Отклонить',()=>club.change(id,null),true);
  }else button('Добавить',async()=>{
    await service.change(id,'sent');
    if($('matches'))$('matches').replaceChildren();
    toast('Заявка отправлена');
  });
  list.appendChild(row);
}
function contacts(candidate){
  if(!club){
    modal('Друзья','<div class="socialHero">'+icon('friends')+'</div><h3>Играй со своими</h3>'+
      '<p>Войди по нику, чтобы добавить друзей и вызывать их на дуэль без кода.</p>'+
      action('socialLogin','Войти')+action('socialNew','Регистрация','green')+action('socialCode','Играть по коду',''));
    $('socialLogin').onclick=()=>authForm();$('socialNew').onclick=()=>authForm('create');
    $('socialCode').onclick=()=>friends();return;
  }
  modal('Друзья','<form id="lookup"><input id="friendNick" aria-label="Ник друга" required minlength="3" maxlength="14" placeholder="Точный ник друга" autocomplete="off" autocapitalize="off" spellcheck="false"><button>Найти</button></form>'+
    '<div id="matches"></div><div id="roster"></div><p class="localNote">Вызов действует 90 секунд. Друг увидит его в открытой игре.</p>'+action('pickRank','Открыть рейтинг','green'));
  const box=$('matches'),form=$('lookup'),service=club;
  function show(results){
    box.replaceChildren();
    if(!results.length){box.innerHTML='<p>Игрок не найден. Проверь регистр букв.</p>';return}
    for(const p of results){
      if(service.people.has(p.uid)){box.innerHTML='<p>Игрок уже в списке ниже.</p>';continue}
      friendRow(box,p);
    }
  }
  if(candidate?.uid)show([candidate]);
  $('pickRank').onclick=leaderboard;
  let seq=0;
  form.onsubmit=async e=>{
    e.preventDefault();
    const name=$('friendNick').value.trim(),attempt=++seq;
    if(!Vault.valid(name)){toast('Проверь ник друга');return}
    if(name===prefs.alias){toast('Это твой ник');return}
    box.textContent='Поиск…';
    try{
      const data=await service.find(name);
      if(box.isConnected&&attempt===seq)show(data);
    }catch{box.textContent='Поиск недоступен. Проверь сеть.'}
  };
  refreshFriends();
}
function friends(input=''){
  modal('Дуэль с другом',action('inviteDirect',icon('friends')+' Вызвать друга')+
    '<p>Для игры без регистрации создай комнату или введи код.</p>'+action('make','Создать комнату','green')+
    '<hr><p>Уже есть приглашение?</p><form id="joining"><input id="joinCode" placeholder="Код комнаты" maxlength="14" aria-label="Код комнаты" autocomplete="off" autocapitalize="characters" spellcheck="false">'+action('join','Войти по коду','green')+'</form>',cancelRoom);
  $('inviteDirect').onclick=()=>contacts();
  $('joinCode').value=input;
  $('make').onclick=()=>link('');
  $('joining').onsubmit=e=>{
    e.preventDefault();let code=Online.parse($('joinCode').value);
    if(code.length!==10){toast('В коде должно быть 10 символов');return}
    link(code);
  };
}
async function link(code,target=null,accepting=false){
  const turn=++attempt;
  modal('Подключение','<p>Открываем арену…</p>'+action('cancel','Отмена',''),cancelRoom);
  $('cancel').onclick=cancelRoom;
  try{
    await Online.join(code,deck,{
      wait(key){
        if(turn!==attempt)return;
        if(target){
          modal('Вызов отправлен','<div class="socialHero">'+pic(target.face)+'</div><h3 id="waitingNick"></h3><p>Ждём ответа до 90 секунд. Бой начнётся автоматически.</p>'+action('retract','Отозвать вызов',''),cancelRoom);
          $('waitingNick').textContent=target.alias;
          $('retract').onclick=()=>{cancelRoom();contacts()};
          return;
        }
        let url=location.origin+location.pathname+'?v=7.2#'+key;
        modal('Ждём друга','<p>Отправь другу ссылку или этот код. Когда он войдёт, бой начнётся автоматически.</p><div id="code">'+key+'</div>'+
          action('share','Пригласить друга')+action('copy','Скопировать ссылку','green')+'<p>Оставь окно открытым. Код действует 15 минут.</p>',cancelRoom);
        const copy=async()=>{try{await navigator.clipboard.writeText(url);toast('Ссылка скопирована')}catch{toast('Передай другу код над кнопкой')}};
        $('copy').onclick=copy;
        $('share').onclick=async()=>{
          if(!navigator.share)return copy();
          try{await navigator.share({title:'Run the Glore',text:'Сразимся в Run the Glore?',url})}catch(e){if(e.name!=='AbortError')copy()}
        };
      },
      ready(room,s){if(turn===attempt)start(room,s)},
      declined(){if(turn===attempt){cancelRoom();contacts();toast('Друг отклонил вызов')}},
      disconnect(){
        if(turn!==attempt||mode==='done')return;
        if(net&&g?.winner!==null){finish();return}
        if(!net&&target){cancelRoom();contacts();toast('Время ожидания истекло');return}
        lost(net?'Второй игрок вышел или потерял связь.':'Срок ожидания истёк или комната закрыта.');
      }
    },{user:Vault.user,face:Season.load(localPlayer()).face,target:target?.uid});
  }catch(e){
    if(turn!==attempt)return;
    cancelRoom();
    if(target||accepting){contacts();toast(accepting?'Вызов уже недоступен':'Не удалось отправить вызов');return}
    friends(code);
    toast(e.message==='timeout'?'Превышено время ожидания. Проверь сеть.':code?'Не удалось войти. Проверь код и доступность комнаты.':'Не удалось создать комнату. Проверь подключение.');
  }
}
function lost(reason){
  mode='done';Sound.menu();attempt++;Online.leave();cancelAnimationFrame(frameId);
  modal('Дуэль прервана','<p>'+reason+'</p><p>Результат не засчитан.</p>'+action('exit','В меню'),home);$('exit').onclick=home;
}
function home(){
  cancelAnimationFrame(frameId);mode='menu';Sound.menu();cancelRoom();net=null;g=null;
  $('toast').hidden=true;$('battle').hidden=true;document.body.classList.remove('playing');$('home').hidden=false;rival();save();
  if($('home').dataset.page==='deck')collection();
}
function duelRival(peer){
  return {name:Vault.valid(peer.alias||'')?peer.alias:'Гость',rank:'Дуэль 1 на 1',pic:peer.face??12};
}
function riftIntro(){
  const data=Season.load(localPlayer());
  modal('Разлом','<div class="riftPoster">'+icon('eclipse')+'<strong>Багровая луна</strong><small>ВЫЖИВАНИЕ · 7.0</small></div>'+
    '<div class="riftStats"><div>Рекорд волн<b>'+data.bestWave+'</b></div><div>Рекорд по врагам<b>'+data.bestKills+'</b></div></div>'+
    '<p class="left">Защищай замок от двух порталов. Уничтожь всех до конца отсчёта. Здоровье башен переносится в следующую волну.</p>'+
    '<p class="left"><b>Метеор</b> бьёт по передовому врагу без затрат маны. Между волнами выбирай реликвии. Каждую третью волну ведёт босс.</p>'+
    '<div class="bossTrack">'+[3,6,9].map((n,i)=>'<div>'+pic([1,9,12][i])+'<span>'+n+' · '+(data.seals.includes(n)?'✓':'+1 ★')+'</span></div>').join('')+'</div>'+
    action('defend','Начать оборону')+'<p class="localNote">Награды боссов обновляются в полночь. Рекорды хранятся на устройстве. Кубки не меняются.</p>');
  $('defend').onclick=()=>start(null,0,'rift');
}
function relicList(r){
  const summary=Vale.relics.map((v,i)=>r.buffs[i]&&i!==4?v.name+' ×'+r.buffs[i]:'').filter(Boolean);
  return summary.length?'<p class="localNote">'+summary.join(' · ')+'</p>':'';
}
function riftEnd(){
  const r=g.raid,win=g.winner===0,cleared=win?r.wave:r.wave-1;
  const before=Season.load(localPlayer());
  const reward=Season.rift(localPlayer(),cleared,r.defeated,win);
  updateTasks();
  Sound.sample(win?'win':'loss');
  const stats=pay(win?(r.boss?45:15):0)+'<div class="riftStats"><div>Пройдено волн<b>'+cleared+'</b></div><div>Побеждено<b>'+r.defeated+'</b></div><div>Замок<b>'+g.towers[2].hp+'</b></div></div>';
  if(!win){
    Sound.menu();
    modal('Оборона окончена','<div class="riftPoster">'+icon('eclipse')+'<strong>Волна '+r.wave+'</strong><small>'+(g.towers[2].hp?'Время вышло':'Замок пал')+'</small></div>'+
      stats+'<p>Рекорд волн · '+before.bestWave+'<br>Прорывов к порталу · '+r.breaches+'</p>'+relicList(r)+
      action('restartRift','Ещё раз')+action('exit','В меню',''),home);
    $('restartRift').onclick=()=>start(null,0,'rift');
  }else{
    Sound.pause(true);
    const picks=Vale.offers(r);
    const nextBoss=(r.wave+1)%3===0;
    modal('Волна '+r.wave+' пройдена',stats+
      (cleared>before.bestWave?'<div class="newRecord">Новый рекорд!</div>':'')+
      (reward.earned?'<div class="gift">Босс повержен · +1 ★'+(reward.unlocked.length?'<small>Портрет · '+reward.unlocked[0]+'</small>':'')+'</div>':'')+
      '<p><b>Выбери усиление</b><br>'+(nextBoss?'Впереди босс · ':'')+'Начнётся волна '+(r.wave+1)+'</p>'+
      picks.map((i,k)=>'<button class="relic" id="relic'+k+'">'+pic(Vale.relics[i].art)+'<span><b>'+Vale.relics[i].name+'</b><small>'+Vale.relics[i].desc+'</small></span>'+icon('back')+'</button>').join('')+
      relicList(r)+action('exit','Завершить забег',''),home);
    picks.forEach((id,k)=>$('relic'+k).onclick=()=>start(null,0,'rift',null,Vale.siege(deck,g,id)));
  }
  $('exit').onclick=home;
}
$('rift').onclick=riftIntro;
$('meteor').onclick=()=>{
  if(mode!=='play'||!g?.raid)return;
  if(!Vale.meteor(g)){toast('Дождись появления врагов');return}
  selected=-1;aim=drag=null;lastHud=-1;
};
function riftHud(){
  const r=g.raid,enemy=String(r.remaining);
  if(r.leader?.hp){
    if($('bossHp').hidden){$('bossName').textContent=r.name;$('bossHp').hidden=false}
    const hp=String(Math.ceil(100*r.leader.hp/r.leader.max))+'%';
    if($('bossFill').style.width!==hp)$('bossFill').style.width=hp;
  }else if(!$('bossHp').hidden)$('bossHp').hidden=true;
  if($('remaining').textContent!==enemy)$('remaining').textContent=enemy;
  if($('charges').textContent!==String(r.charges)){
    $('charges').textContent=String(r.charges);$('meteor').disabled=!r.charges;
  }
}
function islandBadge(){
  const p=Isles.load(localPlayer()),done=Isles.cleared(p);
  $('isleProgress').textContent=done===9?'Пройдено':'Бой '+(done+1)+'/9';
  $('isleStars').textContent=Isles.stars(p)+' / 27';
  $('grounds').dataset.skin=Storm.load(localPlayer()).wear?4:p.arena;
}
let mapStatus='';
function syncMap(){
  const user=Vault.user;
  const show=msg=>{
    if(Vault.user!==user)return;
    mapStatus=msg;
    if($('mapStatus'))$('mapStatus').textContent=msg;
    islandBadge();
  };
  if(!user){show('Кубки не меняются · Прогресс на устройстве');return}
  show('Синхронизация…');
  const previous=Isles.load(user.uid);
  Isles.sync(user).then(()=>{
    show('Сохранено в профиле');
    if(user===Vault.user&&$('mapStatus')&&mode==='menu'&&previous.marks!==Isles.load(user.uid).marks)islandMap(false);
  },()=>show('Сохранено на устройстве · ждём сеть'));
}
const mapStars=mask=>'<span class="badges">'+[1,2,4].map(n=>'<i class="'+(mask&n?'lit':'')+'">★</i>').join('')+'</span>';
function islandMap(refresh=true){
  const p=Isles.load(localPlayer()),done=Isles.cleared(p),levels=Isles.levels;
  const target=done===9?Math.max(0,[...p.marks].findIndex(x=>x!=='7')):done;
  const points=levels.map(l=>l.x+','+l.y);
  const trail='<svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+points.join(' ')+'"/><polyline points="'+points.join(' ')+'"/><polyline points="'+points.slice(0,done+1).join(' ')+'"/></svg>';
  const pins=levels.map(l=>{
    const i=l.id,lock=i>done,mark=+p.marks[i];
    return '<button id="isle'+i+'" class="islePin '+(lock?'locked':mark?'won':'current')+(l.boss?' chief':'')+'" style="left:'+l.x+'%;top:'+l.y+'%" aria-label="'+
      (i+1)+'. '+l.name+(lock?' · закрыто':mark?' · звёзд '+Isles.count(mark):' · открыт')+'">'+
      (l.boss?pic(l.pic):'<b>'+(i+1)+'</b>')+(lock?'<i class="padlock"></i>':mark?mapStars(mark):'<small>'+l.name+'</small>')+'</button>';
  }).join('');
  modal('Архипелаг','<div class="isleSummary"><b>Победы · '+done+'/9</b><span>★ '+Isles.stars(p)+' / 27</span></div>'+
    '<div class="worldMap">'+trail+pins+'</div>'+
    '<div class="mapFooter"><span>'+(done===9?'Все регионы пройдены':Isles.regions[levels[target].region])+'</span><button id="mapSkins">Арены '+(1+Math.floor(done/3))+'/4 '+icon('back')+'</button></div>'+
    action('sail',(done===9?'Повторить':'Бой '+(target+1))+' · '+levels[target].name)+
    '<p class="localNote" id="mapStatus"></p>');
  $('mapStatus').textContent=mapStatus;
  $('mapSkins').onclick=()=>grounds(()=>islandMap(false));
  $('sail').onclick=()=>briefing(target);
  levels.forEach(l=>$('isle'+l.id).onclick=()=>l.id>done?toast('Сначала пройди бой '+l.id+' · '+levels[l.id-1].name):briefing(l.id));
  if(refresh)syncMap();
}
function grounds(back=close){
  const p=Isles.load(localPlayer()),done=Isles.cleared(p);
  const extra=Storm.load(localPlayer()),active=extra.wear?4:p.arena;
  modal('Арены','<div class="terrain">'+[...Isles.arenas,'Гроза'].map((name,i)=>{
    const lock=i===4?!extra.clears:done<i*3;
    return '<button id="terrain'+i+'" data-ground="'+i+'" aria-pressed="'+(active===i)+'" '+(lock?'disabled':'')+'>'+
      '<span>'+name+'<small>'+(lock?i===4?'Пройди Башню бурь':'Победи в бою '+i*3:active===i?'✓ Выбрана':'Выбрать')+'</small></span></button>';
  }).join('')+'</div><p class="localNote">Выбор меняет вид обычных боёв и дуэлей только у тебя. В кампаниях и Разломе свои арены. «Гроза» сохраняется на этом устройстве.</p>'+action('toMap','К карте островов','green'),back);
  Isles.arenas.forEach((name,i)=>$('terrain'+i).onclick=()=>{
    if(done>=i*3&&Isles.choose(localPlayer(),'arena',i)){
      Storm.equip(localPlayer(),false);syncMap();Sound.sample('gem');grounds(back);
    }
  });
  $('terrain4').onclick=()=>{
    if(Storm.equip(localPlayer(),true)){Sound.sample('gem');grounds(back)}
  };
  $('toMap').onclick=()=>islandMap();
}
function goalList(i,mask){
  return '<div class="isleGoals">'+Isles.objectives(i).map((obj,j)=>'<div class="'+(mask&(1<<j)?'lit':'')+'"><i>★</i>'+obj+'</div>').join('')+'</div>';
}
function briefing(index){
  const uid=localPlayer(),p=Isles.load(uid),l=Isles.levels[index];
  if(!Isles.unlocked(p,index))return islandMap();
  const back=()=>islandMap(false);
  modal((index+1)+' · '+l.name,
    '<div class="isleScene region'+l.region+'">'+pic(l.pic)+'<span><small>'+Isles.regions[l.region]+' · '+(l.boss?'БОСС':bots[l.ai].rank)+'</small><b>'+l.desc+'</b></span></div>'+
    goalList(index,p.marks[index])+
    (l.boss?'<div class="unlockNote">'+(p.marks[index]==='0'?'Награда за победу · арена ':'Открыта арена ')+'«'+Isles.regions[l.region]+'»</div>':'')+
    '<div class="runeHead"><b>Выбери руну</b><span>Нажми после 4 карт</span></div>'+
    '<div class="runeTray">'+Isles.runes.map((r,j)=>'<button id="rune'+j+'">'+pic(r.art)+r.name+'</button>').join('')+'</div>'+
    '<div id="runeInfo"></div>'+action('land','В бой')+'<p class="localNote">Победа · '+(l.boss?40:25)+' золота'+(p.marks[index]==='0'?' · Впервые +20':'')+'<br>За каждую новую цель +10 · Без кубков</p>'+action('backMap','К карте',''),back);
  function paintRune(){
    const n=Isles.load(uid).rune;
    Isles.runes.forEach((r,j)=>$('rune'+j).setAttribute('aria-pressed',j===n?'true':'false'));
    $('runeInfo').textContent=Isles.runes[n].desc;
  }
  Isles.runes.forEach((r,j)=>$('rune'+j).onclick=()=>{
    if(uid!==localPlayer())return close();
    Isles.choose(uid,'rune',j);Sound.sample('pick');paintRune();syncMap();
  });
  paintRune();
  $('backMap').onclick=back;
  $('land').onclick=()=>{if(uid===localPlayer())start(null,0,'isles',null,Isles.start(deck,index,Isles.load(uid).rune))};
}
function islandEnd(){
  const i=g.island.index,l=Isles.levels[i],win=g.winner===0;
  if(battleOwner!==localPlayer()){home();return}
  const {mask,extra,gold}=Isles.finish(battleOwner,g);
  const p=Isles.load(battleOwner),unlocked=l.boss&&(extra&1);
  const reward=Season.record(battleOwner,g.event,g.players[0].used,win,null);
  updateTasks();if(extra)syncMap();
  Sound.menu();Sound.sample(win?'win':g.winner===-1?'gem':'loss');
  const map=()=>{home();islandMap()};
  modal(win?i===8?'Архипелаг покорён!':'Остров взят!':g.winner===-1?'Ничья':'Поражение',
    '<div class="isleResult region'+l.region+'"><b>'+l.name+'</b>'+mapStars(mask)+'</div>'+
    (win?pay(gold):'<p>Смени руну или колоду и попробуй снова.</p>')+
    goalList(i,mask)+
    (extra?'<div class="unlockNote">Новых звёзд · '+Isles.count(extra)+' &nbsp; Всего · '+Isles.stars(p)+'/27</div>':'')+
    (reward.earned?'<p>Задания дня · +'+reward.earned+' ★</p>':'')+
    (unlocked?action('wear','Выбрать арену «'+Isles.regions[l.region]+'»','green'):'')+
    action('again',win?i<8?'Дальше · '+Isles.levels[i+1].name:'К карте островов':'Повторить')+
    action('returnMap',win&&i===8?'Повторить':'К карте','')+action('exit','В меню',''),home);
  if(unlocked)$('wear').onclick=()=>{
    Storm.equip(localPlayer(),false);Isles.choose(localPlayer(),'arena',l.region+1);syncMap();
    $('wear').textContent='✓ Арена выбрана';$('wear').disabled=true;Sound.sample('gem');
  };
  $('exit').onclick=home;
  $('again').onclick=()=>{if(win&&i===8)return map();home();briefing(win?i+1:i)};
  $('returnMap').onclick=win&&i===8?()=>{home();briefing(i)}:map;
}
function runeHud(){
  const s=g.island,n=Isles.charge(g);
  if($('runeButton').dataset.charge!==String(n)){
    $('runeButton').dataset.charge=String(n);
    $('runeFill').style.width=n*25+'%';
    $('runeMeter').textContent=n===4?'Готово':n+'/4';
    $('runeButton').setAttribute('aria-label',Isles.runes[s.rune].name+' · '+$('runeMeter').textContent);
  }
  if(s.leader?.hp){
    $('bossHp').hidden=false;
    const value=Math.ceil(100*s.leader.hp/s.leader.max)+'%';
    if($('bossFill').style.width!==value)$('bossFill').style.width=value;
  }else if(!$('bossHp').hidden)$('bossHp').hidden=true;
}
$('runeButton').onclick=()=>{
  if(mode!=='play'||!g?.island||g.winner!==null)return;
  if(Isles.charge(g)<4)return toast('Разыграй ещё карт · '+(4-Isles.charge(g)));
  if(!Isles.cast(g))return toast(g.island.rune?'Все здоровы · заряд сохранён':'Нет вражеских бойцов · заряд сохранён');
  selected=-1;drag=aim=null;lastHud=-1;
  Sound.sample(['thunder','heal','steel'][g.island.rune],.68);runeHud();
};
$('isles').onclick=()=>islandMap();
$('grounds').onclick=()=>grounds();
window.addEventListener('online',()=>syncMap());
let trip=null,battleLevel,terrain=0;
function stormBadge(){
  const p=Storm.load(localPlayer());
  $('stormProgress').textContent=p.offer.length?'Выбери усиление':p.clears&&p.floor===0?'Пройдено · '+p.clears:'Этаж '+(p.floor+1)+' / 5';
}
function stormRules(){
  return '<p class="left">Проведи бойца по мосту, чтобы поднять синий флаг. Каждый твой мост даёт <b>1 очко в секунду</b>. Пока на нём обе армии, счёт стоит.</p>'+
    '<p class="left">Набери <b>'+Storm.goal+' очка</b> или разрушь замок. Через 75 секунд решают очки, затем башни и здоровье построек.</p>';
}
function powerList(p){
  return p.picks.length?'<div class="perks">'+p.picks.map(i=>'<span>'+pic(Storm.powers[i].pic)+Storm.powers[i].name+'</span>').join('')+'</div>':'';
}
function stormMenu(){
  const uid=localPlayer(),p=Storm.load(uid),f=Storm.floors[p.floor];
  const steps=Storm.floors.map((l,i)=>'<b class="'+(i<p.floor?'won':i===p.floor?'current':'')+'">'+(i<p.floor?'✓':i+1)+'</b>').join('');
  const head='<div class="stormHero"><small>БАШНЯ БУРЬ &nbsp; / &nbsp; '+(f.i+1)+' ИЗ 5</small><strong>'+f.name+'</strong><div class="stairs">'+steps+'</div></div>';
  if(p.offer.length){
    modal('Выбери усиление',head+'<p>Действует до конца подъёма. После поражения все усиления сохраняются.</p>'+
      p.offer.map((i,k)=>{const a=Storm.powers[i];return '<button class="perkChoice" id="perk'+k+'">'+pic(a.pic)+'<span><b>'+a.name+'</b>'+a.desc+'</span>'+icon('back')+'</button>'}).join('')+powerList(p));
    p.offer.forEach((v,i)=>$('perk'+i).onclick=()=>{
      if(uid!==localPlayer())return close();
      if(Storm.choose(uid,v,p.rev)){Sound.sample('gem');stormBadge()}
      stormMenu();
    });
    return;
  }
  modal('Захват мостов',head+
    '<div class="stormFoe">'+pic(f.pic)+'<span><b>'+(f.i===4?'Повелитель бурь':cards[f.pic].name)+'</b>'+f.desc+'</span></div>'+
    '<div class="stormPrize"><span>Цель · '+Storm.goal+' очка</span><b><i class="coin"></i> +'+f.gold+' золота</b></div>'+
    action('climb','В бой · этаж '+(p.floor+1))+
    powerList(p)+stormRules()+
    '<p class="localNote">За 5 этажей — 315 золота и арена «Гроза». Кубки не меняются. Этаж, усиления и арена сохраняются на этом устройстве.</p>'+
    (p.clears?'<div class="statline">Подъёмов завершено<b>'+p.clears+'</b></div>':''));
  $('climb').onclick=()=>{
    if(uid!==localPlayer())return close();
    if(Storm.load(uid).rev!==p.rev)return stormMenu();
    start(null,0,'storm',null,Storm.start(deck,p));
  };
}
function stormEnd(){
  if(battleOwner!==localPlayer())return home();
  const s=g.storm,f=Storm.floors[s.floor],win=g.winner===0,final=win&&s.floor===4;
  const amount=Storm.finish(battleOwner,g);
  const reward=Season.record(battleOwner,g.event,g.players[0].used,win,null);
  updateTasks();Sound.menu();Sound.sample(win?'win':g.winner===-1?'gem':'loss');
  const label=!g.towers[2].hp||!g.towers[5].hp?'Замок разрушен':g.tick>=g.limit?'Время вышло':'Цель достигнута';
  modal(final?'Башня покорена!':win?'Этаж пройден':g.winner===-1?'Ничья':'Поражение',
    '<div class="stormHero finishHero"><small>'+f.name.toUpperCase()+' · '+label+'</small><strong>'+s.score.join(' — ')+'</strong></div>'+
    (amount?pay(amount):!win?'<p>Этаж сохранён. Попробуй захватить второй мост, пока враг занят на первом.</p>':'')+
    '<div class="statline">Захваты мостов<b>'+s.swaps.join(' — ')+'</b></div>'+
    '<div class="statline">Сыграно карт<b>'+g.players.map(p=>p.used).join(' — ')+'</b></div>'+
    (reward.earned?'<p>Задания дня · +'+reward.earned+' ★</p>':'')+
    (final?'<p>Арена «Гроза» доступна в обычных боях и дуэлях.</p>'+action('equipStorm','Выбрать арену «Гроза»','green'):'')+
    action('again',final?'Новый подъём':win?'Выбрать усиление':'Повторить этаж')+action('exit','В меню',''),home);
  if(final)$('equipStorm').onclick=()=>{
    if(Storm.equip(battleOwner,true)){$('equipStorm').textContent='✓ Арена выбрана';$('equipStorm').disabled=true;Sound.sample('gem')}
  };
  $('again').onclick=()=>{home();stormMenu()};
  $('exit').onclick=home;
}
function stormHud(){
  const s=g.storm;
  for(let i=0;i<2;i++){
    const flag=$('flag'+i),control=(s.blocked&(1<<i))?'fight':['free','blue','red'][s.flags[i]+1];
    if(flag.dataset.control!==control){
      flag.dataset.control=control;
      $('seal'+i).textContent=({free:'◇',blue:'◆',red:'✦',fight:'×'})[control];
    }
    const bar=$(i?'powerRed':'powerBlue'),points=String(s.score[i]);
    if(bar.dataset.points!==points){
      bar.dataset.points=points;
      bar.style.width=Math.min(100,s.score[i]*100/Storm.goal)+'%';
      $(i?'redScore':'blueScore').textContent=points;
    }
  }
  if(s.leader?.hp){
    $('bossHp').hidden=false;
    const value=Math.ceil(100*s.leader.hp/s.leader.max)+'%';
    if($('bossFill').style.width!==value)$('bossFill').style.width=value;
  }else if(!$('bossHp').hidden)$('bossHp').hidden=true;
}
function stormHint(){
  const s=g.storm,left=s.next-g.tick;
  if(left>0&&left<=3*HZ&&(!s.leader||s.leader.hp))
    return (s.floor===1?((s.next/HZ-10)%30?'Справа':'Слева'):s.floor===2?'Сброс флагов':s.leader?'Молния':'Босс справа')+' · '+Math.ceil(left/HZ);
  if(g.tick<68)return 'Захвати мосты';
  return '';
}
$('storm').onclick=stormMenu;

let film=null;
const duration=t=>Math.floor(t/(60*HZ))+':'+String(Math.floor(t/HZ)%60).padStart(2,'0');
function filmList(){
  const tapes=Replays.list(localPlayer());
  const rows=tapes.map((t,i)=>{
    try{
      const data=JSON.parse(t.initial),isle=Isles.levels[data.island?.index],floor=Storm.floors[data.storm?.floor];
      const label=floor?'Башня · '+floor.name:isle?'Остров · '+isle.name:data.raid?'Разлом':Season.modes.find(m=>m.id===data.event)?.name||'Бой с ботом';
      const tag=t.winner===0?'Победа':t.winner===1?'Поражение':'Ничья';
      const day=new Date(t.date).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      return '<button class="perkChoice tape" id="tape'+i+'">'+pic(floor?.pic??isle?.pic??(data.raid?9:8))+'<span><b>'+label+'</b><strong class="outcome'+t.winner+'">'+tag+'</strong> · '+day+'</span><em>'+duration(t.end)+'</em>'+icon('back')+'</button>';
    }catch{return ''}
  }).join('');
  modal('Повторы',(rows||'<div class="stormHero"><strong>Сыграй первый бой</strong></div>')+
    '<p class="localNote">Здесь хранятся последние пять завершённых одиночных боёв на этом устройстве. Перематывай бой ползунком или смотри с ускорением.</p>'+action('filmExit','В меню','green'));
  $('filmExit').onclick=close;
  tapes.forEach((t,i)=>{const el=$('tape'+i);if(el)el.onclick=()=>watchTape(t)});
}
function stopTape(){
  cancelAnimationFrame(frameId);film=null;mode='menu';g=null;
  $('battle').classList.remove('review');$('tray').hidden=false;$('viewer').hidden=true;
  $('battle').hidden=true;document.body.classList.remove('playing');$('home').hidden=false;
  Sound.menu();filmList();
}
function filmPause(){
  if(!film)return;
  film.paused=!film.paused;
  if(!film.paused&&film.pos>=film.t.end)film.pos=0;
  $('filmPlay').textContent=film.paused?'Дальше':'Пауза';
  Sound.pause(film.paused);film.last=performance.now();
  cancelAnimationFrame(frameId);
  if(!film.paused)frameId=requestAnimationFrame(filmTick);
}
function filmPaint(now){
  const {pos,t,seek}=film;
  g=seek(pos);acc=(pos-g.tick)*50;
  if(g.tick>=t.end||g.winner!==null){
    film.paused=true;Sound.pause(true);$('filmPlay').textContent='Заново';
    $('filmTitle').textContent=t.winner===0?'Победа':t.winner===1?'Поражение':'Ничья';
  }else $('filmTitle').textContent='Повтор · '+g.players[0].used+' карт';
  $('filmClock').textContent=duration(pos)+' / '+duration(t.end);
  $('seek').value=String(Math.floor(pos));
  render(now,now);
}
function filmTick(now){
  if(mode!=='review'||!film||film.paused)return;
  const delta=Math.min(250,Math.max(0,now-film.last));film.last=now;
  film.pos=Math.min(film.t.end,film.pos+delta*film.rate/50);
  try{filmPaint(now)}catch{return badTape()}
  if(!film.paused)frameId=requestAnimationFrame(filmTick);
}
function badTape(){stopTape();toast('Не удалось открыть повтор')}
function watchTape(t){
  try{
    close();film={seek:Replays.open(t),pos:0,rate:1,t,paused:false,last:performance.now()};
    g=film.seek(0);net=null;side=0;selected=-1;aim=drag=null;lostAt=0;mode='review';
    light=fast;underLoad=false;terrain=t.ground;lastHud=-1;
    $('home').hidden=true;$('battle').hidden=false;document.body.classList.add('playing');
    $('battle').classList.add('review');$('battle').classList.toggle('riftMode',!!g.raid);
    $('battle').dataset.ground=terrain;$('tray').hidden=true;$('viewer').hidden=false;
    setStormBoard();$('bossHp').hidden=true;
    $('meteor').hidden=$('threat').hidden=!g.raid;$('runeButton').hidden=!g.island;
    if(g.island){
      $('runeButton').dataset.charge='';$('runeIcon').innerHTML=pic(Isles.runes[g.island.rune].art);
      $('bossName').textContent=cards[Isles.levels[g.island.index].pic].name;
    }
    $('opponent').innerHTML=icon('filmIcon')+'Повтор';
    $('stop').innerHTML=icon('x');$('stop').setAttribute('aria-label','Закрыть повтор');
    $('filmPlay').textContent='Пауза';$('filmRate').textContent='×1';$('seek').max=String(t.end);
    Arena.size(light);Sound.begin();filmPaint(film.last);
    frameId=requestAnimationFrame(filmTick);
  }catch{badTape()}
}
$('films').onclick=filmList;
$('filmBack').onclick=stopTape;$('filmPlay').onclick=filmPause;
$('filmRate').onclick=()=>{
  if(!film)return;
  film.rate=film.rate===4?1:film.rate*2;
  $('filmRate').textContent='×'+film.rate;
};
$('seek').oninput=()=>{
  if(!film)return;
  if(!film.paused)filmPause();
  film.pos=Number($('seek').value);lastHud=-1;
  $('filmPlay').textContent='Дальше';
  try{filmPaint(performance.now())}catch{badTape()}
};
function setStormBoard(){
  const storm=!!g.storm;
  $('battle').classList.toggle('stormFight',storm);
  $('stormHUD').hidden=!storm;
  $('blueScore').setAttribute('aria-label',storm?'Твои очки':'Снесено противнику');
  $('redScore').setAttribute('aria-label',storm?'Очки врага':'Потеряно башен');
  if(storm){
    $('powerBlue').dataset.points=$('powerRed').dataset.points='';
    $('bossName').textContent='Повелитель бурь';
    $('targetScore').textContent='До '+Storm.goal;
  }
}

function start(room=null,s=0,event='',journey=null,wave=null){
  trip=journey;
  const stage=event==='isles'?Isles.levels[wave.island.index]:null;
  const floor=event==='storm'?Storm.floors[wave.storm.floor]:null;
  battleLevel=floor?.ai??stage?.ai??trip?.stage??prefs.level;
  cancelAnimationFrame(frameId);close();net=room;side=s;
  g=(floor||stage)?wave:room?room.engine.at(0):event==='rift'?(wave||Vale.siege(deck)):Vale.create(event==='trial'?Vale.trial:deck,Vale.opponent(battleLevel),event);
  if(!room)g.training=purse().levels.slice();
  battleOwner=localPlayer();
  $('bossHp').hidden=true;
  $('battle').classList.toggle('riftMode',!!g.raid);
  terrain=floor?4:stage?g.ground:g.raid?0:Storm.load(battleOwner).wear?4:Isles.load(battleOwner).arena;
  if(!room)Replays.begin(g,terrain);
  setStormBoard();
  $('battle').dataset.ground=terrain;
  $('runeButton').hidden=!stage;
  if(stage){
    $('runeButton').dataset.charge='';
    $('runeIcon').innerHTML=pic(Isles.runes[g.island.rune].art);
    $('bossName').textContent=cards[stage.pic].name;
  }
  $('meteor').hidden=$('threat').hidden=!g.raid;
  mode='play';selected=-1;drag=null;aim=null;lastHand=null;endSeen=lostAt=0;
  worstRate=Infinity;longest=peakUnits=0;
  last=performance.now();prevPaint=0;lastHud=-1;slow=0;light=fast;underLoad=false;resetMeter();acc=room?0:-1400;
  const rival=floor?{pic:floor.pic,name:floor.name,rank:'Этаж '+(floor.i+1)+'/5'}:stage?{pic:stage.pic,name:stage.name,rank:'Бой '+(stage.id+1)+'/9'}:g.raid?{name:'Волна '+g.raid.wave,rank:g.raid.boss?'Босс':g.raid.name,pic:cards[g.raid.plan[0].id].portrait??g.raid.plan[0].id}:room?duelRival(room.peer):bots[battleLevel];
  const eventName=event==='trial'?'Восьмёрка':trip?'Поход · '+(trip.stage+1)+'/3':Season.modes.find(m=>m.id===event)?.name;
  $('opponent').innerHTML=pic(rival.pic)+'<span><b class="'+(rival.name.length>9?'longNick':'')+'">'+rival.name+'</b><small>'+(eventName||rival.rank)+'</small></span>';
  $('stop').innerHTML=icon(room?'flag':'pause');$('stop').setAttribute('aria-label',room?'Покинуть дуэль':'Пауза');
  $('home').hidden=true;$('battle').hidden=false;document.body.classList.add('playing');
  $('count').hidden=true;$('hint').hidden=true;
  Arena.size(light);Sound.begin();tick(last);watchFrames();
}
function finish(){
  if(mode==='done')return;
  mode='done';cancelAnimationFrame(frameId);
  if(!net&&battleOwner===localPlayer())Replays.save(battleOwner,g);
  if(g.storm){stormEnd();return}
  if(g.island){islandEnd();return}
  if(g.raid){riftEnd();return}
  const win=g.winner===side,draw=g.winner===-1,delta=win?(net?20:10*(battleLevel+1)):0;
  prefs.played++;prefs.run=win?prefs.run+1:0;prefs.best=Math.max(prefs.run,prefs.best);
  const priorRank=rankIndex(prefs.cups);
  const reward=Season.record(localPlayer(),g.event,g.players[side].used,win,trip);
  const advanced=trip&&win&&trip.uid===localPlayer()&&trip.day===Season.load(localPlayer()).day;
  if(win){prefs.wins++;prefs.cups+=delta}save();
  Sound.menu();Sound.sample(win?'win':draw?'gem':'loss');
  let title=win?'Победа!':draw?'Ничья':'Поражение';
  let bases=g.towers.filter(t=>t.main&&!t.hp);
  const fallen=s=>g.towers.filter(t=>t.s!==s&&!t.main&&!t.hp).length;
  let why=bases.length?'Замок разрушен':fallen(side)===fallen(1-side)?'Время вышло. Решало здоровье построек.':'Время вышло. Решало число башен.';
  const sum=s=>g.towers.filter(t=>t.s===s).reduce((a,t)=>a+t.hp,0);
  const peer=net&&duelRival(net.peer);
  const hero=peer?'<div class="playerTitle">'+pic(peer.pic)+'<span>Соперник<h3>'+peer.name+'</h3></span></div>':
    '<i class="'+(win?'cup':'art')+' hero" style="--x:33.45%;--y:99.6%"></i>';
  const laurels=win?'<div class="victory">'+icon('chalice')+'</div>':'';
  modal(title,laurels+(win&&!peer?'':hero)+pay(win?(net?60:40+battleLevel*20):draw?25:15)+'<h3>'+(win?'+'+delta+' кубков':why)+'</h3>'+
    (win?'<p>'+why+'</p>':'')+
    (advanced?'<h3>'+(trip.stage===2?'Поход завершён!':'Пройден этап '+(trip.stage+1)+' из 3')+'</h3>':'')+
    (reward.earned?'<div class="gift">Награда · +'+reward.earned+' ★'+(reward.unlocked.length?'<small>Новые портреты · '+reward.unlocked.join(', ')+'</small>':'')+'</div>':'')+
    (rankIndex(prefs.cups)>priorRank?'<h3>Новый ранг · '+ranks[rankIndex(prefs.cups)][0]+'</h3>':'')+
    '<div class="statline">Снесено башен<b>'+fallen(side)+' — '+fallen(1-side)+'</b></div>'+
    '<div class="statline">Здоровье построек<b>'+sum(side)+' — '+sum(1-side)+'</b></div>'+
    '<div class="statline">Кристаллы<b>'+g.players[side].bonus+' — '+g.players[1-side].bonus+'</b></div>'+
    action('again',net?'Новая дуэль':trip?'К карте похода':'Ещё бой')+action('exit','В меню',''),home);
  $('exit').onclick=home;
  $('again').onclick=()=>{if(net){home();friends()}else if(trip){home();campaign()}else start(null,0,g.event)};
}
function performanceNote(){
  if(!Number.isFinite(worstRate))return '';
  return '<p class="localNote">Минимум за секунду · <b>'+worstRate+' FPS</b><br>Самый длинный кадр · '+Math.round(longest)+' мс<br>До '+peakUnits+' бойцов · '+Arena.info()+'</p>';
}
function pause(){
  if(mode==='review')return stopTape();
  if(mode==='pause'){resume();return}
  if(mode!=='play')return;
  drag=aim=null;
  if(net){
    if(!$('overlay').hidden)return close();
    modal('Выйти из дуэли?','<p>Бой продолжается. При выходе результат не засчитается у обоих игроков.</p>'+performanceNote()+action('cont','Продолжить')+action('exit','Выйти',''));
    $('cont').onclick=close;
  }else{
    mode='pause';Sound.pause(true);cancelAnimationFrame(frameId);
    modal('Пауза','<p>Осталось '+$('clock').textContent+' · '+(g.storm?Storm.floors[g.storm.floor].name:g.island?Isles.levels[g.island.index].name:g.raid?g.raid.name:bots[battleLevel].name)+'</p>'+(g.storm?powerList(Storm.load(battleOwner))+stormRules():g.island?goalList(g.island.index,Isles.load(battleOwner).marks[g.island.index])+'<p>'+Isles.runes[g.island.rune].desc+'</p>':g.raid?relicList(g.raid):'')+performanceNote()+action('cont','Продолжить')+action('exit','В меню',''),resume);
    $('cont').onclick=resume;
  }
  $('exit').onclick=home;
}
function resume(){
  close();mode='play';Sound.pause(false);last=performance.now();resetMeter();frameId=requestAnimationFrame(tick);watchFrames();
}
function syncHand(){
  const p=g.players[side],list=p.cards,val=Math.floor(p.energy/1000);
  if(lastEnergy!==p.energy){
    $('fill').style.transform='scaleX('+p.energy/10000+')';
    lastEnergy=p.energy;
  }
  if(list.indexOf(selected)<0||list.indexOf(selected)>=4)selected=-1;
  let changed=!lastHand;
  if(!lastHand){
    $('hand').innerHTML=list.slice(0,4).map((id,i)=>card(id,i)).join('')+'<div class="nextCard">'+card(list[4],4,true)+'Далее</div>';
    lastHand=list.slice(0,5);
  }else{
    // Keep all unchanged cards mounted, including during network replay.
    for(let i=0;i<5;i++){
      if(lastHand[i]===list[i])continue;
      changed=true;lastHand[i]=list[i];
      const slot=$('hand').children[i];
      if(i===4)slot.firstElementChild.outerHTML=card(list[i],i,true);
      else slot.outerHTML=card(list[i],i);
    }
  }
  if(!changed&&lastChosen===selected&&lastMana===val)return;
  lastChosen=selected;lastMana=val;
  for(let i=0;i<4;i++){
    const el=$('hand').children[i];
    el.classList.toggle('off',cards[list[i]].cost*1000>p.energy);
    el.classList.toggle('chosen',selected===list[i]);
    el.setAttribute('aria-pressed',String(selected===list[i]));
  }
  if($('mana').dataset.val!==String(val)){$('mana').dataset.val=val;$('mana').innerHTML=val+'<small>/10</small>'}
}
let lastEnergy=-1,lastMana=-1,lastChosen=-1;
let lastHud=-1,hudCard=-1,hudAim=false,hudLost=false,slow=0,light=false,underLoad=false;
let fast=!!(window.matchMedia?.('(pointer: coarse), (max-width: 760px)').matches);
try{
  const saved=localStorage.getItem('glore.smooth');
  if(saved==='on'||saved==='off')fast=saved==='on';
  Arena.compatibility?.(saved==='off');
}catch{}
let meterStart=0,painted=0,boardRect=null,frameAt=0,worstRate=Infinity,longest=0,peakUnits=0;
function resetMeter(){
  meterStart=painted=0;
  $('rate').textContent='–';
  $('fps').setAttribute('aria-pressed',String(fast));
}
function measure(now,active){
  if(!active){if(meterStart)resetMeter();return}
  if(!meterStart){meterStart=frameAt=now;return}
  longest=Math.max(longest,now-frameAt);frameAt=now;
  painted++;
  const span=now-meterStart;
  if(span<1000)return;
  const rate=String(Math.round(painted*1000/span));
  worstRate=Math.min(worstRate,Number(rate));
  if($('rate').textContent!==rate)$('rate').textContent=rate;
  meterStart=now;painted=0;
}
$('fps').onclick=()=>{
  fast=!fast;Arena.compatibility?.(!fast);light=fast;slow=0;underLoad=false;
  try{localStorage.setItem('glore.smooth',fast?'on':'off')}catch{}
  resetMeter();
  toast(fast?'Графика · Плавность':'Графика · Совместимость 2D');
};
function render(now,clock){
  const progress=net?(clock-Match.BUFFER)*HZ/1000-g.tick:acc*HZ/1000;
  const paintedFrame=Arena.draw(g,side,selected,aim,now,g.winner===null?Vale.clamp(progress,0,1):1,light,underLoad,terrain);
  // Only refresh controls and audio when the simulation or selection changes.
  if(clock>=0&&lastHud===g.tick&&hudCard===selected&&hudAim===!!aim&&hudLost===!!lostAt)return paintedFrame;
  lastHud=clock<0?-1:g.tick;hudCard=selected;hudAim=!!aim;hudLost=!!lostAt;
  let seconds=Math.ceil((g.limit-g.tick)/HZ),txt=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  if($('clock').textContent!==txt){$('clock').textContent=txt;$('clock').classList.toggle('urgent',seconds<=15)}
  const noBoost=g.storm?!g.storm.haste&&seconds>20:!!g.raid||(!g.island?.haste&&g.event!=='rush'&&seconds>45);
  if($('boost').hidden!==noBoost)$('boost').hidden=noBoost;
  if($('count').hidden!==(clock>=0))$('count').hidden=clock>=0;
  if(clock<0){
    const countdown=clock<-400?String(Math.min(3,Math.ceil((-clock-400)/1000))):'В бой!';
    if($('count').textContent!==countdown)$('count').innerHTML='<span>'+countdown+'</span>';
  }
  const opening=g.players[side].used===0&&g.tick<180;
  let hint=clock<0||aim?'':selected>=0?(cards[selected].spell?'Выбери цель':cards[selected].building?'Поставь здание внизу':'Высади отряд внизу'):opening?'Выбери карту':g.tick>=TIME-900&&g.tick<TIME-860?'Двойная мана!':g.tick>=160&&g.tick<215&&g.gem>=0?'Кристалл даёт +2 маны':'';
  if(!aim&&selected<0&&clock>=0&&g.event==='flock'&&g.tick>=340&&g.tick%400>=340)
    hint='Вороны '+(Math.floor(g.tick/400)%2?'справа':'слева')+' · '+Math.ceil((400-g.tick%400)/HZ);
  if(g.raid&&clock>=0&&!aim&&selected<0){
    const r=g.raid,up=r.plan[r.next],left=up?up.at-g.tick:Infinity;
    hint=r.boss&&g.tick<52?'Босс · '+r.name:left<=40?(up.lane?'Справа':'Слева')+' · '+Math.ceil(left/HZ):'';
  }
  if(g.island){
    runeHud();
    const s=g.island,l=Isles.levels[s.index],until=s.next-g.tick;
    if(!aim&&selected<0&&clock>=0){
      if(until>0&&until<=65)hint=(l.boss?'Босс':cards[l.ally].name)+(s.lane?' справа':' слева')+' · '+Math.ceil(until/HZ);
      else if(Isles.charge(g)===4&&s.casts===0&&g.tick%120<42)hint='Руна готова ↘';
    }
  }
  if(g.storm&&clock>=0&&!aim&&selected<0)hint=stormHint();
  if(mode==='review')hint='';
  if(lostAt)hint='Ждём связи…';
  if($('hint').hidden!==!hint)$('hint').hidden=!hint;
  if(hint&&$('hint').textContent!==hint)$('hint').textContent=hint;
  if(!film||(!film.paused&&film.rate===1))Sound.process(g,side);
  if(g.storm)stormHud();
  else if(g.raid)riftHud();
  else for(let i=0;i<2;i++){
    const start=(i?side:1-side)*3;
    const towers=+!g.towers[start].hp + +!g.towers[start+1].hp;
    const score=$(i?'redScore':'blueScore');
    if(score.textContent!==String(towers)){
      score.textContent=towers;
      if(towers&&!underLoad&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
        score.animate?.([{transform:'scale(1)'},{transform:'scale(1.38)'},{transform:'scale(1)'}],310);
    }
  }
  if(!film)syncHand();
  return paintedFrame;
}
// A few web views throttle display callbacks even while the game is visible.
// Keep a single RAF pending. Only advance on the timer during a long gap,
// and don't count timer updates as screen refreshes in the FPS meter.
let guardTimer=0,displayAt=0;
function watchFrames(){
  clearTimeout(guardTimer);
  displayAt=last;
  function check(){
    if(mode!=='play')return;
    const now=performance.now();
    const stalled=!document.hidden&&now-displayAt>=150;
    if(stalled&&now-last>=30)tick(now,true);
    if(mode==='play')guardTimer=setTimeout(check,stalled?33:100);
  }
  guardTimer=setTimeout(check,160);
}
function tick(now,backup=false){
  if(mode!=='play')return;
  if(!backup){
    displayAt=now;
    // A resumed browser can report an older timestamp than the last timer.
    if(now<last){frameId=requestAnimationFrame(tick);return}
  }
  const delta=Math.min(250,Math.max(0,now-last));last=now;
  let clock;
  if(net){
    clock=net.clock();
    if(!net.connected()){
      lostAt=lostAt||now;
      if(now-lostAt>12000){lost('Связь с сервером потеряна.');return}
    }else lostAt=0;
    g=net.engine.at(clock);
  }else{
    acc+=delta;clock=acc;
    while(acc>=50&&g.winner===null){
      if(!g.raid&&g.tick>=g.aiAt)g.aiAt=g.tick+Vale.think(g,battleLevel);
      if(g.storm)Storm.advance(g);else if(g.island)Isles.advance(g);else Vale.step(g);
      acc-=50;
    }
  }
  // Prefer one paint per display callback, including 80/90 Hz displays.
  // On 120 Hz panels use alternate refreshes to limit power consumption.
  const moving=!!(drag||g.units.length||g.shots.length||g.fx.length||g.gem>=0);
  if(g.units.length>peakUnits)peakUnits=g.units.length;
  if(delta>0&&delta<200){
    slow=Math.max(0,Math.min(40,slow+(delta>23?4:-1)));
    if(slow>=12)light=true;
    // One lower-cost moving layer for the rest of the fight. Never resize on each wave.
    if(light&&moving&&slow>=20)underLoad=true;
    if(!underLoad&&!moving&&slow===0)light=fast;

  }
  if(!prevPaint||now-prevPaint>=(moving?9.5:30)||g.winner!==null||selected!==hudCard){
    const drawn=render(now,clock);
    if(drawn!==false){if(!backup)measure(now,moving&&clock>=0&&g.winner===null)}
    else if(moving)slow=Math.min(40,slow+6);
    prevPaint=now;
  }
  if(g.winner!==null){
    endSeen=endSeen||now;
    if(!lostAt&&now-endSeen>(net?1250:580)){finish();return}
  }else endSeen=0;
  if(!backup)frameId=requestAnimationFrame(tick);
}
function select(slot){
  if(!g||mode!=='play')return;
  let id=g.players[side].cards[slot];
  if(id===selected){selected=-1;aim=null;syncHand();return}
  selected=id;Sound.sample('pick',.68,200,.91+.045*slot);
  if(cards[id].cost*1000>g.players[side].energy)toast('Нужно '+cards[id].cost+' маны');
  syncHand();
}
function point(e){
  const r=boardRect??= $('board').getBoundingClientRect();
  let x=(e.clientX-r.left)*400/r.width,y=(e.clientY-r.top)*500/r.height;
  return x>=0&&x<=400&&y>=0&&y<=500?{x,y}:null;
}
function place(p){
  if(!p||mode!=='play'||selected<0)return;
  let id=selected,x=Math.round(p.x),y=Math.round(Vale.orient(p.y,side));
  if(g.players[side].energy<cards[id].cost*1000){toast('Не хватает маны');return}
  if(!Vale.valid(g,side,id,x,y)){toast(cards[id].building?'Нужно свободное место ниже мостов':'Поставь отряд ниже мостов');return}
  if(net){
    if(net.clock()<0){toast('Дождись начала боя');return}
    let r=net;
    net.send(id,x,y).catch(()=>{if(net===r&&mode==='play')lost('Сервер не подтвердил ход.')});
  }else{acc=Math.max(acc,0);Vale.play(g,side,id,x,y)}
  selected=-1;aim=null;syncHand();
}
$('hand').addEventListener('pointerdown',e=>{
  let el=e.target.closest('button');
  if(!el||drag||e.button!==0||mode!=='play')return;
  e.preventDefault();let slot=Number(el.dataset.slot),id=g.players[side].cards[slot];
  boardRect=null;drag={pid:e.pointerId,origin:'hand',prior:id===selected};if(!drag.prior)select(slot);
  $('hand').setPointerCapture(e.pointerId);
});
$('hand').addEventListener('click',e=>{
  const el=e.target.closest('button');if(el&&e.detail===0)select(+el.dataset.slot);
});
$('board').addEventListener('pointerdown',e=>{
  if(drag||mode!=='play'||e.button!==0)return;
  if(selected<0){toast('Сначала выбери карту');return}
  e.preventDefault();boardRect=null;drag={pid:e.pointerId,origin:'field'};aim=point(e);$('board').setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove',e=>{
  if(!drag||drag.pid!==e.pointerId)return;aim=point(e);
});
window.addEventListener('pointerup',e=>{
  if(!drag||drag.pid!==e.pointerId)return;
  let p=point(e),d=drag;drag=aim=null;
  if(p)place(p);else if(d.prior){selected=-1;syncHand()}
});
window.addEventListener('pointercancel',()=>{drag=aim=null});
window.addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.key==='Escape'){
    if(!$('overlay').hidden)modalClose?.();
    else if(mode==='menu')showPage('arena');
    else if(selected>=0){selected=-1;aim=drag=null}
    else if(g)pause();
  }else if(mode==='play'&&$('overlay').hidden){
    if(/^[1-4]$/.test(e.key))select(+e.key-1);
    else if(e.code==='Space'){e.preventDefault();pause()}
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&film&&!film.paused)filmPause();
  if(mode==='play')resetMeter();
  if(document.hidden&&mode==='play'&&!net)pause();
  if(!document.hidden&&mode==='menu')updateTasks();
});
for(const name of ['resize','glorefit'])window.addEventListener(name,()=>{boardRect=null});
new ResizeObserver(()=>{boardRect=null;if(g){Arena.size(light,underLoad);if(mode!=='play')Arena.draw(g,side,selected,aim,performance.now(),1,light,underLoad,terrain)}}).observe($('field'));
function change(d){prefs.level=(prefs.level+d+3)%3;Sound.sample('pick');save();rival()}
$('chest').onclick=()=>treasure();$('trip').onclick=campaign;
$('events').onclick=events;$('quests').onclick=quests;
$('fight').onclick=()=>start();$('friendsBtn').onclick=()=>friends();$('socialBtn').onclick=()=>contacts();
$('portraits').onclick=()=>quests('portraits');
$('profile').onclick=profile;$('prev').onclick=()=>change(-1);$('next').onclick=$('rival').onclick=()=>change(1);
$('stop').onclick=pause;$('help').onclick=help;
$('sparks').innerHTML=Array.from({length:21},(_,i)=>'<b style="--p:'+((i*37)%99)+'%;--d:-'+(i*.83)+'s"></b>').join('');
$('account').onclick=()=>Vault.user?profile():authForm();
$('leaders').onclick=leaderboard;$('journey').onclick=journey;
Vault.watch(refreshHome);
rival();audioUI();save();
document.addEventListener('click',e=>{
  if(e.target.closest('.square,.big,#profile,#lobbyTabs button,.panorama,.lobbyRow,.miniPair button,#films')&&!e.target.closest('#fight,#listen,#mute,#output'))Sound.sample('pick',.42);
});
const invite=Online.parse(location.hash);
window.addEventListener('online',reportGuest);
async function launch(){
  if(Vault.remembered())await accountTask('resume');
  if(!Vault.user&&!Vault.remembered()){syncMap();startGuest()}
  if(invite.length===10&&$('overlay').hidden)friends(invite);
}
launch();
})();
