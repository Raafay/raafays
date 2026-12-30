import {book,widthAt,tunnelAt} from './track.js?v=4';
import { random } from './ride.js?v=4';
import { routes } from './specs.js?v=4';

// Materials: solid, foliage, sign, roadway, verge, contact shadow,
// rear lamp, headlight and mist. All geometry is in metres.
export class Mesh {
  data=[];
  quad(a,b,c,d,colour,mat=0,uv=[0,0,1,1]) {
    const [u,v,s,t]=uv;
    const r=(colour>>16&255)/255,g=(colour>>8&255)/255,l=(colour&255)/255;
    const p=(x,i,j)=>this.data.push(x[0],x[1],x[2],r,g,l,i,j,mat);
    p(a,u,v);p(b,s,v);p(c,s,t);p(a,u,v);p(c,s,t);p(d,u,t);
  }
  panel(x,y,z,w,h,col,m=0,uv) {
    this.quad([x-w/2,y+h,z],[x+w/2,y+h,z],[x+w/2,y,z],[x-w/2,y,z],col,m,uv);
  }
  slab(x,y,z,w,l,col,m=0) {
    this.quad([x-w/2,y,z+l/2],[x+w/2,y,z+l/2],[x+w/2,y,z-l/2],[x-w/2,y,z-l/2],col,m);
  }
  box(x,y,z,w,h,l,col) {
    const a=x-w/2,b=x+w/2,c=z-l/2,d=z+l/2,t=y+h;
    this.panel(x,y,c,w,h,col);
    this.quad([a,t,c],[a,t,d],[a,y,d],[a,y,c],tint(col,.62));
    this.quad([b,t,d],[b,t,c],[b,y,c],[b,y,d],tint(col,.79));
    this.slab(x,y,z,w,l,tint(col,.34));
    this.slab(x,t,z,w,l,tint(col,1.35));
    this.panel(x,y,d,w,h,tint(col,.68));
  }
}
const white=0xffffff;
const grey=n=>(n|0)*65793;
const tint=(n,s)=> (Math.min(255,(n>>16)*s)<<16)|(Math.min(255,((n>>8)&255)*s)<<8)|Math.min(255,(n&255)*s)|0;
// Approximate sectors for the game, with distances measured from the start.
const sectors={
  m62:[['Goole','The WEST','Castleford','Leeds','Bradford','Huddersfield','Rochdale','Manchester','Warrington','Liverpool'],
    [16,36,50,63,76,95,114,132,151]],
  a406:[['Hanger Lane','Brent Cross','Finchley','Southgate','Edmonton','Walthamstow','Redbridge','Barking','Beckton'],
    [5,10,14,17,22,26,31,36]],
  m25:[['Dartford','Sevenoaks','Gatwick','Reigate','Chertsey','Heathrow','Watford','North London','Enfield','Thurrock','Dartford'],
    [3,22,45,57,77,94,119,134,146,177]]
};
const MARK=11, VMS=12, FINISH=13, FINAL=14;
export function signUV(i){
  const u=i%2*.5,v=Math.floor(i/2)/8;
  return [u+.001,v+.0006,u+.499,v+(i===15?.1244:.0619)];
}
export function signAtlas(route='a406') {
  const {label:road}=routes[route]||routes.a406;
  const [destinations]=sectors[route]||sectors.a406;
  const london=route==='a406';
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=2048;
  const c=canvas.getContext('2d');
  for(let i=0;i<16;i++){
    // Keep text at a 4:1 aspect ratio in the texture so mipmaps preserve
    // letter strokes even when the gantry is still a long way off.
    c.save();c.translate(i%2*512,256*Math.floor(i/2));c.scale(.5,i===15?1:.5);
    c.fillStyle='#173047';c.fillRect(0,0,1024,256);
    c.fillStyle=i>=VMS?'#101215':london?'#006340':'#00469d';c.fillRect(3,3,1018,250);
    c.strokeStyle='#ecf6ff';c.lineWidth=6;
    c.textAlign='center';c.fillStyle='#f7fcff';
    if(i===15) {
      // Textured cladding shared between the two renderers.
      const r=random(3109);
      c.fillStyle='#676567';c.fillRect(0,0,1024,256);
      for(let j=0;j<8;j++){
        c.fillStyle='#aaa598';c.fillRect(0,32*j,1024,3);
        for(let k=0;k<10;k++){
          c.fillStyle=r()<.12?'#e4bb7d':r()<.5?'#263342':'#414959';
          c.fillRect(k*102+12,j*32+6,80,20);
          c.fillStyle='#81848a';c.fillRect(k*102+52,j*32+6,3,20);
        }
      }
    } else if(i===FINISH || i===FINAL) {
      c.font='bold italic 120px Arial';c.fillText(i===FINISH?'FINISH':'500 m',512,168);
      for(let x of [0,832])for(let j=0;j<3;j++)for(let k=0;k<4;k++)
        if((j+k)%2===0)c.fillRect(x+j*64,k*64,64,64);
    } else if(i===VMS) {
      c.font='bold 68px monospace';c.fillStyle='#ffb34c';
      c.fillText('SPRAY   AHEAD',512,112);c.fillText('KEEP  YOUR  DISTANCE',512,202);
    } else if(i===MARK) {
      c.font='bold 90px Arial';c.fillText(road,512,110,295);
      c.fillText(london?'E':route==='m25'?'A':'W',512,213);
    } else {
      c.strokeRect(13,13,998,230);
      c.font='bold 89px Arial';c.fillText(destinations[i%destinations.length],512,107,928);
      c.fillStyle=london?'#ffd64b':'#fff';
      c.font='bold 81px Arial';c.fillText(route==='m25'&&i===0?'A282  (M25)':road,512,208);
      c.lineWidth=15;
      for(let x of [128,896]){
        c.beginPath();c.moveTo(x,131);c.lineTo(x,214);
        c.moveTo(x-39,171);c.lineTo(x,214);c.lineTo(x+39,171);c.stroke();
      }
    }
    c.restore();
  }
  return canvas;
}

function lamp(m,z) {
  const x=7;
  m.box(x,0,z,.17,11,.17,0x667077);
  for(const dir of [-1,1]) {
    const a=x+dir*2.5;
    m.quad([x,10.77,z],[a,11.45,z],[a,11.3,z],[x,10.62,z],0x4b5157);
    m.box(a,11.21,z,.99,.23,.33,0x44484c);
    m.slab(a,11.2,z,.82,.29,0xffe6b0);
  }
}
function bridge(m,z,left) {
  m.box(7,5.65,z,52,1.47,9,0x646765);
  m.box(7,5.6,z,52,.35,9.05,0x303438);
  m.box(7,7.06,z,52,.31,9.15,0x93928c);
  for(let x of [left-2,7,25]){
    m.box(x,-.2,z,1.25,5.9,7.98,0x67685f);
    m.box(x,4.8,z,2.22,.98,8.05,0x565752);
  }
  for(let x=-18;x<33;x+=1.86)m.panel(x,7.2,z-4.39,.083,1.22,0x40484c);
  for(let h of [7.6,8.32])m.box(7,h,z-4.43,52,.077,.09,0x434e57);
}
function gantry(m,z,i,edge) {
  for(let x of [Math.min(-9.3,edge-.7),7]) {
    m.box(x,0,z,.47,7.7,.57,0x878e94);
    m.box(x,0,z,1.11,1.05,1.03,0x5c6063);
  }
  for(let y of [6.22,7.32])m.box((Math.min(-9.3,edge-.7)+7)/2,y,z,7.5-Math.min(-9.3,edge-.7),.31,.87,0x484d53);
  for(let x=-9;x<7;x+=.92)m.box(x,6.45,z,.094,.91,.43,0x515b63);
  m.panel(0,5.65,z-.48,11.36,2.84,white,2,signUV(i));
  for(let x of [-3.57,0,3.57])m.box(x,8.5,z-.47,.5,.085,.26,0x222325);
}

function rails(m,x,z,s,end=x) {
  const pt=(y,dx,j)=>[x+dx*s+(end-x)*j/10,y,z+j];
  const profile=[[.34,0],[.41,.061],[.48,.062],[.57,.003],[.64,.064],[.7,.065],[.76,0]];
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    m.quad(pt(...a,0),pt(...b,0),pt(...b,10),pt(...a,10),
      [0,0x43494e,0x666b70,0x939aa1,0x353c40,0x6f797d,0xa9b3ba][i]);
  }
  for(let j of [0,5])m.box(x-.13*s,0,z+j,.16,.7,.145,0x4c5658);
}
export const chunkLength=120;
// Anchor the stays to the curved deck but keep each cable straight in
// world space. Counteract the common road curve where a chunk splits it.
function crossing(m,start) {
  const bend=()=>0, hill=()=>0;
  for(const s of [-1,1]){
    const x=s<0?-12.8:7.6;
    for(let z=0;z<120;z+=10) {
      m.slab(x+s*61,-54,z+5,125,10,0x546c7d);
      m.slab(x,-.02,z+5,2.1,10,0x73787c);
      for(const h of [0,.91,1.24])
        m.quad([x,h,z],[x,h+.13,z],[x,h+.13,z+10],[x,h,z+10],0x9aa4aa);
      m.panel(x,0,z,.18,1.3,0x535f69);
    }
    for(const tower of [1235,1685]) {
      const z=tower-start;
      if(z>=0&&z<120){
        m.box(x,-1,z,3.55,68,4.1,0xb4b8b6);
        m.box(x-.85*s,0,z,1.16,66,4.3,0x898e8e);
        m.box(x,67,z,.56,.74,.78,0xff492c);
        if(s===1)for(const h of [18,62])m.box(-2.6,h,z,20.4,2.4,3.7,0xa7b0af);
      }
      for(const dir of [-1,1])for(let j=0;j<12;j++){
        const end=z+dir*(49+j*14),from=Math.max(0,Math.min(z,end)),to=Math.min(120,Math.max(z,end));
        if(from>=to)continue;
        const cable=(u,fn,base,height)=>base+fn(start+end)
          +(height+fn(tower)-fn(start+end))*(end-u)/(end-z)-fn(start+u);
        const a=cable(from,bend,x,0),b=cable(to,bend,x,0);
        const h=cable(from,hill,1.1,29+2.98*j),k=cable(to,hill,1.1,29+2.98*j);
        m.quad([a,h,from],[b,k,to],[b,k+.27,to],[a,h+.27,from],0xd9dad1);
        m.quad([a-.14,h,from],[a+.14,h,from],[b+.14,k,to],[b-.14,k,to],0x949da0);
      }
    }
  }
}
function screenWall(m,s,col,left) {
  const x=s<0?left-.78:23.38;
  for(let z=0;z<120;z+=6){
    for(let j=0;j<4;j++){
      const h=j*.95;
      m.quad([x,h,z],[x,h+.96,z],[x,h+.96,z+6],[x,h,z+6],tint(col,.87+.075*j));
    }
    m.panel(x,0,z,.18,3.89,0x8e9899);
    m.quad([x,3.81,z],[x,3.96,z],[x,3.96,z+6],[x,3.81,z+6],0xa1aaad);
  }
}
function rural(m,s,z) {
  // A lattice transmission tower on the moor.
  const x=7+s*46;
  for(let j=0;j<6;j++){
    const y=j*5,w=4-.53*j;
    for(const a of [-1,1]){
      const b=x+a*w,c=x+a*(w-.53);
      m.quad([b,y,z],[c,y+5,z],[c+.29,y+5,z],[b+.29,y,z],0x464b50);
      m.quad([b,y,z],[2*x-c,y+5,z],[2*x-c,y+5.24,z],[b,y+.24,z],0x54595c);
    }
    if(j>=3)m.panel(x,y,z,17-j,.53,0x454c51);
  }
  m.panel(x,30,z,1,2,0x41464e);
}
function chequer(m,z) {
  for(let row=0;row<3;row++)for(let k=0;k<18;k++)
    m.slab((k-8.5)*.6,.026,z+row*.6-.6,.6,.6,(k+row)%2?0xeff0e8:0x15191d);
}

// Building centres, dimensions and rotation are derived from the OSM
// footprint's minimum-area rectangle. Unmapped heights and facade materials
// are estimates. Clip out geometries that intersect the playable carriageway.
function house(m,obj,start,rand,edge) {
  const [s,x,w0,d0,H,deg]=obj, angle=deg*Math.PI/180;
  const c=Math.cos(angle),t=Math.sin(angle);
  const w=Math.min(w0,87),d=Math.min(d0,87),h=Math.min(H,96);
  const limit=x<0?-edge+1.2:24.4;
  if(Math.abs(x)<limit+2)return;
  const f=Math.min(1,2*(Math.abs(x)-limit)/(w*Math.abs(c)+d*Math.abs(t)+.001));
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
    [x+(a*w*c-b*d*t)*.5*f,s-start+(a*w*t+b*d*c)*.5*f]);
  const at=(i,y)=>[corners[i][0],y,corners[i][1]];
  const col=[0x986151,0x837468,0x746455,0x996556,0xafa699,0x7f838a,0x69696b][Math.floor(rand()*7)];
  for(let j=0;j<4;j++){
    const k=(j+1)%4;
    m.quad(at(j,h),at(k,h),at(k,-1),at(j,-1),tint(col,j%2?.71:.98));
    const length=(j%2?d:w)*f;
    if(h>=5.5&&length>5){
      const [u,v,a,b]=signUV(15);
      const dx=corners[k][0]-corners[j][0],dz=corners[k][1]-corners[j][1];
      const window=(q,y)=>[corners[j][0]+dx*q+dz*.002,y,corners[j][1]+dz*q-dx*.002];
      m.quad(window(.04,h-.56),window(.96,h-.56),window(.96,1),window(.04,1),white,2,
        [u,v,u+(a-u)*Math.min(1,length/31),v+(b-v)*Math.min(1,h/25)]);
    }
  }
  if(h<=9.5&&w<28&&d<28){
    const apex=(i,j)=>[(corners[i][0]+corners[j][0])*.5,h+2,(corners[i][1]+corners[j][1])*.5];
    const l=apex(0,1),r=apex(3,2);
    m.quad(at(0,h),l,r,at(3,h),0x544447);m.quad(l,at(1,h),at(2,h),r,0x42363a);
    m.quad(at(0,h),l,l,at(1,h),col);m.quad(at(3,h),r,r,at(2,h),col);
  }else m.quad(at(0,h),at(1,h),at(2,h),at(3,h),0x6d7076);
}
function underpass(m,lo,hi,edge){
  for(let z=lo;z<hi;z+=6){
    const end=Math.min(hi,z+6),mid=(z+end)/2,len=end-z;
    m.box((edge+6.7)*.5,5.9,mid,6.8-edge,.7,len,0x363533);
    for(const x of [edge,6.5]){
      m.box(x,0,mid,.37,6,len,0x565558);
      m.box(x,1,mid,.41,3.5,len,0x94908a);
      m.box(x,2.3,mid,.43,.28,len,0x946a32);
      m.box(x,4.89,mid,.63,.13,len*.56,0xffebbe);
    }
    m.box(0,5.78,mid,1.2,.12,len*.47,0xffdeb0);
  }
}
function range(list,start,end,fn){
  let a=0,b=list.length;
  while(a<b){
    const m=(a+b)>>1;
    if(list[m][0]<start)a=m+1;else b=m;
  }
  for(let i=a;i<list.length&&list[i][0]<end;i++)fn(list[i]);
}

export function scenery(i,route='a406') {
  const r=random(i*15743+363), m=new Mesh(),floor=new Mesh();
  const start=i*chunkLength,end=start+chunkLength,data=book[route];
  const finish=data.length, [cities,stages]=sectors[route];
  const urban=route==='a406',ring=route==='m25',west=route==='m62';
  const water=ring&&start>=0&&start<2907;
  const moor=west&&start>=87500&&start<112000;
  const bank=(z,dir)=>urban?.18:(moor?3.6:1)*(1.62+1.17*Math.cos((start+z)/65+dir));
  const features=[];
  const left=z=>2.37-widthAt(route,start+z)*3.65;
  const sign=(z,index)=>{gantry(m,z,index,left(z));features.push({z,sign:index})};
  const houses=[];
  range(data.houses,start,end,h=>houses.push(h));
  const busy=houses.length>2;
  const covered=z=>tunnelAt(route,start+z);
  for(let z=0;z<120;z+=5) {
    const l=left(z),l2=left(z+5);
    floor.quad([l,0,z],[22.6,0,z],[22.6,0,z+5],[l2,0,z+5],white,3);
    if(!water)for(const s of [-1,1]){
      const point=(d,h,t)=>[(s<0?left(t):22.6)+s*d,h,t];
      const h=bank(z,s),next=bank(z+5,s);
      floor.quad(point(0,0,z),point(10,h,z),point(10,next,z+5),point(0,0,z+5),white,4);
      floor.quad(point(10,h,z),point(90,h-1,z),point(90,next-1,z+5),point(10,next,z+5),white,4);
    }
    m.quad([6.5,0,z],[6.83,.88,z],[6.83,.88,z+5],[6.5,0,z+5],0x686a69);
    m.quad([6.83,.88,z],[7.16,.88,z],[7.16,.88,z+5],[6.83,.88,z+5],0xa4a4a0);
    if(z%10===0){
      rails(m,l,z,1,left(z+10));rails(m,22.58,z,-1);
      m.panel(6.67,.43,z,.08,.12,0xffcc55);m.panel(l+.11,.48,z,.1,.17,0xef5636);
    }
    if(!water&&!covered(z))for(const s of [-1,1]){
      if((busy&&r()<.79)||(moor&&r()<.8))continue;
      const plant=(dist,j,w,h,type,dim)=>{
        let v=type<3?0:.5,u=(type%3)/3;
        const base=bank(j,s)*Math.min(1,dist/10);
        const uv=[u+.001,v+.002,u+1/3-.002,v+[.494,.494,.494,.465,.473,.42][type]];
        if(r()<.5)[uv[0],uv[2]]=[uv[2],uv[0]];
        m.panel((s<0?left(j):22.6)+s*dist,base-h*.07,j,w,h,grey(dim),1,uv);
      };
      const j=z+r()*5;
      if(r()>.24){
        const height=5+12*r();
        plant(10+22*r(),j,height*(.74+r()*.48),height,[0,2,1,4,4,0][Math.floor(6*r())],135+r()*98);
      }
      if(r()>.31)plant(4+6*r(),j,4+r()*5,1.85+r()*2.4,r()<.28?3:5,138+r()*88);
    }
    if(z%40===0&&!covered(z+13)&&(urban||water||busy||ring)){
      lamp(m,z+13);features.push({z:z+13,lamp:true});
    }
  }
  if(finish>=start&&finish<end)sign(finish-start,FINISH);
  if(finish-500>=start&&finish-500<end)sign(finish-start-500,FINAL);
  const stage=stages.filter(k=>start>=1000*k).length;
  const approaching=data.jct.some(([d])=>d-450>=start&&d-450<end);
  if(start>=0&&start<finish-615&&!covered(46)&&(start===0||approaching||i%16===0))sign(46,stage);
  if(!water)for(const at of data.over){
    if(at<start||at>=end||covered(at-start))continue;
    bridge(m,at-start,left(at-start));features.push({z:at-start-4,bridge:true});
  }
  if(i%4===0&&!covered(87)&&!water){
    const x=left(87)-.8;
    m.box(x,0,87,.12,2.3,.11,0x959996);
    const [u,v,a,b]=signUV(MARK);
    m.panel(x,1,86.91,.85,1.05,white,2,[u+.17,v,a-.17,b]);
  }
  const detail=m.data.length;
  if(water)crossing(m,start);
  else{
    for(const h of houses)house(m,h,start,r,left(h[0]-start));
    for(const s of [-1,1]){
      if(data.screens.some(([a,b,dir])=>b>start&&a<end&&s===dir))
        screenWall(m,s,urban?0x70655b:0x586665,left(60));
    }
    for(const [a,b] of data.tunnels)if(a<end&&b>start)
      underpass(m,Math.max(0,a-start),Math.min(120,b-start),left(60));
    for(const [a,b,dir] of data.wires)if(a<end&&b>start)rural(m,dir,64);
  }
  if(finish>=start&&finish<end)chequer(m,finish-start);
  return {m,floor,features,detail,water};
}
