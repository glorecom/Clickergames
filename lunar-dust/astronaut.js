'use strict';
// A low-poly suit. All body parts use the same local frame and depth buffer as the terrain.
function astronaut(p,ground){
  const points=[],faces=[],sin=Math.sin,cos=Math.cos,sy=sin(p.yaw),cy=cos(p.yaw);
  const base=ground(p.x,p.z)+.018;
  const white=[232,240,255],slate=[53,66,103],pink=[255,112,86],gold=[255,197,75],blue=[61,255,248];
  function oval(x,y,z,rx,ry,rz,c,sides=8,rings=5,bright=false){
    const first=points.length/3;
    for(let i=0;i<=rings;i++){
      const lat=Math.PI*(i/rings-.5),r=cos(lat);
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides;
        const u=x+rx*sin(a)*r,v=z+rz*cos(a)*r;
        points.push(p.x+u*cy+v*sy,base+y+ry*sin(lat),p.z+v*cy-u*sy);
        if(!i)continue;
        const b=first+i*sides+j,d=first+i*sides+(j+1)%sides;
        const l=bright?1:.83+.26*sin(lat-.24)+.19*r*cos(a+.68+p.yaw);
        const tint=Scene.rgb(c[0]*l,c[1]*l,c[2]*l);
        faces.push(b-sides,d-sides,d,0,tint,b-sides,d,b,0,tint);
      }
    }
  }
  oval(0,0,0,.49,.023,.34,[68,57,104]);
  oval(0,.92,-.19,.315,.38,.175,slate);
  oval(0,.94,-.29,.21,.23,.09,pink);
  oval(0,.98,-.366,.135,.044,.024,blue,8,4,true);
  for(const i of [-1,1]){
    const step=i*sin(p.step)*.12,lift=Math.max(0,i*cos(p.step))*.05;
    oval(.136*i,.36,step*.6,.134,.34,.15,white);
    oval(.136*i,.22,step,.127,.072,.155,pink);
    oval(.136*i,.117+lift,.045+step,.15,.115,.203,slate);
    oval(.325*i,.93,0,.117,.225,.124,white);
    oval(.325*i,1.023,0,.125,.088,.132,pink);
    oval(.34*i,.756,i>0?.117:-step,.104,.158,.13,white);
    oval(.34*i,.68,i>0?.235:-step,.104,.116,.112,slate);
    oval(i*.354,1.48,.008,.072,.126,.118,slate);
  }
  oval(0,.846,0,.3,.405,.21,white,10,7);
  oval(0,.63,0,.289,.09,.207,slate);
  oval(0,1.17,0,.262,.111,.233,slate);
  oval(0,.99,.176,.155,.118,.053,slate);
  oval(0,1.01,.22,.102,.035,.02,blue,8,4,true);
  oval(0,1.49,0,.366,.36,.33,white,16,10);
  oval(0,1.48,.161,.345,.258,.224,slate,14,9);
  oval(0,1.48,.205,.317,.231,.215,gold,14,9);
  oval(-.106,1.586,.369,.109,.038,.03,[255,249,199],8,5,true);
  oval(.35,.675,.363,.087,.089,.29,slate);
  oval(.35,.675,.524,.105,.118,.148,p.active?blue:pink,8,6,true);
  return {points,faces};
}
