// Accounts and sessions.
// - Passwords are never stored. We store a salted scrypt hash (Node's built-in crypto).
// - After login the browser gets an HttpOnly cookie signed with HMAC-SHA256,
//   so JavaScript in the page cannot read it and nobody can forge it without SESSION_SECRET.
import crypto from 'node:crypto'
import { readJSON, writeJSON } from './store.js'

const COOKIE = 'ss_session'
const MAX_AGE = 60 * 60 * 24 * 30 // 30 days
// Signing key: SESSION_SECRET if set, otherwise derived from the private Blob token (also secret, only on the server).
const SECRET = process.env.SESSION_SECRET ||
  (process.env.BLOB_READ_WRITE_TOKEN ? crypto.createHash('sha256').update('spendsense-session:' + process.env.BLOB_READ_WRITE_TOKEN).digest('hex') : 'dev-only-secret-change-me')

const b64url = buf => Buffer.from(buf).toString('base64url')
const sign = data => crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
const userKey = email => `users/${crypto.createHash('sha256').update(email).digest('hex')}.json`

export const cleanEmail = e => String(e || '').trim().toLowerCase()
export const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120

function hashPassword (password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return { salt, hash }
}

export async function findUser (email) { return readJSON(userKey(email)) }

export async function createUser ({ name, email, password }) {
  const { salt, hash } = hashPassword(password)
  const user = { id: crypto.randomUUID(), name, email, salt, hash, createdAt: new Date().toISOString() }
  await writeJSON(userKey(email), user)
  return user
}

export function checkPassword (user, password) {
  const { hash } = hashPassword(password, user.salt)
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'))
}

/** Set the signed session cookie on the response. */
export function startSession (req, res, user) {
  const payload = b64url(JSON.stringify({ uid: user.id, name: user.name, email: user.email, exp: Date.now() + MAX_AGE * 1000 }))
  const secure = (req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : ''
  res.setHeader('Set-Cookie', `${COOKIE}=${payload}.${sign(payload)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}${secure}`)
}

export function endSession (res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`)
}

/** The logged-in user from the cookie, or null. */
export function currentUser (req) {
  const raw = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))
  if (!raw) return null
  const [payload, sig] = raw.slice(COOKIE.length + 1).split('.')
  if (!payload || !sig) return null
  const expected = sign(payload)
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString())
    return s.exp > Date.now() ? s : null
  } catch { return null }
}

/** Small helpers shared by the API routes. */
export async function readBody (req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  const chunks = []
  for await (const c of req) chunks.push(c)
  const text = Buffer.concat(chunks).toString()
  return text ? JSON.parse(text) : {}
}
export function send (res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}
