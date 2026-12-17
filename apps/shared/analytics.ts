export const contentEvents = [
  'artwork_start', 'artwork_interaction', 'artwork_download',
  'game_start', 'game_end', 'claw_attempt', 'claw_result', 'product_view',
  'photo_capture_start', 'photo_capture_complete', 'photo_capture_cancel', 'photo_download',
  'guestbook_submit', 'video_play', 'video_complete', 'content_error',
] as const
export type ContentEvent = typeof contentEvents[number]
export type EventParameters = Record<string, string | number | boolean>

const permitted = new Set(['score', 'outcome', 'shade', 'color', 'count', 'reason', 'format', 'video_id'])
export function safeParameters(value: unknown): EventParameters {
  const clean: EventParameters = {}
  if (!value || typeof value !== 'object') return clean
  for (const [key, item] of Object.entries(value)) {
    if (!permitted.has(key)) continue
    if (typeof item === 'string') clean[key] = item.slice(0, 80)
    else if (typeof item === 'boolean' || typeof item === 'number' && Number.isFinite(item)) clean[key] = item
  }
  return clean
}

/** Embedded content sends only allowlisted event data to its owning desktop. */
export function contentEvent(name: ContentEvent, parameters: EventParameters = {}) {
  try {
    if (window.parent === window) return
    window.parent.postMessage({ type: 'playground:analytics', name, parameters: safeParameters(parameters) }, location.origin)
  } catch { /* Analytics must never interrupt the experience. */ }
}
