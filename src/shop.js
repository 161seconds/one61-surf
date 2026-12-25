// The shop: trying on, buying and wearing, and the panel that offers it all. The surfer who shows it stands in showroom.js.
import { SHELVES, SHORTS, find, traits } from './gear.js'
import { portrait } from './paint.js'

const AISLES = { board: 'Ván', outfit: 'Quần áo' }, LONGEST = Math.max(...SHELVES.board.map(b => b.shape.half))
const PX = 200                                                      // pixels to a metre in the pictures on the shelves
// Width and height of the picture of an article, in metres.
const sizeOf = (kind, { look }) => kind === 'board' ? [0.62, 2 * LONGEST] : look.leg < SHORTS ? [1.16, 1.5] : [0.8, 0.96]
const number = new Intl.NumberFormat('vi-VN')

// What the surfer has on: what the player owns and wears, and over it what is only being tried.
export function createFitting(locker) {
  let tried = {}
  const off = kind => { const { [kind]: _, ...rest } = tried; tried = rest }
  return {
    get on() { return { ...locker.wearing, ...tried } },
    // Owned things are worn at once, the rest is tried on.
    pick(kind, id) { if (locker.wear(kind, id)) off(kind); else if (find(kind, id)) tried = { ...tried, [kind]: find(kind, id) } },
    buy(kind) { const done = !!tried[kind] && locker.buy(kind, tried[kind].id); if (done) off(kind); return done },
    leave() { tried = {} },
  }
}
// What the button under an article says; nothing once it is owned.
export function offer(kind, { id, price }, locker) {
  if (locker.has(kind, id)) return null
  const enough = locker.coins >= price
  return { text: enough ? `Mua ${number.format(price)} xu` : `Còn thiếu ${number.format(price - locker.coins)} xu`, enough }
}
export const tag = (kind, article, locker) => locker.wearing[kind] === article ? 'Đang dùng' : locker.has(kind, article.id) ? 'Đã có' : number.format(article.price)

const make = (name, props = {}, ...children) => { const el = Object.assign(document.createElement(name), props); el.append(...children); return el }
const shell = () => { const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use'); svg.setAttribute('class', 'shell'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#shell'); svg.append(use); return svg }

// clothes(outfit, canvas, metres) draws an outfit without the person in it, the canvas as tall as said, or returns false to be asked again; bought() is told about every sale.
export function createShop(locker, { clothes, bought }) {
  const $ = id => document.getElementById(id), fitting = createFitting(locker), card = $('card'), buy = $('buy'), ride = $('ride'), items = [], todo = []
  let aisle = 'board'

  for (const [kind, name] of Object.entries(AISLES)) {
    const door = make('input', { type: 'radio', name: 'aisle', value: kind, className: 'sr' })
    door.addEventListener('change', () => { aisle = kind; refresh() })
    $('aisles').append(make('label', {}, door, make('span', { textContent: name })))
    const rack = make('div', { className: 'rack' }); rack.dataset.kind = kind; rack.setAttribute('role', 'radiogroup'); rack.setAttribute('aria-label', name)
    for (const article of SHELVES[kind]) {
      const input = make('input', { type: 'radio', name: kind, value: article.id, className: 'sr' }), [wide, tall] = sizeOf(kind, article), canvas = make('canvas', { width: wide * PX, height: tall * PX }), price = make('span', { className: 'tag' })
      canvas.setAttribute('aria-hidden', 'true'); canvas.style.setProperty('--tall', tall); input.addEventListener('change', () => { fitting.pick(kind, article.id); refresh() })
      const label = make('label', {}, input, canvas, make('span', { className: 'sr', textContent: `${article.name}, ` }), price)
      rack.append(label); items.push({ kind, article, input, label, price, rack }); todo.push(() => kind === 'board' ? portrait(article, canvas, LONGEST) : clothes(article, canvas, tall))
    }
    $('racks').append(rack)
  }
  buy.addEventListener('click', () => {
    const { name } = fitting.on[aisle]; if (!fitting.buy(aisle)) return refresh()
    bought(); refresh(`Đã mua ${name}`); items.find(i => i.input.checked && i.kind === aisle).input.focus({ preventScroll: true })
  })

  function refresh(news = '') {
    const { [aisle]: article } = fitting.on, deal = offer(aisle, article, locker), [name, say, how] = card.children
    for (const door of $('aisles').querySelectorAll('input')) door.checked = door.value === aisle
    for (const i of items) {
      const text = tag(i.kind, i.article, locker), priced = !locker.has(i.kind, i.article.id)
      i.rack.hidden = i.kind !== aisle; i.input.checked = fitting.on[i.kind] === i.article
      if (i.price.textContent !== text + (priced ? ' xu' : '')) i.price.replaceChildren(...priced ? [shell(), text, make('span', { className: 'sr', textContent: ' xu' })] : [text])
    }
    name.textContent = article.name; say.textContent = article.say; how.textContent = aisle === 'board' ? traits(article) : ''
    $('news').textContent = news
    // One board-shaped button: it sells what is not owned yet, then it takes the customer back to the sea.
    buy.hidden = !deal; ride.className = deal ? 'plain' : 'board'; if (deal) { buy.textContent = deal.text; buy.disabled = !deal.enough }
  }

  return {
    get on() { return fitting.on }, get aisle() { return aisle },
    open() { refresh(); const { input, label } = items.find(i => i.input.checked && i.kind === aisle); input.focus({ preventScroll: true }); label.scrollIntoView({ block: 'nearest', inline: 'center' }) },
    close() { fitting.leave() },
    // Draws one picture for the shelves at a time, so that opening the shop never stalls.
    draw() { if (todo.length && todo[0]() !== false) todo.shift() },
  }
}
