// Counts a page being opened on raafays.com, for the private page at /sites.
// It sends the page's address and nothing else. No cookies, and nothing is saved on the device.
// Browsers that ask not to be tracked are left alone.
(() => {
  if (location.hostname !== 'raafays.com' || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  let sent = false;
  const send = () => {
    if (sent || document.visibilityState !== 'visible') return;
    sent = true;
    fetch('https://raafays-tracker.hasamzcars.workers.dev/hit', { method: 'POST', body: location.pathname, keepalive: true, credentials: 'omit' }).catch(() => {});
  };
  // Two seconds in view, so previews and slips don't count.
  const wait = () => setTimeout(send, 2000);
  if (document.visibilityState === 'visible') wait(); else document.addEventListener('visibilitychange', wait);
})();
