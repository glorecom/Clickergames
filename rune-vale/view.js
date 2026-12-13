'use strict';
const Arena=(()=>{
 const canvas=document.getElementById('board'),ctx=canvas.getContext('2d');
 const atlas=new Image();atlas.src='pieces.webp?v=3';
 const crop=[[0,0,254,249],[305,0,157,246],[501,0,253,248],[805,1,156,246],
  [0,253,246,245],[254,259,245,233],[506,251,244,249],[755,264,245,231],
  [0,506,248,237],[253,502,240,244],[499,501,233,245],[744,500,256,242],
  [0,759,247,233],[302,760,140,231],[496,759,255,231],[755,765,239,227]];
 const band=new Image();band.src='band.webp';
 // The illustrated deck and the units use the same silhouettes.
 const cells=[0,1,2,4,5,7,8,9,10];
 for(const [i,n] of cells.entries())crop[i+4]=[n%4*256,Math.floor(n/4)*256,256,256];
 const colors=['#46ceff','#ff5555'];
 let us=0,phase=0,sx=1,sy=1,displayTick=0;
 const Y=y=>Vale.orient(y,us);
 const tau=Math.PI*2;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function size(){
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(!width||!height)return;
   const dpi=Math.min(devicePixelRatio||1,1.5,Math.sqrt(640000/(width*height)));
   const w=Math.round(width*dpi),h=Math.round(height*dpi);
   if(w===canvas.width&&h===canvas.height&&sx===w/400)return;
   canvas.width=w;canvas.height=h;
   sx=canvas.width/400;sy=canvas.height/500;ctx.setTransform(sx,0,0,sy,0,0);
 }
 function sprite(n,x,y,w,flip=false,lean=0){
   const sheet=n>=4&&n<=12?band:atlas;
   if(!sheet.naturalWidth)return;
   let [l,t,a,b]=crop[n],h=w*b/a*sx/sy;
   ctx.save();ctx.translate(x,y);ctx.rotate(lean);if(flip)ctx.scale(-1,1);
   ctx.drawImage(sheet,l,t,a,b,-w/2,-h,w,h);ctx.restore();
 }
 function oval(x,y,w,h,fill,line=null,thick=1.5){
   ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(line){ctx.strokeStyle=line;ctx.lineWidth=thick;ctx.stroke()}
 }
 const lights=new Map();
 function glow(x,y,r,c,a=.84){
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
 const numbers=new Map();
 document.fonts?.ready.then(()=>numbers.clear());
 function towerNumber(u,x,y){
   let tile=numbers.get(u.id);
   if(!tile){
     tile=document.createElement('canvas');tile.width=112;tile.height=40;numbers.set(u.id,tile);
   }
   if(tile.value!==u.hp){
     const brush=tile.getContext('2d');
     brush.clearRect(0,0,112,40);brush.textAlign='center';brush.textBaseline='middle';
     brush.font='900 25px Vale, sans-serif';brush.strokeStyle='#09131f';brush.fillStyle='#fff';
     brush.lineWidth=5.6;brush.lineJoin='round';brush.strokeText(u.hp,56,20);brush.fillText(u.hp,56,20);
     tile.value=u.hp;
   }
   ctx.drawImage(tile,x-28,y-10,56,20);
 }
 function bar(u,x,y,enemy){
   const w=u.tower?(u.main?77:56):Math.min(39,Vale.cards[u.card].size*.8),h=u.tower?13:4;
   const a=x-w/2,b=Math.min(1,u.hp/u.max)*w;
   ctx.fillStyle='#0a0c13';
   if(u.tower){
     ctx.strokeStyle='#c9ad7b';ctx.lineWidth=.9;
     ctx.beginPath();ctx.moveTo(a-4,y+h/2);ctx.lineTo(a,y-1.6);ctx.lineTo(a+w,y-1.6);ctx.lineTo(a+w+4,y+h/2);
     ctx.lineTo(a+w,y+h+1.6);ctx.lineTo(a,y+h+1.6);ctx.closePath();ctx.fill();ctx.stroke();
   }else ctx.fillRect(a-1,y-1,w+2,h+2);
   const elapsed=displayTick-u.hit;
   if(elapsed<9&&u.previous>u.hp){
     ctx.fillStyle='#f9cb84';ctx.fillRect(a,y,b+(u.previous-u.hp)*w/u.max*(1-Math.max(0,elapsed-3)/6),h);
   }
   ctx.fillStyle=enemy?'#be282b':'#0876c7';ctx.fillRect(a,y,b,h);
   ctx.fillStyle=colors[enemy];ctx.fillRect(a,y,b,h*.49);
   ctx.fillStyle='#ffffff88';ctx.fillRect(a,y,b,.85);
   if(u.tower){
     towerNumber(u,x,y+h*.54);
     if(elapsed<9&&u.previous>u.hp&&!reduce){
       ctx.save();ctx.globalAlpha=1-elapsed/10;
       text('−'+(u.previous-u.hp),x+(x>210?1:-1)*36,y-14-elapsed*1.6,12,'#ffecaa');ctx.restore();
     }
   }
 }
 let fraction=1,compact=false;
 function tween(from,to){return from===undefined?to:from+(to-from)*fraction}
 function drawEntity(u,g,labels){
   let x=tween(u.prevX,u.x),y=Y(tween(u.prevY,u.y)),enemy=+(u.s!==us),color=colors[enemy],tower=u.tower;
   const body=tower?(u.main?91:48):Vale.cards[u.card].size*1.15;
   let id=tower?(enemy*2+(u.main?0:1)):Vale.cards[u.card].art;
   if(tower&&u.hp<=0){
     oval(x,y,34,13,'#261e19a8');sprite(14,x,y+12,57);return;
   }
   const aerial=u.card===9||u.card===10;
   let bob=tower||reduce?0:aerial?Math.sin(phase*6+u.id)*3-6:Math.sin(tween(u.prevWalk,u.walk)*.34)*1.6;
   const dt=displayTick-u.attack;
   let kick=dt>=6||reduce?0:Math.sin(Math.PI*(dt+1)/7),punch=u.hit+3>displayTick;
   const ground=y+(tower?(u.main?31:23):12);
   let w=body*(1+kick*.03),h=crop[id][3]/crop[id][2]*sx/sy;
   if(tower)w=Math.min(w,(ground-6)/h);
   const top=ground-w*h;
   oval(x+3,ground-1,body*.55,body*.16,'#080c1891');
   oval(x,ground-3,body*.41,body*.09,'#080a15ae');
   if(!tower){
     oval(x,ground-3,body*.46,body*.16,enemy?'#8f172582':'#056abf8c',color,1.9);
     if(displayTick-u.born<7)w*=.54+.46*(displayTick-u.born)/7;
   }
   let dx=0,dy=0;
   if(kick&&!tower){
     let len=Math.hypot(u.strikeX,u.strikeY)||1;
     const push=kick*(Vale.cards[u.card].reach<15?8:3);
     dx=push*u.strikeX/len;dy=push*u.strikeY/len*(us?-1:1);
   }
   sprite(id,x+dx,ground+bob+dy-(tower?kick*1.8:0),w,!tower&&u.dx<0,punch&&!reduce?.045:tower?0:bob*.015+kick*u.dx*.05);
   if(tower&&u.hp<u.max*.47){
     for(let j=0;j<3;j++){
       const q=(phase*1.6+j/3)%1;
       let px=x+Math.sin(j*8)*body*.22,py=ground-w*h*.48-q*22;
       oval(px,py-6,3+q*4,4+q*5,'#130e1555');glow(px,py+8,11,'#ff620e');oval(px,py+7,2,4,'#ffde68');
     }
   }
   if(u.ice>0){
     const cy=ground-body*.48;
     oval(x,cy,body*.56,body*.58,'#77e7ff73','#d8ffff',1.8);
     for(let i=0;i<6;i++)line(x,cy,x+Math.cos(i*tau/6)*13,cy+Math.sin(i*tau/6)*13,'#f3ffff',2.2);
   }
   if(punch)glow(x,y-9,body*.61,'#ffe6a5',.76);
   let by=tower?ground-1:top-7+bob;
   if(tower&&enemy&&!u.main)by=top-16;
   if(tower&&u.main&&!enemy)by=Math.min(482,ground);
   labels.push({u,x,y:Math.max(3,by),enemy});
 }
 function shot(b){
   const f=Math.min(1,(displayTick-b.from)/(b.at-b.from)),color=colors[+(b.s!==us)];
   if(b.spell){
     if(b.id===3){
       const x=b.x-(1-f)*75,y=Y(b.y)-(1-f)*162;
       glow(x,y,41,'#ff780d');
       for(let j=9;j>=0;j--)oval(x-j*4+Math.sin(j*6.7+phase*23)*2,y-j*8,12-j,13-j,j<3?'#ffcd49':'#ff571dd9');
       oval(x,y,9,10,'#773318','#fff593',3);
     }
     return;
   }
   const x=b.x+(b.target.x-b.x)*f,y=Y(b.y)+(Y(b.target.y)-Y(b.y))*f-(1-f)*(b.tower?30:18)-Math.sin(Math.PI*f)*17-7;
   const dx=b.target.x-b.x,dy=Y(b.target.y)-Y(b.y)+(b.tower?30:18)-Math.PI*17*Math.cos(Math.PI*f);
   const len=Math.hypot(dx,dy)||1;
   let tone=b.heal?'#5affb5':b.card===2?'#bc56ff':b.card===9?'#ff7608':color;
   if(b.card===0||b.tower){
     line(x,y,x-17*dx/len,y-17*dy/len,'#1c130a',3);line(x,y,x-16*dx/len,y-16*dy/len,'#ffd380',1.3);
     oval(x,y,2.1,2.1,'#fff');glow(x,y,7,color,.61);return;
   }
   for(let j=4;j>0;j--)oval(x-j*3.1*dx/len,y-j*3.1*dy/len,6-j,6-j,tone+'a2');
   glow(x,y,16,tone);oval(x,y,4.2,4.2,'#fff3bb',tone,2);
 }
 function particles(x,y,r,v,n,c,gravity=0){
   if(compact||reduce)n=Math.ceil(n*.5);
   for(let i=0;i<n;i++){
     let a=2.4*i,rho=r*(.43+.56*(i*17%19)/18),xx=x+Math.cos(a)*rho*v,yy=y+Math.sin(a)*rho*v+gravity*v*v;
     line(xx,yy,xx+Math.cos(a)*r*.15*(1-v),yy+Math.sin(a)*r*.15*(1-v),i%3?c:'#fff8cb',1+(i%3)*.65);
   }
 }
 function effect(f){
   let v=Math.max(0,Math.min(1,(displayTick-f.t)/f.life)),x=f.x,y=Y(f.y),c=colors[+(f.s!==us)];
   let magic=f.card===6?'#90ebff':f.card===3||f.card===9?'#ff7925':f.card===11?'#ffe87b':'#bf75ff';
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
     case 'heal':glow(x,y-10,23,'#45ffc1');text('+72',x,y-13-v*28,14,'#b3ffb3');break;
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
 function draw(g,side,selection,pointer,now,alpha=1,light=false){
   if(!canvas.width||!canvas.height)return;
   us=side;phase=now/1000;fraction=alpha;compact=light;
   displayTick=g.tick+Math.min(.999,alpha);ctx.clearRect(0,0,400,500);
   if(!reduce&&!compact){
     // One batched path for the snow. The lamps are part of the background.
     ctx.beginPath();
     for(let i=0;i<32;i++){
       const x=(i*173+phase*6)%420-10+4*Math.sin(phase+i);
       const y=(i*81+phase*(13+i%5*4))%510-5,r=.7+.32*(i%3);
       ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,tau);
     }
     ctx.fillStyle='#ffffffcc';ctx.fill();
   }
   const card=Vale.cards[selection];
   if(card&&!card.spell){
     ctx.fillStyle='#9e111542';ctx.fillRect(0,0,400,218);
     ctx.fillStyle='#127ad824';ctx.fillRect(0,282,400,218);
     ctx.setLineDash([6,6]);line(0,282,400,282,'#cfffff',1.6);ctx.setLineDash([]);
   }
   if(g.gem>=0){
     let x=Vale.BRIDGES[g.gem],y=250+3*Math.sin(phase*4);
     glow(x,y,30,'#db6eff');oval(x,251,16,15,'#cb40ff66','#fff9c1',1.5);sprite(13,x,y+13,17);
   }
   const units=[...g.towers,...g.units].sort((a,b)=>Y(a.y)-Y(b.y)),labels=[];
   for(let u of units)drawEntity(u,g,labels);
   for(let b of g.shots)shot(b);
   for(let f of g.fx)effect(f);
   for(const {u,x,y,enemy} of labels)if(!u.tower)bar(u,x,y,enemy);
   for(const {u,x,y,enemy} of labels)if(u.tower)bar(u,x,y,enemy);
   if(card&&pointer){
     const {x,y}=pointer,d=card.area||23,yes=Vale.valid(g,side,selection,x,Y(y));
     oval(x,y,d,d,yes?'#00ffab44':'#ff19195c',yes?'#f7ffcc':'#ff6a6a',2.4);
     if(!card.spell){ctx.globalAlpha=.74;sprite(card.art,x,y+10,card.size,x>200);ctx.globalAlpha=1}
     else oval(x,y,5,5,'#fff');
   }
 }
 return {draw,size,atlas};
})();
