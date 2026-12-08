// Talks to the server (/api) for logged-in users, or to this browser's storage in guest mode.
const GUEST_KEY = 'spendsense.guest.v1'
const OLD_KEY = 'xa.records.v1', OLD_SET = 'xa.settings.v1'

async function call (path, opts = {}) {
  const res = await fetch(path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status })
  return data
}

export const auth = {
  me: () => call('/api/me').then(d => d.user).catch(() => null),
  login: (email, password) => call('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) }).then(d => d.user),
  signup: (name, email, password) => call('/api/signup', { method: 'POST', body: JSON.stringify({ name, email, password }) }).then(d => d.user),
  logout: () => call('/api/logout', { method: 'POST' }).catch(() => null)
}

/** Load {records, settings} for the current mode. */
export async function loadData (mode) {
  if (mode === 'cloud') return call('/api/data')
  try {
    const g = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null')
    if (g) return g
    // records saved by the first version of the app (single-page) move into guest mode
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null')
    return { records: old || [], settings: JSON.parse(localStorage.getItem(OLD_SET) || 'null') }
  } catch { return { records: [], settings: null } }
}

let timer = null, pending = null
/** Save, batched: many quick changes become one request. */
export function saveData (mode, doc, onState) {
  if (mode !== 'cloud') {
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(doc)) } catch {}
    onState && onState('saved')
    return
  }
  pending = doc
  onState && onState('saving')
  clearTimeout(timer)
  timer = setTimeout(async () => {
    const body = JSON.stringify(pending)
    try { await call('/api/data', { method: 'PUT', body }); onState && onState('saved') } catch (e) { onState && onState(e.status === 401 ? 'expired' : 'error') }
  }, 700)
}
