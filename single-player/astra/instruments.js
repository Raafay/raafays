import { clamp, random } from './ride.js?v=3';

export class Cockpit {
  constructor() {
    this.bike=document.getElementById('bike');
    this.ctx=document.getElementById('dash').getContext('2d');
    this.rain=document.getElementById('spray').getContext('2d');
    this.rand=random(825);
    this.drops=Array.from({length:29},()=>this.drop());
    const tmp=document.createElement('canvas');
    tmp.width=tmp.height=64;
    const c=tmp.getContext('2d'),g=c.createRadialGradient(32,22,2,32,32,32);
    for(const [p,col] of [[0,'#202d4160'],[.42,'#25354542'],[.6,'#d8e4f633'],[.8,'#eaf3fc90'],[1,'#ffffff00']])g.addColorStop(p,col);
    c.fillStyle=g;c.fillRect(0,0,64,64);c.fillStyle='#ffffffb0';
    c.beginPath();c.ellipse(21,15,7,3,-.6,0,Math.PI*2);c.fill();
    this.sprite=tmp;
  }
  drop(){const r=this.rand;return {x:r(),y:r()*.79,size:3+15*r()**3,a:.3+r()*.55,age:r()*.9,life:1.05+4*r()}}
  resize() {
    this.rain.canvas.width=innerWidth;this.rain.canvas.height=innerHeight;
  }
  paint(ride,dt,riding) {
    const t=ride.time,lean=ride.lean*(ride.spec.bike?1:.32);
    const {rpm,gear}=ride;
    const speed=Math.floor(ride.mph);
    const key=riding?[speed,gear,Math.floor(rpm/400)].join('-'):'park';
    if(key!==this.speed) {
      this.speed=key;
      const c=this.ctx;
      c.fillStyle='#091521';c.fillRect(0,0,388,166);
      for(let i=0;i<30;i++){
        c.fillStyle=i>Math.floor((riding?rpm:1600)*29/ride.spec.red)?'#263447':i>24?'#ff4838':i>21?'#ffcf29':'#93dafc';
        c.fillRect(15+i*12,12,9,14);
      }
      c.textAlign='left';c.fillStyle='#75aac6';c.font='bold 20px Arial';
      c.fillText('GEAR',17,55);
      c.fillStyle=riding?'#ffdc49':'#66ffbf';c.font='bold 77px Arial';
      c.fillText(riding?gear:'N',18,133);
      c.fillStyle='#eef5ff';c.font='italic 900 110px Arial';c.textAlign='right';
      c.fillText(riding?speed:0,286,131);c.fillStyle='#a9ccdd';c.font='bold 27px Arial';c.fillText('MPH',368,129);
      c.fillStyle='#507486';c.fillRect(19,148,350,2);
    }
    this.bike.style.transform='translate('+(-50-lean*3.4)+'%,'+(riding?Math.sin(t*32)*.18+Math.sin(t*12)*.3:0)+'%) rotate('+(lean*5.4)+'deg)';
    const c=this.rain,W=c.canvas.width,H=c.canvas.height;
    c.clearRect(0,0,W,H);
    if(!riding)return;
    for(let i=0;i<this.drops.length;i++) {
      let p=this.drops[i];
      p.age+=dt;
      if(p.age>=p.life){p=this.drops[i]=this.drop();p.age=0}
      const dx=p.x-.5,dy=p.y-.43;
      p.x+=(dx*.09-lean*.12)*dt;p.y+=(dy*.11-.012)*dt;
      c.globalAlpha=clamp((Math.abs(dx)+Math.abs(dy))*.96,.04,.62)*p.a*Math.min(1,p.age*5,(p.life-p.age)*2);
      c.drawImage(this.sprite,p.x*W,p.y*H,p.size,p.size*1.09);
    }
  }
}