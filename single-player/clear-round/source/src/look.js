// Everything about how a horse and rider look. A look is a small object of names from the lists below, so it can be saved, sent to
// other riders and put in a link. It never changes how high or fast a horse goes, so the ranking stays fair.
const paint = (id, name, hex, more = {}) => ({ id, name, hex, ...more })

export const KINDS = [{ id: 'horse', name: 'Horse' }, { id: 'unicorn', name: 'Unicorn' }]
export const BUILDS = [{ id: 'sport', name: 'Warmblood' }, { id: 'blood', name: 'Thoroughbred' }, { id: 'arab', name: 'Arab' }, { id: 'cob', name: 'Cob' }]
// `hair` is the mane and tail that comes with the coat. `points` are the darker lower legs, ear tips and muzzle.
export const COATS = [
  paint('bay', 'Bay', '#7a3f20', { hair: '#14100e', points: '#17110f' }), paint('darkbay', 'Dark bay', '#3b2118', { hair: '#0f0c0b', points: '#0f0c0b' }), paint('chestnut', 'Chestnut', '#9a4a22', { hair: '#a65a2c' }),
  paint('liver', 'Liver chestnut', '#4d2417', { hair: '#5b2e1c' }), paint('black', 'Black', '#17161a', { hair: '#0b0a0c' }), paint('grey', 'Dapple grey', '#9a9da1', { hair: '#c9c9c7', points: '#4a4c50', dapple: 1 }),
  paint('white', 'White grey', '#e6e2da', { hair: '#efece6' }), paint('palomino', 'Palomino', '#c89a55', { hair: '#efe6d2' }), paint('buckskin', 'Buckskin', '#b98f58', { hair: '#17120f', points: '#17120f' }),
  paint('roan', 'Strawberry roan', '#a5786a', { hair: '#7d4330', points: '#7d4330', roan: 1 }), paint('piebald', 'Piebald', '#19181b', { hair: '#19181b', patches: '#ece7de' }), paint('skewbald', 'Skewbald', '#8a4a28', { hair: '#ece7de', patches: '#ece7de' }),
  // unicorns only
  paint('pearl', 'Pearl', '#f3eef2', { hair: '#ffffff', magic: 1 }), paint('pink', 'Pink', '#f2a8c6', { hair: '#ff6fae', magic: 1 }), paint('lilac', 'Lilac', '#c3aee6', { hair: '#8f6fd6', magic: 1 }),
  paint('sky', 'Sky blue', '#a9d3ee', { hair: '#4f9fe0', magic: 1 }), paint('mint', 'Mint', '#a8dfc6', { hair: '#3dbb93', magic: 1 }), paint('midnight', 'Midnight', '#1c1f45', { hair: '#6d7bff', magic: 1 })
]
export const FACES = [{ id: 'none', name: 'Plain' }, { id: 'star', name: 'Star' }, { id: 'stripe', name: 'Stripe' }, { id: 'blaze', name: 'Blaze' }, { id: 'snip', name: 'Snip' }]
export const SOCKS = [{ id: '0000', name: 'None' }, { id: '0010', name: 'One behind' }, { id: '0011', name: 'Two behind' }, { id: '1111', name: 'Four short' }, { id: '2222', name: 'Four long' }, { id: '0221', name: 'Odd' }] // near fore, off fore, near hind, off hind: 0 none, 1 sock, 2 stocking
export const MANES = [{ id: 'natural', name: 'Natural' }, { id: 'plaited', name: 'Plaited' }, { id: 'long', name: 'Long' }, { id: 'hogged', name: 'Hogged' }] // hogged: shaved short
export const HAIR = [{ id: 'own', name: 'Its own', hex: null }, paint('black', 'Black', '#0f0d0d'), paint('flaxen', 'Flaxen', '#e4d3ad'), paint('white', 'White', '#f4f2ee'), paint('pink', 'Pink', '#ff5fa8'), paint('purple', 'Purple', '#8a5be0'), paint('blue', 'Blue', '#3f8fe8'), paint('rainbow', 'Rainbow', '#ff8a5c', { rainbow: 1 })]
export const HORNS = [paint('pearl', 'Pearl', '#efe6da'), paint('gold', 'Gold', '#d9a93a'), paint('rose', 'Rose', '#f0a3b8'), paint('crystal', 'Crystal', '#bfe6ff')]
export const SADDLES = [{ id: 'jump', name: 'Jumping' }, { id: 'close', name: 'Close contact' }, { id: 'general', name: 'General purpose' }] // different flaps, blocks and seats
export const LEATHER = [paint('black', 'Black', '#1a1817'), paint('havana', 'Havana', '#3d2115'), paint('oak', 'Oak', '#7a4522'), paint('tan', 'London tan', '#a9672f'), paint('navy', 'Navy', '#1d2745'), paint('white', 'White', '#e9e4da'), paint('pink', 'Pink', '#d9729a')]
export const CLOTHS = [ // saddle cloths, ear bonnets, boots and trims all come in these
  paint('white', 'White', '#f1efea'), paint('black', 'Black', '#1b1a1d'), paint('navy', 'Navy', '#1b2a52'), paint('royal', 'Royal blue', '#1f4fb5'), paint('sky', 'Sky blue', '#8fc3e8'), paint('teal', 'Teal', '#0f6e73'), paint('green', 'Hunter green', '#1f4a33'),
  paint('red', 'Red', '#b3202a'), paint('burgundy', 'Burgundy', '#5d1626'), paint('orange', 'Orange', '#d9691f'), paint('yellow', 'Yellow', '#e6b92e'), paint('pink', 'Pink', '#f07fae'), paint('purple', 'Purple', '#5b3a8e'), paint('lilac', 'Lilac', '#b9a2dc'), paint('grey', 'Grey', '#85888d'), paint('champagne', 'Champagne', '#cdb48c')
]
export const JACKETS = [paint('navy', 'Navy', '#1a2440'), paint('black', 'Black', '#161518'), paint('red', 'Red', '#a5161f'), paint('green', 'Green', '#1d4030'), paint('grey', 'Grey', '#5b5f66'), paint('royal', 'Royal blue', '#1c48a4'), paint('burgundy', 'Burgundy', '#561424'), paint('pink', 'Pink', '#d8628f'), paint('purple', 'Purple', '#4d3180'), paint('white', 'White', '#e8e4dc')] // any colour is allowed (207.2.3)
export const HATS = [paint('black', 'Black', '#151416'), paint('navy', 'Navy', '#17203a'), paint('brown', 'Brown', '#3a2419'), paint('grey', 'Grey', '#4b4e53'), paint('pink', 'Pink', '#c85a86'), paint('white', 'White', '#e4e1da')]
export const BREECHES = [paint('white', 'White', '#ece8df'), paint('fawn', 'Fawn', '#cdb892')] // white or fawn only (207.2.3)
export const SKINS = [paint('1', 'Skin 1', '#f1cdb4'), paint('2', 'Skin 2', '#dca985'), paint('3', 'Skin 3', '#b97f58'), paint('4', 'Skin 4', '#8b5a3a'), paint('5', 'Skin 5', '#5a3724')]

// What somebody is riding: their own horse, or one that comes when it's called. The ones that come have looks of their own. Your tack and
// your clothes go with you. wings: the colours of the feathers. dragon: which one (see parts/dragon)
const ride = (id, sort, name, hex, look = null, more = {}) => ({ id, sort, name, hex, look, ...more })
export const RIDES = [
  ride('own', 'own', 'My horse', null),
  ride('unicorn', 'unicorn', 'Pearl', '#f6eef4', { kind: 'unicorn', coat: 'pearl', hair: 'rainbow', horn: 'gold', mane: 'long', build: 'arab', bonnet: 'none' }), ride('unicorn-pink', 'unicorn', 'Pink', '#f2a8c6', { kind: 'unicorn', coat: 'pink', hair: 'white', horn: 'crystal', mane: 'long', build: 'arab', bonnet: 'none' }), ride('unicorn-sky', 'unicorn', 'Sky blue', '#a9d3ee', { kind: 'unicorn', coat: 'sky', hair: 'rainbow', horn: 'pearl', mane: 'long', build: 'arab', bonnet: 'none' }),
  ride('pegasus', 'pegasus', 'White', '#ffffff', { kind: 'horse', coat: 'white', hair: 'white', mane: 'long', face: 'none', bonnet: 'none' }, { wings: { top: '#fbf6ee', tip: '#ffffff', small: '#f4ead8', edge: '#ffffff' } }), ride('pegasus-gold', 'pegasus', 'Gold', '#dcae62', { kind: 'horse', coat: 'palomino', hair: 'flaxen', mane: 'long', face: 'blaze', bonnet: 'none' }, { wings: { top: '#f3dfb4', tip: '#fff6e2', small: '#d9a95c', edge: '#f7e3b8' } }), ride('pegasus-black', 'pegasus', 'Black', '#2a2a33', { kind: 'horse', coat: 'black', hair: 'own', mane: 'long', face: 'star', bonnet: 'none' }, { wings: { top: '#2b2d3a', tip: '#8f9bb8', small: '#1b1c26', edge: '#525c78' } }),
  ride('alicorn', 'alicorn', 'Lilac', '#c3aee6', { kind: 'unicorn', coat: 'lilac', hair: 'pink', horn: 'gold', mane: 'long', bonnet: 'none' }, { wings: { top: '#cbb6f2', tip: '#ff9fd0', small: '#b79be8', edge: '#f4d9ff' } }), ride('alicorn-night', 'alicorn', 'Midnight', '#2b2f6b', { kind: 'unicorn', coat: 'midnight', hair: 'blue', horn: 'crystal', mane: 'long', bonnet: 'none' }, { wings: { top: '#23265e', tip: '#8a6bff', small: '#1b1d47', edge: '#5b62d8', stars: 1.6 } }), ride('alicorn-mint', 'alicorn', 'Mint', '#a8dfc6', { kind: 'unicorn', coat: 'mint', hair: 'white', horn: 'rose', mane: 'long', bonnet: 'none' }, { wings: { top: '#b9ecd4', tip: '#ffffff', small: '#8fd6b6', edge: '#e9fff5' } }),
  ride('dragon-fire', 'dragon', 'Fire', '#c0341f', null, { dragon: 'fire' }), ride('dragon-ice', 'dragon', 'Ice', '#6fb4e2', null, { dragon: 'ice' }), ride('dragon-forest', 'dragon', 'Forest', '#57a341', null, { dragon: 'forest' }), ride('dragon-night', 'dragon', 'Night', '#4a3a94', null, { dragon: 'night' })
]
export const SORTS = [['own', 'My horse'], ['unicorn', 'Unicorn'], ['pegasus', 'Pegasus'], ['alicorn', 'Alicorn'], ['dragon', 'Dragon']]

const none = { id: 'none', name: 'None', hex: null }
// The order matters: a look is written as one character for each of these, so only ever add to the end of a list.
export const PARTS = [
  ['kind', KINDS], ['build', BUILDS], ['coat', COATS], ['face', FACES], ['socks', SOCKS], ['mane', MANES], ['hair', HAIR], ['horn', HORNS],
  ['saddle', SADDLES], ['leather', LEATHER], ['bridle', LEATHER], ['cloth', CLOTHS], ['trim', CLOTHS], ['bonnet', [none, ...CLOTHS]], ['boots', [none, ...CLOTHS]],
  ['jacket', JACKETS], ['hat', HATS], ['breeches', BREECHES], ['skin', SKINS], ['ride', RIDES]
]
export const LIST = Object.fromEntries(PARTS)
export const FIRST = { kind: 'horse', build: 'sport', coat: 'bay', face: 'blaze', socks: '0011', mane: 'natural', hair: 'own', horn: 'pearl', saddle: 'jump', leather: 'havana', bridle: 'havana', cloth: 'white', trim: 'navy', bonnet: 'navy', boots: 'black', jacket: 'navy', hat: 'navy', breeches: 'white', skin: '2', ride: 'own' }
export const get = (part, id) => LIST[part].find(o => o.id === id) || LIST[part][0]

// Makes sure every part is something that exists, and that only unicorns are lilac.
export function tidy(look) {
  const o = {}; for (const [k, list] of PARTS) o[k] = list.some(v => v.id === look?.[k]) ? look[k] : FIRST[k]
  if (o.kind !== 'unicorn' && get('coat', o.coat).magic) o.coat = 'bay'; return o
}
const CODE = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const pack = look => { const o = tidy(look); return PARTS.map(([k, list]) => CODE[list.findIndex(v => v.id === o[k])]).join('') }
export function unpack(text) { const o = {}; PARTS.forEach(([k, list], i) => { o[k] = list[CODE.indexOf(String(text)[i])]?.id }); return tidy(o) }
export function random(rng = Math.random, kind) {
  const o = {}; for (const [k, list] of PARTS) o[k] = list[Math.floor(rng() * list.length)].id
  o.ride = 'own'; o.kind = kind || (rng() < .15 ? 'unicorn' : 'horse'); const coats = COATS.filter(c => o.kind === 'unicorn' ? c.magic || c.id === 'white' : !c.magic); o.coat = coats[Math.floor(rng() * coats.length)].id
  if (o.kind !== 'unicorn') o.hair = 'own'; o.leather = o.bridle = ['black', 'havana', 'oak'][Math.floor(rng() * 3)]; o.trim = rng() < .5 ? 'white' : o.trim; if (rng() < .6) o.bonnet = o.trim === 'white' ? o.cloth : o.trim; return tidy(o)
}

/* ---------- what you're riding ---------- */
export const rideOf = look => get('ride', look?.ride)
// The horse to draw for somebody: their own, or the one they called with their own tack on it
export const riding = look => { const r = rideOf(look); return r.look ? { ...look, ...r.look } : look }
// Can it fly? Every unicorn can, without wings. `big`: how far off the camera stands. beat: how many wingbeats a second
export const flier = look => { const r = rideOf(look); return r.sort === 'dragon' ? { sort: 'dragon', cruise: 19, top: 31, climb: 10, beat: .78, big: 1.75, wide: 1.7 } : r.sort !== 'own' ? { sort: r.sort, cruise: 16, top: 27, climb: 9, beat: 1.3, big: 1, wide: .8 } : look?.kind === 'unicorn' ? { sort: 'unicorn', cruise: 16, top: 27, climb: 9, beat: 1.3, big: 1, wide: .8 } : null }
