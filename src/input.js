// Keyboard and touch, boiled down to the four things a rider can do.
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'pump', KeyW: 'pump', ArrowDown: 'stall', KeyS: 'stall', Space: 'jump' }
const DRAG = 22, TAP = 220, HOP = 120        // pixels before a drag counts, longest tap and length of the jump it gives, in ms

export function createInput(keys, pad, now = () => performance.now()) {
  const held = []                            // newest key last
  let thumb = null, hop = -1e9
  const drop = name => { const i = held.indexOf(name); if (i >= 0) held.splice(i, 1) }

  keys.addEventListener('keydown', e => {
    const name = KEYS[e.code]
    const on = kind => e.target?.matches?.(kind)
    if (!name || e.ctrlKey || e.metaKey || e.altKey || on('input') || (name === 'jump' && on('button, a'))) return
    e.preventDefault()                       // arrows and space would scroll the page
    if (!e.repeat) { drop(name); held.push(name) }
  })
  keys.addEventListener('keyup', e => drop(KEYS[e.code]))
  keys.addEventListener('blur', () => { held.length = 0; thumb = null })

  // One thumb: drag sideways to steer, up to pump, down to stall, tap to jump. A second finger jumps without letting go.
  pad.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return
    if (thumb) { hop = now(); return }
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: now(), moved: false }; pad.setPointerCapture?.(e.pointerId)
  })
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== thumb?.id) return
    thumb.dx = e.clientX - thumb.x; thumb.dy = e.clientY - thumb.y
    if (Math.hypot(thumb.dx, thumb.dy) > DRAG) thumb.moved = true
  })
  for (const type of ['pointerup', 'pointercancel']) pad.addEventListener(type, e => {
    if (e.pointerId !== thumb?.id) return
    if (type === 'pointerup' && !thumb.moved && now() - thumb.at < TAP) hop = now()
    thumb = null
  })

  return {
    read() {
      const { dx = 0, dy = 0 } = thumb ?? {}, side = held.findLast(k => k === 'left' || k === 'right')
      return {
        steer: side ? (side === 'left' ? -1 : 1) : Math.abs(dx) > DRAG ? Math.sign(dx) : 0,
        pump: held.includes('pump') || dy < -DRAG * 1.6 ? 1 : 0,
        stall: held.includes('stall') || dy > DRAG * 1.6 ? 1 : 0,
        jump: held.includes('jump') || now() - hop < HOP ? 1 : 0,
      }
    },
  }
}
