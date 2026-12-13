'use strict';
// Only commands go over the wire. Canonical order and time come from the server.
// A guest may see a local estimated timestamp first. Rebuild when it is corrected.
const Match=(()=>{
 const TICK=1000/Vale.HZ, INTRO=3500,BUFFER=175;
 function timeline(value){
   const log=[];
   for(let s=0;s<2;s++){
     const table=value.moves?.[s?'b':'a']||{};
     for(let [key,m] of Object.entries(table)){
       const [card,x,y]=m.v.split(',');
       const tick=Math.max(0,Math.floor((m.ts-value.start-INTRO)/TICK));
       log.push({s,key,tick,card:parseInt(card,16),x:+x,y:+y});
     }
   }
   return log.sort((a,b)=>a.tick-b.tick||a.s-b.s||a.key.localeCompare(b.key));
 }
 function replay(room){
   const decks=[room.a,room.b].map(p=>Vale.parseDeck(p.deck));
   let state=Vale.create(...decks),log=[],idx=0;
   // Every snapshot precedes the commands for its tick. A late move normally
   // needs only a fraction of a second of replay, even near the end of a duel.
   const checkpoints=[];
   function rollback(tick){
     while(checkpoints.length&&checkpoints[checkpoints.length-1].tick>tick)checkpoints.pop();
     const save=checkpoints[checkpoints.length-1];
     if(save){state=structuredClone(save.state);idx=save.idx}
     else{state=Vale.create(...decks);idx=0}
   }
   function same(a,b){
     return a&&b&&a.key===b.key&&a.s===b.s&&a.tick===b.tick&&a.card===b.card&&a.x===b.x&&a.y===b.y;
   }
   return {
     sync(value){
       const next=timeline(value);
       let i=0;
       while(i<idx&&same(log[i],next[i]))i++;
       const change=Math.min(log[i]?.tick??Infinity,next[i]?.tick??Infinity);
       if(change<state.tick)rollback(change);
       log=next;
     },
     at(ms){
       const end=Math.min(Vale.TIME,Math.max(0,Math.floor((ms-BUFFER)/TICK)));
       if(end<state.tick)rollback(end);
       while(state.tick<end&&state.winner===null){
         while(idx<log.length&&log[idx].tick<=state.tick){
           const m=log[idx++];Vale.play(state,m.s,m.card,m.x,m.y);
         }
         Vale.step(state);
         if(state.tick%20===0&&end-state.tick<100&&typeof structuredClone==='function'){
           checkpoints.push({tick:state.tick,idx,state:structuredClone(state)});
           if(checkpoints.length>6)checkpoints.shift();
         }
       }
       return state;
     }
   }
 }
 return {INTRO,BUFFER,replay};
})();
if(typeof module!=='undefined')module.exports=Match;
const Online=(()=>{
 const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 let init,session;
 function code(){return Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>letters[b%32]).join('')}
 function parse(s){return String(s).toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,10)}
 const limit=(p,ms=16000)=>new Promise((resolve,reject)=>{
   let timer=setTimeout(()=>reject(new Error('timeout')),ms);
   p.then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)});
 });
 async function connect(){
   const base='https://www.gstatic.com/firebasejs/11.10.0/';
   const [a,b,d]=await Promise.all(['app','auth','database'].map(m=>import(base+'firebase-'+m+'.js')));
   const app=a.getApps().find(a=>a.name==='rune-vale')||a.initializeApp(window.RUNE_FIREBASE,'rune-vale');
   const auth=b.initializeAuth(app,{persistence:b.inMemoryPersistence});
   const id=(auth.currentUser||(await b.signInAnonymously(auth)).user).uid;
   const db=d.getDatabase(app);
   const api={id,d,db,delta:0,connected:false};
   d.onValue(d.ref(db,'.info/serverTimeOffset'),snap=>api.delta=snap.val()||0);
   d.onValue(d.ref(db,'.info/connected'),snap=>api.connected=snap.val()===true);
   return api;
 }
 async function leave(){
   const r=session;session=null;if(!r)return;
   r.stop?.();clearTimeout(r.deadline);
   if(!r.live)return;
   try{await r.erase();await r.off?.cancel()}catch{}
 }
 async function join(input,deck,cb){
   await leave();
   const host=!input,key=host?'a':'b',other=host?'b':'a',room=input||code();
   const r=session={room,host,key,seq:0};
   const active=()=>session===r;
   const api=await limit(init??=connect().catch(e=>{init=null;throw e}));
   if(!active())return;
   const {id,d,db}=api,root=d.ref(db,'runeVale/'+room),path=k=>d.child(root,k);
   const person={uid:id,deck:Vale.toString(deck)};
   const out=host?root:path('gone/b');
   r.erase=()=>host?d.remove(root):d.set(out,true);
   const pending=host?d.set(root,{a:person,born:d.serverTimestamp()}):d.set(path('b'),person);
   pending.then(()=>{if(!active())r.erase().catch(()=>{})},()=>{});
   await limit(pending);
   r.live=true;
   if(!active())return;
   r.off=d.onDisconnect(out);
   await limit(host?r.off.remove():r.off.set(true));
   if(!active())return;
   r.send=async(id,x,y)=>{
     if(!api.connected||!active()||!r.clock||r.seq>=100)throw Error('offline');
     const k='moves/'+key+'/m'+String(r.seq++).padStart(2,'0');
     await limit(d.set(path(k),{ts:d.serverTimestamp(),v:id.toString(16)+','+Math.round(x)+','+Math.round(y)}),6500);
   };
   const end=()=>{if(active())cb.disconnect()};
   r.deadline=setTimeout(end,host?900000:20000);
   if(host)cb.wait(room);
   r.stop=d.onValue(root,snap=>{
     if(!active())return;
     const val=snap.val();
     if(!val||val.gone?.[other]||val.gone?.[key]){end();return}
     if(!val.b)return;
     if(!val.start){
       if(host&&!r.starting){r.starting=true;d.set(path('start'),d.serverTimestamp()).catch(end)}
       return;
     }
     if(!r.engine){
       clearTimeout(r.deadline);
       r.clock=()=>Date.now()+api.delta-r.start-Match.INTRO;
       r.engine=Match.replay(val);
       r.connected=()=>api.connected;
       r.start=val.start;r.engine.sync(val);
       cb.ready(r,host?0:1);
     }else{
       r.start=val.start;r.engine.sync(val);
     }
   },end);
 }
 return {join,leave,parse};
})();
