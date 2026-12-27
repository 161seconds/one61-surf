// Keyboard and touch, boiled down to the four things a rider can do.
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'pump', KeyW: 'pump', ArrowDown: 'stall', KeyS: 'stall', Space: 'jump' }
const OTHER = { left: 'right', right: 'left' }
const DRAG = 22, TAP = 220, HOP = 120        // pixels before a drag counts, longest tap and length of the jump it gives, in ms

export function createInput(keys, pad, buttons, now = () => performance.now()) {
  const held = []                            // the keys and buttons that are down and what each one does, newest last
  let thumb = null, hop = -1e9
  const down = name => held.some(k => k.name === name)
  const drop = code => { const i = held.findIndex(k => k.code === code); if (i >= 0) held.splice(i, 1)[0].button?.classList.toggle('down', false) }
  const press = (code, name, button) => { drop(code); button?.classList.toggle('down', true); held.push({ code, button, name: input.mirror ? OTHER[name] ?? name : name }) }

  keys.addEventListener('keydown', e => {
    const name = KEYS[e.code]
    const on = kind => e.target?.matches?.(kind)
    if (!name || e.ctrlKey || e.metaKey || e.altKey || on('input') || (name === 'jump' && on('button, a'))) return
    e.preventDefault()                       // arrows and space would scroll the page
    if (!e.repeat) press(e.code, name)
  })
  keys.addEventListener('keyup', e => drop(e.code))
  keys.addEventListener('blur', () => { while (held.length) drop(held[0].code); thumb = null })

  // The buttons of a touch screen are keys for thumbs. A thumb may slide on to the next one, only a jump takes a press of its own; lifting it lets go.
  buttons.addEventListener('touchstart', e => e.preventDefault())            // a long press opens no menu, and no button takes the focus from the keys
  for (const type of ['pointerdown', 'pointerover']) buttons.addEventListener(type, e => {
    const { target, pointerId } = e, name = target.value, first = type === 'pointerdown'
    if (!name || !e.buttons || name === 'jump' && !first) return
    if (first) target.releasePointerCapture(pointerId)                       // or the finger would belong to the first button until it is lifted
    if (name === 'jump') hop = now()                                         // a tap may be over before the next picture
    press(pointerId, name, target)
  })
  for (const type of ['pointerup', 'pointercancel']) keys.addEventListener(type, e => drop(e.pointerId))

  // One thumb: drag sideways to steer, up to pump, down to stall, tap to jump. A second finger jumps without letting go.
  pad.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return
    if (thumb) { hop = now(); return }
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: now(), moved: false, way: input.mirror ? -1 : 1 }; pad.setPointerCapture?.(e.pointerId)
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

  const input = {
    mirror: false,                           // the camera looks from the front: left and right change places for what is pressed from now on
    read() {
      const { dx = 0, dy = 0, way = 1 } = thumb ?? {}, side = held.findLast(k => OTHER[k.name])?.name
      return {
        steer: side ? (side === 'left' ? -1 : 1) : Math.abs(dx) > DRAG ? Math.sign(dx) * way : 0,
        pump: down('pump') || dy < -DRAG * 1.6 ? 1 : 0,
        stall: down('stall') || dy > DRAG * 1.6 ? 1 : 0,
        jump: down('jump') || now() - hop < HOP ? 1 : 0,
      }
    },
  }
  return input
}
