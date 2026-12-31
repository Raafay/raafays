// The time of day and the weather at every point of each road. It is the same for everyone, so times can be compared.
// Each road tells its own story. The North Circular goes from first light into the morning rush. The M62 leaves Liverpool in the
// afternoon, meets a storm on the tops, runs through the night and comes out into the sunrise. A lap of the M25 lasts one whole night.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

// how far along the road (0 to 1), the time there, the sun's compass bearing and height in degrees, how broken the cloud is, how hard it rains
const DAYS = {
  a406: [[0, 4.35, 44, -5.5, .55, 0], [.05, 4.6, 47, -3, .65, 0], [.115, 4.95, 52, .6, .7, 0], [.20, 5.3, 57, 3.6, .75, 0], [.32, 5.8, 66, 8, .7, 0], [.44, 6.5, 77, 15, .85, 0], [.56, 7.2, 88, 23, .4, 0], [.63, 7.5, 95, 26, .05, .75], [.76, 8.1, 105, 30, .05, .9], [.83, 8.4, 112, 33, .45, .1], [1, 9.1, 126, 39, .7, 0]],
  m62: [[0, 15.4, 236, 22, .8, 0], [.09, 15.9, 242, 18, .55, 0], [.12, 16.1, 244, 16, .15, .55], [.17, 16.4, 248, 14, .5, 0], [.28, 17.2, 257, 8, .45, 0], [.36, 17.9, 264, 3, .1, .55], [.41, 18.3, 268, 0, 0, 1], [.48, 19, 276, -5, 0, .9], [.54, 20.2, 290, -13, .4, 0], [.72, 28.6, 62, -12, .5, 0], [.80, 29.5, 68, -5.5, .75, 0], [.87, 30.1, 72, -.6, .85, 0], [.93, 30.6, 76, 3.4, .9, 0], [1, 31.2, 82, 8, .9, 0]],
  m25: [[0, 16.3, 240, 15, .85, 0], [.09, 17, 248, 9, .8, 0], [.17, 17.6, 254, 3.8, .8, 0], [.235, 18.1, 260, .2, .8, 0], [.30, 18.7, 266, -5, .6, 0], [.36, 19.8, 276, -13, .3, 0], [.40, 20.6, 284, -16, 0, 1], [.53, 24, 0, -20, 0, .9], [.58, 25.5, 30, -18, .4, 0], [.72, 28.9, 88, -12, .6, 0], [.79, 29.6, 98, -5.5, .8, 0], [.85, 30.1, 107, -.6, .9, 0], [.91, 30.6, 116, 3.6, .85, 0], [1, 31.4, 128, 10, .9, 0]]
}
// the light and the haze for each height of the sun, from deep night to full day
const LIGHT = [[-12, [.052, .063, .094], [.021, .026, .040]], [-8, [.090, .108, .165], [.050, .060, .095]], [-4, [.235, .255, .345], [.190, .185, .250]], [0, [.54, .47, .47], [.50, .375, .345]], [4, [.86, .74, .65], [.70, .585, .505]], [10, [1, .93, .86], [.71, .70, .70]], [18, [1, 1, 1], [.66, .72, .80]]]
const at = (tab, x) => { let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; return [tab[i], tab[i + 1], clamp((x - tab[i][0]) / (tab[i + 1][0] - tab[i][0]), 0, 1)] }

export function sky(road, s, dark, wetter) { // the last two are for looking at a place an hour later, when it is darker and raining harder
  const [a, b, t] = at(road.day || DAYS[road.id] || DAYS.a406, road.progress(s)), v = i => a[i] + (b[i] - a[i]) * t, turn = ((b[2] - a[2] + 540) % 360) - 180, rain = wetter ?? v(5), h = v(1) % 24, clear = v(4) * (1 - rain)
  let up = v(3); if (dark != null) up = Math.min(up, 3 - dark * 13); const night = dark ?? 1 - ease(up, -10, 3.5), [p, q, k] = at(LIGHT, up), grey = c => { const l = c[0] * .3 + c[1] * .5 + c[2] * .2; return mix(c, [l * .96, l, l * 1.05], rain * .8) }
  const amb = grey(mix(p[1], q[1], k)).map(x => x * (1 - rain * .22) * (1 - clear * ease(up, 4, 14) * .26)), fog = grey(mix(p[2], q[2], k)).map(x => x * (1 - rain * .15)), low = Math.exp(-(((up - 1) / 6) ** 2)) * (.25 + .75 * clear) * (1 - rain * .85), warm = ease(up, 16, 1), gold = mix([1, .95, .86], up > -1.5 ? [1.05, .52, .20] : [.72, .30, .27], warm)
  return {
    night, rain, wet: clamp(.62 + rain * .4 - clear * .34 - ease(up, 5, 20) * .12, .10, 1), amb, fog, haze: .0005 + rain * .0013 + (road.now?.moor || 0) * .0004 + low * .0004, hour: h, clock: `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`,
    sun: [(a[2] + turn * t) * .0174533, up * .0174533, low, clear], sunset: [...gold, clear * ease(up, -.5, 7) * 2.1] // the last number is how strongly it shines
  }
}
