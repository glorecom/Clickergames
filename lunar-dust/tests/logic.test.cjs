'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require(require('node:fs').existsSync(__dirname+'/../dist/logic.js')?'../dist/logic.js':'../logic.js');
const run=(game,f,a,b)=>{
  const old=f.percent; f.stroke(a,b,L.radius(game));
  return L.award(game,f,old);
};
function finish(g,f){
  let gifts=0, wins=0;
  for(let j=0;j<=16;j++){
    const result=run(g,f,{x:0,y:j/16},{x:1,y:j/16});
    if(result.found)gifts++;
    if(result.won)wins++;
  }
  assert.equal(f.percent,100); assert.equal(wins,1);
  return gifts;
}
test('Касание, длинный взмах и точное восстановление маски',()=>{
  const g=L.defaults(),f=new L.Field(L.at(g));
  assert.equal(f.percent,0);
  const a={x:.1,y:.3},b={x:.85,y:.45};
  run(g,f,a,a);assert.ok(f.progress>0);
  run(g,f,a,b);const left=f.left,reward=g.stars;
  assert.ok(reward>0);
  run(g,f,a,b);assert.equal(f.left,left);assert.equal(g.stars,reward);
  L.at(g).dust=L.pack(f.bytes);
  const loaded=new L.Field(L.at(JSON.parse(JSON.stringify(g))));
  assert.deepEqual(loaded.bytes,f.bytes);assert.equal(loaded.left,left);
  assert.throws(()=>new L.Field({dust:'aA=='}));
});
test('Восемь уровней, защита закрытых лун и новый круг',()=>{
  const g=L.defaults();
  const perMoon=L.SECTORS*100+25;
  assert.equal(L.SECTORS,6);
  for(let n=0;n<8;n++){
    for(let i=0;i<L.SECTORS;i++){
      assert.ok(L.travel(g,n));
      assert.equal(L.sector(L.at(g)),i);
      assert.equal(L.travel(g,n+1),false);
      const f=new L.Field(L.at(g));
      assert.equal(finish(g,f),i===0?1:0);
      assert.equal(new L.Field(L.at(g)).percent,100);
      assert.equal(L.award(g,f,0).earned,0);
      if(i<L.SECTORS-1){
        assert.equal(L.next(g),n);assert.equal(g.unlocked,n);
        assert.equal(g.stars,n*perMoon+(i+1)*100);
      }
    }
    assert.equal(g.stars,(n+1)*perMoon);
    assert.equal(L.next(g),(n+1)%8);
  }
  assert.ok(g.slots.every(s=>s.found && s.cleared===1));
  for(let i=0;i<L.SECTORS;i++){
    assert.ok(L.travel(g,0));
    const replay=new L.Field(L.at(g));
    assert.equal(replay.percent,0);assert.equal(finish(g,replay),0);
  }
  assert.equal(L.at(g).cleared,2);assert.equal(g.stars,9*perMoon);
});
test('Покупки, баланс и пределы 15 улучшений',()=>{
  const g=L.defaults(),base=L.radius(g);
  assert.equal(L.tryBuy(g,0),false);
  g.stars=18;assert.ok(L.tryBuy(g,0));assert.equal(g.stars,0);
  assert.ok(L.radius(g)>base);
  g.stars=5000;
  for(let j=0;j<3;j++){
    for(let i=g.ranks[j];i<5;i++){
      const before=g.stars,cost=L.price(g,j);assert.ok(L.tryBuy(g,j));
      assert.equal(g.stars,before-cost);
    }
    assert.equal(L.tryBuy(g,j),false);
  }
  assert.deepEqual(g.ranks,[5,5,5]);assert.equal(L.bonus(g),100);
  const old=g.stars;
  for(let i=0;i<L.SECTORS;i++){L.travel(g,0);finish(g,new L.Field(L.at(g)));}
  assert.equal(g.stars-old,L.SECTORS*200+25);
});
test('Помощник всегда выбирает участок с пылью и завершает уборку',()=>{
  const g=L.defaults(), f=new L.Field(L.at(g));
  let seed=5;
  for(let i=0;i<650 && f.left;i++){
    const p=f.spot(()=>((seed=Math.imul(seed,48271)>>>0)/4294967296));
    const old=f.left; run(g,f,p,p);assert.ok(f.left<old);
  }
  assert.equal(f.percent,100);assert.equal(g.stars,100);assert.equal(g.unlocked,0);
});
