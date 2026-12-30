// Three photographic materials from Wikimedia Commons. Source credits,
// authors and the respective CC licences are included in photos/credits.json.
// Sample them only inside the car outlines and cover source registrations.
const crops=[[96,82,749,584],[137,66,655,585],[132,98,699,590]];
const plates=[[.358,.389,.307,.086],[.334,.754,.362,.099],[.351,.636,.300,.080]];
const contours=[
 [[.02,.78],[.005,.66],[.006,.48],[.03,.39],[.062,.34],[.103,.26],[.15,.102],[.192,.032],[.245,.012],[.5,0]],
 [[.037,.79],[.012,.71],[0,.5],[.02,.40],[.092,.26],[.132,.095],[.183,.032],[.256,.019],[.5,0]],
 [[.017,.81],[0,.68],[.027,.49],[.052,.33],[.095,.28],[.147,.067],[.187,.022],[.5,0]]
];
const N=512;
export function sheet(images){
  const a=document.createElement('canvas');a.width=N*3;a.height=N;
  const c=a.getContext('2d');
  if(!images)return a;
  for(let i=0;i<3;i++){
    const outline=contours[i];
    c.save();c.translate(i*N,0);c.scale(N,N);
    c.fillStyle='#10131a';
    for(const x of [.022,.854])c.fillRect(x,.65,.124,.34);
    c.beginPath();
    for(const [x,y] of outline)c.lineTo(x,y);
    for(const [x,y] of outline.slice().reverse())c.lineTo(1-x,y);
    c.lineTo(.91,.86);c.lineTo(.09,.86);c.closePath();c.clip();
    c.drawImage(images[i],...crops[i],0,0,1,1);
    const [x,y,w,h]=plates[i];
    c.fillStyle='#10151e';c.fillRect(x-.021,y-.014,w+.042,h+.032);
    c.fillStyle='#fbd336';c.fillRect(x-.005,y-.005,w+.01,h+.01);
    c.fillStyle='#121824';c.textAlign='center';c.font='bold 35px Arial';
    c.scale(1/N,1/N);
    c.fillText(['RUSH','ASTRA','M62'][i],N*(x+w/2),N*(y+h*.76),N*w*.92);
    c.restore();
  }
  return a;
}
// Match the body colour on the side panels while preserving light sources.
export function rearMaterial(atlas,kind,colour){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const c=canvas.getContext('2d');
  c.drawImage(atlas,kind*N,0,N,N,0,0,384,384);
  c.globalCompositeOperation='source-atop';
  c.globalAlpha=.16;c.fillStyle=colour;c.fillRect(0,0,384,384);
  return canvas;
}
