// GET /api/data -> this user's records and settings
// PUT /api/data {records, settings} -> saves them (each user can only touch their own file)
import { currentUser, readBody, send } from '../lib/auth.js'
import { readJSON, writeJSON } from '../lib/store.js'

const MAX_RECORDS = 20000
const key = uid => `data/${uid}.json`

function cleanRecord (r) {
  const date = String(r.date || '')
  const amount = Math.round(Number(r.amount) * 100) / 100
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(amount > 0) || amount > 1e9) return null
  return {
    id: String(r.id || '').slice(0, 40) || Math.random().toString(36).slice(2),
    date, amount,
    desc: String(r.desc || '').slice(0, 120),
    cat: String(r.cat || 'Other').slice(0, 40),
    method: String(r.method || 'Cash').slice(0, 40)
  }
}

export default async function handler (req, res) {
  const s = currentUser(req)
  if (!s) return send(res, 401, { error: 'Not logged in' })
  try {
    if (req.method === 'GET') {
      const doc = await readJSON(key(s.uid))
      return send(res, 200, doc || { records: [], settings: null })
    }
    if (req.method === 'PUT') {
      const b = await readBody(req)
      if (!Array.isArray(b.records) || b.records.length > MAX_RECORDS) return send(res, 400, { error: 'Invalid records' })
      const records = b.records.map(cleanRecord).filter(Boolean)
      const st = b.settings && typeof b.settings === 'object' ? b.settings : {}
      const settings = {
        cur: String(st.cur || 'Rs').slice(0, 5),
        budget: Math.max(0, Number(st.budget) || 0),
        catBud: Object.fromEntries(Object.entries(st.catBud || {}).slice(0, 20).map(([k, v]) => [String(k).slice(0, 40), Math.max(0, Number(v) || 0)]))
      }
      // the budget plan made by the AI coach (kept small)
      if (st.plan && typeof st.plan === 'object' && JSON.stringify(st.plan).length < 8000) settings.plan = st.plan
      await writeJSON(key(s.uid), { records, settings, savedAt: new Date().toISOString() })
      return send(res, 200, { ok: true, count: records.length })
    }
    send(res, 405, { error: 'Use GET or PUT' })
  } catch (e) {
    console.error('data', e)
    send(res, 500, { error: 'Could not reach storage. Please try again.' })
  }
}
