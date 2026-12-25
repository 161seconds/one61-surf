// The way from one place to another: a wall of foam rises over the lens, the places change behind it, and it runs off again
// as soon as the new one can be drawn.
const RISE = 0.5, FALL = 0.9                                        // seconds

// here: the place on screen. With still switched on nothing moves: the last picture stays until the next one is there.
export function createCrossing(here, { still = false } = {}) {
  let goal = here, white = 0, held = false
  return {
    get white() { return still ? 0 : white },
    // The place that was put up last cannot be drawn yet.
    get held() { return held },
    // now: do not wait for the foam to rise.
    to(place, now = false) { goal = place; if (now && goal !== here) white = 1 },
    // ready: everything the last place needs is there. Returns the place that has to be put up now, if there is one.
    update(dt, ready) {
      if (goal !== here) {
        white = still ? 1 : Math.min(1, white + dt / RISE); if (white < 1) return null
        held = true; return here = goal
      }
      held &&= !ready; if (!held) white = Math.max(0, white - dt / FALL)
      return null
    },
  }
}
