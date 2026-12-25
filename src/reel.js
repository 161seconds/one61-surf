// The film of a ride: it always remembers the last seconds and keeps the stretch round the best trick so far.
export const LEAD = 1.2                    // seconds on the film before the picture starts: spray needs time to rise
const HOLD = 9, END = 1.1                   // seconds remembered in any case, and shown after the trick

// What to show of a trick that was over at second t: where the picture begins, its finest moment, and the part that runs slowly.
const CUTS = {
  turn: t => ({ from: t - 1.9, peak: t + 0.2, slow: [t - 0.25, t + 0.75] }),
  tube: (t, { seconds }) => ({ from: t - Math.min(seconds, 3) - 0.9, peak: t - Math.min(seconds / 2, 0.8), slow: [t - Math.min(seconds, 1.4), t + 0.2] }),
  air: (t, { seconds }) => ({ from: t - seconds - 1.4, peak: t - seconds / 2, slow: [t - seconds, t] }),
}

export function createReel() {
  let frames = [], best = null, clip = null
  function develop() {
    const last = frames.at(-1).t, to = Math.min(best.to, last), from = Math.max(best.from, frames[0].t)
    return { ...best, from, to, peak: Math.min(best.peak, to), frames: frames.filter(f => f.t >= from - LEAD && f.t <= to + 0.1) }
  }
  return {
    get length() { return frames.length },
    // The best trick so far, as { kind, points, spins, seconds, from, peak, slow, to, frames }, or null.
    get clip() { return clip ??= best && frames.length > 1 ? develop() : null },
    clear() { frames = []; best = clip = null },
    // One picture of the ride, with the pose that was made for it and the dolphins that leapt along. What happens after a fall is not worth keeping.
    record(r, pose, events, clock, leaps = []) {
      if (r.state !== 'fall') frames.push({ t: r.t, clock, leaps, events: events.filter(e => e.type in CUTS || e.type === 'jump' || e.type === 'splash'), r: { ...r, c: { ...r.c } }, joints: pose.joints.slice(), board: { ...pose.board } })
      while (frames.length && frames[0].t < r.t - HOLD) frames.shift()
      if (best && !clip && r.t > best.to + 0.1) clip = develop()
      for (const e of events) if (CUTS[e.type] && e.points > (best?.points ?? 0)) { best = { kind: e.type, points: e.points, spins: e.spins ?? 0, seconds: e.seconds ?? 0, to: r.t + END, ...CUTS[e.type](r.t, e) }; clip = null }
    },
  }
}
