function startPass() {
  let count = 5, player, imposter, first, word, hint, deck = [], privacy
  const pick = n => Math.floor(Math.random() * n)
  function screen(label, title, note, buttons) {
    privacy?.abort()
    main.innerHTML = `<p class="kicker">${label}</p><h2>${title}</h2><p>${note}</p><div class="stack"></div>`
    const stack = main.querySelector('.stack')
    for (const [text, action, style = ''] of buttons) {
      const button = document.createElement('button')
      button.className = style
      button.textContent = text
      button.onclick = action
      stack.append(button)
    }
  }
  function setup() {
    screen('Pass the phone', 'How many players?', 'Number yourselves clockwise from 1.', [
      ['Deal cards', deal], ['Back', home, 'link']
    ])
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:24px;margin:20px 0'
    row.innerHTML = `<button class="outline" style="width:56px" aria-label="Fewer players">−</button><strong style="font-size:36px" aria-live="polite"></strong><button class="outline" style="width:56px" aria-label="More players">+</button>`
    main.querySelector('.stack').before(row)
    const [minus, number, plus] = row.children
    const update = delta => {
      count = Math.max(3, Math.min(10, count + delta))
      number.textContent = count
      minus.disabled = count === 3
      plus.disabled = count === 10
    }
    minus.onclick = () => update(-1)
    plus.onclick = () => update(1)
    update(0)
  }
  function deal() {
    if (!deck.length) deck = WORDS.slice()
    const pair = deck.splice(pick(deck.length), 1)[0]
    word = pair[0]
    hint = pair[1]
    imposter = 1 + pick(count)
    first = 1 + pick(count)
    player = 1
    cover()
  }
  function cover() {
    screen(`Card ${player} of ${count}`, `Player ${player}`, 'Only you should see your card.', [['Show my card', reveal]])
  }
  function reveal() {
    const spy = player === imposter
    screen(`Player ${player}`, spy ? 'You’re the imposter' : word, spy ? `Your hint is “${hint}”. Blend in.` : 'Remember the word. Keep it secret.', [
      [player === count ? 'Hide and play' : `Hide and pass to player ${player + 1}`, () => ++player > count ? play() : cover()]
    ])
    const card = main.querySelector('h2')
    privacy = new AbortController()
    const hide = () => card.isConnected ? cover() : privacy.abort()
    document.addEventListener('visibilitychange', () => { if (document.hidden) hide() }, {signal: privacy.signal})
    window.addEventListener('pagehide', hide, {signal: privacy.signal})
  }
  function play() {
    screen('Give clues', `Player ${first} starts`, 'Go clockwise. Give one clue each without saying the word.', [['Vote', vote]])
  }
  function vote() {
    screen('Vote together', 'Who’s the imposter?', 'Count to three and point at your suspect.', [['Reveal imposter', result]])
  }
  function result() {
    screen('The imposter was', `Player ${imposter}`, `The word was “${word}”.`, [
      ['Next round', deal], ['Change players', setup, 'outline'], ['Home', home, 'link']
    ])
  }
  setup()
}
