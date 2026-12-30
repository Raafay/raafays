import { dimensions } from './traffic.js';

export const lane = 3.65;
export const paints = ['#344556','#dfdfd8','#7c858b','#a72021','#122136','#2461a0','#384246','#cac6bc','#20232a','#d2dbe2'];
export const clamp = (n, min, max) => Math.max(min,Math.min(max,n));
export function random(seed) {
  let state = seed >>> 0;
  return () => ((state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296);
}
export const miles = m => (m/1609.344).toFixed(2);
export const badge = m => ['Rookie','Rider','Pacer','Expert','Ace','Legend'][[500,1609.344,4800,9656,19312].filter(k=>m>=k).length];
const smooth = t => t*t*(3-2*t);

export class Ride {
  constructor(seed=5) {
    this.rand=random(seed);
    this.x=this.vx=this.target=this.lean=this.distance=this.time=this.passes=this.near=0;
    this.mph=this.peak=65;
    this.traffic=[];
    this.opposite=[];
    this.hit=null;
    this.stage=1;
    this.addCar(-1,3,23,1);
    this.addCar(1,0,33,4);
    this.addCar(0,1,66,3);
    this.addCar(1,2,123,8);
    this.next=184;
    this.incoming=24;
    this.populate();
  }
  addCar(n,kind,z,paint) {
    this.traffic.push({x:n*lane,z,n,kind,paint,passed:false,change:0,signal:0,phase:this.rand()*6.28});
  }
  populate() {
    // Leave one or two escape lanes in every group. A signalling car
    // changes lanes only on its own, with the neighbouring lane clear.
    const r=this.rand;
    while(this.next<480) {
      const d=1-Math.exp(-(this.distance+this.next)/4150);
      const gap=28+Math.floor(18*d)+r()*18;
      const n=Math.floor(3*r())-1;
      const pair=r()<.2+.56*d;
      const other=n===0?(r()<.5?-1:1):r()<.55?0:-n;
      for (const j of pair?[n,other]:[n]) {
        const k=r(), kind=j===-1&&k<.25?4:j!==1&&k<.36?3:Math.floor(r()*3);
        this.addCar(j,kind,this.next+(j===n?0:r()*5),kind>2?(r()<.65?1:2):Math.floor(r()*paints.length));
        if(!pair && this.distance>1150 && r()<.3+.3*d) {
          this.traffic.at(-1).change = j===0?(r()<.5?-1:1):-j;
        }
      }
      this.next+=gap+14;
    }
    while(this.incoming<470){
      const n=Math.floor(3*r());
      this.opposite.push({x:10.35+n*lane,z:this.incoming,kind:n===2&&r()<.39?4:Math.floor(r()*4),paint:Math.floor(r()*10),opposite:true});
      this.incoming+=18+40*r();
    }
  }
  steer(target) { this.target=clamp(target,-lane,lane); }
  step(h,braking=false,pass=()=>{}) {
    if(this.hit)return;
    this.time+=h;
    const level=1-Math.exp(-this.distance/4900);
    const cruise=65+32*(1-Math.exp(-this.time/5.6))+88*level;
    const want=braking?Math.max(65,cruise-32):cruise;
    this.mph+=clamp(want-this.mph,-21*h,10*h);
    this.peak=Math.max(this.peak,this.mph);
    const ds=h*this.mph*.44704, closing=ds-h*22;
    this.distance+=ds;
    this.stage=1+Math.floor(this.distance/805);
    const k=10.3+1.4*level;
    const delta=this.x-this.target, a=this.vx+k*delta, decay=Math.exp(-k*h);
    this.x=this.target+(delta+h*a)*decay;
    this.vx=(this.vx-k*a*h)*decay;
    this.lean+=(clamp(this.vx/13,-1,1)-this.lean)*(1-Math.exp(-13*h));
    this.next-=closing;
    this.incoming-=ds+h*27;
    for (const c of this.opposite) c.z-=ds+h*27;
    for (const c of this.traffic) {
      c.z-=closing;
      const [w,,length]=dimensions[c.kind];
      const back=c.z-length/2, front=c.z+length/2;
      if(c.change) {
        const t=back/(cruise*.44704-22);
        c.x=lane*(c.n+c.change*smooth(clamp((3.1-t)/1.55,0,1)));
        c.signal=t<4.3 && t>1.55 ? c.change : 0;
      }
      c.x+=c.change ? 0 : .00062 * Math.sin(this.time*.72+c.phase)*h*60;
      const margin=Math.abs(c.x-this.x)-w*.5-.33;
      if(back<1.22 && front>-.78 && margin<0) { this.hit=c;return; }
      if(front<-.78 && !c.passed){
        c.passed=true;this.passes++;if(margin<.54)this.near++;
        pass(Math.sign(c.x-this.x), margin);
      }
    }
    while(this.traffic.length && this.traffic[0].z< -13)this.traffic.shift();
    while(this.opposite.length && this.opposite[0].z< -13)this.opposite.shift();
    this.populate();
  }
}
export function drive(mph) {
  const limits=[52,77,101,128,157,186];
  const i=Math.max(0,limits.findIndex(m=>mph<m));
  return {gear:i+1,rpm:Math.round(12500*mph/limits[i])};
}
