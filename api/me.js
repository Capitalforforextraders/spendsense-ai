// GET /api/me -> who is logged in (401 when nobody)
import { currentUser, send } from '../lib/auth.js'

export default function handler (req, res) {
  const s = currentUser(req)
  if (!s) return send(res, 401, { error: 'Not logged in' })
  send(res, 200, { user: { name: s.name, email: s.email } })
}
