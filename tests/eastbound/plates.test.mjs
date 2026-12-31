// Checks the number plate rules.   node --test tests/plates.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'
import { check, halves, face, svg } from '../../single-player/eastbound/plates.js'
const DEC26 = Date.UTC(2026, 11, 31), on = (y, m, d = 1) => Date.UTC(y, m - 1, d), ok = (t, now = DEC26) => check(t, now).text, no = (t, now = DEC26) => check(t, now).say

test('every real kind is let in, and spaced the way it should be', () => {
  for (const [typed, text, style] of [
    ['ab12cde', 'AB12 CDE', 'current'], ['BD 76XYZ', 'BD76 XYZ', 'current'], ['hw62 zzz', 'HW62 ZZZ', 'current'],
    ['A123BCD', 'A123 BCD', 'prefix'], ['a1 bcd', 'A1 BCD', 'prefix'], ['Y999YYY', 'Y999 YYY', 'prefix'], ['Q123ABC', 'Q123 ABC', 'prefix'],
    ['abc123d', 'ABC 123D', 'suffix'], ['ABC 1Y', 'ABC 1Y', 'suffix'],
    ['1ABC', '1 ABC', 'dateless'], ['ABC1', 'ABC 1', 'dateless'], ['ABC999', 'ABC 999', 'dateless'], ['999 ABC', '999 ABC', 'dateless'], ['A1', 'A 1', 'dateless'], ['1A', '1 A', 'dateless'], ['AB1234', 'AB 1234', 'dateless'], ['1234AB', '1234 AB', 'dateless'], ['9999 A', '9999 A', 'dateless'],
    ['abz1234', 'ABZ 1234', 'northern'], ['AIA 1', 'AIA 1', 'northern'], ['XIL1483', 'XIL 1483', 'northern'], ['AZ 1235', 'AZ 1235', 'northern'], ['1234 IA', '1234 IA', 'northern'], ['1234ABZ', '1234 ABZ', 'northern'], ['IIW 101', 'IIW 101', 'northern'], ['QNI 4321', 'QNI 4321', 'northern'], ['BVI 20', 'BVI 20', 'northern']
  ]) { const r = check(typed, DEC26); assert.equal(r.text, text, typed); assert.equal(r.style, style, typed); assert.equal(r.plate, text.replace(' ', '')) }
  for (const p of ['SV26 OFA', 'YX70 OHG', 'LB62 BUS', 'SJ16 ZZA', 'OE11 YNJ', 'P22 TDV', 'TYR 10R', 'BUS 340', 'RIL 4586', 'MRZ 6931', 'R12 OXF', 'HW63 FHC', 'WJ55 HLR', 'KX64 AEC']) assert.equal(ok(p), p, 'on a real bus') // from operators' published fleet lists
})
test('letters that were never used are refused, with a reason', () => {
  for (const [t, why] of [['AQ12 CDE', /I or a Q/], ['AB12 IDE', /I or a Q/], ['AB12 CQE', /I or a Q/], ['ZA12 CDE', /Z can only/], ['O123 ABC', /No plate has O as its first/], ['U123 ABC', /No plate has U/], ['Z123 ABC', /No plate has Z/], ['A123 ABZ', /I, a Q or a Z/], ['ABC 123O', /No plate has O as its last/], ['ABC 123U', /No plate has U/], ['ABQ 123D', /I, a Q or a Z/],
    ['ABC 1234', /Only Northern Ireland/], ['1234 ABC', /Only Northern Ireland/], ['ZA 1234', /Irish/], ['IK 123', /Irish/], ['ZIA 123', /Irish/], ['AQ 12', /never have a Q/], ['MN12 ABC', /Isle of Man/], ['MAN 123', /Isle of Man/], ['BMN 123A', /Isle of Man/],
    ['ABC 012', /nought/], ['0123 ABC', /nought/], ['AB12 C', /finished/], ['ABC', /finished/], ['123', /finished/], ['A123 B', /finished/], ['AB12 CDEF', /7 letters/], ['A1B2C3', /isn\u2019t a UK plate/], ['', /Type a/], ['AB12 \u00c9DE', /letters and numbers only/], ['<b>', /letters and numbers only/]]) assert.match(no(t) || 'let in', why, t)
})
test('the age number has to have come out', () => {
  assert.equal(no('AB51 CDE', on(2001, 8, 31)), '51 plates come out in September 2001.'); assert.equal(ok('AB51 CDE', on(2001, 9)), 'AB51 CDE'); assert.equal(ok('AB02 CDE', on(2002, 3)), 'AB02 CDE')
  assert.equal(ok('AB26 CDE'), 'AB26 CDE'); assert.equal(ok('AB76 CDE'), 'AB76 CDE'); assert.equal(no('AB76 CDE', on(2026, 8, 31)), '76 plates come out in September 2026.')
  assert.equal(no('AB27 CDE'), '27 plates come out in March 2027.'); assert.equal(ok('AB27 CDE', on(2027, 3)), 'AB27 CDE'); assert.equal(no('AB77 CDE'), '77 plates come out in September 2027.')
  assert.equal(no('AB01 CDE'), 'There has never been a plate with 01 in it.'); assert.equal(no('AB00 CDE'), '00 plates come out in September 2050.'); assert.equal(no('AB50 CDE'), '50 plates come out in March 2050.')
  let n = 0; for (let i = 0; i < 100; i++) if (ok(`AB${String(i).padStart(2, '0')} CDE`)) n++; assert.equal(n, 25 + 26) // 02 to 26, and 51 to 76
})
test('O for nought and I for one are put right, and look the same anyway', () => {
  assert.equal(ok('S011 ABC'), 'SO11 ABC'); assert.equal(ok('LO12 ABC'), 'LO12 ABC'); assert.equal(ok('ABI2 CDE'), 'AB12 CDE'); assert.equal(ok('AB1O CDE'), 'AB10 CDE'); assert.equal(ok('I0I ABC'), '101 ABC'); assert.equal(ok('A1L 1234'), 'AIL 1234'); assert.equal(ok('AI12 CDE'), 'A112 CDE')
  assert.equal(svg('AB10 CDE'), svg('ABIO CDE'))
})
test('rude ones are refused, however they are spelt', () => { // mild ones, and some DVLA itself is reported to have held back
  for (const t of ['AB12 BUM', 'P15 OFF', 'AR76 RSE', 'UP15 BUM', 'BO11 OCK', 'PR11 CKS', 'CO12 CKS', 'B12 UMS', 'PU18 BES', 'BA12 STD', 'JE76 HAD', 'GB26 OMB', 'AL14 LAH', 'PEN 15', 'T1 TTS', '5 EX']) assert.match(no(t) || 'let in', /isn\u2019t allowed/, t)
  for (const t of ['SC04 THY', 'PA55 ENG', 'AS51 GNS', 'CL55 CKS', 'BA55 DRM', 'SU55 EXX', 'F4 NNG', 'H8 TER', 'ES53 XAA', 'M4 NGO', 'K1 NGS', 'PAK 1', 'R44 FAY']) assert.ok(ok(t), t) // no harm in these
  assert.match(check('AB12 RUD', DEC26, '=rud').say, /allowed/); assert.match(check('B07 HER', DEC26, 'bother').say, /./); assert.match(check('BO07 HER', DEC26, 'bother').say, /allowed/); assert.ok(check('AB12 RUD', DEC26, '=rude bother').text)
})
test('the gap moves as it is typed', () => {
  const as = t => halves(t).join('|'); assert.deepEqual(['a', 'ab', 'ab1', 'ab12', 'ab12c', 'ab12cde'].map(as), ['A|', 'AB|', 'AB1|', 'AB12|', 'AB12|C', 'AB12|CDE'])
  assert.deepEqual(['a12', 'a123b', 'abc1', 'abc123d', '12ab', '123abc', 'ab123', 'a1234', 'abz1234'].map(as), ['A12|', 'A123|B', 'ABC|1', 'ABC|123D', '12|AB', '123|ABC', 'AB|123', 'A|1234', 'ABZ|1234'])
})
test('letters are drawn to the size and spacing in the regulations', () => {
  const f = face('AB12 CDE'), right = m => m.x + m.w, gaps = f.marks.slice(1).map((m, i) => +(m.x - right(f.marks[i])).toFixed(2)); assert.deepEqual(gaps, [11, 11, 11, 33, 11, 11]); assert.deepEqual(f.marks.map(m => m.w), [50, 50, 14, 50, 50, 50, 50]); assert.equal(f.w, 520); assert.equal(f.h, 111)
  assert.ok(Math.abs(f.marks[0].x - (f.w - right(f.marks.at(-1)))) < .02, 'in the middle'); assert.ok(face('WM88 WWW').marks[0].x >= 11, 'the margin is never under 11 mm')
  const b = face('AB28 CDE', { bike: true }), rows = [...new Set(b.marks.map(m => m.y))]; assert.equal(rows.length, 2); assert.equal(rows[1] - rows[0], 64 + 13); assert.equal(b.marks[1].x - right(b.marks[0]), 10); assert.ok(b.marks[0].x >= 11); assert.equal(b.marks.length, 7)
  for (const c of 'ABCDEFGHJKLMNOPQRSTUVWXYZ0123456789') for (const bike of [false, true]) assert.match(face(c, { bike, typing: true }).marks[0].d, /^M[\d.]+ [\d.]+.*Z$/, c)
})
