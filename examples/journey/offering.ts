import * as T from 'three'
import type { Soundscape, World } from '@nyaughh/lantern'
import { votive } from './votive.js'

const cue = [
  [2.23, 'coin'],
  [3.05, 'shake'],
  [4.55, 'bow'],
  [5.94, 'bow'],
  [8.06, 'clap'],
  [8.63, 'clap'],
  [10.25, 'bow'],
] as const

/** The walker stays at the foot of the steps. Only the view advances to
 * the saisen-bako, so cancellation and travel preserve the player's pose. */
export function createOffering(w: World, sound: Soundscape, prefs: { movement: boolean }) {
  const { coin, shadow, left, right, bell, rope, held } = votive(w)
  const position = new T.Vector3(),
    rotation = new T.Quaternion(),
    angle = new T.Euler()
  const upturned = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0)),
  )
  const wrist = new T.Quaternion()
  const qRope = new T.Quaternion()
  const gravity = 9.81
  const release = 1.847,
    strike = 2.23,
    flight = strike - release
  const tip = new T.Vector3(-0.0113, 0.145, -0.001)
  const palm = tip.clone()
  const startWrist = new T.Vector3(0.317, 2.987, -22.049)
  const flick = -2.03,
    yaw = 0.091
  const wristAtRelease = new T.Quaternion().setFromEuler(angle.set(-0.016, yaw, 0, 'YXZ'))
  const tipRotation = wristAtRelease.clone().multiply(upturned)
  const lever = tip.clone().applyQuaternion(tipRotation)
  const launch = startWrist.clone().add(lever)

  // The louvres in sanctuary.ts are tilted 0.46 rad around X. Solve the
  // height of each rim contact from the support radius of the spinning disk.
  const slope = 0.46,
    c = Math.cos(slope),
    s = Math.sin(slope)
  const spin = -4.9
  const faceAtRelease = -Math.PI / 2 - 0.016
  const atStrike = faceAtRelease + spin * flight
  function contactHeight(z: number, axis: number, turn: number) {
    const cosine = -c * Math.sin(axis) - s * Math.cos(axis) * Math.cos(turn)
    const radius = coin.scale.x * (Math.sqrt(1 - cosine * cosine) + 0.068 * Math.abs(cosine))
    return 2.559 + (0.0045 + s * (z + 22.509) + radius) / c
  }
  const impact = new T.Vector3(0.272, contactHeight(-22.495, atStrike, yaw), -22.495)
  const velocity = impact.clone().sub(launch).divideScalar(flight)
  velocity.y += gravity * flight * 0.5
  // Match hand + wrist rotation + sliding speed to the exact initial
  // velocity of the free coin. No finite-difference or frame-rate dependence.
  const slideTime = 0.254
  const slideSpeed = (tip.y - 0.058) / slideTime
  const omega = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(flick)
  const wristVelocity = velocity
    .clone()
    .sub(omega.cross(lever))
    .sub(new T.Vector3(0, slideSpeed, 0).applyQuaternion(tipRotation))
  const secondHit = strike + 0.098
  const endAngle = -Math.PI - slope
  const edgeZ = -22.509 - 0.0305 * c - (0.0045 + coin.scale.x) * s
  const rim = new T.Vector3(0.26, contactHeight(edgeZ, endAngle, 0), edgeZ)
  shadow.rotation.x = -Math.PI / 2 - slope
  shadow.position.set(0.266, 2.559 + 0.0048 * c, -22.509 - 0.0048 * s)
  const plane = new T.Vector4()
  let t = 0,
    running = false
  function cancel() {
    if (!running) return
    left.visible = right.visible = coin.visible = shadow.visible = false
    bell.rotation.set(0, 0, 0)
    rope.rotation.set(0, 0, 0)
    running = false
    held.value = 0
    w.pipeline.closeUp.value = 0
    sound.stopShrine()
    offering.onChange?.(false)
  }
  const smooth = (a: number, b: number) => T.MathUtils.smootherstep(t, a, b)
  const pulse = (a: number, b: number, c: number, d: number) => smooth(a, b) - smooth(c, d)
  const bow = (a: number) => pulse(a, a + 0.52, a + 0.72, a + 1.3)

  // Hermite tangents give the last part of the swing a nonzero velocity.
  function tangent(at: number, duration: number) {
    const u = T.MathUtils.clamp((t - at) / duration, 0, 1)
    return duration * u * u * (u - 1)
  }
  function donation() {
    const lift = pulse(0.72, 1.345, 2.007, 2.47)
    right.visible = lift > 0
    coin.visible = t > 0.72 && t < 2.47
    const rest = 1 - lift
    const draw = pulse(1.3, 1.55, 1.55, 1.835)
    const throwTime = 0.282
    const reach = T.MathUtils.smoothstep(t, release - throwTime, release)
    const q = T.MathUtils.clamp((t - release) / 0.077, 0, 1)
    const through = tangent(release - throwTime, throwTime) + 0.077 * q * (1 - q + (q * q) / 3)
    const follow = smooth(release + 0.004, release + 0.197)
    const settle = smooth(2.01, 2.345)
    right.position.copy(startWrist).addScaledVector(wristVelocity, through)
    right.position.x += 0.036 * (1 - reach) + 0.19 * rest + 0.014 * draw + 0.038 * settle + 0.079 * follow
    right.position.y -= 0.022 * (1 - reach) + 0.49 * rest + 0.015 * draw + 0.06 * settle + 0.117 * follow
    right.position.z += 0.113 * (1 - reach) + 0.34 * rest + 0.045 * draw + 0.028 * settle
    // Approach poses are relative to the eye until it reaches the top step.
    if (t < 1.17) right.position.add(w.camera.position).sub(position)
    wrist.setFromEuler(
      angle.set(
        -0.016 + 0.556 * (1 - reach) - 0.075 * draw + flick * through - 0.163 * follow + 0.117 * settle,
        yaw + 0.274 * (1 - reach) + 0.12 * rest - 0.08 * settle,
        -0.128 * (1 - reach) + 0.28 * rest - 0.15 * settle,
        'YXZ',
      ),
    )
    right.quaternion.copy(wrist).multiply(upturned)

    // The thumb releases first. A short slide over the middle and ring
    // fingers takes the brass from the glove to the pads of the fingers.
    const u = T.MathUtils.clamp(1 + (t - release) / slideTime, 0, 1)
    const slide = u * u * (2 - u)
    const flatten = smooth(1.488, 1.728)
    const bed = T.MathUtils.smoothstep(slide, 0, 0.79)
    palm.set(
      -0.0232 + (0.0232 + tip.x) * bed - 0.0027 * Math.sin(slide * Math.PI) ** 2,
      0.058 + (tip.y - 0.058) * slide,
      -0.002 + 0.001 * bed,
    )
    right.pose({
      cup: 0.51 * (1 - flatten) + 0.15 * draw - 0.08 * smooth(1.728, 1.888) + 0.53 * settle,
      spread: 0.29 + 0.36 * flatten + 0.39 * q - 0.4 * settle,
      pinch: (1.095 - 0.155 * smooth(1.065, 1.344)) * (1 - smooth(1.394, 1.65)),
      holding: 1 - smooth(release - 0.012, release + 0.048),
      coin: palm,
      extend: 1 - smooth(1.98, 2.41),
    })
    if (t < release) {
      coin.position.copy(palm).applyQuaternion(right.quaternion).add(right.position)
      const pitch = -0.133 * (1 - bed) + (spin - flick) * tangent(release - 0.067, 0.067)
      const turn = -0.16 * (1 - bed) + 2.12 * tangent(release - 0.155, 0.155)
      coin.quaternion.setFromEuler(angle.set(pitch - Math.PI / 2, 0, turn)).premultiply(wrist)
    } else if (t < strike) {
      const elapsed = t - release
      coin.position.copy(launch).addScaledVector(velocity, elapsed)
      coin.position.y -= 0.5 * gravity * elapsed * elapsed
      coin.rotation.set(faceAtRelease + spin * elapsed, yaw, 2.12 * elapsed, 'YXZ')
    } else if (t < secondHit) {
      // An inelastic rim strike and a much smaller skip down the bevel.
      const elapsed = t - strike,
        span = secondHit - strike
      coin.position.lerpVectors(impact, rim, elapsed / span)
      coin.position.y += 0.5 * gravity * elapsed * (span - elapsed)
      const arc = elapsed / span
      coin.rotation.set(
        T.MathUtils.lerp(atStrike, endAngle, arc * (2 - arc)),
        yaw * (1 - arc),
        2.12 * flight + 0.18 * arc,
        'YXZ',
      )
    } else {
      // Fall through the sloping gap. Its centreline shifts towards the
      // player as the coin slides below the top of the slats.
      const elapsed = t - secondHit
      const y = rim.y - 0.29 * elapsed - 0.5 * gravity * elapsed * elapsed
      const slot = -22.494 - (0.0505 * c + s * (y - 2.529)) / c
      const guide = smooth(secondHit, secondHit + 0.053)
      coin.position.set(rim.x - 0.099 * elapsed, y, T.MathUtils.lerp(rim.z - 0.41 * elapsed, slot, guide))
      coin.rotation.set(endAngle, 0, 2.12 * flight + 0.18 + 1.42 * elapsed, 'YXZ')
    }
  }
  function ring() {
    const elapsed = Math.max(0, t - 3.05)
    const start = smooth(3.05, 3.24)
    const decay = Math.exp(-2.41 * Math.max(0, elapsed - 0.59))
    const pull = start * decay
    bell.rotation.set(-0.031 * pull * Math.cos(19 * elapsed), 0, 0.074 * pull * Math.sin(14 * elapsed))
    rope.rotation.set(
      -0.082 * pull * Math.sin(12 * elapsed - 0.75),
      0,
      0.025 * pull * Math.sin(10 * elapsed - 0.22),
    )
    const reach = pulse(2.455, 3.01, 3.72, 4.24)
    right.visible = reach > 0
    const grip = pulse(2.8, 3.045, 3.66, 4.03)
    held.value = grip
    const rest = 1 - reach
    right.pose({ cup: 0.18 * (1 - grip), grip, spread: 1.35 * (1 - grip), reach: 0.68 + 0.32 * reach })
    right.position.set(0.077 + 0.195 * rest, -0.968 - 0.5 * rest, 0.081 + 0.36 * rest)
    rope.localToWorld(right.position)
    rope.getWorldQuaternion(qRope)
    right.quaternion
      .setFromEuler(angle.set(-1.4 + 0.44 * rest, 0.39 - 0.11 * grip, 0.035 + 0.11 * rest, 'YXZ'))
      .premultiply(qRope)
  }
  const hands = [left, right]
  // Hands accelerate into contact, remain compressed for two frames,
  // then rebound. The second clap settles into a quiet prayer position.
  function clap(at: number, opening: number, closing: number) {
    if (t <= at - closing) return smooth(opening, at - closing)
    if (t >= at) return 0
    const u = (at - t) / closing
    return u * (1.65 - 0.3 * u - 0.35 * u * u)
  }
  function prayer() {
    const lift = pulse(7.035, 7.634, 9.935, 10.52)
    left.visible = right.visible = lift > 0
    const first = clap(8.06, 7.704, 0.145)
    const second = clap(8.63, 8.089, 0.16)
    const open = first + 0.87 * second + 0.162 * pulse(8.66, 8.756, 8.756, 8.94)
    const width = w.camera.aspect < 0.8 ? 0.067 : 0.121
    const dip = pulse(7.292, 7.68, 8.79, 9.19)
    const hit = pulse(8.043, 8.071, 8.071, 8.148) + pulse(8.612, 8.642, 8.642, 8.726)
    const spring = pulse(8.065, 8.097, 8.097, 8.198) + pulse(8.63, 8.673, 8.673, 8.771)
    const rest = 1 - lift
    // Draw the wrists back under the shoulders before the final bow.
    const lower = smooth(9.94, 10.37) * rest
    const x = (prefs.movement ? 0.321 : 0.18) + 0.005 * Math.sin(t * 4.7) - 0.006 * spring - 0.008 * second
    const y = 2.987 - 0.42 * rest + 0.003 * Math.sin(t * 3.41) - 0.13 * lower
    const z = -21.822 + 0.13 * rest - 0.009 * spring + 0.014 * open + 0.224 * lower
    const tilt = 0.03 * Math.sin(3.14 * t) - 0.022 * dip
    const ca = Math.cos(tilt),
      sa = Math.sin(tilt)
    plane.set(ca, sa, 0, ca * x + sa * y)
    for (const hand of hands) {
      const side = hand === right ? 1 : -1
      const arc = open * (1 + side * (0.055 + 0.084 * second))
      const gap = arc * width + 0.15 * rest
      const pressure = 1 - T.MathUtils.smoothstep(gap, 0.006, 0.086)
      const liftOffset = side * (0.001 + 0.008 * dip)
      const distance = side * (0.0293 + gap - 0.0016 * hit)
      hand.position.set(
        x + distance * ca + liftOffset * sa,
        y + distance * sa - liftOffset + 0.008 * hit - 0.019 * arc,
        z + side * (0.003 * open - 0.002 * dip),
      )
      hand.rotation.set(
        -0.375 - 0.27 * rest - 0.065 * arc + 0.024 * spring + side * (0.012 * dip + 0.047 * second),
        side * (0.046 + 0.36 * arc + 0.27 * rest),
        tilt + side * (0.115 + 0.019 * arc + 0.21 * rest - 0.014 * spring),
        'ZXY',
      )
      hand.pose({
        cup: 0.217 * arc + 0.17 * rest,
        spread: 0.3 * arc + 0.21 * rest,
        press: pressure,
        plane,
        swing: arc,
        recoil: spring,
        freeTip: side < 0 ? dip * pressure : 0,
      })
    }
  }
  function update(dt: number) {
    if (!running) return
    const prev = t
    t += dt
    for (const [at, name] of cue) if (prev < at && t >= at) sound.shrine(name)
    if (t >= 12.85) {
      cancel()
      return
    }
    // Focus on the held coin and the near hands. Settle back onto the
    // box before the coin leaves the palm and the bell starts to swing.
    const reduced = !prefs.movement
    w.pipeline.closeUp.value =
      reduced || w.budget.scale < 0.78
        ? 0
        : pulse(0.64, 1.28, 1.64, 2.13) +
          0.67 * pulse(2.58, 3.01, 3.22, 3.72) +
          pulse(7.02, 7.71, 9.92, 10.46)
    const giving = pulse(0, 0.97, 2.23, 3.03)
    const pull = pulse(3.22, 3.86, 3.92, 4.62)
    const join = pulse(7.05, 7.69, 9.99, 10.43)
    const bend = bow(4.55) + bow(5.94) + bow(10.25)
    const dolly = reduced ? 1 : pulse(0, 1.17, 11.64, 12.85)
    const pitch = reduced ? -0.379 : -0.116 - 0.529 * giving + 0.97 * pull - 0.176 * join - 1.038 * bend
    if (reduced) position.set(0.198, 3.196, -21.37)
    else
      position.set(
        0.18 + 0.079 * giving + 0.141 * join,
        3.216 - 0.291 * bend,
        -21.417 - 0.232 * giving - 0.19 * bend,
      )
    rotation.setFromEuler(
      angle.set(pitch, reduced ? 0.035 : 0.151 - 0.255 * giving + 0.095 * pull - 0.151 * join, 0, 'YXZ'),
    )
    w.camera.position.lerp(position, dolly)
    w.camera.quaternion.slerp(rotation, dolly)
    shadow.visible = t > strike - 0.05 && t < secondHit + 0.053
    if (t < 2.48) donation()
    else {
      coin.visible = false
      if (t < 6.97) ring()
      else prayer()
    }
  }
  const offering = {
    get active() {
      return running
    },
    cancel,
    update,
    onChange: undefined as ((active: boolean) => void) | undefined,
  }
  w.interact({
    position: new T.Vector3(0, 2.707, -22.075),
    label: 'Make an offering',
    distance: 3.63,
    use() {
      if (running) return
      running = true
      t = 0
      offering.onChange?.(true)
    },
  })
  return offering
}
