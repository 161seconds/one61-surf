// The best moment on paper, and its film as a video: both are made here and go straight to the player's own machine.
import { clamp, lookAt, mul, perspective, slide } from './math.js'

const CLOSE = 0.82, MOST = 1500                     // share of the picture's height that goes on paper, pixels across the paper at most
const RATE = 30, BITS = 9e6                         // pictures and bits in a second of video
const TYPES = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
const number = new Intl.NumberFormat('vi-VN'), day = new Intl.DateTimeFormat('vi-VN')

// Where a point of the scene lies on a picture of w by h pixels. The view is the one the renderer got.
export function spot({ eye, at, up, fov, shift = [0, 0] }, [x, y, z], w, h) {
  const m = mul(slide(perspective(fov, w / h, 0.1, 1000), ...shift), lookAt(eye, at, up)), q = m[3] * x + m[7] * y + m[11] * z + m[15]
  return [(0.5 + 0.5 * (m[0] * x + m[4] * y + m[8] * z + m[12]) / q) * w, (0.5 - 0.5 * (m[1] * x + m[5] * y + m[9] * z + m[13]) / q) * h]
}
// The part of the picture round (x, y) that goes on paper; upright when the window is.
export function crop([x, y], w, h) {
  const shape = w > h ? 1.5 : 0.8, tall = Math.min(h * CLOSE, w / shape), broad = tall * shape
  return [clamp(x - broad / 2, 0, w - broad), clamp(y - tall / 2, 0, h - tall), broad, tall]
}

// Puts what the canvas shows at this very moment on paper: a white border, below it what was done, for how much, where and when.
export function print(paper, canvas, at, { title, points, place }) {
  const [x, y, broad, tall] = crop(at, canvas.width, canvas.height), w = Math.round(Math.min(MOST, broad)), k = w / broad, edge = Math.round(w * 0.045), foot = Math.round(w * 0.17), c = paper.getContext('2d')
  paper.width = w + 2 * edge; paper.height = Math.round(tall * k) + edge + foot
  c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, paper.width, paper.height); c.imageSmoothingQuality = 'high'; c.drawImage(canvas, x, y, broad, tall, edge, edge, w, tall * k)
  const line = (text, size, weight, color, left, top, align) => { c.font = `${weight} ${Math.round(w * size)}px Phudu, Signika, sans-serif`; c.fillStyle = color; c.textAlign = align; c.fillText(text, left, top, w * (align === 'left' ? 0.7 : 0.3)) }
  const base = paper.height - foot; line(title, 0.06, 800, '#14262c', edge, base + foot * 0.48, 'left'); line(`+${number.format(points)}`, 0.06, 800, '#c4261d', w + edge, base + foot * 0.48, 'right')
  line(`Lướt Sóng, ${place}`, 0.034, 500, '#4b5b5f', edge, base + foot * 0.8, 'left'); line(day.format(new Date()), 0.034, 500, '#4b5b5f', w + edge, base + foot * 0.8, 'right')
}

// Phones hand it to other apps, which they only allow right after a touch; everything else gets a file.
const pack = blob => [new File([blob], `luot-song.${blob.type.includes('mp4') ? 'mp4' : blob.type.includes('webm') ? 'webm' : 'jpg'}`, { type: blob.type.split(';')[0] })]
export const shares = blob => matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: pack(blob) })
export async function save(blob) {
  const files = pack(blob)
  if (shares(blob)) try { return await navigator.share({ files }) } catch (e) { if (e.name === 'AbortError') return }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: files[0].name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3)
}

// Films the canvas. possible: whether this browser can do it at all.
export function createVideo(canvas) {
  const type = globalThis.MediaRecorder && canvas.captureStream && TYPES.find(t => MediaRecorder.isTypeSupported(t)); let recorder = null, stream = null, tapped = null
  const end = () => { for (const t of stream?.getTracks() ?? []) t.stop(); tapped?.end(); recorder = stream = tapped = null }
  return {
    possible: !!type,
    get busy() { return !!recorder },
    // sound: { track, end() } or null. Resolves to the finished video or fails with what went wrong; after cancel() it does neither.
    async start(sound) {
      const parts = []; stream = canvas.captureStream(RATE); tapped = sound; if (sound) stream.addTrack(sound.track)
      try {
        await new Promise((done, fail) => {
          recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS })
          recorder.ondataavailable = e => parts.push(e.data); recorder.onerror = e => fail(e.error); recorder.onstop = done; recorder.start()
        })
        const video = new Blob(parts, { type: recorder.mimeType }); if (!video.size) throw new Error('The video is empty'); return video
      } finally { end() }
    },
    pause(hidden) { if (recorder?.state === (hidden ? 'recording' : 'paused')) recorder[hidden ? 'pause' : 'resume']() },
    finish() { if (recorder && recorder.state !== 'inactive') recorder.stop() },
    cancel() { if (!recorder) return; recorder.ondataavailable = recorder.onerror = recorder.onstop = null; if (recorder.state !== 'inactive') recorder.stop(); end() },
  }
}
