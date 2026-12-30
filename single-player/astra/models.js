// Body profiles use real-world metres. The origin is on the road, at mid-wheelbase.
const sizes = {
  golf:[1.79,1.46,4.29], rs3:[1.85,1.43,4.39], police:[1.9,1.64,4.82],
  '812':[1.97,1.28,4.66], agera:[2.05,1.12,4.29],
  r7:[.72,1.16,2.07], bmw:[.75,1.15,2.08]
};
export const vehicleSize=id=>sizes[id]||sizes.golf;
const {sin,cos,PI,abs,max,min,sqrt,hypot}=Math, tau=2*PI;
const sides=[-1,1];
const paints={golf:0x1344a9,rs3:0x75bd28,police:0xe9f1f5,'812':0xe21b16,agera:0xc6cdd1,r7:0x0e35ba,bmw:0xedf2f7};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const unit=a=>{const r=hypot(...a)||1;return a.map(v=>v/r);};
const lerp=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
const vec=(p,u,k)=>p.map((v,i)=>v+u[i]*k);
const range=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));

// One interleaved stream. Shared vertices carry smooth normals. Separate seams
// let creases stay sharp and keep rubber, glass, paint and metal independent.
export function buildModel(id,rider) {
  const size=vehicleSize(id), [width,H,length]=size,W=width/2,L=length/2;
  const materials=[],vertices=[],indices=[],axles=[[0,0]],bulbs=[];
  const mat=(hex,shine=.15,glow=0,kind=0)=>{
    materials.push([hex>>16&255,hex>>8&255,hex&255,shine,glow,kind]);return materials.length-1;
  };
  const shell=mat(paints[id]||paints.golf,.98),jet=mat(0x080b13,.74),glass=mat(0x0a1826,1.48);
  const dark=mat(0x181e25,.18),grey=mat(0x323940,.43),black=mat(0x050609,.025),rubber=mat(0x11131a,.1);
  const metal=mat(0x929ba3,.7),chrome=mat(0xcad3dc,1.26),white=mat(0xf0f4fa,.72),gold=mat(0xc58b33,.93);
  const orange=mat(0xff590b,.67),red=mat(0xc70a15,.43),blue=mat(0x104cc4,.52),navy=mat(0x122b70,.58);
  const lens=mat(0x6f0714,.36,.12),led=mat(0xff1322,.21,.93),hot=mat(0xff7163,.15,.94);
  const lamp=mat(0xe4f8ff,.44,1), yellow=mat(0xecfa13,.2,.35), ice=mat(0x279eff,.21,.5,3);
  const registration=mat(0xffcf40,.07,.42,1), frontPlate=mat(0xf5f3ed,.09,.27,2),marking=mat(0xf2fbff,.09,.48,4);
  let rotation=0;
  function pt(v,n,m,u=0,t=0) {
    const index=vertices.length/10;
    vertices.push(...v,...n,m,rotation,u,t);return index;
  }
  function poly(m,...p) {
    const n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
    const a=pt(p[0],n,m),b=pt(p[1],n,m),c=pt(p[2],n,m);
    indices.push(a,b,c);
    for(let i=3;i<p.length;i++)indices.push(a,a+i-1,pt(p[i],n,m));
  }
  function grid(m,rows,wrap=false) {
    const start=vertices.length/10,w=rows[0].length,N=rows.length;
    for(let j=0;j<N;j++)for(let i=0;i<w;i++){
      const row=rows[j],a=rows[max(0,j-1)][i],b=rows[min(N-1,j+1)][i];
      const prev=wrap && !i?w-2:max(0,i-1),next=wrap && i===w-1?1:min(w-1,i+1);
      const normal=unit(cross(sub(row[next],row[prev]),sub(b,a)));
      const k=pt(row[i],normal,m,i/(w-1),j/(N-1));
      if(i&&j)indices.push(k-w-1,k-w,k,k-w-1,k,k-1);
    }
    return start;
  }
  function patch(m,a,b,c,d,nu=1,nv=1) {
    grid(m,range(nv,v=>range(nu,u=>lerp(lerp(a,b,u),lerp(d,c,u),v))));
  }
  function box(m,x,y,z,w,h,l) {
    const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;
    for(const X of [a,b])poly(m,[X,c,e],[X,c,f],[X,d,f],[X,d,e]);
    for(const Y of [c,d])poly(m,[a,Y,e],[b,Y,e],[b,Y,f],[a,Y,f]);
    for(const Z of [e,f])poly(m,[a,c,Z],[b,c,Z],[b,d,Z],[a,d,Z]);
  }
  function tube(m,a,b,r,t=r,n=9,caps=true) {
    const v=unit(sub(b,a)),u=unit(cross(v,abs(v[0])<.85?[1,0,0]:[0,1,0])),w=cross(v,u);
    const ring=(p,r)=>range(n,k=>vec(vec(p,u,cos(k*tau)*r),w,sin(k*tau)*r));
    const A=ring(a,r),B=ring(b,t);
    grid(m,[A,B],true);
    if(caps)for(let i=0;i<n;i++){
      poly(m,a,A[i],A[i+1]);poly(m,b,B[i],B[i+1]);
    }
  }
  function ellipse(m,x,y,z,a,b,c,angle=0,n=14,h=8) {
    const cs=cos(angle),sn=sin(angle);
    grid(m,range(h,k=>range(n,t=>{
      const v=(k-.5)*PI*.996,j=b*sin(v),l=c*cos(v)*sin(t*tau);
      return [x+a*cos(v)*cos(t*tau),y+j*cs-l*sn,z+j*sn+l*cs];
    })),true);
  }
  function number(sign,x,y,z,w=.514,h=.115) {
    box(black,x,y,z,w+.032,h+.028,.018);
    const d=z+sign*.011;
    patch(sign<0?registration:frontPlate,
      [x+sign*w/2,y+h/2,d],[x-sign*w/2,y+h/2,d],
      [x-sign*w/2,y-h/2,d],[x+sign*w/2,y-h/2,d]);
  }
  const bike=id==='r7'||id==='bmw', race=id==='bmw',ferrari=id==='812',hyper=id==='agera',police=id==='police';
  const hatch=!(ferrari||hyper),audi=id==='rs3';
  function wheel(x,r,z,t,outer) {
    const angular=(X,R,a)=>[X,r+R*cos(a),z+R*sin(a)];
    const arc=(m,profile,n=26)=>grid(m,profile.map(([x,R])=>range(n,k=>angular(x,R,tau*k))),true);
    const rim=r*(bike?.728:hatch?.724:.751),edge=t/2;
    const coat=bike?(race?dark:shell):jet;
    const tyre=bike?[[1,.73],[.97,.87],[.76,.955],[.37,.994],[0,1]]:[[1,.72],[1,.89],[.96,.968],[.78,.999],[0,1]];
    const profile=tyre.map(([p,d])=>[x+edge*p,r*d]);
    arc(rubber,profile.concat(tyre.slice(0,-1).reverse().map(([p,d])=>[x-edge*p,r*d])));
    if(bike)for(const k of [-.31,.31])arc(black,[[x+t*k,r*.981],[x+t*k+.004,r*.984]]);
    rotation=axles.length;axles.push([r,z]);
    for(const s of (bike?sides:[outer])) {
      const X=x+edge*s*(bike?.42:.961);
      const along=(h)=>X+s*h;
      arc(coat,[[x,rim*.89],[X,rim*.89],[along(.006),rim*.975],[X,rim],[x,rim]]);
      arc(bike&&!race?blue:metal,[[along(.0064),rim*.96],[along(.007),rim*.985]]);
      const rotor=rim*(bike?.694:.806),D=bike?along(.009):along(-.057);
      arc(dark,[[D,rotor*.18],[D,rotor*.66]]);
      arc(grey,[[D,rotor*.66],[D,rotor]]);
      arc(dark,[[D+.001*s,rotor*.925],[D+.001*s,rotor*.95]]);
      const branches=ferrari?5:hyper?6:race?7:5;
      for(let j=0;j<branches;j++) {
        const a=tau*j/branches;
        for(const split of (hyper||race?[1]:[-1,1])){
          const k=a+split*(bike?.138:.168);
          const A=angular(X,rim*.17,a-.19),B=angular(X,rim*.17,a+.19),
            C=angular(along(.007),rim*.953,k+.091),E=angular(along(.007),rim*.953,k-.074);
          poly(bike?coat:ferrari?chrome:hyper?grey:metal,A,B,C,E);
          poly(hyper?metal:bike?dark:chrome,A,lerp(A,B,.43),lerp(E,C,.43),E);
        }
      }
      arc(dark,[[x,0],[along(.025),rim*.168],[X,rim*.219]],16);
      arc(ferrari?gold:metal,[[along(.026),0],[along(.026),rim*.115]],12);
      rotation=0;
      const cal=bike?gold:hyper?orange:hatch?blue:red;
      box(cal,D+s*.004,r+.019,z+rotor*.77,.028,.137,.053);
      rotation=axles.length-1;
    }
    rotation=0;
  }
  function car() {
    const axle=ferrari?1.36:hyper?1.334:police?1.406:audi?1.316:1.31;
    const rear=-axle+(ferrari?.025:hyper?0:.055),front=axle+(ferrari?.025:hyper?0:.055);
    const r=hatch?.329:.344;
    const backH=hyper?.817:ferrari?.895:1.035, nose=hyper?.515:ferrari?.565:.807;
    const base=hyper?.102:ferrari?.112:.14;
    const roofH=police?1.49:H;
    // Separate upper profiles for each body style, including a long GT bonnet
    // and a mid-engined car with a cab-forward windscreen.
    const rearGlass=hyper?-1.49:ferrari?-2.01:-L+.087, rearRoof=hyper?-.642:ferrari?-1.006:police?-1.97:audi?-1.551:-1.663;
    const frontGlass=hyper?1.253:ferrari?.479:1.223,frontRoof=hyper?.49:ferrari?-.34:police?.29:.367;
    const topW=W*(hyper?.773:ferrari?.71:.772),bottomW=W*(hyper?.91:.924);
    const top=z=>{
      const t=(z+L)/(2*L),a=sin(t*PI);
      return backH*(1-t)+nose*t+a*(hatch?.037:hyper?.105:.067);
    };
    const fender=z=>hatch?0:(hyper?.182:.134)*Math.exp(-(((z-front)/.514)**2))+.053*Math.exp(-(((z-rear)/.65)**2));
    const span=z=>W*(1-.103*Math.max(0,1-(L-abs(z))/.385)**2-.024*Math.exp(-(((z+.13)/.742)**2)));
    const arch=q=>sqrt(max(0,(r+.025)**2-q*q));
    const tireBottom=z=>{
      const q=min(abs(z-front),abs(z-rear));
      return q<r+.026?r+arch(q):base;
    };
    const sidePoint=(s,z,k)=>{
      const h=top(z)+fender(z),w=span(z);
      const y0=tireBottom(z);
      const sculpt=hatch?.037:.063;
      const yp=max(h*.811,y0+.023);
      return [
        [s*w*.968,y0,z],[s*w*.984,y0+.018,z],
        [s*(w-sculpt),max(y0+.019,h*.438),z],[s*w,yp,z],
        [s*w*.994,max(h*.893,yp+.012),z],[s*w*.976,max(h*.953,yp+.022),z],[s*w*.923,h,z]
      ][k];
    };
    const steps=Array.from(new Set([-L+.085,L-.085,-L+.165,L-.165,...range(20,k=>-L+k*length),...([rear,front].flatMap(z=>[
      z-r-.036,z+r+.036,...range(16,k=>z+(r+.025)*cos(k*PI))]))])).sort((a,b)=>a-b);
    for(const s of sides) {
      for(const z of [rear,front]) {
        const tyre=hyper?.305:.247;
        wheel(s*(W-tyre*.5-.014),r,z,tyre,s);
        const line=(inc,t)=>[s*(W-.003),r+(r+inc)*sin(t*PI),z+(r+inc)*cos(t*PI)];
        grid(hatch?dark:shell,[range(16,t=>line(.015,t)),range(16,t=>line(.036,t))]);
        grid(black,[range(16,t=>line(.014,t)),range(16,t=>[s*(W-.255),...line(.014,t).slice(1)])]);
      }
      for(const [i,j,m] of [[0,1,jet],[1,3,shell],[3,5,shell],[5,6,shell]]) {
        grid(m,steps.map(z=>range(j-i,(_,k)=>sidePoint(s,z,i+k))));
      }
      box(jet,s*(W-.036),base+.015,.012,.077,.064,front-rear-.673);
      box(hyper?orange:audi?metal:shell,s*(W+.003),base+.034,.012,.012,.025,front-rear-.679);
      // A shoulder line, door handles and sills.
      if(hatch) {
        const stripe=(z,dy)=>[s*(span(z)+.004),top(z)*.82+dy,z];
        grid(shell,steps.map(z=>[stripe(z,.006),[s*span(z),top(z)*.863,z]]));
        grid(jet,range(6,j=>{const z=-L+.015+j*.29,w=span(z);return [
          [s*(w+.003),.791,z],[s*(w+.001),.923,z]
        ]}));
        grid(lens,range(6,j=>{const z=-L+.016+j*.274,w=span(z);return [
          [s*(w+.008),.802+j*.012,z],[s*(w+.004),.904-j*.012,z]
        ]}));
        grid(led,range(6,j=>{const z=-L+.017+j*.245,w=span(z);return [
          [s*(w+.01),.851+j*.013,z],[s*(w+.008),.882-j*.007,z]
        ]}));
        for(const z of [rear*.69,.04]) {
          const X=s*(span(z)+.004),Y=top(z)*.812;
          ellipse(police?black:shell,X,Y,z+.093,.022,.025,.103,0,8,4);
        }
        for (const z of [rear*.705,-.037,front*.723]){
          const seam=[1,2,3,4].map(k=>sidePoint(s,z,k));
          for(let j=1;j<seam.length;j++){
            tube(dark,seam[j-1],seam[j],.005,.004,4,false);
          }
        }
      } else {
        const x=s*W;
        if(hyper) {
          poly(jet,[x,.227,-.978],[x,.739,-1.036],[x,.781,-.566],[x,.307,-.245]);
          poly(black,[x+s*.005,.253,-.95],[x+s*.005,.694,-.96],[x+s*.005,.72,-.638],[x+s*.005,.319,-.351]);
          tube(shell,[x,.21,-1],[x,.341,-.06],.031,.018,6,false);
        } else {
          poly(jet,[x,.414,.44],[x,.645,.944],[x,.48,.942]);
          tube(shell,[x,.42,.426],[x,.676,.936],.015,.019,6,false);
        }
      }
    }
    box(black,0,.165,0,1.48,.107,length-.215);
    const bonnet=(z,u)=>{
      const k=abs(u);
      return [span(z)*.923*u,top(z)+fender(z)*k**2+.042*(1-k*k)
        +(hatch?.013:.026)*Math.exp(-(((k-.72)/.097)**2)),z];
    };
    grid(shell,steps.map(z=>range(14,t=>bonnet(z,2*t-1))));
    // Tapered, compound curved panoramic glass.
    const sideHeight=z=>top(z)+.008+fender(z)*.72;
    const roof=(u,v)=>[topW*u,roofH-.054*u*u-.03*(2*v-1)**2,rearRoof+(frontRoof-rearRoof)*v];
    const roofMaterial=hyper||audi?jet:shell;
    grid(roofMaterial,range(10,v=>range(12,u=>roof(u*2-1,v))));
    for(const sign of sides) {
      const end=sign>0?frontGlass:rearGlass, ridge=sign>0?frontRoof:rearRoof;
      const wnd=(u,k)=>{
        const v=k*(1-k),y=sideHeight(end)+.017;
        return [(bottomW+(topW-bottomW)*k)*u,
          (.056*(1-u*u)+y)*(1-k)+(roofH-.054*u*u-.03)*k+.137*v,
          end+(ridge-end)*k+sign*(1-u*u)*(.062*(1-k)+.085*v)];
      };
      const glassWidth=sign>0?.963:hyper?.644:ferrari?.794:.836;
      grid(glass,range(8,k=>range(12,t=>wnd((2*t-1)*glassWidth,k))));
      for(const s of sides)grid(hyper?jet:shell,range(8,k=>range(3,t=>wnd(s*(glassWidth+(1-glassWidth)*t),k))));
      if(sign<0&&hyper)for(let i=0;i<5;i++){
        const a=wnd(-.625,.085+i*.129),b=wnd(.625,.085+i*.129);
        box(jet,0,a[1]+.056,a[2],b[0]-a[0],.039,.124);
      }
    }
    for(const s of sides) {
      const window=(v,k)=>{
        const z=rearGlass+(frontGlass-rearGlass)*v;
        const Y=(sideHeight(z)+.017)*(1-k)+(roofH-.054-.03*(2*v-1)**2)*k;
        return [s*(bottomW*(1-k)+topW*k+.096*k*(1-k)),Y+.137*k*(1-k),z*(1-k)+(rearRoof+(frontRoof-rearRoof)*v)*k];
      };
      const intervals=hatch?[[0,.123,shell],[.123,.565,glass],[.565,.619,jet],[.619,.935,glass],[.935,1,shell]]:
        [[0,hyper?.392:.306,shell],[hyper?.392:.306,.947,glass],[.947,1,shell]];
      for(const [a,b,m] of intervals)grid(m,range(6,k=>range(7,t=>window(a+(b-a)*t,k))));
      const trimPath=range(14,j=>window(j,.025));
      for(let j=0;j<14;j++)tube(hatch?dark:jet,trimPath[j],trimPath[j+1],.012,.011,5,false);
      for(const [a,b,m] of [[0,.041,jet],[.959,1,hyper?jet:shell]])grid(m,[a,b].map(k=>range(20,t=>window(t,k))));
      // Close the waist between the doors and the belt line.
      grid(shell,range(19,v=>{
        const p=window(v,0);return [p,[s*span(p[2])*.985,top(p[2])*.934+fender(p[2]),p[2]]];
      }));
      const z=frontGlass-.302,y=sideHeight(z)+.09;
      tube(jet,[s*(W-.13),y-.075,z+.07],[s*(W+.053),y,z],.033,.027,8,false);
      ellipse(hatch?grey:jet,s*(W+.076),y+.026,z,.132,.071,.089,-.12,12,6);
      ellipse(metal,s*(W+.083),y+.024,z-.059,.092,.039,.019,-.19,9,5);
    }
    // Bumpers and lights are modelled independently of the side loft.
    for(const sign of sides) {
      const z=L*sign,F=span(z),h=top(z);
      const p=(x,y,d=0)=>[x,y,z+sign*d];
      const plate=(m,x,y,w,h,d)=>poly(m,p(x-w/2,y-h/2,d),p(x+w/2,y-h/2,d),p(x+w/2,y+h/2,d),p(x-w/2,y+h/2,d));
      const insert=(m,a,b,y,Y,k,d)=>poly(m,p(a,y,d),p(b,y,d),p(b-k,Y,d),p(a+k,Y,d));
      const surround=(m,x,y,R,r,d,n=20)=>grid(m,[R,r].map(h=>range(n,t=>p(x+h*cos(t*tau),y+h*sin(t*tau),d))),true);
      const bars=(m,left,right,bottom,top,n,d)=>{
        for(let j=0;j<n;j++)plate(m,(left+right)/2,bottom+(top-bottom)*j/(n-1),right-left,.008,d);
      };
      const lower=sign<0?.328:.313;
      const bumper=(t,k)=>{
        const y=base+(h-base)*k+.042*(1-t*t)*k;
        const spanScale=.966+.037*sin(PI*k)-.056*k**5;
        return [t*F*spanScale,y,z+sign*(.026*sin(k*PI*2)-.044*t*t)];
      };
      grid(shell,range(11,k=>range(16,t=>bumper(t*2-1,k))));
      grid(shell,[range(16,t=>bumper(2*t-1,1)),range(16,t=>bonnet(z,2*t-1))]);
      for(const s of sides)grid(shell,range(11,k=>[
        bumper(s,k),[s*F*(.962+.038*sin(PI*k)-.038*k**5),base+(h-base)*k,z]]));
      box(jet,0,base,z-sign*.052,F*1.98,.066,.234);
      if(sign<0) {
        const lampY=hyper?.636:ferrari?.717:.836;
        insert(jet,-F*.98,F*.98,base-.008,lower,.071,.044);
        for(let j=-3;j<=3;j++)box(black,j*.145,base+.037,z-.028,.018,.127,.157);
        if(hatch) {
          number(-1,0,.648,-L-.045);
          plate(dark,0,.553,1.042,.013,.036);
          plate(jet,0,.94,1.44,.017,.031);
          plate(grey,0,.409,1.587,.009,.041);
          for(const s of sides) {
            const P=(x,y,d=.048)=>p(s*x,y,d);
            poly(lens,P(.326,.831),P(.481,.761),P(F*.988,.791),P(F*.987,.925),P(.327,.899));
            for(let j=0;j<(audi?5:2);j++){
              const left=audi?.414+j*.077:.372+j*.186;
              const right=left+(audi?.058:.179);
              poly(led,P(left,.845,.057),P(right,.841,.057),P(right+.021,.888,.057),P(left+.021,.888,.057));
              poly(hot,P(left+.006,.878,.063),P(right+.01,.878,.063),P(right+.014,.887,.063),P(left+.01,.887,.063));
            }
            poly(led,P(.47,.796,.055),P(.753,.813,.055),P(.751,.828,.055),P(.47,.812,.055));
            poly(lens,P(F*.978,.793),[s*(F+.016),.801,-L+.032],[s*(F+.016),.915,-L+.032],P(F*.978,.926));
            plate(led,s*.611,.352,.212,.019,.058);
          }
          if(!police){
            surround(chrome,0,.85,.058,.047,.056);
            plate(chrome,0,.85,.062,.013,.059);
          }
          const spoiler=roofH-.045;
          box(jet,0,spoiler,rearRoof-.103,topW*2,.047,.257);
          box(shell,0,spoiler+.019,rearRoof-.098,topW*2.02,.027,.231);
          box(led,0,spoiler-.008,rearRoof-.236,.444,.016,.02);
          tube(dark,[-.12,backH+.15,-L+.049],[.42,backH+.171,-L+.055],.011,.007,6,false);
        } else {
          const Y=lampY;
          insert(jet,-.828,.828,Y-.162,Y+.12,.034,.041);
          bars(grey,-.75,.75,Y-.125,Y+.091,7,.044);
          for(const s of sides) {
            if(ferrari) {
              for(const x of [.486,.71]) {
                surround(black,x*s,Y,.111,.007,.051);
                surround(lens,x*s,Y,.097,.056,.057);
                surround(led,x*s,Y,.087,.066,.063);
                surround(hot,x*s,Y,.08,.076,.065);
                surround(chrome,x*s,Y,.026,.019,.067,12);
              }
            } else {
              plate(lens,s*.603,Y,.379,.122,.05);
              for(const dy of [-.037,.037])plate(led,s*.605,Y+dy,.342,.017,.06);
              plate(led,s*.776,Y,.021,.077,.064);
              plate(led,s*.435,Y,.021,.077,.064);
              plate(metal,s*.624,Y,.135,.013,.057);
              grid(jet,range(6,t=>[[s*.495,.743+t*.231,-L+.115+t*.107],[s*.523,.744+t*.233,-L+.052+t*.071]]));
              box(jet,s*.482,.893,-L+.131,.038,.215,.137);
              box(jet,s*.892,1.008,-L+.076,.024,.156,.394);
            }
            plate(led,s*.583,.355,.195,.017,.058);
            poly(black,p(s*.302,.355,.05),p(s*.564,.371,.05),p(s*.807,.495,.05),p(s*.75,.525,.05));
          }
          number(-1,0,hyper?.429:.445,-L-.064,.492,.105);
          if(hyper){
            box(jet,0,.992,-L+.074,1.789,.062,.255);
            box(orange,0,1.019,-L-.048,1.768,.02,.022);
            surround(metal,0,.247,.106,.087,.087);
            surround(black,0,.247,.087,.001,.089);
          }
        }
        for(const s of sides) {
          const x=hyper?.606:ferrari?.695:.632;
          if(!hyper){
            for(const pos of [x-.069,x+.065]) {
              const r=audi?.071:.061;
              surround(chrome,pos*s,base+.093,r,r*.78,.094,14);
              surround(black,pos*s,base+.093,r*.78,.001,.095,14);
            }
          }
          bulbs.push([x*s,lampY,-L-.081,.236,1]);
        }
      } else {
        const grille=hyper?.397:ferrari?.607:audi?.542:.494;
        const grilleH=hyper?.327:ferrari?.416:audi?.68:.492;
        insert(jet,-grille,grille,base+.038,grilleH,.047,.046);
        bars(grey,-grille+.046,grille-.046,base+.06,grilleH-.025,hyper?4:ferrari?6:9,.05);
        for(let j=-7;j<=7;j++)plate(black,j*grille/8,(base+grilleH)/2+.014,.014,grilleH-base-.055,.056);
        if(hatch) {
          insert(black,-.504,.504,.573,.728,.023,.051);
          plate(audi?metal:blue,0,.712,1.47,.017,.061);
          if(audi)for(let j=-1.5;j<2;j++)surround(metal,j*.061,.618,.039,.03,.063,12);
          else surround(chrome,0,.63,.064,.048,.064);
          number(1,0,.441,L+.072);
        }
        if(!hatch) {
          plate(gold,0,ferrari?.496:.436,.055,.054,.043);
          plate(jet,0,ferrari?.494:.434,.029,.027,.044);
          if(hyper)for(const s of sides) {
            poly(jet,p(s*.214,.341,.052),p(s*.441,.221,.052),p(s*.463,.356,.052),p(s*.321,.4,.052));
            poly(orange,p(s*.42,.102,.069),p(s*.831,.109,.069),p(s*.788,.136,.069),p(s*.43,.128,.069));
          }
        }
        for(const s of sides) {
          const P=(x,y,k)=>p(s*x,y,k);
          const y=hatch?.687:hyper?.433:.487;
          poly(black,P(grille+.043,base+.034,.047),P(F*.962,base+.043,.047),P(F*.913,y-.118,.047),P(grille+.075,y-.163,.047));
          for(let j=0;j<3;j++)plate(grey,s*(F+grille)*.496,base+.077+.043*j,(F-grille)*.65,.009,.055);
          const x0=hatch?.432:.518,x1=F*.928;
          poly(jet,P(x0,y-.073,.048),P(x1,y-.064,.048),P(x1+.01,y+.065,.048),P(x0-.022,y+.031,.048));
          poly(jet,P(x1,y-.064,.048),P(x1+.01,y+.065,.048),[s*F,y+.076,L-.016],[s*F,y-.046,L-.012]);
          if(hatch){
            grid(glass,range(5,t=>{
              const z=L-.012-t*.221;
              return [[s*span(z),y-.052+t*.064,z],[s*span(z),y+.073+t*.012,z]];
            }));
          }
          poly(lamp,P(x0+.038,y-.029,.064),P(x1-.037,y-.004,.064),P(x1-.031,y+.018,.064),P(x0+.026,y-.008,.064));
          for(const x of [x1-.088,x1-.166])surround(chrome,x*s,y+.006,.035,.022,.07,10);
          if(!hatch){
            const Z=hyper?.569:.693;
            const accent=(t,q)=>{
              const x=.578+.222*t+.089*q;
              const b=bonnet(L-Z*t,x/W);
              return [s*x,b[1]+.016+b[0]*.014,b[2]];
            };
            grid(jet,range(7,t=>[accent(t,0),accent(t,1.47-t*.66)]));
            grid(lamp,range(7,t=>[vec(accent(t,.39),[0,1,0],.009),vec(accent(t,.6),[0,1,0],.009)]));
          }
          bulbs.push([s*.661,y,L+.071,.19,0]);
        }
      }
    }
    if(hyper) {
      for(const s of sides) {
        for(const [a,b,m] of [[0,.083,jet],[.084,.112,orange]]) {
          grid(m,range(10,k=>[a,b].map(v=>vec(bonnet(frontGlass+(L-frontGlass)*k,s*v),[0,1,0],.008))));
          grid(m,range(10,k=>[a,b].map(v=>vec(roof(s*v,k),[0,1,0],.007))));
        }
      }
    }
    if(ferrari) {
      for(const s of sides){
        const slot=(z,u)=>vec(bonnet(z,u*s),[0,1,0],.011);
        grid(jet,range(6,k=>[slot(.871+k*.454,.43),slot(.871+k*.454,.635-.11*k)]));
      }
    }
    if(police) {
      // Retroreflective Battenburg flanks and chevron tailgate.
      for(const s of sides) {
        for(let j=0;j<7;j++)for(let q=0;q<2;q++){
          const z=-L+.285+j*.594;
          const panel=(z,q)=>{
            const y=.435+.196*q;
            const a=max(.448,tireBottom(z)+.018);
            return [s*(span(z)+.007),min(top(z)*.96,max(a,y)),z];
          };
          grid((j+q)%2?yellow:blue,range(10,t=>[panel(z+.594*t,q),panel(z+.594*t,q+1)]));
        }
        for(let j=0;j<5;j++){
          const x=.299+j*.083;
          poly(j%2?red:yellow,[s*x,.38,-L-.063],[s*(x+.083),.38,-L-.063],[s*(x+.19),.713,-L-.063],[s*(x+.107),.713,-L-.063]);
        }
        box(ice,s*.401,1.588,.034,.377,.089,.208);
        box(lamp,s*.401,1.589,-.078,.264,.036,.018);
        bulbs.push([s*.415,1.591,.034,.56,3]);
        bulbs.push([s*.329,.632,L+.093,.325,3]);
      }
      box(dark,0,1.527,.034,1.237,.056,.226);
      box(white,0,1.583,.034,.453,.08,.208);
      box(grey,0,1.639,.034,1.204,.019,.198);
      patch(marking,[-.309,.926,-L-.052],[.309,.926,-L-.052],[.309,.764,-L-.052],[-.309,.764,-L-.052]);
      grid(marking,range(6,t=>range(12,u=>vec(bonnet(L-.612+.337*t,.627*(1-2*u)),[0,1,0],.02))));
      for(const s of sides){
        const a=(z,y)=>[s*(span(z)+.016),y,z];
        patch(marking,a(.134*s,.814),a(.677*s,.814),a(.677*s,.633),a(.134*s,.633));
      }
    }
  }
  function motorcycle(){
    const front=.706,rear=-.694;
    const accent=race?red:blue;
    const alloy=race?metal:dark;
    wheel(0,.31,rear,.194,1);wheel(0,.302,front,.129,1);
    const pipe=(m,path,r,n=8)=>{for(let j=1;j<path.length;j++)tube(m,path[j-1],path[j],r,r,n,false);};
    // Sections describe fore-aft position, width, lower and upper contour.
    const loft=(m,sections,n=14,k=.65)=>{
      const rounded=q=>Math.sign(q)*abs(q)**k;
      grid(m,sections.map(([z,w,a,b])=>range(n,u=>[
        w*rounded(cos(u*tau)),(a+b+(b-a)*rounded(sin(u*tau)))*.5,z])),true);
    };
    // Chassis, two brake discs, suspension and exposed power unit.
    loft(black,[[-.49,.067,.48,.682],[-.197,.169,.263,.749],[.144,.198,.232,.768],[.359,.096,.597,.803]]);
    box(dark,0,.497,.052,.373,.296,.332);
    for(const s of sides) {
      const A=(x,y,z)=>[s*x,y,z];
      tube(grey,A(.147,.477,.04),A(.208,.477,.04),.13,.132,16);
      tube(dark,A(.204,.478,.04),A(.216,.477,.04),.112,.103,16);
      tube(alloy,A(.216,.477,.04),A(.22,.477,.04),.067,.064,13);
      for(let j=0;j<6;j++){
        const a=j*tau/6;
        tube(chrome,A(.205,.477+.115*sin(a),.04+.115*cos(a)),A(.214,.477+.115*sin(a),.04+.115*cos(a)),.007,.007,5);
      }
      tube(jet,A(.129,.312,rear),A(.147,.439,-.128),.045,.071,6);
      tube(grey,A(.119,.312,rear),A(.141,.41,-.118),.024,.034,6,false);
      tube(jet,A(.069,.302,front),A(.097,.574,.585),.032,.035,9);
      tube(chrome,A(.088,.519,.604),A(.094,.694,.522),.022,.023,10,false);
      tube(gold,A(.094,.682,.528),A(.092,.925,.411),.028,.029,10);
      tube(chrome,A(.065,.302,front),A(.112,.302,front),.031,.024,10);
      tube(metal,A(.079,.31,rear),A(.182,.31,rear),.031,.021,10);
      tube(alloy,A(.136,.48,-.132),A(.166,.798,.331),.039,.066,6);
      tube(jet,A(.162,.479,-.136),A(.117,.781,-.539),.03,.02,6);
      tube(grey,A(.152,.681,-.22),A(.101,.84,-.634),.023,.017,7,false);
      tube(alloy,A(.151,.54,-.231),A(.197,.377,-.213),.018,.011,6);
      tube(grey,A(.194,.377,-.213),A(.296,.377,-.213),.014,.014,6);
      tube(dark,A(.052,.901,.421),A(.217,.925,.266),.023,.018,8);
      tube(black,A(.211,.927,.269),A(.357,.911,.231),.024,.02,8);
      tube(chrome,A(.196,.928,.286),A(.346,.928,.289),.006,.009,7);
      tube(black,A(.178,1.014,.712),A(.354,1.098,.665),.011,.018,7);
      ellipse(jet,s*.372,1.109,.664,.072,.037,.036,-.225,10,6);
      ellipse(metal,s*.373,1.11,.634,.057,.026,.009,-.224,9,5);
      box(lamp,s*.368,1.1,.695,.07,.008,.006);
      // Sharp belly fairing and side extraction vents.
      const fair=(m,...pts)=>poly(m,...pts.map(v=>A(...v)));
      fair(shell,[.122,.217,-.29],[.181,.203,.287],[.217,.379,.374],[.209,.331,-.022]);
      fair(black,[.119,.174,-.294],[.153,.177,.257],[.185,.218,.281],[.126,.227,-.291]);
      fair(jet,[.213,.339,.022],[.217,.371,.365],[.182,.78,.475],[.221,.762,.102]);
      fair(shell,[.216,.378,.376],[.23,.681,.453],[.231,.834,.277],[.221,.862,.134],[.24,.673,.236]);
      fair(shell,[.16,.709,-.196],[.239,.53,.171],[.248,.773,.423],[.192,.905,.229]);
      fair(accent,[.17,.702,-.18],[.246,.551,.152],[.252,.598,.17],[.201,.731,-.095]);
      fair(race?navy:jet,[.205,.745,-.089],[.253,.607,.171],[.252,.669,.194],[.193,.786,-.092]);
      fair(jet,[.221,.757,.028],[.258,.694,.292],[.263,.761,.368],[.246,.798,.195]);
      fair(shell,[.155,.796,.354],[.244,.673,.38],[.263,.829,.534],[.21,.933,.644],[.181,.978,.435]);
      fair(accent,[.233,.37,.313],[.238,.477,.312],[.229,.573,.221]);
      if(race) {
        fair(blue,[.247,.71,.335],[.293,.71,.527],[.288,.782,.511],[.25,.813,.352]);
        fair(jet,[.238,.805,.584],[.337,.789,.506],[.331,.781,.655],[.203,.813,.741]);
      }
      const up=A(.094,.33,front),down=A(.091,.353,front-.142);
      tube(grey,up,down,.021,.025,7);
      box(gold,.088*s,.384,front-.12,.039,.108,.061);
    }
    // Chain, rear sprocket and hydraulic spring.
    tube(dark,[-.112,.31,rear],[-.129,.31,rear],.113,.11,18);
    tube(metal,[-.132,.31,rear],[-.135,.31,rear],.098,.093,18);
    for(const j of [-1,1])tube(grey,[-.133,.31+j*.114,rear],[-.171,.426+j*.044,-.163],.009,.011,6,false);
    tube(metal,[0,.382,-.274],[0,.69,-.372],.032,.037,8,false);
    for(let j=0;j<7;j++)tube(race?red:gold,[0,.426+j*.027,-.289-j*.009],[0,.439+j*.027,-.296-j*.009],.054,.054,9,false);
    // Mudguard follows the front tyre.
    const mud=(a,k)=>[.09*sin(k*1.48),.302+(.33+.024*cos(k*1.48))*cos(a),front+(.33+.024*cos(k*1.48))*sin(a)];
    grid(race?jet:shell,range(14,t=>range(8,u=>mud(-.94+1.58*t,2*u-1))));
    for(const s of sides)tube(jet,[s*.084,.32,front],[s*.089,.586,front-.07],.013,.028,6,false);
    // Silencer, underbody pipes and outlet.
    for(let i=0;i<(race?4:2);i++) {
      const x=(i/(race?3:1)-.5)*.189;
      pipe(gold,[[x,.612,.209],[x,.442,.322],[x,.23,.251],[x,.168,-.006],[.147,.205,-.307]],.02,6);
    }
    tube(metal,[.15,.217,-.267],[.195,.322,-.429],.036,.056,9);
    tube(race?metal:grey,[.193,.32,-.422],[.224,.522,-.755],.064,.071,11);
    tube(jet,[.224,.509,-.738],[.231,.56,-.812],.073,.055,11);
    tube(chrome,[.232,.554,-.806],[.235,.567,-.825],.052,.048,12);
    tube(black,[.235,.567,-.826],[.236,.571,-.83],.037,.038,12);
    // Tail, tank and twin-level saddle.
    loft(jet,[[-.899,.051,.865,.894],[-.767,.119,.808,.914],[-.41,.145,.678,.834],[-.088,.134,.653,.804]]);
    loft(shell,[[-.922,.009,.939,.945],[-.857,.094,.865,.939],[-.649,.157,.768,.919],[-.387,.132,.726,.856],[-.218,.126,.698,.79]]);
    loft(rubber,[[-.847,.058,.927,.932],[-.733,.113,.899,.952],[-.562,.127,.842,.912],
      [-.397,.155,.78,.858],[-.236,.161,.754,.832],[-.148,.107,.772,.839],[-.061,.085,.786,.808]],14,.782);
    loft(shell,[[-.169,.105,.777,.835],[-.075,.184,.72,.925],[.049,.217,.721,1.016],[.179,.225,.721,1.044],[.31,.166,.738,1.001],[.389,.106,.749,.916]],18,.756);
    tube(chrome,[0,1.023,.161],[0,1.049,.161],.057,.052,14);
    tube(jet,[0,1.049,.161],[0,1.051,.161],.038,.037,13);
    tube(black,[0,.853,-.83],[0,.701,-.957],.027,.016,7);
    number(-1,0,.665,-.963,.211,.103);
    for(const s of sides){
      tube(led,[s*.092,.909,-.872],[0,.871,-.932],.022,.014,7);
      tube(hot,[s*.075,.908,-.888],[0,.875,-.944],.008,.006,6);
      tube(dark,[0,.722,-.936],[s*.155,.74,-.943],.007,.008,7);
      ellipse(orange,s*.154,.74,-.94,.027,.011,.017,0,7,4);
    }
    bulbs.push([0,.89,-.94,.205,1]);
    // Ram-air intake, smoked screen and nose.
    loft(shell,[[.345,.155,.757,.925],[.498,.227,.726,1.018],[.625,.24,.768,1.044],[.782,.181,.818,.964],[.862,.087,.849,.924],[.884,.016,.89,.902]],14,.696);
    grid(glass,range(8,t=>range(12,v=>{
      const x=v*2-1;
      return [x*(.13+.068*t),.958+.204*t-.072*x*x,.775-.361*t-.086*x*x];
    })));
    for(const s of sides){
      tube(jet,[s*.127,.893,.689],[s*.196,1.09,.327],.012,.008,7);
      tube(jet,[s*.034,.888,.877],[s*.183,.949,.771],.026,.032,7);
      tube(lamp,[s*.026,.883,.893],[s*.174,.951,.799],.009,.013,8);
      if(race)ellipse(lamp,s*.101,.902,.856,.049,.016,.013,-.18,9,5);
    }
    if(!race) {
      ellipse(jet,0,.859,.866,.056,.052,.033);
      ellipse(lamp,0,.861,.89,.033,.027,.013);
    }
    bulbs.push([0,.886,.89,.148,0]);
    if(rider) {
      // Articulated racing tuck. Hands meet the clips and feet meet the pegs.
      ellipse(dark,0,.937,-.276,.168,.135,.166,.06);
      loft(jet,[[-.364,.098,.926,1.021],[-.236,.167,.876,1.103],[-.098,.156,.909,1.194],[.118,.197,1.018,1.314],[.211,.17,1.15,1.285],[.254,.09,1.204,1.246]],16,.85);
      ellipse(dark,0,1.162,-.088,.116,.116,.18,-.405,11,6);
      const leather=mat(0x242b35,.28);
      const trim=race?white:blue;
      // Shoulder protectors, elbow sliders and reflective seams on the leathers.
      ellipse(leather,0,1.079,-.169,.151,.09,.168,-.55,12,6);
      for(const s of sides){
        const hip=[s*.147,.962,-.27],knee=[s*.229,.638,.096],ankle=[s*.202,.452,-.25];
        const shoulder=[s*.192,1.213,.126],elbow=[s*.323,.984,.017],hand=[s*.283,.93,.261];
        tube(dark,hip,knee,.098,.073,11);
        ellipse(rubber,...knee,.079,.08,.093,-.27,10,6);
        tube(jet,knee,ankle,.064,.05,10);
        ellipse(black,s*.203,.424,-.195,.069,.059,.136,.026,10,6);
        tube(trim,[s*.235,.911,-.222],[s*.298,.698,.045],.017,.014,7);
        tube(leather,[s*.196,.626,.071],[s*.191,.481,-.151],.056,.049,8);
        ellipse(dark,...shoulder,.098,.102,.119,-.48,11,7);
        tube(dark,shoulder,elbow,.086,.064,10);
        ellipse(leather,s*.207,1.233,.104,.098,.093,.098,-.386,12,7);
        tube(trim,[s*.259,1.21,.031],[s*.345,1.014,-.04],.019,.012,7);
        tube(trim,[s*.128,1.241,.028],[s*.121,1.098,-.181],.013,.008,6);
        ellipse(black,...elbow,.067,.062,.063,0,8,6);
        ellipse(leather,s*.331,.983,-.025,.054,.049,.041,0,8,5);
        tube(jet,elbow,hand,.067,.041,10);
        ellipse(black,...hand,.063,.048,.068,.102,9,6);
      }
      tube(rubber,[0,1.225,.213],[0,1.319,.271],.077,.087,9);
      ellipse(jet,0,1.353,.303,.138,.159,.168,-.27,18,11);
      ellipse(glass,0,1.365,.369,.146,.081,.127,-.083,18,8);
      ellipse(dark,0,1.285,.364,.13,.072,.119,.018,13,7);
      tube(trim,[-.096,1.279,.449],[.096,1.279,.449],.012,.012,8);
      for(const s of sides)tube(shell,[s*.031,1.407,.146],[s*.054,1.489,.289],.016,.021,7);
    }
  }
  if(bike)motorcycle();else car();
  return {size,materials,positions:new Float32Array(vertices),faces:new Uint32Array(indices),axles,bulbs};
}
