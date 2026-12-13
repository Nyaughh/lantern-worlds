import { Box3, Frustum, Matrix4, Mesh, Vector3, type Scene } from 'three'

/** The main walk follows Z. Store triangles in narrow slabs along that axis
 * so Three can omit sections behind the viewer in a single indexed draw.
 * Each bounds test covers complete triangles and their wind displacement.
 * Traversing across the path naturally falls back to the entire range. */
export function partition(scene: Scene) {
  const v = new Vector3()
  const frustum = new Frustum(),
    vp = new Matrix4()
  for (const mesh of scene.children) {
    if (!(mesh instanceof Mesh)) continue
    const g = mesh.geometry
    const index = g.index
    // The hall faces +Z. Draw its balustrades, offering box and shutters
    // before the layered walls behind them, using the same indices.
    const hall = mesh.name === 'Prayer hall / timber'
    if (!index || (!hall && index.count < 8_000 * 3)) continue
    const flags = mesh.material.defines
    if (
      !hall &&
      mesh.name !== 'Japanese cedars' &&
      !flags?.SOIL &&
      !flags?.FALLEN &&
      !flags?.PLUME &&
      !flags?.GRASS &&
      !flags?.CANOPY &&
      !flags?.BARK &&
      !flags?.ROCK &&
      !flags?.BRONZE
    )
      continue
    const bins = new Map<number, { bounds: Box3; indices: number[] }>()
    const pos = g.attributes.position
    const width = hall ? 0.25 : mesh.name === 'Japanese cedars' ? 12 : 3
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2)
      v.fromBufferAttribute(pos, a)
      const id = Math.floor(v.z / width)
      let cell = bins.get(id)
      if (!cell) {
        cell = { bounds: new Box3(), indices: [] }
        bins.set(id, cell)
      }
      cell.indices.push(a, b, c)
      cell.bounds.expandByPoint(v)
      cell.bounds.expandByPoint(v.fromBufferAttribute(pos, b))
      cell.bounds.expandByPoint(v.fromBufferAttribute(pos, c))
    }
    if (bins.size < 2) continue
    let offset = 0
    const ranges = [...bins.keys()]
      .sort((a, b) => b - a)
      .map((id) => {
        const { indices, bounds } = bins.get(id)!
        const start = offset
        index.array.set(indices, start)
        offset += indices.length
        return { start, end: offset, bounds: bounds.expandByScalar(0.15) }
      })
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      frustum.setFromProjectionMatrix(
        vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      let first = 0,
        last = ranges.length - 1
      while (first <= last && !frustum.intersectsBox(ranges[first].bounds)) first++
      while (first < last && !frustum.intersectsBox(ranges[last].bounds)) last--
      if (first > last) g.setDrawRange(0, 0)
      else g.setDrawRange(ranges[first].start, ranges[last].end - ranges[first].start)
    }
  }
}
