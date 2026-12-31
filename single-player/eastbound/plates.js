// UK number plates: is it a real kind, where does the gap go, is it rude, and what does it look like.
// The game and the server both use check(), so nothing here touches the page until a plate is drawn.
export const MOST = 5 // plates one phone can hold. The server keeps to it, and the phone says so

/* ---------- which plates are real ---------- */
// The rules are DVLA's own (leaflet INF104 and its help page on styles) and the 2001 display regulations. See NOTES.md.
// Great Britain never uses I or Q, and Z only turns up in the last three letters of today's style.
// The one letter that stands for a year is never O or U either. A Q there means the car's age isn't known.
const LETTER = '[A-HJ-PR-Y]', LAST = '[A-HJ-PR-Z]', YEAR = '[A-HJ-NPR-TV-Y]'
// Northern Ireland has its own pairs, nearly always with a letter in front. Each has an I or a Z in it.
const NORTH = '(?:[A-PR-Y]?(?:IA|IB|IG|IJ|IL|IW|JI|OI|UI|VI|XI|AZ|BZ|CZ|DZ|EZ|FZ|GZ|HZ|JZ|KZ|LZ|MZ|NZ|OZ|PZ|RZ|SZ|TZ|UZ|VZ|WZ|XZ|YZ)|QNI)'
const STYLES = [
  ['current', `(${LETTER}{2}\\d\\d)(${LAST}{3})`],                                                        // AB12 CDE
  ['prefix', `((?:${YEAR}|Q)[1-9]\\d{0,2})(${LETTER}{3})`],                                               // A123 BCD
  ['suffix', `(${LETTER}{3})([1-9]\\d{0,2}${YEAR})`],                                                     // ABC 123D
  ['dateless', `(${LETTER}{3})([1-9]\\d{0,2})`], ['dateless', `([1-9]\\d{0,2})(${LETTER}{3})`],           // ABC 123 and 123 ABC
  ['dateless', `(${LETTER}{1,2})([1-9]\\d{0,3})`], ['dateless', `([1-9]\\d{0,3})(${LETTER}{1,2})`],       // AB 1234 and 1234 AB
  ['northern', `(${NORTH})([1-9]\\d{0,3})`], ['northern', `([1-9]\\d{0,3})(${NORTH})`]                    // ABZ 1234 and 1234 ABZ
].map(([style, rule]) => ({ style, rule: new RegExp(`^${rule}$`) }))
const MANX = /^(MN|MAN|[A-Y]MN)$/ // these belong to the Isle of Man

// The two numbers in today's style say when it came out: 02 is March 2002, 52 the September after, and so on.
const cameOut = n => n === 1 ? Infinity : n > 1 && n < 51 ? Date.UTC(2000 + n, 2, 1) : Date.UTC(n ? 1950 + n : 2050, 8, 1)
const MONTH = { 2: 'March', 8: 'September' }

const tidy = text => String(text ?? '').normalize('NFKC').toUpperCase().replace(/[\s.·_\-\u2010-\u2015]/g, '')

function fits(raw, now) {
  for (const { style, rule } of STYLES) {
    const m = rule.exec(raw); if (!m) continue
    if (style === 'current' && (raw.startsWith('MN') || cameOut(+raw.slice(2, 4)) > now)) return null
    if ((style === 'dateless' || style === 'suffix') && (MANX.test(m[1]) || MANX.test(m[2]))) return null
    return { plate: raw, text: `${m[1]} ${m[2]}`, style }
  }
  return null
}

// O and nought are the same shape on a plate, and so are I and one, so people type either.
// Try it as typed, then with one of them swapped, then two, and so on.
const TWIN = { O: '0', 0: 'O', I: '1', 1: 'I' }
function closest(raw, now) {
  const at = [...raw].flatMap((c, i) => TWIN[c] ? [i] : []), swaps = Array.from({ length: 1 << at.length }, (_, n) => at.filter((_, k) => n >> k & 1))
  for (const swap of swaps.sort((a, b) => a.length - b.length)) {
    const hit = fits([...raw].map((c, i) => swap.includes(i) ? TWIN[c] : c).join(''), now); if (hit) return hit
  }
  return null
}

// What is wrong with it, in a few words.
function why(raw, now) {
  const shape = raw.replace(/[A-Z]/g, 'L').replace(/\d/g, 'N'), letters = raw.match(/[A-Z]+/g) || []
  if (raw.length > 7) return 'A plate has 7 letters and numbers at most.'
  if (shape === 'LLNNLLL') {
    if (/[IQ]/.test(raw)) return 'Plates like this never have an I or a Q.'
    if (/Z/.test(raw.slice(0, 2))) return 'Z can only be in the last three letters.'
    if (raw.startsWith('MN')) return 'MN is kept for the Isle of Man.'
    const age = raw.slice(2, 4), when = new Date(cameOut(+age)); return isNaN(when) ? `There has never been a plate with ${age} in it.` : `${age} plates come out in ${MONTH[when.getUTCMonth()]} ${when.getUTCFullYear()}.`
  }
  if (/^(LLNNL{1,2}|LN{1,3}L{1,2}|L+|N+)$/.test(shape)) return 'That plate isn\u2019t finished.'
  if (/^0|[A-Z]0/.test(raw)) return 'The number can\u2019t start with a nought.'
  if (/^LN{1,3}LLL$/.test(shape)) return /[IQZ]/.test(raw.slice(1)) ? 'Plates like this never have an I, a Q or a Z.' : `No plate has ${raw[0]} as its first letter there.`
  if (/^LLLN{1,3}L$/.test(shape)) return /[IQZ]/.test(raw.slice(0, 3)) ? 'Plates like this never have an I, a Q or a Z.' : MANX.test(letters[0]) ? `${letters[0]} is kept for the Isle of Man.` : `No plate has ${raw.at(-1)} as its last letter there.`
  if (/^(L{1,3}N{1,4}|N{1,4}L{1,3})$/.test(shape)) {
    if (MANX.test(letters[0])) return `${letters[0]} is kept for the Isle of Man.`
    if (/Q/.test(raw)) return 'Plates like this never have a Q.'
    if (/[IZ]/.test(raw)) return 'That looks like an Irish plate. It has to be a UK one.'
    return 'Only Northern Ireland has three letters with four numbers.'
  }
  return 'That isn\u2019t a UK plate. Try one like AB12 CDE.'
}

// The one to use. Gives back { plate: 'AB12CDE', text: 'AB12 CDE', style } or { say: 'what is wrong' }.
// `more` is an extra list of words to refuse, as the server keeps them: words with spaces between, = in front of ones that only count alone.
export function check(text, now = Date.now(), more = '') {
  const raw = tidy(text)
  if (!raw) return { say: 'Type a number plate.' }
  if (/[^A-Z0-9]/.test(raw)) return { say: 'Use letters and numbers only.' }
  const hit = raw.length < 8 && closest(raw, now)
  if (!hit) return { say: why(raw, now) }
  return rude(hit, more) ? { say: 'That plate isn\u2019t allowed. Try another.' } : hit
}

// The two parts of a plate while it is still being typed: ['AB12', 'C'].
export function halves(text) {
  const raw = tidy(text), m = /^([A-Z]{2}\d\d)([A-Z]+)$/.exec(raw) || /^([A-Z]\d{1,3})([A-Z]+)$/.exec(raw) || /^([A-Z]{3})(\d.*)$/.exec(raw) || /^(\d{1,4})([A-Z]+)$/.exec(raw) || /^([A-Z]{2})(\d{3,4})$/.exec(raw) || /^([A-Z])(\d{4})$/.exec(raw)
  return m ? [m[1], m[2]] : [raw.slice(0, 4), raw.slice(4)]
}

/* ---------- rude ones ---------- */
// DVLA holds back plates that spell something rude, reading 5 as S, 1 as I and so on, or skipping the numbers altogether.
// The words are kept scrambled so nobody has to read them. tools/rude.mjs adds one, or says whether one is in here.
// ANY: refused wherever it can be read. END: only when it is a whole group of letters, or how the plate ends.
const ANY = new Set('1057bom 10rab2p 10rwgxp 10y52k2 10z6xnc 11399su 118a6uc 11dsxoj 11ekez3 11jblh1 11noeib 1248ryx 124tau7 12if0e6 12n5sta 130rt00 145oym9 14ct9fp 14drayc 14loyn7 15682tj 157n7cx 157ushx 15gbc6h 16ca7ax 16dzzlv 16jxpcx 16tdkd 16y2ggt 1770z2s 1797q81 17bzzea 17my316 17oba8a 17rks06 17s5dm7 18f6pip 18hw029 18myw5j 18tksj3 18v3y9t 18xxklp 19x75dv 1a4bi6h 1b17lsa 1b414xg 1b6xf9e 1bdszzv 1bepbp3 1blm168 1bluww2 1c21syf 1c2bvj9 1c2qu0m 1c3qu2w 1c7furw 1c8xlg2 1cbs1p 1ce9xml 1ctt79p 1d0hg1e 1d9xp2w 1dgoufu 1divy0x 1dth1w0 1dxftml 1ehacdh 1enixqe 1eoimh4 1fgyogt 1fjrsve 1flwuh1 1fq8hoz 1frdtrz 1fzmynh 1h9nr4q 1hhzjb9 1hsdgmw 1hupu16 1iiprte 1ipvgqj 1ivdkp5 1ivn172 1izvcaq 1j4h9ic 1jfm8l0 1jplu9z 1ju95yh 1juyk92 1k4tp9w 1kj1g45 1kxk1j4 1lgcdr5 1lj9inz 1ll961n 1lumx8e 1m731v7 1mljo04 1myvc5h 1n0bp7y 1n1h9d3 1n35v0n 1o3oze8 1o73o34 1o9tpuu 1oxykf1 1p34j0p 1p81yak 1pa257m 1pe0nh 1ptzoyl 1pz35rj 1qfeixd 1qui1co 1r15g8t 1r7abuy 1rclpq8 1re9qtl 1rfe77q 1rk6xit 1rpern6 1rq0kz7 1rql30m 1rtadjn 1rzu71q 1s1l5sd 1sjtefo 1sm7i38 1sz12gk 1t4fmkq 1t9ss91 1u4708u 1u4ewbk 1uahayh 1ugqu1g 1ugx7vm 1uua50j 1uux6ny 1uy5tbr 1v4wscx 1v6tpm2 1vewe1w 1vgdclh 1vgv1u5 1vn705s 1w2483n 1w6717e 1w7uly0 1wg65c5 1wjsrf 1wtiomc 1wuag9f 1wwptf0 1x1gt11 1xlrb5b 1y0qj5w 1y5rtst 1yifjut 1yqrmdk 1yu091d 20iafy 2it9j1 2k7m1q 2ljeur 2qylhh 2u77qp 2vmnxm 39vnsv 3gy0tv 3nhyq3 3z7lvh 49t50r 4szjcp 56y9u1 5ih7xs 5qpfj8 6a5d6a 6g21rc 76pwd6 7h69r1 7mqalu 86i0ak 8m6ll 8tv200 8xt0bg 97o23e 98xw11 9d26u8 9n1sj7 9spx15 a3mu5c ami8s ampkk8 ax58h0 bb1xu0 bmvkvr c829dr chs1s0 d5vthw dbhcjg e1u6iy e61jrp etjwl5 exi8qe f8nexi fi2ntt fqt1sl fusiyp g37y6t g3wp3d gdc5ag gipd7n gn7tgd gudz60 gumypl hbuu1f heak2k i0culx igt05h ihntmi ilmo9j iv2nfq j4ypq9 jitb5e jqg000 k2h0ku ke4gn9 kedm0e keq80a kv4fot l1dah9 l8ew2n lb4h6k ldyajd lio9pq lmr97f loyo5q luky1k lz727m m0k6yy mb2v0r mffq7p nazycc nbfx22 nga3no nl8uyx nxsit2 ogus23 papxc1 pqxukz qg7wex qinjf9 qw2him r6yvcm riiwrt rqcrh4 sg3oa4 sh3xgx sr6je1 syy761 t8ok5y ta4egb td3qtg tixq6l tn6czx ugvab2 usppf2 vje8iv vp5go1 w5yaht w9x5n5 wq2sl4 x5kxjb x8ogw1 y5orm3 yj4849 yvmvt4 z1r1si zewyzd zli1lb'.split(' ')), END = new Set('10lpiu8 10uohcq 11akdcr 11nbnsn 12k13x9 13cusj1 14qmp87 16fg0w0 16iqx6j 175dspe 18g3ins 18muozp 18q6pr5 19aozdf 19e3je0 19euyzk 19l7rxv 1a9h1vi 1b3lwp3 1bt0dl7 1bwre8b 1c28q1a 1cab9f7 1chw68p 1cxd87a 1dcnxs8 1dkr5lk 1dm045o 1eh9ap4 1fv7b5z 1g4mtkj 1hbq0ih 1iqhihc 1jcwzox 1k675i1 1ktipr6 1li672l 1ln5k22 1m4t0mn 1mgwq9t 1mw55ua 1nfdjsu 1nlxah2 1onyyq2 1oxykf1 1pil3mo 1qlut62 1qwxuni 1rhdekn 1sjtefo 1skgszp 1tr0m9b 1tymy6l 1u8ef5j 1ue7bg6 1usdmjh 1utq6qn 1vcc3nt 1wcnkat 1wo8wsp 1x9yay7 1xiituf 1xu96fu 1ye8gk4 1yej0jj 1ymk8w7 211aa9 24sz6o 283tc8 2hk4e4 2z9sl2 3wh7b6 43vnpm 4l4alf 4u2vo4 4wp04e 4ygpla 4zgjmv 54ulpq 5utqao 7i07y6 7xq3px 82b3ft 84bugq 8h6kdd 8rnkzx 8sduz 904uhs 9fmx7x 9keiqb aw89jx caqyp7 csmfna ctdydh e61jrp eanl39 ebz6rl enmlbx f3g204 f70o49 f94a0n fj3vpm fpwx2v fw5dni fz31u g9o4y6 gpnhww hg2std jtcr2n jufmyp kagypl kcmzb8 kjf0ya l0sboo mrbui2 nl3pon np0vhm o60oe7 oh95ug ojb62b orhaws p7obz1 p81edb q3onmt qbmarr qhv0qy qixmrw qqf72i rnii8m rpkr7s solqfr srpyce ssgh0r su8sqa t48ef9 tti8f8 usr6u9 uxonui v4msu0 vc57z1 vsvpqv wdgsvu wi2mqc x02vsf x4kuzk ykvh8e z40pit zwnpym'.split(' '))
export const scramble = word => { let h = 0x811c9dc5; for (const c of word) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return (h >>> 0).toString(36) }
const LOOKS = { 0: 'o', 1: 'il', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'gb', 7: 'tl', 8: 'b', 9: 'gp' }

// Every way of reading it, with one number skipped, or none, or all of them. Letters made from numbers come out small, so we can tell them from real ones.
function readings(plate) {
  let all = [['', 0]]
  for (const c of plate) all = LOOKS[c] ? all.flatMap(([r, skipped]) => [...[...LOOKS[c]].map(l => [r + l, skipped]), ...(skipped ? [] : [[r, 1]])]) : all.map(([r, skipped]) => [r + c, skipped])
  const words = [plate.replace(/\d/g, ''), ...all.map(([r]) => r)]
  return new Set(words.flatMap(r => [r, r.replace(/(.)\1+/gi, two => /[A-Z]/.exec(two)?.[0] || two[0])])) // and with double letters made single
}
function rude({ plate }, more) {
  const extra = more.toUpperCase().split(/\s+/).filter(Boolean), alone = new Set(extra.filter(w => w[0] === '=').map(w => w.slice(1))), within = extra.filter(w => w[0] !== '=' && w.length > 2)
  const groups = plate.match(/[A-Z]+/g), tail = /[A-Z]*$/.exec(plate)[0].length
  if (groups.some(w => END.has(scramble(w)) || alone.has(w))) return true
  for (const r of readings(plate)) {
    const word = r.toUpperCase(), real = (a, b) => r.slice(a, b).replace(/[a-z]/g, '').length > (b - a) / 2 // most of it has to be real letters
    if (alone.has(word) || within.some(w => word.includes(w) && real(word.indexOf(w), word.indexOf(w) + w.length))) return true
    for (let a = 0; a < word.length - 2; a++) for (let b = a + 3; b <= word.length; b++) {
      if (!real(a, b)) continue
      const s = scramble(word.slice(a, b)); if (ANY.has(s) || (b === word.length && b - a > (a ? Math.max(tail, 3) : tail) && END.has(s))) return true
    }
  }
  return false
}

/* ---------- what a plate looks like ---------- */
// The letters are our own drawing, made to the sizes in the regulations: 50 mm wide, 79 mm tall, strokes 14 mm thick.
// M H V L Q Z mean what they do in SVG. c and a are quarter turns to a point, clockwise and anticlockwise.
const SHAPES = { // nought is the same as O, and one is the same as I
  0: 'M21 0H29c50 21V58c29 79H21c0 58V21c21 0ZM21 14a14 21V58a21 65H29a36 58V21a29 14Z',
  1: 'M0 0H14V79H0Z',
  A: 'M0 79L17 0H33L50 79H36L33.2 66H16.8L14 79ZM25 28L19.6 53H30.4Z',
  B: 'M0 0H29c47 18V24c38.5 38.5c50 52V60c31 79H0ZM14 13.5V32.5H27.5a33.5 26.5V19.5a27.5 13.5ZM14 45.5V65.5H29.5a36 59V52a29.5 45.5Z',
  C: 'M50 28V21a29 0H21a0 21V58a21 79H29a50 58V51H36V58c29 65H21c14 58V21c21 14H29c36 21V28Z',
  D: 'M0 0H28c50 22V57c28 79H0ZM14 14V65H28a36 57V22a28 14Z',
  E: 'M0 0H48V14H14V32H43V46H14V65H49V79H0Z',
  F: 'M0 0H48V14H14V33H42V47H14V79H0Z',
  G: 'M50 27V21a29 0H21a0 21V58a21 79H29a50 58V38H25V51H36V58c29 65H21c14 58V21c21 14H29c36 21V27Z',
  H: 'M0 0H14V32.5H36V0H50V79H36V46.5H14V79H0Z',
  I: 'M0 0H14V79H0Z',
  J: 'M36 0H50V58c29 79H21c0 58V50H14V58a21 65H29a36 58Z',
  K: 'M0 0H14V31L33 0H49.5L28.5 34L50 79H34L19.5 48L14 57V79H0Z',
  L: 'M0 0H14V65H48V79H0Z',
  M: 'M0 0H14.5L25 29L35.5 0H50V79H36V27L25 56L14 27V79H0Z',
  N: 'M0 0H14L36 50V0H50V79H36L14 29V79H0Z',
  O: 'M21 0H29c50 21V58c29 79H21c0 58V21c21 0ZM21 14a14 21V58a21 65H29a36 58V21a29 14Z',
  P: 'M0 0H29c50 21V28c29 49H14V79H0ZM14 14V35H29a36 28V21a29 14Z',
  Q: 'M21 0H29c50 21V58c29 79H21c0 58V21c21 0ZM21 14a14 21V58a21 65H29a36 58V21a29 14ZM22 54L32 47L50 70V79H40Z',
  R: 'M0 0H29c49 20V27Q49 41 38 45L50 79H35L24 47H14V79H0ZM14 14V33.5H28a35 26.5V21a28 14Z',
  S: 'M50 26V21a29 0H21a0 21V26a21 46.5H29c36 53.5V58c29 65H21c14 58V53H0V58a21 79H29a50 58V53a29 32.5H21c14 25.5V21c21 14H29c36 21V26Z',
  T: 'M0 0H50V14H32V79H18V14H0Z',
  U: 'M0 0H14V58a21 65H29a36 58V0H50V58c29 79H21c0 58Z',
  V: 'M0 0H14.5L25 56L35.5 0H50L33.5 79H16.5Z',
  W: 'M0 0H13L16.5 50L22 20H28L33.5 50L37 0H50L43.5 79H30L25 49L20 79H6.5Z',
  X: 'M0 0H15.5L25 24L34.5 0H50L33 39L50 79H34.5L25 54L15.5 79H0L17 39Z',
  Y: 'M0 0H15L25 27L35 0H50L32 44V79H18V44Z',
  Z: 'M1 0H49V13L18.5 65H49V79H1V66L31.5 14H1Z',
  2: 'M0 27V21c21 0H29c50 21V25Q50 32 45 38L20 65H50V79H0V66L33 30Q36 27 36 23V21a29 14H21a14 21V27Z',
  3: 'M0 24V20c20 0H30c49 19V24Q49 35 40 39Q50 43 50 54V59c30 79H20c0 59V54H14V58a21 65H29a36 58V53a28.5 45.5H18V33H28a35 26V20a29 14H21a14 20V24Z',
  4: 'M20 0H35L17 47H28V29H41V47H50V60H41V79H28V60H0V49Z',
  5: 'M2 0H47V14H16V28H29c50 49V58c29 79H21c0 58V53H14V58a21 65H29a36 58V49a29 42H2Z',
  6: 'M49 25V21a29 0H21a0 21V58a21 79H29a50 58V51a29 30H14V21c21 14H28c35 21V25ZM14 44H29c36 51V58c29 65H21c14 58Z',
  7: 'M0 0H50V13L27 79H12L34.5 14H0Z',
  8: 'M20 0H30c48 18V24Q48 34 41 38.5Q50 43 50 54V59c30 79H20c0 59V54Q0 43 9 38.5Q2 34 2 24V18c20 0ZM22 13.5a16 19.5V26a22 32H28a34 26V19.5a28 13.5ZM21 45a14 52V58.5a21 65.5H29a36 58.5V52a29 45Z',
  9: 'M1 54V58a21 79H29a50 58V21a29 0H21a0 21V28a21 49H36V58c29 65H22c15 58V54ZM36 35H21c14 28V21c21 14H29c36 21Z'
}

// Motorbike plates have smaller, thinner letters: 44 by 64 mm with 10 mm strokes. The ones with sloping strokes are drawn
// again for it. For the rest, moving each point to its new place keeps every stroke the right thickness, which just
// shrinking the letter would not.
const THIN = {
  1: 'M0 0H10V64H0Z',
  A: 'M0 64L16 0H28L44 64H33.7L31 53H13L10.3 64ZM22 17L15.4 43.5H28.6Z',
  I: 'M0 0H10V64H0Z',
  K: 'M0 0H10V25L29 0H41.5L24.5 22.4L44 64H33L17.7 31.3L10 41.4V64H0Z',
  M: 'M0 0H11.5L22 26L32.5 0H44V64H34V20L22 49.7L10 20V64H0Z',
  N: 'M0 0H10.5L34 43V0H44V64H33.5L10 21V64H0Z',
  R: 'M0 0H26c43 16V22Q43 34 33 37L44 64H32.8L22 38H10V64H0ZM10 10V28H25.5a33 21.5V16.5a25.5 10Z',
  T: 'M0 0H44V10H27V64H17V10H0Z',
  V: 'M0 0H10.5L22 47L33.5 0H44L28 64H16Z',
  W: 'M0 0H9.5L13.7 43L19 15H25L30.3 43L34.5 0H44L38 64H28.2L22 35L15.8 64H6Z',
  X: 'M0 0H11.3L22 21.4L32.7 0H44L28 32L44 64H32.7L22 42.6L11.3 64H0L16 32Z',
  Y: 'M0 0H11L22 23.3L33 0H44L27 36V64H17V36Z',
  Z: 'M1 0H43V8.5L13.2 54H43V64H1V55.5L30.8 10H1Z',
  2: 'M0 22V17c17 0H27c44 17V20Q44 26 40 31L16.5 54H44V64H0V54.5L31.5 24Q34 21 34 18.5V17a27 10H17a10 17V22Z',
  4: 'M19 0H30L14 38H25V24H35V38H44V48H35V64H25V48H0V39.5Z',
  7: 'M0 0H44V9.5L24.5 64H13.3L32.5 10H0Z'
}
const move = (from, to) => v => { let i = 1; while (i < from.length - 1 && v > from[i]) i++; return to[i - 1] + (v - from[i - 1]) * (to[i] - to[i - 1]) / (from[i] - from[i - 1]) }
const THIN_X = /* @__PURE__ */ move([0, 14, 36, 50], [0, 10, 34, 44]), THIN_Y = /* @__PURE__ */ move([0, 14, 32.5, 46.5, 65, 79], [0, 10, 27, 37, 54, 64]), SAME = v => v
const drawn = new Map()
function outline(letter, bike) { // turns a shape into an ordinary SVG path
  const key = letter + bike; if (drawn.has(key)) return drawn.get(key)
  const shape = bike && THIN[letter] || SHAPES[letter] || '', moved = bike && !THIN[letter], X = moved ? THIN_X : SAME, Y = moved ? THIN_Y : SAME, two = v => +v.toFixed(2); let x = 0, y = 0, d = ''
  for (const [, op, rest] of shape.matchAll(/([A-Zac])([^A-Zac]*)/g)) {
    const n = rest.split(' ').map(Number), was = [x, y]
    if (op === 'Z') d += 'Z'
    else if (op === 'H') d += `H${x = two(X(n[0]))}`
    else if (op === 'V') d += `V${y = two(Y(n[0]))}`
    else if (op === 'Q') d += `Q${two(X(n[0]))} ${two(Y(n[1]))} ${x = two(X(n[2]))} ${y = two(Y(n[3]))}`
    else { x = two(X(n[0])); y = two(Y(n[1])); d += op === 'M' || op === 'L' ? `${op}${x} ${y}` : `A${two(Math.abs(x - was[0]))} ${two(Math.abs(y - was[1]))} 0 0 ${op === 'c' ? 1 : 0} ${x} ${y}` }
  }
  drawn.set(key, d); return d
}

// Sizes in millimetres. LONG is the plate on a car. SMALL is the same with only the smallest margins the law allows, for lists.
const LONG = { w: 520, h: 111, r: 9 }, SMALL = { w: 460, h: 101, r: 10 }, BIKE = { w: 228, h: 178, r: 9 }
const YELLOW = '#f8c70b', WHITE = '#f4f4ef', INK = '#131313'

// Where each letter goes. While someone is `typing`, the gap goes where it would if they carried on.
export function face(text, { bike = false, small = false, typing = false } = {}) {
  const box = bike ? BIKE : small ? SMALL : LONG, raw = tidy(text), whole = !typing && raw.length < 8 && closest(raw, Date.now()), [one, two] = whole ? whole.text.split(' ') : halves(raw)
  const [wide, tall, thin, gap] = bike ? [44, 64, 10, 10] : [50, 79, 14, 11], size = c => c === '1' || c === 'I' ? thin : wide, long = w => [...w].reduce((n, c) => n + size(c) + gap, w ? -gap : 0)
  const marks = [], put = (w, x, y) => { for (const c of w) { marks.push({ d: outline(c, bike), x: +x.toFixed(2), y, w: size(c) }); x += size(c) + gap } }
  if (bike) { const y = (box.h - tall * 2 - 13) / 2; put(one, (box.w - long(one)) / 2, y); put(two, (box.w - long(two)) / 2, y + tall + 13) }                                   // 13 mm between the lines
  else { const y = (box.h - tall) / 2, x = (box.w - long(one) - (two ? 33 + long(two) : 0)) / 2; put(one, x, y); put(two, x + long(one) + 33, y) }                                  // 33 mm between the two halves
  return { ...box, marks, tall, wide, gap, text: two ? `${one} ${two}` : one }
}

// Paints a plate on a canvas at x, y, as wide as you ask. Yellow is for the back, white for the front. Gives back its size.
export function draw(g, text, { x = 0, y = 0, width = 0, bike = false, white = false, small = false } = {}) {
  const f = face(text, { bike, small }), k = (width || f.w) / f.w
  g.save(); g.translate(x, y); g.scale(k, k)
  g.fillStyle = white ? WHITE : YELLOW; g.beginPath(); g.roundRect(0, 0, f.w, f.h, f.r); g.fill()
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(.75, .75, f.w - 1.5, f.h - 1.5, f.r - .75); g.stroke()
  g.fillStyle = INK; for (const m of f.marks) { g.save(); g.translate(m.x, m.y); g.fill(new Path2D(m.d)); g.restore() }
  g.restore(); return { width: f.w * k, height: f.h * k }
}
// The same on a canvas of its own, cut to the plate. Handy as a texture.
export function picture(text, { width = 512, ...how } = {}) {
  const f = face(text, how), c = document.createElement('canvas'); c.width = width; c.height = Math.round(width * f.h / f.w); draw(c.getContext('2d'), text, { width, ...how }); return c
}

// The same again as SVG, for the page.
export function svg(text, { white = false, extra = '', ...how } = {}) {
  const f = face(text, how)
  return `<svg viewBox="0 0 ${f.w} ${f.h}" aria-hidden="true"><rect width="${f.w}" height="${f.h}" rx="${f.r}" fill="${white ? WHITE : YELLOW}"/><g fill="${INK}">${f.marks.map(m => `<path transform="translate(${m.x} ${m.y})" d="${m.d}"/>`).join('')}</g>${extra}</svg>`
}
// A plate as a piece of the page. Its width is up to the page's styles.
export function plate(text, how = {}) {
  const el = document.createElement('span'); el.className = 'reg'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', face(text, how).text); el.innerHTML = svg(text, how); return el
}
