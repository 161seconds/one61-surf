// The shop: trying on, buying and wearing, and the panel that offers it all. The surfer who shows it stands in showroom.js.
import { EXTRAS, SHELVES, SHORTS, find, traits } from './gear.js'
import { wording } from './lab.js'
import { isRound } from './board.js'
import { portrait, postcard } from './paint.js'
import { makeSwell } from './wave.js'

const AISLES = { board: 'Ván', outfit: 'Quần áo', extra: 'Phụ kiện', scene: 'Phong cảnh' }, LONGEST = Math.max(...SHELVES.board.map(b => b.shape.half))
const PX = 200                                                      // pixels to a metre in the pictures on the shelves
// Width and height of the picture of an article, in metres; extras are all shown equally large, so are the postcards of the places, and what is round stands further back than the boards.
const sizeOf = (kind, { look, shape }) => kind === 'board' ? isRound(shape) ? [1, 1] : [0.62, 2 * LONGEST] : kind === 'extra' ? [1.2, 1.2] : kind === 'scene' ? [1.5, 2.25] : look.leg < SHORTS ? [1.16, 1.5] : [0.8, 0.96]
const number = new Intl.NumberFormat('vi-VN')

// What the surfer has on: what the player owns and wears, and over it what is only being tried.
export function createFitting(locker) {
  let tried = {}, more = new Set(), last = null                      // the board, the outfit and the place being tried, the extras, the extra picked last
  const off = kind => { const { [kind]: _, ...rest } = tried; tried = rest }
  const pickExtra = extra => {
    const asked = last === extra, seen = fitting.on.extras.includes(extra), clear = () => { for (const e of more) if (e.on === extra.on) more.delete(e) }; last = extra
    if (locker.wear('extra', extra.id, !seen)) return clear()
    // Something only tried on shows its price before it comes off, or it could not be bought without taking it off first.
    if (asked && more.has(extra)) more.delete(extra); else { clear(); more.add(extra) }
  }
  const fitting = {
    // What is tried on covers what is worn in the same place.
    get on() { const { extras, ...rest } = locker.wearing, taken = new Set([...more].map(e => e.on)); return { ...rest, ...tried, extras: EXTRAS.filter(a => more.has(a) || extras.includes(a) && !taken.has(a.on)) } },
    // The article the card is about; null until an extra is picked.
    card: kind => kind === 'extra' ? last : fitting.on[kind],
    // Owned things are worn at once, the rest is tried on. Extras come off again when they are picked twice.
    pick(kind, id) {
      const article = find(kind, id); if (!article) return
      if (kind === 'extra') pickExtra(article); else if (locker.wear(kind, id)) off(kind); else tried = { ...tried, [kind]: article }
    },
    buy(kind) { const article = kind === 'extra' ? last : tried[kind], done = !!article && locker.buy(kind, article.id); if (done) { off(kind); more.delete(article) } return done },
    leave() { tried = {}; more = new Set(); last = null },
  }
  return fitting
}
// What the button under an article says; nothing once it is owned.
export function offer(kind, { id, price }, locker) {
  if (locker.has(kind, id)) return null
  const enough = locker.coins >= price
  return { text: enough ? `Mua ${number.format(price)} xu` : `Còn thiếu ${number.format(price - locker.coins)} xu`, enough }
}
const inUse = (kind, article, { extras, ...one }) => kind === 'extra' ? extras.includes(article) : one[kind] === article
// The waves of a place in a few words: how high they come in, and what the seabed panel says last about them.
export const waves = ({ sea }) => `Sóng ${number.format(sea.swell)} m, ${wording(makeSwell(sea)).split(', ').at(-1)}`
export const tag = (kind, article, locker) => inUse(kind, article, locker.wearing) ? 'Đang dùng' : locker.has(kind, article.id) ? 'Đã có' : number.format(article.price)

const make = (name, props = {}, ...children) => { const el = Object.assign(document.createElement(name), props); el.append(...children); return el }
const shell = () => { const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use'); svg.setAttribute('class', 'shell'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#shell'); svg.append(use); return svg }

const NOTHING_YET = { name: 'Đeo mấy món cũng được', say: 'Bấm để đeo thử, bấm lần nữa để tháo.' }

// photo(article, canvas, metres) draws clothes and extras without the person in them, the canvas as tall as said, or returns false to be asked again; bought() is told about every sale.
export function createShop(locker, { photo, bought }) {
  const $ = id => document.getElementById(id), fitting = createFitting(locker), card = $('card'), buy = $('buy'), ride = $('ride'), items = [], todo = []
  let aisle = 'board'
  // Slides the shelf to what the customer has on, and says what that is.
  const worn = () => { const at = items.find(i => i.input.checked && i.kind === aisle); at?.label.scrollIntoView({ block: 'nearest', inline: 'center' }); return at }

  for (const [kind, name] of Object.entries(AISLES)) {
    const door = make('input', { type: 'radio', name: 'aisle', value: kind, className: 'sr' })
    door.addEventListener('change', () => { aisle = kind; refresh(); worn() })
    $('aisles').append(make('label', {}, door, make('span', { textContent: name })))
    const many = kind === 'extra', rack = make('div', { className: 'rack' }); rack.dataset.kind = kind; rack.setAttribute('role', many ? 'group' : 'radiogroup'); rack.setAttribute('aria-label', name)
    rack.addEventListener('wheel', e => { if (!e.deltaX) rack.scrollLeft += e.deltaY }, { passive: true })      // where a rack slides sideways, a mouse can slide it too
    for (const article of SHELVES[kind]) {
      const input = make('input', { type: many ? 'checkbox' : 'radio', name: kind, value: article.id, className: 'sr' }), [wide, tall] = sizeOf(kind, article), canvas = make('canvas', { width: wide * PX, height: tall * PX }), price = make('span', { className: 'tag' })
      canvas.setAttribute('aria-hidden', 'true'); canvas.style.setProperty('--tall', tall); input.addEventListener('change', () => { fitting.pick(kind, article.id); refresh() })
      const label = make('label', {}, input, canvas, make('span', { className: 'sr', textContent: `${article.name}, ` }), price)
      rack.append(label); items.push({ kind, article, input, label, price, rack }); todo.push({ kind, paint: () => kind === 'board' ? portrait(article, canvas, LONGEST) : kind === 'scene' ? postcard(article, canvas) : photo(article, canvas, tall) })
    }
    $('racks').append(rack)
  }
  buy.addEventListener('click', () => {
    const article = fitting.card(aisle); if (!fitting.buy(aisle)) return refresh()
    bought(); refresh(`Đã mua ${article.name}`); items.find(i => i.article === article).input.focus({ preventScroll: true })
  })

  function refresh(news = '') {
    const { on } = fitting, isOn = ({ kind, article }) => kind === 'extra' ? on.extras.includes(article) : on[kind] === article
    const article = fitting.card(aisle), deal = article && offer(aisle, article, locker), [name, say, how] = card.children
    for (const door of $('aisles').querySelectorAll('input')) door.checked = door.value === aisle
    for (const i of items) {
      const text = tag(i.kind, i.article, locker), priced = !locker.has(i.kind, i.article.id)
      i.rack.hidden = i.kind !== aisle; i.input.checked = isOn(i)
      if (i.price.textContent !== text + (priced ? ' xu' : '')) i.price.replaceChildren(...priced ? [shell(), text, make('span', { className: 'sr', textContent: ' xu' })] : [text])
    }
    name.textContent = (article ?? NOTHING_YET).name; say.textContent = (article ?? NOTHING_YET).say
    how.textContent = aisle === 'board' ? traits(article) : aisle === 'scene' ? waves(article) : aisle === 'extra' && article ? on.extras.includes(article) ? 'Bấm lần nữa để tháo ra.' : 'Bấm để đeo vào.' : ''
    $('news').textContent = news
    // One board-shaped button: it sells what is not owned yet, then it takes the customer back to the sea.
    buy.hidden = !deal; ride.className = deal ? 'plain' : 'board'; if (deal) { buy.textContent = deal.text; buy.disabled = !deal.enough }
  }

  return {
    get on() { return fitting.on }, get aisle() { return aisle }, get card() { return fitting.card(aisle) },
    open() {
      refresh(); (worn()?.input ?? $('aisles').querySelector(':checked')).focus({ preventScroll: true })          // somebody without extras starts at the name of the aisle
    },
    close() { fitting.leave() },
    // Draws one picture for the shelves at a time, so that opening the shop never stalls; the shelves in sight come first.
    draw() { const next = todo.find(t => t.kind === aisle) ?? todo[0]; if (next && next.paint() !== false) todo.splice(todo.indexOf(next), 1) },
  }
}
