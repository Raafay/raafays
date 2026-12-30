import { random } from './ride.js';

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
const destinations=['Manchester','Rochdale','Oldham','The NORTH WEST','Liverpool','Warrington'];
export function signAtlas() {
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=2048;
  const c=canvas.getContext('2d');
  for(let i=0;i<8;i++){
    c.save();c.translate(0,256*i);
    c.fillStyle='#173047';c.fillRect(0,0,1024,256);
    c.fillStyle=i===7?'#101215':'#00469d';c.fillRect(3,3,1018,250);
    c.strokeStyle='#ecf6ff';c.lineWidth=6;
    c.textAlign='center';c.fillStyle='#f7fcff';
    if(i===7) {
      c.font='bold 68px monospace';c.fillStyle='#ffb34c';
      c.fillText('SPRAY   AHEAD',512,112);c.fillText('KEEP  YOUR  DISTANCE',512,202);
    } else if(i===6) {
      c.font='bold 90px Arial';c.fillText('M62',512,110);c.fillText('W',512,213);
    } else {
      c.strokeRect(13,13,998,230);
      c.font='bold 89px Arial';c.fillText(destinations[i],512,107,928);
      c.font='bold 81px Arial'; c.fillText('M62',512,208);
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
function bridge(m,z) {
  m.box(7,5.65,z,52,1.47,9,0x646765);
  m.box(7,5.6,z,52,.35,9.05,0x303438);
  m.box(7,7.06,z,52,.31,9.15,0x93928c);
  for(let x of [-11,7,25]){
    m.box(x,-.2,z,1.25,5.9,7.98,0x67685f);
    m.box(x,4.8,z,2.22,.98,8.05,0x565752);
  }
  for(let x=-18;x<33;x+=1.86)m.panel(x,7.2,z-4.39,.083,1.22,0x40484c);
  for(let h of [7.6,8.32])m.box(7,h,z-4.43,52,.077,.09,0x434e57);
}
function gantry(m,z,i) {
  for(let x of [-9.3,7]) {
    m.box(x,0,z,.47,7.7,.57,0x878e94);
    m.box(x,0,z,1.11,1.05,1.03,0x5c6063);
  }
  for(let y of [6.22,7.32])m.box(-1.15,y,z,16.8,.31,.87,0x484d53);
  for(let x=-9;x<7;x+=.92)m.box(x,6.45,z,.094,.91,.43,0x515b63);
  m.panel(0,5.65,z-.48,11.36,2.84,white,2,[0,i/8,1,(i+1)/8]);
  for(let x of [-3.57,0,3.57])m.box(x,8.5,z-.47,.5,.085,.26,0x222325);
}

function rails(m,x,z,s) {
  const pt=(y,dx,j)=>[x+dx*s,y,z+j];
  const profile=[[.34,0],[.41,.061],[.48,.062],[.57,.003],[.64,.064],[.7,.065],[.76,0]];
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    m.quad(pt(...a,0),pt(...b,0),pt(...b,10),pt(...a,10),
      [0,0x43494e,0x666b70,0x939aa1,0x353c40,0x6f797d,0xa9b3ba][i]);
  }
  for(let j of [0,5])m.box(x-.13*s,0,z+j,.16,.7,.145,0x4c5658);
}
export const chunkLength=120;
export function scenery(i) {
  const r=random(i*15743+363), m=new Mesh(), floor=new Mesh();
  const section=((i%12)+12)%12;
  const bank=(z,dir)=>1.62+1.17*Math.cos((i*chunkLength+z)/65+dir);
  const start=i*chunkLength;
  for(let z=0;z<120;z+=5) {
    floor.quad([-8.6,0,z],[22.6,0,z],[22.6,0,z+5],[-8.6,0,z+5],white,3);
    for(let s of [-1,1]) {
      const point=(d,h,t)=>[7+s*(15.6+d),h,t];
      const h=bank(z,s),end=bank(z+5,s);
      floor.quad(point(0,0,z),point(10,h,z),point(10,end,z+5),point(0,0,z+5),white,4);
      floor.quad(point(10,h,z),point(90,h-1,z),point(90,end-1,z+5),point(10,end,z+5),white,4);
    }
    // Recessed concrete central reservation
    m.quad([6.5,0,z],[6.83,.88,z],[6.83,.88,z+5],[6.5,0,z+5],0x686a69);
    m.quad([6.83,.88,z],[7.16,.88,z],[7.16,.88,z+5],[6.83,.88,z+5],0xa4a4a0);
    if(z%10===0) {
      rails(m,-8.58,z,1);rails(m,22.58,z,-1);
      m.panel(6.67,.43,z,.08,.12,0xffcc55);
      m.panel(-8.47,.48,z,.1,.17,0xef5636);
    }
    for(const s of [-1,1]){
      const plant=(dist,j,w,h,type,dim)=>{
        let v=type<3?0:.5, u=(type%3)/3;
        const base=bank(j,s)*Math.min(1,dist/10);
        const uv=[u+.001,v+.002,u+1/3-.002,v+[.494,.494,.494,.465,.473,.42][type]];
        if(r()<.5)[uv[0],uv[2]]=[uv[2],uv[0]];
        m.panel(7+s*(15.6+dist),base-h*.07,j,w,h,grey(dim),1,uv);
      };
      const j=z+r()*5;
      if((section!==3 && section!==4 && section!==9) || r()<.16) {
        const height=5+12*r();
        plant(10+22*r(),j,height*(.74+r()*.48),height,[0,2,1,4,4,0][Math.floor(6*r())],135+r()*98);
      }
      if(r()>.31)plant(4+6*r(),j,4+r()*5,1.85+r()*2.4,r()<.28?3:5,138+r()*88);
      if(r()<.26)plant(7+9*r(),z,6+3*r(),5+4*r(),r()<.6?4:2,190+r()*38);
    }
    if(z%40===0 && (section<3||section>7))lamp(m,z+13);
  }
  if(section===0||section===6)gantry(m,section===0?46:85,Math.floor(Math.abs(i)/6)%6);
  if(section===3 || section===8)bridge(m,50);
  if(section===10)gantry(m,96,7);
  if(section===4 || section===9){
    for(let z=4;z<119;z+=8){
      const x=-6.71+.4*Math.sin(z*.04);
      m.box(x,.01,z,.41,.06,.39,0x353137);
      for(let j=0;j<3;j++){
        const y=.07+j*.215,w=.161-j*.043;
        m.quad([x-w,y,z],[x+w,y,z],[x+w-.043,y+.215,z],[x-w+.043,y+.215,z],j===1?0xedeedc:0xf05318);
      }
    }
  }
  if(i%2===0) {
    m.box(-9.4,0,87,.12,2.3,.11,0x959996);
    m.panel(-9.4,1,86.91,.85,1.05,white,2,[.34,6/8,.66,7/8]);
  }
  return {m,floor};
}
