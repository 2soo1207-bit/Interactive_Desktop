import { contentEvent } from '../shared/analytics'
import R from '@dimforge/rapier3d-compat'
import { appVisible, connectDesktop } from '../shared/desktop-host'
import { Machine } from './machine'
import type { Phase } from './machine'
import { makePlush } from './plush'
import { prizes } from './prizes'
import type { Prize } from './prizes'
import { studio, disposeModel } from './studio'
import './style.css'

const get = <E extends HTMLElement>(selector: string) => document.querySelector<E>(selector)!
const canvas = get<HTMLCanvasElement>('#cabinet')
const start = get<HTMLButtonElement>('#start')
const status = get('#status')
const reward = get('.reward')
const image = get<HTMLImageElement>('#reveal-image')
const meter = get<HTMLProgressElement>('#collection-meter')
const counter = get('#count')
const keycaps = new Map([...document.querySelectorAll<HTMLElement>('[data-code]')].map(el => [el.dataset.code!, el]))
const pressed = new Set<string>()
const movement = new Set<string>()
const life = new AbortController()
const { signal } = life
const collectedLabel = (n: number) => String(n).padStart(2, '0')
const phaseText: Record<Phase, string> = {
  ready: '방향키로 집게를 움직이고 스페이스바로 인형을 뽑으세요.',
  aim: '집게를 인형 위에 맞추고 스페이스바를 누르세요.',
  lower: '집게가 내려갑니다.', grip: '인형을 잡는 중…', lift: '집게가 올라오는 중…',
  transfer: '배출구로 이동 중…', release: '집게를 여는 중…', deliver: '배출구를 확인하세요.',
  prize: '인형을 뽑았어요.', swatch: '제품 스와치', return: '집게가 돌아옵니다.', complete: '모든 인형을 모았어요.',
}
let view: ReturnType<typeof studio> | undefined
let machine: Machine | undefined
let frame = 0
let previous = 0
let accumulator = 0
let failed = false
let swatch: HTMLImageElement | undefined
let waitingForImage = false
let running = false

function clearKeys() {
  pressed.clear()
  movement.clear()
  keycaps.forEach(el => el.classList.remove('pressed'))
}

function phaseChanged(phase: Phase, prize?: Prize) {
  document.body.dataset.phase = phase
  status.textContent = phaseText[phase]
  if (phase === 'transfer' || phase === 'release' || phase === 'deliver' || phase === 'return') {
    if (machine?.result === 'miss') status.textContent = '빈 집게예요. 다음에는 인형의 중심을 겨냥하세요.'
    if (machine?.result === 'slip') status.textContent = '인형이 집게 사이로 빠졌어요. 다시 도전해 보세요.'
  }
  if (phase === 'lower' || phase === 'aim') movement.clear()
  start.hidden = phase !== 'ready' && phase !== 'complete'
  start.disabled = false
  if (phase === 'complete') start.firstChild!.textContent = 'Play again '
  meter.max = prizes.length
  meter.value = machine?.caught ?? 0
  counter.textContent = collectedLabel(meter.value) + ' / ' + collectedLabel(prizes.length)
  if (phase === 'lower') {
    contentEvent('claw_attempt')
    const picked = machine?.nearest()
    swatch = picked ? new Image() : undefined
    if (swatch && picked) swatch.src = picked.prize.swatch
  }
  if (phase === 'prize') contentEvent('claw_result', { outcome: 'won', shade: prize?.shade ?? '' })
  if (phase === 'return' && machine?.result && machine.result !== 'won') {
    contentEvent('claw_result', { outcome: machine.result })
  }
  if (phase === 'swatch') contentEvent('product_view', { shade: prize?.shade ?? '' })
  if (phase === 'complete') contentEvent('game_end', { outcome: 'completed', count: machine?.caught ?? 0 })
  reward.hidden = phase !== 'prize' && phase !== 'swatch'
  if (!reward.hidden && prize) {
    const isSwatch = phase === 'swatch'
    reward.classList.toggle('swatch', isSwatch)
    get('#shade').textContent = prize.shade
    get('#reveal-label').textContent = isSwatch ? 'Product swatch' : 'Prize collected'
    image.alt = prize.shade + (isSwatch ? ' 제품 스와치' : ' 제품을 안은 쿠로미 인형')
    image.hidden = !isSwatch
    if (!isSwatch) {
      view!.reveal(machine!.toys.find(toy => toy.prize === prize)!.mesh, get('.reward-art'))
      return
    }
    view!.reveal()
    image.src = prize.swatch
    waitingForImage = true
    void image.decode().catch(() => {
      if (!signal.aborted) get('#reveal-label').textContent = '이미지를 불러올 수 없습니다.'
    }).finally(() => { waitingForImage = false })
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      image.animate([{ transform: 'scale(.94)', opacity: .35 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'ease-out' })
    }
  }
}

function update(time: number) {
  frame = 0
  if (!running || !machine || !view || signal.aborted) return
  accumulator += previous ? Math.min(.20, (time - previous) / 1000) : 0
  previous = time
  while (accumulator >= 1 / 60) {
    if (!waitingForImage) machine.tick(movement)
    accumulator -= 1 / 60
  }
  view.draw(machine)
  frame = requestAnimationFrame(update)
}

function visibilityChanged() {
  clearKeys()
  running = !document.hidden && appVisible()
  previous = accumulator = 0
  if (!running) { cancelAnimationFrame(frame); frame = 0 }
  else if (machine && !frame) frame = requestAnimationFrame(update)
}
function dispose() {
  if (signal.aborted) return
  life.abort()
  cancelAnimationFrame(frame)
  clearKeys()
  machine?.world.free()
  view?.dispose()
  swatch = undefined
}
connectDesktop(null, { dispose, visibilityChanged })
window.addEventListener('pagehide', dispose, { once: true, signal })
document.addEventListener('visibilitychange', visibilityChanged, { signal })
window.addEventListener('blur', clearKeys, { signal })
document.addEventListener('keydown', e => {
  if (!machine || !appVisible() || document.hidden || !document.hasFocus() || e.metaKey || e.altKey || e.ctrlKey || !keycaps.has(e.code)) return
  if (machine.phase === 'ready' || machine.phase === 'complete') return
  e.preventDefault()
  if (e.repeat || pressed.has(e.code)) return
  pressed.add(e.code)
  keycaps.get(e.code)!.classList.add('pressed')
  if (machine.phase !== 'aim') return
  if (e.code === 'Space') machine.drop()
  else movement.add(e.code)
}, { signal })
document.addEventListener('keyup', e => {
  if (pressed.delete(e.code)) e.preventDefault()
  movement.delete(e.code)
  keycaps.get(e.code)?.classList.remove('pressed')
}, { signal })
start.addEventListener('click', () => {
  if (failed) { location.reload(); return }
  if (machine && (machine.phase === 'ready' || machine.phase === 'complete')) {
    machine.start()
    contentEvent('game_start')
  }
  canvas.focus({ preventScroll: true })
}, { signal })

async function boot() {
  view = studio(canvas, signal)
  view.draw()
  await R.init()
  if (signal.aborted) return
  const plush = []
  for (const prize of prizes) {
    const item = await makePlush(prize)
    if (signal.aborted) {
      disposeModel(item.mesh)
      return
    }
    view.cabinet.group.add(item.mesh)
    plush.push(item)
  }
  machine = new Machine(plush, phaseChanged)
  visibilityChanged()
}
void boot().catch(error => {
  if (signal.aborted) return
  console.error('Claw Machine could not start.', error)
  status.textContent = '3D 화면이나 인형을 불러올 수 없어요. WebGL을 지원하는 브라우저에서 다시 시도해 주세요.'
  failed = true
  start.disabled = false
  start.firstChild!.textContent = 'Retry '
})

