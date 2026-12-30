// Speeds in mph, lengths in metres. Closed-course interpretations of the roads.
export const routes={
  endless:{label:'M62',name:'Endless',description:'Pennines · Longest distance',length:0},
  a406:{label:'A406',name:'North Circular',description:'Chiswick to North Woolwich',length:41360},
  m25:{label:'M25',name:'London Orbital',description:'Dartford · Full clockwise lap',length:188293},
  m62:{label:'M62',name:'Trans-Pennine',description:'North Cave to Liverpool',length:172200}
};
export const fleet=[
  {id:'r7',name:'Yamaha R7',short:'R7',desc:'689 cc parallel twin',level:1,bike:true,top:139,red:10000,accel:9,gears:[51,71,92,111,126,139],body:.72},
  {id:'golf',name:'Volkswagen Golf R',short:'Golf R',desc:'Black Edition · 2.0 turbo four',level:1,top:168,red:6700,accel:10,gears:[37,62,85,111,133,154,168],body:1.79},
  {id:'rs3',name:'Audi RS 3 Sportback',short:'RS 3',desc:'Performance edition · 2.5 turbo five',level:2,top:186.4,red:7100,accel:12,gears:[39,64,89,115,145,171,186.4],body:1.85},
  {id:'bmw',name:'BMW S 1000 RR',short:'S 1000 RR',desc:'999 cc inline four',level:3,bike:true,top:188.3,red:14600,accel:15,gears:[87,112,139,157,177,188.3],body:.75},
  {id:'812',name:'Ferrari 812 Superfast',short:'812',desc:'6.5 V12 · Novitec exhaust',level:4,top:211.3,red:8900,accel:15,gears:[53,81,109,136,166,190,211.3],body:1.97},
  {id:'agera',name:'Koenigsegg Agera RS',short:'Agera RS',desc:'5.0 twin-turbo V8 · Two-way record',level:5,top:277.87,red:8250,accel:16,gears:[64,96,137,171,210,245,277.87],body:2.05}
];
export const vehicleById=id=>fleet.find(v=>v.id===id)||fleet[0];
export const thresholds=[0,250,650,1400,3000];
export const levelOf=xp=>thresholds.filter(t=>xp>=t).length;
export const earned=r=>Math.floor(r.distance/10)+r.passes*4+r.near*6+(r.finished?300:0);
export function clock(ms,precise=false){
  const t=Math.floor(ms/1000);
  return [Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':')+(precise?'.'+String(Math.floor(ms%1000)).padStart(3,'0'):'');
}
export function plateNumber(value,date=new Date()){
  const m=String(value).trim().match(/^([A-HJ-PR-Y]{2})(\d{2}) ?([A-HJ-PR-Z]{3})$/i);
  if(!m)return null;
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(date);
  const n=+m[2],y=Number(day.slice(2,4)),month=Number(day.slice(5,7));
  if(!(n>=2&&n<=y-(month<3?1:0)||n>=51&&n<=50+y-(month<9?1:0)))return null;
  return (m[1]+m[2]+' '+m[3]).toUpperCase();
}
