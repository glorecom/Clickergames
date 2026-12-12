'use strict';
// The initial local transaction value can be null even when the server has a save.
// Keep a listener alive through the transaction to seed the cache. Never trust a
// stale revision, even if a different device writes during this operation.
const LunarRealtime=(()=>{
  function check(record){
    if(record===null)return null;
    if(!record||!Number.isSafeInteger(record.revision)||record.revision<1)throw Error('bad-save');
    verifiedSave(record.payload);
    return record;
  }
  function listenUntil(driver,ref,accept,timeout=14000){
    let cancel=()=>{},timer;
    const promise=new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('timeout')),timeout);
      cancel=driver.onValue(ref,snapshot=>{
        if(accept(snapshot))resolve(snapshot);
      },reject);
    });
    return {promise,stop(){clearTimeout(timer);cancel();}};
  }
  async function connected(driver,db){
    const live=listenUntil(driver,driver.ref(db,'.info/connected'),s=>s.val()===true);
    try{await live.promise;}finally{live.stop();}
  }
  async function read(driver,db,ref){
    await connected(driver,db);
    const snap=await driver.get(ref);
    return check(snap.val());
  }
  async function write(driver,db,ref,raw,revision){
    verifiedSave(raw);
    await connected(driver,db);
    const live=listenUntil(driver,ref,()=>true);
    const compare=value=>{
      const current=check(value);
      if(current&&sameSave(current.payload,raw))return {revision:current.revision};
      if((current?.revision??0)!==revision)return {conflict:current||{revision:0,payload:null}};
      return null;
    };
    try{
      const cached=compare((await live.promise).val());
      if(cached)return cached;
      let aborted;
      const result=await driver.runTransaction(ref,value=>{
        aborted=compare(value);
        if(aborted)return;
        return {revision:revision+1,payload:raw,updatedAt:driver.serverTimestamp()};
      },{applyLocally:false});
      if(!result.committed){
        if(aborted)return aborted;
        throw Error('sync-failed');
      }
      return {revision:result.snapshot.val().revision};
    }finally{live.stop();}
  }
  return {connected,read,write};
})();
if(typeof module!=='undefined')module.exports=LunarRealtime;
