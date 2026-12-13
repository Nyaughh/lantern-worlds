import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as T from 'three'
import type { Interaction, Soundscape, World } from '@nyaughh/lantern'
import { createOffering } from '../examples/journey/offering.js'

// Exercise the real animation and joint matrices without a renderer or sound device.
function ritual() {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.055, 600)
  const cues: string[] = []
  let prompt!: Interaction
  const world = {
    scene,
    camera,
    light: { uniforms: {} },
    budget: { scale: 1 },
    pipeline: { closeUp: { value: 0 } },
    interact(target: Interaction) {
      prompt = target
    },
  } as unknown as World
  const sound = { shrine: (s: string) => cues.push(s), stopShrine() {} } as unknown as Soundscape
  const offering = createOffering(world, sound, { movement: true })
  prompt.use()
  let elapsed = 0
  const mesh = (name: string) =>
    scene.getObjectByName('Offering / ' + name) as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  function at(t: number) {
    camera.position.set(0, 2.7, -20.31)
    camera.rotation.set(0.04, 0, 0)
    offering.update(t - elapsed)
    scene.updateMatrixWorld()
    elapsed = t
    return mesh('five yen').position.clone()
  }
  return { at, mesh, cues, offering }
}

test('the slipping coin carries its velocity into free fall and skips on contact', () => {
  const { at, cues, mesh } = ritual()
  const release = 1.847
  const h = 0.00001
  const a = at(release - h),
    b = at(release),
    c = at(release + h)
  const before = b.clone().sub(a).divideScalar(h)
  const after = c.sub(b).divideScalar(h)
  assert.ok(before.distanceTo(after) < 0.003, 'release must not jump or change velocity')
  assert.ok(after.z < 0 && after.y > 0)
  const y1 = at(1.92).y,
    y2 = at(2.02).y,
    y3 = at(2.12).y
  assert.ok(Math.abs((y3 - 2 * y2 + y1) / 0.01 + 9.81) < 1e-7)
  const impact = at(2.23)
  assert.deepEqual(cues, ['coin'])
  assert.ok(at(2.25).y > impact.y)
  assert.ok(at(2.46).y < 2.46)
  at(2.5)
  assert.ok(!mesh('five yen').visible && !mesh('rim shadow').visible)
})

test('both claps reach the same plane at the sound cue and separate between strikes', () => {
  const { at, cues, mesh, offering } = ritual()
  const left = mesh('left hand'),
    right = mesh('right hand')
  const p = new T.Vector3(),
    q = new T.Vector3()
  for (const t of [8.06, 8.63]) {
    at(t - 0.12)
    assert.ok(right.position.x - left.position.x > 0.19)
    at(t)
    assert.equal(cues.at(-1), 'clap')
    for (const hand of [left, right]) {
      const u = hand.material.uniforms
      assert.equal(u.press.value, 1)
      const { position, weight } = hand.geometry.attributes
      const joints = u.joints.value as T.Matrix4[]
      const plane = u.plane.value as T.Vector4
      let palm = Infinity,
        pad = Infinity
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i)
        if (y < 0.005) continue
        p.fromBufferAttribute(position, i)
        q.copy(p).applyMatrix4(joints[weight.getY(i)])
        p.applyMatrix4(joints[weight.getX(i)]).lerp(q, weight.getZ(i)).applyMatrix4(hand.matrixWorld)
        // The shader flattens this small overlap against the common plane.
        const d = u.side.value * (plane.x * p.x + plane.y * p.y - plane.w)
        if (y < 0.078) palm = Math.min(palm, d)
        if (y > 0.125) pad = Math.min(pad, d)
      }
      assert.ok(palm <= 0 && palm > -0.006, 'gloves should meet with slight compression')
      assert.ok(pad <= 0 && pad > -0.006, 'finger pads should meet with slight compression')
    }
  }
  at(12.86)
  assert.deepEqual(cues, ['coin', 'shake', 'bow', 'bow', 'clap', 'clap', 'bow'])
  assert.ok(!offering.active && !left.visible && !right.visible)
})
