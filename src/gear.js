// What the shop sells. Prices are in shell coins; a practised rider brings home about ninety from one ride.
import { SCENES } from './scenes.js'

// A board handles a little differently from the first one: turn, glide and spin are shares of what that one does.
const FINS = [[-0.84, 0, 1.15, 0], [-0.62, 0.15, 0.8, -0.05], [-0.62, -0.15, 0.8, 0.05]]      // along, across, size, toe-in

export const BOARDS = [
  { id: 'mat-thuyen', name: 'Mắt Thuyền', price: 0, turn: 1, glide: 1, spin: 1, say: 'Vẽ đôi mắt như mũi ghe miền biển, để ván thấy đường về.',
    shape: { half: 1.02, width: 0.265, nose: [2.3, 0.62], tail: [2.9, 0.56], notch: 0, fins: FINS } },
  // A sedge mat: its front is rolled up, its warp hangs out at the back.
  { id: 'chieu-hoa', name: 'Chiếu Hoa', price: 150, turn: 1.03, glide: 0.92, spin: 1.1, say: 'Chiếu cói in hoa, trải ra mời khách, cuộn mũi lên là ra khơi.',
    shape: { make: 'mat', half: 0.98, width: 0.29, nose: [60, 0.5], tail: [60, 0.5], notch: 0, fins: [] } },
  { id: 'la-chuoi', name: 'Lá Chuối', price: 200, turn: 0.93, glide: 1.1, spin: 0.94, say: 'Ván dài như tàu lá, đã trôi là khó dừng.',
    shape: { half: 1.36, width: 0.282, nose: [3.4, 0.5], tail: [3.2, 0.6], notch: 0, fins: [[-1.06, 0, 1.5, 0]] } },
  { id: 'dua-hau', name: 'Dưa Hấu', price: 260, turn: 1.09, glide: 0.93, spin: 1.04, say: 'Nửa trái dưa mát lạnh. Đừng ăn hết trước khi vào bờ.',
    shape: { make: 'melon', half: 0.86, width: 0.295, nose: [2.1, 0.52], tail: [2.1, 0.52], notch: 0, fins: [] } },
  { id: 'ca-chuon', name: 'Cá Chuồn', price: 320, turn: 1.02, glide: 0.97, spin: 1.1, say: 'Ván đuôi én, rời mặt nước là thành cá bay.',
    shape: { half: 0.9, width: 0.272, nose: [1.9, 0.74], tail: [5.5, 0.5], notch: 0.15, fins: [[-0.66, 0.15, 1.15, -0.04], [-0.66, -0.15, 1.15, 0.04]] } },
  { id: 'banh-mi', name: 'Bánh Mì', price: 380, turn: 0.95, glide: 1.09, spin: 1, say: 'Ổ mì dài kẹp đủ thứ, vỏ giòn rụm, càng trôi càng thấy đói.',
    shape: { make: 'loaf', half: 1.28, width: 0.24, nose: [2.6, 0.55], tail: [2.6, 0.55], notch: 0, fins: [] } },
  { id: 'tho-cam', name: 'Thổ Cẩm', price: 450, turn: 1.1, glide: 0.95, spin: 1.04, say: 'Hoa văn dệt vùng cao trên chiếc ván ngắn thích quẹo.',
    shape: { half: 0.94, width: 0.246, nose: [1.75, 0.86], tail: [4.6, 0.5], notch: 0, fins: [[-0.8, 0, 1, 0], [-0.58, 0.15, 1, -0.06], [-0.58, -0.15, 1, 0.06]] } },
  { id: 'dong-ho', name: 'Đông Hồ', price: 520, turn: 1.04, glide: 1.04, spin: 1.04, say: 'Cá chép tranh Đông Hồ in trên giấy điệp, đang tìm đường hóa rồng.',
    shape: { half: 1, width: 0.272, nose: [2.1, 0.7], tail: [2.3, 0.62], notch: 0, fins: FINS } },
  { id: 'men-lam', name: 'Men Lam', price: 600, turn: 1.06, glide: 1.06, spin: 1, say: 'Sen lam trên men trắng, bóng như bình gốm mới ra lò.',
    shape: { half: 1.1, width: 0.262, nose: [2, 0.7], tail: [2.4, 0.66], notch: 0, fins: FINS.map(([x, ...f]) => [x - 0.06, ...f]) } },
  // The raft of the fishermen of Sầm Sơn: seven bamboo poles with their bow bent up.
  { id: 'be-tre', name: 'Bè Tre', price: 700, turn: 0.97, glide: 1.1, spin: 1.03, say: 'Bè luồng của dân chài Sầm Sơn, sóng dữ cũng đè lên mà đi.',
    shape: { make: 'raft', half: 1.34, width: 0.294, nose: [3, 0.4], tail: [8, 0.3], notch: 0, fins: [] } },
  { id: 'rong-ly', name: 'Rồng Lý', price: 800, turn: 1.08, glide: 1.08, spin: 1.08, say: 'Rồng vàng uốn khúc trên nền sơn mài. Con sóng cũng là một khúc rồng.',
    shape: { half: 1.06, width: 0.256, nose: [1.8, 0.8], tail: [2.6, 0.7], notch: 0.05, fins: FINS } },
  { id: 'trong-dong', name: 'Trống Đồng', price: 1000, turn: 1.1, glide: 1.1, spin: 1.1, say: 'Mặt trống có ngôi sao, có chim Lạc. Đáp xuống nghe như sấm gọi mưa.',
    shape: { make: 'drum', half: 0.7, width: 0.7, nose: [2, 0.5], tail: [2, 0.5], notch: 0, fins: [] } },
  // No board at all but a basket boat: round, its rim deep metres above the water.
  { id: 'thung-chai', name: 'Thúng Chai', price: 1500, turn: 1.06, glide: 0.95, spin: 1.1, say: 'Thuyền thúng đan bằng tre. Tròn vo nên xoay hướng nào cũng ưng.',
    shape: { make: 'basket', half: 0.78, width: 0.78, nose: [2, 0.5], tail: [2, 0.5], notch: 0, fins: [], deep: 0.42 } },
]

// How clothes are cut, in metres on the body as it is modelled (body.js): where the sleeve ends along the arm, the heights
// of the shirt's hem, the trousers' hem and the collar; how far the cloth hangs off the skin at the chest, the sleeve, the
// hip and the ankle. Colours: top, its trim, trousers, their trim. The print is drawn in the surfer's shader (surfer.js).
const cut = (print, colours, sleeve, hem, leg, neck, loose = [0, 0, 0, 0]) => ({ print, colours, sleeve, hem, leg, neck, loose })
export const SHORTS = 0.637

export const OUTFITS = [
  { id: 'co-do', name: 'Cờ đỏ sao vàng', price: 0, say: 'Áo đỏ, sao vàng trước ngực và sau lưng.',
    look: cut('star', ['#ad302b', '#f9ca34', '#29354c', '#f9ca34'], 0.215, 1, SHORTS, 1.476) },
  { id: 'ba-lo', name: 'Áo ba lỗ, quần hoa', price: 40, say: 'Đồ của mấy chú ngồi uống cà phê vỉa hè mỗi sáng.',
    look: cut('vest', ['#f1f0ea', '#d9d8d0', '#27549a', '#f6d8e2'], 0, 0.965, SHORTS, 1.5, [0.007, 0, 0.004, 0.004]) },
  { id: 'ao-ke', name: 'Áo kẻ thuỷ thủ', price: 80, say: 'Kẻ ngang xanh trắng, dễ nhận ra giữa bọt sóng.',
    look: cut('stripes', ['#f2f1ea', '#1d3a6b', '#1f3052', '#f2f1ea'], 0.2, 0.965, SHORTS, 1.48, [0.009, 0.011, 0, 0]) },
  { id: 'ao-hoa', name: 'Áo hoa đi biển', price: 120, say: 'Nguyên bộ hoa lá, đúng kiểu cả nhà đi Sầm Sơn.',
    look: cut('flowers', ['#12a3a6', '#fff3d0', '#12a3a6', '#fff3d0'], 0.2, 0.93, SHORTS, 1.49, [0.017, 0.02, 0.006, 0.006]) },
  { id: 'the-duc', name: 'Đồ thể dục', price: 160, say: 'Bộ đồng phục thứ Hai nào cũng quên mang.',
    look: cut('school', ['#f4f5f3', '#1f5fc0', '#1f4fa3', '#f4f5f3'], 0.2, 0.945, 0.115, 1.505, [0.013, 0.014, 0.012, 0.015]) },
  { id: 'do-lan', name: 'Đồ lặn dài tay', price: 220, say: 'Kín từ cổ tới chân, nước lạnh cũng mặc kệ.',
    look: cut('wetsuit', ['#1b2126', '#17b3b8', '#1b2126', '#5d6a72'], 0.51, 1, 0.105, 1.515, [0.002, 0.002, 0.003, 0.002]) },
  { id: 'ba-ba', name: 'Áo bà ba', price: 300, say: 'Áo miền sông nước, nay ra lướt sóng biển.',
    look: cut('ba-ba', ['#6d4a7a', '#46284f', '#1c1b22', '#1c1b22'], 0.47, 0.905, 0.135, 1.485, [0.015, 0.014, 0.012, 0.034]) },
]

// What goes on over the clothes (extras.js). on: the place on the body it takes; one thing fits in each, and things in different places can be worn together.
// sole: how many metres it lifts the feet.
export const EXTRAS = [
  { id: 'dep-to-ong', name: 'Dép tổ ong', price: 50, on: 'feet', sole: 0.0165, say: 'Đi chợ, đi học, nay đi lướt sóng. Chưa thấy đôi nào đứt quai.' },
  { id: 'khan-ran', name: 'Khăn rằn', price: 60, on: 'neck', say: 'Quấn cổ, lau mặt, lau ván, việc gì cũng xong.' },
  { id: 'kinh-den', name: 'Kính đen', price: 90, on: 'eyes', say: 'Ngã thì ngã, ngầu vẫn phải ngầu.' },
  { id: 'kinh-lan', name: 'Kính lặn', price: 110, on: 'eyes', say: 'Có cả ống thở, để lúc ngã còn kịp ngắm cá.' },
  { id: 'non-la', name: 'Nón lá', price: 150, on: 'head', say: 'Che nắng che mưa. Có quai lụa nên bay cao cũng không rơi.' },
  { id: 'vong-hoa', name: 'Vòng hoa', price: 180, on: 'chest', say: 'Hoa sứ trắng xâu với hoa giấy hồng, như khách vừa tới đảo.' },
  { id: 'mai-rua', name: 'Mai rùa', price: 200, on: 'back', say: 'Chậm mà chắc. Chỉ ngại lúc ngã ngửa.' },
  { id: 'den-ong-sao', name: 'Đèn ông sao', price: 280, on: 'back', say: 'Đèn rằm tháng Tám đeo ra biển. Trời tối là tự sáng.' },
  { id: 'phao-vit', name: 'Phao vịt', price: 350, on: 'waist', say: 'Biết bơi rồi vẫn đeo, cho có bạn.' },
  { id: 'chan-cong', name: 'Chăn con công', price: 420, on: 'back', say: 'Chăn của bà, buộc lên vai là thành siêu nhân.' },
  { id: 'dau-lan', name: 'Đầu lân', price: 650, on: 'head', say: 'Tùng cheng! Lân xuống biển thì múa trên đầu sóng.' },
]

export const soleOf = extras => Math.max(0, ...extras.map(e => e.sole ?? 0))
export const SHELVES = { board: BOARDS, outfit: OUTFITS, extra: EXTRAS, scene: SCENES }
export const find = (kind, id) => SHELVES[kind]?.find(a => a.id === id)

const WORDS = { turn: 'quẹo', glide: 'giữ tốc độ', spin: 'xoay' }
export function traits(board) {
  const parts = Object.entries(WORDS).map(([k, word]) => [Math.round((board[k] - 1) * 100), word]).filter(([by]) => by).sort((a, b) => (b[0] > 0) - (a[0] > 0))
  if (!parts.length) return 'Việc gì cũng vừa phải.'
  const text = parts.map(([by, word]) => `${word} ${by > 0 ? '+' : '−'}${Math.abs(by)}%`).join(', ')
  return text[0].toUpperCase() + text.slice(1)
}
