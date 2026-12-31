// Lays out courses in the background, so the horse never stutters while the next ten fences are being worked out.
import { course } from './course.js'
onmessage = e => { const [seed, round] = e.data; try { postMessage([seed, round, course(seed, round)]) } catch { postMessage([seed, round, null]) } }
