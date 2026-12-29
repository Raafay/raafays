// Everything you see in Alibi, on the phones and on the TV.
// The rules are in rooms/engine.js, the rooms are drawn in house.js, and all the
// victims, alibis, motives and rubbish are in alibi.json.

import { html, useState, useEffect } from './vendor/preact.js'
import { Piece, Icon, Clock, Fit, useNow, play } from './ui.js'
import { FLOOR, Eyes, House, Portrait, RoomArt, inThe, roomName } from './house.js'
import { LIGHTS, lightsTake } from './alibi-rules.js'
import { Btn, HostOnly, Scores, Seated, Secret, Waiting, Watching } from './phone.js'

// ---------- Putting it into words ----------

// Somebody who has left is still part of the story.
const of = (s, id) => s.players.find(p => p.id === id) || {id, on: false, name: 'Someone', piece: 0, ...s.g.cast?.[id]}
const nameOf = (s, id) => of(s, id).name
const list = all => all.length < 2 ? all[0] || '' : all.slice(0, -1).join(', ') + ' and ' + all.at(-1)
const folk = (s, ids) => list(ids.map(id => nameOf(s, id)))
const cap = t => t[0].toUpperCase() + t.slice(1), low = t => t[0].toLowerCase() + t.slice(1)

const kind = f => f.ok ? 'proof' : f.ok === false ? 'motive' : 'rubbish'
const MARK = {proof: 'tick', motive: 'bang', rubbish: 'bin'}
const title = (s, f) => !f.who ? 'Nothing useful' : f.who === s.me ? f.ok ? 'Your alibi checks out' : 'You had a motive' : f.ok ? `${nameOf(s, f.who)}’s alibi checks out` : `${nameOf(s, f.who)} had a motive`
const story = (s, f) => f.ok ? `${f.t}. ${f.who === s.me ? 'You really were' : nameOf(s, f.who) + ' really was'} ${s.g.says[f.who]}.` : `${cap(f.t)}.`
// "Amna’s proof", "your own motive", "half a sandwich"
const thing = (s, f, by = s.me) => !f.who ? low(f.t) : `${f.who === by ? by === s.me ? 'your own' : 'their own' : f.who === s.me ? 'your' : nameOf(s, f.who) + '’s'} ${kind(f)}`

const Clue = ({s, f, by, full, short}) => html`<div class=${'clue ' + kind(f)}><i><${Icon} n=${MARK[kind(f)]} /></i>
  ${f.who && html`<${Piece} i=${of(s, f.who).piece} />`}
  <div><b>${short && f.who ? `${f.ok ? 'Proof' : 'Motive'} for ${nameOf(s, f.who)}` : title(s, f)}</b><p>${full ? story(s, f) : cap(f.t)}</p>${by && html`<small>${by}</small>`}</div></div>`

// It's only what they say they found.
const sources = (s, ids) => 'According to ' + list([...ids.filter(id => id === s.me).map(() => 'you'), ...ids.filter(id => id !== s.me).map(id => nameOf(s, id))])

// ---------- What happens when ----------

// The lights come on one room at a time.
function lighting(s, now) {
  const rooms = s.g.log.at(-1)?.rooms || [], order = rooms.flatMap((r, i) => r.who.length ? [i] : [])
  if (s.phase !== 'talk') return {shown: new Set(order), done: true}
  const t = (now - s.since) / 1000, n = Math.max(0, Math.min(order.length, Math.floor((t - LIGHTS.first) / LIGHTS.each) + 1))
  return {shown: new Set(order.slice(0, n)), current: order[n - 1], done: t >= lightsTake(order.length)}
}
// The votes, then the arrest, then the truth, then what everyone got up to.
export function verdict(s, now) {
  const t = (now - s.since) / 1000
  return {step: t < 4 ? 0 : t < 7.5 ? 1 : 2, tales: Math.max(0, Math.floor((t - 9.5) / 1.1) + 1)}
}

// ---------- Everyone's story, and what's turned up about it ----------

function Suspects({s, light, full}) {
  const g = s.g, last = g.log.length - 1
  const marks = id => g.log.flatMap((h, k) => h.rooms.flatMap((r, i) => r.out?.who === id && (k < last || !light || light.shown.has(i)) ? [{f: r.out, by: r.who, id: r.id, k}] : []))
  return html`<ul class=${'suspects' + (g.in.length > 6 ? ' many' : '')} style=${{'--n': g.in.length}}>${g.in.map(id => {
    const p = of(s, id), found = marks(id)
    return html`<li key=${id}><${Piece} i=${p.piece} off=${!p.on} /><div><b>${id === s.me ? 'You' : p.name}</b><em>“${cap(g.says[id])}”</em>
      ${!full && html`<span class="marks">${found.map(m => html`<span key=${m.k + m.id} class=${'mark ' + kind(m.f)}><${Icon} n=${MARK[kind(m.f)]} />${m.by.map(x => html`<${Piece} key=${x} i=${of(s, x).piece} />`)}</span>`)}</span>`}
      ${full && found.map(m => html`<span key=${m.k + m.id} class=${'mark ' + kind(m.f)}><${Icon} n=${MARK[kind(m.f)]} /><span>${cap(m.f.t)}. <small>${sources(s, m.by)}, in ${inThe(m.id)}</small></span></span>`)}</div></li>`
  })}</ul>`
}

// ---------- On the phone ----------

function Brief({s, send}) {
  const g = s.g, [seen, setSeen] = useState(false), read = g.done.includes(s.me)
  return html`<div class="dead"><${Portrait} look=${g.victim.look} /><div><h1>${g.victim.who} is dead</h1></div></div>
    <p>${g.victim.how}</p>
    <${Secret} secs=${14} peeked=${() => setSeen(true)}>${g.iDidIt
      ? html`<b>You did it</b><span>You’re telling everyone you were ${g.says[s.me]}. That’s a lie, so there’s no proof of it anywhere. Swap whatever clears the others, and don’t get voted out.</span>`
      : html`<b>You didn’t do it</b><span>You really were ${g.says[s.me]}, and there’s proof of it somewhere in the house. Work out who did it.</span>`}<//>
    <div class="dock">${read ? html`<${Waiting} s=${s} ids=${g.in} />` : html`<${Btn} disabled=${!seen} go=${() => send('read')}>${seen ? 'Got it' : 'Look at your card first'}<//>`}</div>`
}

function Search({s, send}) {
  const g = s.g, me = of(s, s.me)
  return html`<div class="topline"><h2>Pick a room</h2><${Clock} s=${s} /></div>
    <p>The lights are out. You can see eyes in the dark, but not whose they are.</p>
    <${House} rooms=${g.rooms} dark inside=${(r, i) => {
      const here = g.at === i, others = r.eyes - here
      return html`<button type="button" key=${r.id} class=${'den' + (here ? ' here' : '')} aria-pressed=${here} aria-label=${`${roomName(r.id)}. ${here ? 'You’re in here' : others ? '' : 'Empty'}${others ? `${here ? ', with' : ''} ${others} ${others > 1 ? 'people' : 'person'}` : ''}`}
        onClick=${() => { navigator.vibrate?.(15); send('go', {v: i}) }}><${RoomArt} id=${r.id} /><b>${roomName(r.id)}</b><span class="floor-folk">${here && html`<${Piece} i=${me.piece} />`}<${Eyes} n=${others} /></span></button>`
    }} />
    <div class="dock"><p class="hint">${g.at == null ? FLOOR[g.floor] + '. Tap one to go in.' : `You’re in ${inThe(g.rooms[g.at].id)}. You can move until everyone’s picked.`}</p></div>`
}

const LEAVE = {proof: 'Proof', motive: 'A motive', rubbish: 'Rubbish'}
function Find({s, send}) {
  const g = s.g, [swapping, setSwapping] = useState(false), [k, setK] = useState('proof'), [id, setId] = useState(null)
  if (g.at == null) return html`<${Seated} s=${s} left="You stayed in the hall" note="You didn’t go anywhere, so you didn’t find anything." />`
  const room = inThe(g.rooms[g.at].id), f = g.found, others = folk(s, g.with)
  if (g.chose) return html`<div class="middle"><${Piece} i=${of(s, s.me).piece} cls="big" look=${1} /><h2>${g.chose.out ? 'Swapped' : 'Handed in'}</h2>
      <p>${g.chose.out ? 'This is what you left. Remember it, in case somebody asks.' : 'The lights will be back on in a second.'}</p>${g.chose.out && html`<${Clue} s=${s} f=${g.chose.out} full />`}</div>`
  if (swapping) {
    const same = kind(f) === k && (k === 'rubbish' || f.who === id), ready = !same && (k === 'rubbish' || id)
    return html`<div class="topline"><h2>Leave what instead?</h2><${Clock} s=${s} /></div>
      <div class="pills">${Object.entries(LEAVE).map(([v, text]) => html`<button type="button" key=${v} class=${v === k ? 'on' : ''} aria-pressed=${v === k} onClick=${() => setK(v)}>${text}</button>`)}</div>
      ${k !== 'rubbish' && html`<h3>${k === 'proof' ? 'Whose name do you want to clear?' : 'Who do you want to blame?'}</h3>
        <div class="faces">${g.in.map(x => html`<button type="button" key=${x} class=${x === id ? 'on' : ''} aria-pressed=${x === id} onClick=${() => setId(x)}><${Piece} i=${of(s, x).piece} /><span>${x === s.me ? 'You' : nameOf(s, x)}</span></button>`)}</div>`}
      <p class="hint left">${same ? 'That’s what you found. Pick something else.' : k === 'rubbish' ? 'Everyone will think there was nothing useful in here.' : !id ? k === 'proof' ? 'It’ll look just like the real thing.' : 'We’ll make up a reason.' : k === 'proof' ? `Everyone will see that ${id === s.me ? 'you really were' : nameOf(s, id) + ' really was'} ${g.says[id]}.` : `Everyone will see a reason why ${id === s.me ? 'you' : nameOf(s, id)} did it.`}</p>
      <div class="dock row"><button class="btn quiet" onClick=${() => setSwapping(false)}>Back</button><${Btn} disabled=${!ready} go=${() => send('swap', {k, id: k === 'rubbish' ? undefined : id})}>Leave this<//></div>`
  }
  return html`<div class="topline"><h2>${cap(room)}</h2><${Clock} s=${s} /></div>
    <div class="torch"><${RoomArt} id=${g.rooms[g.at].id} /><i></i><span class="floor-folk"><${Piece} i=${of(s, s.me).piece} look=${1} />${g.with.map(x => html`<${Piece} key=${x} i=${of(s, x).piece} look=${-1} />`)}</span></div>
    <${Clue} s=${s} f=${f} full />
    <p>${g.with.length ? `${others} can see this too.` : 'Nobody else has seen this.'}${g.k === 0 ? ' Everyone sees what’s handed in once the lights are on.' : ''}</p>
    <div class="dock row"><button class="btn quiet" onClick=${() => setSwapping(true)}>Swap it</button><${Btn} go=${() => send('keep')}>Hand it in<//></div>`
}

// Your phone is the only one that knows what you really found, or what you left there instead.
const shownAs = (s, x) => s.g.log[x.k].rooms.find(r => r.id === x.id)
const again = (s, x) => { const {out} = shownAs(s, x); return !!x.mine && (out.t !== x.mine.t || out.who !== x.mine.who) }
function Alarm({s, x}) {
  const others = shownAs(s, x).who.filter(id => id !== s.me)
  useEffect(() => { navigator.vibrate?.([90, 70, 90, 70, 200]) }, [])
  return html`<div class="alarm"><h2>That’s not what you ${x.mine ? 'left' : 'found'}</h2><p>${x.mine ? `You left ${thing(s, x.mine)} in ${inThe(x.id)}. Then somebody swapped it again` : `You found ${thing(s, x.real)} in ${inThe(x.id)}. Somebody swapped it`}, and ${others.length > 1 ? `it was ${others.slice(0, -1).map(id => nameOf(s, id)).join(', ')} or ${nameOf(s, others.at(-1))}` : `only ${nameOf(s, others[0])} was in there with you`}.</p></div>`
}
const Notes = ({s}) => s.g.saw.length > 0 && html`<div class="notes"><h3>What you’ve seen for yourself</h3><ul>${s.g.saw.map(x => html`<li key=${x.k + x.id}><b>${roomName(x.id)}</b><span>${cap(thing(s, x.real))}${x.mine ? html`<em>You left ${thing(s, x.mine)} instead${again(s, x) ? ', and somebody swapped it again' : ''}</em>` : x.off ? html`<em>Somebody swapped it</em>` : ''}</span></li>`)}</ul></div>`

function Talk({s, send}) {
  const g = s.g, light = lighting(s, useNow(300)), last = g.k === g.of - 1, now = g.saw?.find(x => x.k === g.k), rooms = g.log.at(-1).rooms
  if (s.tv && !light.done) return html`<${Seated} s=${s} left="Look at the TV" />`
  return html`<div class="topline"><h2>Who’s lying?</h2><${Clock} s=${s} max=${g.secs} /></div>
    ${now?.off && (!now.mine || again(s, now)) && html`<${Alarm} s=${s} x=${now} />`}
    ${!s.tv && html`<div class="handed"><h3>${FLOOR[g.log.at(-1).floor]}</h3>${rooms.map(r => r.who.length ? html`<${Clue} key=${r.id} s=${s} f=${r.out} by=${`${sources(s, r.who)}, in ${inThe(r.id)}`} />` : '')}
      ${rooms.some(r => !r.who.length) && html`<p class="hint left">Nobody looked in ${list(rooms.filter(r => !r.who.length).map(r => inThe(r.id)))}.</p>`}</div>`}
    ${!g.watching && html`<${Notes} s=${s} />`}
    <h3>Where everyone says they were</h3><${Suspects} s=${s} full />
    ${!g.watching && html`<${Secret}><b>${g.iDidIt ? 'You did it' : 'You didn’t do it'}</b><span>${g.iDidIt ? 'You say you were' : 'You were'} ${g.says[s.me]}.</span><//>`}
    <div class="dock"><${HostOnly} s=${s} waiting=${last ? `Talk it out. ${nameOf(s, s.host)} starts the vote.` : `Talk it out. ${nameOf(s, s.host)} puts the lights out again.`}><${Btn} go=${() => send('next')}>${last ? 'Time to vote' : 'Lights out'}<//><//></div>`
}

function Vote({s, send}) {
  const g = s.g, [chosen, choose] = useState(null), pick = chosen || g.mine
  const count = (id, ok) => g.log.reduce((n, h) => n + h.rooms.filter(r => r.out?.who === id && r.out.ok === ok).length, 0)
  return html`<div class="topline"><h2>Who did it?</h2><${Clock} s=${s} /></div>
    <div class="choices">${g.in.filter(id => id !== s.me).map(id => html`<button key=${id} type="button" class=${'person' + (pick === id ? ' on' : '')} aria-pressed=${pick === id} onClick=${() => choose(id)}><${Piece} i=${of(s, id).piece} /><span>${nameOf(s, id)}<small>“${cap(g.says[id])}”</small></span>
      ${['proof', 'motive'].map(k => { const n = count(id, k === 'proof'); return n > 0 && html`<i class=${'mark ' + k} aria-label=${`${n} ${k}`}><${Icon} n=${MARK[k]} />${n > 1 && n}</i>` })}</button>`)}</div>
    <${Notes} s=${s} />
    <div class="dock">${g.mine && (!chosen || chosen === g.mine) ? html`<p class="hint strong">You voted for ${nameOf(s, g.mine)}</p><${Waiting} s=${s} ids=${g.in} />`
      : html`<${Btn} disabled=${!chosen} go=${() => send('cast', {id: chosen})}>${chosen ? `Vote for ${nameOf(s, chosen)}` : 'Pick someone'}<//>`}</div>`
}

// "Amna found Bilal’s proof in the pantry, and blamed Hana instead."
function tales(s) {
  const g = s.g, them = id => id === s.me ? 'You' : nameOf(s, id)
  const did = (f, by) => !f.who ? `left ${low(f.t)}` : f.who !== by ? `${f.ok ? 'cleared' : 'blamed'} ${f.who === s.me ? 'you' : nameOf(s, f.who)}` : f.ok ? `cleared ${by === s.me ? 'your' : 'their'} own name` : `blamed ${by === s.me ? 'yourself' : 'themselves'}`
  const lies = g.lies.map(x => ({id: x.by, bad: x.by === g.killer, text: `${them(x.by)} found ${thing(s, x.was, x.by)} in ${inThe(x.id)}, and ${did(x.out, x.by)} instead.${x.then ? ` Then ${x.then === s.me ? 'you' : nameOf(s, x.then)} swapped it again.` : ''}`}))
  return [...lies.filter(x => x.bad), ...lies.filter(x => !x.bad), ...g.missed.map(x => ({id: x.who, missed: true, text: `Nobody looked in ${inThe(x.id)}. That’s where ${x.who === s.me ? 'your' : nameOf(s, x.who) + '’s'} proof was.`}))]
}
function ending(s) {
  const g = s.g, killer = nameOf(s, g.killer), lie = `${g.killer === s.me ? 'You were' : killer + ' was'} never ${g.says[g.killer]}.`
  if (g.win === 'group') return g.killer === s.me ? `They saw through you. ${lie}` : `You caught the killer. ${lie}`
  const free = g.killer === s.me ? 'You got away with it.' : `${killer} got away with it.`
  return g.accused ? `${g.accused === s.me ? 'They arrested you, and you really were' : `${g.killer === s.me ? 'They' : 'You'} arrested ${nameOf(s, g.accused)}, who really was`} ${g.says[g.accused]}. ${free}` : `${Object.keys(g.tally).length ? 'The vote was a tie' : 'Nobody voted'}, so nobody was arrested. ${free}`
}

function Result({s, send}) {
  const g = s.g, me = g.killer === s.me, now = useNow(300), right = g.votes[s.me] === g.killer, clean = !g.tally[s.me]
  if (s.tv && verdict(s, now).step < 2) return html`<${Seated} s=${s} left="Look at the TV" />`
  const why = me ? g.win === 'killer' && ['You got away with it', 3] : g.win === 'group' && [right ? 'You voted for the killer' : 'The killer was caught', right ? 2 : 1]
  return html`<div class="middle tight"><${Piece} i=${of(s, g.killer).piece} cls="big" /><h1>${me ? g.win === 'killer' ? 'You got away with it' : 'You got caught' : `${nameOf(s, g.killer)} did it`}</h1><p>${ending(s)}</p></div>
    ${!g.watching && html`<ul class="gains">${why && html`<li>${why[0]}<b>+${why[1]}</b></li>`}${g.gain[s.me] > (why ? why[1] : 0) && clean && html`<li>Nobody voted for you<b>+1</b></li>`}${!g.gain[s.me] && html`<li>${right && !me ? 'You were right, but not enough people agreed' : 'No points this time'}<b>0</b></li>`}</ul>`}
    <div class="notes"><h3>What went on in the dark</h3><ul class="tales">${tales(s).map((x, i) => html`<li key=${i}><${Piece} i=${of(s, x.id).piece} /><span>${x.text}</span></li>`)}${!g.lies.length && html`<li><span>Nobody swapped anything. Not even the killer.</span></li>`}</ul></div>
    <${Scores} s=${s} />
    <div class="dock row"><${HostOnly} s=${s}><${Btn} cls="quiet" go=${() => send('lobby')}>Change game<//><${Btn} go=${() => send('next')}>Next case<//><//></div>`
}

export function AlibiPhone(props) {
  const {s} = props
  if (s.g.watching && ['brief', 'search', 'find', 'vote'].includes(s.phase)) return html`<${Watching} text="They’re in the middle of a case. You’ll be in the next one." />`
  const Screen = {brief: Brief, search: Search, find: Find, talk: Talk, vote: Vote, result: Result}[s.phase]
  return html`<${Screen} ...${props} />`
}

// ---------- On the TV ----------

const Top = ({s, left, max}) => html`<header><h3>${left}</h3><${Clock} s=${s} max=${max} /></header>`

function Arrest({s, step}) {
  const g = s.g, up = Object.keys(g.tally).sort((a, b) => g.tally[b] - g.tally[a])
  if (step === 0) return html`<div class="centre"><h1>The votes are in</h1><div class=${'ballot n' + Math.min(6, up.length)}>${up.map(id => html`<div key=${id}><${Piece} i=${of(s, id).piece} cls="giant" /><b>${nameOf(s, id)}</b><p>${Object.keys(g.votes).filter(v => g.votes[v] === id).map(v => html`<${Piece} key=${v} i=${of(s, v).piece} />`)}</p></div>`)}</div>${!up.length && html`<p class="line">Nobody voted for anybody.</p>`}</div>`
  return g.accused ? html`<div class="centre"><div class="cell-door"><${Piece} i=${of(s, g.accused).piece} cls="giant" /><i></i></div><h1 class="huge">${nameOf(s, g.accused)} is under arrest</h1><p class="line">But did you get the right person?</p></div>`
    : html`<div class="centre"><h1 class="huge">${up.length ? 'It’s a tie' : 'Nobody’s guilty?'}</h1><p class="line">So nobody’s under arrest, and somebody’s got away with murder.</p></div>`
}

export function AlibiTV({s}) {
  const g = s.g, now = useNow(150), phase = s.phase, light = phase === 'talk' ? lighting(s, now) : null, end = phase === 'result' ? verdict(s, now) : null
  const host = nameOf(s, s.host), blackout = `Blackout ${g.k + 1} of ${g.of}: ${(FLOOR[g.floor] || '').toLowerCase()}`
  const lit = light?.shown.size || 0, rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  useEffect(() => { if (lit) play('lock') }, [lit])
  useEffect(() => { if (end?.step === 1) play('dark'); if (end?.step === 2) play(g.win === 'group' ? 'win' : 'bad') }, [end?.step])

  if (phase === 'brief') return html`<${Top} s=${s} left=${g.n > 1 ? `Case ${g.n}` : 'Alibi'} /><div class="scene-of-crime"><div><${Portrait} look=${g.victim.look} /><h1 class="headline"><${Fit} text=${`${g.victim.who} is dead`} lines=${3} lead=${.96} max=${6 * rem} /></h1><p class="line">${g.victim.how}</p></div>
      <div><h2>Where was everyone at midnight?</h2><${Suspects} s=${s} /></div></div><p class="nextup">One of these is a lie. Check your card on your phone.</p>`

  if (g.rooms) return html`<${Top} s=${s} left=${blackout} /><div class="outside"><${House} rooms=${g.rooms} dark inside=${r => html`<div key=${r.id} class="den"><${RoomArt} id=${r.id} /><b>${roomName(r.id)}</b><span class="floor-folk"><${Eyes} n=${r.eyes} /></span></div>`} /></div>
      <p class="nextup">${phase === 'search' ? 'The lights are out. Pick a room on your phone.' : 'Everyone’s having a look around. No talking.'}</p>`

  if (phase === 'talk') {
    // First the whole screen, one room at a time. Then it moves over to make space for the suspects.
    const {rooms} = g.log.at(-1), last = g.k === g.of - 1
    return html`<${Top} s=${s} left=${blackout} max=${g.secs} /><div class=${'outside' + (light.done ? ' with-suspects' : '')}><${House} rooms=${rooms} inside=${(r, i) => {
        const on = light.shown.has(i)
        return html`<div key=${r.id} class=${'den' + (on ? light.current === i && !light.done ? ' now' : '' : ' unlit')}><${RoomArt} id=${r.id} /><b>${roomName(r.id)}</b>
          ${on ? html`<${Clue} s=${s} f=${r.out} short=${light.done && rooms.length > 4} /><span class="floor-folk">${r.who.map(id => html`<${Piece} key=${id} i=${of(s, id).piece} />`)}</span>` : (light.done || !r.who.length) && html`<p class="nobody">Nobody looked in here</p>`}</div>`
      }} />${light.done && html`<div class="board-side"><${Suspects} s=${s} light=${light} /></div>`}</div>
      ${light.done && html`<p class="nextup">Who’s lying? ${host}, tap ${last ? 'Time to vote' : 'Lights out'} when you’ve talked enough</p>`}`
  }

  if (phase === 'vote') return html`<${Top} s=${s} left="Alibi" /><div class="scene-of-crime vote"><div><h1 class="huge">Who did it?</h1><p class="line">Vote on your phone. If it’s a tie, nobody’s arrested and the killer gets away.</p></div><div><${Suspects} s=${s} /></div></div>`

  if (end.step < 2) return html`<${Top} s=${s} left="Alibi" /><${Arrest} s=${s} step=${end.step} />`
  const all = tales(s), fits = 5, shown = all.length > fits ? all.slice(0, fits - 1) : all
  return html`<${Top} s=${s} left="Alibi" /><div class="split truth"><div><${Piece} i=${of(s, g.killer).piece} cls="giant" look=${1} /><h1 class="headline"><${Fit} text=${g.win === 'group' ? `${nameOf(s, g.killer)} did it` : `It was ${nameOf(s, g.killer)}`} lines=${3} lead=${.96} max=${7.600 * rem} /></h1><p class="line">${ending(s)}</p></div>
    <div><h2>What went on in the dark</h2><ul class="tales">${shown.slice(0, end.tales).map((x, i) => html`<li key=${i} class=${x.bad ? 'bad' : ''}><${Piece} i=${of(s, x.id).piece} shut=${x.missed} /><span>${x.text}</span></li>`)}
      ${!g.lies.length && end.tales > 0 && html`<li><span>Nobody swapped anything. Not even the killer.</span></li>`}${all.length > shown.length && end.tales > shown.length && html`<li><span>And ${all.length - shown.length} more on your phones.</span></li>`}</ul>
      <p class="nextup">${host}, tap Next case to play again</p></div></div>`
}
