// Open the year this child used last. The Reception button and links back
// from a Reception lesson carry a # name, so they always stay here.
(() => {
  if (location.hash && location.hash !== '#blend') return;
  try {
    const year = /^year-[1-6](?=\/)/.exec(JSON.parse(localStorage.getItem('phonics.reception.v1'))?.last)?.[0];
    if (year) location.replace(year + '/' + location.hash);
  } catch { /* Nothing saved yet. */ }
})();
