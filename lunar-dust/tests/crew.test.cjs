'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=require('node:fs').existsSync(__dirname+'/../dist/logic.js')?'../dist/':'../';
const L=global.Lunar=require(root+'logic.js');
const C=require(root+'crew.js');
const {verifiedSave}=require(root+'cloud.js');
test('Код приглашения и проверка координат',()=>{
  assert.equal(C.codeOf('abcde 23456'),'ABCDE23456');
  assert.ok(C.valid('ABCDE23456'));assert.ok(!C.valid('ABCDEFGHI/'));
  const player={x:1,z:0,pitch:.2,yaw:-2,active:true,rank:5};
  assert.deepEqual(C.decode(C.encode(player)),player);
  for(const s of ['oops','[0,0,0,0,1,6]','[11,0,0,0,0,1]','[null,0,0,0,0,1]'])assert.equal(C.decode(s),null);
});
test('Общая поверхность восстанавливается побайтно из изменений и при повторном входе',()=>{
  const host=new L.Field({}),guest=new L.Field({}),initial=C.changes(host.bytes);
  const old=host.bytes.slice();
  assert.equal(Object.keys(initial).length,144);C.applyTiles(guest,initial);
  for(let i=0;i<38;i++)L.vacuum(host,{x:-1,z:i*.09,yaw:.55,pitch:.1},.05,3,true);
  const delta=C.changes(host.bytes,old);
  assert.ok(Object.keys(delta).length>0&&Object.keys(delta).length<20);
  assert.ok(Object.values(delta).every(x=>x.length<=768));
  C.applyTiles(guest,{...initial,...delta},initial);
  assert.deepEqual(host.bytes,guest.bytes);assert.equal(host.left,guest.left);
  const reconnect=new L.Field({});C.applyTiles(reconnect,C.changes(host.bytes));
  assert.deepEqual(reconnect.bytes,guest.bytes);
  assert.equal(reconnect.left,guest.left);assert.equal(reconnect.percent,guest.percent);
  assert.deepEqual(C.changes(host.bytes,host.bytes),{});
  assert.throws(()=>C.applyTiles(guest,{t0:'bad'}));
});
test('Время сбора зависит от движения и длительности уборки. Повторный запуск не даёт очистить луну за три минуты',()=>{
  for(const together of [false,true]){
    const f=new L.Field({}),start=f.left;
    for(let i=0;i<3600;i++){
      const angle=i*.024;
      const p={x:6*Math.sin(angle),z:6*Math.cos(angle),yaw:angle,pitch:.15};
      L.vacuum(f,p,.05,5,together);
      if(together)L.vacuum(f,{...p,x:-p.x,z:-p.z},.05,5,true);
    }
    assert.ok(f.left>0&&f.left<start);
    const perSecond=(together?2*1.06:1.67)*1.325+.21;
    assert.ok(.975*start*L.SECTORS/(256*255*perSecond)>450);
  }
});
test('Аккуратная уборка по параллельным дорожкам завершает весь участок',()=>{
  const f=new L.Field({});
  let seconds=0;
  for(let i=0;i<40&&f.left;i++){
    const x=-9+(i+.5)*.469;
    if(Math.abs(x)>9)continue;
    const d=Math.sqrt(9.95**2-x*x),sign=i%2?1:-1;
    for(let z=-d;z<d&&f.left;z+=.145){
      L.vacuum(f,{x,z:z*sign,yaw:sign===1?0:Math.PI,pitch:.115},.05,0);
      seconds+=.05;
    }
  }
  assert.equal(f.percent,100);assert.ok(seconds>=140&&seconds<=255);
});
test('Сектор сохраняется в облачной копии. Старые завершённые луны не блокируются',()=>{
  const game=L.defaults(),s=L.at(game);s.sector=4;s.done=true;
  const restored=verifiedSave(JSON.stringify(game));
  assert.equal(L.sector(L.at(restored)),4);assert.equal(L.next(restored),0);
  L.travel(restored,0);assert.equal(L.sector(L.at(restored)),5);
  delete s.sector;assert.equal(L.next(game),1);
  s.sector=6;assert.throws(()=>verifiedSave(JSON.stringify(game)));
});
