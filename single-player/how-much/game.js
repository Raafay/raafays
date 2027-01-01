// How Much?! Five things a day, twenty seconds each. Guess what they cost.
// The prices aren't in here, or anywhere else in the page. The server only sends one once that guess is locked in. See server/worker.js.
const SERVER = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8799' : 'https://raafays-how-much.hasamzcars.workers.dev'
const HOME = 'https://raafays.com/single-player/how-much/'
const $ = (q, from = document) => from.querySelector(q), main = $('#game'), slots = $('#slots')
const html = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

/* ---------- this phone ---------- */
// A random number, so the server knows it's the same phone. It says nothing about whose it is.
const fresh = () => [...crypto.getRandomValues(new Uint8Array(16))].map(v => v.toString(16).padStart(2, '0')).join('')
const id = (() => { try { const had = localStorage.getItem('how-much'); if (/^[0-9a-f]{32}$/.test(had)) return had; const made = fresh(); localStorage.setItem('how-much', made); return made } catch { return fresh() } })()

/* ---------- the server ---------- */
const pause = ms => new Promise(r => setTimeout(r, ms))
class Told extends Error { }
async function ask(what, more = {}, tries = 4) {
  for (let i = 0; ; i++) {
    let r, b; try { r = await fetch(`${SERVER}/${what}`, { method: 'POST', body: JSON.stringify({ id, ...more }), keepalive: true }); b = await r.json() } catch { }
    if (r?.ok && b) return { ...b, at: Date.now() }
    if (r && r.status < 500 && b?.say) throw new Told(b.say)
    if (i >= tries - 1) throw new Told(b?.say || 'No signal. Check your connection and try again.')
    await pause(400 * 2 ** i)
  }
}

/* ---------- money ---------- */
const digits = n => n.toLocaleString('en-GB')
function money(pence) { // 7p, £1.23, £12,345, £1.234m, £1.2bn
  if (pence < 100) return `${pence}p`; const p = pence / 100
  if (p >= 1e6) { const [n, w] = p >= 1e9 ? [p / 1e9, 'bn'] : [p / 1e6, 'm']; return `£${+n.toPrecision(4)}${w}` }
  return `£${p.toLocaleString('en-GB', { minimumFractionDigits: pence % 100 ? 2 : 0 })}`
}
const fit = text => Math.min(.27, 1.36 / Math.max(5, text.length + (text.endsWith('m') ? .9 : 0))).toFixed(3) // makes longer prices smaller, so they stay inside the star
const star = (text, more = '') => `<div class="star ${more}" style="--fit:${fit(text)}"><span>${html(text)}</span></div>`
const verdict = points => points === 100 ? 'Spot on' : points >= 90 ? 'So close' : points >= 75 ? 'Good guess' : points >= 50 ? 'Not bad' : points >= 25 ? 'Way off' : 'Miles off'

/* ---------- screens ---------- */
let state, dare, clock, live // live is the one being guessed right now
const photo = q => `${SERVER}/photo/${q.photo}`
const say = text => { let p = $('.said'); if (!p) { p = document.createElement('p'); p.className = 'said small'; p.setAttribute('role', 'alert'); $('section', main)?.append(p) } p.textContent = text }
function scores() {
  slots.hidden = !state.step && !state.open; if (slots.hidden || state.done) { slots.hidden = true; return }
  slots.setAttribute('aria-label', `Your scores so far: ${state.seen.map(q => q.points).join(', ') || 'none yet'}`); slots.setAttribute('role', 'img')
  slots.innerHTML = Array.from({ length: state.of }, (_, i) => `<i class="${i < state.step ? 'done' : i === state.step && state.open ? 'now' : ''}">${i < state.step ? state.seen[i].points : ''}</i>`).join('')
}
const busy = (b, on) => { if (b) b.disabled = on }
async function doing(b, job) { busy(b, true); try { await job() } catch (e) { if (!(e instanceof Told)) throw e; say(e.message); busy(b, false) } }

function start() {
  main.className = 'start'; scores()
  $('section', main).innerHTML = `${dare ? `<p class="dare"><b>Somebody got ${dare.total} out of ${dare.points.length * 100}</b>${dare.day === state.day ? ' on today\u2019s five. Can you beat it?' : `, but that was on ${date(dare.day)}. These are new.`}</p>` : ''}
    <p class="lead">Five things a day. Guess what they cost.</p>
    <p class="how">You get ${state.seconds} seconds each. The closer you are, the more you score, up to 100. Once something is on screen the clock keeps going, and if you leave the page your guess locks.</p>
    <button class="go">Start</button>
    <p class="small">Five new ones every day at midnight. <a href="CREDITS.txt" target="_blank" rel="noopener">Credits</a></p>`
  $('.go').onclick = e => doing(e.target, next)
}
const date = day => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

async function next() { state = await ask('show', { day: state.day }); state.open ? play() : view() }

function play() {
  const q = state.open; let typed = ''; const i = q.i; live = { i, value: () => pence(typed) }
  main.className = 'play'; scores()
  main.innerHTML = `<figure class="frame"><img class="wait" alt="" src="${photo(q)}" style="object-position:${html(q.crop)}"><div class="secs" aria-hidden="true">${Math.ceil(q.left / 1000)}</div><div class="clock"><i></i></div></figure>
    <section><div class="clue"><h2 tabindex="-1">${html(q.clue)}</h2><p>${html(q.about)}</p></div>
    <div class="ticket"><output class="none" aria-label="Your price">£</output><button aria-label="Rub out the last number"><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 6H25a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H10.5L3 15Zm4.5 5.5 7 7m0-7-7 7"/></svg></button></div>
    <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '000'].map(k => `<button data-k="${k}"${k === '.' ? ' aria-label="point"' : ''}>${k}</button>`).join('')}</div>
    <button class="go" disabled>Lock it in</button></section>`
  const out = $('output'), go = $('.go'), img = $('.frame img')
  const press = k => {
    if (!live || live.i !== i || live.sent) return
    if (k === 'back') typed = typed.slice(0, -1); else {
      const t = typed + (k === '.' && !typed ? '0.' : k), [whole, part] = t.split('.')
      if (!/^\d*(\.\d{0,2})?$/.test(t) || whole.replace(/^0+/, '').length > 12) return
      typed = part === undefined ? whole.replace(/^0+(?=\d)/, '') : t
    }
    const [whole, part] = typed.split('.'), text = typed ? `£${digits(+whole)}${part === undefined ? '' : `.${part}`}` : '£'
    out.textContent = text; out.classList.toggle('none', !typed); out.style.setProperty('--size', `${Math.min(2.1, 26 / Math.max(1, text.length)).toFixed(2)}rem`); go.disabled = !pence(typed)
  }
  live.press = press; live.go = () => pence(typed) && lock()
  $('.keys').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) press(k) }
  $('.ticket button').onclick = () => press('back'); go.onclick = () => lock()
  $('h2').focus({ preventScroll: true })
  // The clock on the page starts once the photo can be seen. The server allows a little extra for that and no more.
  const begin = () => { if (live?.i !== i || clock) return; img.classList.remove('wait'); const ends = performance.now() + q.left, bar = $('.clock i'), secs = $('.secs')
    const tick = () => { const left = Math.max(0, ends - performance.now()), late = left < 5000; bar.style.transform = `scaleX(${left / (state.seconds * 1000)})`; secs.textContent = Math.ceil(left / 1000); $('.clock').classList.toggle('late', late); secs.classList.toggle('late', late); if (left <= 0) lock() }
    clock = setInterval(tick, 100); tick() }
  clearInterval(clock); clock = 0; img.complete && img.naturalWidth ? begin() : (img.onload = begin, img.onerror = begin); setTimeout(begin, 5000)
}
const pence = typed => typed ? Math.round(+typed * 100) || null : null

// Sends the guess. It can only be sent once, and if the signal drops it is the same guess that gets sent again.
async function lock() {
  if (!live || live.sent) return; const { i } = live; live.sent = true; clearInterval(clock); const b = $('.go'), said = live.value(); busy(b, true); b.textContent = 'Locked in'
  for (const k of main.querySelectorAll('.keys button, .ticket button')) k.disabled = true
  const send = async () => { try { state = await ask('guess', { day: state.day, i, pence: said }); live = null; clock = 0; tell(state.seen[i]) } catch (e) { if (!(e instanceof Told)) throw e; say(e.message); b.textContent = 'Try again'; busy(b, false); b.onclick = () => { busy(b, true); send() } } }
  await send()
}

function tell(q) {
  const last = state.step >= state.of, price = money(q.pence); main.className = 'told'; scores()
  main.innerHTML = `<figure class="frame"><img alt="" src="${photo(q)}" style="object-position:${html(q.crop)}">${star(price, 'slap')}</figure>
    <section class="answer"><div aria-live="polite"><h2 tabindex="-1">${html(q.name)}<span class="hide">, ${html(price)}</span></h2><p class="fact">${html(q.fact)}</p></div>
    <p class="you"><span>${q.guess == null ? '<b>No guess</b><br>You ran out of time, or left the page' : `You said <b>${html(money(q.guess))}</b><br>${verdict(q.points)}`}</span><strong>${q.points} ${q.points === 1 ? 'point' : 'points'}</strong></p>
    <button class="go">${last ? 'See your score' : 'Next'}</button>
    <p class="credits">Price from <a href="${html(q.link)}" target="_blank" rel="noopener">${html(q.source)}</a>. ${q.standin ? 'Photo of one like it' : 'Photo'} by <a href="${html(q.page)}" target="_blank" rel="noopener">${html(q.credit)}</a>.</p></section>`
  $('h2').focus({ preventScroll: true }); $('.go').onclick = e => last ? view() : doing(e.target, next)
}

function end() {
  const { total, of, players, average, under } = state, most = of * 100, beat = players > 1 ? Math.round(under / (players - 1) * 100) : 0
  main.className = 'end'; scores()
  const how = players >= 10 ? `You beat ${beat}% of people today. The average is ${average}.` : players >= 3 ? `Today\u2019s average so far is ${average}.` : ''
  main.innerHTML = `<div class="side"><div class="total">${star(String(total)).replace(/--fit:[\d.]+/, '--fit:.34')}<div><h1 tabindex="-1"><span class="hide">${total} </span>out of ${most}</h1>${how ? `<p>${how}</p>` : ''}${dare && dare.code !== state.code && dare.day === state.day ? `<p>${total > dare.total ? `You beat the ${dare.total} you were sent.` : total === dare.total ? `That\u2019s level with the ${dare.total} you were sent.` : `You were sent ${dare.total}. They win this one.`}</p>` : ''}</div></div>
    <button class="go share">Share your score</button><p class="small">Five new ones in <span id="wait"></span>.</p></div>
    <ol class="list">${state.seen.map(q => `<li><img src="${photo(q)}" alt="" style="object-position:${html(q.crop)}"><div><h3>${html(q.name)}</h3><p><b>${html(money(q.pence))}</b>, ${q.guess == null ? 'no guess' : `you said ${html(money(q.guess))}`}</p></div><strong>${q.points}</strong></li>`).join('')}</ol>`
  $('h1').focus({ preventScroll: true }); $('.share').onclick = share; count()
}
const until = () => state.next - (Date.now() - state.at) // until midnight in the UK
function count() {
  const w = $('#wait'); if (!w) return; const m = Math.ceil(until() / 60000), h = Math.floor(m / 60), some = (n, x) => `${n} ${x}${n === 1 ? '' : 's'}`
  if (m <= 0) { const b = Object.assign(document.createElement('button'), { className: 'go white', textContent: 'Play the new five' }); b.onclick = () => location.reload(); return w.closest('p').replaceWith(b) }
  w.textContent = [h && some(h, 'hour'), m % 60 && some(m % 60, 'minute')].filter(Boolean).join(' and ')
}

// Squares for how close each one was, then a link that shows the real score from the server.
async function share(e) {
  const b = e.currentTarget, squares = state.seen.map(q => q.points >= 75 ? '\u{1F7E9}' : q.points >= 50 ? '\u{1F7E8}' : q.points >= 25 ? '\u{1F7E7}' : '\u{1F7E5}').join(''), text = `How Much?! ${date(state.day)}\n${squares} ${state.total}/${state.of * 100}`, url = `${HOME}?r=${state.code}`
  if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ text, url }); return } catch (x) { if (x.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); b.textContent = 'Copied. Paste it anywhere' } catch { b.textContent = url }
  setTimeout(() => { if (b.isConnected) b.textContent = 'Share your score' }, 4000)
}

// Works out which screen somebody should be on.
function view() {
  if (state.done) return end(); if (state.open) return play(); if (!state.step) return start(); tell(state.seen.at(-1))
}

/* ---------- keys, leaving, and midnight ---------- */
addEventListener('keydown', e => { if (!live || e.metaKey || e.ctrlKey || e.altKey) return; if (/^[\d.]$/.test(e.key)) live.press(e.key); else if (e.key === 'Backspace') live.press('back'); else if (e.key === 'Enter') { e.preventDefault(); live.go() } })
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (live && !live.sent) lock() } else if (state && !live && until() < 0) location.reload() })
addEventListener('pagehide', () => { if (live && !live.sent) lock() })
addEventListener('pageshow', e => { if (e.persisted) location.reload() }) // back with the back button: ask the server where they'd got to
setInterval(() => state && count(), 10000)

/* ---------- off we go ---------- */
async function begin() {
  const code = new URLSearchParams(location.search).get('r')
  const [now, sent] = await Promise.all([ask('now'), /^[A-Z0-9]{8}$/.test(code) ? fetch(`${SERVER}/result/${code}`).then(r => r.ok ? r.json() : null).catch(() => null) : null])
  state = now; dare = sent && { ...sent, code }; view()
}
begin().catch(e => { say(e.message); const b = Object.assign(document.createElement('button'), { className: 'go', textContent: 'Try again' }); b.onclick = () => location.reload(); $('section', main).append(b); if (!(e instanceof Told)) throw e })
