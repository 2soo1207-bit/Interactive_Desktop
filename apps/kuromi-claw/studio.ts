import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildCabinet } from './cabinet'
import type { Machine } from './machine'

export function disposeModel(root: T.Object3D) {
  root.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    obj.geometry.dispose()
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      for (const value of Object.values(mat)) if (value instanceof T.Texture) value.dispose()
      mat.dispose()
    }
  })
}

export function studio(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = .93
  const scene = new T.Scene()
  const room = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const env = generator.fromScene(room, .035)
  room.dispose()
  generator.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = .67
  scene.add(new T.HemisphereLight('#fffaff', '#948b9b', .85))
  const key = new T.DirectionalLight('#fff5ed', 1.85)
  key.position.set(-4, 8, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = .025
  key.shadow.bias = -.00045
  scene.add(key)
  // A broad studio contact shadow keeps the whole cabinet grounded when orbiting.
  const contact = document.createElement('canvas')
  contact.width = contact.height = 256
  const ctx = contact.getContext('2d')!
  const falloff = ctx.createRadialGradient(128, 128, 24, 128, 128, 126)
  falloff.addColorStop(0, 'rgba(53, 36, 62, .42)')
  falloff.addColorStop(.56, 'rgba(62, 43, 72, .25)')
  falloff.addColorStop(1, 'rgba(62, 43, 72, 0)')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 256, 256)
  const floor = new T.Mesh(new T.PlaneGeometry(12.4, 7.5), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(contact), transparent: true, depthWrite: false, toneMapped: false,
  }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -1.50
  scene.add(floor)

  const cabinet = buildCabinet()
  scene.add(cabinet.group)
  const camera = new T.PerspectiveCamera(32, 1, .1, 100)
  const orbitLimit = T.MathUtils.degToRad(29)
  let distance = 14, angle = 0, desiredAngle = 0
  function fit() {
    const { width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const tangent = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    distance = Math.max(3.39 / tangent, 4.19 / (tangent * camera.aspect)) + 1.85
    camera.updateProjectionMatrix()
  }
  const resize = new ResizeObserver(fit)
  resize.observe(canvas)
  fit()
  const display = new T.Scene()
  display.environment = env.texture
  display.environmentIntensity = .72
  const softbox = new T.DirectionalLight('#fff6ed', 2)
  softbox.position.set(-1.4, 4.5, 3)
  softbox.castShadow = true
  Object.assign(softbox.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .1, far: 10 })
  softbox.shadow.camera.updateProjectionMatrix()
  softbox.shadow.normalBias = .004
  const bounce = new T.DirectionalLight('#eadfff', .85)
  bounce.position.set(2, 1, -2)
  const ground = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: .10 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -.83
  ground.receiveShadow = true
  display.add(softbox, bounce, ground, new T.HemisphereLight('#fffbfb', '#ad9fad', .94))
  const shot = new T.OrthographicCamera(-1, 1, 1, -1, .1, 12)
  shot.position.set(0, .22, 4)
  shot.lookAt(0, 0, 0)
  const canvasHome = canvas.parentElement!
  let winner: T.Object3D | undefined
  let turn = 0
  let started = 0
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let drag: { id: number; x: number; angle: number } | undefined
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || drag) return
    drag = { id: e.pointerId, x: e.clientX, angle: winner ? turn : desiredAngle }
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
    canvas.classList.add('dragging')
  }, { signal })
  canvas.addEventListener('pointermove', e => {
    if (drag?.id === e.pointerId) {
      if (winner) { turn = drag.angle + (e.clientX - drag.x) * .012; return }
      desiredAngle = T.MathUtils.clamp(drag.angle - (e.clientX - drag.x) * .003, -orbitLimit, orbitLimit)
    }
  }, { signal })
  function endDrag() { drag = undefined; canvas.classList.remove('dragging') }
  canvas.addEventListener('lostpointercapture', endDrag, { signal })
  window.addEventListener('blur', endDrag, { signal })

  return {
    cabinet,
    reveal(model?: T.Object3D, container?: HTMLElement) {
      if (winner) display.remove(winner)
      winner = undefined
      if (model && container) {
        winner = model.clone(true)
        winner.visible = true
        winner.position.set(0, 0, 0)
        winner.quaternion.identity()
        display.add(winner)
        container.append(canvas)
        started = performance.now()
        turn = -.32
      } else if (canvas.parentElement !== canvasHome) canvasHome.append(canvas)
      fit()
    },
    draw(machine?: Machine) {
      if (winner) {
        const aspect = camera.aspect
        shot.left = -Math.max(1, aspect); shot.right = -shot.left
        shot.top = Math.max(1, 1 / aspect); shot.bottom = -shot.top
        shot.updateProjectionMatrix()
        winner.rotation.y = turn + (reduceMotion.matches ? 0 : Math.min(1, (performance.now() - started) / 2000) * .88)
        renderer.render(display, shot)
        return
      }
      angle += (desiredAngle - angle) * .16
      camera.position.set(Math.sin(angle) * distance, 1.37 + distance * .16, Math.cos(angle) * distance)
      camera.lookAt(0, 1.37, 0)
      if (machine) {
        cabinet.pose(machine.x, machine.y, machine.z, machine.closure)
        const aiming = machine.phase === 'aim'
        const near = aiming && machine.nearest()
        cabinet.aim(machine.x, machine.z, near ? near.body.translation().y + .72 : .014, aiming, Boolean(near))
      } else {
        cabinet.pose(0, 3.47, 0, 0)
        cabinet.aim(0, 0, 0, false, false)
      }
      renderer.render(scene, camera)
    },
    dispose() {
      resize.disconnect()
      disposeModel(scene)
      ground.geometry.dispose()
      ground.material.dispose()
      softbox.shadow.dispose()
      env.dispose()
      key.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

