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
  const { coin, left, right, bell, rope, held } = votive(w)
  const position = new T.Vector3(),
    rotation = new T.Quaternion(),
    angle = new T.Euler()
  const upturned = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0)),
  )
  const palm = new T.Vector3(-0.0255, 0.058, -0.002)
  const face = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI * 0.5)
  const wrist = new T.Quaternion()
  const qRope = new T.Quaternion()
  // Resolve the exact release pose once. The toss can cross the release
  // time between frames, and the hand withdraws while the coin is in flight.
  palmPose(1, 1, 0)
  const launch = palm.clone().applyQuaternion(right.quaternion).add(right.position)
  let t = 0,
    running = false
  function cancel() {
    if (!running) return
    left.visible = right.visible = coin.visible = false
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

  function palmPose(lift: number, toss: number, draw: number) {
    const rest = 1 - lift
    right.position.set(
      0.353 - 0.042 * toss + 0.19 * rest + 0.011 * draw,
      2.965 + 0.049 * toss - 0.49 * rest - 0.027 * draw,
      -21.936 - 0.11 * toss + 0.34 * rest + 0.049 * draw,
    )
    wrist.setFromEuler(
      angle.set(
        0.54 - 0.56 * toss - 0.06 * draw,
        0.365 - 0.274 * toss + 0.12 * rest,
        -0.128 + 0.064 * toss + 0.28 * rest,
        'YXZ',
      ),
    )
    right.quaternion.copy(wrist).multiply(upturned)
  }
  function donation() {
    const lift = pulse(0.72, 1.345, 1.965, 2.47)
    const draw = pulse(1.31, 1.58, 1.58, 1.83)
    const toss = smooth(1.56, 1.91)
    const release = T.MathUtils.smootherstep(1.84, 1.56, 1.91)
    right.visible = lift > 0
    palmPose(lift, toss / release, draw)
    // Keep the wrist below the player's view during the approach even
    // when they started the ritual further away from the steps.
    if (t < 1.17) right.position.add(w.camera.position).sub(position)
    right.pose(
      0.62 + 0.27 * draw - 0.61 * toss + 0.43 * smooth(1.985, 2.29),
      0,
      0.42 + 0.87 * toss,
      0,
      1 - smooth(1.84, 1.91),
      0,
      1 - smooth(1.93, 2.39),
    )
    coin.visible = t > 0.72 && t < 2.48
    if (t < 1.84) {
      coin.position.copy(palm).applyQuaternion(right.quaternion).add(right.position)
      coin.quaternion.copy(wrist).multiply(face)
    } else if (t < 2.23) {
      // Solve the toss between the release transform and the collision point.
      const u = (t - 1.84) / 0.39
      coin.position.set(0.272, 2.584, -22.495).lerp(launch, 1 - u)
      coin.position.y += 4.905 * 0.39 * 0.39 * u * (1 - u)
      coin.rotation.set(-1.591 - u * 5.24, 0.091 + 0.229 * u, -0.064 + u * 2.44, 'YXZ')
    } else {
      const u = smooth(2.23, 2.36)
      coin.position.set(
        0.272 - 0.016 * u,
        2.584 + 0.021 * Math.sin(u * Math.PI) - 4.905 * Math.max(0, t - 2.3) ** 2,
        -22.495 - 0.05 * u,
      )
      coin.rotation.set(-6.831 + 0.55 * u, 0.32 * (1 - u), 2.376 + u * 0.57, 'YXZ')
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
    right.pose(0.18 * (1 - grip), grip, 1.35 * (1 - grip), 0, 0, 0.68 + 0.32 * reach)
    right.position.set(0.077 + 0.195 * rest, -0.968 - 0.5 * rest, 0.081 + 0.36 * rest)
    rope.localToWorld(right.position)
    rope.getWorldQuaternion(qRope)
    right.quaternion
      .setFromEuler(angle.set(-1.4 + 0.44 * rest, 0.39 - 0.11 * grip, 0.035 + 0.11 * rest, 'YXZ'))
      .premultiply(qRope)
  }
  const hands = [left, right]
  function prayer() {
    const lift = pulse(7.06, 7.73, 9.98, 10.54)
    left.visible = right.visible = lift > 0
    const open = pulse(7.66, 7.9, 7.9, 8.06) + pulse(8.095, 8.43, 8.43, 8.63)
    const width = w.camera.aspect < 0.8 ? 0.067 : 0.114
    const offset = 0.0015 + 0.0055 * pulse(7.29, 7.72, 8.68, 9.14)
    const impact = pulse(7.99, 8.06, 8.06, 8.235) + pulse(8.535, 8.63, 8.63, 8.81)
    const breath = 0.003 * Math.sin(t * 3.41)
    for (const hand of hands) {
      const s = hand === right ? 1 : -1
      const rest = 1 - lift
      const gap = open * width + 0.15 * rest
      const contact = lift * (1 - open)
      hand.position.set(
        (prefs.movement ? 0.321 : 0.18) + s * (0.0313 + gap - 0.001 * impact),
        2.987 - 0.42 * rest - s * offset + 0.013 * impact + breath,
        -21.822 + 0.13 * rest - 0.018 * impact + 0.029 * open,
      )
      hand.rotation.set(
        -0.375 - 0.27 * rest - 0.055 * open,
        s * (0.058 + 0.57 * open + 0.27 * rest),
        s * (0.115 + 0.033 * open + 0.21 * rest),
        'YXZ',
      )
      hand.pose(0.32 * open + 0.19 * rest, 0, 0.43 * open + 0.23 * rest, contact, 0)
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
