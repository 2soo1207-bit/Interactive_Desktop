import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const bay = { x: 3.45, z: 1.95, ceiling: 3.47 }
export const outlet = { x: 0, z: 1.39, halfWidth: .88, back: .78 }
export const bedPanels = [
  { x: 0, z: (outlet.back - bay.z) / 2, w: bay.x * 2, d: bay.z + outlet.back },
  ...[-1, 1].map(sign => ({
    x: sign * (bay.x + outlet.halfWidth) / 2, z: (outlet.back + bay.z) / 2,
    w: bay.x - outlet.halfWidth, d: bay.z - outlet.back,
  })),
]

const finish = (color: string, metalness: number, roughness: number) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })

function box(group: T.Object3D, size: number[], position: number[], material: T.Material, radius = 0) {
  const [w, h, d] = size
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2)) : new T.BoxGeometry(w, h, d)
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(position[0], position[1], position[2])
  mesh.castShadow = mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function rod(group: T.Object3D, start: T.Vector3, end: T.Vector3, radius: number, material: T.Material) {
  const direction = end.clone().sub(start)
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, direction.length(), 14), material)
  mesh.position.copy(start).lerp(end, .5)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
  mesh.castShadow = true
  group.add(mesh)
  return mesh
}

function marking(group: T.Object3D, text: string, pos: number[], w: number, h: number, ink = '#302834') {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = ink
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = 'bold 85px Aptos, Arial, sans-serif'
  ctx.fillText(text, 512, 68, 994)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  mesh.position.set(pos[0], pos[1], pos[2])
  group.add(mesh)
}

export function buildCabinet() {
  const group = new T.Group()
  const lacquer = finish('#c2add8', .46, .26)
  const edge = finish('#d5c5e4', .38, .23)
  const chrome = finish('#dddae1', .88, .19)
  const dark = finish('#39333e', .57, .33)
  const rubber = finish('#29262c', .05, .88)
  const bed = finish('#d5c7df', .13, .54)
  const porcelain = finish('#e8e2eb', .20, .47)
  const light = new T.MeshStandardMaterial({ color: '#fff8f4', emissive: '#fff1ff', emissiveIntensity: 1.2 })
  const glass = new T.MeshPhysicalMaterial({ color: '#eee9fc', transparent: true, opacity: .047, metalness: .12,
    roughness: .10, clearcoat: 1, side: T.DoubleSide, depthWrite: false })
  for (const { x, z, w, d } of bedPanels) box(group, [w, .16, d], [x, -.08, z], bed)
  box(group, [7.18, .26, 4.19], [0, -1.24, 0], lacquer, .11)
  box(group, [6.95, .14, 3.98], [0, -1.42, -.02], dark, .06)
  box(group, [7.17, .43, 4.16], [0, 4.08, 0], lacquer, .12)
  box(group, [7.06, .06, 4.08], [0, 3.865, 0], chrome, .023)
  box(group, [6.99, .065, 4.02], [0, 4.31, 0], edge, .029)
  box(group, [6.92, 3.92, .09], [0, 1.94, -bay.z], porcelain)
  // The inset glazing gasket and front fasteners sit inside the enamel frame.
  box(group, [6.85, .055, .08], [0, 3.82, 1.96], dark, .02)
  for (const side of [-1, 1]) {
    box(group, [.12, 1.22, 4.05], [side * 3.49, -.62, 0], lacquer, .045)
    box(group, [.033, 3.78, .064], [side * 3.402, 1.93, 1.97], dark, .012)
    for (const y of [-.96, -.17]) {
      const screw = new T.Mesh(new T.CylinderGeometry(.048, .048, .017, 16), chrome)
      screw.rotation.x = Math.PI / 2
      screw.position.set(side * 3.34, y, 2.075)
      group.add(screw)
      const slot = box(group, [.044, .008, .003], [side * 3.34, y, 2.085], dark)
      slot.rotation.z = side * .67
    }
    for (const z of [-1.98, 1.98]) {
      box(group, [.13, 3.98, .14], [side * 3.49, 1.91, z], chrome, .055)
      box(group, [.052, 3.88, .055], [side * 3.49, 1.93, z + .067], edge, .024)
    }
    const sideGlass = box(group, [.029, 3.83, 3.88], [side * 3.46, 1.92, 0], glass)
    sideGlass.castShadow = sideGlass.receiveShadow = false
    box(group, [.045, 3.66, .045], [side * 3.30, 1.95, -1.85], light, .02)
    box(group, [2.46, 1.17, .19], [side * 2.30, -.55, 1.97], lacquer, .08)
    box(group, [2.50, .055, .08], [side * 2.29, .032, 2.045], chrome, .024)
    box(group, [.064, .24, 1.18], [side * outlet.halfWidth, .12, 1.37], chrome, .025)
    // A functioning chute, open at the floor and through the front fascia.
    box(group, [.075, 1.13, 1.23], [side * .99, -.56, 1.41], dark)
    for (let i = 0; i < 5; i++) box(group, [.048, .29, .018], [side * (2.64 + i * .085), -.56, 2.07], dark, .008)
  }
  box(group, [1.80, .23, .06], [0, .115, outlet.back], chrome, .023)
  box(group, [1.98, 1.06, .07], [0, -.57, .77], rubber)
  box(group, [2.19, .20, .23], [0, -.048, 1.96], lacquer, .055)
  box(group, [2.17, .12, .32], [0, -1.06, 1.98], chrome, .045)
  marking(group, 'P R I Z E   O U T', [0, -1.24, 2.101], 1.60, .16)
  marking(group, '3CE   ×   KUROMI', [0, 4.09, 2.089], 2.08, .28)
  for (const side of [-1, 1]) {
    box(group, [1.45, .022, .01], [side * 2.38, 4.09, 2.085], chrome)
    box(group, [5.90, .034, .09], [0, 3.84, side * 1.65], light)
  }
  const face = box(group, [6.86, 3.80, .014], [0, 1.96, 2.006], glass)
  face.castShadow = face.receiveShadow = false
  const sheen = new T.Mesh(new T.PlaneGeometry(6.82, 3.79), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 pane;
      void main() { pane = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 pane;
      void main() {
        float band = abs(pane.x - .22 * (1.0 - pane.y) - .08);
        float softbox = (1.0 - smoothstep(.012, .065, band)) * smoothstep(.1, .95, pane.y);
        float rim = (1.0 - smoothstep(0., .028, min(pane.x, 1.0-pane.x))) * .09;
        gl_FragColor = vec4(.97, .98, 1., .13 * softbox + rim);
      }`,
  }))
  sheen.position.set(0, 1.96, 2.016)
  sheen.renderOrder = 2
  group.add(sheen)

  const rail = new T.Group()
  group.add(rail)
  for (const z of [-.11, .11]) rod(rail, new T.Vector3(-3.39, 3.72, z), new T.Vector3(3.39, 3.72, z), .040, chrome)
  for (const side of [-1, 1]) rod(group, new T.Vector3(side * 3.35, 3.76, -bay.z), new T.Vector3(side * 3.35, 3.76, bay.z), .044, chrome)
  const trolley = box(rail, [.45, .17, .40], [0, 3.69, 0], dark, .05)
  const cable = new T.Mesh(new T.CylinderGeometry(.027, .027, 1, 10), rubber)
  group.add(cable)
  const palm = new T.Group()
  group.add(palm)
  const collar = new T.Mesh(new T.CylinderGeometry(.14, .19, .23, 32), chrome)
  collar.position.y = .08
  palm.add(collar)
  const joint = new T.Mesh(new T.SphereGeometry(.185, 24, 14), dark)
  joint.scale.y = .65
  palm.add(joint)
  const fingers: T.Group[] = [], tips: T.Group[] = []
  for (let i = 0; i < 3; i++) {
    const yaw = new T.Group()
    yaw.rotation.y = i * Math.PI * 2 / 3 + Math.PI / 6
    palm.add(yaw)
    const hinge = new T.Group()
    hinge.position.x = .12
    yaw.add(hinge)
    const tip = new T.Group()
    tip.position.set(.20, -.38, 0)
    hinge.add(tip)
    rod(hinge, new T.Vector3(), tip.position, .054, chrome)
    rod(tip, new T.Vector3(), new T.Vector3(-.10, -.34, 0), .046, chrome)
    rod(tip, new T.Vector3(-.10, -.34, 0), new T.Vector3(-.22, -.42, 0), .043, rubber)
    const knuckle = new T.Mesh(new T.SphereGeometry(.074, 16, 12), chrome)
    tip.add(knuckle)
    fingers.push(hinge)
    tips.push(tip)
  }
  const reticle = new T.Mesh(new T.RingGeometry(.29, .315, 52), new T.MeshBasicMaterial({
    color: '#703f7f', opacity: .85, transparent: true, depthWrite: false, side: T.DoubleSide,
  }))
  reticle.rotation.x = -Math.PI / 2
  group.add(reticle)
  return {
    group,
    pose(x: number, y: number, z: number, grip: number) {
      rail.position.z = z
      trolley.position.x = x
      palm.position.set(x, y, z)
      const length = Math.max(.01, 3.64 - y - .18)
      cable.position.set(x, y + .18 + length / 2, z)
      cable.scale.y = length
      fingers.forEach((finger, i) => {
        finger.rotation.z = T.MathUtils.lerp(.53, .015, grip)
        tips[i].rotation.z = T.MathUtils.lerp(.13, -.50, grip)
      })
    },
    aim(x: number, z: number, y: number, active: boolean, near: boolean) {
      reticle.position.set(x, y, z)
      reticle.visible = active
      reticle.material.color.set(near ? '#b02b87' : '#715582')
    },
  }
}

