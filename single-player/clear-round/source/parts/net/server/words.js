// Is a name rude? The words are kept scrambled so nobody has to read them. More can be added in Cloudflare without touching this file: put
// them in the secret called RUDE with spaces between, and = in front of any that only count as a whole word.
// Most come from the "List of Dirty, Naughty, Obscene, and Otherwise Bad Words" (LDNOOBW on GitHub, CC BY 4.0), sorted against a dictionary so
// that Peacock Blue and Pippa are let through, with some added. ANY: refused wherever it turns up. ALONE: only as a word of its own.
import { flat } from '../both.js'
const ANY = new Set(('10748qe 10vvp7m 10w411u 10xihbf 11chyib 11sx6ip 122v6pi 12gd0o3 12puiis 12rsac5 12u3rrp 132vazu 135k5d 13li222 13plhte 13yl14k 1457wh4 14fkbtf 14h9oi0 14oshhs 1523hgc 155h3b9 15fvo3p 15mz6y3 16cyylz 16hao27 16ics0w 16jf6u5 16op402' +
  ' 16tu8qi 17rns84 17vzceh 185li1t 1867rv3 18mdytq 192aknu 19mj789 19o6l49 19v7bqx 19x3vw8 1a2g22p 1a6eaj9 1acumks 1aisa62 1apfjp2 1aphvlf 1b9ei9x 1binbgb 1bq7o9k 1bttyyw 1c9fh6a 1cien0s 1cnrk16 1d1vnt 1dgkyk4 1dldqgc 1eo29j1 1ewyjyb' +
  ' 1f6803z 1fe2xht 1fhzz46 1g854dz 1gmfyi2 1gqyp30 1h486qh 1htcpx1 1im1d8p 1iuunlx 1j8db50 1jrirfg 1jtls70 1jv0kp9 1keefks 1ld3dlm 1liyc50 1lzueg3 1m24kth 1mh66ym 1mnte35 1mov0o5 1mtzxqz 1n0vedo 1ne5s7q 1o2jgop 1o3wg8m 1ob5fz3' +
  ' 1ogqgnx 1owt4rq 1p1uv49 1ps55si 1q43yf6 1r0q734 1r8k3b 1revru5 1ry26ve 1s6uih8 1saxuls 1smf5ui 1snrtdf 1t7cbmx 1tu6jz6 1ubmu64 1ujn2g7 1ull9h3 1uyoy81 1vgj9iw 1vtioe1 1vucnvd 1wf51x4 1wktobu 1wqvgzk 1wuhlyc 1x0ftvd 1xivx62 1xvlao3' +
  ' 1xvmuu4 1y1pk5v 1y2hwt9 1y8fxld 1yawuzt 1ycbij3 1yjgybl 24pvx1 2ifzen 2r1dho 3c8qnm 40fdvk 4cloyi 4vw3ei 5zn972 63iiu2 6i2x4p 6ilkeh 6kw50h 7sm2f6 94e4qo 9cniv8 aff9i0 asl7el b85hk5 bnvb0f brtuq5 cvreka cy3lwm dfzkl0 dn85c5 e8zyog' +
  ' e91xab eb3vxx eqyc6t eze0q0 f79hgw fee1dy fh8483 gc2aul h4g14m huimf6 i091c0 io2faw ivwrkk j426f4 khi14r kqad62 lqohx5 m2iur4 ma7p1v mbg6m9 mfjkdy mhxtt3 mqhidl mrmald mt40h7 mw5ahn n057al ngd4e0 of67m2 oiynjz oq1ll pbhlmq pdfa6d' +
  ' pehdlk q7celv qb5o80 qmad7q qusyl6 r0bb7x ra21ld ryqn9k rzbhca s2vhx0 sj5aik tp9kdf u74m7v ugx6jf uinu1r uqygrm v5w3dm v7s6it vi8muy vri8fk w1l9s4 wpm3td x68qpc ykn8e7 yvi33c yzgqu6 z75u5u zk9ty6 zoniap zwanhs').split(' ')), ALONE = new Set(('1032mzp 1051mqh 10uwxrl 10yzs8e 11hi33s 11ulj2p 120hcjv 139yxdt 13ig1zx 13kvcww 13ukwqt 150zfe1 15jdodu 15wv286 16dnyit 16hn6os 16yqbm2 16z6v31 178w8xt 18f92hz 18yxyyv 1973omt 19dmk05 19o7sz0 19x2mwg 1aa0xqj 1axoqs0 1b08wvy' +
  ' 1b111oc 1b1tk5q 1b2ubtf 1ddoja5 1doppeb 1dx1jgv 1egjov3 1esczzy 1extm4i 1fcbu2d 1fo8x9s 1frp2cz 1g2gkbe 1g4wmwe 1gge2th 1j1d1vs 1kmcocs 1kp1lsp 1ks3thr 1mazmcr 1mb5nmv 1npkzk5 1nqu4as 1nwvla7 1on0gnc 1os2wyf 1pcg33z 1py54ae' +
  ' 1q5twaw 1q9hs5f 1qe90v8 1rd07dn 1rzpjqy 1sm6vk3 1t2mg9e 1tagl0t 1tuoqs8 1tykozq 1v7p2w2 1vhn6s4 1w2cd05 1xfgh2i 1y9t1r4 1yv8fki 1z9oui 20ekfr 2f6qh2 4iaw 5kl94a 6e8dxu 7i1t5t 7xq180 981yl8 9chorx 9qwfiv 9y1fov a1c0q6 a9xyrl aawr7v' +
  ' as9771 bfys50 ccykyw dikqxq dk39oj dzx596 egxquc fw7bk g9da5x gngj42 hbll45 hl3vp6 hwkbox iaifv6 id0657 iq6mrg l0zz4 l3qun lyntj1 n0oi0u nzn55j o5pdfr qf58z7 rglo6i rod1py rzttli s1z7ky s31e38 ue8jlk uf6j42 vy81mf wmjpjg wn47zj' +
  ' wq7c6b x1gwtw z4446r zf706j zmlmab zpgo8q zsp2h0').split(' '))
export const scramble = word => { let h = 0x811c9dc5; for (const c of word) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return (h >>> 0).toString(36) }
const LOOKS = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g' }
const FINE = /penistone|scunthorpe|pussy ?(willow|cat)s?|dick turpin|shii?take|mishit|snigger|swank|\b\w+twater/g // places, plants, mushrooms, and the man himself

export function rude(name, more = '') {
  const text = flat(String(name)).replace(/[0-9]/g, c => LOOKS[c]).replace(/'/g, '').replace(FINE, ' '), words = text.split(/[^a-z]+/).filter(Boolean), all = words.join(''), single = t => t.replace(/(.)\1+/g, '$1')
  const extra = String(more || '').toLowerCase().split(/\s+/).filter(Boolean), alone = new Set(extra.filter(w => w[0] === '=').map(w => w.slice(1))), any = extra.filter(w => w[0] !== '=')
  if ([...words, all].some(w => ALONE.has(scramble(w)) || ALONE.has(scramble(single(w))) || alone.has(w) || alone.has(single(w)))) return true
  for (const t of new Set([all, single(all)])) { if (any.some(w => t.includes(w))) return true; for (let a = 0; a < t.length - 3; a++) for (let b = a + 4; b <= Math.min(t.length, a + 12); b++) if (ANY.has(scramble(t.slice(a, b)))) return true }
  return false
}
