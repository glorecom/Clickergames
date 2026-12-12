'use strict';
// Sky and controls remain separate so pointer input works identically on both renderers.
class LunarGPU{
  constructor(surface){
    const c=document.createElement('canvas'),gl=c.getContext('webgl',{alpha:true,antialias:false,powerPreference:'high-performance'});
    if(!gl)throw Error('WebGL unavailable');
    this.gl=gl;this.canvas=c;
    const p=gl.createProgram();
    function attach(type,code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,`
      attribute vec3 world;
      attribute vec4 colour;
      uniform vec3 eye;
      uniform vec4 axes;
      uniform vec2 projection;
      varying vec4 paint;
      varying vec2 ground;
      void main(){
        vec3 a=world-eye;
        float z=a.x*axes.x+a.z*axes.y;
        float d=z*axes.z-a.y*axes.w;
        vec2 screen=vec2(a.x*axes.y-a.z*axes.x,a.y*axes.z+z*axes.w);
        gl_Position=vec4(screen*projection,1.001*d-.12,d);
        ground=world.xz;paint=colour;
      }`);
    attach(gl.FRAGMENT_SHADER,`
      precision highp float;
      uniform sampler2D cleanMap,dustMap,mask;
      varying vec4 paint;
      varying vec2 ground;
      void main(){
        if(paint.a>0.5){gl_FragColor=paint;return;}
        vec2 uv=ground/32.0+0.5;
        float a=dot(ground,ground)<81.0?texture2D(mask,ground/18.0+0.5).r:0.0;
        gl_FragColor=mix(texture2D(cleanMap,uv),texture2D(dustMap,uv),a);
      }`);
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);gl.enable(gl.DEPTH_TEST);
    for(const n of ['world','colour']){this[n]=gl.getAttribLocation(p,n);gl.enableVertexAttribArray(this[n]);}
    for(const n of ['eye','axes','projection'])this[n]=gl.getUniformLocation(p,n);
    this.tex=['cleanMap','dustMap','mask'].map((n,i)=>{
      gl.uniform1i(gl.getUniformLocation(p,n),i);gl.activeTexture(gl.TEXTURE0+i);
      const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
      return t;
    });
    this.land=gl.createBuffer();this.actor=gl.createBuffer();
    c.id='terrain';c.setAttribute('aria-hidden','true');surface.after(c);
  }
  upload(mesh,buffer,dynamic=false){
    const {faces,points}=mesh,g=this.gl;
    const bytes=faces.length/5*3*16;
    if(!dynamic||!this.scratch||this.scratch.byteLength<bytes)this.scratch=new ArrayBuffer(bytes);
    const pos=new Float32Array(this.scratch),colors=new Uint32Array(this.scratch);
    let n=0;
    for(let i=0;i<faces.length;i+=5){
      const color=faces[i+3]?0:faces[i+4];
      for(let j=0;j<3;j++){
        const k=faces[i+j]*3;
        pos[n++]=points[k];pos[n++]=points[k+1];pos[n++]=points[k+2];colors[n++]=color;
      }
    }
    g.bindBuffer(g.ARRAY_BUFFER,buffer);
    g.bufferData(g.ARRAY_BUFFER,new Uint8Array(this.scratch,0,bytes),dynamic?g.DYNAMIC_DRAW:g.STATIC_DRAW);
    if(!dynamic)this.scratch=null;
    return n/4;
  }
  setScene(scene,field){
    const g=this.gl;
    this.count=this.upload(scene,this.land);
    [scene.clean,scene.dust,field.bytes].forEach((a,i)=>{
      const size=i<2?Scene.TEX:Lunar.SIZE,fmt=i<2?g.RGBA:g.LUMINANCE;
      g.activeTexture(g.TEXTURE0+i);
      g.texImage2D(g.TEXTURE_2D,0,fmt,size,size,0,fmt,g.UNSIGNED_BYTE,new Uint8Array(a.buffer));
    });
  }
  draw(buffer,n){
    const g=this.gl;
    g.bindBuffer(g.ARRAY_BUFFER,buffer);
    g.vertexAttribPointer(this.world,3,g.FLOAT,false,16,0);
    g.vertexAttribPointer(this.colour,4,g.UNSIGNED_BYTE,true,16,12);
    g.drawArrays(g.TRIANGLES,0,n);
  }
  render(v,actor){
    const g=this.gl,e=v.eye,w=v.w,h=v.h;
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;g.viewport(0,0,w,h);}
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    g.uniform3f(this.eye,e.x,e.y,e.z);g.uniform4f(this.axes,v.sin,v.cos,v.cp,v.sp);
    g.uniform2f(this.projection,2*v.f/w,2*v.f/h);
    if(v.maskChanged){
      g.activeTexture(g.TEXTURE2);
      g.texSubImage2D(g.TEXTURE_2D,0,0,0,Lunar.SIZE,Lunar.SIZE,g.LUMINANCE,g.UNSIGNED_BYTE,v.field.bytes);
      v.maskChanged=false;
    }
    this.draw(this.land,this.count);
    if(actor)this.draw(this.actor,this.upload(actor,this.actor,true));
  }
}
