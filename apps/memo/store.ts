import { createClient } from '@supabase/supabase-js'

export const pageSize = 30
export const maxNickname = 24
export const maxMessage = 1_000

export interface Draft {
  id: string
  nickname: string
  message: string
}

export interface Memo extends Draft {
  createdAt: string
}

interface MemoStore {
  shared: boolean
  list(before: Memo | undefined, signal: AbortSignal): Promise<Memo[]>
  save(draft: Draft, signal: AbortSignal): Promise<Memo>
  subscribe(receive: (memo: Memo) => void, connected: (live: boolean) => void): () => void
  close(): void
}

export class MemoConfigurationError extends Error {}

const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/

function parseMemos(value: unknown): Memo[] {
  if (!Array.isArray(value)) throw new Error('Invalid guestbook response')
  return value.flatMap((row) => {
    if (typeof row?.id !== 'string' || !uuidPattern.test(row.id)
      || typeof row.nickname !== 'string' || typeof row.message !== 'string'
      || typeof row.created_at !== 'string' || !timestampPattern.test(row.created_at)
      || !Number.isFinite(Date.parse(row.created_at))) return []
    return [{ id: row.id, nickname: row.nickname, message: row.message, createdAt: row.created_at }]
  })
}

function supabaseStore(base: string, publishableKey: string): MemoStore {
  let endpoint: URL
  try { endpoint = new URL(base) }
  catch { throw new MemoConfigurationError('Supabase Project URL 형식을 확인해 주세요.') }
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password
    || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
    throw new MemoConfigurationError('Supabase Project URL에는 https://로 시작하는 프로젝트 주소를 입력해 주세요.')
  }
  if (!publishableKey.startsWith('sb_publishable_')) {
    throw new MemoConfigurationError('Supabase Publishable Key에는 sb_publishable_로 시작하는 공개 키를 입력해 주세요.')
  }
  const client = createClient(base, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const select = 'id,nickname,message,created_at'
  const timeout = (signal: AbortSignal) => AbortSignal.any([signal, AbortSignal.timeout(12000)])
  return {
    shared: true,
    async list(before, signal) {
      let query = client.from('guestbook_entries').select(select)
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(pageSize + 1)
      if (before) {
        if (!uuidPattern.test(before.id) || !timestampPattern.test(before.createdAt)) throw new Error('Invalid cursor')
        query = query.or(`created_at.lt.${before.createdAt},and(created_at.eq.${before.createdAt},id.lt.${before.id})`)
      }
      const { data, error } = await query.abortSignal(timeout(signal))
      if (error) throw error
      return parseMemos(data)
    },
    async save(draft, signal) {
      if (!uuidPattern.test(draft.id) || !draft.nickname.trim() || !draft.message.trim()
        || draft.nickname.length > maxNickname || draft.message.length > maxMessage) throw new Error('Invalid message')
      const { data, error } = await client.from('guestbook_entries')
        .insert({ id: draft.id, nickname: draft.nickname.trim(), message: draft.message.trim() })
        .select(select).abortSignal(timeout(signal))
      if (!error && data?.length) return parseMemos(data)[0]
      signal.throwIfAborted()
      // Confirm a previous commit after a lost response, without granting UPDATE rights.
      const lookup = await client.from('guestbook_entries').select(select).eq('id', draft.id).abortSignal(timeout(signal))
      const [previous] = parseMemos(lookup.data ?? [])
      if (previous?.nickname === draft.nickname.trim() && previous.message === draft.message.trim()) return previous
      throw error ?? lookup.error ?? new Error('Guestbook submission could not be confirmed')
    },
    subscribe(receive, connected) {
      let active = true
      const channel = client.channel('memo-' + crypto.randomUUID())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'guestbook_entries' }, payload => {
          if (active) for (const memo of parseMemos([payload.new])) receive(memo)
        })
        .subscribe(status => { if (active) connected(status === 'SUBSCRIBED') })
      return () => { active = false; void client.removeChannel(channel) }
    },
    close() { void client.removeAllChannels().finally(() => client.realtime.disconnect()) },
  }
}

export function memoStore(url?: string, key?: string): MemoStore {
  const missing = [
    !url?.trim() && 'VITE_SUPABASE_URL',
    !key?.trim() && 'VITE_SUPABASE_PUBLISHABLE_KEY',
  ].filter(Boolean)
  if (missing.length) {
    throw new MemoConfigurationError('공개 방명록 설정이 누락되었습니다. ' + missing.join(', ') + ' 설정 후 다시 빌드해 주세요.')
  }
  return supabaseStore(url!.trim(), key!.trim())
}
