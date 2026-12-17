import { contentEvents, safeParameters } from '../../apps/shared/analytics'
import type { EventParameters } from '../../apps/shared/analytics'

export function analyticsEvent(name: string, parameters: EventParameters) {
  try {
    const analytics = window as Window & { gtag?: (...args: unknown[]) => void }
    analytics.gtag?.('event', name, { ...parameters, send_to: 'G-8LZFPQY3M6', transport_type: 'beacon' })
  } catch { /* Tracking must not affect application behavior. */ }
}

export function contentSession(appId: string, appName: string, launchInput?: string) {
  const start = performance.now()
  const session = crypto.randomUUID()
  const common = { app_id: appId, app_name: appName, content_session_id: session }
  let ended = false
  let ready = false
  let artworkStart: number | undefined
  let capturing = false
  let round = false
  let roundStart = 0
  let roundNumber = 0
  const allowed = new Set<string>(contentEvents)
  analyticsEvent('app_open', { ...common, input_method: launchInput ?? 'unspecified' })
  return {
    ready() {
      if (!ended && !ready) { ready = true; analyticsEvent('app_ready', common) }
    },
    receive(name: unknown, parameters: unknown) {
      if (ended || typeof name !== 'string' || !allowed.has(name)) return
      const params = safeParameters(parameters)
      if (name === 'artwork_start') {
        if (artworkStart !== undefined) return
        artworkStart = performance.now()
      }
      if (name === 'photo_capture_start') capturing = true
      if (name === 'photo_capture_complete' || name === 'photo_capture_cancel') capturing = false
      if (name === 'content_error' && round) {
        analyticsEvent('game_end', { ...common, round_number: roundNumber, outcome: 'error',
          reason: params.reason ?? 'content_error', duration_seconds: (performance.now() - roundStart) / 1000 })
        round = false
      }
      if (name === 'game_start') {
        if (round) analyticsEvent('game_end', { ...common, round_number: roundNumber,
          outcome: 'abandoned', reason: 'restart', duration_seconds: (performance.now() - roundStart) / 1000 })
        round = true
        roundStart = performance.now()
        roundNumber++
      }
      if (name === 'game_end' && !round) return
      const game = name === 'game_start' || name === 'game_end'
      analyticsEvent(name, { ...common, ...params, ...(game ? { round_number: roundNumber } : {}),
        ...(name === 'game_end' ? { duration_seconds: (performance.now() - roundStart) / 1000 } : {}) })
      if (name === 'game_end') round = false
    },
    end(reason: string) {
      if (ended) return
      ended = true
      if (artworkStart !== undefined) analyticsEvent('artwork_end', { ...common, reason,
        duration_seconds: (performance.now() - artworkStart) / 1000 })
      if (capturing) analyticsEvent('photo_capture_cancel', { ...common, reason })
      if (round) analyticsEvent('game_end', { ...common, round_number: roundNumber, outcome: 'abandoned',
        reason, duration_seconds: (performance.now() - roundStart) / 1000 })
      analyticsEvent('app_close', { ...common, reason, duration_seconds: (performance.now() - start) / 1000 })
    },
  }
}
