// The screens for plates and the ranking: typing in a plate, choosing whose plate to ride under, the high scores and the fastest times.
// Each is one function that opens a dialog. What it gives back can be awaited, and comes when the dialog closes. Styles are in plates.css.
import { check, face, plate, MOST } from './plates.js'
import { ROADS } from './stops.js'
import { timed } from './places.js'
import * as scores from './scores.js'

// A piece of the page: h('button', { className: 'pl-main', onclick: go }, 'Claim it')
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in el) el[k] = v; else if (v != null) el.setAttribute(k, v)
  el.append(...kids.flat().filter(k => k != null && k !== false)); return el
}
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>', DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>'

// Opens a dialog. `fill` gets the box to put things in and a way to close it with an answer.
function open(name, label, fill) {
  return new Promise(done => {
    let answer = null; const box = h('div', { className: 'pl-in' }), d = h('dialog', { className: `pl ${name}`, 'aria-label': label }, h('button', { className: 'pl-shut', type: 'button', 'aria-label': 'Close', innerHTML: CROSS, onclick: () => d.close() }), box)
    d.addEventListener('close', () => { d.remove(); scrollTo(0, 0); done(answer) }); d.addEventListener('click', e => { if (e.target === d) d.close() }) // phones can leave the page pushed up after typing
    document.body.append(d); d.showModal(); fill(box, a => { answer = a; d.close() })
  })
}

/* ---------- typing a plate ---------- */
// The plate on the back of a motorbike, big. `cursor` is where the next letter goes, `pressed` one that has just gone in.
function bigPlate(text, { cursor = -1, settled = true, pressed = -1 } = {}) {
  const f = face(text, { bike: true, typing: !settled }), ghost = text ? [] : face('AB12 CDE', { bike: true }).marks, put = (m, more = '') => `<g transform="translate(${m.x} ${m.y})"><path d="${m.d}"${more}/></g>`
  const on = [...f.marks, ...ghost], next = on[Math.min(cursor, f.marks.length)] || on.at(-1), x = cursor < f.marks.length || ghost.length ? next.x - f.gap / 2 : next.x + next.w + f.gap / 2
  return `<svg viewBox="0 0 ${f.w} ${f.h}"><rect class="edge" x="3.5" y="3.5" width="${f.w - 7}" height="${f.h - 7}" rx="6"/><g opacity=".17">${ghost.map(m => put(m)).join('')}</g>${f.marks.map((m, i) => put(m, i === pressed ? ' class="new"' : '')).join('')}${cursor < 0 ? '' : `<rect class="caret" x="${(x - 1.5).toFixed(1)}" y="${next.y}" width="3" height="${f.tall}"/>`}</svg>`
}
// It types like a real one too. An ordinary text box lies over it, see-through, so the phone's own keyboard, paste and arrow
// keys all work, and the plate underneath shows what is in it.
function plateField(value = '') {
  const input = h('input', { type: 'text', value, maxLength: 10, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'go', 'autocorrect': 'off', 'aria-label': 'Number plate', 'aria-describedby': 'pl-hint' }), show = h('span', { className: 'pl-face', 'aria-hidden': 'true' })
  const letters = v => v.toUpperCase().replace(/[^A-Z0-9]/g, ''); let was = letters(value), settled = !!value
  function paint() {
    let text = letters(input.value); if (text.length > 7) { const at = input.selectionEnd - 1; text = was.length === 7 ? was : text.slice(0, 7); input.value = text; input.setSelectionRange(at, at) } // full
    if (text !== was) settled = false // the final spacing only goes on once they have stopped
    const at = letters(input.value.slice(0, input.selectionEnd ?? 10)).length; show.innerHTML = bigPlate(text, { cursor: at, settled, pressed: text.length > was.length && at === text.length ? at - 1 : -1 }); was = text
  }
  for (const e of ['input', 'focus', 'keyup', 'pointerup', 'select']) input.addEventListener(e, paint)
  input.addEventListener('blur', () => { settled = true; paint() }); paint()
  return { el: h('label', { className: 'pl-type' }, show, input), input, get text() { return input.value } }
}

// Claims a new plate, or brings one here from another phone. Gives back the plate, or null if they close it.
export const claimScreen = ({ bringing = false, text = '' } = {}) => open('pl-claim', 'Your number plate', (box, close) => {
  const field = plateField(text), title = h('h2'), hint = h('p', { className: 'pl-hint', id: 'pl-hint', role: 'alert' }), note = h('p', { className: 'pl-note' }), go = h('button', { className: 'pl-main' }), other = h('button', { className: 'pl-link', type: 'button', onclick: () => mode(!bringing) })
  const code = h('input', { type: 'text', className: 'pl-code', maxLength: 9, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'go', placeholder: 'XXXX XXXX', oninput: () => { hint.textContent = ''; const c = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), end = code.selectionEnd === code.value.length; if (end) code.value = c.length > 4 ? c.slice(0, 4) + ' ' + c.slice(4) : c } }), codeRow = h('label', { className: 'pl-coderow' }, 'Code from the other phone', code)
  function mode(b) {
    bringing = b; title.textContent = b ? 'Bring your plate here' : 'Your number plate'; codeRow.hidden = !b; go.textContent = b ? 'Bring it here' : 'Claim it'; other.textContent = b ? 'Claim a new plate' : 'It\u2019s on another phone'; hint.textContent = ''
    note.textContent = b ? 'The code is on the other phone. Open the plates there and tap the dots beside yours.' : 'Your plate shows on the ranking for anyone to see, so don\u2019t use one that isn\u2019t yours.'
  }
  let later = 0; const wrong = () => { const r = check(field.text); return r.say && !/finished|Type a/.test(r.say) ? r.say : '' }
  field.input.addEventListener('input', () => { hint.textContent = ''; clearTimeout(later); later = setTimeout(() => { hint.textContent = wrong() }, 900) }) // says what is wrong once they stop, but doesn't nag them to finish
  const form = h('form', { className: 'pl-form', noValidate: true, onsubmit: async e => {
    e.preventDefault(); clearTimeout(later); const r = check(field.text); if (r.say) { hint.textContent = r.say; field.input.focus(); return }
    if (bringing && code.value.replace(/\s/g, '').length < 8) { hint.textContent = 'The code has 8 letters and numbers.'; code.focus(); return }
    go.disabled = true; hint.textContent = ''
    try { const p = bringing ? await scores.bring(field.text, code.value) : await scores.claim(field.text); if (box.isConnected) owned(p) } catch (e) {
      hint.textContent = e.say; if (e.about === 'taken') { mode(true); hint.textContent = 'Taken. If it\u2019s yours, type its code.'; code.focus() } else (e.about === 'code' ? code : field.input).focus()
    } finally { go.disabled = false }
  } }, title, field.el, hint, codeRow, note, go, other)
  function owned(p) { // theirs now, so show the code that gets it back
    document.activeElement?.blur(); box.replaceChildren(h('h2', {}, 'It\u2019s yours'), h('span', { className: 'pl-type', role: 'img', 'aria-label': face(p).text }, h('span', { className: 'pl-face', innerHTML: bigPlate(p) })), codeCard(p, 'This code brings your plate back if you change phone, or if this one forgets it. Keep it somewhere safe and private.'), h('button', { className: 'pl-main', type: 'button', onclick: () => close(p) }, 'Done')); box.querySelector('.pl-main').focus()
  }
  box.append(form); mode(bringing); field.input.focus()
})

// The code that moves a plate, with a button to copy it.
function codeCard(p, words) {
  const code = h('b', { className: 'pl-secret' }, scores.code(p)), copy = h('button', { className: 'pl-small', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(scores.code(p)); copy.textContent = 'Copied' } catch { getSelection().selectAllChildren(code) } } }, 'Copy')
  return h('div', { className: 'pl-card' }, h('p', {}, words), h('p', { className: 'pl-pair' }, code, copy))
}

/* ---------- whose plate ---------- */
export const moved = gone => `${gone.map(p => face(p).text).join(' and ')} ${gone.length > 1 ? 'have' : 'has'} moved to another phone.`
// The plates on this phone. Tap one to ride under it. Gives back the plate in use, or null if there isn't one.
export async function platesScreen() {
  if (!scores.plates().length) return claimScreen()
  let adding = null; await open('pl-plates', 'Plates on this phone', (box, close) => {
    const list = h('ul'), hint = h('p', { className: 'pl-hint', role: 'alert' }), room = h('p', { className: 'pl-note' }), add = h('button', { className: 'pl-main', type: 'button', onclick: () => { close(null); adding = claimScreen() } }, 'Add a plate'); let shown = null
    function fill() {
      const n = scores.plates().length; add.hidden = n >= MOST; room.textContent = n < MOST ? `${n} of ${MOST} plates on this phone` : `That\u2019s all ${MOST} plates one phone can hold. Give one up to add another.`
      list.replaceChildren(...scores.plates().map(p => {
        const mine = p === scores.mine.plate, more = shown === p
        return h('li', { className: mine ? 'on' : '' }, h('button', { className: 'pl-pick', type: 'button', 'aria-pressed': String(mine), onclick: () => { scores.choose(p); close(p) } }, plate(p), mine && h('span', { className: 'pl-tick' }, 'Riding')),
          h('button', { className: 'pl-dots', type: 'button', 'aria-label': `More about ${face(p).text}`, 'aria-expanded': String(more), innerHTML: DOTS, onclick: () => { shown = more ? null : p; fill() } }), more && details(p))
      }))
    }
    function details(p) {
      const el = h('div', { className: 'pl-more' }), give = h('button', { className: 'pl-small', type: 'button', onclick: () => el.replaceChildren(h('p', {}, 'Its scores and times come off the ranking, and anyone can claim it.'), h('p', { className: 'pl-pair' },
        h('button', { className: 'pl-small', type: 'button', onclick: async () => { try { await scores.giveUp(p); shown = null; if (scores.plates().length) fill(); else close(null) } catch (e) { hint.textContent = e.say } } }, 'Give it up'), h('button', { className: 'pl-small', type: 'button', onclick: fill }, 'Keep it'))) }, 'Give it up')
      const swap = h('button', { className: 'pl-small', type: 'button', onclick: async () => { try { await scores.newCode(p); fill() } catch (e) { hint.textContent = e.say } } }, 'New code')
      el.append(codeCard(p, 'To move this plate to another phone, type this code there. It works once. Keep it private.'), h('p', { className: 'pl-pair' }, swap, give)); return el
    }
    fill(); box.append(h('h2', {}, 'Who\u2019s riding?'), list, hint, room, add)
    scores.refresh().then(gone => { if (!gone.length || !box.isConnected) return; hint.textContent = moved(gone); fill() }).catch(() => { })
  })
  await adding; return scores.mine.plate
}

/* ---------- the ranking ---------- */
const line = text => h('p', { className: 'pl-line' }, text)
// `road` in here is a whole road, or a stretch of one for a timed ride between two places.
const miles = road => { const s = timed(road).stops, m = (s.at(-1).s - s[0].s) / 1609.344; return m < 30 ? m.toFixed(1) : String(Math.round(m)) }, ROAD = road => ROADS[timed(road).road]
const way = road => { const s = timed(road).stops, a = s[0].name, b = s.at(-1).name; return a === b ? `One lap from ${a}` : `${a} to ${b}` }

// The table itself, as a road sign: green for an A road, blue for a motorway. The rows have either times or points. Also for the results screen: board(result.rows, 'm62').
export function board(rows, road, empty = 'No one has finished this road yet. Be the first.', bare) { // bare: without the name of the road at the top
  const list = h('ol'); let was = 0
  for (const r of rows || []) {
    if (r.place > was + 1 && was) list.append(h('li', { className: 'gap', role: 'presentation' })); was = r.place
    list.append(h('li', { className: r.me ? 'me' : '' }, h('span', { className: 'place' }, String(r.place)), plate(r.plate, { small: true }), h('span', { className: 'time' }, h('b', {}, r.points != null ? r.points.toLocaleString('en-GB') : scores.clock(r.ms)))))
  }
  return h('div', { className: `pl-board ${ROAD(road).label[0] === 'M' ? 'blue' : 'green'}` }, bare ? '' : h('p', { className: 'pl-way' }, h('span', {}, way(road)), h('span', {}, `${miles(road)} miles`)), rows?.length ? list : line(empty))
}

export const rankingScreen = (road = scores.mine.lookedAt || 'a406', kind = 'high') => open('pl-ranking', 'Ranking', box => {
  let when = 'all', turn = 0; const part = timed(road).way ? road : '', hold = h('div', { className: 'pl-hold' }), NONE = { high: ['No one has a score on this road yet. Be the first.', 'No one has scored on this road this week.'], time: ['No one has finished this ride yet. Be the first.', 'No one has finished this ride this week.'] }
  const kinds = [['high', 'High score'], ['time', 'Time trial']].map(([k, t]) => h('button', { type: 'button', onclick: () => { kind = k; show(k === 'high' ? timed(road).road : part && timed(part).road === road ? part : road, when) } }, t))
  const tabs = Object.entries(ROADS).map(([id, r]) => h('button', { className: `pl-tab ${r.label[0] === 'M' ? 'blue' : 'green'}`, type: 'button', onclick: () => show(id, when) }, r.label)), whens = [['all', 'All time'], ['week', 'This week']].map(([w, t]) => h('button', { type: 'button', onclick: () => show(road, w) }, t)), both = part ? [[part, way(part)], [timed(part).road, `The whole ${ROAD(part).label}`]].map(([id, t]) => h('button', { type: 'button', onclick: () => show(id, when) }, t)) : null, choice = both && h('div', { className: 'pl-when', role: 'group', 'aria-label': 'Which ride' }, both) // the stretch they have picked, or all of that road
  async function show(id, w) {
    const mine = ++turn, whole = timed(id).road; road = id; when = w; scores.keep({ lookedAt: whole }); Object.keys(ROADS).forEach((k, i) => tabs[i].setAttribute('aria-pressed', String(k === whole))); if (both) { choice.hidden = kind !== 'time' || whole !== timed(part).road; both.forEach((b, i) => b.setAttribute('aria-pressed', String((i ? whole : part) === id))) } whens.forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'week' : 'all') === w))); kinds.forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'time' : 'high') === kind)))
    const slow = setTimeout(() => { if (mine === turn) hold.replaceChildren(board(null, id, 'Loading')) }, hold.children.length ? 350 : 0)
    try { const { rows } = await scores.table(id, w, kind); if (mine === turn) hold.replaceChildren(board(rows, id, NONE[kind][w === 'week' ? 1 : 0])) } catch (e) { if (mine === turn) hold.replaceChildren(board(null, id, e.say)) } finally { clearTimeout(slow) }
  }
  box.append(h('div', { className: 'pl-tabs', role: 'group', 'aria-label': 'Road' }, tabs), h('div', { className: 'pl-when', role: 'group', 'aria-label': 'Kind of ride' }, kinds), ...choice ? [choice] : [], h('div', { className: 'pl-when', role: 'group', 'aria-label': 'Since when' }, whens), hold); show(road, when)
})
