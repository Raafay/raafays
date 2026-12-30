import { dimensions } from './traffic.js?v=3';
import { routes, vehicleById } from './specs.js?v=3';

export const lane=3.65;
export const paints=['#344556','#dfdfd8','#7c858b','#a72021','#122136','#2461a0','#384246','#cac6bc','#20232a','#d2dbe2','#b08c38','#2b6254'];
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function random(seed){
  let state=seed>>>0;
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
}
export const miles=m=>(m/1609.344).toFixed(2);
const smooth=t=>t*t*(3-2*t);

export class Ride {
  constructor(seed=5,route='endless',vehicle='r7',manual=false){
    this.seed=seed;
    this.rand=random(seed);
    this.route=route;
    this.length=routes[route].length;
    this.spec=vehicleById(vehicle);
    this.manual=manual;
    this.x=this.vx=this.target=this.lean=this.distance=this.time=this.passes=this.near=0;
    this.crashes=0;this.finished=false;
    this.cooldown=this.highBeam=this.shiftDelay=this.seq=0;
    this.mph=this.peak=65;
    this.gear=this.spec.gears.findIndex(g=>g>this.mph)+1;
    this.stage=1;
    this.opposite=[];this.incoming=24;
    this.traffic=[];this.hit=null;
    this.addCar(-1,3,23,1);
    this.addCar(1,0,33,4);
    this.addCar(0,1,76,3);
    this.addCar(1,2,119,8);
    this.next=166;
    this.populate();
  }
  get ms(){return Math.round(this.time*1000)+this.crashes*10000}
  get rpm(){return Math.round(Math.max(1050,this.mph/this.spec.gears[this.gear-1]*this.spec.red))}
  get trafficSpeed(){return this.route==='a406'?16.2:21.2}
  get difficulty(){return 1-Math.exp(-this.distance/2350)}
  addCar(n,kind,z,paint) {
    this.traffic.push({id:++this.seq,x:n*lane,z,n,kind,paint,passed:false,change:0,signal:0,phase:this.rand()*6.28});
  }
  populate(){
    const r=this.rand;
    while(this.next<525) {
      const d=1-Math.exp(-(this.distance+this.next)/2450);
      // Groups grow denser with distance but leave a steering window at top speed.
      const topClosing=Math.max(15,this.spec.top*.44704-this.trafficSpeed);
      const gap=Math.max(36,topClosing*(.76+.14*(1-d))+13)+r()*15;
      const n=Math.floor(3*r())-1;
      const pair=r()<.42+.37*d;
      const other=n===0?(r()<.5?-1:1):r()<.52?0:-n;
      for(const j of pair?[n,other]:[n]) {
        const k=r(),kind=j===-1&&k<.26?4:j!==1&&k<.4?3:Math.floor(r()*3);
        this.addCar(j,kind,this.next+(j===n?0:r()*3),kind>2?(r()<.6?1:2):Math.floor(r()*paints.length));
        if(!pair&&this.distance>260&&r()<.45+.4*d)this.traffic.at(-1).change=j===0?(r()<.5?-1:1):-j;
      }
      this.next+=gap;
    }
    while(this.incoming<470){
      const n=Math.floor(3*r());
      this.opposite.push({x:10.35+n*lane,z:this.incoming,kind:n===2&&r()<.39?4:Math.floor(r()*4),paint:Math.floor(r()*10),opposite:true});
      this.incoming+=18+40*r();
    }
  }
  steer(target){this.target=clamp(target,-lane-.37,lane+.37)}
  shift(dir){
    const g=this.gear+dir;
    if(this.shiftDelay>0||g<1||g>this.spec.gears.length||this.mph>this.spec.gears[g-1])return false;
    this.gear=g;this.shiftDelay=.135;return true;
  }
  requestLeft(flash=false){
    if(flash)this.highBeam=.46;
    if(this.cooldown>0)return 'cooldown';
    this.cooldown=1.35;
    const target=this.traffic.find(c=>!c.passed&&c.z>0&&c.z<135&&Math.abs(c.x-this.x)<1.68);
    if(!target)return 'empty';
    const n=Math.round(target.x/lane);
    if(n<=-1)return 'left';
    if(this.traffic.some(c=>c!==target && Math.abs(c.z-target.z)<19 &&
      (Math.abs(c.x-(n-1)*lane)<2.5 || c.n+c.change===n-1)))return 'blocked';
    if(target.yielding)return 'moving';
    target.yielding={time:this.time,x:target.x,lane:n-1};
    target.change=0;
    target.signal=-1;
    return 'moving';
  }
  recover(){
    if(!this.hit||!this.length)return;
    this.crashes++;
    this.hit=null;this.lean=this.x=this.vx=this.target=0;
    this.mph=0;this.gear=1;this.shiftDelay=this.cooldown=this.highBeam=0;
    this.traffic=this.traffic.filter(c=>c.z>56);
    this.populate();
  }
  step(h,braking=false,pass=()=>{}){
    if(this.hit||this.finished)return;
    this.time+=h;
    this.shiftDelay=Math.max(0,this.shiftDelay-h);
    this.cooldown=Math.max(0,this.cooldown-h);
    this.highBeam=Math.max(0,this.highBeam-h);
    const s=this.spec,d=this.difficulty;
    if(!this.manual) {
      if(this.gear<s.gears.length&&this.rpm>s.red*.975)this.shift(1);
      else if(this.gear>1&&this.mph<s.gears[this.gear-2]*.78)this.shift(-1);
    }
    // Throttle stays open for one-finger driving. Manual gears have a hard limiter.
    const limiter=s.gears[this.gear-1];
    const acceleration=s.accel*(1-.72*(this.mph/s.top)**2)*(this.rpm<s.red*.38?.6:1);
    const brakeFloor=Math.min(limiter,65+Math.min(61,(s.top-65)*.65)*d);
    const want=braking?Math.min(this.mph,brakeFloor):limiter;
    this.mph+=clamp(want-this.mph,-26*h,this.shiftDelay?0:acceleration*h);
    this.peak=Math.max(this.peak,this.mph);
    const ds=Math.min(h*this.mph*.44704,this.length?this.length-this.distance:Infinity);
    const closing=Math.max(0,ds-h*Math.min(this.trafficSpeed,this.mph*.44704*.76));
    this.distance+=ds;
    this.stage=1+Math.floor(this.distance/805);
    const k=(s.bike?13:11.5)+1.2*d;
    const delta=this.x-this.target,a=this.vx+k*delta,decay=Math.exp(-k*h);
    this.x=this.target+(delta+h*a)*decay;
    this.vx=(this.vx-k*a*h)*decay;
    this.lean+=(clamp(this.vx/15,-1,1)-this.lean)*(1-Math.exp(-14*h));
    this.next-=closing;this.incoming-=ds+h*27;
    for(const c of this.opposite)c.z-=ds+h*27;
    for(const c of this.traffic) {
      c.z-=closing;
      const [w,,length]=dimensions[c.kind];
      const back=c.z-length/2,front=c.z+length/2;
      if(c.yielding) {
        const a=c.yielding,elapsed=this.time-a.time,t=clamp((elapsed-.12)/.81,0,1);
        c.x=a.x+(a.lane*lane-a.x)*smooth(t);
        if(t===1){c.signal=0;c.n=a.lane;c.yielding=null}
      }else if(c.change){
        const t=back/Math.max(12,this.mph*.44704-this.trafficSpeed);
        c.progress=Math.max(c.progress||0,clamp((2.42-t)/1.25,0,1));
        c.x=lane*(c.n+c.change*smooth(c.progress));
        c.signal=t<3.25&&c.progress<1?c.change:0;
      }else{
        // Different lateral positions make riding the lane stripes risky.
        c.x=c.n*lane+(.06+.32*d)*Math.sin(this.time*.83+c.phase);
      }
      const margin=Math.abs(c.x-this.x)-(w+s.body)*.5+.04;
      if(back<(s.bike?1.09:2.12)&&front>-(s.bike?.86:1.96)&&margin<0){this.hit=c;return}
      if(front<-(s.bike?.86:1.96)&&!c.passed){
        c.passed=true;this.passes++;
        if(margin<.43)this.near++;
        pass(Math.sign(c.x-this.x),margin);
      }
    }
    while(this.traffic.length&&this.traffic[0].z< -15)this.traffic.shift();
    while(this.opposite.length&&this.opposite[0].z< -15)this.opposite.shift();
    if(this.length&&this.distance>=this.length)this.finished=true;
    this.populate();
  }
}
