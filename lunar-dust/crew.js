'use strict';
// Temporary two-player rooms have a separate, tab-local Firebase identity.
// Only the host publishes terrain. The guest submits movement and suction.
const Crew=(()=>{
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const valid=code=>/^[A-Z2-9]{10}$/.test(code);
 const codeOf=s=>s.toUpperCase().replace(/[\s-]/g,'');
 const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>alphabet[b%32]).join('');
 const encode=p=>JSON.stringify([p.x,p.z,p.yaw%(2*Math.PI),p.pitch,p.active?1:0,p.rank].map(n=>Math.round(n*1000)/1000));
 function decode(text){
   if(typeof text!=='string'||text.length>96)return null;
   let a;try{a=JSON.parse(text);}catch{return null;}
   if(!Array.isArray(a)||a.length!==6||!a.every(Number.isFinite))return null;
   const [x,z,yaw,pitch,on,rank]=a;
   if(Math.hypot(x,z)>10.02||Math.abs(yaw)>6.29||pitch<-.4||pitch>1.22||!Number.isInteger(rank)||rank<0||rank>5)return null;
   return {x,z,yaw,pitch,active:on===1,rank};
 }
 const side=24,cols=12,count=cols*cols;
 // Send changed 24×24 tiles. A flat tile takes a single marker plus its value.
 function changes(bytes,last){
   const diff={};
   for(let i=0;i<count;i++){
     const base=(i%cols)*side+Math.floor(i/cols)*side*288;
     let dirty=!last,flat=true;
     for(let j=0;j<side;j++){
       const start=base+j*288;
       for(let p=start;p<start+side;p++){
         if(!dirty&&last[p]!==bytes[p])dirty=true;
         if(bytes[p]!==bytes[base])flat=false;
       }
     }
     if(!dirty)continue;
     let data='';
     if(flat)data='~'+bytes[base];
     else{
       for(let j=0;j<side;j++){
         const start=base+j*288;
         data+=String.fromCharCode(...bytes.subarray(start,start+side));
       }
       data=btoa(data);
     }
     diff['t'+i]=data;
   }
   return diff;
 }
 const fresh=new Lunar.Field({}).bytes;
 function applyTiles(field,tiles,previous={}){
   if(!tiles)throw Error('invalid-board');
   let modified=false;
   for(let i=0;i<count;i++){
     const key='t'+i,raw=tiles[key];
     if(typeof raw!=='string')throw Error('invalid-board');
     if(raw===previous[key])continue;
     const flat=/^~\d{1,3}$/.test(raw);
     const data=flat?Number(raw.slice(1)):atob(raw);
     if(flat?data>255:data.length!==side**2)throw Error('invalid-board');
     const base=i%cols*side+Math.floor(i/cols)*side*288;
     for(let j=0;j<side;j++)for(let k=0;k<side;k++){
       const p=base+j*288+k,value=fresh[p]?(flat?data:data.charCodeAt(j*side+k)):0;
       field.left+=value-field.bytes[p];field.bytes[p]=value;
     }
     modified=true;
   }
   return modified;
 }
 function create(io){
   const invite=new URLSearchParams(location.hash.slice(1)).get('room')||'';
   let input=valid(codeOf(invite))?codeOf(invite):'',sdk=null,identity=null;
   let session=null,busy=false,error='',other=null,goal=null,previous=0;
   const codeButton=document.getElementById('crew');
   function render(){
     codeButton.classList.toggle('paired',!!other);
     document.getElementById('crewLabel').textContent=session?(other?'Вместе · 2/2':'Ждём друга'):'Вдвоём';
     io.update();
   }
   function page(){
     const notice=error?'<p role="status" class="crewError">'+error+'</p>':'';
     if(busy)return '<p role="status">Подключаемся к станции…</p>';
     if(!session)return '<div class="form crewForm">'+notice+
       '<p>Создай комнату на своём участке и отправь другу ссылку. Можно играть без регистрации.</p>'+
       '<button class="gold" data-crew="create">Создать комнату</button>'+
       '<label for="roomCode">Есть приглашение?</label><input id="roomCode" type="text" placeholder="Код комнаты" maxlength="16" spellcheck="false" autocapitalize="characters" autocomplete="off" value="'+input+'">'+
       '<button class="glass" data-crew="join">Войти по коду</button>'+
       '<p class="note">Уборка сохраняется у ведущего. Гость получает звёзды, его личная луна остаётся прежней. Для игры держите вкладку открытой.</p></div>';
     const {code,host}=session;
     return '<div class="form crewForm">'+notice+'<p class="crewStatus">'+(other?'Вы вдвоём на Луне':'Комната открыта · 1 из 2')+'</p>'+
       '<strong class="roomKey">'+code.slice(0,5)+' '+code.slice(5)+'</strong>'+
       (other?'<button class="gold" data-crew="face">Повернуться к другу</button>':'')+
       (host?'<button class="gold"  data-crew="share">Пригласить друга</button><button class="glass" data-crew="copy">Скопировать ссылку</button>':'')+
       '<p class="note">'+(host?'Ты ведёшь игру. При выходе комната закроется.':'Ты в гостях. Участок меняет ведущий.')+' Золотая точка на карте показывает напарника.</p>'+
       '<button class="glass" data-crew="leave">'+(host?'Закрыть комнату':'Вернуться к своей луне')+'</button></div>';
   }
   async function connect(){
     if(identity?.currentUser)return;
     const base='https://www.gstatic.com/firebasejs/11.10.0/';
     const [a,b,d]=await Promise.all(['app','auth','database'].map(m=>import(base+'firebase-'+m+'.js')));
     const app=a.initializeApp(window.LUNAR_FIREBASE,'lunar-duo');
     identity=b.initializeAuth(app,{persistence:b.inMemoryPersistence});
     sdk={d,db:d.getDatabase(app),b};
     await b.signInAnonymously(identity);
   }
   function receive(s,value){
     if(session!==s)return;
     const p=decode(value),was=!!other;
     if(!p){goal=other=null;}
     else{
       goal=p;
       if(!other)other={...p,step:0};
       other.active=p.active;other.rank=p.rank;
     }
     if(was!==!!other){
       io.toast(other?'Напарник на связи':'Напарник вышел');
       io.redraw();render();
     }
   }
   function completeBoard(s){
     const {level,sector,field}=io.world();
     s.last=field.bytes.slice();s.field=field;
     return {level,sector,turn:++s.turn,tiles:changes(field.bytes)};
   }
   function acceptBoard(s,b){
     if(session!==s)return;
     if(!b||!Number.isInteger(b.level)||b.level<0||b.level>7||!Number.isInteger(b.sector)||b.sector<0||b.sector>=Lunar.SECTORS||!Number.isSafeInteger(b.turn))throw Error('invalid-board');
     const first=s.turn!==b.turn;
     if(first){s.turn=b.turn;s.field=new Lunar.Field({});s.tiles={};}
     const old=s.field.percent;
     if(applyTiles(s.field,b.tiles,s.tiles)){
       s.tiles=b.tiles;
       io.guest(b,s.field,first,old,other);
     }
   }
   function subscribe(s,ref,fn){
     const fail=()=>{if(session===s)leave(s.host?'Связь с комнатой потеряна':'Комната закрыта или связь прервалась');};
     s.unsub.push(sdk.d.onValue(ref,snap=>{
       if(session!==s)return;
       try{fn(snap.val());}catch{fail();}
     },fail));
   }
   function leave(reason=''){
     const s=session;
     if(!s)return;
     session=other=goal=null;
     for(const off of s.unsub)off();
     // The disconnect action remains armed if the network is down.
     sdk.d.remove(s.mine).then(()=>s.disconnect.cancel()).catch(()=>{});
     io.leave(s.host);error=reason;render();
     if(reason)io.toast(reason);
   }
   async function start(host){
     if(session||busy)return;
     if(!host){
       input=codeOf(document.getElementById('roomCode').value);
       if(!valid(input)){input='';error='В коде 10 английских букв и цифр.';render();return;}
     }
     busy=true;error='';render();
     let s;
     try{
       await connect();
       const {d,db}=sdk,uid=identity.currentUser.uid,code=host?newCode():input;
       await LunarRealtime.connected(d,db);
       const ref=d.ref(db,'lunarRooms/'+code),mine=host?ref:d.child(ref,'guest');
       s={host,code,ref,mine,turn:0,unsub:[],nextPose:0,nextBoard:0,pose:'',lastAt:0,disconnect:d.onDisconnect(mine)};
       const pose=encode(io.pose());
       if(host)await d.set(ref,{owner:uid,board:completeBoard(s),pilot:pose});
       else await d.set(mine,{uid,pose:'waiting'});
       s.claimed=true;
       await s.disconnect.remove();
       session=s;
       if(host)subscribe(s,d.child(ref,'guest'),data=>receive(s,data?.pose));
       else{
         const initial=(await d.get(ref)).val();
         if(!initial?.pilot||!decode(initial.pilot))throw Error('invalid-board');
         receive(s,initial.pilot);acceptBoard(s,initial.board);
         subscribe(s,d.child(ref,'pilot'),v=>{if(!v)leave('Ведущий закрыл комнату');else receive(s,v);});
         subscribe(s,d.child(ref,'board'),b=>acceptBoard(s,b));
         if(input===codeOf(invite)&&invite)try{history.replaceState(null,'',location.pathname+location.search);}catch{}
         input='';
       }
       subscribe(s,d.ref(db,'.info/connected'),v=>{if(!v)leave('Связь прервалась. Создайте комнату заново.');});
       if(!host)io.close();
       if(host)io.toast('Комната открыта');
     }catch(e){
       if(session===s&&s)leave();
       else if(s?.claimed)sdk.d.remove(s.mine).catch(()=>{});
       error=e.code==='auth/operation-not-allowed'?'Гостевой вход отключён.':
         /permission.denied/i.test((e.code||'')+e.message)?(host?'Не получилось создать комнату.':'Комната уже занята или закрыта. Проверь код.'):'Не удалось подключиться. Проверь интернет и повтори.';
     }finally{busy=false;render();}
   }
   function send(s,promise){
     promise.catch(()=>{if(session===s)leave('Связь с комнатой потеряна');});
   }
   function tick(now){
     const s=session;
     const dt=Math.min(.09,(now-previous)/1000);previous=now;
     if(!s)return;
     const {d}=sdk;
     if(now>=s.nextPose){
       s.nextPose=now+95;
       const p=encode(io.pose());
       if(s.pose!==p||now-s.lastAt>8000){
         s.pose=p;s.lastAt=now;
         send(s,d.set(d.child(s.mine,s.host?'pilot':'pose'),p));
       }
     }
     if(s.host){
       const world=io.world();
       if(s.field!==world.field)send(s,d.set(d.child(s.ref,'board'),completeBoard(s)));
       else if(s.dirty&&now>=s.nextBoard){
         s.nextBoard=now+(other?185:1350);s.dirty=false;
         const diff=changes(s.field.bytes,s.last);s.last.set(s.field.bytes);
         if(Object.keys(diff).length)send(s,d.update(d.child(s.ref,'board/tiles'),diff));
       }
     }
     if(!other||!goal)return;
     const t=1-Math.exp(-dt*17),dx=goal.x-other.x,dz=goal.z-other.z,dy=goal.yaw-other.yaw;
     const da=Math.atan2(Math.sin(dy),Math.cos(dy));
     if(Math.abs(dx)+Math.abs(dz)+Math.abs(da)+Math.abs(goal.pitch-other.pitch)>.003){
       other.x+=dx*t;other.z+=dz*t;other.yaw+=da*t;other.pitch+=(goal.pitch-other.pitch)*t;
       other.step+=Math.hypot(dx,dz)*t*3.1;io.redraw();
     }
   }
   async function action(id){
     if(id==='create'||id==='join')return start(id==='create');
     if(!session)return;
     if(id==='leave'){leave();io.close();return;}
     if(id==='face'){if(other)io.face(other);return;}
     const url=location.origin+location.pathname+'#room='+session.code;
     if(id==='share'&&navigator.share){
       try{await navigator.share({title:'Лунная пыль',text:'Пойдём чистить Луну вдвоём!',url});return;}
       catch(e){if(e.name==='AbortError')return;}
     }
     try{await navigator.clipboard.writeText(url);io.toast('Ссылка скопирована');error='Ссылка скопирована';}
     catch{error='Передай другу код комнаты.';}
     render();
   }
   return {page,action,tick,leave,invite:!!input,get active(){return !!session;},get guest(){return session&&!session.host;},
     get other(){return other;},get host(){return !!session?.host;},changed(){if(session?.host)session.dirty=true;}};
 }
 return {create,encode,decode,changes,applyTiles,codeOf,valid};
})();
if(typeof module!=='undefined')module.exports=Crew;
