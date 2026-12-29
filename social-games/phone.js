// What each player sees on their own phone. It works without a TV too.

import { html, useState, useEffect, useLayoutEffect, useRef, useMemo } from './vendor/preact.js'
import { GAMES, Piece, Who, Icon, Clock, Fit, Canvas, PENS, useNow, secondsLeft, names, ranking, revealSteps, fit, play } from './ui.js'
import { SIZE, BONUS, VALUE, judge } from './tiles-rules.js'
import { CATEGORIES } from './quiz-list.js'
import { AlibiPhone } from './alibi.js'

const of = (s, id) => s.players.find(p => p.id === id)
const nameOf = (s, id) => of(s, id)?.name || 'Someone'
const isHost = s => s.host === s.me

export function Btn({go, cls = '', disabled, children}) {
  const [busy, setBusy] = useState(false), alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  const tap = async () => {
    if (busy) return
    setBusy(true)
    try { await go() } finally { if (alive.current) setBusy(false) }
  }
  return html`<button type="button" class=${'btn ' + cls} disabled=${disabled || busy} onClick=${tap}>${children}</button>`
}
export const HostOnly = ({s, children, waiting}) => isHost(s) ? children : html`<p class="hint">${waiting || `Waiting for ${nameOf(s, s.host)} to carry on.`}</p>`
export const Watching = ({text}) => html`<div class="middle"><h2>You’re in</h2><p>${text}</p></div>`
export const Seated = ({s, left, note}) => html`<div class="middle"><${Piece} i=${of(s, s.me).piece} cls="big" look=${1} /><h2>${left}</h2>${note && html`<p>${note}</p>`}</div>`
export const Waiting = ({s, ids}) => {
  const slow = ids.filter(id => of(s, id) && !s.g.done.includes(id))
  return html`<p class="hint">${slow.length > 3 ? `Waiting for ${slow.length} people` : slow.length ? 'Waiting for ' + names(s, slow) : 'That’s everyone'}</p>`
}

// ---------- Lobby ----------

const SETTINGS = {
  alibi: [['talk', 'Time to talk after each blackout', {45: '45 sec', 75: '75 sec', 120: '2 min'}]],
  quiz: [['rounds', 'Questions', {5: '5', 10: '10', 15: '15', 20: '20'}], ['secs', 'Time to answer', {10: '10 sec', 15: '15 sec', 25: '25 sec'}]],
  spy: [['mins', 'Time to talk', {4: '4 min', 6: '6 min', 8: '8 min', 10: '10 min'}]],
  bluff: [['rounds', 'Questions', {3: '3', 5: '5', 8: '8'}], ['kind', 'Type', {mix: 'Mixed', words: 'Weird words', facts: 'Odd facts'}]],
  forehead: [['secs', 'Time each', {45: '45 sec', 60: '60 sec', 90: '90 sec'}], ['pack', 'Cards', Object.fromEntries(['Mixed', 'Animals', 'Food', 'Places', 'Jobs', 'Around the house', 'Act it out'].map(x => [x, x]))]],
  tiles: [['secs', 'Time each turn', {60: '1 min', 90: '1½ min', 150: '2½ min'}], ['length', 'Game', {short: 'Short, 6 turns each', long: 'Until the letters run out'}], ['sides', 'Sides', {auto: 'Automatic', solo: 'On your own', teams: 'Teams'}]],
  sketch: [['secs', 'Time to draw', {60: '60 sec', 80: '80 sec', 120: '2 min'}], ['turns', 'Turns each', {1: '1', 2: '2'}]]
}

export function Lobby({s, send, share}) {
  const host = isHost(s), here = s.players.filter(p => p.on).length, short = (GAMES[s.game].min || 3) - here
  const values = s.opts
  return html`
    ${s.note && html`<p class="note">${s.note}</p>`}
    <div class="lobby-top">
      <button class="me" onClick=${() => send('piece')} aria-label="Change your piece"><${Piece} i=${of(s, s.me).piece} cls="big" /></button>
      <div><h1>${GAMES[s.game].name}</h1><p>${GAMES[s.game].line}</p></div>
    </div>
    ${host ? html`
      <div class="picker" role="group" aria-label="Choose a game">
        ${Object.entries(GAMES).map(([id, g]) => html`<button key=${id} data-game=${id} class=${id === s.game ? 'on' : ''} aria-pressed=${id === s.game} onClick=${() => send('game', {v: id})}>${g.name}</button>`)}
      </div>
      ${s.game === 'quiz' && html`<fieldset class="setting"><legend>Categories</legend><${Categories} s=${s} send=${send} /></fieldset>`}
      ${SETTINGS[s.game].map(([k, label, choices]) => html`<fieldset key=${s.game + k} class="setting"><legend>${label}</legend><div class="pills">
        ${Object.entries(choices).map(([v, text]) => html`<button type="button" key=${v} class=${String(values[k]) === v ? 'on' : ''} aria-pressed=${String(values[k]) === v}
          onClick=${() => send('opt', {k, v: /^\d+$/.test(v) ? Number(v) : v})}>${text}</button>`)}
      </div></fieldset>`)}` : html`<ol class="how">${GAMES[s.game].how.map(t => html`<li>${t}</li>`)}</ol>
      ${s.game === 'quiz' && html`<div class="picked"><h3>Categories</h3><p>${Object.keys(CATEGORIES).filter(id => s.opts.cats.includes(id)).map(categoryName).join(', ') || 'Everything'}</p></div>`}`}
    <div class="people"><h3>${s.players.length === 1 ? 'Just you so far' : s.players.length + ' of you'}</h3>
      <div class="crowd">${s.players.map(p => html`<${Who} key=${p.id} p=${p} />`)}</div>
      <button class="link" onClick=${share}>Send the link to someone</button>
    </div>
    <div class="dock"><${HostOnly} s=${s} waiting=${`Waiting for ${nameOf(s, s.host)} to start. Tap your piece to change it.`}>
      <${Btn} disabled=${short > 0} go=${() => send('start')}>${short > 0 ? `Waiting for ${short} more` : `Start ${GAMES[s.game].name}`}<//>
    <//></div>`
}

// ---------- Quiz ----------

const categoryName = id => CATEGORIES[id] || id
// Tap one to add it, tap it again to take it off. With none picked, you get everything.
export const Categories = ({s, send}) => html`<div class="pills">
  <button type="button" class=${s.opts.cats.length ? '' : 'on'} aria-pressed=${!s.opts.cats.length} onClick=${() => send('opt', {k: 'cats', v: 'all'})}>Everything</button>
  ${Object.entries(CATEGORIES).map(([id, name]) => {
    const on = s.opts.cats.includes(id)
    return html`<button type="button" key=${id} class=${on ? 'on' : ''} aria-pressed=${on} onClick=${() => send('opt', {k: 'cats', v: id, on: !on})}>${name}</button>`
  })}</div>`
export const Tag = ({g}) => html`<p class="tag"><b>${categoryName(g.cat)}</b>${g.double && html`<b class="double">Double points</b>`}</p>`
// True once everyone has had time to read the question.
export const answersOpen = (s, now) => s.phase === 'reveal' || (!!s.deadline && now >= s.deadline - s.g.secs * 1000)

function Quiz({s, send}) {
  const g = s.g, now = useNow(100), [tapped, tap] = useState(null)
  if (s.phase === 'ask') {
    const open = answersOpen(s, now), mine = g.mine ?? tapped
    return html`<div class="topline"><h3>Question ${g.n} of ${g.of}</h3><${Clock} s=${s} max=${g.secs} /></div>
      <${Tag} g=${g} /><h2 class="question"><${Fit} text=${g.q} max=${31} lines=${5} lead=${1.08} /></h2>
      <div class="choices four">${g.a.map((text, i) => html`<button key=${i} type="button" class=${'answer' + (mine === i ? ' on' : '') + (open ? '' : ' wait')} aria-pressed=${mine === i} aria-label=${open ? text : 'Answer ' + 'ABCD'[i] + ' is coming'}
        disabled=${!open || mine != null} onClick=${async () => { tap(i); navigator.vibrate?.(20); if (!await send('answer', {v: i})) tap(null) }}><i>${'ABCD'[i]}</i>${open && html`<span>${text}</span>`}</button>`)}</div>
      <div class="dock">${mine != null && s.players.length > 1 ? html`<${Waiting} s=${s} ids=${g.in} />` : html`<p class="hint">${open ? mine == null ? 'Your first tap counts' : '' : 'Get ready'}</p>`}</div>`
  }
  const points = g.gain[s.me], quickest = g.first?.id === s.me && s.players.length > 1
  return html`<div class=${'verdict' + (points ? ' yes' : '')}><h1>${points ? 'Right!' : g.mine != null ? 'Not this time' : g.watching ? 'You’re in' : 'Out of time'}</h1>
      <p>${points ? `+${points} points${quickest ? '. You were quickest' : ''}` : g.watching ? 'You’ll be playing from the next question.' : `Answer: ${g.a[g.right]}`}</p></div>
    <p class="asked">${g.q}</p>
    <ul class="marked">${g.a.map((text, i) => html`<li key=${i} class=${i === g.right ? 'right' : g.mine === i ? 'wrong' : ''}><b>${text}</b>
      ${s.players.length > 1 && html`<span>${g.picked[i].map(id => of(s, id) && html`<${Piece} key=${id} i=${of(s, id).piece} />`)}</span>`}</li>`)}</ul>
    <${Scores} s=${s} />
    <div class="dock"><${HostOnly} s=${s}><${Btn} go=${() => send('next')}>${g.n < g.of ? 'Next question' : 'See who won'}<//><//></div>`
}

// ---------- Spy ----------

// A card that only shows while you're looking at it.
export function Secret({children, secs = 7, peeked}) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    peeked?.()
    const shut = () => setOpen(false), t = setTimeout(shut, secs * 1000)
    document.addEventListener('visibilitychange', shut)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', shut) }
  }, [open])
  return html`<button class=${'secret' + (open ? ' open' : '')} onClick=${() => setOpen(!open)} aria-expanded=${open}>
    ${open ? children : html`<svg viewBox="0 0 120 44" aria-hidden="true"><path d="M4 22Q60 -14 116 22Q60 58 4 22Z" fill="#fff"/><circle cx="60" cy="22" r="13" fill="currentColor"/></svg><b>Tap to see your card</b><span>Keep it hidden from everyone else</span>`}
  </button>`
}
const SecretCard = ({s: {g}}) => html`<${Secret}>${g.iAmSpy ? html`<b>You’re the spy</b><span>Work out where everyone is. Don’t get caught.</span>`
  : html`<span>This is where you all are</span><b>${g.place}</b><span>One of you doesn’t know that.</span>`}<//>`
function Places({s, pick, chosen}) {
  const [out, setOut] = useState([])
  return html`<div class="places">${s.g.places.map(p => html`<button key=${p} type="button" class=${pick ? chosen === p ? 'on' : '' : out.includes(p) ? 'crossed' : ''}
    aria-pressed=${pick ? chosen === p : out.includes(p)} onClick=${() => pick ? pick(p) : setOut(out.includes(p) ? out.filter(x => x !== p) : [...out, p])}>${p}</button>`)}</div>`
}
function Spy({s, send, ask}) {
  const g = s.g, [guessing, setGuessing] = useState(false), [chosen, choose] = useState(null)
  if (g.watching && s.phase !== 'result') return html`<${Watching} text="They’re in the middle of a round. You’ll be dealt a card in the next one." />`
  if (s.phase === 'talk') return guessing ? html`
      <h2>Where are they?</h2><p>You get one guess. Get it right and you win. Get it wrong and you’re caught.</p>
      <${Places} s=${s} pick=${choose} chosen=${chosen} />
      <div class="dock row"><button class="btn quiet" onClick=${() => { setGuessing(false); choose(null) }}>Back</button>
        <${Btn} disabled=${!chosen} go=${() => send('guess', {v: chosen})}>${chosen ? `Guess ${chosen}` : 'Pick a place'}<//></div>`
    : html`
      <div class="topline"><h2>${g.first === s.me ? 'You ask first' : `${nameOf(s, g.first)} asks first`}</h2><${Clock} s=${s} /></div>
      <${SecretCard} s=${s} />
      <p class="hint left">Ask someone a question about the place. They answer, then they ask someone else.</p>
      <h3>It could be any of these. Tap one to cross it off.</h3>
      <${Places} s=${s} />
      <div class="dock row">
        ${g.iAmSpy && html`<button class="btn quiet" onClick=${() => setGuessing(true)}>Guess the place</button>`}
        <${Btn} go=${() => ask({title: 'Stop talking and vote?', text: 'Everyone goes straight to the vote.', yes: 'Vote now', run: () => send('vote')})}>Call a vote<//></div>`
  if (s.phase === 'vote') return html`
      <div class="topline"><h2>Who’s the spy?</h2><${Clock} s=${s} /></div>
      <div class="choices">${g.in.filter(id => id !== s.me && of(s, id)).map(id => html`<button key=${id} type="button" class=${'person' + ((chosen || g.mine) === id ? ' on' : '')} aria-pressed=${(chosen || g.mine) === id} onClick=${() => choose(id)}><${Piece} i=${of(s, id).piece} />${nameOf(s, id)}</button>`)}</div>
      <div class="dock">${g.mine && (!chosen || chosen === g.mine) ? html`<p class="hint strong">You voted for ${nameOf(s, g.mine)}</p><${Waiting} s=${s} ids=${g.in} />`
        : html`<${Btn} disabled=${!chosen} go=${() => send('cast', {id: chosen})}>${chosen ? `Vote for ${nameOf(s, chosen)}` : 'Pick someone'}<//>`}</div>`
  if (s.phase === 'last') return g.iAmSpy ? html`
      <div class="topline"><h2>You’re caught</h2><${Clock} s=${s} /></div><p>One last chance. Name the place and you still win.</p>
      <${Places} s=${s} pick=${choose} chosen=${chosen} />
      <div class="dock"><${Btn} disabled=${!chosen} go=${() => send('guess', {v: chosen})}>${chosen ? `Guess ${chosen}` : 'Pick a place'}<//></div>`
    : html`<${Seated} s=${s} left=${`It was ${nameOf(s, g.spy)}`} note="They get one last guess at the place. If they’re right, they win." />`
  const won = g.win === 'spy' ? g.spy === s.me : g.spy !== s.me && !g.watching
  return html`<div class="middle">
      <${Piece} i=${of(s, g.spy)?.piece ?? 0} cls="big" /><h1>${g.spy === s.me ? g.win === 'spy' ? 'You win' : 'You got caught' : g.win === 'spy' ? 'The spy wins' : 'You caught the spy'}</h1>
      <p>${spyStory(s)}</p>${!g.watching && html`<p class="gain">${g.gain[s.me] ? `+${g.gain[s.me]} ${g.gain[s.me] === 1 ? 'point' : 'points'}` : won ? '' : 'No points this time'}</p>`}
    </div><${Scores} s=${s} />
    <div class="dock row"><${HostOnly} s=${s}><${Btn} cls="quiet" go=${() => send('lobby')}>Change game<//><${Btn} go=${() => send('next')}>Next round<//><//></div>`
}
export function spyStory(s) {
  const g = s.g, spy = nameOf(s, g.spy)
  return {
    caught: `${spy} was the spy. The place was ${g.place}.`,
    misguessed: `${spy} was the spy and guessed ${g.guess}. The place was ${g.place}.`,
    guessed: `${spy} was the spy, and worked out the place was ${g.place}.`,
    wrong: `You voted out ${nameOf(s, g.accused)}, but ${spy} was the spy. The place was ${g.place}.`,
    split: `The vote was split, so ${spy} slipped away. The place was ${g.place}.`
  }[g.how]
}

export const Scores = ({s}) => html`<ol class="scores">${ranking(s).map(r => html`<li key=${r.key}><${Piece} i=${of(s, r.ids[0])?.piece ?? 0} /><b>${r.name}</b><span>${r.score}</span></li>`)}</ol>`

// ---------- Bluff ----------

export const Question = ({g}) => g.kind === 'word'
  ? html`<p class="ask">What does this word mean?</p><h1 class="long">${g.q}</h1>`
  : html`<p class="ask">Fill the gap</p><h2 class="fact">${g.q.split('____').map((t, i) => html`${i > 0 && html`<i class="gap"></i>`}${t}`)}</h2>`

function Bluff({s, send}) {
  const g = s.g, [text, setText] = useState(''), [editing, edit] = useState(false), [chosen, choose] = useState(null)
  const now = useNow(300)
  if (g.watching && s.phase !== 'reveal') return html`<${Watching} text="They’re in the middle of a question. You’re in from the next one." />`
  if (s.phase === 'write') {
    const locked = g.lie && !editing
    return html`<div class="topline"><h3>Question ${g.n} of ${g.of}</h3><${Clock} s=${s} /></div><${Question} g=${g} />
      ${locked ? html`<div class="locked"><p>Your fake answer</p><b>${g.lie}</b><button class="link" onClick=${() => { setText(g.lie); edit(true) }}>Change it</button></div><div class="dock"><${Waiting} s=${s} ids=${g.in} /></div>`
      : html`<form class="write" onSubmit=${async e => { e.preventDefault(); if (await send('lie', {v: text})) { edit(false); document.activeElement?.blur() } }}>
          <label for="lie">Make up an answer that sounds true</label>
          <input id="lie" value=${text} onInput=${e => setText(e.target.value)} maxlength="70" autocomplete="off" enterkeyhint="done" />
          <button class="btn" disabled=${text.trim().length < 2}>Lock it in</button></form>`}`
  }
  if (s.phase === 'pick') return html`<div class="topline"><h3>Which one’s true?</h3><${Clock} s=${s} /></div><${Question} g=${g} />
      <div class="choices">${g.options.map(o => html`<button key=${o.id} type="button" disabled=${o.mine} class=${'answer' + ((chosen || g.choice) === o.id ? ' on' : '')} aria-pressed=${(chosen || g.choice) === o.id} onClick=${() => choose(o.id)}>${o.text}${o.mine && html`<small>Yours</small>`}</button>`)}</div>
      <div class="dock">${g.choice && (!chosen || chosen === g.choice) ? html`<${Waiting} s=${s} ids=${g.in} />` : html`<${Btn} disabled=${!chosen} go=${() => send('choose', {id: chosen})}>${chosen ? 'That’s the real one' : 'Pick the real answer'}<//>`}</div>`
  // The TV shows who fell for what, so phones wait for it to finish.
  const steps = revealSteps(s, now), truth = g.options.find(o => o.truth)
  if (s.tv && !steps.done) return html`<${Seated} s=${s} left="Look at the TV" />`
  const right = truth.picked.includes(s.me), mine = g.options.find(o => o.by.includes(s.me)), fooled = mine?.picked || []
  return html`<div class="result"><p class="ask">${g.kind === 'word' ? g.q : 'The real answer'}</p><h1>${truth.text}</h1>
      ${!g.watching && html`<ul class="gains"><li>${right ? 'You found it' : g.options.some(o => o.picked.includes(s.me)) ? 'You got fooled' : 'You didn’t pick'}<b>${right ? '+2' : '0'}</b></li>
      ${mine && html`<li>${fooled.length ? `${names(s, fooled)} fell for yours` : 'Nobody fell for yours'}<b>${fooled.length ? '+' + fooled.length : '0'}</b></li>`}</ul>`}
      ${!s.tv && html`<ul class="fakes">${g.options.filter(o => !o.truth).map(o => html`<li key=${o.id}><b>${o.text}</b><span>${o.house ? 'One of ours' : 'by ' + names(s, o.by)}${o.picked.length ? `, fooled ${names(s, o.picked)}` : ''}</span></li>`)}</ul>`}
    </div><${Scores} s=${s} />
    <div class="dock"><${HostOnly} s=${s}><${Btn} go=${() => send('next')}>${g.n < g.of ? 'Next question' : 'See who won'}<//><//></div>`
}

// ---------- Forehead ----------

function OnHead({word, lead}) {
  // Fills the screen sideways, whichever way round the phone thinks it is.
  const [box, setBox] = useState([innerWidth, innerHeight])
  useEffect(() => { const f = () => setBox([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const upright = box[1] > box[0], w = Math.max(...box), h = Math.min(...box)
  const text = lead > 0 ? String(lead) : word
  return html`<div class="onhead"><div style=${{width: w + 'px', height: h + 'px', transform: `translate(-50%,-50%)${upright ? ' rotate(90deg)' : ''}`}}>
    <span style=${{fontSize: fit(text, w * .88, h * .8, {lines: 3, max: h * .55}) + 'px'}}>${text}</span></div></div>`
}
function Forehead({s, send}) {
  const g = s.g, me = g.who === s.me, now = useNow(150), who = nameOf(s, g.who)
  const lead = g.go ? Math.ceil((g.go - now) / 1000) : 0
  if (s.phase === 'ready') return me ? html`<div class="middle"><div class="demo"><${Piece} i=${of(s, s.me).piece} cls="big" down=${-1} /><i>?</i></div>
      <h1>You’re up</h1><p>Press start, then hold your phone to your forehead with the screen facing everyone.</p></div>
      <div class="dock"><${Btn} go=${() => send('go')}>Start<//></div>`
    : html`<div class="middle"><${Piece} i=${of(s, g.who)?.piece ?? 0} cls="big" /><h1>${who} is up next</h1>
      <p>${g.act ? 'Act out each word without speaking.' : 'Give clues, but don’t say the word.'} The word will show on your phone too. Tap Got it when they get one.</p></div>
      <div class="dock">${isHost(s) ? html`<${Btn} cls="quiet" go=${() => send('skip')}>Skip ${who}<//>` : html`<p class="hint">Waiting for ${who} to press start</p>`}</div>`
  if (s.phase === 'guess') return me ? html`<${OnHead} word=${g.word} lead=${lead} />`
    : lead > 0 ? html`<div class="middle"><h1 class="count">${lead}</h1><p>Get ready to give ${who} clues</p></div>`
    : html`<div class="topline"><h3>${who} has ${g.got}</h3><${Clock} s=${s} /></div>
      <div class="bigword"><${Fit} text=${g.word} max=${84} lines=${3} /></div>
      <div class="twin"><button type="button" class="btn quiet" onClick=${() => send('pass', {c: g.c})}>Skip</button>
        <button type="button" class="btn yes" onClick=${() => { navigator.vibrate?.(30); send('got', {c: g.c}) }}>Got it</button></div>
      <p class="hint">Only one of you needs to tap. ${g.act ? 'No talking.' : 'Don’t say the word.'}</p>`
  const n = g.cards.filter(c => c.ok).length
  return html`<div class="middle tight"><${Piece} i=${of(s, g.who)?.piece ?? 0} cls="big" /><h1>${me ? 'You' : who} got ${n}</h1></div>
    <ul class="cards">${g.cards.map(c => html`<li class=${c.ok ? 'ok' : ''}>${c.w}${c.ok && html`<${Icon} n="tick" />`}</li>`)}</ul><${Scores} s=${s} />
    <div class="dock"><${HostOnly} s=${s}><${Btn} go=${() => send('next')}>${g.left ? 'Next person' : 'See who won'}<//><//></div>`
}

// ---------- Tiles ----------

const Upright = () => html`<div class="upright"><h2>Turn your phone upright</h2><p>There’s more room that way round.</p></div>`
const Tile = ({l, blank, cls = '', ...rest}) => html`<span class=${'tile ' + cls} ...${rest}>${l === '?' ? '' : l}<small>${blank ? '' : VALUE[l] || ''}</small></span>`
export function lastMove(s) {
  const {last, seats} = s.g
  if (!last) return ''
  const who = seats[last.seat]?.name || 'They'
  if (last.words) return `${who} played ${last.words[0].word} for ${last.score}${last.all ? ', using all seven letters' : ''}`
  return {passed: `${who} passed`, swapped: `${who} swapped letters`, timeout: `${who} ran out of time`, skipped: `${who} was skipped`, away: `${who} dropped off, so we skipped them`, left: `${who} left`}[last.why]
}
function Tiles({s, send, ask}) {
  const g = s.g, mine = g.seat === g.turn, seat = g.seats[g.turn], rack = g.rack || []
  const [order, setOrder] = useState([]), [down, setDown] = useState([]), [held, setHeld] = useState(null)
  const [swap, setSwap] = useState(null), [blank, setBlank] = useState(null), [drag, setDrag] = useState(null)
  const board = useRef(null), start = useRef(null)
  const key = rack.map(t => t.n).join()

  // Keep the rack in the order you arranged it, and put back tiles that no longer fit.
  useLayoutEffect(() => {
    setOrder(o => [...o.filter(n => rack.some(t => t.n === n)), ...rack.map(t => t.n).filter(n => !o.includes(n))])
    setDown(d => d.filter(t => rack.some(r => r.n === t.n) && g.board[t.i] === '.'))
    setSwap(null)
  }, [key, g.board])
  useEffect(() => { if (mine) { navigator.vibrate?.([40, 60, 40]); play('turn') } }, [mine, s.stage])

  const tile = n => rack.find(t => t.n === n)
  const inHand = order.filter(n => tile(n) && !down.some(d => d.n === n)).map(tile)
  const put = (n, i) => {
    if (g.board[i] !== '.' ) return
    const t = tile(n)
    if (!t) return
    setHeld(null)
    setDown(d => [...d.filter(x => x.n !== n && x.i !== i), {n, i, l: t.l === '?' ? d.find(x => x.n === n)?.l || '?' : t.l, b: t.l === '?'}])
    if (t.l === '?' && !down.find(x => x.n === n)) setBlank(n)
  }
  const lift = n => setDown(d => d.filter(x => x.n !== n))
  const ready = down.length && down.every(d => d.l !== '?')
  const score = ready ? judge(g.board, down) : null

  // Drag with a finger, or tap a tile and then a square.
  const cellAt = (x, y) => {
    const r = board.current.getBoundingClientRect(), c = Math.floor((x - r.left) / r.width * SIZE), v = Math.floor((y - r.top) / r.height * SIZE)
    return c >= 0 && c < SIZE && v >= 0 && v < SIZE ? v * SIZE + c : null
  }
  const grab = (e, n) => {
    if (swap) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    start.current = {n, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', moved: false}
  }
  const move = e => {
    const d = start.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return
    d.moved = true
    const y = e.clientY - (d.touch ? 46 : 0)
    setDrag({n: d.n, x: e.clientX, y, i: cellAt(e.clientX, y)})
  }
  const release = e => {
    const d = start.current
    start.current = null
    if (!d) return
    if (d.moved) {
      const i = drag?.i
      setDrag(null)
      if (e.type === 'pointercancel') return
      if (i == null) return lift(d.n)
      return put(d.n, i)
    }
    if (down.some(x => x.n === d.n)) lift(d.n)
    else setHeld(held === d.n ? null : d.n)
  }
  const hands = n => ({onPointerDown: e => grab(e, n), onPointerMove: move, onPointerUp: release, onPointerCancel: release})
  const keyed = f => e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f() } }

  if (g.watching) return html`<${TileBoard} g=${g} /><p class="hint">You’re in from the next game. ${lastMove(s)}</p>`
  return html`
    <${Upright} /><div class="topline">${mine ? html`<h2>Your turn</h2>` : html`<h3>${seat.name}’s turn</h3>`}<${Clock} s=${s} /></div>
    <${TileBoard} g=${g} down=${down} lifted=${drag?.n} aim=${drag?.i} refer=${board} hands=${hands}
      onCell=${i => { const d = down.find(x => x.i === i); if (d) return; if (held != null) put(held, i) }} />
    <p class="lastmove">${lastMove(s) || (g.teams ? `You’re with ${g.seats[g.seat].name}` : 'The first word goes across the middle square')}</p>
    <div class="rack" role="group" aria-label="Your letters">
      ${inHand.map(t => html`<button type="button" key=${t.n} class=${'slot' + (held === t.n ? ' held' : '') + (swap?.includes(t.n) ? ' swap' : '') + (drag?.n === t.n ? ' lifted' : '')} aria-label=${t.l === '?' ? 'Blank' : t.l}
        ...${swap ? {onClick: () => setSwap(swap.includes(t.n) ? swap.filter(n => n !== t.n) : [...swap, t.n])} : {...hands(t.n), onKeyDown: keyed(() => setHeld(t.n))}}><${Tile} l=${t.l} /></button>`)}
      ${Array.from({length: Math.max(0, 7 - inHand.length)}, (_, i) => html`<i key=${'e' + i} class="slot"></i>`)}
    </div>
    ${swap ? html`<div class="dock row"><button class="btn quiet" onClick=${() => setSwap(null)}>Cancel</button><${Btn} disabled=${!swap.length} go=${() => send('swap', {v: swap})}>${swap.length ? `Swap ${swap.length} and end turn` : 'Tap letters to swap'}<//></div>`
    : html`<div class="dock row tools">
      ${down.length ? html`<button class="btn quiet icon-only" aria-label="Take them all back" onClick=${() => setDown([])}><${Icon} n="undo" /></button>`
        : html`<button class="btn quiet icon-only" aria-label="Shuffle your letters" onClick=${() => setOrder(o => o.map(n => [Math.random(), n]).sort((a, b) => a[0] - b[0]).map(x => x[1]))}><${Icon} n="mix" /></button>`}
      ${mine && !down.length && html`<button class="btn quiet" disabled=${!g.pile} onClick=${() => setSwap([])}>Swap</button><button class="btn quiet" onClick=${() => ask({title: 'Pass your turn?', text: 'You won’t score anything.', yes: 'Pass', run: () => send('pass')})}>Pass</button>`}
      ${(mine ? down.length > 0 : true) && html`<${Btn} disabled=${!mine || !ready || !!score?.err} go=${async () => { if (await send('place', {v: down.map(({n, i, l}) => ({n, i, l}))})) setDown([]) }}>${!mine ? 'Not your turn' : !ready ? 'Choose a letter' : score.err ? 'Play' : `Play for ${score.score}`}<//>`}
    </div>${mine && score?.err && html`<p class="hint">${score.err}</p>`}`}
    ${drag && html`<div class="ghost" style=${{left: drag.x + 'px', top: drag.y + 'px'}}><${Tile} l=${tile(drag.n)?.l === '?' ? down.find(d => d.n === drag.n)?.l || '?' : tile(drag.n)?.l} blank=${tile(drag.n)?.l === '?'} /></div>`}
    ${blank != null && html`<div class="sheet-back"><div class="sheet" role="dialog" aria-label="Choose a letter"><h2>Which letter is it?</h2><div class="letters">
      ${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => html`<button type="button" onClick=${() => { setDown(d => d.map(x => x.n === blank ? {...x, l} : x)); setBlank(null) }}>${l}</button>`)}</div>
      <button class="btn quiet" onClick=${() => { lift(blank); setBlank(null) }}>Put it back</button></div></div>`}`
}
const LABEL = {'2': '2L', '3': '3L', D: '2W', T: '3W'}
export function TileBoard({g, down = [], lifted, aim, refer, hands, onCell}) {
  const fresh = new Set(g.last?.cells || [])
  return html`<div class="board" ref=${refer}>${Array.from({length: SIZE * SIZE}, (_, i) => {
    const c = g.board[i], d = down.find(x => x.i === i), bonus = BONUS[i]
    const cls = 'cell b' + (i === 84 ? 'star' : bonus === '.' ? '0' : bonus) + (aim === i ? ' aim' : '')
    if (c !== '.') return html`<div key=${i} class=${cls}><${Tile} l=${c.toUpperCase()} blank=${c !== c.toUpperCase()} cls=${fresh.has(i) ? 'fresh' : ''} /></div>`
    if (d) return html`<div key=${i} class=${cls}><${Tile} l=${d.l} blank=${d.b} cls=${'mine' + (lifted === d.n ? ' lifted' : '')} ...${hands(d.n)} /></div>`
    return html`<div key=${i} class=${cls} onClick=${onCell && (() => onCell(i))}>${i !== 84 && LABEL[bonus]}</div>`
  })}</div>`
}

// ---------- Sketch ----------

function Easel({s, link, picture}) {
  const [pen, setPen] = useState(0), [wide, setWide] = useState(12), [, redraw] = useState(0)
  const box = useRef(null), live = useRef(null), queue = useRef([]), timer = useRef(null)
  const flush = () => {
    timer.current = null
    const p = queue.current
    if (p.length) { queue.current = []; if (!link.ink({k: 'more', p})) picture.behind = true }
  }
  const at = e => {
    const r = box.current.getBoundingClientRect(), k = v => Math.max(-90, Math.min(1090, Math.round(v * 1000)))
    return [k((e.clientX - r.left) / r.width), k((e.clientY - r.top) / r.height)]
  }
  const start = e => {
    if (live.current != null || (e.pointerType === 'mouse' && e.button)) return
    e.preventDefault()
    try { box.current.setPointerCapture(e.pointerId) } catch {}
    live.current = e.pointerId
    flush()
    const m = {k: 'line', c: pen, w: wide, p: at(e)}
    picture.hear(m)
    if (!link.ink(m)) picture.behind = true
    redraw(n => n + 1)
  }
  const move = e => {
    if (live.current !== e.pointerId) return
    e.preventDefault()
    const points = (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]).map(at), out = []
    const line = picture.strokes.at(-1)
    if (!line) return
    let [x, y] = queue.current.length ? queue.current.slice(-2) : line.p.slice(-2)
    for (const [a, b] of points) if (Math.hypot(a - x, b - y) >= 4) { out.push(a, b); x = a; y = b }
    if (!out.length) return
    picture.hear({k: 'more', p: out})
    queue.current.push(...out)
    timer.current ||= setTimeout(flush, 55)
  }
  const stop = e => { if (live.current === e.pointerId) { live.current = null; clearTimeout(timer.current); flush() } }
  useEffect(() => () => clearTimeout(timer.current), [])
  const tool = k => { flush(); live.current = null; picture.hear({k}); if (!link.ink({k})) picture.behind = true; redraw(n => n + 1) }
  return html`<div class="easel" ref=${box} onPointerDown=${start} onPointerMove=${move} onPointerUp=${stop} onPointerCancel=${stop} onContextMenu=${e => e.preventDefault()}><${Canvas} picture=${picture} /></div>
    <div class="pens" role="group" aria-label="Colours">${PENS.map((c, i) => html`<button type="button" key=${c} class=${pen === i ? 'on' : ''} style=${{'--pen': c}} aria-label=${i === 11 ? 'Rubber' : 'Colour ' + (i + 1)} aria-pressed=${pen === i} onClick=${() => { setPen(i); if (i === 11 && wide < 40) setWide(40) }}></button>`)}</div>
    <div class="nibs">${[6, 12, 24, 48].map(w => html`<button type="button" key=${w} class=${wide === w ? 'on' : ''} aria-label=${'Pen size ' + w} aria-pressed=${wide === w} onClick=${() => setWide(w)}><i style=${{width: w * .42 + 4 + 'px', height: w * .42 + 4 + 'px'}}></i></button>`)}
      <button type="button" aria-label="Undo" onClick=${() => tool('undo')}><${Icon} n="undo" /></button><button type="button" aria-label="Clear" onClick=${() => tool('clear')}><${Icon} n="bin" /></button></div>`
}
export const Blanks = ({text}) => html`<div class="blanks" aria-label=${text.replace(/_/g, 'blank ')}>${text.split(' ').map(w => html`<span>${[...w].map(c => html`<i class=${c === '_' ? '' : 'known'}>${c === '_' ? '' : c}</i>`)}</span>`)}</div>`
export const Feed = ({s, n = 6}) => html`<ul class="feed">${s.g.feed.slice(-n).map((f, i) => html`<li key=${s.g.feed.length + '-' + i} class=${f.ok ? 'ok' : ''}><b>${nameOf(s, f.id)}</b> ${f.ok ? 'got it' : f.near ? 'is very close' : f.text}</li>`)}</ul>`

function Sketch({s, send, link, picture}) {
  const g = s.g, me = g.who === s.me, who = nameOf(s, g.who), [text, setText] = useState('')
  if (s.phase === 'choose') return me ? html`<div class="topline"><h2>Pick a word to draw</h2><${Clock} s=${s} /></div><div class="choices words">${g.choices.map(w => html`<${Btn} key=${w} go=${() => send('word', {v: w})}>${w}<//>`)}</div>`
    : html`<div class="middle"><${Piece} i=${of(s, g.who)?.piece ?? 0} cls="big" down=${1} /><h1>${who} is choosing a word</h1><p>Get ready to type your guesses.</p></div>${isHost(s) && html`<div class="dock"><${Btn} cls="quiet" go=${() => send('skip')}>Skip ${who}<//></div>`}`
  if (s.phase === 'draw') {
    if (me) return html`<${Upright} /><div class="topline"><h2>${g.word}</h2><${Clock} s=${s} /></div><${Easel} s=${s} link=${link} picture=${picture} /><${Feed} s=${s} n=${2} />`
    const got = g.done.includes(s.me)
    return html`<div class="topline"><h3>${who} is drawing</h3><${Clock} s=${s} /></div>
      ${got ? html`<div class="locked slim"><b>${g.word}</b><p>You got it. Don’t give it away.</p></div>`
      : html`<${Blanks} text=${g.blanks} /><form class="guess" onSubmit=${async e => { e.preventDefault(); const v = text; if (!v.trim()) return; setText(''); await send('guess', {v}) }}>
          <input aria-label="Your guess" placeholder="Type your guess" value=${text} onInput=${e => setText(e.target.value)} maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" enterkeyhint="send" /><button class="btn">Guess</button></form>`}
      <${Canvas} picture=${picture} /><${Feed} s=${s} n=${5} />`
  }
  return html`<div class="result"><p class="ask">${g.dropped ? `${who} dropped off. It was` : me ? 'You drew' : `${who} drew`}</p><h1>${g.word}</h1>
      <${Canvas} picture=${picture} cls="small" /><p class="gain">${g.gain[s.me] ? `+${g.gain[s.me]} ${g.gain[s.me] === 1 ? 'point' : 'points'}` : g.done.length ? 'No points this time' : 'Nobody got it'}</p></div><${Scores} s=${s} />
    <div class="dock"><${HostOnly} s=${s}><${Btn} go=${() => send('next')}>${g.left ? 'Next artist' : 'See who won'}<//><//></div>`
}

// ---------- The end ----------

function Final({s, send}) {
  const rows = ranking(s), mine = rows.find(r => r.ids.includes(s.me)), top = rows.filter(r => r.place === 1)
  const won = mine?.place === 1 && mine.score > 0, right = s.game === 'quiz' && mine ? s.g.hits[s.me] || 0 : null, alone = right != null && rows.length === 1
  return html`<div class="middle tight"><${Piece} i=${of(s, (won ? mine : top[0])?.ids[0])?.piece ?? 0} cls="big" /><h1>${alone ? `${right} out of ${s.g.of}` : won ? top.length > 1 ? 'You drew for first' : 'You won' : rows.length && !rows[0].score ? 'Nobody scored' : top.length ? `${top.map(r => r.name).join(' and ')} ${top.length > 1 || s.g.teams && / & /.test(top[0].name) ? 'win' : 'wins'}` : 'All done'}</h1>${right != null && !alone && html`<p>You got ${right} out of ${s.g.of} right.</p>`}</div>
    <${Scores} s=${s} />
    <div class="dock row"><${HostOnly} s=${s} waiting=${`${nameOf(s, s.host)} picks what’s next.`}><${Btn} cls="quiet" go=${() => send('lobby')}>${s.game === 'quiz' ? 'Change categories' : 'Change game'}<//><${Btn} go=${() => send('start')}>Play again<//><//></div>`
}

const SCREENS = {alibi: AlibiPhone, quiz: Quiz, spy: Spy, bluff: Bluff, forehead: Forehead, tiles: Tiles, sketch: Sketch}
export function PhoneGame(props) {
  const {s} = props
  if (s.phase === 'lobby') return html`<${Lobby} ...${props} />`
  if (s.phase === 'final') return html`<${Final} ...${props} />`
  const Screen = SCREENS[s.game]
  // Tiles stays put between turns so letters you've laid out aren't lost.
  const key = s.game === 'tiles' ? 'tiles' : s.game === 'bluff' ? s.g.n + s.phase : s.stage
  return html`<${Screen} key=${s.game + key} ...${props} />`
}
