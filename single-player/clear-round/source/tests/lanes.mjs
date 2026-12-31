import { course, lanes } from '../src/course.js'
import { Horse, Show, pilotTo } from '../src/ride.js'
import { ahead } from '../src/track.js'
const got = {}; let bad = 0; for (let s = 0; s < 150; s++) for (const r of [1, 3]) { const c = course(9000 + s, r), a = lanes(c, 40); got[Math.min(40, Math.ceil(a.length / 5) * 5)] = (got[Math.min(40, Math.ceil(a.length / 5) * 5)] || 0) + 1; if (a.length < 6) bad++ } console.log('places found, courses:', JSON.stringify(got), 'under six:', bad); const c = course(9000, 1); console.log(lanes(c, 8).map(p => p.x.toFixed(1) + ',' + p.z.toFixed(1)).join(' '))
