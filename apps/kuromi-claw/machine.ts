import R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import { bay, bedPanels, outlet } from './cabinet'
import type { makePlush } from './plush'
import type { Prize } from './prizes'

type Plush = Awaited<ReturnType<typeof makePlush>>
interface Toy extends Plush { body: R.RigidBody; collider: R.Collider; collected: boolean }
export type Phase = 'ready' | 'aim' | 'lower' | 'grip' | 'lift' | 'transfer' | 'release' | 'deliver' | 'prize' | 'swatch' | 'return' | 'complete'
const smooth = (t: number) => t * t * (3 - 2 * t)
const home = { x: 0, z: -.26 }
const placements = [
  [0, -.30, 1.65, .12], [-2.29, .48, 1.3, -.44], [1.40, -.92, 1.4, -.21], [-1.30, -1.14, 1.4, .22],
  [2.40, .74, 1.6, .50], [-.75, -.83, 3.15, -.77], [-1.48, .91, 1.48, .44], [2.58, -1.04, 1.50, -.14],
  [2.01, -.59, 3.30, -.64], [-2.64, -.87, 1.5, .20],
]
export class Machine {
  readonly world = new R.World({ x: 0, y: -9.81, z: 0 })
  readonly toys: Toy[] = []
  phase: Phase = 'ready'
  x = home.x
  z = home.z
  y = bay.ceiling
  closure = 0
  caught = 0
  result?: 'miss' | 'slip' | 'won'
  private elapsed = 0
  private from = new T.Vector3()
  private aimHeight = 0
  private target?: Toy
  private held?: Toy
  private slipping = false
  private offset = new T.Vector3()
  private rotation = new T.Quaternion()
  private upright = new T.Quaternion()
  private onPhase: (phase: Phase, prize?: Prize) => void

  constructor(plush: Plush[], onPhase: (phase: Phase, prize?: Prize) => void) {
    this.onPhase = onPhase
    this.world.timestep = 1 / 60
    const barrier = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      this.world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setFriction(.78))
    }
    for (const p of bedPanels) barrier(p.x, -.14, p.z, p.w, .28, p.d)
    for (const side of [-1, 1]) {
      barrier(side * (bay.x + .07), 2, 0, .14, 5, 4.2)
      barrier(0, 2, side * (bay.z + .07), 7, 5, .14)
      barrier(side * outlet.halfWidth, -.52, outlet.z, .065, 1.5, 1.18)
    }
    barrier(0, -.52, outlet.back, 1.80, 1.5, .065)
    barrier(0, -1.22, outlet.z, 2.15, .2, 1.5)
    for (const item of plush) {
      const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true)
        .setAngularDamping(3.4).setLinearDamping(.32))
      const shape = R.ColliderDesc.convexHull(item.hull)!
      const collider = this.world.createCollider(shape.setFriction(.8).setRestitution(.06), body)
      this.toys.push({ ...item, body, collider, collected: false })
    }
    this.reset()
  }

  reset() {
    this.caught = 0
    this.result = undefined
    this.held = this.target = undefined
    this.x = home.x; this.z = home.z; this.y = bay.ceiling; this.closure = 0
    this.toys.forEach((toy, i) => {
      const [x, z, y, roll] = placements[i % placements.length]
      toy.collected = false
      toy.mesh.visible = true
      toy.body.setEnabled(true)
      toy.body.setBodyType(R.RigidBodyType.Dynamic, true)
      toy.collider.setEnabled(true)
      // Preserve the photographic facing while allowing gravity and contact to roll the plush.
      toy.body.setEnabledRotations(false, false, true, true)
      const q = new T.Quaternion().setFromEuler(new T.Euler(-.20 - (i % 3) * .19, Math.sin(i * 3.1 + .55) * .26, roll))
      toy.body.setRotation(q, true)
      toy.body.setTranslation({ x, y: y + Math.floor(i / placements.length) * 1.7, z }, true)
      toy.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      toy.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    })
    // Settle before showing the cabinet; the first frame already has a supported pile.
    for (let i = 0; i < 150; i++) this.world.step()
    this.syncMeshes()
    this.change('ready')
  }

  start() {
    if (this.phase === 'complete') this.reset()
    if (this.phase === 'ready') this.change('aim')
  }

  nearest() {
    let best: Toy | undefined, bestRank = -Infinity
    for (const toy of this.toys) {
      if (toy.collected) continue
      const p = toy.body.translation()
      const distance = Math.hypot(p.x - this.x, p.z - this.z)
      if (distance > .73 || p.y < 0) continue
      const rank = p.y - distance * 1.50
      if (rank > bestRank) { bestRank = rank; best = toy }
    }
    return best
  }

  drop() {
    if (this.phase !== 'aim') return
    this.target = this.nearest()
    this.result = this.target ? undefined : 'miss'
    const p = this.target?.body.translation()
    this.aimHeight = p ? Math.min(this.y - .12, p.y + .60) : .87
    const error = p ? Math.hypot(this.x - p.x, this.z - p.z) : Infinity
    // Centered grabs hold. Grazing one side can lose the prize during the lift.
    this.slipping = error > .42 && Math.random() < Math.min(.94, (error - .42) * 3.3)
    this.change('lower')
  }

  private change(phase: Phase, prize?: Prize) {
    this.phase = phase
    this.elapsed = 0
    this.from.set(this.x, this.y, this.z)
    this.onPhase(phase, prize)
  }

  private attach() {
    if (!this.target) return
    const toy = this.held = this.target
    const p = toy.body.translation()
    this.offset.set(p.x - this.x, p.y - this.y, p.z - this.z)
    this.rotation.copy(toy.body.rotation())
    toy.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true)
    toy.collider.setEnabled(false)
  }

  private release(inChute: boolean) {
    const toy = this.held
    if (!toy) return
    toy.body.setBodyType(R.RigidBodyType.Dynamic, true)
    toy.collider.setEnabled(true)
    toy.body.setLinvel({ x: 0, y: -.18, z: 0 }, true)
    toy.body.setAngvel({ x: 0, y: 0, z: inChute ? 0 : .9 }, true)
    this.held = undefined
  }

  private syncMeshes() {
    for (const toy of this.toys) {
      if (toy.collected) continue
      toy.mesh.position.copy(toy.body.translation())
      toy.mesh.quaternion.copy(toy.body.rotation())
    }
  }

  tick(keys: ReadonlySet<string>) {
    const dt = this.world.timestep
    this.elapsed += dt
    const t = (seconds: number) => Math.min(1, this.elapsed / seconds)
    switch (this.phase) {
      case 'aim': {
        const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))
        const dz = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'))
        const speed = dt * 2.05 / (Math.hypot(dx, dz) || 1)
        this.x = T.MathUtils.clamp(this.x + dx * speed, -bay.x + .38, bay.x - .38)
        this.z = T.MathUtils.clamp(this.z + dz * speed, -bay.z + .30, bay.z - .32)
        break
      }
      case 'lower':
        this.y = T.MathUtils.lerp(this.from.y, this.aimHeight, smooth(t(1.02)))
        if (t(1.02) === 1) this.change('grip')
        break
      case 'grip':
        this.closure = smooth(t(.46))
        if (t(.46) === 1) { this.attach(); this.change('lift') }
        break
      case 'lift':
        this.y = T.MathUtils.lerp(this.from.y, bay.ceiling, smooth(t(1.16)))
        if (this.slipping && t(1.16) > .54 && this.held) {
          this.release(false)
          this.target = undefined
          this.result = 'slip'
        }
        if (t(1.16) === 1) this.change('transfer')
        break
      case 'transfer':
        this.x = T.MathUtils.lerp(this.from.x, outlet.x, smooth(t(.98)))
        this.z = T.MathUtils.lerp(this.from.z, outlet.z, smooth(t(.98)))
        if (t(.98) === 1) this.change('release')
        break
      case 'release':
        this.closure = 1 - smooth(t(.42))
        if (t(.42) > .40 && this.held) this.release(true)
        if (t(.42) === 1) this.change('deliver')
        break
      case 'deliver':
        if (!this.target) { if (this.elapsed > .3) this.change('return'); break }
        if (this.target.body.translation().y < -.24) {
          // Let the player see the actual plush arrive at the lower opening.
          if (this.elapsed < .90) break
          this.target.collected = true
          this.target.mesh.visible = false
          this.target.body.setEnabled(false)
          this.caught++
          this.result = 'won'
          this.change('prize', this.target.prize)
        } else if (this.elapsed > 2.5) {
          this.target = undefined
          this.change('return')
        }
        break
      case 'prize':
        if (this.elapsed >= 2) this.change('swatch', this.target?.prize)
        break
      case 'swatch':
        if (this.elapsed >= 2.4) this.change('return')
        break
      case 'return':
        this.x = T.MathUtils.lerp(this.from.x, home.x, smooth(t(.72)))
        this.z = T.MathUtils.lerp(this.from.z, home.z, smooth(t(.72)))
        if (t(.72) === 1) {
          this.target = undefined
          this.change(this.caught === this.toys.length ? 'complete' : 'aim')
        }
        break
    }
    if (this.held) {
      const align = this.phase === 'transfer' ? smooth(t(.98)) : this.phase === 'release' ? 1 : 0
      this.held.body.setNextKinematicTranslation({
        x: this.x + this.offset.x * (1 - align), y: this.y + this.offset.y, z: this.z + this.offset.z * (1 - align),
      })
      this.held.body.setNextKinematicRotation(this.rotation.clone().slerp(this.upright, align))
    }
    this.world.step()
    // A loose toy knocked into the outlet by the pile remains available to win.
    for (const toy of this.toys) {
      if (toy.collected || toy === this.target || toy.body.translation().y >= -.16) continue
      toy.body.setTranslation({ x: 0, y: 2.4, z: -.9 }, true)
      toy.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      toy.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    }
    this.syncMeshes()
  }
}

