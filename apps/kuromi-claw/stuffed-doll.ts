import * as T from 'three'
import { cosmetic } from './cosmetic'
import { canvas } from './surfaces'
import type { Outline, Prize } from './prizes'

let faceMap: Promise<T.CanvasTexture> | undefined
async function embroideredHood() {
  // This unobstructed photo of the same character supplies the embroidered features.
  const photo = new Image()
  photo.src = new URL('../../app-assets/Kuromi game/Dolls/Kuromi_FB_City Mauve.png', document.baseURI).href
  await photo.decode()
  const sample = canvas(photo.width, photo.height)
  sample.drawImage(photo, 0, 0)
  const pixels = sample.getImageData(0, 0, photo.width, photo.height).data
  const atlas = canvas(1024, 512)
  const data = atlas.createImageData(1024, 512)
  for (let row = 0; row < 512; row++) {
    const lat = Math.PI * (row + .5) / 512
    const y = Math.cos(lat)
    for (let col = 0; col < 1024; col++) {
      const lon = 2 * Math.PI * (col + .5) / 1024
      const x = -Math.cos(lon) * Math.sin(lat), z = Math.sin(lon) * Math.sin(lat)
      const px = Math.round((118 + 70 * x) * photo.height / 300)
      const py = Math.round(Math.min(180, 136 - 52 * y) * photo.height / 300)
      const src = (py * photo.width + px) * 4, dst = (row * 1024 + col) * 4
      const ink = T.MathUtils.smoothstep(z, .20, .52)
      for (let c = 0; c < 3; c++) data.data[dst + c] = T.MathUtils.lerp(30, pixels[src + c], ink)
      data.data[dst + 3] = 255
    }
  }
  atlas.putImageData(data, 0, 0)
  // The back panel has its own curved center seam and tucked stitch line.
  const join = new Path2D()
  join.moveTo(770, 0)
  join.bezierCurveTo(735, 145, 798, 360, 764, 512)
  atlas.strokeStyle = 'rgba(8,6,10,.46)'
  atlas.lineWidth = 3.2
  atlas.stroke(join)
  atlas.translate(2, 0)
  atlas.setLineDash([2.2, 4.8])
  atlas.strokeStyle = 'rgba(103,93,104,.42)'
  atlas.lineWidth = 1.3
  atlas.stroke(join)
  const texture = new T.CanvasTexture(atlas.canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function clothGrain() {
  const ctx = canvas(256, 256)
  const data = ctx.createImageData(256, 256)
  let state = 17
  for (let i = 0; i < data.data.length; i += 4) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    const value = 100 + 48 * state / 0xffffffff
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  // Joined fabric panels continue across the crown, sides and back.
  for (const x of [2, 126, 193]) {
    ctx.fillStyle = '#626262'; ctx.fillRect(x, 0, 2, 256)
    ctx.fillStyle = '#969696'
    for (let y = 0; y < 256; y += 5) ctx.fillRect(x + 1, y, 1, 2)
  }
  const bump = new T.CanvasTexture(ctx.canvas)
  // Variation in the yarn is visible from grazing angles as well as head-on.
  const weave = canvas(256, 256)
  weave.drawImage(ctx.canvas, 0, 0)
  weave.globalAlpha = .70
  weave.fillStyle = '#fff'
  weave.fillRect(0, 0, 256, 256)
  const color = new T.CanvasTexture(weave.canvas)
  color.colorSpace = T.SRGBColorSpace
  return { bump, color }
}

export async function stuffedDoll(prize: Prize, image: HTMLImageElement, outline: Outline) {
  const headTexture = await (faceMap ??= embroideredHood())
  const group = new T.Group()
  // Photographic proportions in a 230-unit sewing pattern, scaled to the existing grip envelope.
  group.scale.setScalar(1.66 / 230)
  const grain = clothGrain()
  const fabric = (color: string) => new T.MeshPhysicalMaterial({
    color, roughness: .97, sheen: .27, sheenColor: '#a79fa7', sheenRoughness: .93,
    map: grain.color, bumpMap: grain.bump, bumpScale: .005, specularIntensity: .20,
  })
  const dark = fabric('#211f24'), white = fabric('#f4eeee'), pink = fabric('#ef9ebf')
  const hood = fabric('#ffffff')
  hood.map = headTexture
  function oval(mat: T.Material, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 32), mat)
    mesh.scale.set(rx, ry, rz)
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }
  const head = oval(hood, 0, 15, -3, 72, 54, 49)
  const headPos = head.geometry.attributes.position
  for (let i = 0; i < headPos.count; i++) {
    const x = headPos.getX(i), y = headPos.getY(i), z = headPos.getZ(i)
    if (z <= 0) continue
    const nose = Math.exp(-((x - .04) ** 2 / .006 + (y + .61) ** 2 / .010))
    const muzzle = Math.exp(-(x * x / .40 + (y + .4) ** 2 / .18))
    headPos.setZ(i, z + .10 * muzzle + .13 * nose)
  }
  head.geometry.computeVertexNormals()
  oval(white, 0, -60, -5, 40, 43, 33)
  const collar = oval(dark, 0, -35, -4, 40, 11, 34)
  const collarPos = collar.geometry.attributes.position
  for (let i = 0; i < collarPos.count; i++) {
    const theta = Math.atan2(collarPos.getX(i), collarPos.getZ(i))
    collarPos.setY(i, collarPos.getY(i) - .54 * Math.cos(theta * 3))
  }
  collar.geometry.computeVertexNormals()
  // A short stuffed tail nests against the lower back.
  const tailPath = new T.CatmullRomCurve3([
    new T.Vector3(4, -78, -27), new T.Vector3(13, -81, -33),
    new T.Vector3(23, -76, -37), new T.Vector3(24, -70, -38),
  ])
  group.add(new T.Mesh(new T.TubeGeometry(tailPath, 16, 2.4, 10, false), dark))
  const tip = new T.Mesh(new T.ConeGeometry(5.7, 10, 3), dark)
  tip.position.set(24, -67, -38)
  tip.scale.z = .6
  group.add(tip)
  for (const sign of [-1, 1]) {
    // Stuffed jester ears swell in the middle and taper to the pompom.
    const profile = [[0,0],[14,2],[23,12],[25,21],[22,33],[16,44],[9,55],[3,63],[0,65]]
    const ear = new T.LatheGeometry(profile.map(([r,h]) => new T.Vector2(r,h)), 40)
    const pos = ear.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i)
      pos.setXYZ(i, sign * (46 + h * .59) + pos.getX(i), 38 + h, -7 - h * .12 + .74 * pos.getZ(i))
    }
    ear.computeVertexNormals()
    group.add(new T.Mesh(ear, dark))
    oval(dark, sign * 84, 104, -15, 9.5, 10, 9)
    const foot = oval(white, sign * 29, -93, 16, 21, 21, 26)
    foot.rotation.z = sign * -.22
    oval(pink, sign * 39, -40, 7, 4.8, 5, 4.8)
  }
  if (prize.plastic.length) {
    const product = cosmetic(prize, image, outline)
    group.add(product)
    const spread = prize.caseShape === 'tube' ? 14 : 37
    for (const sign of [-1, 1]) {
      const gripY = Math.max(product.position.y - 15, Math.min(product.position.y + 16, -59)) + sign * 2
      const axisX = product.position.x - (gripY - product.position.y) * Math.tan(product.rotation.z)
      const centerX = prize.caseShape === 'tube' ? axisX : product.position.x
      const palm = new T.Vector3(centerX + sign * spread, gripY, product.position.z + 7)
      const shoulder = new T.Vector3(sign * 32, -43, 1)
      const mid = shoulder.clone().lerp(palm, .5)
      const arm = oval(white, mid.x, mid.y, mid.z, 11.5, shoulder.distanceTo(palm) / 2 + 5, 12)
      arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), palm.clone().sub(shoulder).normalize())
      oval(white, palm.x, palm.y, palm.z, 12, 13.2, 12)
    }
  }
  group.traverse(o => { if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true })
  return group
}
