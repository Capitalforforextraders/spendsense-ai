// POST /api/signup  {name, email, password}  -> creates an account and logs in
import { cleanEmail, validEmail, findUser, createUser, startSession, readBody, send } from '../lib/auth.js'

export default async function handler (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  try {
    const b = await readBody(req)
    const name = String(b.name || '').trim().slice(0, 60)
    const email = cleanEmail(b.email)
    const password = String(b.password || '')
    if (!name) return send(res, 400, { error: 'Please enter your name.' })
    if (!validEmail(email)) return send(res, 400, { error: 'Please enter a valid email address.' })
    if (password.length < 8) return send(res, 400, { error: 'Password must be at least 8 characters.' })
    if (await findUser(email)) return send(res, 409, { error: 'An account with this email already exists. Log in instead.' })
    const user = await createUser({ name, email, password })
    startSession(req, res, user)
    send(res, 200, { user: { name: user.name, email: user.email } })
  } catch (e) {
    console.error('signup', e)
    send(res, 500, { error: 'Could not create the account. Please try again.' })
  }
}
