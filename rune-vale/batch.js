'use strict';
// Mobile renderer. All combat art shares one texture and one ordered quad buffer.
// No per-hit texture uploads, shader compilation, readbacks or WebGL state changes.
function createGloreBatch(canvas,images){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,
    premultipliedAlpha:true,powerPreference:'low-power'});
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
    varying mediump vec2 uv;
    varying mediump vec4 color;
    void main(){
      gl_Position=vec4(position*vec2(.005,-.004)+vec2(-1.,1.),0.,1.);
      uv=texcoord;
      color=tint;
    }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform sampler2D sheet;
    varying mediump vec2 uv;
    varying mediump vec4 color;
    void main(){gl_FragColor=texture2D(sheet,uv)*color;}`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  // Sort by height and add a transparent gutter to isolate neighbouring poses.
  const sheet=document.createElement('canvas'),coords=new Map(),W=2048;
  const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if(max<W)return null;
  let left=1,top=1,row=0;
  images.sort((a,b)=>b.height-a.height);
  for(const image of images){
    if(left+image.width+1>W){top+=row+2;row=0;left=1}
    coords.set(image,{x:left,y:top});
    row=Math.max(row,image.height);left+=image.width+2;
  }
  const H=top+row+1;
  if(H>max)return null;
  sheet.width=W;sheet.height=H;
  const pen=sheet.getContext('2d');
  for(const [image,r] of coords){
    pen.drawImage(image,r.x,r.y);
    r.u=(r.x+.5)/W;r.v=(r.y+.5)/H;
    r.s=(r.x+image.width-.5)/W;r.t=(r.y+image.height-.5)/H;
  }
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
  sheet.width=sheet.height=1;
  const maxQuads=1024,points=new Float32Array(maxQuads*32),indices=new Uint16Array(maxQuads*6);
  for(let i=0;i<maxQuads;i++){
    const j=i*4;indices.set([j,j+1,j+2,j+2,j+1,j+3],i*6);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,points.byteLength,gl.DYNAMIC_DRAW);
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
    gl.bufferSubData(gl.ARRAY_BUFFER,0,points.subarray(0,used));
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
  return {begin,quad,flush};
}
