(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const el = id => document.getElementById(id);
  const icon = (id,cls='') => '<svg aria-hidden="true" class="'+cls+'"><use href="#'+id+'"/></svg>';
  const worlds=[
    // Название, цвет подсветки, тени и свет лунной пыли, цвет чистой поверхности, поворот.
    ['Море Спокойствия','255,211,136',[45,44,90],[202,194,228],null,0],
    ['Ледяная лагуна','134,221,255',[29,54,103],[165,213,239],[[55,100,193],[216,253,255]],1.3],
    ['Вишнёвый рассвет','255,153,196',[88,44,91],[237,176,208],[[187,64,126],[255,234,203]],2.25],
    ['Мятная дымка','131,255,207',[21,62,95],[162,216,214],[[27,149,151],[224,255,210]],4.15],
    ['Сумеречный сад','206,146,255',[52,28,92],[206,173,239],[[128,62,198],[254,225,255]],5.2],
    ['Янтарный берег','255,172,78',[78,42,74],[224,179,164],[[202,85,58],[255,237,164]],.76],
    ['Звёздный прилив','131,174,255',[29,44,99],[164,179,237],[[59,79,205],[214,243,255]],2.88],
    ['Сонное затмение','255,235,174',[48,34,84],[212,181,212],[[138,100,196],[255,243,182]],5.8]
  ];
  const souvenirs=[
    ['Искра','Первая звезда, зажёгшаяся над морем.',icon('star')],
    ['Кристалл','Частица льда из самой глубины лагуны.',gem('<path d="M7 17 15 7H33L41 17 24 42Z" fill="url(#ice)" stroke="#d7f9ff" stroke-width="2"/><path d="M7 17H41M24 42 17 17 24 7 31 17 24 42" stroke="#f6feff" stroke-width="2" fill="none"/>')],
    ['Сердце','Помнит тепло вишнёвого рассвета.',gem('<path d="M24 42C16 36 2 24 4 14 6 3 19 3 24 12 30 3 44 4 44 16 44 25 32 37 24 42" fill="#ff91b4" stroke="#ffcfcd" stroke-width="2"/><path d="M10 17Q10 10 16 11" stroke="white" fill="none" stroke-width="3" stroke-linecap="round"/>')],
    ['Росток','Один зелёный листок посреди звёзд.',gem('<path d="M13 38Q-3 13 41 6Q42 47 13 38" fill="#7ae7be" stroke="#c4ffe2" stroke-width="2"/><path d="M7 43 33 15M18 32 17 21M25 25H34" stroke="#257d92" stroke-linecap="round" stroke-width="3"/>')],
    ['Орбита','Крошечная планета из сада снов.',icon('map')],
    ['Солнце','Тёплый янтарь, свернувшийся в солнце.',gem('<path d="M24 2V46M2 24H46M8 8 40 40M8 40 40 8" stroke="#ffe597" stroke-linecap="round" stroke-width="4"/><circle cx="24" cy="24" r="15" fill="url(#sun)" stroke="#ffa351" stroke-width="3"/>')],
    ['Ракушка','Если прислушаться, в ней шумят звёзды.',gem('<path d="M20 42Q3 24 5 15 6 10 12 10 15 3 20 7 25 1 30 7 37 4 38 11 54 15 29 42Z" fill="url(#grape)" stroke="#ffe9f5" stroke-width="2"/><path d="M12 10 22 38 20 7M30 7 26 38 38 11M17 40H32" fill="none" stroke="#ffe7f9" stroke-width="2"/>')],
    ['Полумесяц','Серебряная улыбка самой дальней луны.',icon('logo')]
  ];
  function gem(body){return '<svg aria-hidden="true" viewBox="0 0 48 48">'+body+'</svg>';}
  const KEY='lunar-dust-v1';
  let game=Lunar.defaults(), canSave=true, loaded=false, field, changed=false, maskDirty=false;
  game.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{
    const saved=JSON.parse(localStorage.getItem(KEY));
    if(saved?.version===1 && saved.slots?.length===8 && saved.slots[saved.index] && saved.ranks?.length===3) game=saved;
  }catch{canSave=false;}
  const slot=()=>Lunar.at(game);
  const panel=el('panel'), surface=el('surface'), globe=$('.globe'), cursor=el('cursor');
  const clean=el('clean').getContext('2d',{willReadFrequently:true});
  const dusty=el('dirty').getContext('2d');
  const effects=el('fx').getContext('2d');
  const D=clean.canvas.width,N=Lunar.SIZE;
  function buffer(s){
    const c=document.createElement('canvas'); c.width=c.height=s;
    return c.getContext('2d',{willReadFrequently:true});
  }
  const cover=buffer(D), mask=buffer(N), pixels=mask.createImageData(N,N);
  const source=new Image();
  let active=null, prev=null, rect, downKey=false, lastPress=0, lastHelper=0, lastSpot=0, frameId=0;
  let notesTimer=0, lastStar=0, unpaid=0, toastTimer=0;
  const particles=[], thumbs=[];
  let needDraw=false, hasMoved=false;
  // Перерисовываем только прямоугольник, затронутый взмахами с последнего кадра.
  let dirtyBox=null;
  function invalidate(a,b,r){
    const border=r+3/N;
    const min=(x,y)=>Math.max(0,Math.floor((Math.min(x,y)-border)*N));
    const max=(x,y)=>Math.min(N,Math.ceil((Math.max(x,y)+border)*N));
    const box=[min(a.x,b.x),min(a.y,b.y),max(a.x,b.x),max(a.y,b.y)];
    if(!dirtyBox)dirtyBox=box;
    else for(let j=0;j<4;j++)dirtyBox[j]=(j<2?Math.min:Math.max)(dirtyBox[j],box[j]);
  }
  function store(){
    if(!changed || !loaded)return;
    if(maskDirty){
      slot().dust=field.left===0 || field.progress===0 ? '' : Lunar.pack(field.bytes);
      maskDirty=false;
    }
    try{localStorage.setItem(KEY,JSON.stringify(game));changed=false;canSave=true;}
    catch{if(canSave)notify('Браузер заблокировал сохранение');canSave=false;}
  }
  function randomFrom(seed){
    let n=seed;
    return ()=>{n=Math.imul(n,1664525)+1013904223>>>0;return n/4294967296;};
  }
  const mix=(a,b,f)=>a+(b-a)*f;
  const clamp=x=>Math.max(0,Math.min(1,x));

  // Несколько масштабов шума дают большие пылевые облака и мелкое зерно.
  function turbulence(random){
    const ctx=buffer(D);
    ctx.fillStyle='#777';ctx.fillRect(0,0,D,D);
    for(const [size,weight] of [[8,1],[19,.46],[42,.33],[107,.22],[269,.14],[550,.08]]){
      const layer=buffer(size), data=layer.createImageData(size,size);
      for(let i=0;i<data.data.length;i+=4){data.data[i]=random()*255;data.data[i+3]=255;}
      layer.putImageData(data,0,0);
      ctx.globalAlpha=weight;
      ctx.drawImage(layer.canvas,0,0,D,D);
    }
    return ctx.getImageData(0,0,D,D).data;
  }
  function makeMoon(){
    const [,aura,shadow,light,paint,angle]=worlds[game.index];
    const random=randomFrom(38579+game.index*326), noise=turbulence(random);
    globe.style.setProperty('--aura',aura);
    clean.save();clean.fillStyle='#fff0c1';clean.fillRect(0,0,D,D);
    clean.translate(D/2,D/2);clean.rotate(angle);clean.scale(game.index%2?-1:1,1);
    // В изображении есть прозрачное поле. Подгоняем видимый диск под игровую область.
    clean.drawImage(source,26,26,1194,1194,-D/2,-D/2,D,D);
    clean.restore();
    const base=clean.getImageData(0,0,D,D), dust=cover.createImageData(D,D);
    const a=base.data,b=dust.data;
    for(let i=0,k=0;i<a.length;i+=4,k++){
      const x=(k%D+.5)*2/D-1,y=(Math.floor(k/D)+.5)*2/D-1;
      const d=Math.sqrt(x*x+y*y);
      if(d>1.003)continue;
      const lum=(a[i]*.26+a[i+1]*.55+a[i+2]*.19)/255;
      const fog=(noise[i]-126)/74;
      const grain=(random()-.5)*.11;
      const t=clamp(.65+(lum-.86)*1.95-d*d*.15-.068*(x+y)+fog*.43+grain);
      const rim=clamp((d-.93+fog*.018)*14.2);
      const pale=clamp((t-.85)*1.9);
      const coat=1-Math.max(.045+pale*.48,rim**2*.96);
      for(let c=0;c<3;c++){
        if(paint) a[i+c]=mix(paint[0][c],paint[1][c],clamp((lum-.51)*2.12));
        b[i+c]=mix(a[i+c],mix(shadow[c],light[c],t),coat);
      }
      b[i+3]=255;
    }
    if(paint) clean.putImageData(base,0,0);
    cover.putImageData(dust,0,0);
    // Золотые пылинки и небольшие блики исчезают вместе со слоем пыли.
    for(let i=0;i<3200;i++){
      const x=random()*D, y=random()*D;
      if(Math.hypot(x-D/2,y-D/2)>.492*D)continue;
      const r=random()**5*3.1+.6;
      cover.globalAlpha=.12+random()*.53;
      cover.fillStyle=random()<.38?'#393064':random()<.58?'#fff5cd':'#fcdd99';
      cover.beginPath();cover.arc(x,y,r,0,Math.PI*2);cover.fill();
    }
    cover.globalAlpha=1;
    for(const [x,y,r] of [[.28,.26,11],[.6,.18,7],[.79,.39,10],[.4,.51,8],[.16,.62,8],[.57,.79,11],[.86,.6,6],[.51,.35,5],[.32,.81,4]]){
      glint(cover,x*D,y*D,r,'#fff2bc');
    }
    if(!thumbs[game.index]){
      const preview=buffer(110);preview.drawImage(clean.canvas,0,0,110,110);
      thumbs[game.index]=preview.canvas.toDataURL('image/webp',.9);
    }
  }
  function drawMask(){
    const canvas=dusty.canvas;
    if(!field.left){canvas.style.opacity=0;return;}
    const [left,top,right,bottom]=dirtyBox || [0,0,N,N];
    dirtyBox=null;
    for(let j=top;j<bottom;j++){
      for(let i=j*N+left;i<j*N+right;i++)pixels.data[4*i+3]=field.bytes[i];
    }
    mask.putImageData(pixels,0,0,left,top,right-left,bottom-top);
    const x=Math.floor(left*D/N),y=Math.floor(top*D/N);
    const w=Math.ceil(right*D/N)-x,h=Math.ceil(bottom*D/N)-y;
    dusty.save();
    dusty.beginPath();dusty.rect(x,y,w,h);dusty.clip();
    dusty.clearRect(x,y,w,h);
    dusty.drawImage(cover.canvas,x,y,w,h,x,y,w,h);
    dusty.globalCompositeOperation='destination-in';
    dusty.drawImage(mask.canvas,0,0,D,D);
    dusty.restore();
    canvas.style.opacity=1;
  }
  function glint(ctx,x,y,r,tint){
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    ctx.fillStyle=tint;ctx.shadowColor=tint;ctx.shadowBlur=Math.min(18,r*1.6);
    ctx.beginPath();ctx.moveTo(0,-1.25);
    for(let i=0;i<4;i++){ctx.quadraticCurveTo(.12,-.12,1.25,0);ctx.rotate(Math.PI/2);}
    ctx.fill();ctx.restore();
  }
  function sky(){
    const r=randomFrom(47);
    const list=[[9,21,15],[31,39,19],[68,29,25],[74,47,10],[27,64,17],[16,52,10],[62,76,15],[85,57,19],[38,14,9],[64,9,10],[48,84,11],[6,42,8]];
    for(let i=0;i<40;i++)list.push([r()*99,r()*95,4+r()*8]);
    for(const [x,y,size] of list){
      const s=document.createElement('i');
      s.style.cssText='left:'+x+'%;top:'+y+'%;--size:'+size+'px;--c:'+(r()>.5?'#ffde98':'#d5e6ff')+';--speed:'+(2+3*r())+'s;--delay:-'+(4*r())+'s';
      el('lights').append(s);
    }
  }
  function refreshRect(){
    const ratio=Math.min(window.devicePixelRatio || 1,2);
    const w=el('world').clientWidth,h=el('world').clientHeight;
    effects.canvas.width=w*ratio;effects.canvas.height=h*ratio;
    effects.canvas.style.width=w+'px';effects.canvas.style.height=h+'px';
    effects.setTransform(ratio,0,0,ratio,0,0);
    rect=surface.getBoundingClientRect();
  }
  // Негромкий синтезатор, который включается только по желанию игрока.
  let ac, volume, phrase=0;
  const scale=[293.665,329.628,369.994,440,493.883,587.33,659.255,739.99];
  function note(hz,delay=.01,length=.95,level=.054,attack=.025){
    if(!game.audio || !ac || document.hidden)return;
    const t=ac.currentTime+delay, osc=ac.createOscillator(), amp=ac.createGain();
    osc.frequency.value=hz;osc.type='sine';osc.connect(amp);amp.connect(volume);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.linearRampToValueAtTime(level,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.start(t);osc.stop(t+length+.02);
  }
  function music(){
    if(!game.audio || !ac || ac.state!=='running' || document.hidden)return;
    const root=[0,3,2,1,0,4][phrase++%6];
    note(scale[root]/2,0,7,.077,1.3);
    note(scale[(root+3)%8]/2,.75,6,.037,1.2);
    note(scale[(root+5)%8],2,5,.021,.45);
  }
  function startAudio(){
    if(!game.audio)return;
    try{
      if(!ac){
        ac=new (window.AudioContext||window.webkitAudioContext)();
        volume=ac.createGain();volume.connect(ac.destination);volume.gain.value=game.volume/100;
        setInterval(music,4900);
      }
      if(ac.state!=='running') ac.resume().then(()=>{if(!phrase)music();});
      else if(!phrase)music();
    }catch{game.audio=false;controls();notify('Звук недоступен в этом браузере');}
  }
  function toggleAudio(){
    game.audio=!game.audio;
    if(game.audio){startAudio();note(scale[1]);note(scale[4],.17);}
    else if(ac){ac.suspend();}
    controls();changed=true;store();
  }
  function chime(won=false){
    (won ? [0,2,3,5,7] : [2,3,5]).forEach((n,i)=>note(scale[n],i*.165,2,.075));
  }
  function controls(){
    const a=el('audio');
    a.setAttribute('aria-pressed',String(game.audio));
    a.setAttribute('aria-label',game.audio?'Выключить звук':'Включить звук');
    a.innerHTML=icon(game.audio?'sound':'mute','line');
    document.body.classList.toggle('reduce',game.reduce);
  }
  function point(p){return {x:rect.left+p.x*rect.width,y:rect.top+p.y*rect.height};}
  function burst(pos,count,win=false){
    if(game.reduce)return;
    for(let i=0;i<count && particles.length<(win?116:54);i++){
      const angle=Math.random()*Math.PI*2;
      const speed=(.04+Math.random()*.15)*rect.width*(win?2.45:1);
      const ttl=(win?1.15:.45)+Math.random()*.47;
      const sparkle=Math.random()<.39;
      particles.push({x:pos.x,y:pos.y,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed-34,
        life:ttl,max:ttl,r:(1.3+Math.random()*(sparkle?4:2.1))*(win?1.5:1),
        color:sparkle?'#fff2b0':Math.random()>.45?'#d7c8ff':'#fff9ec',sparkle});
    }
    animate();
  }
  function floatText(pos,label){
    if(game.reduce)return;
    particles.push({x:pos.x,y:pos.y-19,dx:0,dy:-44,life:.95,max:.95,label});
    animate();
  }
  function helperPulse(pos,r){
    if(game.reduce)return;
    particles.push({x:pos.x,y:pos.y,r,dx:0,dy:0,life:.82,max:.82,pulse:true});
    animate();
  }
  const sparkleSprite=buffer(54);
  glint(sparkleSprite,27,27,11,'#fff2b0');
  let previousTime=0;
  function animate(){
    if(!frameId && !document.hidden)frameId=requestAnimationFrame(tick);
  }
  function tick(time){
    frameId=0;
    const dt=Math.min(.48,(time-previousTime)/1000);
    previousTime=time;
    if(needDraw){drawMask();needDraw=false;}
    if(downKey && time-lastPress>90 && !panel.open && !slot().done){
      const samples=Number.isFinite(lastPress)?Math.min(6,Math.floor((time-lastPress)/90)):1;
      lastPress=time;
      for(let j=0;j<samples && !slot().done;j++){
        const pos=field.spot();sweep(pos,pos,Lunar.radius(game),true);
      }
    }
    if(!game.reduce || particles.length)effects.clearRect(0,0,effects.canvas.width,effects.canvas.height);
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      p.life-=dt;
      if(p.life<=0 || game.reduce){particles.splice(i,1);continue;}
      p.x+=dt*p.dx;p.y+=dt*p.dy;
      const k=p.life/p.max;
      effects.globalAlpha=clamp(k*1.6);
      if(p.pulse){
        effects.strokeStyle='#ffecac';effects.lineWidth=1.5;
        effects.beginPath();effects.arc(p.x,p.y,(1.4-k*.6)*p.r,0,Math.PI*2);effects.stroke();
      }else if(p.label){
        effects.font='700 21px Nunito, sans-serif';effects.textAlign='center';
        effects.strokeStyle='#5e4073';effects.lineWidth=4;effects.lineJoin='round';
        effects.strokeText(p.label,p.x,p.y);effects.fillStyle='#ffed9f';effects.fillText(p.label,p.x,p.y);
      }else{
        p.dy+=dt*35;
        if(p.sparkle){const size=p.r*k*5;effects.drawImage(sparkleSprite.canvas,p.x-size/2,p.y-size/2,size,size);}
        else{effects.fillStyle=p.color;effects.beginPath();effects.arc(p.x,p.y,p.r*k,0,Math.PI*2);effects.fill();}
      }
    }
    effects.globalAlpha=1;
    if(particles.length || needDraw || downKey)animate();
  }
  function notify(html){
    clearTimeout(toastTimer);
    const toast=el('toast');
    toast.removeAttribute('aria-hidden');toast.innerHTML=html;toast.classList.add('show');
    toastTimer=setTimeout(()=>{toast.classList.remove('show');toast.setAttribute('aria-hidden','true');},2100);
  }
  function wallet(){
    el('cash').textContent=game.stars.toLocaleString('ru-RU');
    $('.balance').classList.toggle('large',game.stars>=1000);
    $('[data-panel=shop]').classList.toggle('ready',game.ranks.some((r,i)=>Lunar.price(game,i)<=game.stars));
    $('[data-panel=book]').classList.toggle('ready',game.slots.some(s=>s.found&&!s.seen));
  }
  function progress(){
    const p=field.percent;
    el('fill').style.width=field.progress*100+'%';
    el('percent').textContent=p+'%';
    $('.progress').setAttribute('aria-valuenow',p);
    globe.style.setProperty('--shine',field.progress);
    el('next').hidden=!slot().done;el('hint').hidden=slot().done;
    el('next').textContent=Lunar.more(slot())?'Следующий участок':game.index===Lunar.LAST?'Ещё один круг':'Следующая луна';
    const title=slot().done?'Луна сияет!':field.progress===0?'Проведи по Луне, чтобы убрать пыль':
      p>=90?'Ещё несколько движений…':
      !slot().found?'Очисти 50%, чтобы найти сувенир':
      game.ranks[2] && game.helper?'Люми помогает тебе с уборкой':'За чистую луну ещё 25 звёзд';
    if($('#hint span').textContent!==title){
      el('hint').innerHTML=icon(field.progress===0?'hand':'glint')+'<span>'+title+'</span>';
    }
    wallet();
  }
  function loadWorld(){
    active=null;downKey=false;particles.length=0;unpaid=0;hasMoved=false;
    el('toast').classList.remove('show');
    el('number').textContent='Луна '+(game.index+1)+' · Участок '+(Lunar.sector(slot())+1)+'/6';
    el('name').textContent=worlds[game.index][0];
    try{field=new Lunar.Field(slot());}
    catch{slot().dust='';field=new Lunar.Field(slot());notify('Пыль на этой луне восстановлена');}
    hasMoved=field.progress>0;
    cursor.style.display='none';
    dirtyBox=null;makeMoon();drawMask();progress();refreshRect();
    loaded=true;lastHelper=performance.now();animate();
  }
  function go(index){
    store();
    if(Lunar.travel(game,index)){
      loadWorld();changed=true;store();note(scale[2]);note(scale[5],.15);
    }
  }
  function sweep(start,end,r,helper=false){
    if(!loaded || slot().done || panel.open)return;
    const before=field.percent;
    const removed=field.stroke(start,end,r);
    if(!removed)return;
    invalidate(start,end,r);hasMoved=true;changed=true;maskDirty=true;
    const reward=Lunar.award(game,field,before);
    const now=performance.now(), pos=point(end);
    unpaid+=reward.earned;
    if(helper){helperPulse(pos,r*rect.width);}
    if(now-lastStar>850 && unpaid>0 && !reward.won){
      floatText(pos,'+'+unpaid+' ★');unpaid=0;lastStar=now;
      $('.balance').classList.add('pop');
      setTimeout(()=>$('.balance').classList.remove('pop'),350);
    }
    if(now-notesTimer>480 && !reward.won && !reward.found && !helper){
      note(scale[Math.floor(field.progress*30)%8],.005,1.6,.049);notesTimer=now;
    }
    if(reward.found){
      const gift=souvenirs[game.index];notify(gift[2]+'Найден сувенир «'+gift[0]+'»');
      chime();burst(pos,20);
    }
    if(reward.won){
      active=null;downKey=false;cursor.style.display='none';
      for(let i=0;i<16;i++){
        const angle=i*Math.PI/8;
        burst(point({x:.5+Math.cos(angle)*.46,y:.5+Math.sin(angle)*.46}),6,true);
      }
      notify(icon('star')+(Lunar.more(slot())?'Участок очищен!':'Луна сияет! Бонус +25'));chime(true);store();
    }else if(!helper || Math.random()<.7)burst(pos,helper?9:4);
    if(before!==field.percent || before===0)progress();needDraw=true;animate();
  }
  function coords(event){
    return {x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height};
  }
  function moveCursor(p){
    if(slot().done)return;
    cursor.style.display='block';
    cursor.style.width=cursor.style.height=Lunar.radius(game)*200+'%';
    cursor.style.left=p.x*100+'%';cursor.style.top=p.y*100+'%';
  }
  surface.addEventListener('pointerdown',e=>{
    if(!loaded || slot().done || active!==null || e.button!==0)return;
    e.preventDefault();startAudio();rect=surface.getBoundingClientRect();
    surface.setPointerCapture(e.pointerId);active=e.pointerId;prev=coords(e);
    moveCursor(prev);sweep(prev,prev,Lunar.radius(game));
  });
  surface.addEventListener('pointermove',e=>{
    if(!loaded || slot().done || panel.open)return;
    const p=coords(e);
    if(active===null && e.pointerType==='mouse')moveCursor(p);
    if(active!==e.pointerId)return;
    moveCursor(p);sweep(prev,p,Lunar.radius(game));prev=p;
  });
  function stop(){
    if(active!==null && surface.hasPointerCapture(active))surface.releasePointerCapture(active);
    active=null;downKey=false;cursor.style.display='none';store();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    surface.addEventListener(name,e=>{if(active===e.pointerId)stop();});
  }
  surface.addEventListener('pointerleave',()=>{if(active===null)cursor.style.display='none';});
  surface.addEventListener('contextmenu',e=>e.preventDefault());
  surface.addEventListener('keydown',e=>{
    if(!['Space','Enter'].includes(e.code) || !loaded || slot().done)return;
    e.preventDefault();
    if(!e.repeat){startAudio();downKey=true;lastPress=-Infinity;animate();}
  });
  surface.addEventListener('keyup',stop);surface.addEventListener('blur',stop);
  el('next').onclick=()=>go(Lunar.next(game));
  el('audio').onclick=toggleAudio;

  // Помощник работает только во время игры. Ждёт первого взмаха на новой луне.
  setInterval(()=>{
    if(!loaded || panel.open || document.hidden || slot().done || !hasMoved)return;
    const now=performance.now(),level=game.ranks[2];
    if(level && game.helper && now-lastHelper>2600-275*level){
      lastHelper=now;
      const p=field.spot();sweep(p,p,.052+.009*level,true);
      if(!game.reduce)el('lumi').animate([{transform:'translate(0)'},{transform:'translate(-12%,-8%) rotate(-12deg)'},{transform:'translate(0)'}],{duration:900});
    }
    if(field.percent>=90 && now-lastSpot>3500 && !game.reduce){
      lastSpot=now;helperPulse(point(field.spot()),.035*rect.width);
    }
  },170);
  setInterval(store,1300);
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stop();if(ac)ac.suspend();}
    else if(loaded){if(game.audio && ac)ac.resume();animate();}
  });
  const pages={shop:['Улучшения','up'],book:['Коллекция','book'],map:['Карта лун','map'],settings:['Настройки','settings']};
  const paintbrush=gem('<g transform="rotate(32 24 24)"><rect x="20" y="1" width="8" height="25" rx="4" fill="url(#sun)" stroke="#ffe8be"/><path d="M16 21Q8 31 11 43Q24 47 37 43Q38 30 32 21Z" fill="url(#grape)" stroke="#e5deff"/><path d="M17 42 19 29M24 43V31M30 43 29 32" stroke="#ab84e8" stroke-linecap="round" stroke-width="2"/><rect x="14" y="18" width="20" height="9" rx="4" fill="url(#ice)"/></g>');
  let page='',selected=0;
  function shop(){
    const rank=game.ranks;
    const items=[
      [paintbrush,'Широкая щётка','Ширина следа '+(Lunar.radius(game)*200).toFixed(1).replace('.',',')+'% от диаметра'],
      [icon('star'),'Звёздный магнит','Бонус к сбору звёзд +'+Lunar.bonus(game)+'%'],
      ['<img src="lumi.webp" alt="">','Помощник Люми',rank[2] ? 'Сметает пыль каждые '+((2600-275*rank[2])/1000).toFixed(1).replace('.',',')+' с' : 'Сам убирает пыль после первого взмаха']
    ];
    const costs=rank.map((r,i)=>Lunar.price(game,i));
    const cheapest=Math.min(...costs.filter(Number.isFinite));
    return '<div class="description">Твои звёзды <span class="cost">'+icon('star')+game.stars.toLocaleString('ru-RU')+'</span></div>'+
      items.map(([art,title,sub],i)=>{
        const can=game.stars>=costs[i];
        const steps='<div class="steps" aria-label="Уровень '+rank[i]+' из 5">'+Array.from({length:5},(_,k)=>'<i class="'+(k<rank[i]?'active':'')+'"></i>').join('')+'</div>';
        return '<div class="row"><div class="shopIcon">'+art+'</div><div class="rowText"><strong>'+title+'</strong><small>'+sub+'</small>'+steps+'</div>'+
        '<button class="cost '+(can?'buy':'')+'" data-buy="'+i+'" '+(can?'':'disabled')+' aria-label="'+title+(costs[i]?', цена '+costs[i]+' звёзд':' полностью улучшено')+'">'+
        (costs[i]?icon('star')+costs[i]:'Макс.')+'</button></div>';
      }).join('')+'<p class="note">'+(cheapest===Infinity?'Все улучшения открыты. Можно просто наслаждаться игрой.':
        cheapest>game.stars?'До ближайшего улучшения осталось собрать ещё '+(cheapest-game.stars)+' ★.':'Нажми на цену, чтобы купить улучшение. Оно действует на всех лунах.')+'</p>';
  }
  function map(){
    return '<p>На карте восемь лун. Очисти одну, чтобы открыть следующую.</p><div class="cards">'+
    worlds.map((world,i)=>{
      const s=game.slots[i],locked=i>game.unlocked;
      const title=locked?'Закрыто':i===game.index?'Здесь':s.done?(Lunar.more(s)?'Дальше':'Заново'):s.dust?'Продолжить':'Начать';
      const img=thumbs[i]||'moon.webp';
      const style=thumbs[i]?'':'filter:hue-rotate('+[0,155,296,104,224,340,185,249][i]+'deg)';
      return '<button class="card '+(game.index===i?'here':'')+'" aria-label="'+world[0]+'. '+title+'" data-go="'+i+'" '+(locked||game.index===i?'disabled':'')+'>'+
        (locked?icon('lock','line'):'<img src="'+img+'" style="border-radius:50%;'+style+'" alt="">')+'<small>'+(locked?'Луна '+(i+1):(i+1)+' · '+(s.done && i!==game.index?'✓':i===game.index?'Здесь':s.dust?new Lunar.Field(s).percent+'%':'0%'))+'</small></button>';
    }).join('')+'</div><div class="artInfo">'+icon('logo')+'<p><strong>'+worlds[game.index][0]+'</strong><small>Лун очищено за всё время — '+game.slots.reduce((a,b)=>a+b.cleared,0)+'.</small></p></div>'+
    '<p class="note">Выбери открытую луну на карте. На пройденных лунах можно играть заново. Незаконченные сохраняют прогресс.</p>';
  }
  function book(){
    const count=game.slots.filter(s=>s.found).length;
    const item=souvenirs[selected], s=game.slots[selected];
    return '<p>Сувениры с лун · '+count+' из 8</p><div class="cards">'+
    souvenirs.map(([name,,art],i)=>{
      const found=game.slots[i].found;
      return '<button class="card '+(selected===i?'selected':'')+(found && !game.slots[i].seen?' unseen':'')+'" data-item="'+i+'" aria-pressed="'+(selected===i)+'">'+(found?art:icon('lock','line'))+'<small>'+(found?name:'Луна '+(i+1))+'</small></button>';
    }).join('')+'</div><div class="artInfo">'+(s.found?item[2]:icon('logo'))+'<p><strong>'+worlds[selected][0]+'</strong><small>'+
    (s.found?item[1]:'Очисти половину этой луны, чтобы найти сувенир.')+'</small></p></div>';
  }
  function settings(){
    const toggle=(prop,label,sub)=>'<button class="row" role="switch" aria-checked="'+game[prop]+'" data-toggle="'+prop+'"><span class="rowText"><strong>'+label+'</strong><small>'+sub+'</small></span><i class="toggle"></i></button>';
    return toggle('audio','Звук','Тихая музыка и переливы звёзд')+
      '<label class="row"><span class="rowText">Громкость</span><input id="volume" type="range" min="0" max="100" step="1" value="'+game.volume+'"></label>'+
      toggle('reduce','Меньше движения','Отключить мерцание и частицы')+
      (game.ranks[2]?toggle('helper','Помощь Люми','Автоматически сметать пыль'):'')+
      '<p class="note">'+(canSave?'Игра сохраняется в этом браузере автоматически.':'Сохранение недоступно. Разреши хранение данных в браузере.')+' Можно водить пальцем или мышью. С клавиатуры выбери луну клавишей Tab и удерживай пробел. <a style="color:#94f9fa" href="./">Вернуться в 3D</a></p>';
  }
  function renderPanel(){
    const [label,id]=pages[page];
    el('heading').innerHTML=icon(id,page==='settings'?'line':'')+label;
    el('content').innerHTML=({shop,book,map,settings})[page]();
  }
  function openPanel(id){
    if(!loaded)return;
    stop();page=id;
    if(id==='book'){
      const index=game.slots.findIndex(s=>s.found && !s.seen);
      selected=index<0?game.index:index;
      for(const s of game.slots)if(s.found)s.seen=true;
      changed=true;wallet();store();
    }
    renderPanel();panel.showModal();panel.scrollTop=0;
  }
  document.querySelectorAll('[data-panel]').forEach(button=>button.onclick=()=>openPanel(button.dataset.panel));
  el('close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{store();lastHelper=performance.now();progress();});
  panel.addEventListener('click',e=>{
    if(e.target===panel){
      const b=panel.getBoundingClientRect();
      if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)panel.close();
      return;
    }
    const button=e.target.closest('button');
    if(!button || button.disabled)return;
    const d=button.dataset;
    if(d.buy!==undefined && Lunar.tryBuy(game,+d.buy)){
      changed=true;store();wallet();note(scale[2]);note(scale[5],.17);renderPanel();
    }else if(d.go!==undefined){
      panel.close();go(+d.go);return;
    }else if(d.item!==undefined){
      selected=+d.item;renderPanel();
      if(game.slots[selected].found)note(scale[selected]);
    }else if(d.toggle){
      if(d.toggle==='audio')toggleAudio();
      else{game[d.toggle]=!game[d.toggle];changed=true;controls();store();}
      renderPanel();
    }
    const attr=Object.keys(d)[0];
    if(attr)panel.querySelector('[data-'+attr+'="'+d[attr]+'"]')?.focus({preventScroll:true});
  });
  panel.addEventListener('input',e=>{
    if(e.target.id!=='volume')return;
    game.volume=Number(e.target.value);changed=true;
    if(ac)volume.gain.setTargetAtTime(game.volume/100,ac.currentTime,.03);
  });
  panel.addEventListener('change',()=>{store();note(scale[4]);});
  new ResizeObserver(refreshRect).observe(surface);
  new ResizeObserver(refreshRect).observe(el('world'));
  sky();controls();refreshRect();
  source.onload=()=>{loadWorld();if(!canSave)notify('Игра не сохранится в этом браузере');};
  source.onerror=()=>{el('hint').textContent='Луна не загрузилась. Обнови страницу.';};
  source.src='moon.webp';
})();
