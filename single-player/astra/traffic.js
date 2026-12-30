// Metres, local +Z towards the bonnet. Light coordinates are half-spread and height.
export const dimensions = [[1.86,1.42,4.76],[1.78,1.48,4.18],[1.96,1.75,4.88],[2.04,2.56,5.70],[2.52,4.05,16.4]];
export const tails = [[.68,.88],[.64,.94],[.72,1.08],[.91,1.10],[1.01,.68]];
export const heads = [[.69,.70],[.64,.70],[.72,.87],[.78,.88],[.95,.81]];

// Each vertex carries its own baked light. Narrow bands pick up the horizon and sky.
export function vehicle(kind, paint) {
  const mesh = [], sides = [-1, 1];
  const [width, H, length] = dimensions[kind], W = width/2, L = length/2;
  const [tx, ty] = tails[kind], [hx, hy] = heads[kind];
  const suv = kind === 2, truck = kind === 4, van = kind === 3, saloon = kind === 0;
  const rgb = n => [n >> 16 & 255, n >> 8 & 255, n & 255].map(x => x/255);
  const base = rgb(parseInt(paint.slice(1), 16));
  const tint = (k, spec = 0) => base.map((v,i) => Math.min(1, v*k + spec*[.76,.89,1][i]));
  const dark = tint(.34,.035), shadow = tint(.51,.032), deep = tint(.66,.048);
  const body = tint(.81,.042), gloss = tint(.8,.17), edge = tint(.65,.4), sky = tint(.5,.56);
  const black = rgb(0x090b0f), rubber = rgb(0x13171d), trim = rgb(0x28303a), alloy = rgb(0x7f8992);
  const silver = rgb(0xc7d2d9), glass = rgb(0x111c23), horizon = rgb(0x344756), cloud = rgb(0x778c99);
  const lens = rgb(0x5f050c), red = rgb(0xed0910), led = rgb(0xff4629), bulb = rgb(0xf8fcff);
  const amber = rgb(0xffaf1a), plateYellow = rgb(0xf6c43e);
  const p = (x,y,z,c) => [x,y,z,...c];
  function tri(a,b,c) { mesh.push(...a,...b,...c); }
  function quad(a,b,c,d) { tri(a,b,c); tri(c,d,a); }
  function strip(a,b) {
    for (let i = 1; i < a.length; i++) quad(a[i-1], a[i], b[i], b[i-1]);
  }
  function face(x0,x1,y0,y1,z,lo,hi=lo) {
    quad(p(x0,y0,z,lo),p(x1,y0,z,lo),p(x1,y1,z,hi),p(x0,y1,z,hi));
  }
  function flank(x,y0,y1,z0,z1,lo,hi=lo) {
    quad(p(x,y0,z0,lo),p(x,y0,z1,lo),p(x,y1,z1,hi),p(x,y1,z0,hi));
  }
  function deck(x0,x1,y,z0,z1,c) {
    quad(p(x0,y,z0,c),p(x1,y,z0,c),p(x1,y,z1,c),p(x0,y,z1,c));
  }
  function block(x0,x1,y0,y1,z0,z1,lo,hi=lo,cap=hi) {
    for (const x of [x0,x1]) flank(x,y0,y1,z0,z1,lo,hi);
    for (const z of [z0,z1]) face(x0,x1,y0,y1,z,lo,hi);
    deck(x0,x1,y1,z0,z1,cap);
  }

  function registration(sign,y,x=0) {
    const z = sign*L;
    face(x-.278,x+.278,y-.068,y+.068,z+sign*.023,black);
    face(x-.26,x+.26,y-.056,y+.056,z+sign*.026,sign < 0 ? plateYellow : silver);
    // Broken strokes give the impression of a UK registration without a legible number.
    const bg = sign < 0 ? plateYellow : silver;
    for (let i=0; i<7; i++) {
      const a = x-.226+i*.061+(i>3?.028:0);
      const glyph = (kind+Math.round(16*base[i%3])+i*3)%7;
      face(a,a+(glyph===2?.021:.039),y-.037,y+.037,z+sign*.029,rubber);
      if (glyph!==2) {
        const notch = glyph%2===0 ? .043 : .028;
        face(a+.011,a+notch,y+.006,y+.026,z+sign*.031,bg);
        face(a+(glyph===3?-.002:.011),a+(glyph<3?.028:.042),y-.026,y-.006,z+sign*.031,bg);
      }
    }
  }

  function wheel(s,z,r) {
    const x = s*(W-(truck?.012:.016)), inner = x-s*r*.67, n = truck ? 8 : 12;
    const arc = (i,k,dx,col) => p(x+s*dx,r+r*k*Math.cos(i*2*Math.PI/n),z+r*k*Math.sin(i*2*Math.PI/n),col);
    for (let i=0; i<n; i++) {
      const a = arc(i,1,0,rubber), b = arc(i+1,1,0,rubber);
      quad(a,b,arc(i+1,1,(inner-x)*s,black),arc(i,1,(inner-x)*s,black));
      tri(a,b,p(x,r,z,black));
      tri(arc(i,.62,.004,alloy),arc(i+1,.62,.004,alloy),p(x+s*.004,r,z,truck?trim:i%2?silver:black));
    }
    if (!truck) {
      flank(x+s*.008,r*.89,r*1.11,z-r*.11,z+r*.11,trim,alloy);
    }
  }

  function mirror(s,y,z) {
    const x = s*W, tip = x + s*.165;
    flank(x-s*.065,y-.115,y,z-.022,z+.048,black);
    block(x-s*.09,x+s*.06,y-.08,y-.042,z-.05,z+.04,black,trim);
    if (truck) {
      block(x-s*.002,tip,y-.27,y+.27,z-.04,z+.062,black,body,gloss);
      face(x+s*.017,tip-s*.014,y-.229,y+.229,z-.044,trim,cloud);
      return;
    }
    const shell = (d,k,lo,hi) => [
      p(x+s*(.075-k*.084),y-.047*k,z+d,lo),
      p(x+s*(.075-k*.099),y+.049*k,z+d,hi),
      p(x+s*(.075+k*.066),y+.063*k,z+d,hi),
      p(x+s*(.075+k*.096),y+.033*k,z+d,hi),
      p(x+s*(.075+k*.079),y-.056*k,z+d,lo)
    ];
    const rim=shell(-.041,1,rubber,gloss), front=shell(.032,.83,body,edge);
    const pane=shell(-.045,.79,trim,cloud);
    strip(rim,front);strip(rim,pane);
    for (const ring of [pane,front]) {
      quad(ring[0],ring[1],ring[2],ring[4]);tri(ring[2],ring[3],ring[4]);
    }
  }

  function headlamps() {
    const z = L+.009, w = truck?.21:van?.169:.19;
    for (const s of sides) {
      const lamp = (a,b,c,d,lo,hi) => quad(
        p(s*(hx-a),hy-b,z+c,lo),p(s*(hx+a),hy-b+d,z+c,lo),
        p(s*(hx+a),hy+b+d,z+c,hi),p(s*(hx-a),hy+b,z+c,hi));
      lamp(w,.076,0,.035,black,trim);
      lamp(w*.87,.046,.004,.035,alloy,bulb);
      lamp(w*.84,.023,.006,.034,bulb,bulb);
    }
  }

  function tailLamps() {
    for (const s of sides) {
      const z = -L-.009, w = Math.min(.218,W*.919-tx);
      const lamp = (a,b,c,d,lo,hi) => quad(
        p(s*(tx-a),ty-b,z-c,lo),p(s*(tx+a),ty-b+d,z-c,lo),
        p(s*(tx+a),ty+b+d,z-c,hi),p(s*(tx-a),ty+b,z-c,hi));
      const rise = saloon?.018:suv?.005:.032;
      lamp(w,.086,0,rise,black,lens);
      lamp(w*.94,.063,.004,rise,lens,red);
      lamp(w*.88,.02,.007,rise,red,led);
      face(s*(tx+w*.54),s*(tx+w*.86),ty-.043+rise,ty+.045+rise,z-.01,red,led);
      face(s*(tx-w*.78),s*(tx-w*.25),ty-.058,ty-.031,z-.01,alloy,silver);
      if (saloon || suv) {
        const left = suv ? .078 : tx-w-.092;
        face(s*left,s*(tx-w+.007),ty-.043,ty+.056,z-.003,black,lens);
        face(s*(left+.007),s*(tx-w+.008),ty-.004,ty+.019,z-.007,red,led);
      } else {
        face(s*(tx+w*.38),s*(tx+w*.91),ty+.064,ty+.173,z-.002,lens,red);
        face(s*(tx+w*.54),s*(tx+w*.86),ty+.055,ty+.153,z-.005,red,led);
      }
      const wrap = (x,d,h) => [p(s*x,ty-.052+h,d,lens),p(s*x,ty+.041+h,d,red)];
      strip(wrap(tx+w,z,rise),wrap(W,-L+.14,.012));
      strip(wrap(W,-L+.14,.012),wrap(W+.003,-L+.332,.03));
    }
  }

  function car() {
    const r = suv?.362:.324, bumper = suv?.235:.158;
    const axle = L*(saloon?.595:.642), back = ty+.139, nose = hy+.17;
    const q = r*1.133;
    const profile = [[-L,.93,bumper],[-L+.14,.995,bumper]];
    for (const z of [-axle,axle]) {
      for (const [u,v] of [[-1,0],[-.986,1.12],[-.86,1.6],[-.5,1.996],[0,2.13],[.5,1.996],[.86,1.6],[.986,1.12],[1,0]]) {
        profile.push([z+u*q,1,v?v*r:bumper]);
      }
    }
    profile.push([L-.14,.995,bumper],[L,.93,bumper]);
    const shoulder = z => back+(nose-back)*(z+L)/(2*L)+.053*(1-z*z/(L*L));
    for (const s of sides) {
      let prev;
      for (const [z,f,low] of profile) {
        const x = s*W*f, h = shoulder(z);
        const line = [
          p(x*.964,low,z,rubber),
          p(x*.988,low+.034,z,shadow),
          p(x,Math.max(low+.043,h*.69),z,deep),
          p(x,h*.875,z,body),
          p(x*.996,h*.916,z,gloss),
          p(x*.97,h*.96,z,edge),
          p(x*.85,h,z,gloss)
        ];
        if (prev) strip(prev,line);
        prev=line;
      }
      for (const z of [axle,-axle]) {
        flank(s*W*.86,bumper,r*2.17,z-q,z+q,black);
        wheel(s,z,r);
      }
      for (const z of [-axle*.58,.16]) {
        const y=shoulder(z)*.853;
        flank(s*(W+.004),y-.032,y,z,z+.164,dark,alloy);
      }
      flank(s*(W+.002),bumper+.06,shoulder(.032)*.874,.032,.042,dark);
      mirror(s,shoulder(.7)+.054,axle*.73);
    }
    // Join the upper flanks and the shallow crown of the bonnet.
    for (let i=1; i<profile.length; i++) {
      const cap = ([z,f]) => [p(-W*f*.85,shoulder(z),z,gloss),p(0,shoulder(z)+.015,z,sky),p(W*f*.85,shoulder(z),z,gloss)];
      strip(cap(profile[i-1]),cap(profile[i]));
    }

    // Greenhouse. The window edges are real sloping surfaces, including the tapered C-pillars.
    const rear = saloon ? -L+.41 : -L+.075;
    const roofRear = saloon ? -L*.374 : rear+(suv?.38:.328);
    const roofFront = L*(suv?.247:.185), front = L*.54;
    const top = W*(suv?.79:.714), sill = W*.909;
    const h0 = shoulder(rear)-.028, h1 = H-.044, h2 = shoulder(front)-.028;
    const glazing = (z,zt,h,ht) => {
      const line = (k,c,g) => {
        const w = sill+(top-sill)*k, y = h+(ht-h)*k, depth = z+(zt-z)*k;
        const border = z<0 ? .82 + .05*k : .916;
        const d = depth+(z>0?1:-1)*.027*(1-k);
        return [p(-w,y,depth,c),p(-w*(border+.023),y+.026,depth,c),p(-w*border,y+.03,depth,rubber),
          p(-w*border*.96,y+.032,depth,g),p(0,y+.044,d,g),p(w*border*.96,y+.032,depth,g),
          p(w*border,y+.03,depth,rubber),p(w*(border+.023),y+.026,depth,c),p(w,y,depth,c)];
      };
      const base = line(0,body,black), lower = line(.091,gloss,glass);
      const middle = line(.54,gloss,trim), upper = line(.91,edge,z<0 ? horizon : cloud), ridge = line(1,edge,trim);
      const band = line(.61,gloss,z<0 ? horizon : rgb(0x4f6271));
      strip(base,lower); strip(lower,middle); strip(middle,band);strip(band,upper); strip(upper,ridge);
    };
    glazing(rear,roofRear,h0,h1);
    glazing(front,roofFront,h2,h1);
    for (const s of sides) {
      const panels = [
        [rear,roofRear,body,gloss],[rear+(saloon?.452:.214),roofRear+.152,deep,body],
        [rear+(saloon?.48:.24),roofRear+.18,glass,horizon],[-.092,-.172,glass,horizon],
        [.048,-.053,glass,horizon],[front-.095,roofFront-.038,glass,horizon],[front,roofFront,body,edge]
      ];
      let prev;
      for (let i=0; i<panels.length; i++) {
        const [zb,zt,b,t] = panels[i], y = h0+(h2-h0)*(zb-rear)/(front-rear);
        const line = (b,t) => [p(s*sill,y,zb,gloss),p(s*(sill-.011),y+.035,zb,b),
          p(s*(top+.012),h1-.034,zt,t),p(s*top,h1,zt,edge)];
        const next = line(b,t);
        if (prev) strip(prev,next);
        prev = next;
        if (i===3) {
          const old = prev;
          prev = line(black,rubber);
          strip(prev,[old[0],p(s*(sill-.011),y+.035,zb+.138,black),p(s*(top+.012),h1-.034,zt+.119,rubber),old[3]]);
          prev = null;
        }
      }
      const sideCap = z => {
        const f = z<0 ? .87 : .916;
        return [p(0,H,z,sky),p(s*top*f*.96,H-.012,z,sky),p(s*top*f,H-.014,z,sky),
          p(s*top*(f+.023),H-.018,z,edge),p(s*top,h1,z,edge)];
      };
      strip(sideCap(roofRear),sideCap(roofFront));
    }
    // High stop light and spoiler lip.
    if (!saloon) block(-top,top,H-.046,H-.011,roofRear-.134,roofRear+.135,trim,gloss,sky);
    const lip = saloon ? roofRear-.124 : roofRear-.139;
    face(-.173,.173,H-.048,H-.027,lip,lens,red);
    if (saloon) block(-W*.81,W*.81,back-.019,back+.028,-L-.015,-L+.108,deep,gloss,edge);
    else {
      const y = h0+.103, z=rear+.029;
      quad(p(-.08,y-.011,z,black),p(.48,y+.007,z,black),p(.48,y+.023,z,trim),p(-.08,y+.012,z,trim));
    }

    const w = W*.93;
    const fascia = (z,rows) => {
      let last;
      for (const [y,f,c] of rows) {
        const row = [p(-w*f,y,z,c),p(w*f,y,z,c)];
        if (last) strip(last,row);
        last=row;
      }
    };
    fascia(-L,[[bumper,.964,rubber],[bumper+.115,.99,trim],[bumper+.145,.996,shadow],
      [ty-.335,1,body],[ty-.273,1,gloss],[ty-.246,1,deep],[ty-.115,1,body],
      [ty+.085,.978,gloss],[back,.905,edge]]);
    fascia(L,[[bumper,.964,black],[bumper+.117,.988,rubber],[hy-.245,1,deep],
      [hy-.12,1,gloss],[hy+.09,.98,body],[nose,.91,edge]]);
    // Front air intakes and the black surround below the boot lid.
    const recess=saloon?.387:.323;
    quad(p(-recess,ty-.25,-L-.005,deep),p(recess,ty-.25,-L-.005,deep),
      p(.29,ty-.085,-L-.005,dark),p(-.29,ty-.085,-L-.005,dark));
    const lipW = suv?.65:.47;
    face(-lipW,lipW,ty-.099,ty-.07,-L-.008,dark,suv?silver:gloss);
    face(-.047,.047,ty-.011,ty+.038,-L-.008,trim,silver);
    face(-.031,.031,ty-.007,ty+.026,-L-.011,trim,alloy);
    face(-w*.81,w*.81,bumper+.017,bumper+.071,-L-.004,black,rubber);
    face(-.435,.435,hy-.257,hy+.042,L+.004,black,rubber);
    for (const s of sides) {
      face(s*(w-.19),s*(w-.05),bumper+.181,bumper+.21,-L-.006,lens,red);
      face(s*(w-.239),s*(w-.091),bumper+.047,bumper+.105,-L-.007,alloy,trim);
      face(s*(w-.227),s*(w-.103),bumper+.058,bumper+.096,-L-.011,black);
      face(s*.48,s*(w-.057),hy-.338,hy-.182,L+.004,black,trim);
      face(s*.54,s*(w-.089),hy-.258,hy-.242,L+.01,alloy,silver);
      quad(p(s*(w-.248),ty-.077,-L-.007,dark),p(s*(w-.238),ty-.077,-L-.007,dark),
        p(s*(w-.312),ty-.27,-L-.007,dark),p(s*(w-.321),ty-.27,-L-.007,dark));
      face(s*.189,s*.31,ty-.029,ty-.014,-L-.008,alloy,silver);
      face(s*(w-.461),s*(w-.302),ty-.318,ty-.3,-L-.007,trim,alloy);
      if (suv) {
        block(s*top*.845,s*top*.914,H-.018,H+.014,roofRear+.057,roofFront-.073,trim,alloy,silver);
      }
    }
    headlamps(); tailLamps();
    registration(-1,ty-.168);
    registration(1,hy-.126);
  }

  // Flat-fronted British commercial vehicles. Both share a high driving position.
  function cab() {
    const y = truck ? 1.69 : 1.28, top = truck ? 3.09 : 2.17;
    const end = truck ? L-2.36 : -L+.086, w = W-.053;
    const z = L-(truck?.06:.622), zt = z-(truck?.17:.59), back = L-(truck?1.946:1.88);
    block(-w,w,truck?1.14:.47,y,end,L,deep,gloss,edge);
    block(-W+.03,W-.03,.301,truck?1.22:.51,truck?end:-L,L,rubber,trim);
    block(-w,w,y,top,end,back,body,gloss,edge);
    block(-w,w,top,H,end,zt,body,gloss,sky);
    quad(p(-w,y,z,trim),p(w,y,z,trim),p(w,top,zt,cloud),p(-w,top,zt,cloud));
    for (const s of sides) {
      const outside = s*w;
      quad(p(outside,y,z,glass),p(outside,top,zt,horizon),
        p(outside,top,back,horizon),p(outside,y,back,glass));
      flank(outside,y+.035,top,back,back+.058,rubber,trim);
      quad(p(outside,y,z,body),p(outside,top,zt,edge),
        p(s*(w-.091),top,zt+.008,gloss),p(s*(w-.091),y,z+.008,body));
      flank(outside+s*.006,y-.114,y-.078,back+.076,back+.296,black,trim);
      mirror(s,y+(truck?.388:.111),z-(truck?.22:.35));
      face(s*.788,s*.877,.405,.436,L+.012,alloy,silver);
    }
    const topGrille = truck ? 1.566 : 1.066;
    face(-.583,.583,.507,topGrille,L+.006,black,trim);
    for(let h=.545; h<topGrille; h+=.117) face(-.583,.583,h,h+.024,L+.01,rubber,alloy);
    face(-.09,.09,topGrille-.177,topGrille-.082,L+.013,trim,silver);
    face(-w,w,top-.048,top,zt+.031,rubber);
    headlamps();
    registration(1,.442);
  }

  function panelVan() {
    cab();
    block(-W+.05,W-.05,.485,H,-L,-L+.107,deep,gloss,edge);
    for(const s of sides) {
      const x=s*(W-.04);
      // Recessed sliding door, mouldings and its runner.
      flank(x,.72,2.249,-1.537,.936,dark);
      flank(x+s*.006,.731,2.235,-1.522,.925,body,gloss);
      flank(x+s*.011,1.155,1.19,-2.685,-1.096,shadow,rubber);
      flank(x+s*.013,.678,.815,-2.843,L,rubber,trim);
      flank(s*(W-.029),.315,.497,-L,L,rubber,trim);
      flank(s*(W-.031),.496,.594,-L,L,shadow,body);
      flank(x+s*.014,1.166,1.204,.632,.812,black);
      for(const z of [-1.79,1.82]) wheel(s,z,.379);
      face(s*.014,s*.806,.565,2.417,-L-.004,shadow,gloss);
      face(s*.046,s*.765,.655,2.356,-L-.007,body,gloss);
      face(s*.062,s*.744,1.271,2.322,-L-.009,deep,body);
      face(s*.088,s*.713,1.299,2.292,-L-.011,body,gloss);
      face(s*.795,s*.973,ty-.364,ty+.468,-L-.013,rubber,lens);
      for(const h of [ty-.304,ty-.06,ty+.167]) {
        face(s*.821,s*.962,h,h+.221,-L-.017,lens,red);
        face(s*.839,s*.944,h+.036,h+.121,-L-.022,red,led);
      }
      face(s*.831,s*.955,ty+.069,ty+.173,-L-.025,silver,alloy);
      face(s*.55,s*.824,.372,.418,-L-.011,lens,red);
      face(s*.417,s*.628,1.091,1.123,-L-.016,trim,alloy);
      for (const h of [.811,2.103]) {
        face(s*.737,s*.826,h,h+.054,-L-.018,dark,gloss);
      }
    }
    face(-.014,.014,.476,H-.056,-L-.011,dark);
    face(.033,.265,1.125,1.185,-L-.011,black,trim);
    face(-.169,.169,H-.126,H-.084,-L-.011,lens,red);
    registration(-1,.883,-.384);
  }

  function lorry() {
    cab();
    block(-.904,.904,.576,1.131,-L+.371,L-.764,rubber,trim);
    const trailer = L-2.89, z=-L;
    const white = rgb(0xc4cbce), rear = rgb(0x9ea9ae), cool = rgb(0x697780);
    block(-W,W,1.188,H,z,trailer,cool,white,silver);
    for(const s of sides) {
      for(const axle of [-L+1.536,-L+2.857,-L+4.178,L-4.019,L-1.207]) wheel(s,axle,.514);
      const x=s*(W+.004);
      flank(x,1.218,1.316,z,trailer,trim,alloy);
      flank(x,1.387,H-.035,z+.108,trailer-.107,deep,gloss);
      flank(x+s*.009,1.409,1.447,z+.122,trailer-.122,amber);
      for(let i=0; i<10; i++) {
        const k=z+.186+i*1.307;
        flank(x+s*.013,1.247,1.299,k,k+.143,amber);
        flank(x+s*.011,1.452,H-.041,k,k+.022,shadow,body);
      }
      for(const y of [.443,.777]) flank(x-s*.216,y,y+.119,z+4.974,L-4.683,trim,alloy);
      block(x-s*.192,x-s*.882,.442,1.068,L-3.323,L-1.971,trim,alloy);
      face(s*.027,s*1.211,1.243,H-.047,z-.004,alloy,white);
      face(s*.044,s*1.191,1.263,H-.105,z-.008,rear,white);
      face(s*1.151,s*1.209,1.24,H-.043,z-.012,lens,red);
      for(const h of [1.594,2.545,3.646]) {
        face(s*.978,s*1.254,h,h+.084,z-.016,trim,silver);
      }
      for(const a of [.185,.864]) {
        face(s*(a-.034),s*(a+.031),1.246,H-.04,z-.02,trim);
        face(s*(a-.017),s*(a+.011),1.248,H-.043,z-.022,alloy,silver);
        face(s*(a-.088),s*(a+.103),1.518,1.583,z-.026,rubber,alloy);
      }
      face(s*.007,s*1.238,H-.088,H-.029,z-.018,lens,red);
      face(s*.153,s*1.197,.906,1.155,z-.01,amber,plateYellow);
      for(let i=0; i<4; i++) {
        const x=.153+i*.232;
        quad(p(s*x,1.155,z-.015,red),p(s*(x+.115),1.155,z-.015,red),
          p(s*(x+.226),.906,z-.015,red),p(s*(x+.111),.906,z-.015,red));
      }
      face(s*.736,s*1.238,ty-.119,ty+.106,z-.014,black,trim);
      for(const x of [.783,.933,1.089]) {
        face(s*x,s*(x+.112),ty-.078,ty+.077,z-.017,lens,red);
        face(s*x,s*(x+.112),ty-.035,ty+.035,z-.022,red,led);
      }
      face(s*1.08,s*1.22,H-.089,H-.032,z-.023,red,led);
      face(s*.439,s*.554,.447,1.237,z+.011,rubber);
    }
    face(-.021,.021,1.202,H-.019,z-.016,trim);
    face(-1.246,1.246,.847,1.229,z-.004,rubber,trim);
    face(-1.199,1.199,.35,.472,z-.005,trim,alloy);
    registration(-1,.661);
  }
  if (truck) lorry();
  else if (van) panelVan();
  else car();
  return mesh;
}
