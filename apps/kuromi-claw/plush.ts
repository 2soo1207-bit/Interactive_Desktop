import * as T from 'three'
import type { Outline, Prize } from './prizes'

import { canvas, trace } from './surfaces'
import { stuffedDoll } from './stuffed-doll'

type Sample = { x: number; y: number; distance: number }

function photoOutline(image: HTMLImageElement, measured?: Outline): Outline {
  const ctx = canvas(300 * image.width / image.height, 300)
  const { width, height } = ctx.canvas
  ctx.drawImage(image, 0, 0, width, height)
  const pixels = ctx.getImageData(0, 0, width, height).data
  const solid = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height && pixels[(y * width + x) * 4 + 3] > 127
  if (solid(0, 0) && solid(width - 1, 0) && solid(0, height - 1) && solid(width - 1, height - 1)) {
    if (measured) return measured
    throw new Error('Provide a transparent doll PNG or its studio-photo outline.')
  }
  // Trace the exterior of the largest connected silhouette along pixel edges.
  const stride = width + 1
  const edges = new Map<number, number>()
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!solid(x, y)) continue
    const a = y * stride + x, b = a + 1, d = a + stride, c = d + 1
    if (!solid(x, y - 1)) edges.set(a, b)
    if (!solid(x + 1, y)) edges.set(b, c)
    if (!solid(x, y + 1)) edges.set(c, d)
    if (!solid(x - 1, y)) edges.set(d, a)
  }
  let perimeter: number[] = []
  while (edges.size) {
    let at = edges.keys().next().value!
    const loop: number[] = []
    while (edges.has(at)) {
      loop.push(at)
      const next = edges.get(at)!
      edges.delete(at)
      at = next
    }
    if (loop.length > perimeter.length) perimeter = loop
  }
  if (perimeter.length < 8) throw new Error('The doll image is empty.')
  const points = perimeter.filter((_, i) => i % 3 === 0).flatMap(i => [i % stride, Math.floor(i / stride)])
  return { width, height, points }
}

// Retain the original collision samples and traversal order for Rapier.
function gripHull(outline: Outline) {
  const { width, height, points } = outline
  const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2 === 1)
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys)
  const scale = 1.66 / (bottom - top)
  const path = canvas(width, height)
  trace(path, points)
  function sample(x: number, y: number): Sample {
    let nearest = Infinity
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
      const dx = xs[i] - xs[j], dy = ys[i] - ys[j]
      const t = T.MathUtils.clamp(((x - xs[j]) * dx + (y - ys[j]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      nearest = Math.min(nearest, (x - xs[j] - dx * t) ** 2 + (y - ys[j] - dy * t) ** 2)
    }
    return { x, y, distance: (path.isPointInPath(x, y) ? 1 : -1) * Math.sqrt(nearest) }
  }

  const hull: number[] = []
  const vertices = new Set<string>()
  function vertex(p: Sample, side: number) {
    const rim = p.distance < 0.00001
    const key = [p.x.toFixed(3), p.y.toFixed(3), rim ? 0 : side].join('/')
    if (vertices.has(key)) return
    const x = (p.x - (left + right) / 2) * scale
    const y = ((top + bottom) / 2 - p.y) * scale
    const v = (p.y - top) / (bottom - top)
    const depth = 0.39 * Math.sqrt(1 - Math.exp(-Math.max(0, p.distance) / 19))
    const z = side * depth * (v < .25 ? .74 + v : 1)
    if (rim || vertices.size % 8 === 0) hull.push(x, y, z)
    vertices.add(key)
  }
  function triangle(a: Sample, b: Sample, c: Sample) {
    const polygon: Sample[] = []
    const corners = [a, b, c]
    for (let i = 0; i < 3; i++) {
      const from = corners[i], to = corners[(i + 1) % 3]
      if (from.distance >= 0) polygon.push(from)
      if ((from.distance >= 0) !== (to.distance >= 0)) {
        const t = from.distance / (from.distance - to.distance)
        polygon.push({ x: T.MathUtils.lerp(from.x, to.x, t), y: T.MathUtils.lerp(from.y, to.y, t), distance: 0 })
      }
    }
    for (let i = 2; i < polygon.length; i++) {
      const [p, q, r] = [polygon[0], polygon[i - 1], polygon[i]]
      vertex(p, 1); vertex(r, 1); vertex(q, 1)
      vertex(p, -1); vertex(q, -1); vertex(r, -1)
    }
  }
  let previous: Sample[] = []
  for (let y = top - 3; y <= bottom + 4; y += 3) {
    const row: Sample[] = []
    for (let x = left - 3; x <= right + 4; x += 3) {
      const i = row.length
      row.push(sample(x, y))
      if (i && previous.length) {
        triangle(previous[i - 1], previous[i], row[i])
        triangle(previous[i - 1], row[i], row[i - 1])
      }
    }
    previous = row
  }
  return new Float32Array(hull)
}

export async function makePlush(prize: Prize) {
  const image = new Image()
  image.src = prize.doll
  await image.decode()
  const outline = photoOutline(image, prize.outline)
  return { mesh: await stuffedDoll(prize, image, outline), hull: gripHull(outline), prize }
}
