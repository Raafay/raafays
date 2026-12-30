// Orbit and chase renderer. Uses a software depth buffer so the showroom also
// works in the 2D fallback, including when the WebGL context is unavailable.
import { buildModel, vehicleSize } from './models.js?v=3';
export { vehicleSize };
const {sin,cos,abs,sqrt,min,max,ceil,floor,round}=Math;
const cache=new Map();
let surface,ctx,depth,pixels,plateMap,plateLabel,unitMap,previous;
const create=(w,h)=>{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  return canvas;
};
function allocation(w,h) {
  if(!surface||surface.width<w||surface.height<h){
    const width=ceil(max(surface?.width||0,w)/64)*64,height=ceil(max(surface?.height||0,h)/64)*64;
    surface=create(width,height);
    ctx=surface.getContext('2d');
    pixels=ctx.createImageData(width,height);
    depth=new Float32Array(width*height);
  }
  const n=surface.width*min(h+1,surface.height);
  depth.fill(Infinity,0,n);
  pixels.data.fill(0,0,n*4);
}
function plateTexture(value) {
  const label=(value||'M62 RUSH').toString().slice(0,11).toUpperCase();
  if(label===plateLabel)return;
  plateLabel=label;
  const plate=create(256,64),c=plate.getContext('2d',{willReadFrequently:true});
  c.font='900 52px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
  if(!unitMap){
    c.fillText('POLICE',128,34,232);
    unitMap=c.getImageData(0,0,256,64).data;
    c.clearRect(0,0,256,64);
  }
  c.fillStyle='#111';c.fillText(label,128,35,236);
  plateMap=c.getImageData(0,0,256,64).data;
}
function get(id,rider){
  const key=id+((id==='r7'||id==='bmw')&&rider?'r':'');
  if(!cache.has(key)){
    const m=buildModel(id,rider);
    m.projected=new Float32Array(m.positions.length);
    m.order=new Uint32Array(m.faces.length);
    m.head=new Int32Array(40);
    m.next=new Int32Array(m.faces.length/3);
    cache.set(key,m);
  }
  return cache.get(key);
}
const sat=x=>max(0,min(1,x));
// Coarse near-to-far buckets reduce pixel work on overlapping body sections.
function sorted(m) {
  const {projected:p,faces,head,next,order}=m;
  head.fill(-1);
  const step=29/(m.size[2]*3);
  for(let i=0;i<faces.length;i+=3){
    const z=p[10*faces[i]+2]+p[10*faces[i+1]+2]+p[10*faces[i+2]+2];
    const k=max(0,min(39,(21+step*z)|0));
    next[i/3]=head[k];head[k]=i;
  }
  let j=0;
  for(let b=0;b<40;b++)for(let i=head[b];i>=0;i=next[i/3]){
    order[j++]=faces[i];order[j++]=faces[i+1];order[j++]=faces[i+2];
  }
  return order;
}
function raster(projected,faces,w,h) {
  const color=pixels.data,stride=surface.width;
  for(let i=0;i<faces.length;i+=3){
    const a=10*faces[i],b=10*faces[i+1],c=10*faces[i+2];
    const x=projected[a],y=projected[a+1],x1=projected[b],y1=projected[b+1],x2=projected[c],y2=projected[c+1];
    const e=x1-x,f=y1-y,g=x2-x,k=y2-y,den=e*k-f*g;
    if(abs(den)<.06)continue;
    const left=max(0,ceil(min(x,x1,x2))),right=min(w-1,floor(max(x,x1,x2)));
    const top=max(0,ceil(min(y,y1,y2))),bottom=min(h-1,floor(max(y,y1,y2)));
    if(left>right||top>bottom)continue;
    const u0=k/den,v0=-f/den,u1=-g/den,v1=e/den;
    const z0=projected[a+2],zu=projected[b+2]-z0,zv=projected[c+2]-z0;
    const r=projected[a+3],ru=projected[b+3]-r,rv=projected[c+3]-r;
    const green=projected[a+4],gu=projected[b+4]-green,gv=projected[c+4]-green;
    const blue=projected[a+5],bu=projected[b+5]-blue,bv=projected[c+5]-blue;
    const text=projected[a+6];
    for(let j=top;j<=bottom;j++){
      let U=(left-x)*u0+(j-y)*u1,V=(left-x)*v0+(j-y)*v1;
      let p=j*stride+left;
      for(let l=left;l<=right;l++,p++,U+=u0,V+=v0){
        if(U<-.00005||V<-.00005||U+V>1.00005)continue;
        const d=z0+zu*U+zv*V;if(d>depth[p])continue;
        depth[p]=d;
        let ink=1;
        if(text){
          const T=1-U-V;
          const u=(projected[a+7]*T+projected[b+7]*U+projected[c+7]*V)*255;
          const v=(projected[a+8]*T+projected[b+8]*U+projected[c+8]*V)*63;
          ink=1-(text===2?unitMap:plateMap)[4*((u|0)+256*(v|0))+3]*.00365;
        }
        const at=4*p;
        color[at]=(r+ru*U+rv*V)*ink;
        color[at+1]=(green+gu*U+gv*V)*ink;
        color[at+2]=(blue+bu*U+bv*V)*ink;
        color[at+3]=255;
      }
    }
  }
}

// x,y is the projection of the ground centre. Width is physical body width
// (excluding mirrors) in pixels, independent of angle. All angles in radians.
export function drawVehicle(c,id,{x=0,y=0,width=180,yaw=0,pitch=.15,roll=0,plate='',damage=0,lights=false,spin=0,rider=false}={}) {
  if(!(width>0)||!Number.isFinite(width))return;
  const m=get(id,rider),{positions:v,materials,faces,projected:q,axles}=m;
  const [W,H,L]=m.size,bike=W<1;
  const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cs=cos(spin),ss=sin(spin);
  const scale=width/W,dist=L*2.59;
  const dx=cy,dy=sy;
  const flash=lights?((typeof lights==='number'?lights:performance.now()/1000)*8|0)%2:0;
  const area=(abs(cy)*W+abs(sy)*L+.29)*(H+(bike&&rider?.36:0)+abs(sp)*L);
  const density=min(1.62,sqrt((width<115?65000:spin?149000:219000)/area)/scale);
  const pixelsPerM=scale*density;
  // Straight-ahead chase frames see only the rear contact patches. Reuse
  // the image through straight sections and keep roll and screen position live.
  const hiddenRims=rider&&abs(yaw)<.018&&damage===0&&!lights;
  if(hiddenRims&&previous&&previous.id===id&&previous.plate===plate&&
      previous.pitch===pitch&&previous.width===width&&abs(previous.yaw-yaw)<.003){
    return composite(c,x,y,roll,previous);
  }
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  const loss=sat(damage);
  for(let i=0;i<v.length;i+=10){
    let X=v[i],Y=v[i+1],Z=v[i+2],nx=v[i+3],ny=v[i+4],nz=v[i+5];
    const paint=materials[v[i+6]],axle=v[i+7];
    if(axle&&spin){
      const [r,z]=axles[axle],a=Y-r,b=Z-z;
      Y=r+cs*a-ss*b;Z=z+ss*a+cs*b;
      const tmp=ny;ny=cs*ny-ss*nz;nz=ss*tmp+cs*nz;
    }
    const crumple=loss*sat((Z/L-.244)*3.89);
    if(crumple){
      const ripple=sin(X*8.7+Y*4)*.039+sin(Y*13+Z*8)*.034;
      const crease=sin(crumple*6.283185307)*.084;
      Z-=crumple*(L*.123+ripple);
      X+=crumple*(.06+ripple);
      Y=max(0,Y+crumple*(.106+ripple)+crease*sat(Y/H*1.5));
    }
    const xx=dx*X+dy*Z,zz=dx*Z-dy*X;
    const ey=Y*cp+zz*sp,ez=zz*cp-Y*sp;
    const ratio=pixelsPerM*dist/(dist+ez);
    const px=xx*ratio,py=-ey*ratio;
    q[i]=px;q[i+1]=py;q[i+2]=ez;
    minX=min(minX,px);maxX=max(maxX,px);minY=min(minY,py);maxY=max(maxY,py);
    // Evaluate cool overhead lighting, soft horizon and long reflected softboxes.
    let A=nx*cy+nz*sy,C=nz*cy-nx*sy,B=ny;
    const facing=A*xx+B*(Y-dist*sp)+C*(zz+dist*cp);
    if(facing>0){A=-A;B=-B;C=-C;}
    const facingN=sat(-C*cp+B*sp);
    const refl=2*facingN*B-sp;
    const key=max(0,B*.82-A*.44-C*.36);
    const rim=max(0,A*.77+B*.55+C*.31);
    const ambient=.365+.275*B;
    const under=.52+.48*sat(Y/(H*.42));
    const band=max(0,1-abs(refl-.28+.058*xx)/.155);
    const highlight=max(0,1-abs(refl-.826)/.168);
    const grazing=1-facingN;
    const strip=max(0,1-abs(refl+.074+.115*B+.08*xx)*5.1)*max(0,1-abs(Y/H-.678)*4.5);
    const glint=paint[3]*(6+max(0,refl)*46+band*band*72+highlight*highlight*highlight*highlight*96+
      grazing*grazing*grazing*58+rim*rim*rim*rim*rim*rim*56+strip*strip*58);
    const police=paint[5]===3;
    const active=police&&(lights&&((X<0)===(flash===0)));
    const emissive=active?1:paint[4];
    const shade=(ambient+.36*key+.13*rim)*under;
    const diffuse=(emissive+(1-emissive)*shade)*(1-.36*crumple);
    const spec=glint*under*(1-emissive*.81)*(1-crumple*.66);
    q[i+3]=paint[0]*diffuse+.84*spec+(active?80:0);
    q[i+4]=paint[1]*diffuse+.94*spec+(active?84:0);
    q[i+5]=paint[2]*diffuse+spec+under*3+(active?120:0);
    q[i+6]=paint[5]===4?2:(paint[5]===1||paint[5]===2)?1:0;
    q[i+7]=v[i+8];q[i+8]=v[i+9];
  }
  minX=floor(minX)-1;minY=floor(minY)-1;
  const w=ceil(maxX-minX)+2,h=ceil(maxY-minY)+2;
  for(let i=0;i<q.length;i+=10){q[i]-=minX;q[i+1]-=minY;}
  allocation(w,h);plateTexture(plate);raster(q,w*h>45000?sorted(m):faces,w,h);
  ctx.putImageData(pixels,0,0,0,0,w+1,h+1);
  const frame={m,cy,sy,cp,sp,dist,scale,lights,flash,w,h,minX,minY,density,id,plate,pitch,width,yaw,loss};
  previous=hiddenRims?frame:null;
  composite(c,x,y,roll,frame);
}
function composite(c,x,y,roll,frame){
  const {m,cy,sy,cp,sp,dist,scale,lights,flash,w,h,minX,minY,density}=frame;
  const [W,,L]=m.size;
  c.save();c.translate(x,y);
  // Soft ground contact stays horizontal when the rider leans.
  const shadowWidth=scale*(abs(cy)*W+abs(sy)*L)*.767;
  const shadowHeight=scale*(.112+(abs(cy)*L+abs(sy)*W)*abs(sp)*.752);
  c.save();c.scale(shadowWidth,shadowHeight);
  const sh=c.createRadialGradient(0,0,0,0,0,1);
  sh.addColorStop(0,'rgba(0,1,4,.88)');sh.addColorStop(.56,'rgba(0,2,5,.51)');sh.addColorStop(1,'rgba(0,3,7,0)');
  c.fillStyle=sh;c.fillRect(-1,-1,2,2);c.restore();
  c.rotate(roll);
  c.drawImage(surface,0,0,w,h,minX/density,minY/density,w/density,h/density);
  c.globalCompositeOperation='lighter';
  for(const [X,Y,Z,r,type] of m.bulbs){
    if(Z>0&&frame.loss>.13)continue;
    if(type===3&&(!lights||((X<0)!==(flash===0))))continue;
    const direction=Z*cy-X*sy;
    if(type!==3&&(direction>-.1||abs(cy)<.34))continue;
    if(type===3&&Z>1&&direction>-.1)continue;
    const factor=scale*dist/(dist+direction*cp-Y*sp);
    const xx=(X*cy+Z*sy)*factor,yy=-(Y*cp+direction*sp)*factor,R=r*factor;
    const g=c.createRadialGradient(xx,yy,0,xx,yy,R);
    const col=type===3?'32,127,255':type===1?'255,18,8':'158,203,255';
    g.addColorStop(0,'rgba('+col+',.79)');g.addColorStop(.29,'rgba('+col+','+(type===3?.47:.17)+')');
    g.addColorStop(1,'rgba('+col+',0)');c.fillStyle=g;c.fillRect(xx-R,yy-R,2*R,2*R);
  }
  c.restore();
}
