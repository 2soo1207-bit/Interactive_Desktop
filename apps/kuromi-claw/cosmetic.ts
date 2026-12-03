import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvas, trace } from './surfaces'
import type { Outline, Prize } from './prizes'

// Cap and base centers in each source photo (300 px high), followed by the casing width.
const tubes: Record<string, number[]> = {
  Laydown: [45, 126, 108, 251, 25],
  'Mauve Silhouette': [47, 122, 110, 250, 25],
  'Pink Guava': [187, 129, 131, 249, 24],
  'Silent Pink': [174, 105, 117, 249, 22],
  'Rose Glaze': [156, 178, 74, 225, 23],
}

export function cosmetic(prize: Prize, image: HTMLImageElement, outline: Outline) {
  const xs = prize.plastic.filter((_, i) => i % 2 === 0), ys = prize.plastic.filter((_, i) => i % 2 === 1)
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const tube = tubes[prize.shade]
  const cx = tube ? (tube[0] + tube[2]) / 2 : (minX + maxX) / 2
  const cy = tube ? (tube[1] + tube[3]) / 2 : (minY + maxY) / 2
  const width = tube ? tube[4] : maxX - minX
  const height = tube ? Math.hypot(tube[0] - tube[2], tube[1] - tube[3]) : maxY - minY
  const angle = tube ? Math.atan2(tube[2] - tube[0], tube[3] - tube[1]) : 0

  // Keep only the visible printing. The base resin continues under the stuffed hands.
  const skin = canvas(width * 4, height * 4)
  skin.fillStyle = '#ce8fa5'
  skin.fillRect(0, 0, skin.canvas.width, skin.canvas.height)
  skin.translate(skin.canvas.width / 2, skin.canvas.height / 2)
  skin.scale(skin.canvas.width / width, skin.canvas.height / height)
  skin.rotate(angle)
  skin.translate(-cx, -cy)
  trace(skin, prize.plastic)
  skin.clip()
  skin.drawImage(image, 0, 0, outline.width, outline.height)
  const shell = new T.MeshPhysicalMaterial({ color: '#d296ad', roughness: .26, clearcoat: .8, clearcoatRoughness: .16 })
  const printed = shell.clone()
  printed.color.set(0xffffff)
  const group = new T.Group()
  const radius = width / 2
  if (tube) {
    const wrap = canvas(512, skin.canvas.height)
    wrap.fillStyle = '#ce8fa5'
    wrap.fillRect(0, 0, 512, wrap.canvas.height)
    for (let i = 0; i < 512; i++) {
      const theta = 2 * Math.PI * (i + .5) / 512
      wrap.globalAlpha = T.MathUtils.smoothstep(Math.cos(theta), -.08, .24)
      wrap.drawImage(skin.canvas, (.5 + .49 * Math.sin(theta)) * skin.canvas.width, 0,
        1, skin.canvas.height, i, 0, 1, wrap.canvas.height)
    }
    printed.map = new T.CanvasTexture(wrap.canvas)
    group.add(new T.Mesh(new T.CylinderGeometry(radius, radius * .98, height, 48), [printed, shell, shell]))
    const joint = new T.Mesh(new T.TorusGeometry(radius, .55, 8, 48), shell)
    joint.rotation.x = Math.PI / 2
    joint.position.y = height * .14
    group.add(joint)
  } else {
    printed.map = new T.CanvasTexture(skin.canvas)
    const depth = prize.caseShape === 'compact' ? 16 : 13
    if (prize.caseShape === 'compact') {
      const geo = new T.CylinderGeometry(1, 1, depth, 64)
      geo.rotateX(Math.PI / 2)
      geo.scale(radius, height / 2, 1)
      // Use photo-space UVs on the front lid irrespective of cylinder cap conventions.
      const pos = geo.attributes.position, uv = geo.attributes.uv
      for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / width, .5 + pos.getY(i) / height)
      group.add(new T.Mesh(geo, [shell, printed, shell]))
    } else {
      const geo = new RoundedBoxGeometry(width, height, depth, 3, 3)
      const pos = geo.attributes.position, uv = geo.attributes.uv
      for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / width, .5 + pos.getY(i) / height)
      group.add(new T.Mesh(geo, [shell, shell, shell, shell, printed, shell]))
    }
  }
  printed.map.colorSpace = T.SRGBColorSpace
  printed.map.anisotropy = 4
  const ox = outline.points.filter((_, i) => i % 2 === 0), oy = outline.points.filter((_, i) => i % 2 === 1)
  const scale = 230 / (Math.max(...oy) - Math.min(...oy))
  group.scale.setScalar(scale)
  group.position.set((cx - (Math.min(...ox) + Math.max(...ox)) / 2) * scale,
    ((Math.min(...oy) + Math.max(...oy)) / 2 - cy) * scale, tube ? 45 : 35)
  group.rotation.z = angle
  // Long caps pass the cheek on the outside of the hood.
  if (tube) group.rotation.x = .12
  return group
}
