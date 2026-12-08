// POST /api/login  {email, password}  -> sets the session cookie
import { cleanEmail, findUser, checkPassword, startSession, readBody, send } from '../lib/auth.js'

export default async function handler (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  try {
    const b = await readBody(req)
    const email = cleanEmail(b.email)
    const user = email ? await findUser(email) : null
    if (!user || !checkPassword(user, String(b.password || ''))) return send(res, 401, { error: 'Email or password is not correct.' })
    startSession(req, res, user)
    send(res, 200, { user: { name: user.name, email: user.email } })
  } catch (e) {
    console.error('login', e)
    send(res, 500, { error: 'Could not log in. Please try again.' })
  }
}
