// Turns the state of the ride into a body on a board: feet planted, hips balanced against the forces of the turn, arms
// reaching for balance or for the wall of the wave. After a fall the same joints become a ragdoll.
import { BIND, J, LENGTH } from './body.js'
import { landHeight } from './beach.js'
import { manner } from './board.js'
import { waterAt } from './camera.js'
import { contact, crestFrame, depthAt } from './wave.js'
import { add, clamp, cross, dot, ease, len, lerp3, norm, scale, smooth, sub } from './math.js'

const COUNT = BIND.length / 3, UP = [0, 1, 0]
const flat = (v, n) => norm(add(v, n, -dot(v, n)))                         // v laid into the plane with normal n
const spin = (v, axis, a) => { const c = Math.cos(a), s = Math.sin(a), k = cross(axis, v), d = dot(axis, v) * (1 - c); return [0, 1, 2].map(i => v[i] * c + k[i] * s + axis[i] * d) }

// Two bones reach from a towards goal; the joint between them points at pole.
export function reach(a, goal, l1, l2, pole) {
  const to = sub(goal, a), d = clamp(len(to), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.003), dir = norm(to)
  const x = (l1 * l1 + d * d - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x))
  return [add(add(a, dir, x), flat(pole, dir), h), add(a, dir, d)]
}

// Ragdoll: which joints are tied together, and which must not fold flat.
const TIES = [], KEEP = []
{
  const tie = (a, b) => TIES.push([J[a], J[b], len(sub(joint(BIND, a), joint(BIND, b)))])
  const chain = (...n) => n.slice(1).forEach((b, i) => tie(n[i], b))
  chain('pelvis', 'spine', 'chest', 'neck', 'head', 'face', 'neck'); chain('hipL', 'hipR', 'pelvis', 'hipL', 'spine', 'hipR'); chain('shL', 'shR', 'chest', 'shL', 'neck', 'shR')
  chain('hipL', 'shR'); chain('hipR', 'shL'); chain('hipL', 'shL'); chain('hipR', 'shR'); chain('head', 'shL'); chain('head', 'shR')
  for (const s of ['L', 'R']) {
    chain('sh' + s, 'el' + s, 'wr' + s, 'ha' + s); chain('hip' + s, 'kn' + s, 'an' + s, 'to' + s)
    KEEP.push([J['sh' + s], J['wr' + s], 0.24], [J['hip' + s], J['an' + s], 0.4], [J['kn' + s], J['to' + s], 0.42], [J['el' + s], J['ha' + s], 0.3], [J['el' + s], J.pelvis, 0.2], [J['wr' + s], J['kn' + s], 0.14])
  }
  KEEP.push([J.knL, J.knR, 0.18], [J.anL, J.anR, 0.16], [J.face, J.chest, 0.24], [J.knL, J.chest, 0.3], [J.knR, J.chest, 0.3])
}
function joint(p, n) { const i = J[n] * 3; return [p[i], p[i + 1], p[i + 2]] }

export function createPose() {
  const joints = new Float64Array(COUNT * 3), board = { pos: [0, 0, 0], fwd: [1, 0, 0], up: [0, 1, 0], right: [0, 0, 1] }
  const put = (n, p) => joints.set(p, J[n] * 3)
  let fresh = true, up, roll, pitch, felt, lastV, hip, hipV, turn, tube, tuck, hands, t, doll, heading, twist
  const pose = { joints, board, reset() { fresh = true; doll = null },
    // sole: how far what is worn on the feet lifts them.
    update(r, dt, sole = 0) {
      if (r.state === 'fall' && !fresh) return tumble(r, dt)
      if (fresh) { up = [r.nx, r.ny, r.nz]; roll = 0; pitch = 0.05; felt = [0, 9.8, 0]; lastV = [r.vx, r.vy, r.vz]; hip = 0.74; hipV = 0; turn = 0; tube = 0; tuck = 0; hands = null; t = 0; doll = null; heading = r.yaw + r.spin; twist = 0 }
      t += dt
      const k = tau => fresh ? 1 : ease(dt, tau), v = [r.vx, r.vy, r.vz], { feet, grab, bank, lift, high } = manner(r.board?.shape)

      // Board: lies on the water, banks into turns, lifts its nose when stalling or taking off.
      up = norm(lerp3(up, r.air ? norm([up[0] * 0.3, 1, up[2] * 0.3]) : [r.nx, r.ny, r.nz], k(r.air ? 0.4 : 0.05)))
      roll += ((r.air ? 0.12 : clamp(0.17 * r.yawRate, -0.62, 0.62)) * bank - roll) * k(0.07)
      pitch += ((r.air ? clamp(Math.atan2(r.vy, 11) * 0.7, -0.35, 0.5) : 0.05 + (r.stalling ? 0.13 : 0)) * bank - pitch) * k(0.12)
      // The ride straightens a crooked landing at once; the board on the picture takes a moment for it.
      const jerk = Math.atan2(Math.sin(heading - r.yaw - r.spin), Math.cos(heading - r.yaw - r.spin)); if (Math.abs(jerk) > 0.5) twist += jerk
      heading = r.yaw + r.spin; twist *= 1 - k(0.08); const a = heading + twist
      let f = flat([Math.cos(a), 0, Math.sin(a)], up), side = cross(f, up), u = up
      u = spin(u, f, roll); side = cross(f, u); f = spin(f, side, pitch); u = cross(side, f)
      board.fwd = f; board.up = u; board.right = side; board.pos = add([r.x, r.y, r.z], u, high + lift * Math.abs(Math.sin(roll)))

      // What the rider feels: gravity plus the pull of the turn. The body leans along it and the legs give under it.
      if (!fresh) { const pull = sub(v, lastV).map(x => clamp(x / dt, -45, 45)); pull[1] += 9.8; felt = lerp3(felt, pull, k(0.13)) }
      lastV = v
      const load = clamp(dot(felt, u) / 9.8, 0, 3)
      turn += (clamp(r.yawRate / 2.7, -1.4, 1.4) - turn) * k(0.1)
      tube += ((r.covered ? 1 : r.ahead < 3 && !r.air ? 0.4 : 0) - tube) * k(0.25)
      tuck += ((r.air && r.trick ? 1 : 0) - tuck) * k(0.14)
      const want = clamp(0.77 - 0.12 * (load - 1) - 0.27 * tube - 0.05 * Math.abs(turn) + 0.018 * Math.sin(t * 2.3) - 0.24 * tuck, 0.44, 0.86)
      if (fresh) hip = want
      hipV += ((want - hip) * 170 - hipV * 19) * dt; hip = clamp(hip + hipV * dt, 0.4, 0.88)

      // Stance: right foot in front, toes and chest towards the wave.
      const wave = scale(side, -1), centre = board.pos, foot = (along, across) => add(add(add(centre, f, along), side, across), u, 0.115 + sole)
      const anR = foot(feet[0], 0.055), anL = foot(feet[1], 0.05), toR = norm(add(scale(wave, 0.8), f, 0.6)), toL = norm(add(scale(wave, 1), f, -0.12))
      const lean = norm(add(scale(u, 0.62), norm(felt), 0.38 * (1 - tuck)))
      const turnTo = (angle, n) => flat(add(scale(wave, Math.cos(angle)), f, Math.sin(angle)), n)
      const hipFace = turnTo(clamp(0.62 + 0.25 * turn, 0.2, 1.1), lean), chestFace = turnTo(clamp(1.0 + 0.55 * turn + 0.15 * tuck, 0.25, 1.75), lean)
      let pelvis = add(add(add(add(centre, f, -0.05), u, 0.1), lean, hip), hipFace, -0.13 - 0.12 * (0.8 - hip))
      let left = cross(lean, hipFace), hipL, hipR
      for (let i = 0; i < 6; i++) {   // sink until both legs reach the deck
        hipL = add(add(pelvis, left, 0.092), lean, -0.04); hipR = add(add(pelvis, left, -0.092), lean, -0.04)
        for (const [h, an] of [[hipL, anL], [hipR, anR]]) { const d = sub(an, h), over = len(d) - (LENGTH.thigh + LENGTH.shin) * 0.985; if (over > 0) pelvis = add(pelvis, norm(d), over) }
      }
      hipL = add(add(pelvis, left, 0.092), lean, -0.04); hipR = add(add(pelvis, left, -0.092), lean, -0.04)
      const kneeL = norm(add(add(scale(toL, 0.75), f, 0.42), u, 0.35)), kneeR = norm(add(add(scale(toR, 0.9), f, 0.12), u, 0.35))
      const [knL, footL] = reach(hipL, anL, LENGTH.thigh, LENGTH.shin, kneeL), [knR, footR] = reach(hipR, anR, LENGTH.thigh, LENGTH.shin, kneeR)

      // Spine folds forward as the crouch deepens; the head keeps looking down the line.
      const fold = 0.3 + (0.84 - hip) * 1.25 + 0.12 * Math.abs(turn), bend = (face, b) => norm(add(scale(lean, Math.cos(b)), face, Math.sin(b)))
      const s1 = bend(hipFace, fold * 0.75), s2 = bend(chestFace, fold), s3 = bend(chestFace, fold * 0.8)
      const spine = add(pelvis, s1, 0.16), chest = add(spine, s2, 0.2), neck = add(chest, s3, 0.15)
      const cf = flat(chestFace, s3), cl = cross(s3, cf), shL = add(add(chest, cl, 0.17), s3, 0.09), shR = add(add(chest, cl, -0.17), s3, 0.09)
      const look = norm(add(add(f, wave, clamp(0.12 - 0.45 * turn, -0.5, 0.7)), UP, 0.02 - 0.1 * tube)), crown = norm(add(add(scale(UP, 0.55), s3, 0.45), look, 0.12))
      const head = add(neck, crown, 0.155), face = add(head, flat(look, crown), 0.1)

      // Hands, as offsets from the shoulders in the board's frame.
      const sway = Math.sin(t * 1.7) * 0.03, bob = Math.sin(t * 2.9 + 1) * 0.025
      const place = (along, out, high) => [along, out, high]
      let goR = lerp3(place(0.36, 0.16 + sway - 0.12 * turn, -0.14 + bob - 0.12 * turn), place(0.4, 0.2, -0.24), tube)
      let goL = lerp3(place(-0.36 + 0.12 * Math.max(0, turn), 0.2 - sway + 0.1 * turn, -0.1 - bob + 0.22 * turn), place(-0.2, 0.42, 0.02), tube)
      goR = lerp3(goR, place(0.28, 0.1, 0.34), tuck)
      if (!hands) hands = [goL, goR]
      hands = [lerp3(hands[0], goL, k(0.11)), lerp3(hands[1], goR, k(0.11))]
      const aim = (sh, h) => add(add(add(sh, f, h[0]), wave, h[1]), lean, h[2])
      let handL = aim(shL, hands[0]); const handR = aim(shR, hands[1])
      if (tuck > 0.01) handL = lerp3(handL, add(add(add(centre, wave, grab[0]), f, -0.05), u, grab[1]), smooth(0.2, 1, tuck))      // grab the rail
      if (tube > 0.05) {     // trail the back hand along the wall, not inside it
        const c = contact(r.w, ...handL, r.waveX, r.gx, r.gz, {})
        if (c.gap < 0.03) handL = add(handL, [c.nx, c.ny, c.nz], Math.min(0.5, 0.03 - c.gap))
      }
      const [elL, wrL] = reach(shL, handL, LENGTH.arm, LENGTH.fore, norm(add(add(scale(s3, -0.8), cf, -0.35), cl, 0.45)))
      const [elR, wrR] = reach(shR, handR, LENGTH.arm, LENGTH.fore, norm(add(add(scale(s3, -0.8), cf, -0.35), cl, -0.45)))
      const haL = add(wrL, norm(add(norm(sub(wrL, elL)), f, -0.25)), 0.085), haR = add(wrR, norm(add(norm(sub(wrR, elR)), wave, 0.15)), 0.085)
      const all = { pelvis, spine, chest, neck, head, face, shL, elL, wrL, haL, shR, elR, wrR, haR, hipL, knL, anL: footL, toL: add(add(footL, toL, 0.15), u, -0.055), hipR, knR, anR: footR, toR: add(add(footR, toR, 0.15), u, -0.055) }
      for (const n in all) put(n, all[n])
      fresh = false
    } }

  // Body and board as points tied together, thrown about by the white water until they float up.
  function tumble(r, dt) {
    const { w } = r
    if (!doll) {
      const n = COUNT + 4, p = new Float64Array(n * 3), v = new Float64Array(n * 3); p.set(joints)
      const corner = (i, a, b) => { for (let k = 0; k < 3; k++) p[(COUNT + i) * 3 + k] = board.pos[k] + board.fwd[k] * a + board.right[k] * b }
      corner(0, 1, 0); corner(1, -1, 0); corner(2, 0, 0.5); corner(3, 0, -0.5)
      for (let i = 0; i < n; i++) {
        const high = i < COUNT ? (p[i * 3 + 1] - board.pos[1]) : 0
        v.set([r.vx * 0.75 + high * 3.5, r.vy + (i < COUNT ? 2.4 : 1), r.vz * 0.6 + (i < COUNT ? 2 : -0.5) + (i % 3 - 1) * 0.8], i * 3)
      }
      doll = { p, v, old: new Float64Array(n * 3), n, t: 0, ties: [...TIES], keep: KEEP }
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const q = [i, j].map(k => p.subarray((COUNT + k) * 3, (COUNT + k) * 3 + 3)); doll.ties.push([COUNT + i, COUNT + j, len(sub(q[0], q[1]))]) }
    }
    const { p, v, old, n, ties, keep } = doll, STEPS = 3, h = dt / STEPS, [sin, cos] = crestFrame(w, -p[J.chest * 3 + 2])
    doll.t += dt
    const wet = new Float64Array(n), sand = new Float64Array(n)
    for (let i = 0; i < n; i++) { const x = p[i * 3], z = p[i * 3 + 2], ashore = z > 0; wet[i] = ashore ? -1 : waterAt(w, x, z, r.waveX) - p[i * 3 + 1]; sand[i] = (ashore ? landHeight(x, z) : -depthAt(-z, w.sea)) + 0.08 }
    // The roller drags everything towards the beach at first, then passes by.
    const rush = 5.5 * Math.exp(-doll.t / 1.3)
    for (let s = 0; s < STEPS; s++) {
      old.set(p)
      for (let i = 0; i < n; i++) {
        const o = i * 3, under = clamp((wet[i] + 0.05) / 0.2, 0, 1), churn = under * (0.5 + 5 * Math.exp(-doll.t / 1.1)), a = doll.t * 5 + i * 0.35
        const light = i >= COUNT ? 3 : i === J.chest || i === J.spine || i === J.head || i === J.neck ? 1.9 : 1.12
        const flow = [sin * rush + Math.sin(a) * churn * 0.7, Math.cos(a * 0.8) * churn * 0.45, cos * rush + Math.cos(a * 1.1) * churn * 0.7], slow = ease(h, 0.28) * under
        for (let k = 0; k < 3; k++) v[o + k] += (flow[k] - v[o + k]) * slow
        v[o + 1] += (under * light - 1) * 9.8 * h
        for (let k = 0; k < 3; k++) p[o + k] += v[o + k] * h
      }
      for (let it = 0; it < 8; it++) {
        for (const [a, b, l] of ties) tieUp(p, a * 3, b * 3, l, false)
        for (const [a, b, l] of keep) tieUp(p, a * 3, b * 3, l, true)
        tieUp(p, J.anL * 3, (COUNT + 1) * 3, 2.2, null)                    // leash
      }
      // Whoever is thrown onto the beach ploughs through the sand for a few metres and stays there.
      for (let i = 0; i < n; i++) { const o = i * 3; if (p[o + 1] < sand[i] + 0.25) { p[o + 1] = Math.max(p[o + 1], sand[i]); for (const k of [o, o + 2]) p[k] += (old[k] - p[k]) * ease(h, 0.15) } }
      for (let i = 0; i < n * 3; i++) v[i] = clamp((p[i] - old[i]) / h, -14, 14)
    }
    joints.set(p.subarray(0, COUNT * 3))
    const c = i => [0, 1, 2].map(k => p[(COUNT + i) * 3 + k]), nose = c(0), tail = c(1), right = c(2), leftRail = c(3)
    board.pos = lerp3(nose, tail, 0.5); board.fwd = norm(sub(nose, tail)); board.right = flat(sub(right, leftRail), board.fwd); board.up = cross(board.right, board.fwd)
  }
  return pose
}

// Moves two points to the wanted distance: exactly (false), at least (true) or at most (null).
function tieUp(p, a, b, l, least) {
  const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-6
  if (least === true && d >= l || least === null && d <= l) return
  const f = (d - l) / d * 0.5
  p[a] += x * f; p[a + 1] += y * f; p[a + 2] += z * f; p[b] -= x * f; p[b + 1] -= y * f; p[b + 2] -= z * f
}
