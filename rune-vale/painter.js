'use strict';
importScripts('batch.js?v=6.8');
let painter;
self.onmessage=({data})=>{
  if(data.target){
    const {target,bitmap,rects,samples=[]}=data;
    const coords=new Map(rects.map((r,i)=>[i,r]));
    const gl=createGloreBatch(target,bitmap,coords,samples);
    painter=gl||blitter(target,bitmap,rects,samples);
    self.postMessage(painter&&!painter.failed?{ready:true,mode:gl?'WebGL · Worker':'2D · Worker'}:{error:true});
    return;
  }
  const {cmd,used,w,h}=data;
  if(!painter.begin(w,h)){self.postMessage({error:true});return}
  for(let i=0;i<used;i+=10)
    painter.quad(cmd[i],cmd[i+1],cmd[i+2],cmd[i+3],cmd[i+4],cmd[i+5],cmd[i+6],cmd[i+7],cmd[i+8],cmd[i+9]);
  painter.flush();
  self.postMessage({cmd},[cmd.buffer]);
};

// Browsers without worker WebGL can still paint the same atlas off-thread.
function blitter(canvas,sheet,tiles,samples){
  const p=canvas.getContext('2d');
  if(!p)return null;
  let sx,sy;
  const colors=new Map(),tinted=new Map();
  function color(rgb){
    if(!colors.has(rgb))colors.set(rgb,'#'+rgb.toString(16).padStart(6,'0'));
    return colors.get(rgb);
  }
  function tint(id,r,rgb){
    const key=id*16777216+rgb;
    if(tinted.has(key))return tinted.get(key);
    const t=new OffscreenCanvas(r.w,r.h),c=t.getContext('2d');
    c.drawImage(sheet,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
    c.globalCompositeOperation='source-in';c.fillStyle=color(rgb);c.fillRect(0,0,r.w,r.h);
    tinted.set(key,t);return t;
  }
  function begin(w,h){
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    sx=w/400;sy=h/500;
    p.setTransform(1,0,0,1,0,0);p.clearRect(0,0,w,h);
    return !p.isContextLost?.();
  }
  function quad(id,x,y,w,h,angle,flip,pivot,rgb,alpha){
    const tile=tiles[id];
    const c=angle?Math.cos(angle):1,s=angle?Math.sin(angle):0,k=flip?-1:1;
    p.setTransform(k*c*sx,k*s*sy,-s*sx,c*sy,x*sx,y*sy);
    p.globalAlpha=alpha;
    if(tile.w===4&&tile.h===4){
      p.fillStyle=color(rgb);p.fillRect(-w/2,-h*pivot,w,h);
    }else if(rgb!==0xffffff&&tile.w!==32){
      p.drawImage(tint(id,tile,rgb),-w/2,-h*pivot,w,h);
    }else p.drawImage(sheet,tile.x,tile.y,tile.w,tile.h,-w/2,-h*pivot,w,h);
  }
  if(!gloreProbe(samples,(w,h)=>{
    begin(w,h);
    samples.forEach((id,i)=>quad(id,(i+.5)*400/samples.length,250,400/samples.length,500,0,false,.5,0xffffff,1));
  },(w,h)=>p.getImageData(0,0,w,h).data))return null;
  return {begin,quad,flush(){}};
}
