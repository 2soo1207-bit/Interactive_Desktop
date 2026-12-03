import type { SystemDockItem } from '../apps/dock-system-apps'
import { appIcon } from '../apps/runtime'
import type { DesktopApp, OpenApp } from '../apps/runtime'
import type { Point } from '../ui/geometry'
import { publicAsset } from '../appearance'

type Input = 'mouse' | 'hand'

export function buildDock(apps: readonly DesktopApp[], systemApps: readonly SystemDockItem[], openApp: OpenApp) {
  const element = document.createElement('nav')
  element.className = 'desktop-dock'
  element.setAttribute('aria-label', 'Dock')
  const items: { slot: HTMLElement; visual: HTMLElement }[] = []
  const buttons = new Map<string, HTMLButtonElement>()
  let hoveredInput: Input | undefined
  let lastMouseMove = -Infinity
  let highlighted: HTMLElement | undefined
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  function addItem(group: HTMLElement, id: string, name: string, artwork: string, app?: DesktopApp) {
    const button = app ? document.createElement('button') : undefined
    const slot = button ?? document.createElement('span')
    slot.className = 'dock-slot'
    slot.dataset.dockApp = id
    const visual = document.createElement('span')
    visual.className = 'dock-visual'
    visual.setAttribute('aria-hidden', 'true')
    visual.innerHTML = artwork
    const label = document.createElement('span')
    label.className = 'dock-label'
    label.setAttribute('aria-hidden', 'true')
    label.textContent = app ? name : `${name} · 웹에서 실행할 수 없음`
    slot.append(visual, label)
    if (button && app) {
      button.type = 'button'
      button.setAttribute('aria-label', name)
      button.addEventListener('click', event => openApp(app, button, event.isTrusted ? 'direct' : 'dwell'))
      buttons.set(id, button)
    } else {
      slot.setAttribute('role', 'img')
      slot.setAttribute('aria-label', label.textContent)
    }
    items.push({ slot, visual })
    group.append(slot)
  }

  const systemGroup = document.createElement('div')
  systemGroup.className = 'dock-group'
  for (const { id, name, image, app } of systemApps) {
    addItem(systemGroup, id, name, `<img class="dock-system-icon" src="${publicAsset(image)}" alt="" draggable="false">`, app)
  }

  const divider = document.createElement('span')
  divider.className = 'dock-divider'
  divider.setAttribute('aria-hidden', 'true')

  const appGroup = document.createElement('div')
  appGroup.className = 'dock-group'
  for (const app of apps) addItem(appGroup, app.id, app.name, appIcon(app), app)
  element.append(systemGroup, divider, appGroup)

  function highlight(slot?: HTMLElement) {
    if (highlighted === slot) return
    highlighted?.removeAttribute('data-highlighted')
    slot?.setAttribute('data-highlighted', '')
    highlighted = slot
  }

  function clear() {
    if (!hoveredInput) return
    hoveredInput = undefined
    for (const { visual } of items) visual.style.removeProperty('--dock-scale')
    highlight()
  }

  function magnify(point: Point | undefined, input: Input) {
    if (input === 'hand' && hoveredInput === 'mouse' && performance.now() - lastMouseMove < 450) return
    if (!point) {
      if (input === hoveredInput) clear()
      return
    }
    const area = element.getBoundingClientRect()
    if (element.closest('[inert]') || point.x < area.left || point.x > area.right || point.y < area.top || point.y > area.bottom) {
      if (input === hoveredInput) clear()
      return
    }
    hoveredInput = input
    let target: HTMLElement | undefined
    // Scale only the visual. Buttons keep their hit boxes while dwelling.
    const slots = items.map(({ slot }) => slot.getBoundingClientRect())
    items.forEach(({ slot, visual }, index) => {
      const rect = slots[index]
      const distance = Math.abs(point.x - rect.left - rect.width / 2)
      const proximity = Math.max(0, 1 - distance / (rect.width * 2))
      if (distance < rect.width / 2) target = slot
      if (!reducedMotion.matches) visual.style.setProperty('--dock-scale', String(1 + .3 * proximity ** 2))
    })
    highlight(target)
  }

  element.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
    lastMouseMove = performance.now()
    magnify({ x: event.clientX, y: event.clientY }, 'mouse')
  })
  element.addEventListener('pointerleave', () => { if (hoveredInput === 'mouse') clear() })
  window.addEventListener('blur', clear)
  reducedMotion.addEventListener('change', clear)

  return {
    element,
    clear,
    setHandPosition: (point?: Point) => magnify(point, 'hand'),
    updateRunning(isOpen: (id: string) => boolean) {
      for (const [id, button] of buttons) {
        const running = isOpen(id)
        if (button.hasAttribute('data-running') === running) continue
        button.toggleAttribute('data-running', running)
        if (running) button.setAttribute('aria-description', '실행 중')
        else button.removeAttribute('aria-description')
      }
    },
  }
}
