/* Состояние игры и маска пыли. Этот модуль можно проверять без браузера. */
const Lunar = (() => {
  'use strict';
  const SECTORS=6, SIZE = 288, COUNT = SIZE * SIZE, LAST = 7;
  const PRICES = [[18,50,115,230,380],[35,80,170,290,450],[60,120,190,320,460]];
  const defaults = () => ({
    version:1, index:0, unlocked:0, stars:0, ranks:[0,0,0],
    slots:Array.from({length:8},() => ({cleared:0, found:false, seen:false, done:false, dust:''})),
    audio:false, volume:35, reduce:false, helper:true
  });
  const at = (game) => game.slots[game.index];
  const price = (game,i) => PRICES[i][game.ranks[i]];
  const radius = game => .044 + game.ranks[0] * .008;
  const bonus = game => game.ranks[1]*20;
  const tryBuy = (game,i) => {
    const cost = price(game,i);
    if(cost === undefined || cost > game.stars) return false;
    game.stars -= cost;
    game.ranks[i]++;
    if(i===2 && game.ranks[i]===1) game.helper=true;
    return true;
  };
  // Old completed saves predate sectors. Treat those as completed moons.
  const sector=s=>s.sector??(s.done?SECTORS-1:0);
  const more=s=>sector(s)<SECTORS-1;
  const next=game=>more(at(game))?game.index:(game.index+1)%(LAST+1);
  function travel(game,index){
    if(!Number.isInteger(index) || index<0 || index>game.unlocked || index>LAST) return false;
    game.index=index;
    const slot=at(game);
    if(slot.done){slot.sector=more(slot)?sector(slot)+1:0;slot.done=false;slot.dust='';delete slot.walk;}
    return true;
  }
  // Значения от 0 до 255 хранят плотность пыли. Сжимаем повторяющиеся байты по длине серии.
  function pack(bytes){
    let out='';
    for(let i=0;i<bytes.length;){
      const value=bytes[i]; let end=i+1;
      while(end<bytes.length && end-i<255 && value===bytes[end]) end++;
      out+=String.fromCharCode(end-i,value);
      i=end;
    }
    return btoa(out);
  }
  function unpack(str){
    const bytes=new Uint8Array(COUNT), raw=atob(str);
    let pos=0;
    for(let i=0;i<raw.length;i+=2){
      const end=pos+raw.charCodeAt(i);
      if(end>COUNT || i+1===raw.length) throw Error('Размер маски');
      bytes.fill(raw.charCodeAt(i+1),pos,end);
      pos=end;
    }
    if(pos!==COUNT) throw Error('Размер маски');
    return bytes;
  }
  const fresh=new Uint8Array(COUNT);
  let total=0;
  for(let i=0;i<COUNT;i++){
    const dx=i%SIZE+.5-SIZE/2, dy=Math.floor(i/SIZE)+.5-SIZE/2;
    if(dx*dx+dy*dy<(SIZE/2)**2){fresh[i]=255;total+=255;}
  }
  class Field {
    constructor(slot){
      this.bytes=slot.done ? new Uint8Array(COUNT) : slot.dust ? unpack(slot.dust) : fresh.slice();
      this.left=this.bytes.reduce((a,b)=>a+b,0);
    }
    get progress(){return (total-this.left)/total;}
    get percent(){return Math.floor(this.progress*100);}
    // Все координаты и радиус в долях диаметра, независимо от размеров экрана.
    dab(u,v,radius){
      const x=u*SIZE-.5, y=v*SIZE-.5, r=radius*SIZE;
      const x0=Math.max(0,Math.ceil(x-r)), x1=Math.min(SIZE-1,Math.floor(x+r));
      const y0=Math.max(0,Math.ceil(y-r)), y1=Math.min(SIZE-1,Math.floor(y+r));
      const r2=r*r;
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const k=j*SIZE+i, old=this.bytes[k];
        if(!old) continue;
        const d2=(x-i)**2+(y-j)**2;
        if(d2>=r2)continue;
        const val=Math.max(0,Math.round(255*(d2/r2-.63)/.37));
        if(val<old){this.bytes[k]=val; this.left-=old-val;}
      }
    }
    stroke(start,end,r){
      const before=this.left, dx=end.x-start.x,dy=end.y-start.y;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/(.32*r)));
      for(let j=1;j<=steps;j++)this.dab(start.x+j*dx/steps,start.y+j*dy/steps,r);
      if(this.progress>=.975){this.bytes.fill(0);this.left=0;}
      return before-this.left;
    }
    // Случайная пылинка с приоритетом плотных участков.
    spot(random=Math.random){
      let pick=Math.floor(random()*this.left);
      for(let i=0;i<COUNT;i++){
        pick-=this.bytes[i];
        if(pick<0)return {x:(i%SIZE+.5)/SIZE,y:(Math.floor(i/SIZE)+.5)/SIZE};
      }
      return {x:.5,y:.5};
    }
  }
  // Budget is in square metres per second, independent of the frame rate.
  // Distribute it over a capsule in front of the astronaut. Revisiting clean
  // terrain never earns credit, and idle time cannot be banked for a burst.
  function vacuum(field,pose,seconds,rank,paired=false,helper=false){
    if(!field.left||seconds<=0)return 0;
    const rate=helper?.105+rank*.021:(paired?1.06:1.67)*(1+rank*.065);
    const budget=Math.floor(rate*Math.min(seconds,helper?2.5:.14)*256*255);
    const R=helper?5+rank*.33:6.25+rank*.64;
    const dx=Math.sin(pose.yaw),dz=Math.cos(pose.yaw);
    const len=helper?0:Math.max(3,14-pose.pitch*8);
    const x=pose.x*16+143.5,z=pose.z*16+143.5;
    const loX=Math.max(0,Math.floor(x+Math.min(0,len*dx)-R)),hiX=Math.min(SIZE-1,Math.ceil(x+Math.max(0,len*dx)+R));
    const loZ=Math.max(0,Math.floor(z+Math.min(0,len*dz)-R)),hiZ=Math.min(SIZE-1,Math.ceil(z+Math.max(0,len*dz)+R));
    const bytes=field.bytes;
    let n=0,weight=0;
    for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
      const k=j*SIZE+i;
      if(!bytes[k])continue;
      const a=i-x,b=j-z,t=Math.max(0,Math.min(len,a*dx+b*dz));
      const q=1-((a-t*dx)**2+(b-t*dz)**2)/(R*R);
      if(q<=0)continue;
      activeCells[n]=k;weights[n++]=q;weight+=q;
    }
    const before=field.left;
    let left=budget;
    for(let i=0;i<n&&left>0;i++){
      const k=activeCells[i],take=Math.min(left,bytes[k],Math.round(budget*weights[i]/weight));
      bytes[k]-=take;left-=take;
    }
    field.left-=budget-left;
    if(field.progress>=.975){field.bytes.fill(0);field.left=0;}
    return before-field.left;
  }
  const weights=new Float32Array(1500),activeCells=new Uint32Array(1500);
  function award(game,field,before){
    const slot=at(game);
    if(slot.done) return {earned:0,found:false,won:false};
    const after=field.percent, multiplier=(100+bonus(game))/100;
    let earned=Math.floor(after*multiplier)-Math.floor(before*multiplier);
    const found=after>=50 && !slot.found;
    if(found) slot.found=true;
    const won=field.left===0;
    if(won){
      slot.sector=sector(slot);slot.done=true;slot.dust='';
      if(more(slot)){game.stars+=earned;return {earned,found,won};}
      slot.cleared++;
      game.unlocked=Math.max(game.unlocked,Math.min(LAST,game.index+1));
      earned+=25;
    }
    game.stars+=earned;
    return {earned,found,won};
  }
  return {SIZE, LAST, SECTORS, sector, more, next, vacuum, defaults, at, price, radius, bonus, tryBuy, travel, pack, Field, award};
})();
if(typeof module!=='undefined') module.exports=Lunar;
