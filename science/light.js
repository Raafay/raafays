// A shared clock keeps each fold in place across the two documents.
function scienceClock(){return (performance.timeOrigin+performance.now())/1000}
function scienceHeight(w){return w<=620?142:180}
function spectrum(ctx,w,h,time,hand){
 const {sin,cos,exp,PI}=Math, t=time, small=w<=620;
 const px=hand?.x??.63,py=hand?.y??.45,power=hand?.strength||0;
 const mid=small?.756:.5+Math.min(.154,195/w),y0=.482*h;
 const n=Math.max(64,Math.min(170,Math.round(w/8)));
 const profile=new Float32Array((n+1)*4);
 const tau=PI*2;
 const base=ctx.createLinearGradient(0,0,w,h*.5);
 for(const [x,v] of [[0,'#030f24'],[.32,'#061835'],[.67,'#06234a'],[1,'#0b1637']])base.addColorStop(x,v);
 ctx.save();ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
 ctx.globalCompositeOperation='lighter';
 function glow(x,y,rx,ry,color,alpha){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.globalAlpha=alpha;
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 glow(w*(mid-.04+.075*sin(.42*t)),y0,.45*w,h*.91,'#003a8c',.57);
 glow(w*(mid+.2),y0,.31*w,h*.7,'#381587',.48);
 for(let i=0;i<=n;i++){
  const x=i/n,d=x-px,a=d/(small?.222:.142);
  const strength=power*exp(-a*a*1.24);
  profile[4*i]=x*w;
  profile[4*i+1]=strength*(py-.47)*h*.84+strength*h*.07*sin(6.3*t-4*a);
  profile[4*i+2]=(.44+.56*exp(-((x-mid)**2)/.081))*(small?.8:1);
  profile[4*i+3]=strength;
 }
 const ink=ctx.createLinearGradient(0,0,w,0);
 for(const [x,v] of [[0,'#164ba3'],[.29,'#1459d6'],[.47,'#139efa'],[.6,'#48eaff'],[.73,'#b6eaff'],[.85,'#867dff'],[1,'#474bdf']])ink.addColorStop(x,v);
 const axis=new Float32Array(n+1),spread=new Float32Array(n+1),bend=new Float32Array(n+1);
 // Filament density gives the folded edges their bright, silky sheen.
 function sheet(layer,k,amount,opacity){
  const speed=[.44,-.57,.71][layer],p=t*speed;
  for(let i=0;i<=n;i++){
   const x=i/n,u=(x-mid)*(small?5.7:8.2),amp=profile[4*i+2],jitter=profile[4*i+1];
   const theta=u+p+layer*2.18+.35*sin(u*.47-t*.32);
   axis[i]=y0+h*amp*(.182*sin(theta)+.072*cos(u*1.63-.59*p+layer)+.034*sin(2.45*u+.41*p))+jitter*(.58+layer*.22);
   spread[i]=h*amp*amount*(.85*sin(u*.92-p*.47+layer*1.7)+.3*cos(1.74*u+p*.81)+.21*profile[4*i+3]);
   bend[i]=h*amp*.063*cos(2.45*u+p*1.16+layer*1.5);
  }
  function draw(a,width,alpha,colour=ink){
   const arc=1-a*a;
   ctx.globalAlpha=alpha;ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.beginPath();
   for(let i=0;i<=n;i++){
    const y=axis[i]+a*spread[i]+arc*bend[i];
    if(i===0)ctx.moveTo(0,y);else ctx.lineTo(profile[4*i],y)
   }
   ctx.stroke()
  }
  draw(1,14,.026*opacity);draw(1,6,.07*opacity);draw(1,2.5,.18*opacity);
  for(let j=0;j<k;j++){
   const m=j/(k-1),a=1-2*m**1.45;
   draw(a,.8,opacity*(.053+.15*(1-m)**2+.044*sin(m*12.57+p)**2))
  }
  draw(1,1.1,opacity*.76);draw(-1,.8,opacity*.34);
 }
 sheet(0,17,.23,.46);sheet(1,22,.22,.63);sheet(2,33,.235,.94);
 const rnd=i=>{const x=sin(i*738.61+9)*9145;return x-Math.floor(x)};
 const count=Math.min(154,Math.round(w*.15));
 for(let i=0;i<count;i++){
  const r=rnd(i),x=(rnd(i+22)+t*(.002+.004*r))%1;
  const y=h*(.48+.58*(rnd(i+311)-.5)+.105*sin(x*9+t*.66+50*r))+profile[Math.round(x*n)*4+1];
  const s=.4+1.05*r**4;
  ctx.globalAlpha=.4+.23*sin(t*1.4+i);
  ctx.fillStyle='#c2ecff';ctx.beginPath();ctx.arc(x*w,y,s,0,tau);ctx.fill();
  if(r>.952)glow(x*w,y,7,7,'#66a4ff',.5)
 }
 if(power>.005)glow(w*px,h*py,Math.min(w*.32,152),h*.61,'#227ccc',.52*power);
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 const shade=ctx.createLinearGradient(0,0,0,h);
 for(const [x,v] of [[0,.66],[.24,.12],[.54,0],[.69,.24],[.8,.83],[1,.97]])shade.addColorStop(x,'rgba(3,14,34,'+v+')');
 ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 const edge=ctx.createLinearGradient(0,0,w,0);
 edge.addColorStop(0,'#06142bc9');edge.addColorStop(small?.39:.24,'#04112699');edge.addColorStop(small?.73:.56,'#04112600');
 ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
 ctx.restore()
}
