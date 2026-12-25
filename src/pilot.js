// Rides by itself behind the title screen: carves, waits for the tube, then jumps off the lip.
export function pilot(r) {
  const t = r.t % 27, keys = { steer: 0, pump: 0, stall: 0, jump: 0 }
  if (r.air) keys.steer = r.trick && Math.abs(r.spin) < 5 ? 1 : 0
  else if (t < 9.5) keys.steer = r.ahead > -1 ? -1 : 0
  else if (t < 16) keys.stall = r.ahead > -2.5 ? 1 : 0
  else if (t < 19 || r.ahead < 3) keys.pump = 1
  else { keys.steer = -1; keys.jump = r.height > 0.72 && r.yaw < -0.45 && r.speed > 10 ? 1 : 0 }
  return keys
}
