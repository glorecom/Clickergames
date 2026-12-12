'use strict';
const Arena=(()=>{
 const canvas=document.getElementById('board'),ctx=canvas.getContext('2d');
 const atlas=new Image();atlas.src='pieces.webp';
 // Tight rectangles on the 1000 px transparent sheet.
 const crop=[[28,4,236,246],[302,8,168,242],[516,6,238,244],[800,10,166,240],
  [9,259,240,235],[256,272,236,216],[507,258,245,223],[782,260,197,225],
  [6,518,244,208],[255,508,244,225],[500,507,250,224],[770,515,230,215],
  [8,756,223,210],[268,756,199,210],[490,774,244,181],[754,761,236,208]];
 const colors=['#27c8ff','#ff5556'];
 let us=0,phase=0,sx=1,sy=1;
 const Y=y=>Vale.orient(y,us);
 function size(){
   const dpi=Math.min(devicePixelRatio||1,2);
   canvas.width=Math.floor(canvas.clientWidth*dpi);canvas.height=Math.floor(canvas.clientHeight*dpi);
   sx=canvas.width/400;sy=canvas.height/500;ctx.setTransform(sx,0,0,sy,0,0);
 }
 function sprite(n,x,y,w,flip=false,lean=0){
   if(!atlas.naturalWidth)return;
   let [l,t,a,b]=crop[n],h=w*b/a*sx/sy;
   ctx.save();ctx.translate(x,y);ctx.rotate(lean);if(flip)ctx.scale(-1,1);
   ctx.drawImage(atlas,l,t,a,b,-w/2,-h,w,h);ctx.restore();
 }
 function oval(x,y,w,h,fill,line=null,thick=1.5){
   ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,2*Math.PI);
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(line){ctx.strokeStyle=line;ctx.lineWidth=thick;ctx.stroke()}
 }
 function pill(x,y,w,h,fill){
   ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(5,h/2));ctx.fill();
 }
 function label(text,x,y,size,color='#fff'){
   ctx.font='900 '+size+'px Vale, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.lineJoin='round';ctx.lineWidth=3.1;ctx.strokeStyle='#091e2a';ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);
 }
 function drawEntity(u,g){
   let x=u.x,y=Y(u.y),enemy=+(u.s!==us),color=colors[enemy],tower=u.tower;
   const body=tower?(u.main?88:52):Vale.cards[u.card].size;
   let id=tower?(enemy*2+(u.main?0:1)):Vale.cards[u.card].art;
   if(tower&&u.hp<=0){sprite(14,x,y+12,57);return}
   let bob=tower?0:Math.sin(u.walk*.37)*2;
   let kick=1-Math.min(1,(g.tick-u.attack)/5),punch=u.hit+3>g.tick;
   let ground=y+(tower?(u.main?31:23):10),w=body*(1+kick*.05);
   const ratio=crop[id][3]/crop[id][2]*sx/sy;
   let top=ground-w*ratio;
   if(u.main&&top<1){w=(ground-2)/ratio;top=2}
   oval(x,ground-3,body*.48,body*.13,'#0e242962');
   if(!tower)oval(x,ground-4,body*.44,body*.156,enemy?'#902430ad':'#00579aaa',color,2);
   if(!tower&&g.tick-u.born<7)w*=.43+.57*(g.tick-u.born)/7;
   const naturalRight=[4,8].includes(id),flip=!tower&&(u.dx>0)!==naturalRight;
   sprite(id,x+(tower?0:kick*u.dx*4),ground+bob-(tower?kick*2:0),w,flip,punch?.065:tower?0:bob*.024);
   if(u.ice>0){oval(x,ground-body*.48,body*.56,body*.58,'#77e7ff88','#d8ffff',1.8);label('❄',x,ground-body*.48,18)}
   if(punch)oval(x+3,y-6,body*.26,body*.27,'#fffada6b');
   const bw=tower?(u.main?79:57):body*.85,bh=tower?14:5;
   let by=tower?ground-2:top-7;
   if(tower&&u.main&&!enemy)by=Math.min(482,ground);
   pill(x-bw/2-1.6,by-1.7,bw+3.2,bh+3.4,'#102233');
   pill(x-bw/2,by,bw*u.hp/u.max,bh,color);
   pill(x-bw/2,by,bw*u.hp/u.max,bh*.32,'#ffffff66');
   if(tower)label(u.hp,x,by+bh*.52,12.4);
 }
 function shot(b,tick){
   const f=(tick-b.from)/(b.at-b.from),color=colors[+(b.s!==us)];
   if(b.spell){
     if(b.id===3){
       for(let j=7;j>=0;j--)oval(b.x-(1-f)*75-j*4,Y(b.y)-(1-f)*152-j*7,13-j,13-j,j<2?'#ffeb78':'#ff601b9c','#ff451c');
     }
     return;
   }
   let x=b.x+(b.target.x-b.x)*f,y=Y(b.y)+(Y(b.target.y)-Y(b.y))*f-(1-f)*(b.tower?30:18)-Math.sin(Math.PI*f)*17;
   let tone=b.heal?'#5aff8c':b.card===2?'#ce73ff':b.card===9?'#ff9000':color;
   oval(x,y,8,8,tone+'75');oval(x,y,4.2,4.2,tone,'#fff',1.2);
 }
 function effect(f,tick){
   let v=(tick-f.t)/f.life,x=f.x,y=Y(f.y),c=colors[+(f.s!==us)],magic=f.card===6?'#90ebff':f.card===3?'#ff7825':'#e4b7ff';
   ctx.save();ctx.globalAlpha=Math.min(1,1.4-v*1.35);
   switch(f.type){
     case 'cast':oval(x,y,f.area,f.area,magic+'60',magic,2);break;
     case 'burst':
     case 'splash':
       if(f.card===11){ctx.beginPath();ctx.moveTo(x+30,y-200);ctx.lineTo(x-15,y-70);ctx.lineTo(x+16,y-76);ctx.lineTo(x,y);ctx.lineWidth=7;ctx.strokeStyle='#fff';ctx.stroke()}
       let radius=f.area*(.35+.8*v);
       oval(x,y,radius,radius,magic+'99','#fff2c7',4);
       for(let i=0;i<10;i++)oval(x+Math.cos(i*2.4)*radius,y+Math.sin(i*2.4)*radius,6,6,'#fff9c1',magic);
       break;
     case 'heal':label('+',x,y-v*28,22,'#61ff8b');break;
     case 'gem':label('+2',x,y-v*37,23,'#f8baff');break;
     case 'spawn':oval(x,y,15+v*14,8+v*9,'#ffffff52',c,3);break;
     default:
       const r=f.type==='collapse'?43:f.type==='spark'?14:23;
       for(let i=0;i<9;i++){
         let a=2.4*i;
         oval(x+Math.cos(a)*r*v,y-12+Math.sin(a)*r*v,r*.28*(1-v)+1,r*.28*(1-v)+1,i%2?'#fff5b3':'#ffb03d');
       }
   }
   ctx.restore();
 }
 function draw(g,side,selection,pointer,now){
   if(!canvas.width||!canvas.height)return;
   us=side;phase=now/1000;ctx.clearRect(0,0,400,500);
   for(let j=0;j<20;j++){
     let x=(j*89+phase*13)%400;
     if(Math.abs(x-104)>28&&Math.abs(x-296)>28){
       let y=235+(j*31%29);
       oval(x,y,2+Math.sin(j+phase),.95,'#f2ffff9c');
     }
   }
   const card=Vale.cards[selection];
   if(card&&!card.spell){
     ctx.fillStyle='#be344142';ctx.fillRect(0,0,400,218);
     ctx.fillStyle='#0091f022';ctx.fillRect(0,282,400,218);
     ctx.beginPath();ctx.moveTo(0,282);ctx.lineTo(400,282);ctx.setLineDash([6,6]);ctx.strokeStyle='#cfffff';ctx.lineWidth=1.6;ctx.stroke();ctx.setLineDash([]);
   }
   if(g.gem>=0){
     let x=Vale.BRIDGES[g.gem],y=250+3*Math.sin(phase*4);
     oval(x,251,20,17,'#d260ff69','#fff9c1',2);sprite(13,x,y+12,26);
   }
   const units=[...g.towers,...g.units].sort((a,b)=>Y(a.y)-Y(b.y));
   for(let u of units)drawEntity(u,g);
   for(let b of g.shots)shot(b,g.tick);
   for(let f of g.fx)effect(f,g.tick);
   if(card&&pointer){
     const {x,y}=pointer,d=card.area||23,yes=Vale.valid(g,side,selection,x,Y(y));
     oval(x,y,d,d,yes?'#00ffab44':'#ff19195c',yes?'#f7ffcc':'#ff6a6a',2.4);
     if(!card.spell){ctx.globalAlpha=.74;sprite(card.art,x,y+10,card.size);ctx.globalAlpha=1}
     else{oval(x,y,5,5,'#fff')}
   }
 }
 return {draw,size,atlas};
})();
