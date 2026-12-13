'use strict';
// Mobile renderer. All combat art shares one texture and one ordered quad buffer.
// No per-hit texture uploads, shader compilation, readbacks or WebGL state changes.
function packGlore(images){
  // Sort by height and add a transparent gutter to isolate neighbouring poses.
  const sheet=document.createElement('canvas'),coords=new Map(),W=2048;

  let left=1,top=1,row=0;
  images.sort((a,b)=>b.height-a.height);
  for(const image of images){
    if(left+image.width+1>W){top+=row+2;row=0;left=1}
    coords.set(image,{x:left,y:top,w:image.width,h:image.height});
    row=Math.max(row,image.height);left+=image.width+2;
  }
  const H=top+row+1;

  sheet.width=W;sheet.height=H;
  const pen=sheet.getContext('2d');
  for(const [image,r] of coords){
    pen.drawImage(image,r.x,r.y);
    r.u=(r.x+.5)/W;r.v=(r.y+.5)/H;
    r.s=(r.x+image.width-.5)/W;r.t=(r.y+image.height-.5)/H;
  }
  return {sheet,coords};
}
// Render idle and walking samples once before trusting the accelerated layer.
// A successful texture upload alone doesn't prove the sprite pixels survived.
function gloreProbe(samples,draw,read){
  if(!samples.length)return true;
  const w=samples.length*12,h=12;
  draw(w,h);
  const pixels=read(w,h);
  for(let i=0;i<samples.length;i++){
    let ink=0;
    for(let y=0;y<h;y++)for(let x=0;x<12;x++)
      if(pixels[(y*w+i*12+x)*4+3]>64)ink++;
    if(ink<3)return false;
  }
  return true;
}
function createGloreBatch(canvas,sheet,coords,samples=[]){

  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,
    premultipliedAlpha:true,powerPreference:'default'});
  if(!gl)return null;
  let alive=true;
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();alive=false;canvas.hidden=true;
  });
  const shader=(type,source)=>{
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);return sh;
  };
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`
    attribute vec2 position;
    attribute vec2 texcoord;
    attribute vec4 tint;
    varying highp vec2 uv;
    varying mediump vec4 color;
    void main(){
      gl_Position=vec4(position*vec2(.005,-.004)+vec2(-1.,1.),0.,1.);
      uv=texcoord;
      color=tint;
    }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform sampler2D sheet;
    varying highp vec2 uv;
    varying mediump vec4 color;
    void main(){gl_FragColor=texture2D(sheet,uv)*color;}`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if(Math.max(sheet.width,sheet.height)>max)return null;
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
  if(sheet.close)sheet.close();else sheet.width=sheet.height=1;
  const maxQuads=1024,points=new Float32Array(maxQuads*32),indices=new Uint16Array(maxQuads*6);
  for(let i=0;i<maxQuads;i++){
    const j=i*4;indices.set([j,j+1,j+2,j+2,j+1,j+3],i*6);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());

  for(const [name,n,start] of [['position',2,0],['texcoord',2,8],['tint',4,16]]){
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,32,start);
  }
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);
  if(gl.getError()!==gl.NO_ERROR)return null;
  let used=0;
  function flush(){
    if(!used)return;
    // Replacing the store lets the GPU finish the preceding draw without a read/write stall.
    gl.bufferData(gl.ARRAY_BUFFER,points.subarray(0,used),gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES,used/32*6,gl.UNSIGNED_SHORT,0);
    used=0;
  }
  function begin(w,h){
    if(!alive)return false;
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
      gl.viewport(0,0,w,h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);used=0;
    return true;
  }
  function quad(tile,x,y,w,h,angle=0,flip=false,pivot=.5,rgb=0xffffff,alpha=1){
    if(w<=0||h<=0||alpha<=0)return;
    if(used===points.length)flush();
    const tex=coords.get(tile);
    const c=angle?Math.cos(angle):1,s=angle?Math.sin(angle):0;
    const ax=w*c,ay=w*s,bx=-h*s,by=h*c;
    x-=ax*.5+bx*pivot;y-=ay*.5+by*pivot;
    const u=flip?tex.s:tex.u,v=flip?tex.u:tex.s;
    const red=(rgb>>16)*alpha/255,green=((rgb>>8)&255)*alpha/255,blue=(rgb&255)*alpha/255;
    for(let i=0;i<4;i++){
      const right=i&1,lower=i>>1;
      points[used++]=x+right*ax+lower*bx;points[used++]=y+right*ay+lower*by;
      points[used++]=right?v:u;points[used++]=lower?tex.t:tex.v;
      points[used++]=red;points[used++]=green;points[used++]=blue;points[used++]=alpha;
    }
  }
  if(typeof gl.drawingBufferWidth==='number'&&!gloreProbe(samples,(w,h)=>{
    begin(w,h);
    samples.forEach((tile,i)=>quad(tile,(i+.5)*400/samples.length,250,400/samples.length,500));
    flush();
  },(w,h)=>{
    const data=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return data;
  }))return {failed:true,begin:()=>false};
  return {begin,quad,flush,get failed(){return !alive},mode:'WebGL'};
}

// Keep input, sound and the game clock on the main thread. The painter receives
// only sprite numbers and transforms, never graphs of game objects or pixels.
function createGloreRenderer(canvas,images,samples=[]){
  const {sheet,coords}=packGlore(images);
  const local=()=>createGloreBatch(canvas,sheet,coords,samples);
  if(!canvas.transferControlToOffscreen||typeof Worker!=='function'||typeof createImageBitmap!=='function')return local();
  // On WebKit, avoid ferrying a full set of transforms between two event
  // loops if we can submit the atlas directly in one GPU draw call.
  const apple=typeof navigator!=='undefined'&&(/iPad|iPhone|iPod/.test(navigator.userAgent)||
    navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(apple){
    const direct=local();
    if(direct)return direct;
  }
  let worker;
  try{worker=new Worker('painter.js?v=6.8')}catch{return local()}
  const keys=new Map(images.map((im,i)=>[im,i]));
  const pool=[new Float32Array(5120),new Float32Array(5120)];
  let ready=false,dead=false,transferred=false,w=0,h=0,used=0,cmd,lastAck=0;
  let backup=null,recovering=false;
  const proxy={
    waiting:true,mode:"Worker",get failed(){return backup?backup.failed:dead},
    begin(width,height){
      if(backup)return backup.begin(width,height);
      if(!ready||dead)return false;
      // If the worker stalls, keep presenting current positions locally. Drain
      // both old messages before displaying the first fresh worker frame.
      if(!pool.length&&performance.now()-lastAck>55){
        recovering=true;proxy.waiting=true;
        if(performance.now()-lastAck>1200)fail();
      }
      if(recovering){
        if(pool.length<2)return false;
        recovering=false;
      }
      w=width;h=height;used=0;cmd=pool.pop();
      return true;
    },
    quad(tile,x,y,width,height,angle=0,flip=false,pivot=.5,rgb=0xffffff,alpha=1){
      if(backup)return backup.quad(tile,x,y,width,height,angle,flip,pivot,rgb,alpha);
      if(!cmd||width<=0||height<=0||alpha<=0)return;
      if(used===cmd.length){const larger=new Float32Array(used*2);larger.set(cmd);cmd=larger}
      cmd[used++]=keys.get(tile);cmd[used++]=x;cmd[used++]=y;cmd[used++]=width;cmd[used++]=height;
      cmd[used++]=angle;cmd[used++]=+flip;cmd[used++]=pivot;cmd[used++]=rgb;cmd[used++]=alpha;
    },
    flush(){
      if(backup)return backup.flush();
      if(!cmd)return false;
      if(pool.length===1)lastAck=performance.now();
      worker.postMessage({cmd,used,w,h},[cmd.buffer]);
      return true;
    }
  };
  const timer=setTimeout(()=>{if(!ready)fail()},8000);
  function fail(){
    if(dead)return;
    dead=true;ready=false;canvas.hidden=true;worker.terminate();clearTimeout(timer);
    if(!transferred){
      try{backup=local();proxy.waiting=false}catch{}
    }
  }
  worker.onerror=worker.onmessageerror=fail;
  worker.onmessage=({data})=>{
    if(data.error)return fail();
    if(data.ready){clearTimeout(timer);proxy.mode=data.mode||'Worker';ready=true;return}
    if(data.cmd){
      pool.push(data.cmd);lastAck=performance.now();
      if(!recovering)proxy.waiting=false;
    }
  };
  createImageBitmap(sheet).then(bitmap=>{
    if(dead){bitmap.close();return}
    const target=canvas.transferControlToOffscreen();
    transferred=true;
    worker.postMessage({target,bitmap,samples:samples.map(im=>keys.get(im)),rects:images.map(im=>coords.get(im))},[target,bitmap]);
    sheet.width=sheet.height=1;
  }).catch(fail);
  return proxy;
}
