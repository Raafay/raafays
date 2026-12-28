// Only blend a transition from raafays.com. Leave direct visits and Back alone.
(() => {
  if (location.hash !== '#blend' || !/^\/(phonics|maths)\/(year-\d\/)?$/.test(location.pathname)) return;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch {}
  const motion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  if (motion.matches || document.hidden || !Element.prototype.animate ||
      performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;

  // Start at the exact colour of the outgoing frame. Only opacity changes.
  const tint = document.createElement('div');
  tint.setAttribute('aria-hidden', 'true');
  Object.assign(tint.style, {
    position:'fixed', inset:'0', zIndex:'2147483645', pointerEvents:'none',
    background:'radial-gradient(ellipse at 34% 23%,#e2ebff,transparent 64%),linear-gradient(160deg,#fffaf0,#f6f8fd 70%)'
  });
  function clear() {
    tint.remove();
    clearTimeout(deadline);
    removeEventListener('pagehide', clear);
    removeEventListener('pointerdown', clear, true);
    removeEventListener('keydown', clear, true);
    motion.removeEventListener?.('change', clear);
  }
  let deadline, start;
  addEventListener('pagehide', clear);
  addEventListener('pointerdown', clear, true);
  addEventListener('keydown', clear, true);
  motion.addEventListener?.('change', clear);
  document.documentElement.append(tint);

  // Start with the first visible content, without waiting for a full page load.
  function reveal(now) {
    if (!tint.isConnected) return;
    // Stylesheets can postpone the first render on a cold connection.
    if (start === undefined) {
      start = now;
      deadline = setTimeout(clear, 1200);
    }
    const first = document.querySelector('.mast');
    if (!first && now - start < 550) return requestAnimationFrame(reveal);
    const fade = tint.animate([{opacity:1}, {opacity:0}],
      {duration:360, easing:'cubic-bezier(.25,.1,.22,1)', fill:'forwards'});
    fade.finished.then(clear, clear);
  }
  requestAnimationFrame(reveal);
})();
