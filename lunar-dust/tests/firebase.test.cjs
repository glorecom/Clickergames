'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=require('node:fs').existsSync(__dirname+'/../dist/logic.js')?'../dist/':'../';
global.window={};
global.Lunar=require(root+'logic.js');
const cloud=require(root+'cloud.js');
global.verifiedSave=cloud.verifiedSave;
global.sameSave=cloud.sameSave;
const rt=require(root+'realtime.js');
require(root+'firebase-config.js');

test('Публичная конфигурация выбирает Realtime Database только на домене Firebase',()=>{
  const config=cloud.firebaseWebConfig(window.LUNAR_FIREBASE);
  assert.equal(config.projectId,'clicker-8ad8b');
  assert.equal(config.databaseURL,'https://clicker-8ad8b-default-rtdb.firebaseio.com');
  for(const url of ['https://example.com','http://test.firebaseio.com','https://test.firebaseio.com@bad.example','https://test.firebaseio.com/x']){
    assert.throws(()=>cloud.firebaseWebConfig({...config,databaseURL:url}));
  }
  assert.deepEqual(Object.keys(require('../database.rules.json').rules),['lunarDustSaves','lunarRooms']);
});

function model(initial=null){
  const snapshot=value=>({val:()=>value});
  const sdk={
    listeners:0,writes:0,record:initial,ref:(_,path)=>path,
    onValue(path,next,fail){
      sdk.listeners++;
      if(path==='.info/connected')next(snapshot(true));
      else if(sdk.denied)fail(new Error('permission_denied'));
      else next(snapshot(sdk.record));
      return ()=>sdk.listeners--;
    },
    get:async()=>snapshot(sdk.record),
    serverTimestamp:()=>777,
    async runTransaction(path,change,options){
      assert.equal(options.applyLocally,false);
      let value=change(sdk.record);
      if(sdk.race){
        sdk.record=sdk.race;
        value=change(sdk.record);
      }
      if(value===undefined)return {committed:false,snapshot:snapshot(sdk.record)};
      sdk.record=value;sdk.writes++;
      return {committed:true,snapshot:snapshot(value)};
    }
  };
  return sdk;
}
const encode=stars=>JSON.stringify({...Lunar.defaults(),stars});
const ref='lunarDustSaves/example';
test('Запись и чтение прогресса, дубликат и обновление одной версии',async()=>{
  const db=model();
  assert.equal(await rt.read(db,null,ref),null);
  assert.equal((await rt.write(db,null,ref,encode(3),0)).revision,1);
  assert.deepEqual(await rt.read(db,null,ref),{payload:encode(3),revision:1,updatedAt:777});
  assert.equal((await rt.write(db,null,ref,encode(3),0)).revision,1);
  assert.equal(db.writes,1);
  assert.equal((await rt.write(db,null,ref,encode(9),1)).revision,2);
  assert.equal(db.listeners,0);
});
test('Конфликт обнаруживается до записи и при серверном повторе транзакции',async()=>{
  const db=model({revision:2,payload:encode(10)});
  assert.equal((await rt.write(db,null,ref,encode(4),1)).conflict.revision,2);
  db.race={revision:3,payload:encode(14)};
  assert.deepEqual((await rt.write(db,null,ref,encode(13),2)).conflict,db.race);
  assert.equal(db.record.payload,encode(14));
  assert.equal(db.writes,0);
  assert.equal(db.listeners,0);
});
test('Запрет правил и повреждённая версия не приводят к перезаписи',async()=>{
  const db=model({revision:1,payload:'broken'});
  await assert.rejects(rt.read(db,null,ref));
  await assert.rejects(rt.write(db,null,ref,encode(0),1));
  db.denied=true;
  await assert.rejects(rt.write(db,null,ref,encode(0),1),/permission_denied/);
  assert.equal(db.listeners,0);
  assert.equal(db.writes,0);
});
