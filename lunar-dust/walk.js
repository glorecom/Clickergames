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
  let visit=null;
  const slot=()=>visit?.slot||Lunar.at(game);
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
  function controls(){document.body.classList.toggle('reduce',game.reduce);lastFx=-1;}
  const panel=el('panel'),surface=el('view'),thumbs=[];
  const view=new MoonView(surface,el('sky')), fx=el('particles').getContext('2d');
  try{view.low=localStorage.getItem('lunar-lite')==='1';}catch{}
  document.body.classList.toggle('low',view.low);
  const radius=Scene.DUST, size=Lunar.SIZE, pi=Math.PI;
  const keys=new Set(),motion={x:0,z:0},joystick={x:0,z:0};
  const maskCanvas=document.createElement('canvas'),mc=maskCanvas.getContext('2d');
  maskCanvas.width=maskCanvas.height=size;
  const maskImage=mc.createImageData(size,size);
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const eye={x:0,z:0,y:0,yaw:0,pitch:.115};
  let scene,stickID=null,look=null,auto=null,active=false,helperPos=null;
  let lastMeter=-1,swaying=false,previous=0,lastPaint=-1e4,lastTool=0,lastHelper=0,lastNote=0,lastFx=0,lastTip=0,lastMap=0,step=0;
  let redraw=true,settled=false,dirtyMap=true,localWarned=false;
  let noticeTimer=0,reminded=false;
  let toolTip={x:0,y:0}, lastClean=0,travelled=0,turn=0;
  const toWorld=p=>({x:(p.x-.5)*2*radius,z:(p.y-.5)*2*radius});
  let actor=null,actorKey='',lastOtherTool=0;
  const crew=Crew.create({
    pose:()=>({...eye,active,rank:game.ranks[0]}),
    world:()=>({field,level:game.index,sector:Lunar.sector(slot())}),
    toast:msg=>notify(msg),redraw:()=>redraw=true,
    update:()=>{if(crew.other)hideHint();if(panel.open&&page==='crew')renderPanel();},
    close:()=>panel.close(),
    face:friend=>{
      eye.yaw=Math.atan2(friend.x-eye.x,friend.z-eye.z);
      eye.pitch=.15;redraw=true;hideHint();panel.close();
    },
    leave:host=>{
      redraw=true;
      if(!host&&visit){stop();visit=null;loadWorld();}
      progress();
    },
    guest:(b,shared,first,old,mate)=>{
      if(first){
        stop();
        visit={index:b.level,slot:{sector:b.sector,done:!shared.left}};
        loadWorld(shared);
        // Spawn facing one another, even near the edge of the playable circle.
        let a=mate.yaw;
        if(Math.hypot(mate.x+3.45*Math.sin(a),mate.z+3.45*Math.cos(a))>9.6)a=Math.atan2(-mate.x,-mate.z);
        eye.x=mate.x+3.45*Math.sin(a);eye.z=mate.z+3.45*Math.cos(a);
        eye.y=scene.height(eye.x,eye.z)+1.57;eye.yaw=a+Math.PI;eye.pitch=.155;
      }else{
        const gain=Math.max(0,shared.percent-old);
        if(gain){game.stars+=gain;changed=true;}
        if(!shared.left&&!visit.slot.done){
          visit.slot.done=true;switchSuction(false);notify('Участок очищен! Ждём ведущего.');chime(true);
        }
      }
      dirtyMap=redraw=view.maskChanged=true;
      if(active)lastClean=performance.now();
      progress();
    }
  });
  const cloudUI=LunarCloud({
    read:()=>{flush();return JSON.stringify(game);},
    apply:data=>{if(crew.active)crew.leave();stop();game=data;
      if(ac){volume.gain.setTargetAtTime(game.volume/100,ac.currentTime,.03);if(!game.audio)ac.suspend();}
      controls();loadWorld();changed=true;store(false);},
    update:()=>{if(panel.open&&page==='cloud')renderPanel();},
    toast:msg=>notify(msg)
  });
  function flush(){
    if(visit||!maskDirty||!field)return;
    slot().dust=field.left===0||!field.progress?'':Lunar.pack(field.bytes);maskDirty=false;
  }
  function store(sync=true){
    if(!changed||!loaded)return;
    flush();
    try{localStorage.setItem(KEY,JSON.stringify(game));changed=false;canSave=true;}
    catch{if(!localWarned){notify('Браузер заблокировал сохранение');localWarned=true;}canSave=false;}
    if(sync)cloudUI.modified();
  }
  function notify(html){
    clearTimeout(noticeTimer);
    const n=el('notice');n.innerHTML=html;n.classList.add('show');
    noticeTimer=setTimeout(()=>{n.classList.remove('show');n.textContent='';},2500);
  }
  function wallet(){
    el('cash').textContent=game.stars.toLocaleString('ru-RU');
    $('[data-panel=shop]').classList.toggle('ready',game.ranks.some((r,i)=>Lunar.price(game,i)<=game.stars));
    $('[data-panel=book]').classList.toggle('ready',game.slots.some(s=>s.found&&!s.seen));
  }
  function progress(){
    lastMeter=Math.floor(field.progress*1000);
    const pct=lastMeter/10;
    el('percent').textContent=pct.toLocaleString('ru-RU')+'%';el('fill').style.width=pct+'%';
    el('next').hidden=!!visit||!slot().done;
    el('next').textContent=Lunar.more(slot())?'Следующий участок':game.index===Lunar.LAST?'Ещё один круг':'Следующая луна';
    el('suck').hidden=slot().done;wallet();
    if(slot().done||crew.other)hideHint();
  }
  function resetEye(){
    Object.assign(eye,{x:0,z:-6.45,yaw:0,pitch:.115});
    eye.y=scene.height(eye.x,eye.z)+1.57;
    motion.x=motion.z=0;auto=null;redraw=true;
  }
  function loadWorld(shared=null){
    loaded=false;reminded=false;travelled=0;
    const i=visit?.index??game.index,s=slot(),sector=Lunar.sector(s);
    if(scene?.key!==i*10+sector){scene=Scene.landscape(i,sector);scene.key=i*10+sector;}
    actorKey='';
    try{field=shared||new Lunar.Field(s);}catch{s.dust='';field=new Lunar.Field(s);notify('Не удалось восстановить слой пыли');}
    view.setScene(scene,field);
    const pos=s.walk;
    resetEye();
    if(Array.isArray(pos)&&pos.length===4&&pos.every(Number.isFinite)&&Math.hypot(pos[0],pos[1])<=10.01){
      [eye.x,eye.z,eye.yaw,eye.pitch]=pos;
      eye.y=scene.height(eye.x,eye.z)+1.57;
    }
    el('level').textContent='Луна '+(i+1)+' · Участок '+(sector+1)+' / '+Lunar.SECTORS;
    el('name').textContent=worlds[i][0];
    $('.planet img').style.filter='hue-rotate('+[0,155,296,104,224,340,185,249][i]+'deg)';
    loaded=true;maskDirty=false;dirtyMap=true;lastHelper=performance.now();helperPos=null;
    progress();resize();
  }
  function go(index){
    if(visit)return;
    stop();
    if(!Lunar.travel(game,index))return;
    if(!slot().dust)delete slot().walk;
    el('notice').classList.remove('show');
    loadWorld();changed=true;store();note(scale[2]);note(scale[5],.15);
  }
  function resize(){
    view.resize();fx.canvas.width=view.w;fx.canvas.height=view.h;
    const box=el('tool').getBoundingClientRect();
    toolTip={x:(box.left+box.width*.14)*view.dpi,y:(box.top+box.height*.15)*view.dpi};
    redraw=true;settled=false;
  }
  // The purple cells are shared with the 2D edition. North is up on the map.
  function mapTexture(){
    const a=maskImage.data;
    for(let i=0;i<field.bytes.length;i++){
      const d=field.bytes[i]/255,p=i*4;
      a[p]=28+114*d;a[p+1]=57+42*d;a[p+2]=77+143*d;a[p+3]=255;
    }
    mc.putImageData(maskImage,0,0);dirtyMap=false;
  }
  function drawMap(canvas){
    if(dirtyMap)mapTexture();
    const cx=canvas.getContext('2d'),D=canvas.width,center=D/2,s=D/22,dy=center-eye.z*s,dx=center+eye.x*s;
    cx.save();cx.fillStyle='#13243c';cx.fillRect(0,0,D,D);
    cx.save();cx.translate(center,center);cx.scale(1,-1);cx.drawImage(maskCanvas,-radius*s,-radius*s,2*radius*s,2*radius*s);cx.restore();
    cx.lineWidth=D*.004;cx.strokeStyle='#e2ffff70';cx.setLineDash([D*.016,D*.014]);cx.beginPath();cx.arc(center,center,radius*s,0,2*pi);cx.stroke();cx.setLineDash([]);
    for(let i=0;i<8;i++){
      const a=i*pi/4;
      cx.beginPath();cx.arc(center+Math.sin(a)*s*10.1,center+Math.cos(a)*s*10.1,D*.009,0,pi*2);cx.fillStyle='#ffdc93';cx.fill();
    }
    cx.fillStyle='#fff';cx.font='700 '+(D*.102)+'px Nunito,sans-serif';cx.textAlign='center';cx.fillText('С',center,D*.09);
    if(auto){cx.beginPath();cx.arc(center+auto.x*s,center-auto.z*s,D*.024,0,2*pi);cx.fillStyle='#ffdd8e';cx.fill()}
    if(crew.other){
      const p=crew.other;
      cx.beginPath();cx.arc(center+p.x*s,center-p.z*s,D*.036,0,2*pi);
      cx.fillStyle='#ffcf70';cx.strokeStyle='#442333';cx.lineWidth=D*.012;cx.fill();cx.stroke();
    }
    cx.translate(dx,dy);cx.rotate(eye.yaw);
    const grad=cx.createRadialGradient(0,0,0,0,0,5*s);grad.addColorStop(0,'#83fff890');grad.addColorStop(1,'#83fff800');
    cx.fillStyle=grad;cx.beginPath();cx.moveTo(0,0);cx.arc(0,0,5*s,-2.16,-.98);cx.closePath();cx.fill();
    cx.lineJoin='round';cx.strokeStyle='#0a2238';cx.lineWidth=D*.023;cx.fillStyle='#a1fff3';
    cx.beginPath();cx.moveTo(0,-D*.087);cx.lineTo(D*.055,D*.053);cx.lineTo(0,D*.024);cx.lineTo(-D*.055,D*.053);cx.closePath();cx.stroke();cx.fill();cx.restore();
  }
  function radar(){
    return '<canvas id="bigMap" width="460" height="460"></canvas><p class="center">Фиолетовым отмечена пыль. Нажми на участок карты, и ты пойдёшь туда.'+(crew.other?' Золотая точка — напарник.':'')+'</p><div class="form"><button class="gold" data-guide>К ближайшей пыли</button></div>';
  }
  function walkTo(x,z){
    const len=Math.max(1,Math.hypot(x,z)/9.65);
    auto={x:x/len,z:z/len};hideHint();startAudio();
  }
  function nearest(){
    if(slot().done)return;
    let dist=Infinity,target;
    for(let k=0;k<size*size;k+=2)if(field.bytes[k]>100){
      const p=toWorld({x:(k%size+.5)/size,y:((k/size|0)+.5)/size});
      const d=(p.x-eye.x)**2+(p.z-eye.z)**2;
      if(d<dist){dist=d;target=p;}
    }
    if(!target)target=toWorld(field.spot());
    walkTo(target.x,target.z);switchSuction(true);
  }
  panel.addEventListener('click',e=>{
    if(e.target.id==='bigMap'){
      const box=e.target.getBoundingClientRect();
      panel.close();walkTo(((e.clientX-box.left)/box.width-.5)*22,(.5-(e.clientY-box.top)/box.height)*22);
    }else if(e.target.hasAttribute('data-guide')){panel.close();nearest();}
  });
  function clean(time,helper,pose=eye,dt=.055){
    if(visit||slot().done)return;
    const before=field.percent;
    let removed=0;
    if(helper){
      const spot=field.spot();
      helperPos={...toWorld(spot),time,yaw:0,pitch:0};
      removed=Lunar.vacuum(field,helperPos,dt,game.ranks[2],false,true);
    }else{
      const swing=game.reduce?0:.14*Math.sin(time*.0029);
      removed=Lunar.vacuum(field,{...pose,yaw:pose.yaw+swing},dt,pose===eye?game.ranks[0]:pose.rank,!!crew.other);
    }
    if(!removed)return;
    const reward=Lunar.award(game,field,before);
    changed=maskDirty=dirtyMap=redraw=view.maskChanged=true;crew.changed();
    if(!helper&&pose===eye)lastClean=time;
    if(Math.floor(field.progress*1000)!==lastMeter)progress();
    if(reward.won){
      switchSuction(false);auto=null;chime(true);store();notify(icon('star')+(Lunar.more(slot())?'Участок очищен!':'Луна сияет! Бонус +25'));
    }else if(reward.found){
      const gift=souvenirs[game.index];notify(gift[2]+'Найден сувенир «'+gift[0]+'»');chime();
    }else if(time-lastNote>490 && !helper){
      lastNote=time;note(scale[Math.floor(field.progress*30)%8],.005,1.3,.044);
    }
  }
  function hideHint(){el('intro').hidden=true;}
  function switchSuction(to){
    active=to&&!slot().done;
    el('suck').setAttribute('aria-pressed',String(active));el('suck').setAttribute('aria-label',active?'Выключить пылесос':'Включить пылесос');
    el('suckText').textContent=active?'Стоп':'Уборка';
    document.body.classList.toggle('on',active);
    if(active){hideHint();startAudio();lastTool=performance.now()-55;note(330,.02,.47,.06);}
    lastFx=-Infinity;
  }
  function stop(){
    switchSuction(false);keys.clear();releaseStick();
    look=auto=null;motion.x=motion.z=0;store();
  }
  function releaseStick(){stickID=null;joystick.x=joystick.z=0;el('knob').style.transform='none';}
  function stickMove(e){
    if(e.pointerId!==stickID)return;
    const rect=el('stick').getBoundingClientRect(),R=rect.width*.31;
    const x=e.clientX-rect.left-rect.width*.5,y=e.clientY-rect.top-rect.height*.5;
    const d=Math.max(R,Math.hypot(x,y));
    joystick.x=x/d;joystick.z=-y/d;auto=null;
    el('knob').style.transform='translate('+x*R/d+'px,'+y*R/d+'px)';
  }
  el('stick').onpointerdown=e=>{
    if(stickID!==null)return;
    stickID=e.pointerId;e.target.closest('#stick').setPointerCapture(e.pointerId);stickMove(e);startAudio();hideHint();
  };
  el('stick').onpointermove=stickMove;
  for(const name of ['pointerup','lostpointercapture','pointercancel'])el('stick').addEventListener(name,e=>{if(e.pointerId===stickID)releaseStick();});
  surface.onpointerdown=e=>{
    if(look||panel.open||e.button!==0)return;
    surface.setPointerCapture(e.pointerId);startAudio();
    look={id:e.pointerId,x:e.clientX,y:e.clientY,d:0};
  };
  surface.onpointermove=e=>{
    if(!look||look.id!==e.pointerId)return;
    const dx=e.clientX-look.x,dy=e.clientY-look.y;
    look.x=e.clientX;look.y=e.clientY;look.d+=Math.abs(dx)+Math.abs(dy);
    const speed=(e.pointerType==='mouse'?3.25:3.7)/Math.max(360,Math.min(innerWidth,850));
    eye.yaw+=dx*speed;eye.pitch=clamp(eye.pitch+dy*speed*.67,-.39,1.21);
    turn=clamp(dx,-10,10);redraw=true;auto=null;hideHint();
  };
  surface.onpointerup=e=>{
    if(!look||look.id!==e.pointerId)return;
    if(look.d<6){
      const x=(e.clientX*view.dpi-view.w/2)/view.f,v=(view.h/2-e.clientY*view.dpi)/view.f;
      const ahead=view.cp+v*view.sp,down=view.sp-v*view.cp;
      const range=down>.1?clamp(1.57/down,.05,12):5.5;
      walkTo(eye.x+range*(x*view.cos+ahead*view.sin),eye.z+range*(ahead*view.cos-x*view.sin));
    }
    look=null;
  };
  surface.onlostpointercapture=surface.onpointercancel=()=>{look=null;};
  document.oncontextmenu=e=>{if(!panel.open)e.preventDefault();};
  window.onkeydown=e=>{
    if(panel.open)return;
    if(e.code==='Escape'){stop();return;}
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)switchSuction(!active);return;}
    if(!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;
    e.preventDefault();keys.add(e.code);auto=null;hideHint();startAudio();
  };
  window.onkeyup=e=>keys.delete(e.code);
  function drive(dt,time){
    let x=joystick.x+keys.has('KeyD')-keys.has('KeyA'),z=joystick.z+keys.has('KeyW')-keys.has('KeyS');
    const horizontal=keys.has('ArrowRight')-keys.has('ArrowLeft'),vertical=keys.has('ArrowDown')-keys.has('ArrowUp');
    if(horizontal||vertical){eye.yaw+=horizontal*dt*1.85;eye.pitch=clamp(eye.pitch+vertical*dt*1.22,-.39,1.21);redraw=true;}
    if(auto){
      const dx=auto.x-eye.x,dz=auto.z-eye.z,d=Math.hypot(dx,dz);
      if(d<.19){auto=null;motion.x=motion.z=0;}
      else{
        const da=Math.atan2(dx,dz)-eye.yaw,angle=Math.atan2(Math.sin(da),Math.cos(da));
        eye.yaw+=clamp(angle,-dt*3.1,dt*3.1);z=Math.max(0,Math.cos(angle))*Math.min(1,d*1.68);redraw=true;
      }
    }
    const s=Math.sin(eye.yaw),c=Math.cos(eye.yaw),k=2.9/Math.max(1,Math.hypot(x,z)),f=Math.min(1,dt*12);
    motion.x+=((x*c+z*s)*k-motion.x)*f;motion.z+=((z*c-x*s)*k-motion.z)*f;
    const speed=Math.hypot(motion.x,motion.z);
    if(speed>.015){
      const xx=eye.x+motion.x*dt,zz=eye.z+motion.z*dt,len=Math.max(1,Math.hypot(xx,zz)/9.95);
      eye.x=xx/len;eye.z=zz/len;
      travelled+=speed*dt;step+=speed*dt*2.7;
      redraw=true;
      if(travelled>5&&!reminded&&!active&&!slot().done){reminded=true;notify('Нажми «Уборка» или пробел');}
    }
    const target=scene.height(eye.x,eye.z)+1.57+(game.reduce?0:Math.min(1,speed)*Math.sin(step)*.028);
    if(Math.abs(eye.y-target)>.002){eye.y+=(target-eye.y)*Math.min(1,dt*13);redraw=true;}
    if(redraw&&!visit){
      const pos=[eye.x,eye.z,eye.yaw,eye.pitch].map(n=>Math.round(n*100000)/100000);
      const old=slot().walk||[0,-6.45,0,.115];
      if(pos.some((n,i)=>n!==old[i])){slot().walk=pos;changed=true;}
    }
    const sway=game.reduce?0:Math.min(1,speed)*Math.sin(step);
    turn*=1-Math.min(1,dt*11);
    if(time-lastTip>32&&(speed>.015||active||Math.abs(turn)>.01||swaying)){
      swaying=speed>.015||active||Math.abs(turn)>.01;
      lastTip=time;
      el('tool').style.transform=game.reduce?'none':'translate('+(sway*5-turn*.67)+'px,'+(sway*5+(active?2*Math.sin(time/140):0))+'px) rotate('+(sway*.65-turn*.1)+'deg)';
    }
  }
  function glow(x,y,r,color,alpha){
    const g=fx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
    fx.globalAlpha=alpha;fx.fillStyle=g;fx.fillRect(x-r,y-r,r*2,r*2);
  }
  function star(x,y,r){
    fx.beginPath();fx.moveTo(x,y-r*1.35);
    fx.quadraticCurveTo(x+r*.16,y-r*.15,x+r,y);fx.quadraticCurveTo(x+r*.16,y+r*.15,x,y+r*1.35);
    fx.quadraticCurveTo(x-r*.16,y+r*.15,x-r,y);fx.quadraticCurveTo(x-r*.16,y-r*.15,x,y-r*1.35);fx.fill();
  }
  function decorate(now){
    const t=game.reduce?0:now*.001;
    const {w,h,dpi}=view;
    fx.clearRect(0,0,w,h);fx.save();fx.globalCompositeOperation='lighter';
    for(const l of scene.lamps){
      const p=view.project(l.x,l.y,l.z);
      if(!view.visible(p))continue;
      glow(p.x,p.y,Math.min(w*.085,p.scale*l.size),l.color,.42+.09*Math.sin(t*2+l.x*3));
      if(l.spark){fx.fillStyle='#aaefff';star(p.x,p.y,6*dpi);}
    }
    let count=0;
    for(let n=0;n<scene.sparks.length;n+=view.low?3:1){
      const s=scene.sparks[n];
      if(field.bytes[(s.x*16+144|0)+(s.z*16+144|0)*size]<90)continue;
      const p=view.project(s.x,s.y+.045*Math.sin(s.phase+t*1.23),s.z);
      if(!view.visible(p))continue;
      const a=.56+.38*Math.cos(1.7*t+s.phase),r=clamp(s.s*p.scale,.6,6*dpi);
      if(s.star&&count++<68)glow(p.x,p.y,2.95*r+2.4*dpi,'#ffb849',a*.47);
      fx.fillStyle=s.star?'#ffde8a':'#ffe6b9';fx.globalAlpha=a*(s.star?.95:.64);
      if(s.star)star(p.x,p.y,r+1.25*dpi);
      else{fx.beginPath();fx.arc(p.x,p.y,r*.5,0,2*pi);fx.fill();}
    }
    if(active){
      const tip=toolTip;
      const strong=now-lastClean<350;
      glow(tip.x,tip.y,66*dpi,'#44f9ff',.63);
      if(!game.reduce){
        // Motions converge at the collection head and fade as the dust is exhausted.
        const sx=w*.5,sy=h*.61;
        const span=clamp(w*.17,65*dpi,224*dpi);
        for(let j=0;j<(strong?53:15);j++){
          const a=(t*1.29+j*.1379)%1,b=1-a;
          const bend=Math.sin(j*25.55+t*.8);
          const x=sx*b+tip.x*a+bend*span*b*b;
          const y=sy*b+tip.y*a+Math.cos(j*2.35)*h*.082*b-Math.sin(a*pi)*h*.07;
          fx.globalAlpha=Math.sin(a*pi)*.93;fx.fillStyle=j%3?'#7bfff6':'#ffce87';
          star(x,y,(1.6+Math.sin(j)*.85)*dpi*(1+b));
        }
      }
    }
    fx.restore();
    const tag=el('mateTag'),friend=crew.other;
    tag.hidden=!friend;
    if(friend){
      const p=view.project(friend.x,scene.height(friend.x,friend.z)+1.97,friend.z);
      const d=Math.hypot(friend.x-eye.x,friend.z-eye.z);
      tag.hidden=!p||p.x<0||p.x>w||p.y<0||p.y>h||d<.63;
      if(!tag.hidden){
        tag.style.left=(p.x/dpi)+'px';tag.style.top=(p.y/dpi)+'px';
        tag.textContent=(friend.active?'Убирает':'Напарник')+' · '+d.toFixed(1).replace('.',',')+' м';
      }
    }
    if(helperPos && game.ranks[2]&&game.helper&&!slot().done){
      const p=helperPos,y=scene.height(p.x,p.z)+.68;
      const q=view.project(p.x,y+.12*Math.sin(t*1.7),p.z);
      if(view.visible(q)&&el('helper').naturalWidth){
        const d=clamp(q.scale*.72,19*dpi,91*dpi);
        fx.drawImage(el('helper'),q.x-d/2,q.y-d/2,d,d);
      }
    }
  }
  const compass=[];
  for(let i=0;i<33;i++){
    const tick=document.createElement('b');el('dial').append(tick);compass.push(tick);
  }
  let lastHeading=Infinity;
  function direction(){
    if(innerWidth<=950||Math.abs(eye.yaw-lastHeading)<.0008)return;
    lastHeading=eye.yaw;
    const a=eye.yaw*36/pi,center=Math.round(a);
    for(let i=0;i<33;i++){
      const n=center+i-16,tick=compass[i];
      tick.style.left='calc(50% + '+(n-a)*11+'px)';
      if(tick.number!==n){
        tick.number=n;
        if(n%9===0){tick.style.height='0';tick.innerHTML='<span style="top:-6px">'+['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][((n/9)%8+8)%8]+'</span>';}
        else{tick.style.height=n%3===0?'11px':'6px';tick.innerHTML='';}
      }
    }
  }
  function run(now){
    const dt=clamp((now-previous)/1000,0,.1);previous=now;
    if(loaded&&!document.hidden){
      if(!panel.open)drive(dt,now);
      crew.tick(now);
      const friend=crew.other;
      if(crew.host&&friend?.active){
        if(now-lastOtherTool>=48){clean(now,false,friend,Math.min(.14,(now-lastOtherTool)/1000));lastOtherTool=now;}
      }else lastOtherTool=now-48;
      if(active&&!visit&&now-lastTool>=48){
        clean(now,false,eye,(now-lastTool)/1000);lastTool=now;
      }
      if(!panel.open&&!visit&&game.ranks[2]&&game.helper&&field.progress>0&&!slot().done&&now-lastHelper>2600-275*game.ranks[2]){
        clean(now,true,eye,(now-lastHelper)/1000);lastHelper=now;
      }
      const moving=redraw;
      const paint=redraw||(!settled&&!view.gpu&&now-lastPaint>230);
      if(paint){
        if(friend&&Math.hypot(friend.x-eye.x,friend.z-eye.z)>.46){
          const key=[friend.x,friend.z,friend.yaw,friend.active,friend.step].join();
          if(key!==actorKey){actor=astronaut(friend,scene.height);actorKey=key;}
        }else{actor=null;actorKey='';}
        view.render(eye,moving,actor);settled=!moving;lastPaint=now;
        direction();redraw=false;
      }
      if((paint||dirtyMap||friend)&&now-lastMap>(view.low?145:90)){
        drawMap(el('mini'));lastMap=now;
        if(panel.open&&page==='radar')drawMap(el('bigMap'));
      }
      if((paint&&(!view.low||now-lastFx>32))||(!game.reduce&&now-lastFx>(active?35:90))||lastFx<0){decorate(now);lastFx=now;}
    }
    requestAnimationFrame(run);
  }
  const pages={crew:['Игра вдвоём','map'],radar:['Карта пыли','map'],cloud:['Сохранения','logo'],shop:['Улучшения','up'],book:['Коллекция','book'],map:['Карта лун','map'],settings:['Настройки','settings']};
  const paintbrush=gem('<g transform="rotate(32 24 24)"><rect x="20" y="1" width="8" height="25" rx="4" fill="url(#sun)" stroke="#ffe8be"/><path d="M16 21Q8 31 11 43Q24 47 37 43Q38 30 32 21Z" fill="url(#grape)" stroke="#e5deff"/><path d="M17 42 19 29M24 43V31M30 43 29 32" stroke="#ab84e8" stroke-linecap="round" stroke-width="2"/><rect x="14" y="18" width="20" height="9" rx="4" fill="url(#ice)"/></g>');
  let page='',selected=0;
  function shop(){
    const rank=game.ranks;
    const items=[
      [paintbrush,'Широкая насадка','Ширина захвата '+((6.25+.64*rank[0])/8).toFixed(1).replace('.',',')+' м'],
      [icon('star'),'Звёздный магнит','Бонус к сбору звёзд +'+Lunar.bonus(game)+'%'],
      ['<img src="lumi.webp" alt="">','Помощник Люми',rank[2] ? 'Сметает пыль каждые '+((2600-275*rank[2])/1000).toFixed(1).replace('.',',')+' с' : 'Сам убирает пыль после начала уборки']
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
    return '<p>На каждой луне шесть участков. Очисти их все, чтобы открыть следующую луну.</p><div class="cards">'+
    worlds.map((world,i)=>{
      const s=game.slots[i],locked=i>game.unlocked;
      const title=locked?'Закрыто':i===game.index?'Здесь':s.done?(Lunar.more(s)?'Дальше':'Заново'):s.dust?'Продолжить':'Начать';
      const img=thumbs[i]||'moon.webp';
      const style=thumbs[i]?'':'filter:hue-rotate('+[0,155,296,104,224,340,185,249][i]+'deg)';
      return '<button class="card '+(game.index===i?'here':'')+'" aria-label="'+world[0]+'. '+title+'" data-go="'+i+'" '+(locked||game.index===i?'disabled':'')+'>'+
        (locked?icon('lock','line'):'<img src="'+img+'" style="border-radius:50%;'+style+'" alt="">')+'<small>'+(locked?'Луна '+(i+1):(i+1)+' · '+(s.done && i!==game.index?(Lunar.more(s)?'Дальше':'✓'):i===game.index?'Здесь':s.dust?new Lunar.Field(s).percent+'%':'0%'))+'</small></button>';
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
    const toggle=(prop,label,sub)=>'<button class="row" role="switch" aria-checked="'+(prop==='low'?view.low:game[prop])+'" data-toggle="'+prop+'"><span class="rowText"><strong>'+label+'</strong><small>'+sub+'</small></span><i class="toggle"></i></button>';
    return toggle('audio','Звук','Тихая музыка и переливы звёзд')+
      '<label class="row"><span class="rowText">Громкость</span><input id="volume" type="range" min="0" max="100" step="1" value="'+game.volume+'"></label>'+
      toggle('low','Экономный режим','Меньше эффектов и ниже разрешение · '+(view.gpu?'WebGL':'Программная графика'))+
      toggle('reduce','Меньше движения','Отключить мерцание и частицы')+
      (game.ranks[2]?toggle('helper','Помощь Люми','Автоматически сметать пыль'):'')+
      '<button class="row" data-act="center">Вернуться на стартовую площадку</button>'+
      '<p class="note">На телефоне веди левый джойстик и поворачивай камеру пальцем. Нажми «Уборка», чтобы включить или выключить пылесос. Коснись земли, чтобы дойти до точки. На компьютере используй WASD, перетаскивание мышью или стрелки и пробел.</p>'+
      '<p class="note">'+(canSave?'Прогресс сохраняется в этом браузере.':'Локальное сохранение отключено в браузере.')+' <a href="classic.html">Играть в 2D</a></p>';
  }
  function renderPanel(){
    const [label,id]=pages[page];
    el('heading').innerHTML=icon(id,page==='settings'?'line':'')+label;
    el('content').innerHTML=({crew:()=>crew.page(),shop,book,map,settings,radar,cloud:()=>cloudUI.page()})[page]();
  }
  function openPanel(id){
    if(!loaded)return;
    if(visit&&id==='map'){notify('Участок выбирает ведущий');return;}
    stop();page=id;
    if(id==='book'){
      const index=game.slots.findIndex(s=>s.found && !s.seen);
      selected=index<0?game.index:index;
      for(const s of game.slots)if(s.found)s.seen=true;
      changed=true;wallet();store();
    }
    renderPanel();panel.showModal();panel.scrollTop=0;if(id==='radar')drawMap(el('bigMap'));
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
    if(d.crew){crew.action(d.crew);return;}
    if(d.buy!==undefined && Lunar.tryBuy(game,+d.buy)){
      changed=true;store();wallet();note(scale[2]);note(scale[5],.17);renderPanel();
    }else if(d.go!==undefined){
      panel.close();go(+d.go);return;
    }else if(d.item!==undefined){
      selected=+d.item;renderPanel();
      if(game.slots[selected].found)note(scale[selected]);
    }else if(d.toggle){
      if(d.toggle==='low'){
        view.low=!view.low;document.body.classList.toggle('low',view.low);
        try{localStorage.setItem('lunar-lite',view.low?'1':'0');}catch{}
        resize();
      }else if(d.toggle==='audio')toggleAudio();
      else{game[d.toggle]=!game[d.toggle];changed=true;controls();store();}
      renderPanel();
    }
    if(d.act==='center'){panel.close();resetEye();return;}
    if(d.cloud){cloudUI.action(d.cloud);return;}
    const attr=Object.keys(d)[0];
    if(attr)panel.querySelector('[data-'+attr+'="'+d[attr]+'"]')?.focus({preventScroll:true});
  });
  panel.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.id==='roomCode'){e.preventDefault();crew.action('join');}
  });
  panel.addEventListener('input',e=>{
    if(e.target.id!=='volume')return;
    game.volume=Number(e.target.value);changed=true;
    if(ac)volume.gain.setTargetAtTime(game.volume/100,ac.currentTime,.03);
  });
  panel.addEventListener('change',()=>{store();note(scale[4]);});
  el('suck').onclick=()=>switchSuction(!active);
  el('next').onclick=()=>go(Lunar.next(game));
  window.addEventListener('resize',()=>{lastHeading=Infinity;resize();});
  el('sky').addEventListener('load',()=>redraw=true);
  $('#tool img').addEventListener('load',resize);
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',()=>{stop();if(crew.active)crew.leave();});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stop();crew.tick(performance.now()+200);cloudUI.flush();if(ac)ac.suspend();}
    else if(game.audio&&ac)ac.resume();
  });
  setInterval(()=>store(),2000);
  controls();loadWorld();requestAnimationFrame(run);
  cloudUI.init();if(crew.invite)openPanel('crew');
})();
