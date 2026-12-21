'use strict';
const Arena=(()=>{
 const canvas=document.getElementById('board'),ctx=canvas.getContext('2d');
 const forts=document.getElementById('forts');
 const fixedLayer=forts?.tagName==='DIV'?forts:null;
 let crowded=false,aspect=0;
 const atlas=new Image();atlas.src='pieces.webp?v=3';
 const crop=[[0,0,254,249],[305,0,157,246],[501,0,253,248],[805,1,156,246],
  [0,253,246,245],[254,259,245,233],[506,251,244,249],[755,264,245,231],
  [0,506,248,237],[253,502,240,244],[499,501,233,245],[744,500,256,242],
  [0,759,247,233],[302,760,140,231],[496,759,255,231],[755,765,239,227]];
 const reserve=crop.slice(); // Independent silhouettes in pieces.webp.
 const posts=new Image();posts.src='posts.webp';
 crop[16]=[0,0,256,256];crop[17]=[256,0,256,256];
 const band=new Image();band.src='band.webp';
 // The illustrated deck and the units use the same silhouettes.
 const cells=[0,1,2,4,5,7,8,9,10];
 for(const [i,n] of cells.entries())crop[i+4]=[n%4*256,Math.floor(n/4)*256,256,256];
 crop[18]=[0,768,256,256];crop[19]=[768,768,256,256];
 const recruits=new Image();recruits.src='brigade.webp';
 for(let i=0;i<8;i++)crop[20+i]=[256*(i%4),256*(i>>2),256,256];
 const colors=['#46ceff','#ff5555'];
 let us=0,phase=0,sx=1,sy=1,displayTick=0;
 const Y=y=>Vale.orient(y,us);
 const tau=Math.PI*2;
 const touch=matchMedia('(pointer: coarse), (max-width: 760px)').matches;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function size(lite=compact,low=false){
   pressure=low;
   compact=lite;
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(!width||!height)return;
   aspect=width/height;
   // Only the moving layer changes, at most once per match under pressure.
   // The court, castles, HP numbers and controls stay at native resolution.
   const dpi=Math.min(devicePixelRatio||1,low?1.65:lite?2:2.25,Math.sqrt((low?850000:1380000)/(width*height)));
   const w=Math.round(width*dpi),h=Math.round(height*dpi);
   if(w===canvas.width&&h===canvas.height&&sx===w/400)return;
   canvas.width=w;canvas.height=h;
   sx=canvas.width/400;sy=canvas.height/500;ctx.setTransform(sx,0,0,sy,0,0);
 }
 // Prepare each unit’s animation once. Legs are jointed and rendered once per
 // pose, so a moving group costs one texture draw per fighter per frame.
 const poses=new Map(),frames=12;
 // hip height, left and right hip, leg width, boot, knee, sole, stride
 const rigs={
   20:[.816,.428,.645,.137,'#594031','#855d42','#38261e',22],
   21:[.793,.377,.603,.143,'#593e32','#805645','#35232b',25],
   22:[.89,.45,.669,.124,'#594130','#88604a','#312422',21],
   23:[.813,.384,.577,.139,'#664836','#89614c','#35251f',22],
   24:[.796,.332,.544,.157,'#604335','#916249','#3d2921',25],
   25:[.786,.414,.641,.13,'#624331','#895941','#382921',22],
   26:[.815,.326,.604,.159,'#604133','#83543d','#38261c',21],
   27:[.897,.356,.586,.133,'#6a4934','#88624d','#382523',22],
   4:[.764,.40,.60,.115,'#643e2a','#996039','#352328',22],
   5:[.724,.34,.65,.216,'#625c61','#999190','#373339',21],
   6:[.873,.38,.61,.112,'#503324','#855e43','#292039',22],
   7:[.787,.42,.626,.124,'#4e3428','#865a38','#2e1d18',20],
   8:[.712,.20,.63,.115,'#5b3324','#825036','#332224',34],
   9:[.872,.39,.61,.113,'#71452c','#9e6d44','#452318',21],
   10:[.806,.39,.65,.147,'#616d84','#abbcd1','#353e52',22],
   18:[.778,.385,.625,.135,'#583827','#9d6136','#322125',24],
   19:[.768,.39,.63,.123,'#603732','#aa7455','#342333',23]
 };
 function stepPose(p,n,t){
   const [hip,a,b,width,boot,knee,sole]=rigs[n],boar=n===8;
   const stone=n===5,legs=boar?4:2;
   p.lineCap='round';p.lineJoin='round';
   for(let j=legs-1;j>=0;j--){
     const front=j%2,far=j>=2;
     const beat=t+(front?Math.PI:0)+(far?Math.PI*.78:0);
     const lift=Math.max(0,Math.sin(beat)),swing=Math.cos(beat);
     const x=(front?b:a)+(far?.112:0);
     const footX=x+swing*(boar?.136:stone?.056:.078);
     const footY=.954-lift*(boar?.123:stone?.088:.115)-(far?.048:0);
     const kneeX=x+(footX-x)*.47+lift*(boar&&!front?-.056:.046);
     const kneeY=(hip+footY)/2-.025;
     p.strokeStyle=far?sole:boot;p.lineWidth=width*.83;
     p.beginPath();p.moveTo(x,hip-.06);p.lineTo(kneeX,kneeY);p.lineTo(footX,footY-.028);p.stroke();
     if(!far){
       p.strokeStyle=knee;p.lineWidth=width*.6;p.beginPath();
       p.moveTo(kneeX,kneeY-.038);p.lineTo(kneeX,kneeY-.006);p.stroke();
     }
     p.fillStyle=sole;p.fillRect(footX-width*.5,footY-.032,width*1.17,.038);
     p.fillStyle=far?sole:boot;
     p.beginPath();p.ellipse(footX+width*.08,footY-.034,width*.59,.043,0,0,tau);p.fill();
     p.fillStyle=far?boot:knee;p.fillRect(footX-width*.32,footY-.063,width*.6,.016);
   }
 }
 // Bend the elbow first, then let the outer feathers / membrane follow it.
 // Coordinates match the 256px illustrations. Only the body comes from the sheet.
 function flightPose(p,n,t,l,top){
   const dragon=n===11;
   p.scale(1/256,1/256);
   const shoulder=dragon?123:138,elbow=108-54*Math.cos(t);
   const tip=107-84*Math.cos(t-.37);
   for(const dir of [1,-1]){
     p.save();p.translate(shoulder,139);p.scale(dir*(dir===1?.88:1),1);
     const e=elbow-139,d=tip-139;
     if(dragon){
       p.beginPath();p.moveTo(-5,9);p.lineTo(39,e);
       p.quadraticCurveTo(72,d-13,118,d);
       p.quadraticCurveTo(90,d+21,103,d+46);
       p.quadraticCurveTo(71,d+40,63,d+71);
       p.quadraticCurveTo(40,d+54,6,14);p.closePath();
       const skin=p.createLinearGradient(36,e,74,d+60);
       skin.addColorStop(0,'#943314');skin.addColorStop(.8,dir>0?'#d26921':'#ff922f');
       p.fillStyle=skin;p.fill();p.lineWidth=4;p.strokeStyle='#923c17';p.stroke();
       p.beginPath();p.moveTo(103,d+46);p.quadraticCurveTo(89,d+18,39,e);
       p.quadraticCurveTo(58,d+28,63,d+71);p.stroke();
       p.beginPath();p.moveTo(0,6);p.lineTo(39,e);p.quadraticCurveTo(72,d-13,118,d);
       p.strokeStyle='#364c18';p.lineWidth=12;p.stroke();
       p.strokeStyle='#86ac38';p.lineWidth=6;p.stroke();
     }else{
       for(let j=5;j>=0;j--){
         const x=129-j*j*2.35,y=d+(23-.95*j)*j;
         p.beginPath();p.moveTo(-4,8);p.lineTo(48,e+j*5);
         p.quadraticCurveTo(82-j*6,e+j*14,x,y);
         p.quadraticCurveTo(x-3,y+35,15,20);p.closePath();
         p.fillStyle=['#505064','#39384f','#302e45','#27253b','#222036','#151527'][j];p.fill();
         p.strokeStyle='#19182a';p.lineWidth=2;p.stroke();
       }
     }
     p.restore();
   }
   const outline=dragon?[0,243,0,151,87,150,117,127,127,105,116,58,161,79,159,70,181,86,213,105,244,115,230,241]:
     [38,244,38,171,94,161,118,124,141,83,166,85,200,146,240,235];
   p.beginPath();p.moveTo(outline[0],outline[1]);
   for(let i=2;i<outline.length;i+=2)p.lineTo(outline[i],outline[i+1]);
   p.closePath();p.clip();p.drawImage(band,l,top,256,256,0,0,256,256);
 }
 const sourceFor=n=>n>=20?recruits:(n>=18||(n>=4&&n<=12))?band:n>=16?posts:atlas;
 // Some mobile decoders publish naturalWidth while their pixel data is still loading.
 const loaded=img=>img.complete!==false&&img.naturalWidth>0;
 let safe=false,failed=false;
 function cache(n){
   if(poses.has(n))return poses.get(n);
   const img=sourceFor(n);
   if(!loaded(img)||failed)return null;
   const [l,t,w,h]=crop[n],rig=rigs[n],winged=n===11||n===12,count=(rig||winged)&&!reduce?frames+1:1;
   const size=n>=20?100:n<4?(n%2?124:214):n===5?144:n>=16&&n<18?148:n===7||n===12?84:116,high=Math.ceil(size*h/w);
   // Separate small frames avoid resampling the entire strip for each fighter.
   const tiles=[];
   for(let k=0;k<count;k++){
     const tile=document.createElement('canvas');tile.width=size;tile.height=high;
     tiles.push(tile);
     const p=tile.getContext('2d');
     if(!p){failed=true;return null}
     p.imageSmoothingQuality='high';p.scale(size,high);
     if(k&&winged){
       try{flightPose(p,n,(k-1)*tau/frames,l,t)}catch{failed=true;return null}
       continue;
     }
     if(k)stepPose(p,n,(k-1)*tau/frames);
     const ratio=k?rig[0]+.018:1;
     try{p.drawImage(img,l,t,w,h*ratio,0,0,1,ratio)}
     catch{failed=true;return null}
   }
   const entry={tiles};poses.set(n,entry);return entry;
 }
 let pending=4;
 function warm(img,ids){
   const warmOne=()=>{
     if(!cache(ids.shift()))return;
     if(ids.length)requestAnimationFrame(warmOne);
     else if(!--pending)Promise.resolve(document.fonts?.ready).then(initialiseBatch);
   };
   if(loaded(img)){warmOne();return}
   const url=img.src;
   let retries=0,scheduled=false;
   const retry=()=>{
     if(retries>=2||scheduled)return;
     const n=++retries;scheduled=true;
     setTimeout(()=>{scheduled=false;if(!loaded(img))img.src=url+(url.includes('?')?'&':'?')+'retry='+n},n*900);
   };
   img.addEventListener('load',warmOne,{once:true});
   img.addEventListener('error',retry);
   if(img.complete)retry();
 }
 warm(band,[4,5,6,7,8,9,10,11,12,18,19]);warm(atlas,[0,1,2,3,13,14]);warm(posts,[16,17]);warm(recruits,[20,21,22,23,24,25,26,27]);
 // Everything below is rasterised once, including effects triggered on
 // several units at the same tick, e.g. ice and area damage.
 const surface=document.getElementById('fastBoard');
 let renderer=null,batch=null;
 function paint(w,h,draw){
   const tile=document.createElement('canvas');
   tile.width=w;tile.height=h;
   const p=tile.getContext('2d');p.translate(w/2,h/2);draw(p);
   return tile;
 }
 function disc(p,r,fill,edge,width=2){
   p.beginPath();p.arc(0,0,r,0,tau);
   if(fill){p.fillStyle=fill;p.fill()}
   if(edge){p.strokeStyle=edge;p.lineWidth=width;p.stroke()}
 }
 const frost=paint(96,96,p=>{
   disc(p,44,'#4eaeff56','#d8ffff',2.5);
   for(let i=0;i<6;i++){
     p.rotate(tau/6);p.fillStyle='#beffff8a';p.beginPath();
     p.moveTo(20,0);p.lineTo(39,-13);p.lineTo(47,0);p.lineTo(39,13);p.fill();
     p.strokeStyle='#edffff';p.lineWidth=2.4;p.beginPath();
     p.moveTo(0,0);p.lineTo(34,0);
     p.moveTo(27,-8);p.lineTo(20,0);p.lineTo(27,8);p.stroke();
   }
 });
 const fireball=paint(72,88,p=>{
   p.translate(9,20);p.rotate(-.43);
   for(const [color,k] of [['#f33b0b',1],['#ff9815',.78],['#ffed50',.52]]){
     p.save();p.scale(k,k);p.fillStyle=color;
     p.beginPath();p.moveTo(-16,-4);p.quadraticCurveTo(-17,-31,-25,-39);
     p.lineTo(-11,-31);p.lineTo(-5,-63);p.lineTo(8,-27);p.lineTo(16,-43);
     p.quadraticCurveTo(13,-32,17,-3);p.arc(0,0,17,0,Math.PI);p.fill();p.restore();
   }
   disc(p,8,'#ffffcd');
 });
 // Pre-lit effects share the fighter atlas, including their transparent edges.
 function halo(p,color,r){
   const light=p.createRadialGradient(0,0,0,0,0,r);
   light.addColorStop(0,'#ffffef');light.addColorStop(.24,color);
   light.addColorStop(1,color+'00');disc(p,r,light);
 }
 const shield=paint(96,96,p=>{
   disc(p,43,'#ffd9661c','#ffbe38',5);
   disc(p,40,null,'#fffac1',2);
   p.fillStyle='#fff7a4';
   for(let i=0;i<4;i++){
     p.rotate(tau/4);p.beginPath();p.moveTo(0,-47);p.lineTo(5,-41);p.lineTo(0,-30);p.lineTo(-5,-41);p.fill();
   }
 });
 const discharge=paint(128,40,p=>{
   p.beginPath();p.moveTo(-63,0);p.lineTo(-36,6);p.lineTo(-12,-12);
   p.lineTo(7,12);p.lineTo(28,-6);p.lineTo(63,0);
   for(const [color,w] of [['#21dbffa1',12],['#6cfdf5',7],['#ffffcc',3]]){
     p.lineWidth=w;p.strokeStyle=color;p.stroke();
   }
 });
 const slash=paint(96,96,p=>{
   halo(p,'#ffb32d',27);
   for(const [width,color] of [[15,'#fe802392'],[8,'#ffda69'],[4,'#ffffef']]){
     p.beginPath();p.moveTo(-31,-41);p.quadraticCurveTo(35,-7,-13,42);
     p.quadraticCurveTo(35-width*2,-4,-31,-41);p.fillStyle=color;p.fill();
   }
 });
 const impact=paint(80,80,p=>{
   halo(p,'#ffac34',28);
   for(let i=0;i<9;i++){
     p.rotate(tau/9);p.fillStyle=i%2?'#ffcd51':'#fffdea';
     p.beginPath();p.moveTo(0,-3);p.lineTo(22+i*7%17,0);p.lineTo(0,3);p.fill();
   }
 });
 const motes=colors.map(color=>paint(96,96,p=>{
   for(let i=0;i<12;i++){
     p.rotate(tau/12);p.save();p.translate(23+13*Math.sin(i*7),0);
     p.rotate(-i*tau/12);halo(p,color,11);disc(p,2.4,'#fff');p.restore();
   }
 }));
 const gate=colors.map(color=>paint(128,128,p=>{
   disc(p,57,color+'44',color,6);disc(p,52,null,'#fff',3);
   for(let i=0;i<12;i++){
     p.rotate(tau/12);p.fillStyle='#fff';
     p.beginPath();p.moveTo(34,0);p.lineTo(47,-4);p.lineTo(47,4);p.fill();
   }
 }));
 const trails=['#ffd050','#cd65ff','#ff6f17','#5affe2','#72ceff','#ff5353'].map((color,i)=>paint(88,40,p=>{
   const tail=p.createLinearGradient(-44,0,21,0);
   tail.addColorStop(0,color+'00');tail.addColorStop(1,color);
   p.fillStyle=tail;p.beginPath();p.moveTo(-44,0);p.lineTo(22,i?-11:-4);p.lineTo(22,i?11:4);p.fill();
   p.translate(22,0);halo(p,color,i?20:13);
   if(i)disc(p,6,'#fffadb');
   else{
     p.beginPath();p.moveTo(-34,-2);p.lineTo(0,-2);p.lineTo(-2,-8);p.lineTo(15,0);p.lineTo(-2,8);p.lineTo(0,2);p.lineTo(-34,2);p.closePath();
     p.strokeStyle='#72351e';p.lineWidth=2;p.stroke();p.fillStyle='#fffcd6';p.fill();
   }
 }));
 function stamp(tile,x,y,w,h,angle,opacity=1){
   if(batch){batch.quad(tile,x,y,w,h,angle,false,.5,0xffffff,opacity);return}
   if(!angle){tileAt(tile,x,y,w,h,opacity);return}
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=opacity;
   ctx.drawImage(tile,-w/2,-h/2,w,h);ctx.restore();
 }
 const waves=new Map();
 for(const color of ['#90ebff','#ff7925','#ffe87b','#bf75ff','#ff7b32','#80ed99']){
   waves.set(color,paint(144,144,p=>{
     disc(p,66,color+'4d',color,3);
     const grad=p.createRadialGradient(0,0,0,0,0,66);
     grad.addColorStop(0,'#fff9dc');grad.addColorStop(.52,color+'99');grad.addColorStop(1,color+'00');
     disc(p,66,grad);
     p.strokeStyle='#fff9da';p.lineWidth=2;p.beginPath();
     for(let i=0;i<12;i++){p.moveTo(33+i%3*6,0);p.lineTo(63,0);p.rotate(tau/12)}
     p.stroke();
   }));
 }
 const bolt=paint(64,160,p=>{
   p.beginPath();p.moveTo(6,-80);p.lineTo(-20,-8);p.lineTo(10,-16);p.lineTo(-8,75);
   p.strokeStyle='#ffae24';p.lineWidth=9;p.stroke();p.strokeStyle='#fffce3';p.lineWidth=4;p.stroke();
 });
 const solid=paint(4,4,p=>{p.fillStyle='#fff';p.fillRect(-2,-2,4,4)});
 const aura=paint(64,64,p=>{
   const g=p.createRadialGradient(0,0,0,0,0,32);
   g.addColorStop(0,'#fff');g.addColorStop(1,'#ffffff00');
   p.fillStyle=g;p.fillRect(-32,-32,64,64);
 });
 const ring=paint(160,160,p=>disc(p,77,'#ffffff2e','#fff',3));
 const under=paint(184,40,p=>{
   p.beginPath();p.moveTo(-90,0);p.lineTo(-80,-16);p.lineTo(80,-16);
   p.lineTo(90,0);p.lineTo(80,16);p.lineTo(-80,16);p.closePath();
   p.fillStyle='#0a0c13';p.fill();p.lineWidth=2;p.strokeStyle='#c9ad7b';p.stroke();
 });
 const glyphs=new Map(),badges=new Map();
 function badge(level,enemy){
   const key=level+(enemy?10:0);
   if(!badges.has(key))badges.set(key,paint(44,44,p=>{
     disc(p,20,enemy?'#721e2d':'#103d71',enemy?'#ff9792':'#ffdb83',3);
     p.fillStyle='#fff';p.font='bold 31px sans-serif';p.textAlign='center';p.textBaseline='middle';
     p.fillText(String(level),0,1);
   }));
   return badges.get(key);
 }
 function makeGlyphs(){
   for(const c of '0123456789+'){
     glyphs.set(c,paint(32,42,p=>{
       p.textAlign='center';p.textBaseline='middle';p.font='900 26px Vale, sans-serif';
       p.lineJoin='round';p.lineWidth=5;p.strokeStyle='#09131f';p.fillStyle='#fff';
       p.strokeText(c,0,1);p.fillText(c,0,1);
     }));
   }
 }
 function initialiseBatch(){
   if(!surface||typeof createGloreBatch!=='function')return;
   try{
     makeGlyphs();
     for(let i=1;i<=9;i++){badge(i,false);badge(i,true)}
     for(const card of Vale.cards)if(!card.spell){
       baseTile(card.size*1.15,0,false);baseTile(card.size*1.15,1,false);
     }
     baseTile(48,0,true);baseTile(91,0,true);
     const art=[...bases.values(),...glyphs.values(),...badges.values(),...waves.values(),shield,discharge,slash,impact,...gate,...motes,...trails,frost,bolt,fireball,solid,aura,ring,under];
     for(const pose of poses.values())art.push(...pose.tiles);
     const samples=[];
     for(const [id,pose] of poses)if(sourceFor(id)===band||sourceFor(id)===recruits){
       samples.push(pose.tiles[0]);
       if(pose.tiles.length>1)samples.push(pose.tiles[1]);
     }
     renderer=createGloreRenderer(surface,art,samples);
   }catch{renderer=null;failed=true}
 }
 function rect(x,y,w,h,tint,alpha=1){
   batch.quad(solid,x+w/2,y+h/2,w,h,0,false,.5,tint,alpha);
 }
 function digits(value,x,y,tint=0xffffff){
   const s=String(value);
   for(let k=0;k<s.length;k++)batch.quad(glyphs.get(s[k]),x+(k-(s.length-1)/2)*8,y,16,21,0,false,.5,tint);
 }
 function tileAt(tile,x,y,w,h,opacity=1){
   if(batch){batch.quad(tile,x,y,w,h,0,false,.5,0xffffff,opacity);return}
   const a=ctx.globalAlpha;ctx.globalAlpha=a*opacity;
   ctx.drawImage(tile,x-w/2,y-h/2,w,h);ctx.globalAlpha=a;
 }
 function fastBar(u,x,y,enemy,w,h,b){
   const left=x-w/2;
   if(u.tower){
     batch.quad(under,x,y+h/2,w+12,20);
     rect(left,y,b,h,enemy?0xbe282b:0x0876c7);
     rect(left,y,b,h*.49,enemy?0xff5555:0x46ceff);
     digits(u.hp,x,y+h/2);
   }else{
     rect(left-1,y-1,w+2,u.building?h+5:h+2,0x0a0c13);
     rect(left,y,b,h,enemy?0xff5555:0x46ceff);
     if(u.building)rect(left,y+h+1,w*(u.expires-displayTick)/Vale.cards[u.card].life,2,0xffdc84);
   }
 }
 function sprite(n,x,y,w,flip=false,lean=0,frame=0,opacity=1){
   const h=w*crop[n][3]/crop[n][2]*sx/sy;
   const source=safe||failed||(surface&&!renderer&&pending===0)?null:cache(n);
   const tile=source&&(source.tiles[frame]||source.tiles[0]);
   if(batch){batch.quad(tile,x,y,w,h,lean,flip,1,0xffffff,opacity);return}
   if(!tile){
     // No dependency on an offscreen canvas, WebGL or even the main sprite sheet.
     let img=sourceFor(n),box=crop[n];
     if(!loaded(img)&&img===band&&loaded(atlas)&&reserve[n]){
       img=atlas;box=reserve[n];
     }
     ctx.save();ctx.translate(x,y);
     try{
       if(loaded(img)){
         ctx.globalAlpha*=opacity;
         if(lean)ctx.rotate(lean);if(flip)ctx.scale(-1,1);
         ctx.drawImage(img,box[0],box[1],box[2],box[3],-w/2,-h,w,h);
         return;
       }
     }catch{}finally{ctx.restore()}
     const unit=Vale.cards.find(c=>c.art===n);
     oval(x,y-h*.5,w*.43,w*.43,'#132138','#ffdc90',2);
     text(unit?unit.name.slice(0,2):n===13?'◆':'♜',x,y-h*.5,Math.min(16,w*.4));
     return;
   }
   if(!flip&&!lean&&opacity===1){ctx.drawImage(tile,x-w/2,y-h,w,h);return}
   ctx.save();ctx.translate(x,y);ctx.globalAlpha*=opacity;if(lean)ctx.rotate(lean);if(flip)ctx.scale(-1,1);
   ctx.drawImage(tile,-w/2,-h,w,h);ctx.restore();
 }
 function oval(x,y,w,h,fill,line=null,thick=1.5){
   ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(line){ctx.strokeStyle=line;ctx.lineWidth=thick;ctx.stroke()}
 }
 const lights=new Map();
 function glow(x,y,r,c,a=.84){
   if(batch){batch.quad(aura,x,y,2*r,2*r,0,false,.5,parseInt(c.slice(1),16),a);return}
   let tile=lights.get(c);
   if(!tile){
     tile=document.createElement('canvas');tile.width=tile.height=80;
     const brush=tile.getContext('2d'),grad=brush.createRadialGradient(40,40,0,40,40,40);
     grad.addColorStop(0,c);grad.addColorStop(1,c+'00');
     brush.fillStyle=grad;brush.fillRect(0,0,80,80);lights.set(c,tile);
   }
   const opacity=ctx.globalAlpha;ctx.globalAlpha*=a;
   ctx.drawImage(tile,x-r,y-r,2*r,2*r);ctx.globalAlpha=opacity;
 }
 function line(x,y,a,b,c,w){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
 }
 function text(s,x,y,size,color='#fff'){
   ctx.font='900 '+size+'px Vale, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.lineJoin='round';ctx.lineWidth=2.8;ctx.strokeStyle='#09131f';ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);
 }
 // One shadow and team ring per size instead of several paths per unit.
 const bases=new Map();
 function baseTile(body,enemy,tower){
   const key=body*100+(tower?2:enemy);
   let tile=bases.get(key);
   if(!tile){
     tile=document.createElement('canvas');tile.width=Math.ceil(body*2.6);tile.height=Math.ceil(body*.48+16);
     const pen=tile.getContext('2d');
     pen.translate(tile.width/2,tile.height/2);pen.scale(2,2);
     function ring(x,y,w,h,fill,edge){
       pen.beginPath();pen.ellipse(x,y,body*w,body*h,0,0,tau);
       pen.fillStyle=fill;pen.fill();
       if(edge){pen.strokeStyle=edge;pen.lineWidth=1.9;pen.stroke()}
     }
     ring(2,1.5,.51,.155,'#111f3d63');ring(0,0,.41,.09,'#0c182b83');
     if(!tower)ring(0,0,.46,.16,enemy?'#8f172582':'#056abf8c',colors[enemy]);
     bases.set(key,tile);
   }
   return tile;
 }
 function base(body,enemy,tower,x,y){
   const tile=baseTile(body,enemy,tower);
   if(batch){batch.quad(tile,x,y-3,tile.width/2,tile.height/2);return}
   ctx.drawImage(tile,x-tile.width/4,y-3-tile.height/4,tile.width/2,tile.height/2);
 }
 const numbers=new Map();
 document.fonts?.ready.then(()=>{for(const t of numbers.values())t.value=-1});
 function towerNumber(u,x,y,enemy,w,h,separate=false){
   let tile=numbers.get(u.id);
   if(!tile){
     tile=document.createElement('canvas');tile.width=184;tile.height=40;numbers.set(u.id,tile);
   }
   if(tile.value!==u.hp||tile.side!==enemy){
     const brush=tile.getContext('2d');
     brush.clearRect(0,0,184,40);brush.save();brush.translate(92,20);brush.scale(2,2);
     const l=-w/2,t=-h/2;
     brush.strokeStyle='#c9ad7b';brush.lineWidth=.9;brush.fillStyle='#0a0c13';
     brush.beginPath();brush.moveTo(l-4,0);brush.lineTo(l,t-1.6);brush.lineTo(-l,t-1.6);
     brush.lineTo(-l+4,0);brush.lineTo(-l,-t+1.6);brush.lineTo(l,-t+1.6);
     brush.closePath();brush.fill();brush.stroke();
     const b=w*u.hp/u.max;
     brush.fillStyle=enemy?'#be282b':'#0876c7';brush.fillRect(l,t,b,h);
     brush.fillStyle=colors[enemy];brush.fillRect(l,t,b,h*.49);
     brush.fillStyle='#ffffff88';brush.fillRect(l,t,b,.85);
     brush.restore();brush.textAlign='center';brush.textBaseline='middle';
     brush.font='900 25px Vale, sans-serif';brush.strokeStyle='#09131f';brush.fillStyle='#fff';
     brush.lineWidth=5.6;brush.lineJoin='round';brush.strokeText(u.hp,92,21);brush.fillText(u.hp,92,21);
     tile.value=u.hp;tile.side=enemy;
   }
   if(separate)return tile;
   ctx.drawImage(tile,x-46,y+h/2-10,92,20);
 }
 // Six small retained castle sprites and their number badges. They are
 // independent from the moving layer (including when its resolution changes).
 const postsOnField=[];
 let fixedTick=-1,fixedGame=null,fixedAspect=0,fixedSide=-1;
 function syncForts(g){
   if(!fixedLayer)return false;
   if(!compact||safe||failed||!loaded(atlas)){
     if(!fixedLayer.hidden)fixedLayer.hidden=true;
     return false;
   }
   if(fixedLayer.hidden)fixedLayer.hidden=false;
   const changed=fixedGame!==g||fixedAspect!==aspect||us!==fixedSide;
   if(!changed&&fixedTick===g.tick)return true;
   fixedGame=g;fixedAspect=aspect;fixedSide=us;fixedTick=g.tick;
   if(changed)for(const e of postsOnField)if(e){
     e.art.hidden=false;
     if(e.badge)e.badge.hidden=false;
   }
   if(changed&&g.raid)for(let i=3;i<6;i++){
     const e=postsOnField[i];if(!e)continue;
     e.art.hidden=true;if(e.badge)e.badge.hidden=true;
   }
   for(const u of g.towers){
     let entry=postsOnField[u.id];
     if(!entry){
       const art=document.createElement('canvas');
       art.width=288;art.height=288;art.className='castle';
       fixedLayer.appendChild(art);
       entry=postsOnField[u.id]={art};
     }
     const enemy=+(u.s!==us),destroyed=u.hp<=0,iced=u.ice>0;
     const id=destroyed?14:enemy*2+(u.main?0:1);
     if(changed||id!==entry.id||entry.iced!==iced){
       entry.id=id;entry.iced=iced;
       const ground=Y(u.y)+(destroyed?12:u.main?31:23);
       const ratio=crop[id][3]/crop[id][2]*aspect*1.25;
       const body=destroyed?57:u.main?91:48;
       const w=Math.min(body,(ground-6)/ratio);
       const art=entry.art,p=art.getContext('2d');
       // 120 logical units wide, ground line 100 units from the top.
       art.style.cssText='left:'+(u.x-60)/4+'%;top:'+(ground-100*aspect*1.25)/5+'%;width:30%;height:'+(30*aspect)+'%';
       p.setTransform(2.4,0,0,2.4,144,240);
       p.clearRect(-60,-100,120,120);
       const shadow=baseTile(body,0,true);
       p.drawImage(shadow,-shadow.width/4,-3-shadow.height/4,shadow.width/2,shadow.height/2);
       const h=w*crop[id][3]/crop[id][2];
       const castle=cache(id);
       if(!castle){fixedLayer.hidden=true;return false}
       p.drawImage(castle.tiles[0],-w/2,-h,w,h);
       if(iced&&!destroyed)p.drawImage(frost,-w*.58,-w*1.08,w*1.16,w*1.2);
       entry.by=enemy&&!u.main?Math.max(3,ground-w*ratio-16):ground-(u.main&&!enemy?0:1);
       entry.hp=-1;
     }
     if(entry.hp!==u.hp||entry.badge?.value===-1){
       if(!changed&&!crowded&&!reduce&&!destroyed&&entry.hp>u.hp)
         entry.art.animate?.([{transform:'rotate(-3deg)'},{transform:'rotate(2deg)'},{transform:'none'}],165);
       entry.hp=u.hp;
       if(destroyed){if(entry.badge)entry.badge.hidden=true;continue}
       const badge=towerNumber(u,0,0,enemy,u.main?77:56,13,true);
       if(!entry.badge){entry.badge=badge;badge.className='fortHP';fixedLayer.appendChild(badge)}
       badge.hidden=false;
       badge.style.left=(u.x-46)/4+'%';badge.style.top=(entry.by-3.5)/5+'%';
     }
     if(entry.attack!==u.attack){
       entry.attack=u.attack;
       if(!changed&&!crowded&&!reduce&&!destroyed&&u.attack===g.tick)
         entry.art.animate?.([{transform:'translateY(-2px)'},{transform:'none'}],145);
     }
   }
   return true;
 }
 function bar(u,x,y,enemy){
   const w=u.tower?(u.main?77:56):u.boss?57:Math.min(36,Vale.cards[u.card].size*.73),h=u.tower?13:u.boss?6:3.3;
   const a=x-w/2,b=Math.min(1,u.hp/u.max)*w;
   if(!u.tower&&!u.building){
     const bx=Math.max(9,a-6),by=Math.max(9,y+h/2);
     if(safe||failed)text(String(u.level||1),bx,by,12,enemy?'#ffafa9':'#ffdf89');
     else tileAt(badge(u.level||1,enemy),bx,by,17,17*sx/sy);
     if(crowded&&!u.inspired&&!u.boss&&u.hp===u.max)return;
   }
   if(u.inspired||u.boss){
     if(batch)rect(a,y-2,w,1.6,0xffd365);
     else{ctx.fillStyle='#ffcf54';ctx.fillRect(a,y-2,w,1.6)}
   }
   if(batch){
     fastBar(u,x,y,enemy,w,h,b);
     const age=displayTick-u.hit;
     if(!crowded&&!u.tower&&!reduce&&age<8&&u.previous>u.hp)
       rect(a+b,y,w*(u.previous-u.hp)/u.max*(1-age/8),h,0xffdb87);
     return;
   }
   const elapsed=displayTick-u.hit;
   if(u.tower){
     towerNumber(u,x,y,enemy,w,h);
     if(!compact&&elapsed<9&&u.previous>u.hp&&!reduce){
       ctx.save();ctx.globalAlpha=1-elapsed/10;
       text('−'+(u.previous-u.hp),x+(x>210?1:-1)*36,y-14-elapsed*1.6,12,'#ffecaa');ctx.restore();
     }
     return;
   }
   ctx.fillStyle='#0a0c13';ctx.fillRect(a-1,y-1,w+2,h+2);
   if(compact&&!u.building){
     ctx.fillStyle=colors[enemy];ctx.fillRect(a,y,b,h);
     return;
   }
   if(u.building){
     const left=Math.max(0,(u.expires-displayTick)/Vale.cards[u.card].life);
     ctx.fillStyle='#132133';ctx.fillRect(a-1,y+h+1,w+2,3);
     ctx.fillStyle='#ffdc84';ctx.fillRect(a,y+h+1.5,w*left,1.8);
   }
   if(elapsed<9&&u.previous>u.hp){
     ctx.fillStyle='#f9cb84';ctx.fillRect(a,y,b+(u.previous-u.hp)*w/u.max*(1-Math.max(0,elapsed-3)/6),h);
   }
   ctx.fillStyle=enemy?'#be282b':'#0876c7';ctx.fillRect(a,y,b,h);
   ctx.fillStyle=colors[enemy];ctx.fillRect(a,y,b,h*.49);
   if(!compact){ctx.fillStyle='#ffffff88';ctx.fillRect(a,y,b,.85)}
 }
 let fraction=1,compact=false,pressure=false;
 function tween(from,to){return from===undefined?to:from+(to-from)*fraction}
 // Visual state stays outside the simulation and its replay snapshots.
 // Keep normal movement exact. Spread large collision corrections over
 // several display frames instead of jerking a fighter sideways in 50 ms.
 const visual=new WeakMap();
 function follow(u,x,y){
   let p=visual.get(u);
   if(!p){
     p={x,y,t:displayTick,step:0};
     visual.set(u,p);
   }
   const dt=displayTick-p.t,dx=x-p.x,dy=y-p.y;
   const d2=dx*dx+dy*dy;
   const limit=dt*(Vale.cards[u.card].speed/Vale.HZ+1.55);
   if(dt>0&&dt<3&&d2>limit*limit&&d2<1600){
     const f=limit/Math.sqrt(d2);
     p.x+=dx*f;p.y+=dy*f;
   }else{p.x=x;p.y=y}
   const target=u.walk>u.prevWalk&&!u.ice?1:0;
   p.step+=Math.min(1,Math.max(0,dt)*.62)*(target-p.step);
   if(Math.abs(p.step-target)<.025)p.step=target;
   p.t=displayTick;
   return p;
 }
 function drawEntity(u,g,labels){
   let x=tween(u.prevX,u.x),y=Y(tween(u.prevY,u.y)),enemy=+(u.s!==us),color=colors[enemy],tower=u.tower;
   const body=tower?(u.main?91:48):Vale.cards[u.card].size*1.15;
   let id=tower?(enemy*2+(u.main?0:1)):Vale.cards[u.card].art;
   if(tower&&u.hp<=0){
     if(batch)base(48,enemy,true,x,y);else oval(x,y,34,13,'#261e19a8');
     sprite(14,x,y+12,57);return;
   }
   const aerial=u.card===9||u.card===10;
   let strength=0;
   if(!tower&&!u.building&&!reduce){
     const p=follow(u,x,y);
     x=p.x;y=p.y;strength=p.step;
   }
   const walking=strength>0&&rigs[id];
   const cycle=walking?tween(u.prevWalk,u.walk)/rigs[id][7]+u.id*.37:0;
   const flying=aerial&&!reduce&&!u.ice;
   const beat=flying?(phase*(id===12?4.1:2.35)+u.id*.39)%1:0;
   const pose=flying?1+Math.floor(beat*frames):walking?1+Math.floor(cycle*frames)%frames:0;
   const sway=walking?Math.sin(cycle*tau)*strength:0;
   const tilt=sway*(id===5?.048:.036);
   const alive=!reduce&&!u.ice&&!tower&&!u.building;
   const bob=aerial?-6+(flying?Math.sin(beat*tau+1)*2.65:0):
     -Math.abs(sway)*(id===8?3.3:2.1);
   const dt=displayTick-u.attack,age=displayTick-u.hit;
   // The blow lands on the simulation tick. Wind up near the end of a
   // stationary reload, then recover with a slower, weighted backswing.
   const heavy=id===5||id===8,duration=heavy?8:6;
   const kick=dt>=duration||dt<0||reduce||u.ice?0:(1-dt/duration)**2;
   const prep=alive&&u.cd>0&&u.cd<=4&&strength<.08&&u.attack>=0?
      (4-u.cd+fraction)*.25:0;
   const flinch=alive&&age>=0&&age<4?(1-age/4)**2:0;
   const punch=age<3;
   const ground=y+(tower?(u.main?31:23):12);
   let w=body*(u.boss?1.37:1),h=crop[id][3]/crop[id][2]*sx/sy;
   if(tower)w=Math.min(w,(ground-6)/h);
   const top=ground-w*h;
   if(!crowded||tower||u.building||u.boss)base(body,enemy,tower,x,ground);
   if(!tower&&!reduce&&displayTick-u.born<7){
     const t=Math.max(0,(displayTick-u.born)/7)-1;
     w*=1+1.6*t*t*t+1.1*t*t;
   }
   let dx=0,dy=0,lean=0;
   if(alive){
     if(kick||prep){
       const len=Math.hypot(u.strikeX,u.strikeY)||1;
       const melee=Vale.cards[u.card].reach<15;
       const push=(kick-prep*.42)*(melee?(heavy?10:8):-4);
       dx=push*u.strikeX/len;dy=push*u.strikeY/len*(us?-1:1);
     }
     lean=tilt+u.dx*((kick-prep*.7)*(heavy?.17:.12)-flinch*.13);
     dy-=flinch*2.6;
     if(!crowded&&!walking&&!aerial)dy+=.67*Math.sin(phase*3.6+u.id);
   }
   sprite(id,x+dx,ground+bob+dy-(tower||u.building?kick*2.4:0),w,!tower&&!u.building&&u.dx<0,lean,pose);
   if(tower&&u.hp<u.max*.47&&!compact){
     for(let j=0;j<3;j++){
       const q=(phase*1.6+j/3)%1;
       let px=x+Math.sin(j*8)*body*.22,py=ground-w*h*.48-q*22;
       oval(px,py-6,3+q*4,4+q*5,'#130e1555');glow(px,py+8,11,'#ff620e');oval(px,py+7,2,4,'#ffde68');
     }
   }
   if(u.guard)tileAt(shield,x+dx,ground+dy+bob-w*h*.48,w*1.1,w*h*1.16);
   if(u.ice>0&&compact)tileAt(frost,x,ground-body*.48,body*1.16,body*1.2);
   else if(u.ice>0){
     const cy=ground-body*.48;
     oval(x,cy,body*.56,body*.58,'#77e7ff73','#d8ffff',1.8);
     for(let i=0;i<6;i++)line(x,cy,x+Math.cos(i*tau/6)*13,cy+Math.sin(i*tau/6)*13,'#f3ffff',2.2);
   }
   if(punch&&!compact)glow(x,y-9,body*.61,'#ffe6a5',.76);
   let by=tower?ground-1:top-7+bob;
   if(tower&&enemy&&!u.main)by=top-16;
   if(tower&&u.main&&!enemy)by=Math.min(482,ground);
   // Intact troops keep their level badge even when crowd bars are hidden.
   const label=labels[labelCount]||(labels[labelCount]={});
   labelCount++;label.u=u;label.x=x;label.y=Math.max(3,by);label.enemy=enemy;
 }
 function shot(b){
   const f=Math.min(1,(displayTick-b.from)/(b.at-b.from)),color=colors[+(b.s!==us)];
   if(b.spell){
     if(b.id===3){
       const x=b.x-(1-f)*75,y=Y(b.y)-(1-f)*162;
       glow(x,y,41,'#ff780d');
       if(compact){tileAt(fireball,x-6.75,y-15,54,66);return}
       for(let j=9;j>=0;j--)oval(x-j*4+Math.sin(j*6.7+phase*23)*2,y-j*8,12-j,13-j,j<3?'#ffcd49':'#ff571dd9');
       oval(x,y,9,10,'#773318','#fff593',3);
     }
     return;
   }
   const target=visual.get(b.target);
   const tx=target?.x??tween(b.target.prevX,b.target.x),ty=target?Y(target.y):tween(b.target.prevY,b.target.y);
   const x=b.x+(tx-b.x)*f,y=Y(b.y)+(Y(ty)-Y(b.y))*f-(1-f)*(b.tower?30:18)-Math.sin(Math.PI*f)*17-7;
   const dx=tx-b.x,dy=Y(ty)-Y(b.y)+(b.tower?30:18)-Math.PI*17*Math.cos(Math.PI*f);
   const len=Math.hypot(dx,dy)||1;
   const index=b.heal||b.card===23?3:b.card===18?4:b.card===19?3:b.card===2?1:b.card===9?2:b.card===0||b.card===21||b.tower?0:b.s===us?4:5;
   const width=index===0?28:index===2?37:30;
   stamp(trails[index],x-width*.25*dx/len,y-width*.25*dy/len,width,index===0?13:17,Math.atan2(dy,dx));
 }
 const sparks=Array.from({length:26},(_,i)=>[Math.cos(2.4*i),Math.sin(2.4*i),.43+.56*(i*17%19)/18]);
 function particles(x,y,r,v,n,c,gravity=0){
   if(compact||reduce)n=Math.ceil(n*.42);
   else if(touch)n=Math.ceil(n*.75);
   const length=r*.15*(1-v);
   y+=gravity*v*v;
   // Batch sparks of the same colour into one path.
   for(let j=0;j<2;j++){
     ctx.beginPath();
     for(let i=0;i<n;i++){
       if(+(i%3!==0)!==j)continue;
       const [dx,dy,k]=sparks[i],rho=r*k*v,xx=x+dx*rho,yy=y+dy*rho;
       ctx.moveTo(xx,yy);ctx.lineTo(xx+dx*length,yy+dy*length);
     }
     ctx.strokeStyle=j?c:'#fff8cb';ctx.lineWidth=j?1.95:1;ctx.stroke();
   }
 }
 function effect(f){
   let v=Math.max(0,Math.min(1,(displayTick-f.t)/f.life)),x=f.x,y=Y(f.y),c=colors[+(f.s!==us)];
   if(f.type==='guard'){
     const span=reduce?55:48+v*40;
     tileAt(shield,x,y-9,span,span*sx/sy,1-v);return;
   }
   if(f.type==='arc'){
     const dx=f.endX-x,dy=Y(f.endY)-y;
     stamp(discharge,x+dx*.5,y+dy*.5-10,Math.hypot(dx,dy)+2,reduce?6:15,Math.atan2(dy,dx),1-v);return;
   }
   let magic=f.card===23?'#80ed99':f.card===20||f.card===22?'#ff7925':f.card===1||f.card===8?'#ffe87b':f.card===6?'#90ebff':f.card===3||f.card===9?'#ff7925':f.card===11||f.card===15?'#ffe87b':'#bf75ff';
   if(!reduce){
     const out=1-(1-v)**2,enemy=+(f.s!==us);
     if(f.type==='spark'||f.type==='contact'){
       const cut=f.type==='spark'&&f.card!==1&&f.card!==5;
       const turn=cut?(us?-f.angle:f.angle)+out*1.65-.95:f.t+v*.45;
       const size=(cut?52:39)*(.5+out*.62);
       stamp(cut?slash:impact,x,y-11,size,size,turn,1-v*v);
       return;
     }
     if(f.type==='spawn'){
       const span=26+36*out;
       tileAt(gate[enemy],x,y+8,span,span*.48,1-v*v);
       return;
     }
     if(f.type==='poof'){
       const size=20+38*out;
       stamp(motes[enemy],x,y-9-24*v,size,size,f.t+v,1-v*v);return;
     }
   }
   if(compact){
     if(f.type==='spark'||f.type==='contact'||f.type==='spawn'||f.type==='poof'){
       glow(x,y-8,20,c,1-v);return;
     }
     if(f.type==='launch')return;
     if(f.type==='burst'||f.type==='splash'||f.type==='collapse'||f.type==='cast'){
       const collapse=f.type==='collapse',cast=f.type==='cast';
       const radius=(collapse?58:f.area)*(cast?1:.27+.76*Math.sqrt(v));
       stamp(waves.get(collapse?'#ff7b32':magic),x,y,radius*2.13,radius*2.13,reduce?0:v*.9,cast?.58:1-v);
       if(collapse&&!reduce&&!crowded)stamp(impact,x,y-20*v,97,83,v,1-v);
       if(f.card===11&&!cast)tileAt(bolt,x,y-70,64,150,1-v);
       return;
     }
     if(batch){
       if(f.type==='heal'||f.type==='gem'){
         const heal=f.type==='heal';
         digits(heal?'+'+(f.amount||72):'+2',x,y-13-v*28,heal?0xb3ffb3:0xf8baff);
       }
       return;
     }
   }
   ctx.save();ctx.globalAlpha=Math.min(1,1.4-v*1.36);
   switch(f.type){
     case 'launch':glow(x,y-(f.card===undefined?34:18),12,'#ffda79',.8);break;
     case 'cast':oval(x,y,f.area,f.area,magic+'48',magic,2);break;
     case 'burst':
     case 'splash':{
       if(f.card===11){
         for(let j=0;j<2;j++){
           ctx.beginPath();ctx.moveTo(x,y);
           for(let k=1;k<16;k++)ctx.lineTo(x+k*(j?-3:3)+12*Math.sin(k*651+Math.floor(v*4)),y-k*17);
           ctx.strokeStyle='#fcba4e';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
         }
       }
       const radius=f.area*(.24+.84*Math.sqrt(v));
       glow(x,y,radius*1.38,magic);oval(x,y,radius,radius,magic+'3b',magic,2);
       glow(x,y,radius*.61,'#fff6d8',1-v);particles(x,y,f.area*1.35,Math.sqrt(v),26,magic);
       if(f.card===6)for(let k=0;k<8;k++)line(x,y,x+radius*Math.cos(k*tau/8),y+radius*Math.sin(k*tau/8),'#efffff',2);
       break;
     }
     case 'heal':glow(x,y-10,23,'#45ffc1');text('+'+(f.amount||72),x,y-13-v*28,14,'#b3ffb3');break;
     case 'gem':text('+2',x,y-v*37,23,'#f8baff');break;
     case 'spawn':glow(x,y,25,c);oval(x,y+5,16+v*15,8+v*9,'#ffffff28',c,2);particles(x,y,26,v,9,c,-25);break;
     case 'spark':
     case 'contact':
       if(f.type==='spark'&&(f.card===4||f.card===8)){
         let a=us?-f.angle:f.angle;
         ctx.beginPath();ctx.arc(x-Math.cos(a)*15,y-10-Math.sin(a)*15,21,a-1.4+v,a+.3+v);ctx.strokeStyle='#fff4c9';ctx.lineWidth=3.6*(1-v);ctx.stroke();
       }
       glow(x,y-12,16,'#ffe5be');particles(x,y-12,22,v,9,'#ffc461',6);break;
     case 'collapse':
       glow(x,y,66,'#ff7b32');particles(x,y-21,63,Math.sqrt(v),30,'#ffbe50',42);
       for(let i=0;i<6;i++)oval(x+Math.sin(i*12)*v*35,y-v*45+i*2,9+14*v,11+14*v,'#35262361');
       break;
     default:particles(x,y-12,30,v,12,c,14);
   }
   ctx.restore();
 }
 const units=[],labels=[],zones=new Uint8Array(256);
 let labelCount=0;
 const ascending=(a,b)=>a.y-b.y,descending=(a,b)=>b.y-a.y;
 function draw(g,side,selection,pointer,now,alpha,light,low,terrain=0){
   try{return paintFrame(g,side,selection,pointer,now,alpha,light,low,terrain)}
   catch(error){
     if(!renderer||safe||failed)throw error;
     renderer=batch=null;failed=true;
     return paintFrame(g,side,selection,pointer,now,alpha,light,low,terrain);
   }
 }
 function paintFrame(g,side,selection,pointer,now,alpha=1,light=false,low=false,terrain=0){
   if(!canvas.width||!canvas.height)return;
   if(low!==pressure||compact!==light)size(light,low);
   compact=light;pressure=low;
   crowded=compact&&(low||g.units.length>=9);
   us=side;phase=now/1000;fraction=alpha;
   displayTick=g.tick+Math.min(.999,alpha);
   const fixed=syncForts(g);
   batch=compact&&!safe&&!failed&&renderer?.begin(canvas.width,canvas.height)?renderer:null;
   if(renderer?.failed){failed=true;batch=null;renderer=null}
   if(surface){
     const hide=!batch||batch.waiting===true;
     if(surface.hidden!==hide)surface.hidden=hide;
   }
   if(!batch)ctx.clearRect(0,0,400,500);
   if(!reduce&&!compact&&!g.raid&&(!terrain||terrain===2)){
     // One batched path for the snow. The lamps are part of the background.
     ctx.beginPath();
     for(let i=0;i<(touch?14:32);i++){
       const x=(i*173+phase*6)%420-10+4*Math.sin(phase+i);
       const y=(i*81+phase*(13+i%5*4))%510-5,r=.7+.32*(i%3);
       ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,tau);
     }
     ctx.fillStyle='#ffffffcc';ctx.fill();
   }
   const card=Vale.cards[selection];
   if(batch&&card&&!card.spell){
     rect(0,0,400,218,0x9e1115,.26);rect(0,282,400,218,0x127ad8,.14);
     for(let j=0;j<400;j+=12)rect(j,281,6,1.6,0xcfffff);
   }else if(card&&!card.spell){
     ctx.fillStyle='#9e111542';ctx.fillRect(0,0,400,218);
     ctx.fillStyle='#127ad824';ctx.fillRect(0,282,400,218);
     ctx.setLineDash([6,6]);line(0,282,400,282,'#cfffff',1.6);ctx.setLineDash([]);
   }
   if(g.gem>=0){
     let x=Vale.BRIDGES[g.gem],y=250+3*Math.sin(phase*4);
     glow(x,y,30,'#db6eff');
     if(batch)batch.quad(ring,x,251,33,31,0,false,.5,0xfff9c1);
     else oval(x,251,16,15,'#cb40ff66','#fff9c1',1.5);
     sprite(13,x,y+13,17);
   }
   units.length=labelCount=0;
   if(!fixed)for(let i=0;i<g.towers.length;i++)units.push(g.towers[i]);
   for(let i=0;i<g.units.length;i++)units.push(g.units[i]);
   units.sort(us?descending:ascending);
   for(let i=0;i<units.length;i++)drawEntity(units[i],g,labels);
   labels.length=labelCount;
   for(let b of g.shots)shot(b);
   // Preserve casts, building destruction and damage. Merge only overlapping
   // decorative flashes so a swarm cannot flood the renderer on one tick.
   let flashes=crowded?2:6;
   if(compact)zones.fill(0);
   for(let i=g.fx.length-1;i>=0;i--){
     const f=g.fx[i];
     if(crowded&&f.type==='spawn'&&displayTick-f.t>4)continue;
     if(compact&&(f.type==='spawn'||f.type==='spark'||f.type==='contact'||f.type==='poof')){
       const cell=(f.x>>5)+(f.y>>5)*16;
       if(!flashes||zones[cell])continue;
       zones[cell]=1;flashes--;
     }
     effect(f);
   }
   for(const {u,x,y,enemy} of labels)if(!u.tower)bar(u,x,y,enemy);
   for(const {u,x,y,enemy} of labels)if(u.tower)bar(u,x,y,enemy);
   if(card&&pointer){
     const {x,y}=pointer,d=card.area||23,yes=Vale.valid(g,side,selection,x,Y(y));
     if(batch){
       if(card.aura||card.sweep){
         const span=2*(card.aura||card.sweep);
         batch.quad(ring,x,y,span,span,0,false,.5,0xffda73,.75);
       }
       if(card.building&&card.reach)batch.quad(ring,x,y,card.reach*2,card.reach*2,0,false,.5,0xaedfff,.68);
       batch.quad(ring,x,y,d*2,d*2,0,false,.5,yes?0x83ffcc:0xff6a6a);
       if(!card.spell)sprite(card.art,x,y+10,card.size,x>200,0,0,.74);
       else batch.quad(aura,x,y,17,17);
     }else{
       if(card.aura||card.sweep)oval(x,y,card.aura||card.sweep,card.aura||card.sweep,'#ffb12818','#ffda73',1.25);
       if(card.building&&card.reach)oval(x,y,card.reach,card.reach,'#136c9422','#ffffffbb',1.25);
       oval(x,y,d,d,yes?'#00ffab44':'#ff19195c',yes?'#f7ffcc':'#ff6a6a',2.4);
       if(!card.spell){ctx.globalAlpha=.74;sprite(card.art,x,y+10,card.size,x>200);ctx.globalAlpha=1}
       else oval(x,y,5,5,'#fff');
     }
   }
   if(batch)return batch.flush();
   return true;
 }
 function info(){return (batch?.mode||'2D')+' · '+canvas.width+' × '+canvas.height}
 function compatibility(value){safe=value}
 return {draw,size,atlas,info,compatibility};
})();
