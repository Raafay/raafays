'use strict';
// The door to the sourcing tool. This page holds no names, prices or costs, and none of the tool's own code.
// Signing in here uses the same password and the same sign-in as raafays.com/sites.
const LOGIN = 'https://raafays-tracker.hasamzcars.workers.dev/', TOOL = 'https://raafays-sourcing.hasamzcars.workers.dev';
const app = document.getElementById('app'), door = document.getElementById('door'), form = document.getElementById('form');
const pw = document.getElementById('password'), note = document.getElementById('note'), oops = document.getElementById('oops'), go = form.querySelector('button');
const saved = () => { try { return localStorage.getItem('my-websites'); } catch { return null; } };
let pass = saved();
const keep = (v) => { pass = v; try { if (v) localStorage.setItem('my-websites', v); else localStorage.removeItem('my-websites'); } catch { /* it lasts until the page closes */ } };

// A one-time link (#setup=...) lets him choose a new password here. It stays in the address until it's used, so refreshing
// the page or opening it in another browser doesn't lose it.
const LINK = /^#setup=([0-9a-f]{32,64})$/;
let code = (location.hash.match(LINK) || [])[1];
// Pasted into a tab that already has this page open, a link only changes the end of the address, so the page starts again.
addEventListener('hashchange', (e) => { if (LINK.test(location.hash)) { e.stopImmediatePropagation(); location.reload(); } });

async function login(path, body) {
  const r = await fetch(LOGIN + path, body === undefined ? { cache: 'no-store', credentials: 'omit', headers: pass ? { Authorization: 'Bearer ' + pass } : {} }
    : { method: 'POST', credentials: 'omit', headers: { ...(pass ? { Authorization: 'Bearer ' + pass } : {}), 'Content-Type': 'application/json', 'X-Sites': '1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'broken' }));
  if (!r.ok) throw Object.assign(new Error(j.error || 'broken'), { code: j.error });
  return j;
}
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
// The password never leaves this page. It is stretched here first, and only the result is sent.
async function stretch(password, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Uint8Array.from(salt.match(/../g), (x) => parseInt(x, 16)) }, raw, 256);
  return hex(bits);
}
async function signIn(typed) {
  if (code) {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const r = await login('setup', { code, salt, key: await stretch(typed, salt) }).catch((e) => { if (e.code !== 'link') throw e; });
    code = null; history.replaceState(null, '', location.pathname);
    if (r) return keep(r.pass);
    // The link has been used, perhaps on his other device. What he typed may be the password he chose there, so try it.
  }
  // Each password has its own salt, and the password may have changed since this page was opened.
  const { salt } = await login('state');
  keep((await login('login', { key: await stretch(typed, salt) })).pass);
}

// The password box, for signing in or, with a one-time link, for choosing a new password.
const show = document.getElementById('show'), cover = () => { pw.type = show.checked ? 'text' : 'password'; };
show.addEventListener('change', cover);
function ask(typed = '') {
  app.replaceChildren(door); cover();
  if (code) pw.minLength = 10; else pw.removeAttribute('minlength');
  pw.autocomplete = code ? 'new-password' : 'current-password'; pw.value = typed;
  form.querySelector('label').textContent = code ? 'New password' : 'Password'; go.textContent = code ? 'Save' : 'Sign in';
  note.textContent = code ? 'Choose a password with at least 10 characters. It replaces your old one.' : ''; note.hidden = !code;
  form.hidden = false; go.disabled = false; pw.focus(); pw.select();
}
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
const SAY = {
  password: 'That password isn\'t right. Try again.', wait: 'Too many wrong tries. Wait ten minutes, then try again.',
  spent: 'That link has been used or has run out. Type the password you chose, or ask Claude for a new link.'
};
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (go.disabled) return;
  const linked = code; oops.textContent = ''; go.disabled = true; go.textContent = code ? 'Saving' : 'Checking'; pw.type = 'password';
  try { await signIn(pw.value); await enter(); }
  catch (err) {
    const spent = linked && !code && err.code === 'password';
    ask(spent ? '' : pw.value);
    oops.textContent = SAY[spent ? 'spent' : err.code] || 'Couldn\'t open it. Check your connection and try again.';
  }
});
// He may have signed in on another tab since this one was opened.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !form.hidden && !go.disabled && !code && saved()) location.reload(); });
(async () => {
  if (code) return ask();
  try {
    const s = await login('state');
    if (!s.ready) { note.textContent = 'There\'s no password yet. Set one at raafays.com/sites first.'; return; }
    if (!s.in) { keep(null); return ask(); }
    await enter();
  } catch (e) {
    if (e.code === 'signin') { keep(null); return ask(); }
    note.textContent = 'Couldn\'t open it. Check your connection, then refresh the page.';
  }
})();
