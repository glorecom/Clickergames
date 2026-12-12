'use strict';
// Never put API input into innerHTML. Only a strictly validated game can replace a save.
function verifiedSave(raw){
  if(typeof raw!=='string'||raw.length>880000)throw Error('bad-save');
  const g=JSON.parse(raw),uint=(v,n)=>Number.isInteger(v)&&v>=0&&v<=n;
  if(g?.version!==1||!uint(g.unlocked,7)||!uint(g.index,g.unlocked)||!uint(g.stars,1e9)||
    !Array.isArray(g.ranks)||g.ranks.length!==3||!g.ranks.every(x=>uint(x,5))||
    !Array.isArray(g.slots)||g.slots.length!==8||!uint(g.volume,100)||
    !['audio','helper','reduce'].every(k=>typeof g[k]==='boolean'))throw Error('bad-save');
  const result={version:1,index:g.index,unlocked:g.unlocked,stars:g.stars,volume:g.volume,audio:g.audio,
    helper:g.helper,reduce:g.reduce,ranks:g.ranks};
  result.slots=g.slots.map(s=>{
    if(!uint(s?.cleared,1e7)||typeof s.dust!=='string'||!['found','done','seen'].every(k=>typeof s[k]==='boolean'))throw Error('bad-save');
    if(s.dust){
      const f=new Lunar.Field({dust:s.dust});
      for(let j=0;j<f.bytes.length;j++)if(f.bytes[j]){
        const x=(j%Lunar.SIZE+.5)/Lunar.SIZE-.5,y=(Math.floor(j/Lunar.SIZE)+.5)/Lunar.SIZE-.5;
        if(x*x+y*y>=.25)throw Error('bad-save');
      }
    }
    const clean={cleared:s.cleared,found:s.found,done:s.done,seen:s.seen,dust:s.dust};
    if(s.walk!==undefined){
      if(!Array.isArray(s.walk)||s.walk.length!==4||!s.walk.every(Number.isFinite)||Math.hypot(s.walk[0],s.walk[1])>10.01||
        Math.abs(s.walk[2])>1e8||s.walk[3]<-.4||s.walk[3]>1.22)throw Error('bad-save');
      clean.walk=s.walk;
    }
    return clean;
  });
  return result;
}
// The 2D game omits the camera and older saves list keys in a different order.
function sameSave(a,b){
  if(a===b)return true;
  function normalized(raw){
    const game=verifiedSave(raw);
    for(const slot of game.slots)slot.walk??=[0,-6.45,0,.115];
    return JSON.stringify(game);
  }
  return normalized(a)===normalized(b);
}
function firebaseWebConfig(value){
  if(typeof value==='string'){
    if(/PRIVATE KEY|private_key|client_secret|service_account/i.test(value))throw Error('bad-config');
    const data=value.slice(value.indexOf('{'),value.lastIndexOf('}')+1).replace(/^\s*\/\/.*$/gm,'');
    value=JSON.parse(data.replace(/([{,]\s*)(\w+)\s*:/g,'$1"$2":').replace(/,\s*}/g,'}'));
  }
  if(!value||typeof value!=='object'||!['projectId','apiKey','appId'].every(k=>typeof value[k]==='string')||
    !/^[-a-z0-9]{5,60}$/.test(value.projectId)||
    !/^[\w-]{25,120}$/.test(value.apiKey)||!/^[\w:-]{10,150}$/.test(value.appId))throw Error('bad-config');
  return {apiKey:value.apiKey,appId:value.appId,projectId:value.projectId,authDomain:value.projectId+'.firebaseapp.com'};
}
// Optimistic concurrency prevents two phones from silently replacing each other's progress.
async function commitSave(db,ref,driver,raw,revision){
  verifiedSave(raw);
  return driver.runTransaction(db,async transaction=>{
    const current=await transaction.get(ref);
    const previous=current.exists()?current.data():null;
    if(previous&&sameSave(previous.payload,raw))return {revision:previous.revision};
    if((previous?.revision??0)!==revision)return {conflict:previous||{revision:0,payload:null}};
    const next={revision:revision+1,payload:raw,updatedAt:driver.serverTimestamp()};
    transaction.set(ref,next);
    return {revision:next.revision};
  });
}
function LunarCloud(io){
  const button=document.getElementById('cloud'),key='lunar-dust-firebase-connection';
  const get=k=>{try{return localStorage.getItem(k);}catch{return null;}};
  const set=(k,v)=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch{}};
  const action=(id,label,primary=false)=>'<button class="'+(primary?'gold':'glass')+'" data-cloud="'+id+'">'+label+'</button>';
  const backupButtons=action('export','Скачать сохранение')+action('import','Загрузить из файла');
  const el=id=>document.getElementById(id);
  let config=null,db=null,auth=null,client=null,driver=null,user=null,ref=null;
  let mode='home',msg='',busy=false,revision=0,pending=null,dirty=false,linked=false,timer;
  function display(){
    button.className='glass round'+(linked&&!dirty?' synced':dirty&&user?' pending':'');
    io.update();
  }
  function page(){
    let body='';
    if(busy)return '<p role="status">Подключаемся к Firebase…</p><p class="note">Здесь можно закрыть окно. Игра продолжит работать.</p>';
    if(mode==='setup'){
      body='<p>Вставь публичный <b>firebaseConfig</b> своего веб-приложения. Нужны Cloud Firestore и вход по почте. Настройка останется только в этом браузере.</p>'+
      '<textarea id="fbconfig" rows="5" spellcheck="false" aria-label="firebaseConfig" placeholder="Вставь объект firebaseConfig"></textarea>'+
      action('configure','Подключить проект',true)+action('back','Отмена');
    }else if(mode==='import'){
      body='<p>В файле луна '+(pending.index+1)+', звёзд '+pending.stars+'. Заменить местный прогресс? Предыдущую версию можно скачать перед заменой.</p>'+
      action('export','Скачать текущую версию')+action('accept','Загрузить из файла',true)+action('back','Отмена');
    }else if(mode==='conflict'){
      const local=verifiedSave(io.read()),other=pending.payload?verifiedSave(pending.payload):null;
      body='<p>Сохранения различаются. Выбери, какое оставить. Вторая версия будет заменена.</p>'+
      '<p>Здесь · Луна '+(local.index+1)+' · '+local.stars+' ★<br>В облаке · '+(other?'Луна '+(other.index+1)+' · '+other.stars+' ★':'пусто')+'</p>'+
      action('export','Скачать местную копию')+(other?action('restore','Оставить облачное',true):'')+
      action('replace','Оставить местное')+action('logout','Отключить облако');
    }else if(user){
      body='<p>'+(linked?(dirty?'Есть изменения на устройстве.':'Прогресс сохранён в Firebase.'):'Синхронизация приостановлена.')+'</p>'+
        '<p class="note">Проект '+config.projectId+'. На другом устройстве войди с той же почтой.</p>'+
        action('sync','Синхронизировать',true)+action('logout','Выйти из аккаунта')+backupButtons;
    }else if(config){
      body='<p>Войди, чтобы переносить прогресс между устройствами. Проект Firebase · '+config.projectId+'</p>'+
       '<input id="fbemail" type="email" placeholder="Электронная почта" aria-label="Электронная почта" autocomplete="email">'+
       '<input id="fbpassword" type="password" placeholder="Пароль" aria-label="Пароль" autocomplete="current-password">'+
       action('login','Войти',true)+action('register','Создать аккаунт')+action('reset','Сбросить пароль')+backupButtons+
       (!window.LUNAR_FIREBASE?action('forget','Отключить проект на устройстве'):'');
    }else{
      body='<p>Прогресс хранится на этом устройстве. Скачай его, чтобы продолжить игру в другом браузере.</p>'+
       action('export','Скачать сохранение',true)+action('import','Загрузить из файла')+
       '<p class="note">Облако ещё не подключено. Если у тебя есть свой проект Firebase, его можно настроить здесь.</p>'+action('setup','Настроить Firebase');
    }
    return '<div class="form">'+(msg?'<p role="status" style="color:#ffdc91">'+msg+'</p>':'')+body+'</div>';
  }
  function describe(e){
    return ({
      'auth/email-already-in-use':'Такая почта уже есть. Попробуй войти.',
      'auth/weak-password':'Используй более длинный пароль.',
      'auth/invalid-email':'Проверь адрес почты.',
      'auth/invalid-credential':'Проверь адрес почты и пароль.',
      'auth/operation-not-allowed':'В проекте нужно включить вход по почте и паролю.',
      'auth/too-many-requests':'Слишком много попыток. Попробуй позже.',
      'permission-denied':'Firestore не разрешил доступ к сохранению. Проверь правила проекта.',
      'bad-save':'Этот файл не подходит для игры.',
      'bad-config':'Проверь публичный firebaseConfig. Приватные ключи здесь не нужны.',
      'size':'Сохранение слишком велико. Скачай его на устройство.',
      'login':'Введи адрес почты и пароль.',
      'timeout':'Firebase не отвечает. Игра остаётся на устройстве.'
    })[e.code||e.message]||'Облако недоступно. Проверь интернет и настройки Firebase.';
  }
  async function connect(){
    if(auth)return;
    const base='https://www.gstatic.com/firebasejs/11.10.0/';
    const [app,a,d]=await Promise.all(['app','auth','firestore'].map(m=>import(base+'firebase-'+m+'.js')));
    if(!config)throw Error('bad-config');
    const instance=app.initializeApp(config,'lunar-dust-'+config.projectId);
    client=a;driver=d;db=d.getFirestore(instance);auth=a.getAuth(instance);
    await auth.authStateReady();
  }
  function remember(){
    user=auth.currentUser;
    if(user)ref=driver.doc(db,'lunarDustSaves',user.uid);
    set(key+':login',user?'yes':null);
  }
  async function inspect(){
    const snap=await driver.getDocFromServer(ref);
    const remote=snap.exists()?snap.data():null;
    if(remote&&!sameSave(remote.payload,io.read())){
      pending=remote;mode='conflict';linked=false;dirty=true;
      io.toast('Сохранения различаются. Выбери версию в облаке.');
    }else{
      revision=remote?.revision||0;linked=true;dirty=!remote;
      if(dirty)await push();
    }
  }
  async function push(){
    const raw=io.read();
    if(raw.length>880000)throw Error('size');
    const result=await commitSave(db,ref,driver,raw,revision);
    if(result.conflict){
      if(result.conflict.payload)verifiedSave(result.conflict.payload);
      pending=result.conflict;mode='conflict';linked=false;dirty=true;
      io.toast('В облаке другая версия. Нажми на облако.');
    }else{revision=result.revision;dirty=raw!==io.read();}
  }
  async function run(fn){
    if(busy)return;
    busy=true;msg='';display();
    try{await fn();}
    catch(e){msg=describe(e);if(user){linked=false;dirty=true;}}
    finally{busy=false;display();if(linked&&dirty)queue();}
  }
  async function login(kind,email,password){
    if(!email||(!password&&kind!=='reset'))throw Error('login');
    await connect();
    if(kind==='reset'){await client.sendPasswordResetEmail(auth,email);msg='Проверь почту для восстановления пароля.';return;}
    const method=kind==='register'?client.createUserWithEmailAndPassword:client.signInWithEmailAndPassword;
    await method(auth,email,password);remember();await inspect();
  }
  function queue(){
    if(!linked||timer)return;
    timer=setTimeout(()=>{timer=undefined;if(dirty&&!busy&&linked)run(push);},18000);
  }
  function handle(id){
    if(busy)return;
    msg='';
    if(id==='setup'){mode='setup';}
    if(id==='back'){mode='home';pending=null;}
    if(id==='configure'){
      try{
        config=firebaseWebConfig(el('fbconfig').value);
        set(key,JSON.stringify(config));mode='home';msg='Конфигурация добавлена. Войди для проверки соединения.';
      }catch{msg=describe(Error('bad-config'));}
    }
    if(id==='forget'){set(key,null);set(key+':login',null);auth=db=user=config=ref=null;linked=false;dirty=false;}
    if(id==='export'){
      const a=document.createElement('a');
      a.download='lunar-dust-save.json';a.href=URL.createObjectURL(new Blob([io.read()],{type:'application/json'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12000);return;
    }
    if(id==='import'){
      const input=document.createElement('input');input.type='file';input.accept='application/json,.json';
      input.onchange=async()=>{
        if(!input.files.length)return;
        try{
          if(input.files[0].size>880000)throw Error('bad-save');
          pending=verifiedSave(await input.files[0].text());mode='import';
        }catch{msg=describe(Error('bad-save'));}
        display();
      };
      input.click();return;
    }
    if(id==='accept'){
      io.apply(pending);mode='home';pending=null;msg='Прогресс загружен.';
      if(linked){dirty=true;queue();}
    }
    if(['login','register','reset'].includes(id)){
      const email=el('fbemail').value.trim(),password=el('fbpassword').value;
      return run(()=>login(id,email,password));
    }
    if(id==='logout')return run(async()=>{
      await client.signOut(auth);linked=false;dirty=false;remember();pending=null;mode='home';
    });
    if(id==='sync')return run(linked?push:inspect);
    if(id==='restore'||id==='replace')return run(async()=>{
      revision=pending.revision;
      if(id==='restore')io.apply(verifiedSave(pending.payload));
      linked=true;dirty=id==='replace';mode='home';pending=null;
      if(dirty)await push();else await inspect();
    });
    display();
  }
  function init(){
    try{const c=window.LUNAR_FIREBASE||get(key);if(c)config=firebaseWebConfig(c);}catch{config=null;}
    if(config&&get(key+':login'))run(async()=>{await connect();remember();if(user)await inspect();});
  }
  return {init,page,action:handle,flush(){if(linked&&dirty&&!busy)run(push);},modified(){if(linked){dirty=true;queue();display();}}};
}
if(typeof module!=='undefined')module.exports={verifiedSave,firebaseWebConfig,commitSave,sameSave};
