'use strict';
// My websites. The page holds no numbers of its own: everything comes from the private service
// after signing in. Page addresses in the data are written by visitors, so they are only ever
// shown as text, never as HTML.
const door = document.getElementById('door'), view = document.getElementById('view');
const form = document.getElementById('door-form'), pw = document.getElementById('password');
const note = document.getElementById('door-note'), oops = document.getElementById('door-error');
const send = form.querySelector('.go'), reveal = document.getElementById('reveal');
const SERVICE = 'https://raafays-tracker.hasamzcars.workers.dev/';
let state = {}, data = null, up = null, setupCode = null, grown = false, latest = null, busy = null, counting = false, spot = null;

const h = (tag, props, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'on') for (const [e, f] of Object.entries(v)) el.addEventListener(e, f);
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return el;
};
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const word = (n) => words[n] || String(n);
const visits = (n) => n.toLocaleString('en-GB') + (n === 1 ? ' visit' : ' visits');
const times = (n) => n + (n === 1 ? ' time' : ' times');
const noon = (day) => new Date(day + 'T12:00:00Z');
const dayName = (day) => noon(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const shortDay = (day) => noon(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const shift = (day, n) => new Date(noon(day).getTime() + n * 864e5).toISOString().slice(0, 10);
const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

// This device's sign-in. It lasts 90 days, or until Sign out.
let pass = null;
try { pass = localStorage.getItem('my-websites'); } catch { /* it lasts until the page closes */ }
function keep(value) {
  pass = value;
  try { if (value) localStorage.setItem('my-websites', value); else localStorage.removeItem('my-websites'); } catch { /* as above */ }
}

async function call(path, body) {
  const headers = pass ? { Authorization: 'Bearer ' + pass } : {};
  const r = await fetch(SERVICE + path, body === undefined ? { cache: 'no-store', credentials: 'omit', headers } :
    { method: 'POST', credentials: 'omit', headers: { ...headers, 'Content-Type': 'application/json', 'X-Sites': '1' }, body: JSON.stringify(body) });
  const out = await r.json().catch(() => ({ error: 'broken' }));
  if (r.status === 401) { keep(null); state.in = false; data = null; showDoor(); }
  if (!r.ok) throw Object.assign(new Error(out.error || 'broken'), { code: out.error || 'broken' });
  return out;
}

/* ---------- signing in ---------- */

// The password never leaves this page. It is stretched here first, and only the result is sent.
async function stretch(password, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Uint8Array.from(salt.match(/../g), (x) => parseInt(x, 16)) }, raw, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function showDoor() {
  view.hidden = true; door.hidden = false; form.hidden = false; note.hidden = true;
  document.title = 'My websites';
  if (setupCode) {
    note.textContent = 'Choose the password you’ll use from now on. At least 10 characters. Let your phone save it and you won’t need to type it again.';
    note.hidden = false;
    pw.autocomplete = 'new-password'; pw.minLength = 10; send.textContent = 'Save';
  } else {
    pw.autocomplete = 'current-password'; pw.removeAttribute('minlength'); send.textContent = 'Sign in';
    if (!state.ready) { note.textContent = 'No password has been set yet. Open your set-up link to choose one.'; note.hidden = false; form.hidden = true; }
  }
}

const problems = {
  password: 'That password isn’t right. Try again.',
  wait: 'Too many wrong tries. Wait ten minutes, then try again.',
  link: 'This set-up link has been used or has run out. Sign in with the password you chose, or ask Claude for a new link.',
  broken: 'Couldn’t reach the tracker. Check your connection and try again.'
};
reveal.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  reveal.setAttribute('aria-pressed', String(show));
  reveal.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (send.disabled) return;
  const label = send.textContent;
  oops.textContent = ''; send.disabled = true; send.textContent = setupCode ? 'Saving…' : 'Checking…';
  pw.type = 'password'; reveal.setAttribute('aria-pressed', 'false');
  try {
    if (setupCode) {
      const salt = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
      keep((await call('setup', { code: setupCode, salt, key: await stretch(pw.value, salt) })).pass);
      state.salt = salt; state.ready = true; setupCode = null;
    } else {
      state.salt = (await call('state')).salt; // the password may have changed since this page was opened
      keep((await call('login', { key: await stretch(pw.value, state.salt) })).pass);
    }
    pw.value = ''; state.in = true;
    await open();
  } catch (err) {
    if (err.code === 'link') { setupCode = null; showDoor(); }
    oops.textContent = problems[err.code] || problems.broken;
    pw.select();
  }
  send.disabled = false; if (send.textContent.endsWith('…')) send.textContent = label;
});

/* ---------- the numbers ---------- */

const against = (now, before) => before === null ? '.' : now === before ? ', the same as the week before.' :
  `, ${now > before ? 'up' : 'down'} from ${before.toLocaleString('en-GB')} the week before.`;

function week(site) {
  const by = Object.fromEntries(site.days.map((d) => [d[0], d[1]]));
  const sum = (from, to) => { let n = 0; for (let i = from; i <= to; i++) n += by[shift(data.today, -i)] || 0; return n; };
  const known = site.days.length && site.days[0][0] <= shift(data.today, -13);
  return { now: sum(0, 6), before: known ? sum(7, 13) : null };
}

function bars(site, count, big) {
  const by = Object.fromEntries(site.days.map((d) => [d[0], d[1]])), days = [];
  for (let i = count - 1; i >= 0; i--) days.push(shift(data.today, -i));
  const top = Math.max(4, ...days.map((d) => by[d] || 0));
  const box = h('div', { class: 'bars' + (big ? ' big' : ''), 'aria-hidden': 'true' }, days.map((d, i) =>
    h('i', { class: by[d] ? null : 'zero', vars: { '--h': (by[d] || 0) / top, '--i': i } })));
  return { box, days, by };
}

const updated = () => {
  if (!data.synced) return '';
  const t = new Date(data.synced), today = t.toDateString() === new Date().toDateString();
  return 'Updated ' + (today ? 'today at ' : dayName(data.synced.slice(0, 10)) + ' at ') + clock(t);
};

function health() {
  const n = data.sites.length;
  if (!up) return 'Checking your sites…';
  const down = data.sites.filter((s) => up[s.domain] === false).map((s) => s.name);
  if (!down.length) return `All ${word(n).toLowerCase()} sites are working.`;
  if (down.length === n) return 'None of your sites are loading.';
  return `${list(down)} ${down.length === 1 ? 'isn’t' : 'aren’t'} loading. The other ${word(n - down.length).toLowerCase()} ${n - down.length === 1 ? 'is' : 'are'} fine.`;
}

const device = (v) => {
  const phone = v.kind === 'mobile';
  return { iOS: phone ? 'an iPhone' : 'an iPad', Android: phone ? 'an Android phone' : 'an Android tablet', MacOSX: 'a Mac', Windows: 'a Windows computer', ChromeOS: 'a Chromebook' }[v.os] || (phone ? 'a phone' : 'a computer');
};
function when(at) {
  const t = new Date(at), then = t.toLocaleDateString('en-CA'), now = new Date();
  if (then === now.toLocaleDateString('en-CA')) return clock(t);
  if (then === new Date(now - 864e5).toLocaleDateString('en-CA')) return 'Yesterday ' + clock(t);
  return t.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + clock(t);
}
// '/supply-chains/olive-oil' reads better as 'olive oil'.
const countryNames = new Intl.DisplayNames(['en-GB'], { type: 'region' });
function country(c) {
  if (c === 'GB') return 'UK'; if (c === 'US') return 'US'; if (c === 'XX' || c === 'T1') return 'Unknown';
  try { return countryNames.of(c); } catch { return 'Unknown'; }
}
function page(p) {
  const parts = p.split('/').filter(Boolean).map((x) => x.replace(/[-_]+/g, ' ').trim()), last = parts.pop();
  // Lesson pages are named after a sound, such as 'ai', so say which half term it's in.
  return p === '/' ? 'home page' : last ? (last.length < 4 && parts.length ? parts.pop() + ' ' + last : last) : p;
}
const cap = (t) => t[0].toUpperCase() + t.slice(1);

// Who has been on, newest first. Read live and never saved.
function feed(site) {
  if (!data.connected) return null;
  const head = h('h2', null, 'Latest visits'), mine = (latest || []).filter((v) => !site || v.site === site.domain).slice(0, 8);
  const body = latest === null ? h('p', { class: 'small' }, 'Looking…')
    : latest === false ? h('p', { class: 'small' }, 'Couldn’t read these just now.')
    : !mine.length ? h('p', { class: 'small' }, 'Nobody in the last 7 days, apart from you.')
    : h('ol', { class: 'feed' }, mine.map((v) => h('li', null, h('time', { datetime: v.at }, when(v.at)),
      h('span', null, site ? null : h('strong', null, data.sites.find((s) => s.domain === v.site).name),
        h('span', null, cap(list(v.pages.map(page).concat(v.more ? [v.more + ' more'] : []))) + ', on ' + device(v)), h('span', { class: 'from' }, country(v.place))))));
  return h('section', { class: 'latest' }, head, body);
}

// A dotted world with a circle on each country. Pressing a circle or a name picks that country out.
const drawn = (tag, props, ...kids) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids); return el;
};
const placeAt = Object.fromEntries((window.WORLD?.at || '').split(' ').filter(Boolean).map((t) => { const [x, y] = t.slice(2).split(','); return [t.slice(0, 2), [+x, +y]]; }));
function world(sites, one) {
  const sum = {};
  sites.forEach((s) => Object.entries(s.places || {}).forEach(([c, n]) => { sum[c] = (sum[c] || 0) + n; }));
  const all = Object.entries(sum).sort((a, b) => b[1] - a[1] || (country(a[0]) < country(b[0]) ? -1 : 1)), total = all.reduce((n, x) => n + x[1], 0);
  if (!total) return null;
  const most = all[0][1], small = innerWidth < 720 ? 1.9 : 1, chosen = sum[spot] ? spot : all[0][0];
  const map = drawn('svg', { viewBox: `0 0 ${WORLD.w} ${WORLD.h}`, role: 'img', 'aria-label': 'World map of where visits came from. The list has the same numbers.' }, drawn('path', { d: WORLD.land, class: 'land' }));
  const body = h('div', { class: 'where' }), choose = (c) => {
    for (const el of body.querySelectorAll('[data-c]')) { el.classList.toggle('on', el.dataset.c === c); if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(el.dataset.c === c)); }
    const from = sites.filter((s) => s.places?.[c]).sort((a, b) => b.places[c] - a.places[c]);
    said.replaceChildren(h('b', null, country(c)), `, ${visits(sum[c])}${one ? '' : ': ' + list(from.map((s) => `${s.name} ${s.places[c]}`))}.`);
  };
  // Biggest first, so a small country is never hidden under a large one.
  for (const [c, n] of all) if (placeAt[c]) {
    const [x, y] = placeAt[c], dot = drawn('circle', { cx: x, cy: y, r: ((4.4 + 14 * Math.sqrt(n / most)) * small).toFixed(1), 'data-c': c });
    dot.addEventListener('click', () => { spot = c; choose(c); }); dot.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') choose(c); });
    map.append(dot);
  }
  map.addEventListener('pointerleave', () => choose(sum[spot] ? spot : all[0][0]));
  const said = h('p', { class: 'said', 'aria-live': 'polite' }), show = 8, left = all.slice(show);
  const row = ([c, n]) => h('li', null, h('button', { type: 'button', 'data-c': c, 'aria-pressed': 'false', on: { click: () => { spot = c; choose(c); } } }, h('span', null, country(c)), h('span', null, n.toLocaleString('en-GB'))));
  const names = h('ol', { class: 'lands' }, all.slice(0, show).map(row));
  body.append(h('div', { class: 'globe' }, map, said), h('div', null, names, left.length ? h('button', { type: 'button', class: 'back', on: { click: (e) => { names.append(...left.map(row)); e.target.remove(); choose(sum[spot] ? spot : all[0][0]); } } }, `Show ${left.length} more`) : null));
  choose(chosen);
  return h('section', { class: 'map' }, h('h2', null, 'Where visits come from'), h('p', { class: 'small' }, `${all.length === 1 ? 'One country' : all.length + ' countries'} in the last 30 days.`), body);
}

// One question at a time, and only when a connection looks like someone who works on these sites.
function question() {
  if (counting) return h('div', { class: 'nudge' }, h('p', null, 'Recounting the last 30 days. This takes about 15 seconds…'));
  if (!busy) return null;
  const say = async (body) => {
    const was = busy; busy = null;
    try { await call('mine', body); } catch { busy = was; return route(); }
    if (body.who) tidy(true); else route();
  };
  return h('div', { class: 'nudge' },
    h('p', null, h('strong', null, 'Is this you? '), `One internet connection has visited ${busy.sites.length > 3 ? word(busy.sites.length).toLowerCase() + ' of your sites' : list(busy.sites)} ${busy.n} times, ${busy.days.length > 5 ? `on ${busy.days.length} days since ${shortDay(busy.days[0])}` : 'on ' + list(busy.days.map(shortDay))}.`),
    h('div', { class: 'answers' }, h('button', { class: 'go', type: 'button', on: { click: () => say({ who: busy.who }) } }, 'Yes, leave it out'), h('button', { class: 'plain', type: 'button', on: { click: () => say({}) } }, 'No, count it')));
}

function showList() {
  document.title = 'My websites';
  const sites = data.sites.map((s) => ({ ...s, week: week(s) }))
    .sort((a, b) => (b.counted - a.counted) || (b.week.now - a.week.now));
  const all = sites.filter((s) => s.counted), now = all.reduce((n, s) => n + s.week.now, 0);
  const before = all.every((s) => s.week.before !== null) ? all.reduce((n, s) => n + s.week.before, 0) : null;
  const today = all.reduce((n, s) => n + (s.days.find((d) => d[0] === data.today)?.[1] || 0), 0);
  const rows = sites.map((s) => h('li', null, h('a', { class: 'site', href: '#' + s.domain },
    h('span', null, h('strong', null, s.name), up && up[s.domain] === false ? h('span', { class: 'at down' }, 'Not loading') : h('span', { class: 'at' }, s.domain)),
    s.counted ? [bars(s, 14).box,
      h('span', { class: 'n' }, s.week.now.toLocaleString('en-GB'), h('small', null, s.since === data.today ? 'new' : s.week.before === null ? 'visits' : 'was ' + s.week.before.toLocaleString('en-GB')))]
      : h('span', { class: 'none' }, 'Not counted yet'))));
  view.replaceChildren(
    h('header', { class: 'top' }, h('h1', { tabindex: '-1' }, health()), h('p', { class: 'lead' }, `${visits(today)} today, ${now.toLocaleString('en-GB')} in the last 7 days${against(now, before)}`)),
    data.connected ? (data.stuck ? h('div', { class: 'nudge' }, h('p', null, 'Cloudflare has stopped accepting your key, so the numbers have paused.'), h('a', { class: 'go', href: '#connect' }, 'Add a new key')) : question() || '')
      : h('div', { class: 'nudge' }, h('p', null, 'Visit numbers are paused. Connect Cloudflare once and they’ll update every hour.'), h('a', { class: 'go', href: '#connect' }, 'Connect Cloudflare')),
    h('div', { class: 'desk' }, h('ul', { class: 'rows frame' + (grown ? '' : ' grow') }, rows), world(sites) || '', feed() || ''),
    h('footer', { class: 'foot' },
      h('p', { class: 'small' }, `${updated()}. A visit is one person opening the site, however many pages they look at. Your own visits and most robots are left out.`),
      h('p', { class: 'ways' }, data.connected ? h('a', { class: 'back', href: '#connect' }, 'Change key') : null, h('button', { class: 'back', type: 'button', on: { click: signOut } }, 'Sign out'))));
  grown = true;
}

const goBack = () => h('a', { class: 'back', href: '#' }, arrow(), 'All websites');
function arrow() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 18 18'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M16 9H3m5-5L3 9l5 5'); s.append(p); return s;
}

function chart(s, extra) {
  const first = s.days[0][0], span = Math.min(30, Math.round((noon(data.today) - noon(first)) / 864e5) + 1);
  const { box, days, by } = bars(s, span, true), marks = [...box.children];
  const said = h('b'), what = h('span');
  let at = days.length - 1;
  const pick = (i) => {
    marks[at].classList.remove('on'); at = Math.max(0, Math.min(days.length - 1, i)); marks[at].classList.add('on');
    what.textContent = days[at] === data.today ? 'Today so far' : dayName(days[at]); said.textContent = visits(by[days[at]] || 0);
  };
  const find = (e) => { const b = box.getBoundingClientRect(); pick(Math.floor((e.clientX - b.left) / b.width * days.length)); };
  box.addEventListener('pointermove', find); box.addEventListener('pointerdown', find);
  box.removeAttribute('aria-hidden');
  for (const [k, v] of Object.entries({ role: 'slider', tabindex: '0', 'aria-label': 'Visits by day', 'aria-valuemin': 1, 'aria-valuemax': days.length })) box.setAttribute(k, v);
  const say = () => { box.setAttribute('aria-valuenow', at + 1); box.setAttribute('aria-valuetext', what.textContent + ', ' + said.textContent); };
  box.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
    if (step) { e.preventDefault(); pick(at + step); say(); }
  });
  pick(at); say();
  return h('div', { class: 'block' }, h('p', { class: 'pick' }, what, said), box, h('div', { class: 'ends' }, h('span', null, shortDay(days[0])), h('span', null, 'Today')), extra ? h('p', { class: 'small' }, extra) : null);
}

function honey() {
  const x = data.shop;
  if (!x || !x.honeys.length) return [];
  const mins = (n) => n < 60 ? 'under a minute' : Math.round(n / 60) + (Math.round(n / 60) === 1 ? ' minute' : ' minutes');
  return [h('div', { class: 'block' }, h('h2', null, 'Which honey people look at'),
    h('p', { class: 'small' }, `Since ${shortDay(x.from)}: ${x.baskets} ${x.baskets === 1 ? 'basket' : 'baskets'} started, ${x.orders} sent to you on WhatsApp.`)),
  h('div', { class: 'shelf', role: 'img', 'aria-label': 'The three jars on the D&R shelf' }),
  h('div', { class: 'honeys' }, x.honeys.map((p) => h('div', null, h('strong', null, p.name), h('b', null, String(p.looks)),
    h('span', null, 'close ' + (p.looks === 1 ? 'look' : 'looks')), h('span', null, mins(p.seconds)), h('span', null, p.orders ? p.orders + (p.orders === 1 ? ' order' : ' orders') : 'no orders')))),
  h('div', { class: 'block' }, h('p', { class: 'small' }, 'A close look is ten seconds or more on that jar, and the minutes are everyone’s added together. The shop counts these itself, so they won’t match the visits exactly.'))];
}

function showSite(s) {
  document.title = s.name;
  const w = week(s), total = s.days.reduce((n, d) => n + d[1], 0), phone = s.days.reduce((n, d) => n + d[2], 0), own = s.days.reduce((n, d) => n + d[3], 0);
  const lead = !s.counted ? 'Visits aren’t counted on this site yet.' : `${visits(w.now)} in the last 7 days${against(w.now, w.before)}`;
  view.replaceChildren(goBack(),
    h('header', { class: 'head' }, h('h1', { tabindex: '-1' }, s.name),
      h('p', { class: 'lead' }, lead, ' ', up && up[s.domain] === false ? 'The site isn’t loading at the moment.' : ''),
      h('a', { class: 'back', href: 'https://' + s.domain + '/', target: '_blank', rel: 'noopener' }, 'Open ' + s.domain)),
    s.counted && s.days.length ? h('div', { class: 'frame' }, chart(s, total ? `${phone.toLocaleString('en-GB')} of the ${visits(total)} since ${shortDay(s.days[0][0])} ${total === 1 ? 'was' : 'were'} on a phone.${own ? ` Another ${own.toLocaleString('en-GB')} ${own === 1 ? 'was' : 'were'} you, left out.` : ''}` : own ? `${own === 1 ? 'The only visit' : 'All ' + visits(own)} since ${shortDay(s.days[0][0])} ${own === 1 ? 'was' : 'were'} you, left out.` : ''),
      s.places && Object.keys(s.places).length ? h('div', { class: 'block' }, world([s], true)) : null,
      data.connected ? h('div', { class: 'block' }, feed(s)) : null,
      s.shop ? honey() : null,
      s.pages.length > 1 ? h('div', { class: 'block' }, h('h2', null, 'Pages opened most'), h('ol', { class: 'pages' }, s.pages.map(([p, n]) => h('li', null, h('span', null, cap(page(p))), h('span', null, times(n)))))) : null)
      : h('p', { class: 'small' }, s.counted ? `No visits yet.${s.since ? ' Counting started on ' + shortDay(s.since) + '.' : ''}` : 'Visits aren’t counted on this site yet.'));
}

function showConnect() {
  const title = data.connected ? 'Change the Cloudflare key' : 'Connect Cloudflare';
  document.title = title;
  const make = 'https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=' + encodeURIComponent('[{"key":"analytics","type":"read"}]') + '&accountId=*&zoneId=all&name=' + encodeURIComponent('My websites');
  const box = h('input', { id: 'key', type: 'password', autocomplete: 'off', required: true, spellcheck: 'false', autocapitalize: 'none', maxlength: '200' });
  const bad = h('p', { class: 'error', role: 'alert' }), go = h('button', { class: 'go', type: 'submit' }, 'Connect');
  view.replaceChildren(goBack(), h('header', { class: 'head' }, h('h1', { tabindex: '-1' }, title),
    h('p', { class: 'lead' }, 'The key only needs to read visit numbers. Give it one permission, Analytics, set to Read.')),
  h('ol', { class: 'steps frame' },
    h('li', null, h('div', null, h('p', null, 'Open Cloudflare. If the form isn’t filled in for you, start with a Zone policy, pick all your zones, search for Analytics and set it to Read. Then press Continue to summary, Create token, and copy the key.'), h('a', { class: 'go', href: make, target: '_blank', rel: 'noopener' }, 'Open Cloudflare'))),
    h('li', null, h('div', null, h('p', null, 'Come back here and paste the key.'),
      h('form', { on: { submit: async (e) => {
        e.preventDefault(); if (go.disabled) return;
        bad.textContent = ''; go.disabled = true; go.textContent = 'Connecting…';
        try { await call('connect', { token: box.value }); box.value = ''; latest = null; data = await call('data'); location.hash = ''; more(); }
        catch (err) { bad.textContent = { shape: 'That doesn’t look like a whole key. Copy it again and paste it here.', refused: 'Cloudflare didn’t accept that key. Copy it again, or make a new one with the button above.' }[err.code] || problems.broken; }
        go.disabled = false; go.textContent = 'Connect';
      } } }, h('label', { for: 'key' }, 'Key'), h('div', { class: 'controls' }, h('div', { class: 'field' }, box), go), bad)))));
}

function route(move) {
  if (!data) return;
  door.hidden = true; view.hidden = false;
  const at = decodeURIComponent(location.hash.slice(1)), s = data.sites.find((x) => x.domain === at);
  if (at === 'connect') showConnect(); else if (s) showSite(s); else showList();
  if (move) { scrollTo(0, 0); view.querySelector('h1')?.focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => {
  // A set-up link pasted into a tab that already has this page open only changes the end of the address, so start again.
  if (location.hash.startsWith('#setup=')) location.reload(); else if (state.in) route(true);
});

async function signOut() {
  try { await call('logout', {}); } catch { /* the door shows either way */ }
  keep(null); latest = null; busy = null; data = null; up = null; grown = false; state.in = false; view.replaceChildren(); history.replaceState(null, '', '/sites/'); showDoor();
}

const calm = () => data && location.hash !== '#connect';

// Go back over the last 30 days with his own connections left out, a few days at a time.
async function tidy(show) {
  if (counting) return;
  counting = true; if (show && calm()) route();
  const people = {};
  try {
    for (const from of [29, 26, 23, 20, 17, 14, 11, 8, 5, 2]) {
      for (const [who, b] of Object.entries((await call('recount', { from })).busy)) {
        const p = people[who] = people[who] || { who, n: 0, days: [], sites: [] };
        p.n += b.n; p.days.push(...b.days); p.sites = [...new Set([...p.sites, ...b.sites])];
      }
    }
    // Someone who keeps opening several of these sites is probably him. A client only opens their own.
    const top = Object.values(people).filter((p) => p.n >= 15 && p.days.length >= 3 && p.sites.length > 1).sort((a, b) => b.n - a.n)[0];
    busy = top ? { ...top, days: top.days.sort() } : null;
    await call('recount', { done: true, quiet: !busy });
    data = await call('data');
    if (show) seeLatest();
  } catch { /* the numbers stay as they were, and the next visit tries again */ }
  counting = false; if (calm()) route();
}
function seeLatest() {
  call('latest').then((r) => { latest = r.latest; }, () => { latest = latest || false; }).then(() => { if (calm()) route(); });
}
async function more() {
  if (!data?.connected) return;
  seeLatest();
  if (Date.now() - Date.parse(data.synced || 0) > 300000) await call('data?fresh=1').then((d) => { if (data) { data = d; if (calm()) route(); } }).catch(() => {});
  // The first time, say what is happening. After that it runs quietly.
  const first = data && (!data.sites.some((s) => s.days.some((d) => d[3])) || !data.sites.some((s) => Object.keys(s.places).length));
  if (data?.recount || (data?.ask && !busy)) tidy(data.recount && first);
}

// Show what is saved straight away, then check the sites and fetch newer numbers behind it.
async function open() {
  data = await call('data'); route();
  call('up').then((r) => { up = r.up; if (calm()) route(); }).catch(() => {});
  more();
}

(async () => {
  const m = location.hash.match(/^#setup=([0-9a-f]{32,64})$/);
  if (m) { setupCode = m[1]; history.replaceState(null, '', '/sites/'); }
  try {
    state = await call('state');
    if (state.in && !setupCode) await open(); else showDoor();
  } catch {
    showDoor(); form.hidden = true; note.hidden = false; note.textContent = problems.broken;
  }
})();
// Coming back to the tab after a while brings the numbers up to date.
let left = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left = Date.now(); else if (state.in && data && Date.now() - left > 600000) open().catch(() => {});
});
