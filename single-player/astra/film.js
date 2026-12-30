import { drawVehicle,vehicleSize } from './garage3d.js?v=4';
import { laneCount } from './track.js?v=4';
import { clamp, random, lane } from './ride.js?v=4';
import { dimensions } from './traffic.js?v=4';

const copy=c=>({...c});
export class Film {
  constructor(canvas) {
    this.ctx=canvas.getContext('2d');
    this.frames=[];
    const rng=random(117);
    this.particles=Array.from({length:136},()=>[rng()-.5,rng(),rng(),rng()]);
  }
  reset(){
    this.frames.length=0;
    this.stop();
    if(this.url)URL.revokeObjectURL(this.url);
    this.url=null;this.take=null;
  }
  remember(r) {
    if(!r.hit&&this.frames.length&&r.time-this.frames.at(-1).time<.033)return;
    const {distance,time,lean,x,mph,spec,route,rpm}=r;
    this.frames.push({distance,time,lean,x,mph,spec,route,rpm,hit:r.hit?.id,
      traffic:r.traffic.map(copy),opposite:r.opposite.map(copy)});
    while(time-this.frames[0].time>1.83)this.frames.shift();
  }
  // Interpolate the last two seconds of the actual ride, including yielding cars.
  sample(t) {
    const last=this.frames.at(-1);
    if(t>=0)return last;
    const time=last.time+t,i=this.frames.findIndex(f=>f.time>=time);
    if(i<1)return this.frames[0];
    const a=this.frames[i-1],b=this.frames[i],k=(time-a.time)/(b.time-a.time);
    const mix=(x,y)=>x+(y-x)*k;
    return {...a,time,x:mix(a.x,b.x),distance:mix(a.distance,b.distance),lean:mix(a.lean,b.lean),
      traffic:a.traffic.map(c=>{const d=b.traffic.find(o=>o.id===c.id);
        return d?{...c,x:mix(c.x,d.x),z:mix(c.z,d.z)}:c})};
  }
  // Chase camera, used for live driving and multi-angle accident playback.
  draw(world,s,plate,t=null) {
    const c=this.ctx,{width:w,height:h}=c.canvas;
    const replay=t!==null,age=Math.max(0,t),slow=Math.min(1.46,age*.61);
    const victim=s.traffic.find(v=>v.id===s.hit);
    const sign=victim?Math.sign(s.x-victim.x)||1:0;
    const slide=1-Math.exp(-slow*2.8);
    const v=s.mph*.44704,advance=v*(1-Math.exp(-2.3*slow))*.435;
    const damage=clamp(age*3.8,0,1),shake=damage*Math.exp(-age*4);
    const horizon=.32+.06*shake*Math.sin(t*34);
    const f=Math.max(.68*h,.64*w);
    const [body]=vehicleSize(s.spec.id);
    const back=Math.max(6.8,f*2.2/(.36*w),f*2.1/(.26*h))*(1+.22*slide);
    const ratio=f/back;
    const x=clamp(s.x+sign*slide*1.83,Math.min(s.x,(2-laneCount(s.route,s.distance))*lane-.65),4.6);
    const cam=x-clamp(s.lean*.29-sign*slide*.7,-w*.12/ratio,w*.12/ratio);
    const pos=.712+.027*shake*Math.cos(t*57);
    const eye=(pos-horizon)*h/ratio;
    const offset=back-advance;
    const cars=s.traffic.filter(v=>v.z>-dimensions[v.kind][2]*.45 || v===victim)
      .map(car=>({...car,z:car.z+offset+slow*(s.route==='a406'?16:21)+(car===victim?advance*.58:0),
        x:car.x-(car===victim?sign*slide*.58:0)}));
    world.render({...s,time:s.time+slow,x:cam,distance:s.distance-offset,lean:0,
      camera:{eye,f,horizon,roll:s.lean*.038+shake*.115*Math.sin(t*39)},
      traffic:cars,opposite:s.opposite.map(car=>({...car,z:car.z+offset-slow*27}))});
    if(replay)c.drawImage(world.canvas,0,0,w,h);
    else c.clearRect(0,0,w,h);
    const yaw=s.lean*.16+sign*slide*(s.spec.bike?2.6:1.46);
    const px=w/2+(x-cam)*ratio,py=h*pos;
    const roll=s.spec.bike?s.lean*.47+sign*slide*1.42:sign*shake*.24;
    const pitch=clamp(Math.atan(eye/back)*.76,.09,.42);
    drawVehicle(c,s.spec.id,{x:px,y:py,width:ratio*body,yaw,pitch,roll,
      rider:true,damage,plate,spin:(s.distance+advance)/.33});
    if(!replay)return;
    if(age>0){
      c.save();c.translate(px,py);c.scale(ratio,ratio);
      for(const [dx,b,d,p] of this.particles){
        const a=slow-p*.23;
        if(a<0)continue;
        const X=dx*(1+a*11)-sign*slide*.86;
        if(d<.28) {
          const R=.25+a*(.65+p);
          const Y=-b*.72-a*.75;
          const fog=c.createRadialGradient(X,Y,0,X,Y,R);
          fog.addColorStop(0,'rgba(179,191,200,'+Math.max(0,.24-a*.125)+')');
          fog.addColorStop(1,'rgba(110,122,139,0)');
          c.fillStyle=fog;c.fillRect(X-R,Y-R,R*2,R*2);
        }else{
          const Y=Math.min(0,-.43-a*(5*b-4.9*a));
          c.globalAlpha=Math.max(0,1-a*.88);
          c.strokeStyle=d<.51?'#131820':p<.54?'#ff9f24':'#fff7be';
          c.lineWidth=d<.51?.073:.025;
          c.beginPath();c.moveTo(X,Y);c.lineTo(X+dx*.4,Y+b*.15);c.stroke();
          c.globalAlpha=1;
        }
      }
      c.restore();
    }
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#01061199');shade.addColorStop(.22,'#0000');
    shade.addColorStop(.74,'#0000');shade.addColorStop(1,'#010611c9');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    const unit=Math.min(w*.042,h*.045);
    c.fillStyle='#ffda35';c.font='bold '+unit+'px Arial';
    c.fillText(s.route.toUpperCase()+'   /   REPLAY',unit,h*.12);
    c.fillStyle='white';c.fillText(s.spec.short+'    '+Math.round(s.mph)+' MPH'+(age?' AT IMPACT':''),unit,h*.91);
    c.fillStyle='#ffda35';c.fillRect(0,h-unit*.22,w*clamp((t+1.83)/4.23,0,1),unit*.22);
  }
  record(sound,ready) {
    const canvas=this.ctx.canvas;
    if(!canvas.captureStream||!window.MediaRecorder)return;
    const take=this.take={};
    try{
      const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4','video/webm']
        .find(m=>MediaRecorder.isTypeSupported(m));
      if(!type)return;
      const stream=take.stream=canvas.captureStream(30);
      if(sound.output&&sound.ctx.createMediaStreamDestination&&!sound.muted){
        take.audio=sound.ctx.createMediaStreamDestination();
        sound.output.connect(take.audio);
        stream.addTrack(take.audio.stream.getAudioTracks()[0]);
        take.disconnect=()=>sound.output.disconnect(take.audio);
      }
      const recorder=take.recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5500000});
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
      recorder.onstop=()=>{
        if(this.take!==take||!chunks.length)return;
        this.url=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType||type}));
        ready(this.url,type.includes('mp4')?'mp4':'webm');
      };
      recorder.start();
    }catch{this.stop()}
  }
  stop(){
    const t=this.take;
    if(!t||t.stopped)return;
    t.stopped=true;
    if(t.recorder?.state==='recording')t.recorder.stop();
    t.stream?.getTracks().forEach(track=>track.stop());t.disconnect?.();
  }
}
