/* Right-handed map in metres. +Z points north. The height function is shared by
   the camera, the terrain mesh and the particles so they stay on the ground. */
'use strict';
const Scene = (() => {
const {sin,cos,sqrt,abs,max,min,exp,floor,PI,hypot}=Math, TAU=2*PI;
const TEX=960, RANGE=16, DUST=9, SCALE=TEX/(2*RANGE);
const clip=n=>min(255,max(0,n))|0;
const rgb=(r,g,b)=>0xff000000|clip(r)|(clip(g)<<8)|(clip(b)<<16);
const tint=(c,k,offset=0)=>rgb(c[0]*k+offset,c[1]*k+offset,c[2]*k+offset);
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function fract(n){return n-floor(n)}
const mix=(a,b,t)=>a+(b-a)*t;
const noiseTable=Float32Array.from({length:65536},rng(782));
function hash(x,y){return noiseTable[(x&255)+((y&255)<<8)]}
function noise(x,y){
  let a=floor(x),b=floor(y),u=x-a,v=y-b;
  u*=u*(3-2*u);v*=v*(3-2*v);
  return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}
const themes=[
 [[186,186,217],[113,72,177],[62,245,251]],
 [[169,213,243],[47,110,184],[140,233,255]],
 [[229,182,193],[169,65,136],[255,144,191]],
 [[160,218,206],[30,113,140],[106,255,194]],
 [[186,174,237],[106,66,163],[239,154,255]],
 [[228,193,166],[170,78,83],[255,188,78]],
 [[168,193,238],[55,81,170],[132,179,255]],
 [[220,202,214],[90,65,133],[255,221,141]]
];
function landscape(level,sector=0){
 const rand=rng(404+997*level+1699*sector),[stone,dirt,gem]=themes[level];
 const pits=[[-3,1.35,1.37],[3.6,-2.2,1.08],[1,6.8,2],[-7,-4.5,.87],[6.5,4.6,1.5]];
 const points=[],faces=[],lamps=[],sparks=[],shadows=[],objects=[];
 const clean=new Uint32Array(TEX*TEX),dust=new Uint32Array(TEX*TEX);
 const offset=level*61+sector*13.4;
 if(level||sector)for(const p of pits){const a=level*1.77+sector*1.035,x=p[0],z=p[1];p[0]=x*cos(a)-z*sin(a);p[1]=x*sin(a)+z*cos(a);}
 for(let i=0;i<50;i++)pits.push([rand()*30-15,rand()*30-15,.21+rand()**3*.62]);
 function height(x,z){
   const d=sqrt(x*x+z*z);
   let h=(noise(x*.23+offset,z*.23)-.5)*.49+(noise(x*.64,z*.64+offset)-.5)*.092+.07*sin(z*.62+offset);
   if(d<23)for(let i=0;i<pits.length;i++){
     const p=pits[i],r=p[2],dx=x-p[0],dz=z-p[1];
     if(abs(dx)>1.5*r || abs(dz)>1.5*r)continue;
     const t=sqrt(dx*dx+dz*dz)/r;
     if(t>1.5)continue;
     h+=r*(.122*exp(-((t-.97)**2)*29)-.243*max(0,1-t*t));
   }
   if(d>12){
     const n=noise(x*.072+offset,z*.072),f=noise(x*.21,z*.21);
     const mountain=(.32+.68*n)*(.57+.43*noise(z*.105,x*.105))+.085*(f-.5);
     h+=min(1,(d-12)/9)*(.12+1.81*f)-.025*(d-12);
     h+=max(0,min(1,(d-19)/16))*max(0,1-abs(d-39)/18)*mountain*6.7;
     h+=max(0,1-abs(d-64)/19)*(2.3+6*n);
   }
   return h;
 }
 function vertex(x,y,z){points.push(x,y,z);return points.length/3-1}
 function tri(a,b,c,material,colour){faces.push(a,b,c,material,colour)}
 function quad(a,b,c,d,material,colour){tri(a,b,c,material,colour);tri(a,c,d,material,colour)}
 // The mesh gets coarser towards the outer mountains.
 const axis=[];
 for(let i=-57;i<=57;i++){
   const j=abs(i);axis.push(Math.sign(i)*(j<=35?j*.4:14+(j-35)*.48+(j-35)**2*.12));
 }
 const n=axis.length;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=axis[i],z=axis[j],m=max(abs(x),abs(z));
   const shake=m<=14?0:min(1,(m-14)*.09);
   const xx=x+(rand()-.5)*shake,zz=z+(rand()-.5)*shake;
   vertex(xx,height(xx,zz),zz);
 }
 function ground(a,b,c,near){
   if(near){tri(a,b,c,1,0);return}
   const x=points[a*3],z=points[a*3+2],h=points[a*3+1];
   const bx=points[b*3]-x,by=points[b*3+1]-h,bz=points[b*3+2]-z;
   const cx=points[c*3]-x,cy=points[c*3+1]-h,cz=points[c*3+2]-z;
   const nx=bz*cy-by*cz,ny=bx*cz-bz*cx,nz=by*cx-bx*cy;
   const l=(-nx*.72+ny*.55+nz*.4)/hypot(nx,ny,nz);
   const d=hypot(x,z),mist=min(.92,max(0,(d-14)/57));
   const k=.57+.48*l+rand()*.035;
   tri(a,b,c,0,rgb(mix(stone[0]*k,214,mist)+14*l,mix(stone[1]*k,177,mist),mix(stone[2]*(k*.63+.36),241,mist)));
 }
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
   const a=j*n+i,b=a+1,c=b+n,d=a+n,near=i>=22&&i<92&&j>=22&&j<92;
   if(rand()>.5){ground(a,b,c,near);ground(a,c,d,near)}
   else{ground(a,b,d,near);ground(b,c,d,near)}
 }
 const terrainFaces=faces.length;
 function shadow(x,z,rx,rz,a){shadows.push([x,z,rx,rz,a])}
 // Build rings around a vertical axis. Each ring stores height, radius and colour.
 function rings(x,y,z,sides,levels,jitter=0,tilt=0,bright=false,phase=0){
   let prev=[];
   for(const [h,r,c] of levels){
     const ring=[];
     for(let i=0;i<sides;i++){
       const angle=phase+i*TAU/sides,rad=r*(1+jitter*(rand()-.5));
       ring.push(vertex(x+sin(angle)*rad+h*tilt,y+h+(rand()-.5)*r*jitter*.32,z+cos(angle)*rad));
     }
     if(prev.length)for(let i=0;i<sides;i++){
       const a=phase+(i+.5)*TAU/sides,j=(i+1)%sides;
       let lit=bright?1:.8-.28*sin(a)+.05*cos(a)+(jitter?rand()*.16:0);
       const color=Array.isArray(c)?tint(c,lit):c;
       quad(prev[i],prev[j],ring[j],ring[i],0,color);
     }
     prev=ring;
   }
 }
 function pole(x,y,z,height,r,color,sides=8){rings(x,y,z,sides,[[0,r],[height,r,color],[height,0,color]])}
 function block(x,y,z,w,h,d,c,rot=0){
   const v=[];
   for(let j=0;j<2;j++)for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     v.push(vertex(x+a*w*cos(rot)*.5+b*d*sin(rot)*.5,y+j*h,z+b*d*cos(rot)*.5-a*w*sin(rot)*.5));
   }
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(v[i],v[j],v[j+4],v[i+4],0,Array.isArray(c)?tint(c,[.84,.62,.92,1.06][i]):c)}
   quad(v[4],v[5],v[6],v[7],0,Array.isArray(c)?tint(c,1.15):c);
 }
 const white=[228,233,249],blue=[61,69,105],grey=[143,155,190],yellow=[255,163,72],light=rgb(255,230,151),cyan=rgb(...gem);
 function lightAt(x,y,z,size,color='#70fcff',spark=false){lamps.push({x,y,z,size,color,spark})}
 // Base camp, observation windows and solar arrays are solid geometry.
 function dome(x,z,r){
   const y=height(x,z)-.23;
   shadow(x+.55*r,z-.2*r,1.65*r,1.22*r,.52);
   rings(x,y,z,32,[[0,r],[r*.24,r,blue],[r*.31,r*1.02,white],[r*.55,r,grey],[r*.61,r,blue],[r*.66,r,cyan],[r*.68,r,blue],[r*.92,r*.92,white],[r*1.15,r*.75,[249,248,255]],[r*1.32,r*.51,[280,285,308]],[r*1.41,r*.17,[292,300,322]],[r*1.42,0,grey]]);
   for(let i=0;i<18;i++){
     const a=i*TAU/18;
     block(x+sin(a)*r,y+r*.33,z+cos(a)*r,.232*r,.185*r,.05*r,blue,a);
     block(x+sin(a)*1.03*r,y+r*.36,z+cos(a)*1.03*r,.18*r,.133*r,.024*r,i%3?light:cyan,a);
   }
   pole(x,y+r*1.41,z,1.3,.047,blue);
   pole(x,y+r*1.41+1.26,z,.14,.08,light);
   lightAt(x,y+r*1.41+1.34,z,.45,'#ffb261');
   block(x,y,z-r,.74*r,.65*r,.41*r,white);
   block(x,y,z-r*1.22,.55*r,.57*r,.05*r,blue);
   block(x,y+.42*r,z-r*1.26,.42*r,.065*r,.05*r,cyan);
 }
 dome(-7.3,12.4,2.38);dome(-10.8,11,1.62);dome(13,-6.4,1.57);
 for(const x of [-4.7,-2.85,10.7]){
   const z=x>0?-9.2:13.6,y=height(x,z);
   pole(x,y,z,1.2,.073,blue);
   block(x,y+.75,z,1.78,.82,.13,grey);
   for(let j=0;j<5;j++)for(let k=0;k<2;k++)
     block(x+(j-2)*.34,y+.81+k*.36,z-.075,.315,.323,.044,[55,83,159]);
   shadow(x+.47,z,1.4,.52,.45);
 }
 // Faceted basalt, amethyst and luminous ice crystals.
 function rock(x,z,r){
   const y=height(x,z)-r*.21,h=(.55+rand()*.78)*r;
   const k=.42+rand()*.35,c=stone.map(v=>v*k);
   rings(x,y,z,5+floor(rand()*3),[[0,r],[h*.46,r*.91,c],[h*.88,r*.62,c.map(v=>v*1.2)],[h,0,c.map(v=>v*1.38)]],.6,.2-rand()*.4);
   shadow(x+.46*r,z-.21*r,r*1.6,r*1.17,.54);
   if(r>.57)objects.push([x,z,r*.77]);
 }
 for(let i=0;i<310;i++){
    const a=rand()*TAU,r=rand()**1.25*23+1.5;
    let size=.042+rand()**3*(r>10?1.12:.17);
    const x=r*sin(a),z=r*cos(a);
    if(z>7 && x<0 && x>-12)size*=.25;
    rock(x,z,size);
 }
 for(const [x,z,r] of [[-5.8,-1.7,.48],[4,1.35,.47],[5.3,2.4,.59],[-3.4,4,.32],[7,-3.3,.36],[-6,-9,.45]])rock(x,z,r);
 function crystal(x,z,h){
   const y=height(x,z)-.1;
   for(let i=-1;i<=1;i++){
     const s=i===0?h:h*(.38+rand()*.35),xx=x+i*h*.19;
     rings(xx,y,z-abs(i)*.07,5,[[0,s*.14],[s*.7,s*.14,gem],[s,s*.005,gem.map(v=>v*.8+83)]],.19,.24*i, false,rand());
     lightAt(xx+s*.24*i,y+s,z,s*.42,'rgb('+gem.join(',')+')',i===0);
   }
   shadow(x+.4,z-.15,h*.65,h*.35,.43);
   for(let i=0;i<5;i++)rock(x+(rand()-.5)*.86*h,z+(rand()-.5)*.55*h,h*(.05+rand()*.11));
 }
 for(const g of [[-4.1,-.45,1.22],[5,2.7,1.76],[6.4,3.8,.74],[-1.95,7.5,.77],[7.6,-6.2,1.52],[-8,-7,1.25],[.6,-11,1.2],[11.3,-1,1.8],[-11,4.6,1.5]]){
   const a=sector*1.25;
   crystal(g[0]*cos(a)-g[1]*sin(a),g[0]*sin(a)+g[1]*cos(a),g[2]);
 }
 for(let i=0;i<18;i++){
   const a=i*TAU/18,x=10.4*sin(a),z=10.4*cos(a),y=height(x,z);
   pole(x,y,z,.64,.053,blue);pole(x,y+.43,z,.19,.075,light);
   lightAt(x,y+.56,z,.39,'#ffcc7c');
   shadow(x+.15,z,.48,.19,.37);
 }
 // A fine-grained surface atlas gives the camera real close-up detail.
 const shade=new Float32Array(TEX*TEX);
 for(const [x,z,u,v,a] of shadows){
   const r=u*SCALE,q=v*SCALE,X=(x+RANGE)*SCALE,Y=(z+RANGE)*SCALE;
   for(let j=max(0,floor(Y-q));j<min(TEX,Y+q);j++)for(let i=max(0,floor(X-r));i<min(TEX,X+r);i++){
     const t=1-((i-X)/r)**2-((j-Y)/q)**2;
     if(t>0)shade[i+j*TEX]=max(shade[i+j*TEX],t*a);
   }
 }
 // Derive ground normals using a coarser cached height grid.
 const H=321,hs=new Float32Array(H*H);
 for(let j=0;j<H;j++)for(let i=0;i<H;i++)hs[j*H+i]=height(i*.1-16,j*.1-16);
 for(let y=0,k=0;y<TEX;y++)for(let x=0;x<TEX;x++,k++){
   const i=floor(y/3)*H+floor(x/3),s=hs[i];
   const slope=min(.31,max(-.44,2.96*(hs[i+1]-s)-1.77*(hs[i+H]-s)));
   const a=noise(x*.004+offset,y*.004),b=noise(x*.014,y*.014+offset);
   const c=noise(x*.047+offset,y*.047),d=noise(x*.135,y*.135);
   const grain=(rand()-.5)*.095,shadow=shade[k];
   const k1=1+slope+(a-.5)*.14+(b-.5)*.09+(c-.5)*.09+(d-.5)*.064+grain-shadow;
   clean[k]=rgb(stone[0]*k1+12,stone[1]*k1+8,stone[2]*(k1*.8+.23));
   const cloud=.43*a+.3*b+.19*c+.08*d;
   const k2=.68+cloud*.64+grain*1.9+slope*.69-shadow;
   const m=min(1,max(0,(cloud-.26)*3.9));
   dust[k]=rgb(mix(stone[0]*k1,dirt[0]*k2,m)+grain*97,mix(stone[1]*k1,dirt[1]*k2,m)+grain*80,mix(stone[2]*k1,dirt[2]*k2,m)+grain*80);
 }
 for(let i=0;i<4400;i++){
   const x=floor(rand()*(TEX-8))+4,y=floor(rand()*(TEX-8))+4;
   const r=.4+rand()**5*3.1,q=rand();
   for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++)if(u*u+v*v<r*r){
     const p=(y+v)*TEX+x+u;
     for(const buf of [clean,dust]){
       const f=buf[p],l=q>.92 && buf===dust ? 87 : (u-v)*7-22+q*35;
       buf[p]=rgb((f&255)+l,((f>>8)&255)+l,((f>>16)&255)+l);
     }
   }
 }
 for(let i=0;i<375;i++){
    const a=TAU*rand(),r=DUST*sqrt(rand()),x=r*sin(a),z=r*cos(a);
    sparks.push({x,z,y:height(x,z)+.065+.23*rand(),s:.008+.026*rand(),phase:rand()*6.28,star:rand()>.80});
 }
 return {height,points:new Float32Array(points),faces:new Int32Array(faces),lamps,sparks,terrainFaces,clean,dust,objects};
}
return {landscape,DUST,TEX,RANGE,SCALE,rgb};
})();
if(typeof module!=='undefined')module.exports=Scene;
