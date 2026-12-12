'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=require('node:fs').existsSync(__dirname+'/../dist/logic.js')?'../dist/':'../';
const L=global.Lunar=require(root+'logic.js');
const Scene=require(root+'land.js');
const {verifiedSave,firebaseWebConfig,commitSave,sameSave}=require(root+'cloud.js');

test('Все восемь поверхностей имеют конечные высоты, корректные грани и разный слой пыли',()=>{
  const colours=new Set();
  for(let level=0;level<=L.LAST;level++){
    const s=Scene.landscape(level);
    assert.ok(s.points.every(Number.isFinite));
    assert.equal(s.points.length%3,0);
    assert.ok(s.terrainFaces>0&&s.terrainFaces<s.faces.length);
    assert.equal(s.faces.length%5,0);
    for(let i=0;i<s.faces.length;i+=5){
      for(let j=0;j<3;j++)assert.ok(s.faces[i+j]>=0&&3*s.faces[i+j]<s.points.length);
    }
    assert.equal(s.clean.length,Scene.TEX**2);
    assert.equal(s.dust.length,s.clean.length);
    const center=(Scene.TEX**2+Scene.TEX)/2;
    assert.notEqual(s.clean[center],s.dust[center]);
    colours.add(s.dust[center]);
    assert.ok(s.sparks.length>0&&s.sparks.every(p=>p.y>=s.height(p.x,p.z)));
    assert.ok(Number.isFinite(s.height(0,-6.45)));
  }
  assert.equal(colours.size,8);
});
test('Переход между 2D и 3D сохраняет маску, награды и координаты игрока',()=>{
  const g=L.defaults(),s=L.at(g),f=new L.Field(s);
  f.stroke({x:.1,y:.3},{x:.85,y:.45},L.radius(g));
  L.award(g,f,0);s.dust=L.pack(f.bytes);
  const old=JSON.stringify(g);
  s.walk=[0,-6.45,0,.115];
  assert.ok(sameSave(old,JSON.stringify(verifiedSave(JSON.stringify(g)))));
  s.walk=[1,2,-1,.3];
  assert.deepEqual(verifiedSave(JSON.stringify(g)),g);
  assert.ok(!sameSave(old,JSON.stringify(g)));
  s.walk[0]=10;
  assert.throws(()=>verifiedSave(JSON.stringify(g)));
  delete s.walk;
  s.dust='abc';
  assert.throws(()=>verifiedSave(JSON.stringify(g)));
});
test('Конфигурация веб-приложения проходит проверку без исполнения JavaScript',()=>{
  const value={projectId:'luna-test',appId:'1:123456:web:123456',apiKey:'X'.repeat(39)};
  const config=firebaseWebConfig('const firebaseConfig = {\n// web\n projectId: "luna-test", appId:"'+value.appId+'",apiKey:"'+value.apiKey+'",};');
  assert.deepEqual(config,{...value,authDomain:'luna-test.firebaseapp.com'});
  assert.throws(()=>firebaseWebConfig('{"type":"service_account"}'));
  assert.throws(()=>firebaseWebConfig({...value,projectId:undefined}));
  assert.throws(()=>firebaseWebConfig('{"projectId":alert(1)}'));
});
test('Модель транзакции Firestore исключает повторную запись и обнаруживает конфликт устройств',async()=>{
  let doc=null,writes=0;
  const driver={serverTimestamp:()=>42,runTransaction:(_,fn)=>fn({
    get:async()=>({exists:()=>!!doc,data:()=>doc}),set:(_,value)=>{doc=value;writes++;}
  })};
  const save=(game,rev)=>commitSave(null,null,driver,JSON.stringify(game),rev);
  const a=L.defaults(),b=L.defaults();
  assert.equal((await save(a,0)).revision,1);
  assert.equal((await save(verifiedSave(JSON.stringify(b)),0)).revision,1);
  assert.equal(writes,1);
  a.stars=10;
  assert.equal((await save(a,1)).revision,2);
  b.stars=5;
  assert.deepEqual((await save(b,1)).conflict,doc);
  assert.equal(JSON.parse(doc.payload).stars,10);
  assert.equal((await save(b,2)).revision,3);
  assert.equal(writes,3);
});
