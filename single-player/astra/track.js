import { book } from './roadbook.js?v=4';
export { book };

// Local east/north axes of each surveyed segment on the WGS84 ellipsoid.
// Use double precision here. Send only camera-relative metres to the GPU.
const rad=Math.PI/180, cache=new Map();
function build(id){
  const r=book[id], raw=r.delta, knots=[], pts=[];
  let lon=0,lat=0,x=0,y=0,d=0;
  const lon0=raw[0]*1e-6, lat0=raw[1]*1e-6;
  for(let i=0;i<raw.length;i+=2){
    const a=raw[i]*1e-6,b=raw[i+1]*1e-6;
    if(i){
      const phi=(lat+b*.5)*rad, q=1-.00669437999014*Math.sin(phi)**2;
      const E=rad*a*6378137*Math.cos(phi)/Math.sqrt(q),N=rad*b*6335439.327/q**1.5;
      d+=Math.hypot(E,N);
    }
    lon+=a;lat+=b;
    // Project each point from the same geographic origin. Integrating
    // eastward steps at changing latitudes would leave a gap at Dartford.
    const phi=lat*rad,q=1-.00669437999014*Math.sin(phi)**2;
    x=(lon-lon0)*rad*6378137*Math.cos(phi)/Math.sqrt(q);
    const mid=(lat+lat0)*rad*.5;
    y=(lat-lat0)*rad*6335439.327/(1-.00669437999014*Math.sin(mid)**2)**1.5;
    if(!knots.length||knots.at(-1).s<d)knots.push({x,y,s:d,lon,lat});
  }
  for(const k of knots)k.s*=r.length/d;
  const count=Math.ceil(r.length/2)+1;
  const east=new Float64Array(count),north=new Float64Array(count);
  // Resample every two metres. A short filter rounds off digitisation corners.
  for(let i=0,j=1;i<count;i++){
    while(j+1<knots.length&&knots[j].s<i*2)j++;
    const a=knots[j-1],b=knots[j],t=(i*2-a.s)/(b.s-a.s);
    east[i]=a.x+t*(b.x-a.x);north[i]=a.y+t*(b.y-a.y);
  }
  for(const data of [east,north]){
    for(let pass=0;pass<4;pass++){
      let prev=data[0];
      for(let i=1;i<count-1;i++){
        const here=data[i];data[i]=.25*(prev+2*here+data[i+1]);prev=here;
      }
    }
  }
  const at=(a,f)=>{
    const i=Math.min(a.length-2,Math.max(0,Math.floor(f)));
    return a[i]+(f-i)*(a[i+1]-a[i]);
  };
  function coord(s){
    return [at(east,s*.5),at(north,s*.5),at(r.elev,s/50)*.1];
  }
  const locations=[.0,.25,.5,.75,1].map(q=>{
    const k=knots.find(e=>e.s>=r.length*q-.01)||knots.at(-1);
    return k.lat.toFixed(6)+','+k.lon.toFixed(6);
  });
  const link='https://www.google.com/maps/dir/?api=1&origin='+locations[0]+'&destination='+locations[4]+
    '&travelmode=driving&waypoints='+locations.slice(1,-1).join('%7C');
  const eastings=knots.map(p=>p.x),northings=knots.map(p=>p.y);
  const xmin=Math.min(...eastings),xmax=Math.max(...eastings),ymin=Math.min(...northings),ymax=Math.max(...northings);
  const zoom=.84/Math.max(xmax-xmin,ymax-ymin);
  const map=(x,y)=>[.5+(x-(xmin+xmax)/2)*zoom,.5-(y-(ymin+ymax)/2)*zoom];
  for(const k of knots)pts.push([...map(k.x,k.y),k.s]);
  return {coord,map,pts,link};
}
export function track(id){
  if(!cache.has(id))cache.set(id,build(id));
  return cache.get(id);
}
export function drawMap(c,id,pos=0){
  const {pts,coord,map}=track(id),w=c.canvas.width,h=c.canvas.height;
  c.clearRect(0,0,w,h);
  c.lineCap='round';c.lineJoin='round';
  function line(col,size,end){
    c.beginPath();
    for(const [x,y,s] of pts){if(s>end)break;c.lineTo(w*x,h*y)}
    c.lineWidth=size*w;c.strokeStyle=col;c.stroke();
  }
  line('#05111c',.064,Infinity);line('#edf6ff',.031,Infinity);
  if(pos>0)line('#ffda35',.036,pos);
  const [x,y]=map(...coord(pos));
  c.lineWidth=.018*w;c.fillStyle='#ffda35';c.strokeStyle='#151924';
  c.beginPath();c.arc(w*x,h*y,.055*w,0,Math.PI*2);c.fill();c.stroke();
}
export function section(id,d){
  const data=book[id],s=data.sections||[];
  let j=0;
  while(j+1<s.length&&s[j+1][0]<=d)j++;
  const road=s[j], junction=(data.jct||[]).find(p=>p[0]>d&&p[1]);
  if(id==='m25'&&d<2907)return 'A282 · QEII Bridge';
  if(id==='a406')return road?.[2]||'North Circular';
  return [road?.[1]||id.toUpperCase(),junction?'J'+junction[1]:''].filter(Boolean).join(' · ');
}
const frameData=new Float32Array(512*4);
export function viewOf(id,d){
  const {coord}=track(id);
  const [cx,cy,ch]=coord(d),[ax,ay,ah]=coord(d-8),[bx,by,bh]=coord(d+8);
  const len=Math.hypot(bx-ax,by-ay)||16,ex=(bx-ax)/len,ny=(by-ay)/len,slope=(bh-ah)/16;
  const lanes=book[id].lanes;let j=0;
  for(let i=0;i<512;i++){
    const z=i-28;
    const [x,y,h]=coord(d+z);
    const lateral=(x-cx)*ny-(y-cy)*ex, depth=(x-cx)*ex+(y-cy)*ny;
    // Do not project the far side of a hairpin behind the camera.
    frameData[i*4]=lateral;
    frameData[i*4+1]=h-ch-slope*z;
    frameData[i*4+2]=depth;
    while(j+1<lanes.length&&d+z>=lanes[j+1][0])j++;
    frameData[i*4+3]=Math.max(2,lanes[j][1]);
  }
  return {data:frameData,bearing:Math.atan2(ex,ny),slope};
}

// Lanes are measured from the reservation, so a new outside lane never
// displaces the inside running line. Very short bottlenecks retain a passing lane.
export function laneCount(id,s){
  const a=book[id].lanes;
  let lo=0,hi=a.length;
  while(hi>lo+1){
    const mid=(lo+hi)>>1;
    if(a[mid][0]>s)hi=mid;else lo=mid;
  }
  return Math.max(2,a[lo][1]);
}
export function widthAt(id,s){
  // Smooth the appearance and disappearance of the outer road markings.
  return (laneCount(id,s-24)+laneCount(id,s-12)+laneCount(id,s)+laneCount(id,s+12)+laneCount(id,s+24))/5;
}
export function tunnelAt(id,s){
  return book[id].tunnels.some(([a,b])=>s>a&&s<b);
}
