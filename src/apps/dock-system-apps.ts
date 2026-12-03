import type { DesktopApp } from './runtime'

export interface SystemDockItem {
  id: string
  name: string
  image: string
  app?: DesktopApp
}

const calendarApp: DesktopApp = {
  id: 'calendar',
  name: 'Calendar',
  glyph: 'calendar',
  surface: 'tile',
  color: 'rose',
  windowSize: { width: 390, height: 390 },
  mount(container) {
    const locale = document.documentElement.lang || undefined
    const weekdays = new Intl.DateTimeFormat(locale, { weekday: 'short' })
    const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: 'full' })
    const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
    const numbers = new Intl.NumberFormat(locale)
    const view = document.createElement('section')
    view.className = 'dock-calendar'
    const heading = document.createElement('h3')
    const grid = document.createElement('div')
    grid.className = 'dock-calendar-grid'
    view.append(heading, grid)
    container.replaceChildren(view)

    let lastDate = ''
    function render() {
      const now = new Date()
      const year = now.getFullYear(), currentMonth = now.getMonth(), today = now.getDate()
      const date = `${year}-${currentMonth}-${today}`
      if (date === lastDate) return
      lastDate = date
      heading.textContent = month.format(now)
      const firstWeekday = new Date(year, currentMonth, 1).getDay()
      const days = new Date(year, currentMonth + 1, 0).getDate()
      const cells = document.createDocumentFragment()
      for (let day = 0; day < 7; day++) {
        const cell = document.createElement('span')
        cell.className = 'dock-calendar-weekday'
        cell.textContent = weekdays.format(new Date(2024, 0, day + 7))
        cells.append(cell)
      }
      for (let day = 1; day <= days; day++) {
        const cell = document.createElement('time')
        const dayDate = new Date(year, currentMonth, day)
        cell.dateTime = [year, currentMonth + 1, day].map(value => String(value).padStart(2, '0')).join('-')
        cell.textContent = numbers.format(day)
        cell.setAttribute('aria-label', fullDate.format(dayDate))
        if (day === 1) cell.style.gridColumnStart = String(firstWeekday + 1)
        if (day === today) cell.setAttribute('aria-current', 'date')
        cells.append(cell)
      }
      grid.replaceChildren(cells)
    }

    render()
    const timer = window.setInterval(render, 60_000)
    return () => window.clearInterval(timer)
  },
}

export function systemDockItems(folders: readonly DesktopApp[]): readonly SystemDockItem[] {
  const finder: DesktopApp = {
    id: 'finder',
    name: 'Finder',
    glyph: 'sidebar',
    surface: 'folder',
    color: 'ink',
    items: folders,
  }
  return [
    { id: finder.id, name: finder.name, image: 'public-icons/icon_Finder.webp', app: finder },
    { id: 'safari', name: 'Safari', image: 'public-icons/dock/icon_Safari.png' },
    { id: 'mail', name: 'Mail', image: 'public-icons/dock/icon_Mail.png' },
    { id: calendarApp.id, name: calendarApp.name, image: 'public-icons/dock/icon_calendar.png', app: calendarApp },
    { id: 'music', name: 'Music', image: 'public-icons/dock/icon_music.png' },
    { id: 'settings', name: 'System Settings', image: 'public-icons/dock/icon_Setting.png' },
  ]
}
