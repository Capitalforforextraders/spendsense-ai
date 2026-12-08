// POST /api/logout -> clears the session cookie
import { endSession, send } from '../lib/auth.js'

export default function handler (req, res) {
  endSession(res)
  send(res, 200, { ok: true })
}
