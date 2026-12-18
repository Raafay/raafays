// A front-view articulation diagram. The tongue is drawn behind the incisors,
// except for dental fricatives, where it comes forward between the teeth.
(() => {
  'use strict';
  const tips = {
    m:'Close both lips and hum. Feel your lips buzz.',
    n:'Keep your lips apart. Lift the tip of your tongue to the ridge just behind your top teeth and hum.',
    p:'Close your lips, then let a small puff of air out.',
    b:'Start with closed lips. Open them with a short voiced pop.',
    t:'Tap your tongue just behind your top teeth and let go.',
    d:'Tap your tongue just behind your top teeth. Use your voice for a short tap.',
    k:'Lift the back of your tongue to the roof of your mouth, then let it go.',
    g:'Lift the back of your tongue and release it with your voice.',
    f:'Rest your top teeth on your lower lip. Blow softly.',
    v:'Rest your top teeth on your lower lip. Let your voice buzz.',
    z:'Keep your teeth close and buzz like a bee.',
    s:'Smile a little. Keep your tongue behind your teeth and let out a quiet hiss.',
    l:'Put the tip of your tongue just behind your top teeth. Let air pass around the sides.',
    r:'Lift your tongue slightly without touching the roof of your mouth.',
    h:'Open your mouth and breathe out gently, as if misting a mirror.',
    w:'Round your lips, then ease them apart.',
    y:'Start with a little smile. Lift the middle of your tongue, then lower it.',
    j:'Start with the tongue raised, then release a short, buzzy sound.',
    ch:'Round your lips a little. Let your tongue release a short puff.',
    sh:'Round your lips gently and make a quiet, steady hush.',
    th:'Rest the tip of your tongue lightly between your teeth. Blow gently.',
    'th-voiced':'Rest the tip of your tongue lightly between your teeth and let your voice buzz.',
    ng:'Keep your lips open. Lift the back of your tongue and hum through your nose.',
    nk:'Begin with the sound at the end of “ring”, then release a short k.',
    x:'Move from k straight into a hiss, as at the end of “fox”.',
    qu:'Make a short k, then round your lips for w.',
    a:'Open your mouth with your tongue low, as in “at”.',
    e:'Open your mouth a little, as in “egg”.',
    i:'Relax your lips into a small smile. Make the short sound at the start of “in”.',
    o:'Open and round your lips for the short sound in “on”.',
    u:'Let your jaw drop a little, as in “up”.',
    ai:'Start with your mouth open a little, then move towards a smile.',
    ee:'Smile gently and hold the long sound in “feet”.',
    igh:'Start with your mouth open, then move towards a smile as in “night”.',
    oa:'Start with relaxed lips and bring them into a small circle.',
    oo:'Round your lips and hold the long sound in “moon”.',
    'oo-short':'Round your lips gently for the short sound in “book”.',
    ar:'Let your jaw drop and keep your lips relaxed, as in “car”.',
    or:'Round your lips and hold the sound in “fork”.',
    ur:'Keep your lips relaxed for the middle sound in “turn”.',
    ow:'Open your mouth, then round your lips as in “cow”.',
    oi:'Start with rounded lips, then move towards a smile as in “coin”.',
    ear:'Start with a small smile and relax your lips, as in “hear”.',
    air:'Open your mouth a little, as in “hair”.',
    er:'Relax your mouth for the soft sound at the end of “letter”.'
  };
  const tip = id => tips[id] || 'Listen to the example together and try it slowly.';
  // Half-width, opening, tongue height, upper teeth, rounding and smile.
  const rest = [46,16,.08,6,0,7];
  const shapes = {
    shut:[45,0,0,0,0,3], raised:[46,32,1,9,0,4], back:[42,29,.58,7,0,3],
    hiss:[51,19,.06,10,0,6], round:[24,28,.07,0,1,0], soft:[32,30,.08,3,.9,1],
    wide:[48,46,.13,7,.2,3], short:[48,30,.18,7,.1,6], grin:[54,24,.22,8,0,8],
    teeth:[44,12,0,12,0,4], dental:[46,25,.51,9,0,4], hush:[34,22,.1,8,.8,1],
    curl:[37,31,.5,5,.5,2], hum:[44,29,.65,7,.1,3], high:[48,24,.37,6,0,6],
    bloom:[36,43,.1,3,.8,0], neutral:[42,30,.14,5,.28,3]
  };
  const poses = {
    m:'shut',n:'raised',l:'raised',t:'raised short',d:'raised short',p:'shut short',b:'shut short',
    g:'back neutral',k:'back neutral',f:'teeth',v:'teeth',s:'hiss',z:'hiss',h:'wide',w:'round neutral',
    r:'curl',y:'high short',j:'raised hush',ch:'raised hush',sh:'hush',th:'dental','th-voiced':'dental',
    ng:'hum',nk:'hum neutral',qu:'back round',x:'back hiss',
    a:'wide',e:'short',i:'grin',o:'bloom',u:'neutral',ai:'short grin',ee:'grin',igh:'wide grin',
    oa:'neutral round',oo:'round','oo-short':'soft',ar:'wide',or:'bloom',ur:'neutral',ow:'wide round',
    oi:'bloom grin',ear:'grin neutral',air:'short',er:'neutral'
  };
  const mix = (from,to,f) => from.map((v,i) => v + (to[i]-v)*f);
  const slow = matchMedia('(prefers-reduced-motion: reduce)');
  let serial = 0;
  const make = (sound) => {
    const [start,end] = (poses[sound] || 'neutral').split(' ');
    const target = shapes[start], finish = shapes[end];
    const id = 'voice'+(++serial);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mouth-guide';
    button.dataset.sound = sound;
    button.setAttribute('aria-label','Watch and listen. '+tip(sound));
    button.innerHTML = '<svg viewBox="0 0 260 222" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+
      '<defs>'+
      '<radialGradient id="skin" cx=".47" cy=".29" r=".72"><stop stop-color="#ffe3a3"/><stop offset=".72" stop-color="#ffcb82"/><stop offset="1" stop-color="#f5aa69"/></radialGradient>'+
      '<linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#491c35"/><stop offset="1" stop-color="#882f42"/></linearGradient>'+
      '<linearGradient id="pink" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff9d9c"/><stop offset=".35" stop-color="#fd747e"/><stop offset="1" stop-color="#e84360"/></linearGradient>'+
      '<clipPath id="opening"><path class="aperture"/></clipPath></defs>'+
      '<ellipse cx="130" cy="208" rx="61" ry="6" fill="#40529a" opacity=".07"/>'+
      '<g class="portrait">'+
      '<g fill="#ffbb7c" stroke="#ed985e" stroke-width="2"><ellipse cx="39" cy="118" rx="19" ry="23"/><ellipse cx="221" cy="118" rx="19" ry="23"/></g>'+
      '<path d="M37 116q-5-9-10 0m196 0q5-9 10 0" stroke="#df835a" stroke-width="4" stroke-linecap="round" fill="none"/>'+
      '<path d="M35 111C35 51 72 22 130 22S225 51 225 111Q230 200 130 201Q30 200 35 111" fill="url(#skin)" stroke="#eda264" stroke-width="1.8"/>'+
      '<path d="M79 39Q115 5 151 23Q167 31 181 17Q178 42 160 48Q157 55 167 61Q137 63 128 44Q104 56 79 39" fill="#633d38"/>'+
      '<path d="M102 32Q120 22 143 30" stroke="#875442" stroke-width="6" stroke-linecap="round" fill="none"/>'+
      '<path d="M68 76q9-9 20-5m104 5q-9-9-20-5" stroke="#704338" stroke-width="5" stroke-linecap="round" fill="none"/>'+
      '<g fill="#32243a"><ellipse cx="81" cy="97" rx="9" ry="12"/><ellipse cx="179" cy="97" rx="9" ry="12"/></g>'+
      '<g fill="white"><circle cx="78" cy="93" r="3"/><circle cx="176" cy="93" r="3"/></g>'+
      '<g fill="#fb896b" opacity=".68"><ellipse cx="63" cy="123" rx="17" ry="11"/><ellipse cx="197" cy="123" rx="17" ry="11"/></g>'+
      '<path d="M121 111q9 9 18 0" stroke="#dd8556" stroke-width="4.5" stroke-linecap="round" fill="none"/>'+
      '<g transform="translate(130 133)">'+
      '<path class="lips" fill="url(#inside)" stroke="#bb594b" stroke-width="5" stroke-linejoin="round"/>'+
      '<g clip-path="url(#opening)">'+
      '<path class="bottom-teeth" fill="#f8ece6"/>'+
      '<g class="tongue"><path class="tongue-shape" fill="url(#pink)" stroke="#cd3b56" stroke-width="1.3"/>'+
      '<path class="tongue-line" fill="none" stroke="#d4465a" stroke-width="2.2" stroke-linecap="round"/></g>'+
      '<g class="teeth"><path d="M-51 -40H51V-6Q26 0 6 0Q2 0 0-2Q-2 0-6 0Q-26 0-51-6Z" fill="#fffdf6"/>'+
      '<path d="M-23 -2v-5M0-1v-8M23 -2v-5" stroke="#eedfd8" stroke-width="1.8" stroke-linecap="round"/></g></g>'+
      '<g class="seal"><path fill="#dd7963" d="M-42 -1Q-17 -6 0 -3Q17 -6 42 -1Q0 26 -42 -1Z"/>'+
      '<path d="M-42 -1Q0 11 42 -1" stroke="#602b38" stroke-linecap="round" stroke-width="4.5" fill="none"/></g>'+
      '</g></g>'+
      '<g class="hum-lines" stroke="#476bda" stroke-width="4" stroke-linecap="round" fill="none">'+
      '<path d="M14 136q-7 10 2 21m7-18q-4 7 2 14m221-17q7 10-2 21m-7-18q4 7-2 14"/></g>'+
      '</svg>';
    // Make SVG paint servers local to a card, including during a swipe.
    const svg = button.firstElementChild;
    svg.innerHTML = svg.innerHTML.replace(/id="/g,'id="'+id).replace(/url\(#/g,'url(#'+id);
    const find = name => svg.querySelector('.'+name);
    const lips = find('lips'), hole = find('aperture'), seal = find('seal'), teeth = find('teeth');
    const tongue = find('tongue-shape'), groove = find('tongue-line'), lower = find('bottom-teeth');
    const d = (node,path) => node.setAttribute('d',path);
    function draw([w,h,lift,teethY,round,smile]) {
      const y = (h*.37)-smile;
      const r = w*(.62+round*.58);
      const edge = 'M'+(-w)+' '+y+' C'+(-r)+' '+(-y/3)+' '+r+' '+(-y/3)+' '+w+' '+y+
        ' C'+(w*.88)+' '+(h*1.33-y/3)+' '+(-w*.88)+' '+(h*1.33-y/3)+' '+(-w)+' '+y+'Z';
      const shut = h<3;
      d(lips,edge);d(hole,edge);
      lips.style.opacity = shut ? '0' : '1';
      seal.style.opacity = shut ? '1' : '0';
      teeth.setAttribute('transform','translate(0 '+teethY+')');
      const top = (1-lift)*h*.87 + lift*(teethY-5);
      const radius = w*(.85-.43*lift);
      d(tongue,'M-50 63 C-46 '+(h*.51)+' '+(-radius)+' '+top+' 0 '+top+
        ' C'+radius+' '+top+' 46 '+(h*.51)+' 50 63Z');
      d(groove,'M0 '+(top+5)+' q-1 4 0 11');
      const lowerAt = h - (start==='hiss' ? 6 : 0);
      d(lower,'M-55 60V'+(lowerAt-5)+' Q0 '+(lowerAt+5)+' 55 '+(lowerAt-5)+'V60Z');
    }
    let frame;
    function stop() {
      cancelAnimationFrame(frame);
      button.classList.remove('voicing');
      draw(target);
    }
    function speak(ms,lead) {
      stop();
      if (slow.matches) return;
      const t0 = performance.now();
      const release = ['t','d','k','g','b','p','ch','j'].includes(sound);
      const run = now => {
        const age = now-t0, elapsed = age-lead;
        let pose;
        if (age < lead) {
          const phase = Math.max(0,age/lead);
          const t = phase < .36 ? phase/.36 : (1-phase)/.64;
          pose = mix(target,rest,t*t*(3-2*t));
        }
        else if (finish) {
          const progress = Math.max(0,Math.min(1,elapsed/(release ? 110 : Math.max(170,ms*.82))));
          pose = mix(target,finish,progress*progress*(3-2*progress));
        } else pose = target;
        if (elapsed > ms+360) return stop();
        if (elapsed > ms+235 && finish) pose = mix(finish,target,Math.min(1,(elapsed-ms-235)/125));
        button.classList.toggle('voicing',elapsed>=0 && elapsed<ms);
        draw(pose);
        frame=requestAnimationFrame(run);
      };
      run(t0);
    }
    button.guide = {stop,speak};
    stop();
    return button;
  };
  window.SoundMouth = {make,tip};
})();
