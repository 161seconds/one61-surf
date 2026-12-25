// After the fall: the best trick of the ride once more, as a film behind the words, as a photo, and as a video to take home.
import { J } from './body.js'
import { praise } from './hud.js'
import { createVideo, print, save, shares, spot } from './print.js'
import { createReel } from './reel.js'
import { createReplay, createStill } from './replay.js'

const $ = id => document.getElementById(id), points = new Intl.NumberFormat('vi-VN')

// place(): the name of the place one surfs in. track: see replay.js.
export function createEncore(canvas, { still, audio, track, place }) {
  const reel = createReel(), video = createVideo(canvas), paper = $('photo'), button = $('film')
  let film = null, wanted = false, due = false, ready = null, told = ''
  const say = text => { if (text !== told) button.textContent = told = text }, idle = () => { due = false; ready = null; say('Lưu video') }
  // A new film from the start, or for those who asked for less motion the still they had before.
  const wind = open => { film = createReplay(reel.clip, { still: still && !open, open, track }) }
  for (const id of ['photo', 'save']) $(id).addEventListener('click', () => paper.toBlob(blob => save(blob), 'image/jpeg', 0.92))
  const halt = () => { video.cancel(); idle(); wind(false) }, keep = blob => { idle(); if (shares(blob)) { ready = blob; say('Xong, bấm để lưu') } else save(blob) }
  button.addEventListener('click', () => { if (ready) { save(ready); idle() } else if (video.busy || due) halt(); else { wind(true); due = true; say('Đang quay 0%') } })
  document.addEventListener('visibilitychange', () => video.pause(document.hidden)); button.hidden = !video.possible; idle()

  return {
    record: reel.record,
    get film() { return film }, get filming() { return due || video.busy },
    // The ride is over, or a new one begins.
    open() { wanted = !!reel.clip },
    close() { video.cancel(); idle(); reel.clear(); film = null; wanted = false; $('print').hidden = true },
    // take(film) draws one picture on the canvas and returns the view it was drawn from. The finest moment goes on paper before anything else is shown.
    develop(take) {
      if (!wanted) return
      wanted = false; const { clip } = reel, one = film = createStill(clip, track), title = praise({ type: clip.kind, ...clip })
      print(paper, canvas, spot(take(one), one.pose.joints.slice(J.chest * 3, J.chest * 3 + 3), canvas.width, canvas.height), { title, points: clip.points, place: place() })
      paper.setAttribute('aria-label', `Cú đẹp nhất: ${title}, ${points.format(clip.points)} điểm`); $('print').hidden = false; if (!still) wind(false)
    },
    // A picture was drawn. seen: it was one of the film, perhaps the first of a video or the last.
    drawn(seen) {
      if (!seen) { if (due || video.busy) halt(); return }
      if (due) { due = false; video.start(audio.tap()).then(keep).catch(() => say('Quay hỏng rồi, bấm để thử lại')) }
      if (!video.busy) return
      if (film.rounds) { video.finish(); if (still) wind(false) } else say(`Đang quay ${Math.floor(film.done * 20) * 5}%`)
    },
  }
}
