'use strict';
(()=>{
const $=id=>document.getElementById(id);
const {cards,bots,TIME,HZ}=Vale;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const pic=id=>'<i class="art" style="--x:'+(0.35+(id%4)*33.1)+'%;--y:'+(0.35+Math.floor(id/4)*33.1)+'%"></i>';
function card(id,slot,viewOnly=false){
  let c=cards[id],tag=viewOnly?'div':'button';
  return '<'+tag+' class="card'+(c.spell?' spell':'')+'" data-slot="'+slot+'" aria-label="'+c.name+', '+c.cost+' маны">'+pic(id)+'<span>'+c.name+'</span><b>'+c.cost+'</b></'+tag+'>';
}
const defaults={level:1,deck:Vale.toString(Vale.START),audio:true,music:36,effects:72,played:0,wins:0,run:0,best:0,cups:0};
let prefs={...defaults};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('rune.vale.v1')))}catch{}
const deck=Vale.parseDeck(prefs.deck);
if(!bots[prefs.level])prefs.level=1;
function save(){
  prefs.deck=Vale.toString(deck);
  try{localStorage.setItem('rune.vale.v1',JSON.stringify(prefs))}catch{}
  $('cups').textContent=prefs.cups;
}
function rival(){
  const b=bots[prefs.level];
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
  modal('Звук','<div class="song"><i class="art a12"></i><div><small>RUNE VALE</small><h3 id="song"></h3></div><b id="bars" aria-hidden="true"></b></div>'+
    slider('music','Музыка')+slider('effects','Эффекты')+
    '<div class="row">'+action('mute','','')+action('listen','Проверить','green')+'</div>'+
    (net?'<p>Дуэль идёт. Чтобы вернуться, нажми «Готово».</p>':'<p>В колоде можно послушать звук каждой карты.</p>')+
    action('okSound','Готово'),exit);
  const bars=$('bars'),song=$('song');
  let last=-200;
  function show(t){
    if(!bars.isConnected)return;
    if(t-last>70){
      const label=Sound.status();
      if(song.textContent!==label)song.textContent=label;
      bars.style.setProperty('--level',Math.round(Sound.peak()*100)+'%');
      last=t;
    }
    requestAnimationFrame(show);
  }
  show(performance.now());
  function apply(){
    $('mute').textContent=prefs.audio?'Выключить':'Включить';
    for(let id of ['music','effects']){
      $(id).value=prefs[id];$(id+'Val').textContent=prefs[id]+'%';
      $(id).style.setProperty('--value',prefs[id]+'%');
    }
    audioUI();save();
  }
  for(const id of ['music','effects']){
    $(id).oninput=()=>{prefs[id]=Number($(id).value);if(prefs[id])prefs.audio=true;apply();Sound.unlock()};
  }
  $('effects').onchange=()=>Sound.sample('steel',.72);
  $('listen').onclick=()=>{
    if(!prefs.audio||!prefs.effects){toast('Включи эффекты для проверки');return}
    Sound.unlock();Sound.sample('in9',.82);
  };
  $('mute').onclick=()=>{prefs.audio=!prefs.audio;apply();Sound.unlock();Sound.sample('pick')};
  $('okSound').onclick=exit;
  apply();
}
let toastId;
function toast(message){
  clearTimeout(toastId);$('toast').hidden=false;$('toast').textContent=message;
  toastId=setTimeout(()=>$('toast').hidden=true,2000);
}
function close(){
  $('overlay').hidden=true;$('panel').replaceChildren();$('home').inert=false;$('battle').inert=false;
  modalClose=null;
}
let modalClose=null;
function modal(title,html,onClose=close){
  $('home').inert=true;$('battle').inert=true;modalClose=onClose;
  $('overlay').hidden=false;
  $('panel').innerHTML='<div class="header"><h2 id="modalName">'+title+'</h2>'+
   (onClose?'<button id="close" class="square" aria-label="Закрыть">'+icon('x')+'</button>':'')+'</div>'+html;
  $('panel').scrollTop=0;
  if($('close'))$('close').onclick=onClose;
}
function action(id,label,cls='gold'){return '<button class="big '+cls+'" id="'+id+'">'+label+'</button>'}
$('overlay').onclick=e=>{if(e.target===$('overlay'))modalClose?.()};
function profile(){
  modal('Следопыт',pic(12).replace('class="art','class="hero art')+
    [['Кубки',prefs.cups],['Сыграно боёв',prefs.played],['Победы',prefs.wins],['Лучшая серия',prefs.best]].map(([k,v])=>'<div class="statline">'+k+'<b>'+v+'</b></div>').join('')+
    '<p>Победа приносит 10, 20 или 30 кубков по сложности. Дуэль с другом даёт 20. Статистика хранится на этом устройстве.</p>');
}
function help(){
  modal('Как играть',[
  '<b>Твои башни синие.</b> Разрушь красный замок. Через 2:30 побеждает тот, кто снёс больше башен. При равенстве решает сумма здоровья построек.',
  '<b>Выбери карту</b> и коснись своей половины поля. Можно перетащить её пальцем. На компьютере работают и клавиши 1–4.',
  '<b>Заклинания</b> можно направлять куда угодно. Урон по постройкам составляет 30%.',
  '<b>Собирай кристаллы.</b> Каждые 20 секунд на одном из мостов появляется кристалл. Первый отряд получает 2 маны для команды. Последние 45 секунд мана прибывает вдвое быстрее.',
  '<b>Первый ход.</b> Поставь голема у моста, затем отправь следом лучника. Меняй соперника стрелками в меню.'
  ].map(p=>'<p class="left">'+p+'</p>').join('')+action('got','Понятно'));
  $('got').onclick=close;
}
function collection(){
  let selected=-1;
  modal('Колода','<div id="book"></div><div id="detail"></div>'+action('done','Готово','green'));
  $('done').onclick=close;
  function refresh(){
    let all=deck.concat(cards.map((_,i)=>i).filter(i=>!deck.includes(i)));
    function grid(from,to){return '<div class="grid">'+all.slice(from,to).map((id,i)=>card(id,i+from)).join('')+'</div>'}
    let avg=deck.reduce((a,i)=>a+cards[i].cost,0)/8;
    $('book').innerHTML='<div class="deckHead"><b>В бою · 8/8</b><span>В среднем '+avg.toFixed(1).replace('.',',')+' маны</span></div>'+grid(0,8)+
      '<div class="deckHead"><b>В запасе</b><span>4 карты</span></div>'+grid(8,12);
    $('detail').innerHTML='<h3>Собери свою восьмёрку</h3><p>Нажми на карту, чтобы услышать её звук и увидеть характеристики. Для замены выбери вторую карту. Верхний ряд даёт стартовую руку.</p>';
    $('book').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
      if(selected===i){selected=-1;refresh();return}
      if(selected>=0&&(i<8||selected<8)){
        if(i<8)deck[i]=all[selected];if(selected<8)deck[selected]=all[i];
        selected=-1;save();refresh();Sound.sample('gem',.64);return;
      }
      selected=i;Sound.sample('in'+all[i],.8);
      $('book').querySelectorAll('button').forEach(b=>b.classList.toggle('chosen',b===el));
      let c=cards[all[i]];
      $('detail').innerHTML='<h3>'+c.name+' · '+(c.spell?'Заклинание':c.hp+' ОЗ'+(c.n>1?' × '+c.n:''))+' · Урон '+c.damage+'</h3><p>'+c.desc+'</p><p><b>Коснись '+(i<8?'другой карты':'карты в боевой колоде')+' для замены.</b></p>';
    });
  }
  refresh();
}
let attempt=0,net=null,side=0,g=null,mode='menu',selected=-1,aim=null,drag=null,acc=0,last=0,prevPaint=0,
    lastHand='',frameId=0,endSeen=0,lostAt=0;
function cancelRoom(){
  attempt++;Online.leave();close();
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
}
function friends(input=''){
  modal('Дуэль с другом','<p>Пригласи одного друга в закрытую комнату. Регистрация не нужна.</p>'+action('make','Создать комнату')+
    '<hr><p>Уже есть приглашение?</p><form id="joining"><input id="joinCode" placeholder="Код комнаты" maxlength="14" aria-label="Код комнаты" autocomplete="off" autocapitalize="characters" spellcheck="false">'+action('join','Войти по коду','green')+'</form>',cancelRoom);
  $('joinCode').value=input;
  $('make').onclick=()=>link('');
  $('joining').onsubmit=e=>{
    e.preventDefault();let code=Online.parse($('joinCode').value);
    if(code.length!==10){toast('В коде должно быть 10 символов');return}
    link(code);
  };
}
async function link(code){
  const turn=++attempt;
  modal('Подключение','<p>Открываем арену…</p>'+action('cancel','Отмена',''),cancelRoom);
  $('cancel').onclick=cancelRoom;
  try{
    await Online.join(code,deck,{
      wait(key){
        if(turn!==attempt)return;
        let url=location.origin+location.pathname+'?v=3#'+key;
        modal('Ждём друга','<p>Отправь другу ссылку или этот код. Когда он войдёт, бой начнётся автоматически.</p><div id="code">'+key+'</div>'+
          action('share','Пригласить друга')+action('copy','Скопировать ссылку','green')+'<p>Оставь окно открытым. Код действует 15 минут.</p>',cancelRoom);
        const copy=async()=>{try{await navigator.clipboard.writeText(url);toast('Ссылка скопирована')}catch{toast('Передай другу код над кнопкой')}};
        $('copy').onclick=copy;
        $('share').onclick=async()=>{
          if(!navigator.share)return copy();
          try{await navigator.share({title:'Rune Vale',text:'Сразимся в Rune Vale?',url})}catch(e){if(e.name!=='AbortError')copy()}
        };
      },
      ready(room,s){if(turn===attempt)start(room,s)},
      disconnect(){
        if(turn!==attempt||mode==='done')return;
        if(net&&g?.winner!==null){finish();return}
        lost(net?'Второй игрок вышел или потерял связь.':'Срок ожидания истёк или комната закрыта.');
      }
    });
  }catch(e){
    if(turn!==attempt)return;
    cancelRoom();friends(code);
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
}
function start(room=null,s=0){
  cancelAnimationFrame(frameId);close();net=room;side=s;
  g=room?room.engine.at(0):Vale.create(deck,bots[prefs.level].deck);
  mode='play';selected=-1;drag=null;aim=null;lastHand='';endSeen=lostAt=0;
  last=performance.now();prevPaint=0;acc=room?0:-1400;
  const rival=room?{name:'Друг',rank:'Дуэль 1 на 1',pic:13}:bots[prefs.level];
  $('opponent').innerHTML=pic(rival.pic)+'<span>'+rival.name+'<small>'+rival.rank+'</small></span>';
  $('stop').innerHTML=icon(room?'flag':'pause');$('stop').setAttribute('aria-label',room?'Покинуть дуэль':'Пауза');
  $('home').hidden=true;$('battle').hidden=false;document.body.classList.add('playing');
  $('count').hidden=true;$('hint').hidden=true;
  Arena.size();Sound.begin();tick(last);
}
function finish(){
  if(mode==='done')return;
  mode='done';cancelAnimationFrame(frameId);
  const win=g.winner===side,draw=g.winner===-1,delta=win?(net?20:10*(prefs.level+1)):0;
  prefs.played++;prefs.run=win?prefs.run+1:0;prefs.best=Math.max(prefs.run,prefs.best);
  if(win){prefs.wins++;prefs.cups+=delta}save();
  Sound.menu();Sound.sample(win?'win':draw?'gem':'loss');
  let title=win?'Победа!':draw?'Ничья':'Поражение';
  let bases=g.towers.filter(t=>t.main&&!t.hp);
  const fallen=s=>g.towers.filter(t=>t.s!==s&&!t.main&&!t.hp).length;
  let why=bases.length?'Замок разрушен':fallen(side)===fallen(1-side)?'Время вышло. Решало здоровье построек.':'Время вышло. Решало число башен.';
  const sum=s=>g.towers.filter(t=>t.s===s).reduce((a,t)=>a+t.hp,0);
  modal(title,'<i class="'+(win?'cup':'art')+' hero" style="--x:33.45%;--y:99.6%"></i><h3>'+(win?'+'+delta+' кубков':why)+'</h3>'+
    (win?'<p>'+why+'</p>':'')+
    '<div class="statline">Снесено башен<b>'+fallen(side)+' — '+fallen(1-side)+'</b></div>'+
    '<div class="statline">Здоровье построек<b>'+sum(side)+' — '+sum(1-side)+'</b></div>'+
    '<div class="statline">Кристаллы<b>'+g.players[side].bonus+' — '+g.players[1-side].bonus+'</b></div>'+
    action('again',net?'Новая дуэль':'Ещё бой')+action('exit','В меню',''),home);
  $('exit').onclick=home;
  $('again').onclick=()=>{if(net){home();friends()}else start()};
}
function pause(){
  if(mode==='pause'){resume();return}
  if(mode!=='play')return;
  drag=aim=null;
  if(net){
    if(!$('overlay').hidden)return close();
    modal('Выйти из дуэли?','<p>Бой продолжается. При выходе результат не засчитается у обоих игроков.</p>'+action('cont','Продолжить')+action('exit','Выйти',''));
    $('cont').onclick=close;
  }else{
    mode='pause';Sound.pause(true);cancelAnimationFrame(frameId);
    modal('Пауза','<p>Осталось '+$('clock').textContent+' · '+bots[prefs.level].name+'</p>'+action('cont','Продолжить')+action('exit','В меню',''),resume);
    $('cont').onclick=resume;
  }
  $('exit').onclick=home;
}
function resume(){
  close();mode='play';Sound.pause(false);last=performance.now();frameId=requestAnimationFrame(tick);
}
function syncHand(){
  const p=g.players[side],list=p.cards.slice(0,5),hash=list.join(','),val=Math.floor(p.energy/1000);
  const signature=hash+'|'+selected+'|'+val;
  if($('fill').dataset.energy!==String(p.energy)){
    $('fill').dataset.energy=p.energy;
    $('fill').style.width=p.energy/100+'%';
  }
  if(lastHand===hash&&$('hand').dataset.state===signature)return;
  $('hand').dataset.state=signature;
  if(lastHand!==hash){
    $('hand').innerHTML=list.slice(0,4).map((id,i)=>card(id,i)).join('')+'<div class="nextCard">'+card(list[4],4,true)+'Далее</div>';
    lastHand=hash;
  }
  if(!list.slice(0,4).includes(selected))selected=-1;
  [...$('hand').querySelectorAll('button')].forEach((el,i)=>{
    el.classList.toggle('off',cards[list[i]].cost*1000>p.energy);
    el.classList.toggle('chosen',selected===list[i]);
    el.setAttribute('aria-pressed',String(selected===list[i]));
  });
  if($('mana').dataset.val!==String(val)){$('mana').dataset.val=val;$('mana').innerHTML=val+'<small>/10</small>'}
}
function render(now,clock){
  Arena.draw(g,side,selected,aim,now);
  let seconds=Math.ceil((TIME-g.tick)/HZ),txt=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  if($('clock').textContent!==txt)$('clock').textContent=txt;
  if($('boost').hidden!==(seconds>45))$('boost').hidden=seconds>45;
  $('clock').classList.toggle('urgent',seconds<=15);
  if($('count').hidden!==(clock>=0))$('count').hidden=clock>=0;
  if(clock<0){
    const countdown=clock<-400?String(Math.min(3,Math.ceil((-clock-400)/1000))):'В бой!';
    if($('count').textContent!==countdown)$('count').textContent=countdown;
  }
  const opening=g.players[side].used===0&&g.tick<180;
  let hint=clock<0?'':selected>=0?(cards[selected].spell?'Выбери цель на арене':'Коснись своей половины'):opening?'Выбери карту внизу':g.tick>=TIME-900&&g.tick<TIME-860?'Двойная мана!':g.tick>=160&&g.tick<215&&g.gem>=0?'Кристалл на мосту даёт +2 маны':'';
  if(lostAt)hint='Восстанавливаем связь…';
  if($('hint').hidden!==!hint)$('hint').hidden=!hint;
  if(hint&&$('hint').textContent!==hint)$('hint').textContent=hint;
  Sound.process(g,side);
  for(const i of [0,1]){
    const towers=g.towers.filter(t=>!t.main&&t.s===(i?side:1-side)&&!t.hp).length;
    const score=$(i?'redScore':'blueScore');
    if(score.textContent!==String(towers))score.textContent=towers;
  }
  syncHand();
}
function tick(now){
  if(mode!=='play')return;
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
      if(g.tick>=g.aiAt)g.aiAt=g.tick+Vale.think(g,prefs.level);
      Vale.step(g);acc-=50;
    }
  }
  if(now-prevPaint>=30||g.winner!==null){
    render(now,clock);prevPaint=now;
  }
  if(g.winner!==null){
    endSeen=endSeen||now;
    if(!lostAt&&now-endSeen>(net?1250:580)){finish();return}
  }else endSeen=0;
  frameId=requestAnimationFrame(tick);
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
  let r=$('board').getBoundingClientRect();
  let x=(e.clientX-r.left)*400/r.width,y=(e.clientY-r.top)*500/r.height;
  return x>=0&&x<=400&&y>=0&&y<=500?{x,y}:null;
}
function place(p){
  if(!p||mode!=='play'||selected<0)return;
  let id=selected,x=Math.round(p.x),y=Math.round(Vale.orient(p.y,side));
  if(g.players[side].energy<cards[id].cost*1000){toast('Не хватает маны');return}
  if(!Vale.valid(g,side,id,x,y)){toast('Поставь отряд ниже мостов');return}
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
  drag={pid:e.pointerId,origin:'hand',prior:id===selected};if(!drag.prior)select(slot);
  $('hand').setPointerCapture(e.pointerId);
});
$('hand').addEventListener('click',e=>{
  const el=e.target.closest('button');if(el&&e.detail===0)select(+el.dataset.slot);
});
$('board').addEventListener('pointerdown',e=>{
  if(drag||mode!=='play'||e.button!==0)return;
  if(selected<0){toast('Сначала выбери карту');return}
  e.preventDefault();drag={pid:e.pointerId,origin:'field'};aim=point(e);$('board').setPointerCapture(e.pointerId);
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
    else if(selected>=0){selected=-1;aim=drag=null}
    else if(g)pause();
  }else if(mode==='play'&&$('overlay').hidden){
    if(/^[1-4]$/.test(e.key))select(+e.key-1);
    else if(e.code==='Space'){e.preventDefault();pause()}
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&mode==='play'&&!net)pause();
});
new ResizeObserver(()=>{if(g){Arena.size();Arena.draw(g,side,selected,aim,performance.now())}}).observe($('field'));
function change(d){prefs.level=(prefs.level+d+3)%3;Sound.sample('pick');save();rival()}
$('fight').onclick=()=>start();$('friendsBtn').onclick=()=>friends();$('deckBtn').onclick=collection;
$('profile').onclick=profile;$('prev').onclick=()=>change(-1);$('next').onclick=$('rival').onclick=()=>change(1);
$('stop').onclick=pause;$('help').onclick=help;
$('sparks').innerHTML=Array.from({length:21},(_,i)=>'<b style="--p:'+((i*37)%99)+'%;--d:-'+(i*.83)+'s"></b>').join('');
rival();audioUI();save();
document.addEventListener('click',e=>{
  if(e.target.closest('.square,.big,#profile')&&!e.target.closest('#fight,#listen,#mute'))Sound.sample('pick',.42);
});
const invite=Online.parse(location.hash);
if(invite.length===10)friends(invite);
})();
