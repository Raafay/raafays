'use strict';
// The door to the sourcing tool. This page holds no names, prices or costs, and none of the tool's own code.
// Signing in here uses the same password and the same sign-in as raafays.com/sites.
const LOGIN = 'https://raafays-tracker.hasamzcars.workers.dev/', TOOL = 'https://raafays-sourcing.hasamzcars.workers.dev';
const app = document.getElementById('app'), door = document.getElementById('door'), form = document.getElementById('form');
const pw = document.getElementById('password'), note = document.getElementById('note'), oops = document.getElementById('oops'), go = form.querySelector('button');
let salt = '', pass = null;
try { pass = localStorage.getItem('my-websites'); } catch { /* it lasts until the page closes */ }
const keep = (v) => { pass = v; try { if (v) localStorage.setItem('my-websites', v); else localStorage.removeItem('my-websites'); } catch { /* as above */ } };

async function login(path, body) {
  const r = await fetch(LOGIN + path, body === undefined ? { cache: 'no-store', credentials: 'omit', headers: pass ? { Authorization: 'Bearer ' + pass } : {} }
    : { method: 'POST', credentials: 'omit', headers: { ...(pass ? { Authorization: 'Bearer ' + pass } : {}), 'Content-Type': 'application/json', 'X-Sites': '1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'broken' }));
  if (!r.ok) throw Object.assign(new Error(j.error || 'broken'), { code: j.error });
  return j;
}
// The password never leaves this page. It is stretched here first, and only the result is sent.
async function stretch(password) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Uint8Array.from(salt.match(/../g), (x) => parseInt(x, 16)) }, raw, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const ask = (words = '') => { app.replaceChildren(door); note.hidden = !words; note.textContent = words; form.hidden = false; pw.value = ''; pw.focus(); };
const part = async (name) => { const r = await fetch(TOOL + '/' + name, { cache: 'no-store', credentials: 'omit', headers: { Authorization: 'Bearer ' + pass } }); if (!r.ok) throw Object.assign(new Error('code'), { code: r.status === 401 ? 'signin' : 'broken' }); return r.text(); };

async function enter() {
  form.hidden = true; note.hidden = false; note.textContent = 'Opening your book';
  const [js, css] = await Promise.all([part('app.js'), part('app.css')]);
  const look = document.createElement('link'); look.rel = 'stylesheet'; look.href = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
  const styled = new Promise((ok) => { look.onload = look.onerror = ok; });
  document.head.append(look); await styled;
  const from = URL.createObjectURL(new Blob([js], { type: 'text/javascript' })), tool = await import(from);
  URL.revokeObjectURL(from);
  await tool.start({ root: app, service: TOOL, token: pass, signedOut: () => { keep(null); location.reload(); }, signOut: async () => { await login('logout', {}).catch(() => {}); keep(null); location.hash = ''; location.reload(); } });
}
const SAY = { password: 'That password isn\'t right. Try again.', wait: 'Too many wrong tries. Wait ten minutes, then try again.' };
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (go.disabled) return;
  oops.textContent = ''; go.disabled = true; go.textContent = 'Checking';
  try { keep((await login('login', { key: await stretch(pw.value) })).pass); await enter(); }
  catch (err) { form.hidden = false; note.hidden = true; oops.textContent = SAY[err.code] || 'Couldn\'t open it. Check your connection and try again.'; pw.select(); }
  go.disabled = false; go.textContent = 'Sign in';
});
(async () => {
  try {
    const s = await login('state'); salt = s.salt;
    if (!s.ready) { note.textContent = 'There\'s no password yet. Set one at raafays.com/sites first.'; return; }
    if (!s.in) return ask();
    await enter();
  } catch (e) {
    if (e.code === 'signin') { keep(null); return ask(); }
    note.textContent = 'Couldn\'t open it. Check your connection, then refresh the page.';
  }
})();
