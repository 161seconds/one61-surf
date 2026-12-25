// A challenge in a link: the place, the shape of the sea, the hour, the points to beat and the first seconds of the ride that made
// them. Everything lies behind the #, so it never reaches a server. It comes from outside, so nothing in it is taken on trust.
import { RANGE } from './game.js'
import { find } from './gear.js'
import { read } from './ghost.js'
import { clamp } from './math.js'

export const RIDE = 45                                             // seconds of the ride that travel along
const MARK = '#thach=', LINK = /^1\.([a-z-]{1,24})\.([\w-]+)\.(\d{1,4})\.(\d{1,4})\.(\d{1,4})\.(\d{1,4})\.([1-9]\d{0,6})\.(\d{1,3})$/
const FINE = { swell: 100, slope: 1000, angle: 10 }                 // steps to one metre, to one, to one degree
// Links get cut off or changed on their way through a chat.
const sum = text => { let n = 7; for (const letter of text) n = (n * 31 + letter.charCodeAt()) % 997; return n }

// Null for a ride that was over before there was anything to beat.
export function writeDare({ place, sea, hour, score, trace }) {
  const ride = trace.text(RIDE); if (!(score > 0) || !read(ride)) return null
  const text = ['1', place.id, ride, ...Object.entries(FINE).map(([k, steps]) => Math.round(sea[k] * steps)), Math.round(hour * 100), Math.min(score, 9999999)].join('.')
  return `${MARK}${text}.${sum(text)}`
}
const plain = hash => { try { return decodeURIComponent(hash ?? '') } catch { return '' } }
export const isDare = hash => plain(hash).startsWith(MARK)
// The place of the challenge, with its own sea and hour and { score, film } to beat; null when the link says nothing sensible.
export function readDare(hash) {
  if (!isDare(hash)) return null
  const text = plain(hash).slice(MARK.length), [, id, ride, swell, slope, angle, hour, score, check] = LINK.exec(text) ?? [], scene = find('scene', id), film = read(ride)
  if (!scene || !film || sum(text.slice(0, text.lastIndexOf('.'))) !== +check) return null
  const sea = { swell, slope, angle }; for (const k in FINE) sea[k] = clamp(sea[k] / FINE[k], ...RANGE[k])
  return { ...scene, sea: { ...scene.sea, ...sea }, hour: clamp(hour / 100, ...scene.hours), dare: { score: +score, film } }
}

// Hands a link on: phones offer their own apps, elsewhere it goes to the clipboard. Returns what there is to tell the player.
export async function send(url, text) {
  if (matchMedia('(pointer: coarse)').matches && navigator.share) try { await navigator.share({ title: 'Lướt Sóng', text, url }); return '' } catch (e) { if (e.name === 'AbortError') return '' }
  try { await navigator.clipboard.writeText(url); return 'Đã chép link' } catch { prompt('Chép link này gửi cho bạn:', url); return '' }
}
