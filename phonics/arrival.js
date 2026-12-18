// Continue the last frame of the raafays.com link. Direct visits use the normal page.
(() => {
  if (location.hash !== '#arrive' || location.pathname !== '/phonics/') return;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch {}
  const motion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  if (motion.matches || document.hidden || !Element.prototype.animate ||
      performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;

  const sheet = document.createElement('div');
  const name = document.createElement('div');
  const address = document.createElement('div');
  const [centre, edge, ink] = ["#8691a2","#637287","#041526"];
  sheet.setAttribute('aria-hidden', 'true');
  Object.assign(sheet.style, {
    position:'fixed', inset:'0', zIndex:'2147483646', pointerEvents:'none',
    display:'grid', alignContent:'center', justifyItems:'center', overflow:'hidden',
    color:ink, background:'radial-gradient(circle farthest-corner,' + centre + ' 13vmin,' + edge + ' 112%)',
    textAlign:'center', whiteSpace:'nowrap', textTransform:'none', userSelect:'none'
  });
  name.textContent = 'Phonics Practice';
  address.textContent = 'raafays.com/phonics';
  Object.assign(name.style, {
    font:'480 clamp(22px,7vw,68px)/1.12 "Helvetica Neue",Helvetica,Arial,sans-serif', letterSpacing:'-.05em'
  });
  Object.assign(address.style, {
    font:'500 clamp(11px,2.85vw,15px)/1.4 ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace',
    letterSpacing:'.12em', marginTop:'clamp(10px,1.8vh,19px)', textTransform:'uppercase'
  });

  // This layer never hides the actual document or intercepts an interaction.
  function dismiss() {
    clearTimeout(deadline);
    sheet.remove();
    removeEventListener('pagehide', dismiss);
    removeEventListener('pointerdown', dismiss, true);
    removeEventListener('keydown', dismiss, true);
    motion.removeEventListener?.('change', dismiss);
  }
  const deadline = setTimeout(dismiss, 1550);
  addEventListener('pagehide', dismiss);
  addEventListener('pointerdown', dismiss, true);
  addEventListener('keydown', dismiss, true);
  motion.addEventListener?.('change', dismiss);
  sheet.append(name, address);
  document.documentElement.append(sheet);
  const available = sheet.clientWidth * .87;
  if (available && name.offsetWidth > available) {
    name.style.fontSize = parseFloat(getComputedStyle(name).fontSize) * available / name.offsetWidth + 'px';
  }

  let started = false;
  function reveal() {
    if (started || !sheet.isConnected) return;
    started = true;
    const duration = 460;
    const easing = 'cubic-bezier(.32,.04,.21,1)';
    const drift = 'translate(14px,-14px)';
    const mask = 'linear-gradient(45deg,transparent 33%,#000 66.6%)';
    sheet.style.maskImage = mask;
    sheet.style.maskSize = '300% 300%';
    sheet.style.maskRepeat = 'no-repeat';
    const fade = sheet.animate([
      {opacity:1, maskPosition:'100% 0%'},
      {opacity:0, maskPosition:'0% 100%'}
    ], {duration, easing, fill:'forwards'});
    for (const part of [name, address]) {
      part.animate([{opacity:1,transform:'translate(0,0)'},{opacity:0,transform:drift}],
        {duration:duration * .6, easing:'ease-out', fill:'forwards'});
    }
    fade.finished.then(dismiss, dismiss);
  }

  // Give only the first visible image a short head start, never wait for the whole site.
  setTimeout(reveal, 680);
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => {
    if (!sheet.isConnected || started) return;
    const first = null;
    if (first?.decode) {
      setTimeout(reveal, 160);
      first.decode().then(reveal, reveal);
    } else reveal();
  }), {once:true});
})();
