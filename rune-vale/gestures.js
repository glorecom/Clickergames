'use strict';
// Combat uses Pointer Events. Suppress only the browser's secondary gestures,
// never the pointer events that place a card or finish a drag.
(()=>{
  const root=document.getElementById('gameRoot');
  if(!root)return;
  const opts={capture:true,passive:false};
  const form=el=>el.closest('input,textarea,select,label,audio,[contenteditable]');
  const cancel=e=>{if(e.cancelable&&!form(e.target))e.preventDefault()};
  for(const name of ['dblclick','gesturestart','gesturechange','gestureend'])
    document.addEventListener(name,cancel,opts);
  let last=-Infinity,x=0,y=0;
  document.addEventListener('touchstart',e=>{
    if(e.touches.length>1){last=-Infinity;cancel(e)}
  },opts);
  document.addEventListener('touchcancel',()=>{last=-Infinity},{passive:true});
  document.addEventListener('touchend',e=>{
    if(e.touches.length||e.changedTouches.length!==1||form(e.target)){last=-Infinity;return}
    const p=e.changedTouches[0],now=e.timeStamp;
    const second=now-last>=0&&now-last<380&&(x-p.clientX)**2+(y-p.clientY)**2<42*42;
    x=p.clientX;y=p.clientY;last=now;
    // Buttons in scrollable dialogs retain their native click. For cards and
    // the field, pointerup has already handled the tap, including a second tap.
    if(second&&(!e.target.closest('button,a')||e.target.closest('#hand')))cancel(e);
  },opts);

  // iOS web views can override viewport directives. Keep the whole game
  // inside the visible rectangle even if the host zooms an already open tab.
  const vv=window.visualViewport;
  if(!vv)return;
  let previous='',scheduled=false;
  function fit(){
    scheduled=false;
    const zoom=vv.scale||1;
    const transform=zoom>1.005?
      'translate('+vv.offsetLeft+'px,'+vv.offsetTop+'px) scale('+(1/zoom)+')':'';
    if(previous===transform)return;
    previous=transform;
    root.style.transform=transform;
    window.dispatchEvent(new Event('glorefit'));
  }
  function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(fit)}}
  vv.addEventListener('resize',queue,{passive:true});
  vv.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('pageshow',queue);
  window.addEventListener('orientationchange',queue);
  fit();
})();
