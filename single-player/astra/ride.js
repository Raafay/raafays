import { dimensions } from './traffic.js?v=4';
import { routes, vehicleById } from './specs.js?v=4';
import { book, laneCount } from './track.js?v=4';

export const lane=3.65;
export const paints=['#344556','#dfdfd8','#7c858b','#a72021','#122136','#2461a0','#384246','#cac6bc','#20232a','#d2dbe2','#b08c38','#2b6254'];
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function random(seed){
  let state=seed>>>0;
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
}
export const miles=m=>(m/1609.344).toFixed(2);
const smooth=t=>t*t*(3-2*t);

// Extra lanes are on the left. The rightmost two always stay in place.
// Check actual lane boundaries so even a brief narrowing counts.
function narrowest(route, from, to) {
  let count=laneCount(route,from);
  for(const [s,width] of book[route].lanes) {
    if(s>to||count===2)break;
    if(s>from)count=Math.min(count,Math.max(2,width));
  }
  return count;
}

// A traffic vehicle advances at most 76% of the player's movement.
// Reserve enough lanes until its front has passed even under hard braking.
function throughLanes(route,s,z) {
  return narrowest(route,s-32,s+(z+22)*.76/.24+95);
}

export class Ride {
  constructor(seed=5,route='a406',vehicle='r7',manual=false){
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
    if(throughLanes(route,23,23)>2)this.addCar(-1,3,23,1);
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
      const gap=Math.max(36,topClosing*(.76+.22*(1-d))+13)+r()*15+16*(1-d);
      const s=this.distance+this.next;
      const available=narrowest(this.route,s-32,s+95);
      const capacity=throughLanes(this.route,s,this.next);
      const extra=capacity>=3&&r()<.42+.37*d ? (capacity>=4&&r()<.44*d?2:1) : 0;
      // Only the lead car uses the two permanent lanes. Additional cars
      // can merge together, retaining separation and one accessible gap.
      const main=extra||capacity===2 ? Math.floor(r()*2) : 1-Math.floor(r()*capacity);
      const slots=[main];
      for(let i=1;i<=extra;i++)slots.push(-i);
      for(const [i,n] of slots.entries()) {
        const k=r(),kind=n<=0&&k<.19?4:n!==1&&k<.4?3:Math.floor(r()*3);
        this.addCar(n,kind,this.next+(i?r()*3:0),kind>2?(r()<.6?1:2):Math.floor(r()*paints.length));
        const car=this.traffic.at(-1);
        if(!extra&&this.distance>260&&r()<.45+.4*d) {
          car.change=n===1?-1:n===2-capacity?1:r()<.5?-1:1;
        }
        // Follow an extra lane until its taper. The same offset applies
        // to all outer cars in the group, so they cannot merge into one another.
        if(i&&available>capacity) {
          car.moves=[];
          let width=available;
          for(const [at,lanes] of book[this.route].lanes) {
            if(at<=s+95||lanes>=width)continue;
            const next=Math.max(capacity,lanes);
            car.moves.push([at,width-next]);
            width=next;
            if(width===capacity)break;
          }
          car.x=(n-(available-capacity))*lane;
        }
      }
      this.next+=gap;
    }
    while(this.incoming<470){
      const n=Math.floor(3*r());
      this.opposite.push({x:10.35+n*lane,z:this.incoming,kind:n===2&&r()<.39?4:Math.floor(r()*4),paint:Math.floor(r()*10),opposite:true});
      this.incoming+=18+40*r();
    }
  }
  // Ease back towards the open carriageway before a lane ends. Delay use
  // of a new lane until its painted taper has opened behind the rider.
  get leftLimit(){
    const ahead=this.mph*.44704*.57+25;
    return (2-narrowest(this.route,this.distance-24,this.distance+ahead))*lane-.37;
  }
  steer(target){this.target=clamp(target,this.leftLimit,lane+.37)}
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
    const s=this.distance+target.z;
    if(n<=2-laneCount(this.route,s))return 'left';
    if(target.moves||n<=2-throughLanes(this.route,s,target.z))return 'blocked';
    if(this.traffic.some(c=>c!==target && Math.abs(c.z-target.z)<19 &&
      (Math.abs(c.x-(n-1)*lane)<2.5 || c.n+c.change===n-1)))return 'blocked';
    if(target.yielding)return 'moving';
    target.yielding={time:this.time,x:target.x,lane:n-1};
    target.change=0;
    target.signal=-1;
    return 'moving';
  }
  recover(){
    if(!this.hit)return;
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
    const ds=Math.min(h*this.mph*.44704,this.length-this.distance);
    const closing=Math.max(0,ds-h*Math.min(this.trafficSpeed,this.mph*.44704*.76));
    this.distance+=ds;
    this.stage=1+Math.floor(this.distance/805);
    const k=(s.bike?13:11.5)+1.2*d;
    this.target=Math.max(this.target,this.leftLimit);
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
      if(c.moves) {
        const position=this.distance+c.z;
        let offset=0;
        for(const [end,drop] of c.moves)offset+=drop*smooth(clamp((end-position-32)/60,0,1));
        c.x=(c.n-offset)*lane;
        c.signal=offset>0&&c.moves.some(([end])=>position>end-115&&position<end-32)?1:0;
        if(offset===0)c.moves=null;
      }else if(c.yielding) {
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
    if(this.distance>=this.length)this.finished=true;
    this.populate();
  }
}
