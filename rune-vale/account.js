'use strict';
// Keep account authentication independent of the temporary identities used for duels.
const Vault=(()=>{
 const fields=['alias','cups','played','wins','best'], picks=(p,keys)=>Object.fromEntries(keys.map(k=>[k,p[k]]));
 const stats=p=>picks(p,fields);
 const pack=p=>picks(p,[...fields,'run','level','deck']);
 let sdk,session,status='',notify=()=>{};
 function write(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
 function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
 const timeout=(promise,ms=12000)=>new Promise((resolve,reject)=>{
   let t=setTimeout(()=>reject(Error('timeout')),ms);
   promise.then(resolve,reject).finally(()=>clearTimeout(t));
 });
 async function init(){
   const base='https://www.gstatic.com/firebasejs/11.10.0/';
   const [a,b,d]=await Promise.all(['app','auth','database'].map(m=>import(base+'firebase-'+m+'.js')));
   const app=a.getApps().find(x=>x.name==='rune-profile')||a.initializeApp(window.RUNE_FIREBASE,'rune-profile');
   const auth=b.getAuth(app);
   await auth.authStateReady();
   const db=d.getDatabase(app);
   return {b,d,db,auth};
 }
 function connect(){return timeout(sdk??=init().catch(e=>{sdk=null;throw e}))}
 function message(s){status=s;notify(s)}
 function key(uid){return 'rune.outbox.'+uid}
 const marker=location.pathname.endsWith('tests/cloud.html')?'rune.qa.signed':'rune.signed';
 const paths=uid=>['runeValeSaves/'+uid,'runeValeRanks/'+uid];
 async function pull(api,uid){
   const {d,db}=api;
   return (await timeout(d.get(d.ref(db,paths(uid)[0])))).val();
 }
 function commit(api,uid,data,rev){
   const {d,db}=api,[own,rank]=paths(uid);
   if(api.auth.currentUser?.uid!==uid)throw Error('session');
   return d.update(d.ref(db),{[own]:{...pack(data),rev},[rank]:stats(data)});
 }
 const equal=(a,b)=>a&&b&&JSON.stringify(pack(a))===JSON.stringify(pack(b));
 // Firebase password auth needs an identifier. No mailbox or lookup table is needed.
 const valid=name=>/^[A-Za-zА-Яа-яЁёІіЇїЄєҐґ0-9_-]{3,14}$/.test(name);
 function address(name){
   const nick=name.trim().normalize('NFC').toLowerCase();
   if(!valid(nick))throw Error('nickname');
   return 'rv-'+Array.from(new TextEncoder().encode(nick),n=>n.toString(16).padStart(2,'0')).join('')+'@rune-vale.invalid';
 }
 async function open(method,name,pass,initial){
   const api=await connect(),{b,auth}=api;
   // Older profiles retain their original login and UID across games.
   const email=method==='resume'?null:method==='login'&&name.includes('@')?name:address(name);
   if(method==='create')await b.createUserWithEmailAndPassword(auth,email,pass);
   if(method==='login')await b.signInWithEmailAndPassword(auth,email,pass);
   const user=auth.currentUser;
   if(!user){write(marker,null);return null}
   write(marker,true);
   const uid=user.uid;
   let remote=await pull(api,uid),pending=read(key(uid));
   if(!remote&&!initial&&!pending)return {needsName:true};
   if(!remote){
     const first=pending?.data||initial;
     write(key(uid),{data:first,rev:0});
     await timeout(commit(api,uid,first,1));
     remote={...first,rev:1};
   }
   if(auth.currentUser?.uid!==uid)throw Error('session');
   session?.stopGold?.();
   const s=session={uid,api,rev:remote.rev,saved:pack(remote),data:pack(remote)};
   if(pending&&!equal(pending.data,remote)){
     s.data=pending.data;
     // Recognize a write acknowledged by the server while this tab was closing.
     if(pending.rev!==remote.rev&&!equal(pending.flight,remote)){
       s.conflict=true;message('Конфликт сохранений');
     }else flush();
   }else{write(key(uid),null);message('Сохранено')}
   return s.data;
 }
 function queue(p){
   const s=session;
   if(!s||equal(s.data,p))return;
   s.data=pack(p);
   write(key(s.uid),{rev:s.rev,data:s.data,flight:s.flight||null});
   if(!s.conflict)flush();
 }
 async function flush(){
   const s=session;
   if(!s||s.flight||s.conflict)return;
   if(equal(s.saved,s.data)){write(key(s.uid),null);message('Сохранено');return}
   s.flight=s.data;
   write(key(s.uid),{rev:s.rev,data:s.data,flight:s.flight});
   message(navigator.onLine?'Сохраняем…':'Ждём сеть');
   try{
     await commit(s.api,s.uid,s.flight,s.rev+1);
     if(session!==s)return;
     s.saved=s.flight;s.rev++;s.flight=null;flush();
   }catch(e){
     if(session!==s)return;
     s.flight=null;
     if(/permission.denied/i.test(e.code||e.message)){
       s.conflict=true;message('Конфликт сохранений');
     }else message('Нет связи');
   }
 }
 async function resolve(useLocal){
   const s=session;
   if(!s||s.flight)return;
   const remote=await pull(s.api,s.uid);
   if(!remote)throw Error('session');
   s.rev=remote.rev;s.saved=pack(remote);s.conflict=false;
   if(!useLocal)s.data=s.saved;
   flush();return s.data;
 }
 async function logout(){
   if(session?.flight)throw Error('sync');
   const {auth,b}=await connect();
   await b.signOut(auth);session?.stopGold?.();session=null;write(marker,null);message('');
 }
 async function leaders(cursor){
   const {db,d}=await connect();
   const steps=[d.orderByChild('cups')];
   if(cursor)steps.push(d.endBefore(cursor.cups,cursor.uid));
   steps.push(d.limitToLast(26));
   const page=await timeout(d.get(d.query(d.ref(db,'runeValeRanks'),...steps)));
   const list=[];page.forEach(x=>{list.unshift({...stats(x.val()),uid:x.key})});return list;
 }
 window.addEventListener('online',flush);
 window.addEventListener('pagehide',flush);
 window.addEventListener('offline',()=>{if(session?.flight)message('Ждём сеть')});
 window.addEventListener('online',()=>{if(session?.flight)message('Сохраняем…')});
 // This anonymous identity persists separately from both ranked login and duel rooms.
 let anonymous;
 async function guestSession(){
   const base='https://www.gstatic.com/firebasejs/11.10.0/';
   const [a,b,d]=await Promise.all(['app','auth','database'].map(m=>import(base+'firebase-'+m+'.js')));
   const name='glore-guest-stats';
   const app=a.getApps().find(x=>x.name===name)||a.initializeApp(window.RUNE_FIREBASE,name);
   const auth=b.getAuth(app);
   await auth.authStateReady();
   if(session)return null;
   const user=auth.currentUser||(await b.signInAnonymously(auth)).user;
   if(!user.isAnonymous)throw Error('guest');
   return {d,uid:user.uid,ref:d.ref(d.getDatabase(app),'runeValeGuests/'+user.uid),tag:user.uid.slice(-8)};
 }
 async function guestReport(snapshot,apply){
   if(session)return;
   try{
     const guest=await (anonymous??=guestSession());
     if(!guest){anonymous=null;return}
     if(session)return;
     const {d,ref,uid}=guest;
     if(!guest.ready){
       guest.ready=new Promise((resolve,reject)=>{
         guest.stop=d.onValue(ref,s=>{
           guest.offset=s.val()?.offset??null;
           if(!session)apply(uid,guest.offset);
           resolve();
         },reject);
       });
     }
     await guest.ready;
     if(session)return;
     apply(uid,guest.offset);
     const data=snapshot();
     if(guest.offset!==null)data.offset=guest.offset;
     await d.set(ref,data);
     return guest.tag;
   }catch{
     const previous=anonymous;anonymous=null;
     previous?.then(g=>g?.stop?.(),()=>{});
     return null;
   }
 }
 return {guestReport,valid,open,queue,logout,leaders,resolve,flush,pack,watch:fn=>notify=fn,remembered:()=>read(marker),get user(){return session},get status(){return status}};
})();
