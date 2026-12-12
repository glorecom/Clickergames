'use strict';
// A depth-buffered software renderer. No remote engine or WebGL context is required.
class MoonView {
 constructor(canvas,sky){
   this.canvas=canvas; this.ctx=canvas.getContext('2d',{alpha:false});
   this.sky=sky; this.buffer=document.createElement('canvas');
   this.off=this.buffer.getContext('2d');
   this.startScale=1; this.frames=0;
 }
 setScene(scene,field){
   this.scene=scene;this.field=field;
   const length=scene.points.length/3;
   for(const name of ['px','py','inv','u','v']) this[name]=new Float32Array(length);
   this.out=new Uint8Array(length);
 }
 resize(){
   const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
   const dpi=Math.min(devicePixelRatio||1.0,2,Math.sqrt(2350000/(w*h)));
   this.w=this.canvas.width=Math.round(w*dpi);this.h=this.canvas.height=Math.round(h*dpi);
   this.dpi=this.w/w;this.f=Math.max(Math.min(this.h*.754,this.w*1.04),this.w*.586);
   this.backdrop=null;
 }
 allocate(moving){
   const cap=moving?this.startScale*500000:1460000;
   const k=Math.min(1,Math.sqrt(cap/(this.w*this.h)));
   const w=Math.round(this.w*k),h=Math.round(this.h*k);
   if(w===this.W && h===this.H)return;
   this.W=this.buffer.width=w;this.H=this.buffer.height=h;
   this.pixels=this.off.createImageData(w,h);
   this.rgba=new Uint32Array(this.pixels.data.buffer);
   this.depth=new Float32Array(w*h);
 }
 project(x,y,z){
   const a=x-this.eye.x,b=z-this.eye.z,c=y-this.eye.y,forward=b*this.cos+a*this.sin;
   const d=forward*this.cp-c*this.sp;
   if(d<.09)return null;
   const f=this.f/d;
   return {x:this.w*.5+(a*this.cos-b*this.sin)*f,y:this.h*.5-(c*this.cp+forward*this.sp)*f,scale:f,d};
 }
 visible(p){
   if(!p||p.x<0||p.y<0||p.x>=this.w||p.y>=this.h)return false;
   return this.depth[(p.x*this.W/this.w|0)+(p.y*this.H/this.h|0)*this.W]<1/Math.max(.05,p.d-.12);
 }
 background(){
   const {w,h,f,ctx,eye}=this;
   const horizon=h*.5-this.sp/this.cp*f;
   ctx.fillStyle='#080e31';ctx.fillRect(0,0,w,h);
   if(!this.sky.naturalWidth || horizon<0)return;
   // Cylindrical panorama. Fill the return seam with the star field, not a second Earth.
   const img=this.sky,sw=img.naturalWidth,sh=img.naturalHeight;
   const skyH=Math.min(h*.386,w*.625),skyW=skyH*sw/sh;
   const earthX=Math.min(w*.674,w*.5+skyH*.515),end=horizon+skyH*.024,top=end-skyH;
   const tau=2*Math.PI;
   const yaw=eye.yaw-tau*Math.round(eye.yaw/tau);
   const x0=earthX-skyW*.666-yaw*f;
   // Join the two outer edges with a mirrored, blended section of star texture.
   if(!this.backdrop){
     const piece=document.createElement('canvas'),pw=piece.width=720,ph=piece.height=462;
     const c=piece.getContext('2d');

     const mid=document.createElement('canvas');mid.width=pw;mid.height=ph;
     const m=mid.getContext('2d');
     m.setTransform(-1,0,0,1,pw,0);
     m.drawImage(img,0,0,sw*.454,sh,0,0,pw,ph);
     c.save();c.translate(pw,0);c.scale(-1,1);
     c.drawImage(img,sw*.833,0,sw*.167,sh,0,0,pw,ph);c.restore();
     m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='destination-in';
     const blend=m.createLinearGradient(0,0,pw*.58,0);blend.addColorStop(0,'#0000');blend.addColorStop(1,'#000');
     m.fillStyle=blend;m.fillRect(0,0,pw,ph);c.drawImage(mid,0,0);
     this.backdrop=piece;
   }
   for(let rot=-1;rot<=1;rot++){
     const x=x0+rot*tau*f,span=tau*f-skyW;
     const pieces=Math.max(3,Math.round(span/(skyH*1.45)/2)*2+1),dist=span/pieces;
     for(let j=0;j<pieces;j++){
       const start=x+skyW+dist*j;
       if(start>w || start+dist<0)continue;
       if(j===0)ctx.drawImage(this.backdrop,start-1,top,dist+2,skyH);
       else{
          ctx.save();ctx.translate(start+(j%2?0:dist),top);ctx.scale(j%2?1:-1,1);
          // Alternating tiles terminate at the same edge of the star field.
          ctx.drawImage(img,0,0,sw*.33,sh,-1,0,dist+2,skyH);
          ctx.restore();
       }
     }
     if(x<=w && x+skyW>=0)ctx.drawImage(img,x,top,skyW,skyH);
   }
   if(top>0){
     const g=ctx.createLinearGradient(0,top,0,top+36);
     g.addColorStop(0,'#071031');g.addColorStop(1,'#07103100');
     ctx.fillStyle=g;ctx.fillRect(0,0,w,top+36);
     // Keep the zenith filled at every pitch, including a very narrow portrait view.
     ctx.fillStyle='#ccdeff';
     for(let i=1;i<=360;i++){
       let x=((i*3.72891*f-eye.yaw*f)%(tau*f)+tau*f)%(tau*f);
       let y=top+20-(i*3301.717%h);
       if(x>w||y<0)continue;
       ctx.globalAlpha=.3+(i%7)*.09;ctx.fillRect(x,y,this.dpi*1.2,this.dpi*1.2);
     }
     ctx.globalAlpha=1;
   }
 }
 render(eye,moving){
   const started=performance.now();
   this.allocate(moving);
   this.eye=eye;
   this.cos=Math.cos(eye.yaw);this.sin=Math.sin(eye.yaw);
   this.cp=Math.cos(eye.pitch);this.sp=Math.sin(eye.pitch);
   const {W,H,w,h,ctx,rgba,depth,px,py,u,v,inv,out,scene}=this;
   const {points,faces}=scene;
   const s=this.sin,c=this.cos,cp=this.cp,sp=this.sp,f=this.f*W/w;
   this.background();depth.fill(0);rgba.fill(0);
   for(let k=0,i=0;k<points.length;k+=3,i++){
     const x=points[k]-eye.x,y=points[k+1]-eye.y,z=points[k+2]-eye.z;
     const ahead=z*c+x*s, d=cp*ahead-sp*y;
     if(d<.065){out[i]=16;continue;}
     const q=1/d,xx=W*.5+(x*c-z*s)*q*f,yy=H*.5-(y*cp+ahead*sp)*q*f;
     out[i]=(xx<0?1:xx>W?2:0)|(yy<0?4:yy>H?8:0);
     px[i]=xx;py[i]=yy;inv[i]=q;
     u[i]=points[k]*q;v[i]=points[k+2]*q;
   }
   // Reject entire triangles against the viewport before doing raster work.
   for(let i=0;i<faces.length;i+=5){
     const a=faces[i],b=faces[i+1],d=faces[i+2];
     if((out[a]&out[b]&out[d]) || ((out[a]|out[b]|out[d])&16))continue;
     this.triangle(a,b,d,faces[i+3],faces[i+4]);
   }
   this.off.putImageData(this.pixels,0,0);
   ctx.drawImage(this.buffer,0,0,w,h);
   this.frames++;
   if(moving && this.frames%10===0){
     const dt=performance.now()-started;
     this.startScale=dt>44?Math.max(.35,this.startScale*.80):dt<18?Math.min(1.3,this.startScale*1.1):this.startScale;
   }
 }
 triangle(a,b,c,material,color){
   const {W,H,px,py,inv,u,v,rgba,depth}=this;
   let t;
   if(py[a]>py[b]){t=a;a=b;b=t}
   if(py[a]>py[c]){t=a;a=c;c=t}
   if(py[b]>py[c]){t=b;b=c;c=t}
   const x0=px[a],x1=px[b],x2=px[c],y0=py[a],y1=py[b],y2=py[c];
   const start=Math.max(0,Math.ceil(y0-.5)),end=Math.min(H,Math.ceil(y2-.5));
   if(start>=end)return;
   const ab=x1-x0,ac=x2-x0,dy1=y1-y0,dy2=y2-y0;
   const det=ab*dy2-ac*dy1;
   if(Math.abs(det)<.00001)return;
   const acs=ac/dy2,abs=dy1>0?ab/dy1:0,bcs=y2>y1?(x2-x1)/(y2-y1):0;
   const q0=inv[a],q1=inv[b]-q0,q2=inv[c]-q0;
   const qx=(q1*dy2-q2*dy1)/det,qy=(q2*ab-q1*ac)/det;
   const u0=u[a],u1=u[b]-u0,u2=u[c]-u0;
   const v0=v[a],v1=v[b]-v0,v2=v[c]-v0;
   const ux=(u1*dy2-u2*dy1)/det,uy=(u2*ab-u1*ac)/det;
   const vx=(v1*dy2-v2*dy1)/det,vy=(v2*ab-v1*ac)/det;
   const {clean,dust}=this.scene,mask=this.field.bytes;
   const size=Scene.TEX,scale=Scene.SCALE,ms=Lunar.SIZE/(Scene.DUST*2);
   for(let j=start;j<end;j++){
     const Y=j+.5,d=Y-y0;
     const left=x0+acs*d,right=Y<y1?x0+abs*d:x1+bcs*(Y-y1);
     const xs=Math.max(0,Math.ceil(Math.min(left,right)-.5)),xe=Math.min(W,Math.ceil(Math.max(left,right)-.5));
     const dx=xs+.5-x0;
     let q=q0+qx*dx+qy*d,p=j*W+xs;
     if(!material){
       for(let i=xs;i<xe;i++,p++,q+=qx)if(q>depth[p]){depth[p]=q;rgba[p]=color;}
     }else{
       let U=u0+ux*dx+uy*d,V=v0+vx*dx+vy*d;
       for(let i=xs;i<xe;i++,p++,q+=qx,U+=ux,V+=vx){
         if(q<=depth[p])continue;
         depth[p]=q;
         const iz=1/q,x=U*iz,z=V*iz;
         const idx=(x*scale+size*.5|0)+(z*scale+size*.5|0)*size;
         let value=clean[idx];
         if(x*x+z*z<Scene.DUST*Scene.DUST){
           const f=mask[(x*ms+Lunar.SIZE*.5|0)+(z*ms+Lunar.SIZE*.5|0)*Lunar.SIZE];
           if(f===255)value=dust[idx];
           else if(f){
             const o=dust[idx],l=f/255;
             const r=(value&255)*(1-l)+(o&255)*l,g=((value>>8)&255)*(1-l)+((o>>8)&255)*l,bl=((value>>16)&255)*(1-l)+((o>>16)&255)*l;
             value=0xff000000|(r|0)|((g|0)<<8)|((bl|0)<<16);
           }
         }
         rgba[p]=value;
       }
     }
   }
 }
}
