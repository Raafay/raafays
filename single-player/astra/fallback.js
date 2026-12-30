import { viewOf, widthAt, laneCount } from './track.js?v=4';
import { sheet, rearMaterial } from './livery.js?v=4';
// Canvas renderer for devices without WebGL2. The road profile, assets, vehicles
// and simulation are shared with the 3D version. Distances are in metres.
import { random, paints, clamp } from './ride.js?v=4';
import { vehicle, dimensions, heads, tails } from './traffic.js?v=4';
import { signAtlas, signUV, scenery } from './scenery.js?v=4';

function surface(w,h) {
  if(typeof OffscreenCanvas==='function'){
    const layer=new OffscreenCanvas(Math.ceil(w),Math.ceil(h));
    if(layer.getContext('2d'))return layer;
  }
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
  return canvas;
}
const freeze=canvas=>canvas.transferToImageBitmap?.()||canvas;

function glow(colour) {
  const canvas=surface(64,64), c=canvas.getContext('2d');
  const g=c.createRadialGradient(32,32,0,32,32,32);
  for(const [k,a] of [[0,1],[.15,.78],[.46,.24],[1,0]])g.addColorStop(k,'rgba('+colour+','+a+')');
  c.fillStyle=g;c.fillRect(0,0,64,64);
  return freeze(canvas);
}

// Build a small, seamless, multi-scale asphalt texture once.
function grit() {
  const n=512, r=random(123), canvas=surface(n,n), c=canvas.getContext('2d');
  const values=new Float32Array(n*n);
  for(const step of [1,2,4,8,16,32,64]) {
    const m=n/step, a=Float32Array.from({length:m*m},()=>r()-.5);
    for(let y=0,i=0;y<n;y++) {
      const off=Math.floor(y/step)*m,next=(off+m)%a.length,t=(y%step)/step;
      for(let x=0;x<n;x++,i++) {
        const u=Math.floor(x/step),v=(u+1)%m,s=(x%step)/step;
        values[i]+=((1-t)*(a[off+u]*(1-s)+a[off+v]*s)+t*(a[next+u]*(1-s)+a[next+v]*s))*(step===1?1.1:.69);
      }
    }
  }
  const im=c.createImageData(n,n);
  for(let i=0;i<n*n;i++) {
    const v=values[i],k=v>.47?153:9;
    im.data.set([k,k+3,k+8,Math.min(183,21+Math.abs(v)*101)],i*4);
  }
  c.putImageData(im,0,0);return canvas;
}

// Bake orthogonal views of the shared models using a tiny software depth buffer.
// Only visible paint and body combinations need an image. The side views are
// projected in short slices while overtaking, so a van still has depth up close.
function sprite(raw,kind,side,dir) {
  const [w,h,len]=dimensions[kind],unit=kind===4?40:66;
  const canvas=surface(((side?len:w)+.39)*unit,h*unit+3), c=canvas.getContext('2d');
  const W=canvas.width,H=canvas.height,im=c.createImageData(W,H);
  const depth=new Float32Array(W*H).fill(Infinity);
  const x=i=>W/2+raw[i+(side?2:0)]*dir*unit;
  const y=i=>H-raw[i+1]*unit;
  for(let i=0;i<raw.length;i+=18) {
    const a=x(i),b=y(i),A=x(i+6),B=y(i+6),C=x(i+12),D=y(i+12);
    const e=A-a,f=B-b,g=C-a,k=D-b,det=e*k-f*g;
    if(Math.abs(det)<.001)continue;
    const x0=Math.max(0,Math.floor(Math.min(a,A,C))),x1=Math.min(W,Math.ceil(Math.max(a,A,C)));
    const y0=Math.max(0,Math.floor(Math.min(b,B,D))),y1=Math.min(H,Math.ceil(Math.max(b,B,D)));
    const o=i+(side?0:2);
    for(let j=y0;j<y1;j++)for(let l=x0;l<x1;l++) {
      const u=((l+.5-a)*k-(j+.5-b)*g)/det, v=((j+.5-b)*e-(l+.5-a)*f)/det;
      const t=1-u-v;
      if(u<0||v<0||t<0)continue;
      const z=dir*(t*raw[o]+u*raw[o+6]+v*raw[o+12]),p=j*W+l;
      if(z>=depth[p])continue;
      depth[p]=z;
      for(let j=0;j<3;j++)im.data[4*p+j]=255*(t*raw[i+3+j]+u*raw[i+9+j]+v*raw[i+15+j]);
      im.data[4*p+3]=255;
    }
  }
  c.putImageData(im,0,0);
  return {canvas:freeze(canvas),unit,w:W/unit,h:H/unit};
}

const sides=[-1,1];

export class Fallback {
  constructor(canvas,{sky,trees,photos}) {
    if(photos)this.photos=sheet(photos);
    this.canvas=canvas; this.ctx=canvas.getContext('2d',{alpha:false});
    this.sky=sky; this.trees=surface(768,512); this.signs=signAtlas();this.route='a406';
    const foliage=this.trees.getContext('2d');
    foliage.imageSmoothingQuality='high';foliage.drawImage(trees,0,0,768,512);
    foliage.globalCompositeOperation='source-atop';
    foliage.fillStyle='#0c1d2bb0';foliage.fillRect(0,0,768,512);
    this.trees=freeze(this.trees);
    this.models=new Map(); this.plants=new Map();
    this.texture=this.ctx.createPattern(grit(),'repeat');
    this.red=glow('255,25,6');this.amber=glow('255,158,22');
    this.white=glow('254,245,216');this.shadow=glow('0,3,9');
  }
  model(car,side=false) {
    const key=car.kind*paints.length+car.paint;
    let m=this.models.get(key);
    if(!m){m={raw:vehicle(car.kind,paints[car.paint])};this.models.set(key,m);}
    const dir=car.opposite?-1:1, name=side?'side'+dir:'end'+dir;
    if(!side&&!car.opposite&&car.kind<3&&this.photos){
      const [w,h]=dimensions[car.kind];
      if(!m.photo)m.photo={canvas:rearMaterial(this.photos,car.kind,paints[car.paint]),w:w*1.018,h};
      return m.photo;
    }
    return m[name]||(m[name]=sprite(m.raw,car.kind,side,dir));
  }
  foliage(i) {
    if(!this.plants.has(i)) {
      const {m,detail,features}=scenery(i,this.route),all=m.data,list=[];
      for(let j=0;j<detail;j+=54) {
        if(all[j+8]!==1)continue;
        const u=all[j+6],v=all[j+7],right=all[j+15],bottom=all[j+25];
        list.push({x:all[j],y:all[j+1],s:120*i+all[j+2],w:all[j+9]-all[j],h:all[j+1]-all[j+19],
          sx:Math.min(u,right)*this.trees.width,sy:v*this.trees.height,
          sw:Math.abs(u-right)*this.trees.width,sh:(bottom-v)*this.trees.height});
      }
      // Route geometry is authored once in metres. Cache the four unique
      // corners of each structure face for the Canvas painter's pass.
      for(let j=detail;j<all.length;j+=54){
        const points=[0,9,18,45].map(k=>({x:all[j+k],y:all[j+k+1],z:all[j+k+2]}));
        // The river is already under the deck in the background pass. Projecting
        // these deep slabs over the finished road would paint over the lanes.
        if(points.every(p=>p.y < -10))continue;
        const z=points.reduce((a,p)=>a+p.z,0)*.25;
        const colour='#'+[3,4,5].map(k=>Math.round(255*all[j+k]).toString(16).padStart(2,'0')).join('');
        features.push({z,points,colour,facade:all[j+8]===2});
      }
      this.plants.set(i,{list,features});
    }
    return this.plants.get(i);
  }
  render(ride) {
    const {ctx:c,canvas:{width:w,height:h},sky}=this;
    const d=ride.distance,t=ride.time,f=ride.camera?.f||Math.max(.61*h,.575*w)*(1-Math.max(0,ride.mph-65)*.00061);
    const roll=ride.camera?.roll??(ride.lean*.205+Math.sin(d/175)*.012);
    const horizon=h*(ride.camera?.horizon??(.4325-(t?Math.sin(17*t)*.002+Math.cos(26*t)*.00075:0)));
    const eye=ride.camera?.eye??(1.49-Math.abs(ride.lean)*.095);
    const {data,bearing,slope}=viewOf(ride.route,d);
    const x0=ride.x+ride.lean*.13;
    if(this.route!==(ride.route||'a406')){
      this.route=ride.route||'a406';
      this.plants.clear();
      this.signs=signAtlas(this.route);
    }
    const project=z=>{
      const a=Math.min(510.99,Math.max(0,28+z)),i=Math.floor(a)*4,t=a%1;
      const depth=data[i+2]+(data[i+6]-data[i+2])*t;
      const u=f/Math.max(.4,depth,z*.39);
      const x=data[i]+(data[i+4]-data[i])*t-x0,y=data[i+1]+(data[i+5]-data[i+1])*t;
      return {x:x*u,y:(eye-y)*u,u,z,left:2.37-widthAt(this.route,d+z)*3.65};
    };
    const span=w*.51+Math.abs(roll)*h, bottom=h-horizon+w*Math.abs(roll);
    const quad=(a,b,e,g,i,j,k,l,col)=>{
      c.fillStyle=col;c.beginPath();c.moveTo(a,b);c.lineTo(e,g);c.lineTo(i,j);c.lineTo(k,l);c.closePath();c.fill();
    };
    const rect=(x,y,W,H,col)=>{c.fillStyle=col;c.fillRect(x,y,W,H);};
    const line=(x1,y1,x2,y2,thick,col)=>{
      c.strokeStyle=col;c.lineWidth=thick;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    };
    c.save();c.translate(w/2,horizon);c.rotate(-roll);
    rect(-span,-h,span*2,h*2,'#545d69');
    const sw=f/.31, sh=f/.95, left=-(.36+Math.sin(bearing)*.0961)*sw;
    c.drawImage(sky,left,(-.94+slope)*sh,sw,sh);
    const distant=project(390),top=distant.y;
    const mist=c.createLinearGradient(0,top-49,0,top+12);
    mist.addColorStop(0,'rgba(131,144,159,0)');mist.addColorStop(1,'#a3acb5');
    rect(-span,top-49,span*2,63,mist);
    const crossing=this.route==='m25'&&d<2907;
    rect(-span,top,span*2,bottom-top+8,crossing?'#546c7d':'#323f2e');
    const p=[];
    for(let z=390;z>1;z-=Math.min(7,z*.164))p.push(project(z));
    p.push(project(.5));
    const ribbon=(x,x2,lo,hi,col)=>{
      c.fillStyle=col;c.beginPath();
      for(const a of p)c.lineTo(a.x+(typeof x==="number"?x:x(a))*a.u,a.y-lo*a.u);
      for(let i=p.length-1;i>=0;i--){const a=p[i];c.lineTo(a.x+(typeof x2==="number"?x2:x2(a))*a.u,a.y-hi*a.u);}
      c.closePath();c.fill();
    };
    // Grassy banks extend out to the skyline. The sky is also reflected in the wet road.
    if(!crossing)for(const s of sides){
      const x=p=>s<0?p.left:22.6;
      ribbon(x,p=>x(p)+75*s,0,1.85,'#303e33');
      ribbon(x,p=>x(p)+11*s,0,1.48,'#39432f');
    }
    c.save();
    ribbon(p=>p.left,22.6,0,0,'#20262d');c.clip();
    c.save();c.scale(1,-1);c.globalAlpha=.56;
    c.drawImage(sky,left,(-.94+slope)*sh,sw,sh);c.restore();
    const shade=c.createLinearGradient(0,0,0,bottom);
    shade.addColorStop(0,'rgba(19,28,36,.37)');shade.addColorStop(.28,'rgba(15,25,32,.31)');
    shade.addColorStop(1,'rgba(21,30,39,.48)');
    rect(-span,top,span*2,bottom-top+1,shade);
    // Layer two moving frequencies over the sky. The near layer moves faster.
    for (const [sx,sy,speed,alpha] of [[1.85,.48,6,.8],[.89,.88,19,.61]]) {
      const y=(d*speed)%512,x=-ride.x*39;
      c.save();c.scale(sx,sy);c.translate(x,y);c.fillStyle=this.texture;c.globalAlpha=alpha;
      c.fillRect(-span/sx-x,top/sy-y,span*2/sx,(bottom-top+1)/sy);c.restore();
    }
    ribbon(a=>a.left+3.03,a=>a.left+3.18,0,0,'#d6dadd');
    for(const x of [5.475,8.525,19.475])ribbon(x-.075,x+.075,0,0,'#d6dadd');
    for(let z=Math.floor((d+240-2.5)/9)*9+2.5-d;z>-.2;z-=9){
      const a=project(Math.max(.7,z-1)),b=project(z+1);
      if(a.y>bottom*2&&b.y>bottom)continue;
      const count=laneCount(this.route,d+z);
      for(let i=-2;i<count-1;i++){
        const X=i<0?14+(i===-1?1:-1)*1.825:1.825-3.65*i;
        quad(a.x+(X-.071)*a.u,a.y,a.x+(X+.071)*a.u,a.y,
          b.x+(X+.071)*b.u,b.y,b.x+(X-.071)*b.u,b.y,'#ced3d5');
      }
    }
    ribbon(5.55,8.45,0,0,'#151d25aa');
    for(let z=Math.floor((d+120-6)/18)*18+6-d;z>1;z-=18){
      const a=project(z),r=Math.max(.6,.092*a.u);
      for(const x of [a.left+2.9,1.825,5.7]){
        rect(a.x+x*a.u-r/2,a.y,r,Math.max(1,r*.28),x<0?'#fe6539':x>5?'#ffd76b':'#f2faff');
      }
    }
    c.restore();
    const objects=[],begin=Math.floor(d/120),end=Math.floor((d+385)/120);
    const projection=new Map();
    for(const key of this.plants.keys())if(key<begin||key>end)this.plants.delete(key);
    for(let i=begin;i<=end;i++){
      const origin=i*120-d,{list,features}=this.foliage(i);
      for(const tree of list) {
        const z=tree.s-d;
        if(z<2||z>350||(z>172&&tree.h<5))continue;
        const a=project(z),x=a.x+tree.x*a.u;
        if(x>span||x+tree.w*a.u< -span)continue;
        objects.push({z,tree,a});
      }
      for(const obj of features){
        const z=origin+obj.z;
        if(z<1||z>380)continue;
        if(!obj.points){objects.push({...obj,z});continue;}
        let min=Infinity,max=-Infinity,bottom=-Infinity;
        for(const p of obj.points){
          const depth=Math.max(.4,p.z+origin);
          let a=projection.get(depth);
          if(!a){a=project(depth);projection.set(depth,a)}
          p.X=a.x+p.x*a.u;p.Y=a.y-p.y*a.u;
          min=Math.min(min,p.X);max=Math.max(max,p.X);bottom=Math.max(bottom,p.Y);
        }
        if(min>span||max<-span||bottom<-h||max-min<.1)continue;
        objects.push({z,face:obj});
      }
    }
    for(const car of ride.opposite){
      if(crossing&&d+car.z<2907)continue;
      objects.push({z:car.z,car});
    }
    objects.sort((a,b)=>b.z-a.z);
    for(const obj of objects){
      const {z,tree}=obj;
      if(z<1||z>380)continue;
      c.globalAlpha=1-Math.pow(z/405,1.56);
      if(obj.face){
        const {points:[a,b,e,g],colour,facade}=obj.face;
        if(facade&&a.z===b.z){
          c.drawImage(this.signs,512,1792,512,256,a.X,a.Y,b.X-a.X,g.Y-a.Y);
        }else{
          quad(a.X,a.Y,b.X,b.Y,e.X,e.Y,g.X,g.Y,facade?'#4d535a':colour);
          if(facade&&z<155)for(let k=1;k<8;k++){
            line(a.X,a.Y+(g.Y-a.Y)*k/8,b.X,b.Y+(e.Y-b.Y)*k/8,1,'#a4a4a0');
          }
        }
        continue;
      }
      const a=obj.a||project(z),{x,y,u}=a;
      if(tree) {
        c.drawImage(this.trees,tree.sx,tree.sy,tree.sw,tree.sh,x+tree.x*u,y-tree.y*u,tree.w*u,tree.h*u);
      } else if(obj.car) {
        this.drawCar(obj.car,project,span,t);
      } else if(obj.lamp){
        const X=x+7*u;
        if(Math.abs(X)>span+3*u)continue;
        rect(X-.082*u,y-11*u,Math.max(.9,.164*u),11*u,'#5c6266');
        for(const s of sides) {
          line(X,y-10.7*u,X+2.51*s*u,y-11.41*u,Math.max(.8,.132*u),'#464f57');
          rect(X+(2.51*s-.48)*u,y-11.47*u,.96*u,.22*u,'#3a4045');
          rect(X+(2.51*s-.39)*u,y-11.27*u,.78*u,.067*u,'#ffe9b9');
        }
      } else if(obj.bridge) {
        const b=project(z+8),y2=b.y-5.6*b.u;
        rect(-span,y-5.6*u,span*2,y2-y+5.6*u,'#1c2328');
        for(const l of [a.left-2,7,25]) rect(x+(l-.64)*u,y-5.9*u,1.28*u,5.95*u,'#575e65');
        rect(x-19*u,y-7.35*u,52*u,1.78*u,'#5b6065');
        rect(x-19*u,y-7.35*u,52*u,.26*u,'#909798');
        for(let l=-17;l<30;l+=1.85)rect(x+l*u,y-8.4*u,.084*u,1.13*u,'#30383e');
        for(const h of [7.61,8.3])rect(x-19*u,y-h*u,52*u,Math.max(1,.09*u),'#353e49');
        rect(-span,b.y,span*2,y-b.y,'#060c1588');
      } else if(obj.cone) {
        const X=x-6.75*u;
        for(let i=0;i<3;i++) {
          const r=(.16-i*.044)*u,k=r-.044*u,Y=y-i*.21*u;
          quad(X-r,Y,X+r,Y,X+k,Y-.21*u,X-k,Y-.21*u,i===1?'#e6e8df':'#fa5a23');
        }
      } else {
        for(const l of [Math.min(-9.3,a.left-.7),7])rect(x+(l-.22)*u,y-7.86*u,.44*u,7.86*u,'#84898b');
        for(const h of [6.37,7.54])rect(x-9.4*u,y-h*u,16.65*u,.29*u,'#454d53');
        for(let j=-9;j<7;j+=.92)rect(x+j*u,y-7.43*u,.094*u,1.17*u,'#575d63');
        const [U,V,A,B]=signUV(obj.sign);
        c.drawImage(this.signs,U*1024,V*2048,(A-U)*1024,(B-V)*2048,x-5.68*u,y-8.49*u,11.36*u,2.84*u);
        if(z>13) {
          c.globalAlpha*=.12;
          rect(x-5.68*u,y+5.65*u,11.36*u,2.84*u,obj.sign>=12?'#030a11':this.route==='a406'?'#006340':'#04499f');
        }
      }
    }
    c.globalAlpha=1;
    for(const x of [a=>a.left,22.58]){
      ribbon(x,x,.35,.74,'#454b50');
      ribbon(x,x,.51,.59,'#81868a');
      ribbon(x,x,.68,.76,'#aaafae');
      for(let z=Math.floor((d+124)/5)*5-d;z>1;z-=5){
        const a=project(z);
        rect(a.x+(typeof x==="number"?x:a.left)*a.u,a.y-.36*a.u,.15*a.u,.36*a.u,'#3c464c');
      }
    }
    ribbon(6.5,6.83,0,.88,'#62676c');ribbon(6.83,7.16,.88,.88,'#989d9e');
    for(let z=Math.floor((d+124)/10)*10-d;z>1;z-=10){
      const a=project(z);
      rect(a.x+6.67*a.u,a.y-.56*a.u,.067*a.u,.12*a.u,'#ffcf60');
      rect(a.x+(a.left+.01)*a.u,a.y-.61*a.u,.092*a.u,.15*a.u,'#e14335');
    }
    for(let i=ride.traffic.length-1;i>=0;i--) {
      const car=ride.traffic[i];
      if(car.z<-10||car.z>380)continue;
      c.globalAlpha=1-Math.pow(Math.max(0,car.z)/410,1.7);
      this.drawCar(car,project,span,t);
    }
    c.restore();
  }
  drawCar(car,project,span,t) {
    const c=this.ctx,[w,h,len]=dimensions[car.kind],rear=car.z-len/2,front=rear+len;
    if(front<.8)return;
    const a=project(Math.max(rear,.8)),b=project(front);
    const X=a.x+car.x*a.u,Y=a.y,bx=b.x+car.x*b.u;
    if(Math.min(X-w*a.u,bx-w*b.u)>span || Math.max(X+w*a.u,bx+w*b.u)<-span)return;
    if(rear>94 && w*a.u<16){
      const width=w*a.u,height=h*a.u;
      c.fillStyle=paints[car.paint];c.fillRect(X-width/2,Y-height,width,height);
      if(car.kind<3){
        c.fillStyle='#192831';c.fillRect(X-width*.42,Y-height,width*.84,height*.34);
      }
      c.fillStyle=car.opposite?'#fff1c9':'#ff2817';
      for(const side of sides)c.fillRect(X+side*width*.36-width*.08,Y-height*.63,Math.max(1,width*.16),1.2);
      return;
    }
    const s=X>0?-1:1, side=car.x+s*w*.5;
    const alpha=c.globalAlpha;
    if(rear>.8 && rear<100) {
      c.drawImage(this.shadow,X-1.04*w*a.u,Y-a.u*.48,w*a.u*2.08,a.u*.89);
    }
    // Skip a nearly edge-on side face. From the high chase camera its thin
    // slices would otherwise protrude above the roof like a vertical fin.
    const sideWidth=Math.abs(a.x+side*a.u-b.x-side*b.u);
    if(rear<75 && Math.abs(X/a.u)>w*.5 && sideWidth>Math.max(4,Math.min(14,.22*w*a.u),.115*Math.abs(a.y-b.y))) {
      const model=this.model(car,true),src=model.canvas,n=clamp(Math.ceil((Math.abs(X-bx)+1)/4),1,46);
      let prev=a;
      for(let i=0;i<n;i++) {
        const z=rear+(i+1)/n*len;
        if(z<.8)continue;
        const next=project(z), x=prev.x+side*prev.u, x2=next.x+side*next.u;
        const scale=.5*(prev.u+next.u);
        if(Math.min(x,x2)<span && Math.max(x,x2)>-span) {
          c.drawImage(src,src.width/2-(len/2-(s===1?i:n-i-1)*len/n)*model.unit,0,
            model.unit*len/n,src.height,Math.min(x,x2),.5*(prev.y+next.y)-scale*model.h,
            Math.abs(x2-x)+.7,scale*model.h);
        }
        prev=next;
      }
    }
    if(rear<=.8)return;
    const model=this.model(car),W=model.w*a.u,H=model.h*a.u;
    if(rear<80) {
      c.save();c.globalAlpha=alpha*.18;c.translate(X,Y);c.scale(1,-1);
      const n=rear<39?7:1;
      for(let i=0;i<n;i++){
        const dv=Math.sin(rear*.37+i*3.8)*W*.085;
        c.drawImage(model.canvas,0,model.canvas.height*i/n,model.canvas.width,model.canvas.height/n,
          -W/2+dv,-H+i*H/n,W,H/n);
      }
      c.restore();
    }
    c.drawImage(model.canvas,X-W/2,Y-H,W,H);
    const [lx,ly]=(car.opposite?heads:tails)[car.kind];
    for(const side of sides){
      const blink=car.signal===side&&t%.72<.36;
      const light=blink?this.amber:car.opposite?this.white:this.red;
      const r=(blink?.85:.56)*a.u, x=X+side*lx*a.u;
      c.globalAlpha=.74*alpha;c.drawImage(light,x-r,Y-a.u*ly-r,2*r,2*r);
      c.globalAlpha=.32*alpha;c.drawImage(light,x-r*.55,Y-.37*r,r*1.1,3*r);
    }
    c.globalAlpha=alpha;
  }
}
