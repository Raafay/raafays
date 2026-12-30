import {sheet} from './livery.js?v=4';
import {viewOf,tunnelAt} from './track.js?v=4';
import { Mesh, scenery, signAtlas, chunkLength } from './scenery.js?v=4';
import { paints, random } from './ride.js?v=4';
import { vehicle, dimensions, heads, tails } from './traffic.js?v=4';
import { vertex, fragment } from './shaders.js?v=4';

export class World {
  constructor(canvas,{sky,trees,photos}) {
    const gl=this.gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL unavailable');
    this.canvas=canvas;
    this.chunks=new Map();
    this.models=new Map();
    const prog=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const sh=gl.createShader(kind);
      gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    this.u={};
    for(const key of ['camera','resolution','view','model','bend'])this.u[key]=gl.getUniformLocation(prog,key);
    const flat=new Mesh();
    flat.panel(0,-1,0,2,2,0xffffff,9);
    this.sky=this.upload(flat);
    const r=random(72);
    const noise=new Uint8Array(256*256*4);
    for(let i=0;i<noise.length;i++)noise[i]=Math.floor(r()*256);
    const T=gl.TEXTURE_2D;
    const images=[sky,trees,signAtlas(),null,noise];
    this.route='a406';
    ['sky','trees','signs','mirrorTex','noiseTex'].forEach((name,i)=>{
      gl.uniform1i(gl.getUniformLocation(prog,name),i);
      gl.activeTexture(gl.TEXTURE0+i);
      const texture=gl.createTexture();
      if(i===2)this.signTexture=texture;
      gl.bindTexture(T,texture);
      gl.texParameteri(T,gl.TEXTURE_WRAP_S,i===4?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(T,gl.TEXTURE_WRAP_T,i===4?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,i===3?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);
      if(i===3){
        this.reflection=texture;this.fb=gl.createFramebuffer();this.depth=gl.createRenderbuffer();
      } else {
        if(i===4)gl.texImage2D(T,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
        else gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
        gl.generateMipmap(T);
      }
    });
    this.photos=!!photos;
    gl.activeTexture(gl.TEXTURE6);
    gl.uniform1i(gl.getUniformLocation(prog,'fleetTex'),6);
    gl.bindTexture(T,gl.createTexture());
    gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet(photos));
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(T);
    gl.activeTexture(gl.TEXTURE5);
    gl.uniform1i(gl.getUniformLocation(prog,'pathTex'),5);
    this.routeTexture=gl.createTexture();
    gl.bindTexture(T,this.routeTexture);
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texImage2D(T,0,gl.RGBA32F,512,1,0,gl.RGBA,gl.FLOAT,null);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.effects=gl.createBuffer();
    gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);
  }
  upload(mesh,buffer=null) {
    const gl=this.gl,b=buffer||gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.data),buffer?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    return {buf:b,count:mesh.data.length/9};
  }
  model(car){
    const id=car.kind*paints.length+car.paint;
    if(!this.models.has(id)){
      const raw=vehicle(car.kind,paints[car.paint]),mesh=new Mesh();
      for(let i=0;i<raw.length;i+=6)mesh.data.push(raw[i],raw[i+1],raw[i+2],raw[i+3],raw[i+4],raw[i+5],0,0,0);
      if(this.photos&&car.kind<3){
        const [w,h,l]=dimensions[car.kind];
        mesh.panel(0,0,-l/2-.045,w*1.018,h,parseInt(paints[car.paint].slice(1),16),10,
          [(car.kind+.001)/3,0,(car.kind+.999)/3,1]);
      }
      this.models.set(id,this.upload(mesh));
    }
    return this.models.get(id);
  }
  draw(mesh,x,z,dir=1) {
    const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0);
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,36,12);
    gl.vertexAttribPointer(2,3,gl.FLOAT,false,36,24);
    gl.uniform4f(this.u.model,x,z,dir,0);
    gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }
  resize(w,h) {
    const gl=this.gl;
    this.rw=Math.max(128,Math.round(w*.39));this.rh=Math.max(128,Math.round(h*.39));
    gl.bindTexture(gl.TEXTURE_2D,this.reflection);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,this.rw,this.rh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.reflection,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,this.rw,this.rh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depth);
    this.w=w;this.h=h;
  }
  render(ride) {
    const {gl,u,canvas:{width:w,height:h}}=this;
    const d=ride.distance,t=ride.time;
    if(ride.route && this.route!==ride.route){
      this.route=ride.route;
      for(const c of this.chunks.values()){gl.deleteBuffer(c.floor.buf);gl.deleteBuffer(c.m.buf)}
      this.chunks.clear();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D,this.signTexture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,signAtlas(this.route));
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.activeTexture(gl.TEXTURE3);
    if(this.w!==w||this.h!==h)this.resize(w,h);
    const start=Math.floor((d-15)/chunkLength),end=Math.floor((d+452)/chunkLength);
    for(const [i,c] of this.chunks)if(i<start||i>end){
      gl.deleteBuffer(c.floor.buf);gl.deleteBuffer(c.m.buf);this.chunks.delete(i);
    }
    for(let i=start;i<=end;i++)if(!this.chunks.has(i)){
      const {m,floor}=scenery(i,this.route);
      this.chunks.set(i,{m:this.upload(m),floor:this.upload(floor)});
    }
    const cars=[],fx=new Mesh();
    for(const c of [...ride.traffic,...ride.opposite]){
      // Northbound vehicles travel through the Dartford tunnels.
      if(c.z< -9||c.z>420||(c.opposite && ride.route==='m25' && d+c.z<2907))continue;
      const [width,,length]=dimensions[c.kind],dir=c.opposite?-1:1;
      cars.push({x:c.x,z:c.z,dir,mesh:this.model(c)});
      if(c.z>180)continue;
      fx.slab(c.x,.024,c.z,width*1.56,length*1.24,0,5);
      const [sx,sy]=(c.opposite?heads:tails)[c.kind],back=c.z-length/2-.065;
      for(let side of [-1,1]){
        const flashing=c.signal===side && t%.72<.36;
        const size=flashing?1.67:c.opposite?1.22:1.08;
        fx.panel(c.x+sx*side,sy-size/2,back,size,size,flashing?0xffa11c:c.opposite?0xfff2cf:0xff1706,c.opposite?7:6);
        if(!c.opposite){
          fx.panel(c.x+side*sx,-.53,back-.53,1.7,1.75,0xffffff,8);
          fx.slab(c.x+side*sx,.029,back-1.44,.58,3.7,flashing?0xff850a:0xea1104,6);
        }
      }
    }
    const effects=this.upload(fx,this.effects);
    const f=ride.camera?.f||Math.max(.61*h,.575*w)*(1-Math.max(0,ride.mph-65)*.00061);
    const roll=ride.camera?.roll??(ride.lean*.205+Math.sin(d/175)*.012);
    const bounce=t?Math.sin(t*17)*.004+Math.cos(t*26)*.0015:0;
    gl.uniform4f(u.view,2*f/w,2*f/h,ride.camera?1-2*ride.camera.horizon:.135+bounce,roll);
    const pose=viewOf(this.route,d);
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,this.routeTexture);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,512,1,gl.RGBA,gl.FLOAT,pose.data);
    gl.activeTexture(gl.TEXTURE3);
    gl.uniform4f(u.bend,0,Math.sin(pose.bearing),tunnelAt(this.route,d)?1:0,pose.slope);
    // A separate framebuffer keeps moving reflections in step with the scene.
    for(const mirror of [true,false]){
      gl.bindTexture(gl.TEXTURE_2D,mirror?null:this.reflection);
      gl.bindFramebuffer(gl.FRAMEBUFFER,mirror?this.fb:null);
      const W=mirror?this.rw:w,H=mirror?this.rh:h;
      gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(u.resolution,W,H);
      gl.uniform4f(u.camera,ride.x+ride.lean*.13,ride.camera?.eye??(1.49-Math.abs(ride.lean)*.095),d,mirror?-1:1);
      this.draw(this.sky,0,0);
      if(!mirror)for(const [i,chunk] of this.chunks)this.draw(chunk.floor,0,i*chunkLength-d);
      for(const [i,chunk] of this.chunks)if(!mirror||i*chunkLength-d<270)this.draw(chunk.m,0,i*chunkLength-d);
      for(const c of cars)if(!mirror||c.z<200)this.draw(c.mesh,c.x,c.z,c.dir);
      gl.enable(gl.BLEND);gl.depthMask(false);
      this.draw(effects,0,0);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
  }
}
