'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const rules=JSON.parse(read('rules.fragment.json')).runeValeTraining;
const code=read('game.js'),memory=new Map(),Vault={user:null};
const Vale=require('../battle.js');
const fake={classList:{toggle(){}}};
const env={Vault,Vale,cards:Vale.cards,$:id=>['choice','smithDone'].includes(id)?null:fake,toast(){},Sound:{sample(){}},localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}};
const game=vm.runInNewContext(code.slice(code.indexOf('const localPlayer='),code.indexOf('function forge('))+
  '\n;({upgrade,purse,openGold,isOwner,ownerUid,pay,encodeGold,applyGuestBalance})',env);
const admin=game.ownerUid;
const auth=(uid,age=0)=>({uid,token:{firebase:{sign_in_provider:'password'},auth_time:1000-age}});
const evaluate=(rule,values)=>vm.runInNewContext(rule,{now:1000000,...values});
const accounts=new Map();
const wrap=v=>({child:k=>({val:()=>v[k]}),hasChildren:ks=>ks.every(k=>k in v),val:()=>v,exists:()=>!!v});
function allows(uid,who,next,prev){
  const values={$uid:uid,auth:who,data:wrap(prev),newData:wrap(next),root:{child:()=>({child:()=>wrap({alias:uid})})}};
  return evaluate(rules.$uid['.write'],values)&&evaluate(rules.$uid['.validate'],values);
}
let listener;
const d={onValue:(ref,cb)=>{listener=cb},ref:(_,key)=>key.split('/')[1],get:async k=>wrap(accounts.get(k)),set:async(k,next)=>{
 assert(allows(k,auth(Vault.user.uid),next,accounts.get(k)));
 const pattern=rules.$uid.levels['.validate'].split('/')[1];assert(new RegExp(pattern).test(next.levels));
 accounts.set(k,next);
}};
async function login(uid){
 Vault.user={uid,saved:{alias:uid},api:{d}};
 await game.openGold();
}
(async()=>{
 for(const a of [null,auth('guest'),auth('glorecom'),auth(admin,301)])
   assert(!evaluate(rules['.read'],{auth:a}));
 assert(evaluate(rules['.read'],{auth:auth(admin)}));
 assert(!evaluate(rules.$uid['.read'],{$uid:'a',auth:auth('b')}));
 assert(evaluate(rules.$uid['.read'],{$uid:'a',auth:auth('a')}));
 memory.set('glore.training.1.a',JSON.stringify({gold:220,levels:[3]}));
 await login('a');assert.equal(game.purse().levels[0],3);assert(game.upgrade(0));
 await new Promise(setImmediate);assert.equal(accounts.get('a').gold,70);
 await login('b');assert.equal(game.purse().gold,150);assert.equal(game.purse().levels[0],1);
 const prev=accounts.get('b');
 assert(!allows('b',auth(admin),{...prev,rev:2},prev));
 assert(!allows('b',auth('b'),{...prev,rev:2,gold:10000},prev));
 assert(!allows('b',auth('b'),prev,prev));
 const plus={...prev,rev:2,gold:prev.gold+50};
 assert(allows('b',auth(admin),plus,prev));
 assert(!allows('b',auth(admin,301),plus,prev));
 assert(!allows('b',auth(admin),{...plus,levels:'999'},prev));
 assert(!allows('b',auth(admin),{...plus,rev:1},prev));
 assert(!allows('b',auth(admin),{...plus,gold:prev.gold+1000001},prev));
 listener(wrap(plus));assert.equal(game.purse().gold,plus.gold);
 listener(wrap(prev));assert.equal(game.purse().gold,plus.gold);
 await login(admin);assert(game.isOwner());
 const grant={...game.encodeGold(Vault.user,2),gold:10150};
 assert(!allows(admin,auth(admin,301),grant,accounts.get(admin)));
 await d.set(admin,grant);
 memory.clear();await login(admin);assert.equal(game.purse().gold,10150);
 await login('a');assert.equal(game.purse().levels[0],4);assert(!game.isOwner());
 accounts.set('legacy',{alias:'legacy',gold:150,rev:1,levels:'3'+'1'.repeat(15)});
 await login('legacy');assert.equal(game.purse().levels[0],3);assert.equal(game.purse().levels[19],1);
 assert(game.upgrade(19));await new Promise(setImmediate);
 assert.equal(accounts.get('legacy').levels,'3'+'1'.repeat(18)+'2'+'1111');
 memory.clear();await login('legacy');assert.equal(game.purse().levels[19],2);
 accounts.set('prior',{alias:'prior',gold:150,rev:1,levels:'1'.repeat(19)+'4'});
 await login('prior');assert.equal(game.purse().levels[19],4);assert(game.upgrade(23));
 await new Promise(setImmediate);assert.equal(accounts.get('prior').levels,'1'.repeat(19)+'41112');
 Vault.user=null;
 game.applyGuestBalance('tag',50);assert.equal(game.purse().gold,200);
 game.applyGuestBalance('tag',50);assert.equal(game.purse().gold,200);
 game.applyGuestBalance('tag',-30);assert.equal(game.purse().gold,120);
 console.log('Training: migration, switching profiles, storage, revision, owner read/grant & expiry OK');
})().catch(e=>{console.error(e);process.exitCode=1});
