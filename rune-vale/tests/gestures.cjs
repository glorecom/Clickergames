'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const handlers={},root={style:{}};
function listen(type,cb,options){handlers[type]={cb,options}}
const vv={scale:1,offsetLeft:0,offsetTop:0,addEventListener:listen};
let fit=0;
const ctx={
  window:{visualViewport:vv,addEventListener:listen,dispatchEvent(){fit++}},
  document:{getElementById:()=>root,addEventListener:listen},Event:class{},
  requestAnimationFrame:f=>f()
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../gestures.js'),'utf8'),ctx);
function event(type,timeStamp,x,y,where='',touches=0){
  let prevented=false;
  const target={closest(q){return q.split(',').includes(where)||(where==='#hand'&&q==='button,a')}};
  const e={timeStamp,cancelable:true,target,touches:{length:touches},changedTouches:[{clientX:x,clientY:y}],
    preventDefault(){prevented=true}};
  handlers[type].cb(e);
  if(prevented)assert.equal(handlers[type].options.passive,false);
  return prevented;
}
assert(!event('touchend',0,50,45));
assert(event('touchend',160,55,47));
assert(event('touchend',300,55,47,'#hand'));
assert(!event('touchend',400,55,290));
assert(!event('touchend',900,55,290));
assert(!event('touchend',970,55,290,'input'));
assert(!event('touchend',1000,55,290,'button'));
assert(!event('touchend',1170,55,290,'button'));
assert(event('dblclick',1300,50,45));
assert(event('gesturestart',1400,50,45));
assert(event('touchstart',1560,50,45,'',2));
vv.scale=2;vv.offsetLeft=42;vv.offsetTop=113;handlers.resize.cb();
assert.equal(root.style.transform,'translate(42px,113px) scale(0.5)');
vv.offsetTop=123;handlers.scroll.cb();assert.equal(fit,2);
vv.scale=1;handlers.resize.cb();assert.equal(root.style.transform,'');
assert.equal(fit,3);
console.log('Repeated touch, cards, buttons, input, multi-touch and viewport recovery OK');
