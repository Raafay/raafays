// Parametric field marks, drawn once at high resolution. The surrounding
// points and lines on the map are rendered separately, from archive data.
const mark=(()=>{
 const cache=new Map(), {PI,sin,cos,sqrt,pow}=Math,T=2*PI;
 return function(name,colour){
  if(cache.has(name))return cache.get(name);
  const c=document.createElement('canvas');c.width=c.height=472;
  const g=c.getContext('2d');g.translate(236,236);g.scale(3.55,3.55);
  g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
  let seed=391+name.length;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function dot(x,y,r,a=1,col=colour){
   g.fillStyle=col;g.globalAlpha=Math.min(a,1);g.beginPath();g.arc(x,y,r,0,T);g.fill()
  }
  function shine(x,y,r,a,col=colour){
   const b=g.createRadialGradient(x,y,0,x,y,r);b.addColorStop(0,col);b.addColorStop(.25,col+'7f');b.addColorStop(1,col+'00');
   g.globalAlpha=a;g.fillStyle=b;g.fillRect(x-r,y-r,2*r,2*r)
  }
  function star(x,y,r=1,a=1){
   shine(x,y,r*6,a*.46);shine(x,y,r*2.7,a*.59);dot(x,y,r,a,'#e2f5ff')
  }
  function line(points,w=.44,a=.55,col=colour){
   g.strokeStyle=col;g.lineWidth=w;g.globalAlpha=a;g.beginPath();points.forEach(p=>g.lineTo(...p));g.stroke()
  }
  function plot(fn,n=130,w=.4,a=.55){line(Array.from({length:n+1},(_,i)=>fn(i*T/n,i/n)),w,a)}
  function oval(t,w,h,ang=0){return [w*cos(t)*cos(ang)-h*sin(t)*sin(ang),w*cos(t)*sin(ang)+h*sin(t)*cos(ang)]}
  const rotate=(a,b,c,k)=>[a*cos(k)-b*sin(k),a*sin(k)+b*cos(k),c];
  function view(x,y,z,az=.49,tilt=.40,roll=0){
   const [u,v]=rotate(x,z,y,az), [s,d]=rotate(y,v,u,tilt);
   return rotate(u,s,d,roll)
  }
  shine(0,0,63,.15);shine(0,0,42,.13);
  for(let i=0;i<165;i++){
   const t=T*rnd(),r=58*sqrt(rnd());dot(r*cos(t),r*sin(t),rnd()*.51+.1,rnd()*.65)
  }
  switch(name){
   case 'Physics':{
    for(let i=0;i<3;i++){
     let ang=PI*i/3-.24;
     for(let j=0;j<20;j++)plot(t=>oval(t,47+sin(j)*1.8,14+2.6*cos(j),ang+j*.0025),118,.32,.13);
     plot(t=>oval(t,48,14,ang),140,.85,.85);
     const [x,y]=oval([2.68,.7,3.75][i],48,14,ang);star(x,y,2.1);
     for(let j=0;j<260;j++){let t=rnd()*T;const [px,py]=oval(t,47+rnd()*3,12+rnd()*4,ang+rnd()*.06);dot(px,py,.48,.6*rnd())}
    }
    shine(0,0,29,.68);shine(0,0,18,.9);
    for(let i=0;i<510;i++){let t=rnd()*T, r=4+rnd()**2*9;dot(cos(t)*r,sin(t)*r,.25+.58*rnd(),.19+rnd()*.56)}
    star(0,0,4);break
   }
   case 'Astronomy':{
    for(let i=0;i<4600;i++){
     const r=51*pow(rnd(),1.15),t=.13*r+PI*(i%2)+(rnd()+rnd()-1)*(r/45+.5);
     let [x,y]=oval(t,r,r*.49,-.48);x+=(rnd()-.5)*8;y+=(rnd()+rnd()-1)*6;
     dot(x,y,.12+.59*rnd(),.18+.45*rnd(),i%7===1?'#aca4ff':colour);
     if(i%153===0)star(x,y,.83)
    }
    shine(0,0,25,.72);star(0,0,3.6);line([[-21,9],[21,-9]],.45,.74);break
   }
   case 'Maths':{
    function knot(t,k){const s=25+10*cos(3*t+k*.47)+3.5*sin(k);return view(s*cos(2*t),s*sin(2*t),13*sin(3*t+k*.47)+6*cos(k),0,.46,.28)}
    for(let i=0;i<39;i++)plot(t=>knot(t,T*i/39),260,.38,.27);
    for(let i=0;i<93;i++)plot(t=>knot(T*i/93,t),25,.3,.28);
    break
   }
   case 'Neuroscience':{
    function branch(x,y,ang,r,depth){
     const u=x+r*cos(ang),v=y+r*sin(ang),bx=(x+u)/2+r*(rnd()-.5)*.49,by=(y+v)/2+r*(rnd()-.5)*.49;
     line([[x,y],[bx,by],[u,v]],.15+.14*depth,.38+depth*.09);
     if(rnd()>.74)star(u,v,.35+.13*depth,.8);
     if(depth){branch(u,v,ang+rnd()*.88,r*(.58+rnd()*.31),depth-1);branch(u,v,ang-rnd()*.89,r*(.58+rnd()*.32),depth-1)}
    }
    for(let i=0;i<10;i++)branch(0,0,T*i/10,10+6*rnd(),5);
    shine(0,0,24,.82);star(0,0,3.9);break
   }
   case 'Medicine':{
    const cell=(t,r)=>view(r*cos(t),r*sin(t),11*sin(r/32*PI)-5,0,.98,-.38);
    for(let j=0;j<46;j++){
     let r=32*sin(j*PI/90);
     plot(t=>cell(t,r),114,.43,.28);
     plot(t=>view(r*cos(t),r*sin(t),-11*sin(r/32*PI)-8,0,.98,-.38),110,.42,.18)
    }
    for(let j=0;j<72;j++)plot((t,f)=>cell(T*j/72,32*f),45,.32,.25);
    for(let i=0;i<4;i++){let x=[28,-23,-29,19][i],y=[-25,27,-23,27][i];shine(x,y,8,.35);star(x,y,1.3)}
    break
   }
   case 'Biology':{
    const helix=(v,d=0,h=1)=>rotate(h*15*cos(v*.105+d),v,0,.59);
    for(let j=0;j<2;j++){
     for(let k=0;k<14;k++)plot((t,f)=>helix((f-.5)*89,j*PI+k*.027,1+.11*sin(k*.65)),110,.39,.2);
     for(let i=-43;i<=43;i+=2.6){
      const [x,y]=helix(i,j*PI+.17),[u,v]=helix(i,(1-j)*PI+.17);
      line([[x,y],[u,v]],.53,.32);star(x,y,.74,.92)
     }
    }
    break
   }
   case 'Earth & climate':{
    for(let j=0;j<18;j++)plot(t=>view(35*cos(t)*sin(j*PI/18),35*sin(t),35*cos(t)*cos(j*PI/18),.1,.4,.32),124,.45,.35);
    for(let j=-9;j<=9;j++)plot(t=>view(35*cos(j*.16)*cos(t),35*sin(j*.16),35*cos(j*.16)*sin(t),.1,.4,.32),120,.45,.33);
    for(let i=0;i<5700;i++){
     const y=rnd()*2-1,r=sqrt(1-y*y),t=rnd()*PI;
     if(sin(12*y+2*sin(4*t))+cos(8*t+y*6)+cos(31*y+t*5)*.55+sin(25*t-y*8)*.48<.5)continue;
     const [u,v]=view(r*35*cos(t),y*35,r*35*sin(t),.1,.4,.32);dot(u,v,rnd()*.45+.22,.64)
    }
    plot(t=>oval(t,35,35),160,.83,.88);plot(t=>oval(t,46,16,.47),160,.45,.67);break
   }
   case 'Chemistry':{
    for(let j=0;j<3;j++){
     let cx=[-12,13,0][j],cy=[-4,-6,16][j];
     const pt=t=>rotate(15*cos(t+PI/6)+cx,15*sin(t+PI/6)+cy,0,-.31);
     plot(pt,6,1,.95);
     for(let i=0;i<6;i++){
      const [x,y]=pt(i*T/6);star(x,y,1.95,.85);
      if(Math.hypot(x,y)>19){
       const end=[x*1.52,y*1.52];line([[x,y],end],.8,.72);star(...end,1.35)
      }
     }
    }break
   }
   case 'Energy':{
    for(let j=0;j<160;j++){
     const a=T*rnd(),f=rnd(),h=25+f*16;
     plot(t=>rotate(23+sin(t)*f*6+5,h/2*cos(t)*(.38+f*.42),0,a),50,.37,.14+rnd()*.22)
    }
    for(let j=0;j<1580;j++){const a=T*rnd(),r=30+rnd()**4*19;dot(cos(a)*r,sin(a)*r,.47,rnd()*.64)}
    plot(t=>oval(t,29,29),128,.8,1);shine(0,0,37,.9);shine(0,0,30,.48);break
   }
   default:{
    const net=name==='Computer science',crystal=name==='Materials science';
    const nodes=[];
    if(net){
     for(let i=0;i<5;i++){
      const n=[4,6,7,5,3][i];
      for(let j=0;j<n;j++)nodes.push([16*(i-2),(j-(n-1)/2)*10,i])
     }
     for(const a of nodes)for(const b of nodes)if(a[2]===b[2]-1)line([a,b],.46,.46);
     for(let [x,y] of nodes)star(x,y,1.23);
    }else{
     let n=crystal?3:2;
     for(let x=0;x<n;x++)for(let y=0;y<n;y++)for(let z=0;z<n;z++){
      const s=50/(n-1),k=(n-1)*.5;
      nodes.push(view((x-k)*s,(y-k)*s,(z-k)*s,crystal?.6:.785,crystal?.46:.57,crystal?-.07:0))
     }
     for(const a of nodes)for(const b of nodes){
      const dist=Math.hypot(...a.map((v,i)=>v-b[i]));
      if(dist<50.01/(n-1))line([a,b],crystal?.54:.75,.51+a[2]/136);
      if(crystal&&dist>25.1&&dist<36)line([a,b],.29,.19)
     }
     if(!crystal)for(let k=0;k<8;k++)for(let i=0;i<3;i++){
      const b=nodes[k^(1<<i)];
      for(let j=1;j<=6;j++)line([nodes[k],b].map(([x,y])=>[x*(1-j*.09),y*(1-j*.09)]),.37,.22)
     }
     for(let [x,y,z] of nodes)star(x,y,1.54+z*.017,.9);
    }
   }
  }
  let url=c.toDataURL();cache.set(name,url);return url
 }
})();
