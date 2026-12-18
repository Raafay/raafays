// Reception practice • British English
// One word per line. Spaces separate the units to highlight. A slash gives
// the sound when the spelling has a different reading, e.g. oo/oo-short.
// Unlisted words (including the tricky-word cards) play as whole words.
// qu, x and nk are treated as units here to match the school sound cards.
(() => {
  'use strict';
  const blends = Object.create(null);
  const sounds = Object.create(null);
  const defaults = {
    c: 'k', ck: 'k', bb: 'b', dd: 'd', ff: 'f', ll: 'l', mm: 'm',
    nn: 'n', ss: 's', tt: 't', zz: 'z'
  };
  const words = `
a/er
air
a m
a n
a t
b a ck p a ck
b a g
b a g s/z
b e d
b e d r oo m
b e d s/z
b e ll
b e ll s/z
b e l t
b e n ch
b e n ch e/i s/z
b e s t
b e tt er
b i g
b oa t
b oi l
b oi l ed/d
b oo/oo-short k
b o x
b o x e/i s/z
b r ow n
b r u sh
b r u sh e/i s/z
b u g
b ur n
b ur n t
b u s
b u s e/i s/z
b u tt er
b u zz
c a b i n
c a n
c ar
c ar d
c ar p e/i t
c a t
c a t s
ch ai n
ch air
ch ee k
ch i m p s
ch i n
ch i p
ch i p s
ch o p
ch ur ch
c l a p
c l ow n
c oa ch
c oa ch e/i s/z
c oa s t
c oa t
c oi n
c oo/oo-short k
c oo/oo-short k ed/t
c oo/oo-short k i ng
c or n
c o t
c ow
c r a b
c r a b s/z
c r i s p
c r i s p s
c u p
d a d
d ar k
d ar k er
d ar k e/i s t
d e s k
d i d
d i g
d i nn er
d i sh
d i sh e/i s/z
d o g
d o g s/z
d o ll
d ow n
d r e ss
d r e ss e/i s/z
d r i nk
d r u m
d r u m k i t
d r u m s/z
d u ck
d u ck s
d u s t b i n
ear
f air
f a n
f ar m
f ar m y ar d
f ee d
f ee d i ng
f ee t
f e ll
f i g
f i ll
f i ll ed/d
f i sh
f i sh i ng
f i zz
f l a g
f l oa t
f l oa t i ng
f l oa t s
f oo d
f or
f or k
f o x
f o x e/i s/z
f r ee
f r o g
f r o g s/z
f u n
f ur
g ar d e/er n
g e t
g i f t
g oa t
g oo/oo-short d
g o t
g r ee n
h a d
h air
h a mm er
h a n d
h a n d b a g
h a n d s t a n d
h a t
h a t s
h ear
h e l m e/i t
h e l m e/i t s
h e l p
h e l p ed/t
h e l p i ng
h e n
h e n s/z
h igh
h igh er
h i ll
h o p
h or n
h o t
h u g
h ur t
i n
i t
j a ck e/i t
j a m
j ar
j e t
j oi n
j u g
j u m p
j u m p ed/t
j u m p i ng
k i ck
k i ck i ng
k i d
k i ng
k i ng s/z
k i ss
k i ss ed/t
k i ss e/i s/z
k i t
k i tt e/er n
k i tt e/er n s/z
l a dd er
l a m p
l a n d e/i d
l a p t o p
l e g
l e tt er
l i d
l igh t
l igh t er
l o g
l o ng
l oo/oo-short k
l oo/oo-short k i ng
l u n ch b o x
l u n ch e/i s/z
m a n
m a p
m a t
m e l t e/i d
m e ss
m i l k
m i ss
m i x
m oo n
m oo n l igh t
m u ch
m u d
m u m
n a p
n a p k i n
n ear
n ee d
n e s t
n igh t
n o t
n ow
o ff
oi l
o n
ow l
p a ck
p ai n t
p air
p a n
p ar k
p a t
p e n
p i c n i c
p i g
p i n
p i nk
p o ck e/i t
p oi n t
p o n d
p o p c or n
p o t
p o t s
p u ff
p u m p k i n
p u m p k i n s/z
qu a ck
qu i ck
qu i ck er
qu i ck e/i s t
r a bb i t
r ai n
r ai n c oa t
r ai n ed/d
r ai n i ng
r ai s/z i/er n
r ai s/z i/er n s/z
r a n
r e d
r e s t e/i d
r i ng
r i ng s/z
r i v er
r oa d
r o b i n
r o ck
r o ck e/i t
r o ck e/i t s
r u n
s a d
s ai l
s ai l ed/d
s ai l i ng
s a n d
s a n d p i t
s a t
s c r u n ch
s ee
s ee d
sh ar k
sh ar p
sh ar p er
sh ar p e/i s t
sh e d
sh ee p
sh e ll s/z
sh i p
sh oo t
sh o p
sh or t
s i ng
s i ng i ng
s i nk
s i t
s i x
s l ee p
s l ee p i ng
s n ai l
s n a p
s o ck
s o ck s
s o f t er
s o f t e/i s t
s p l a sh
s p l i t
s p oo n
s p oo n s/z
s p r i ng
s p r i n t
s t a m p
s t a n d i ng
s t ar
s t ar t
s t ar t s
s t e p
s t o p
s t or m
s t r a p
s t r ee t
s t r i ng
s t r i p
s u mm er
s u n
s u n b ur n
s u n s e t
s w ee t
s w ee t s
s w i m
t ai l
t a p
t ee th
t e n
t e n t
t e n t s
th/th-voiced a n
th/th-voiced a t
th i ck
th i ck e/i s t
th i n
th i ng
th i nk
th/th-voiced i s
th r ee
th u n d er
t i n
t i p
t oa s t
t o p
t or ch
t or ch e/i s/z
t ow n
t r ai n
t r ai n s/z
t r ee
t r ee s/z
t r i p
t r u ck
t r u m p e/i t
t r u m p e/i t s
t ur n
t ur n ed/d
t w i s t
u p
v a n
v e t
v i s/z i t
w ai t
w e b
w e t
w i g
w i ll
w i n
w i n d m i ll
w i n t er
w i sh e/i s/z
w i th/th-voiced
y ar d
y e ll
y e s
z i g z a g
z i p
z oo
`;

  for (const line of words.trim().split('\n')) {
    const parts = [];
    const ids = [];
    for (const unit of line.trim().split(/\s+/)) {
      const [letters, sound] = unit.split('/');
      parts.push(letters);
      ids.push(sound || defaults[letters] || letters);
    }
    const word = parts.join('');
    blends[word] = parts;
    sounds[word] = ids;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {blends,sounds};
    return;
  }
  window.PhonicsBlends = blends;
  window.PhonicsSounds = sounds;
  window.phonicsMarkSound = (mark, example) => {
    // Read the mark in the context of its example, so 'oo' in moon and
    // book play different sounds and the 's' in bags plays the voiced /z/.
    const letters = String(mark).trim().toLowerCase();
    const word = String(example || '').trim().toLowerCase();
    const index = blends[word]?.indexOf(letters) ?? -1;
    return index >= 0 ? sounds[word][index] : defaults[letters] || letters;
  };
})();
