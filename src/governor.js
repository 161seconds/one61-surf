// Keeps the ride smooth on any graphics card: fewer pixels when pictures come late, a few more now and then while they come
// on time. The card's own timing only says how far to step down. Cards run slowly to save power, so a long time by itself
// does not mean trouble. On fast screens an even pace of 60 to 105 pictures a second looks better than more of them in fits
// and starts, so only a card with plenty to spare gets to use every refresh.
const LATE = 1.085, FINE = 1.055, STEP = 0.05, LEAST = 0.5        // time between pictures against the plan, share of full size
const DROP = 0.15, WARM = 2                                        // largest step down, seconds the card gets to wake up
const REST = 0.7, TRY = 1.6                                        // seconds to settle after a change, and on time before trying more
const EVEN = 0.0092, EASY = 3                                      // shortest gap between pictures, milliseconds of work that count as nothing

export function createGovernor(start = 0.9) {
  const gaps = []
  let scale = start, refresh = 1 / 60, every = 1, waited = 0, pace = 1 / 60, gpu = null, rest = WARM, calm = 0, ceiling = 1, since = 0, patience = 6, trying = false
  const set = to => { scale = +to.toFixed(2); rest = REST; calm = 0; pace = every * refresh; gpu = null }
  return {
    get scale() { return scale },
    // gap: seconds since the screen's last refresh. Says whether to draw a picture for this one.
    due(gap) {
      if (gaps.push(gap) === 60) { refresh = Math.min(1 / 60, gaps.sort((a, b) => a - b)[6]); gaps.length = 0 }      // the short ones are the screen's own
      if ((waited += gap) < (every - 0.5) * refresh) return false
      waited = 0; return true
    },
    // dt: seconds since the last picture. ms: milliseconds the card worked on one, or null when it cannot be measured.
    frame(dt, ms) {
      if (dt > 0.25) return                                        // the tab was hidden
      if (ms !== null) gpu = gpu === null ? ms : gpu + (ms - gpu) * 0.1
      const swift = scale === 1 && gpu !== null && gpu < (every === 1 ? EASY * 1.4 : EASY), was = every
      every = swift ? 1 : Math.max(1, Math.ceil(EVEN / refresh - 0.05)); const plan = every * refresh
      if (every !== was) pace = plan
      pace += (Math.min(dt, 0.045) - pace) * 0.04
      if ((since += dt) > patience) ceiling = 1                    // whatever slowed the card down may be gone by now
      if ((rest -= dt) > 0) return
      if (pace > plan * LATE && scale > LEAST && (gpu === null || gpu > plan * 600)) {      // a card with time to spare is not the one to blame
        const want = Math.floor(scale * Math.sqrt(plan * 840 / (gpu ?? pace * 1000)) / STEP + 1e-6) * STEP
        ceiling = +(scale - STEP).toFixed(2); if (trying) patience *= 1.6                       // it was too soon for more
        trying = false; since = 0
        set(Math.max(LEAST, scale - DROP, Math.min(ceiling, want)))
      } else if (pace < plan * FINE && scale < ceiling && (calm += dt) > TRY) { trying = true; set(Math.min(ceiling, scale + Math.max(STEP, Math.floor((ceiling - scale) / 2 / STEP) * STEP))) }
    },
  }
}
