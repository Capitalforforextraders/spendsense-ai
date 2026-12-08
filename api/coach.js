// POST /api/coach  {messages:[{role,content}], context:{...}}  -> {reply}
// The AI Budget Coach: the user says "my budget is 1 lakh this month" and it splits the money
// across categories, shows the savings, daily limits and tips.
// AI providers, tried in order (first one that is configured and answers wins):
//   1. Google Gemini   — only if GEMINI_API_KEY is set (free tier, no card).
//   2. Pollinations.ai — free, needs NO key and no account (default).
//   3. Vercel AI Gateway (Claude) — only if AI_GATEWAY_API_KEY is set.
// If none answers, the browser falls back to the built-in planner (js/planner.js).
// The browser sends a short summary of the user's spending (not the raw list) so answers use real numbers.
import { currentUser, readBody, send } from '../lib/auth.js'
import { readJSON, writeJSON } from '../lib/store.js'

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
const GATEWAY_MODEL = process.env.AI_MODEL || 'anthropic/claude-haiku-5.5'
const DAILY_LIMIT = 40 // messages per user per day, protects the free AI credit
const CATS = ['Food', 'Transport', 'Education', 'Rent & Bills', 'Shopping', 'Entertainment', 'Health', 'Mobile & Internet', 'Other']

const SYSTEM = `You are "SpendSense Coach", the friendly AI budget coach inside the SpendSense AI expense app, mostly used by students and young people in Pakistan.
Reply in the language the user writes in (English, Urdu, or Roman Urdu). Be warm, practical and short: at most 150 words of text.
Use the CONTEXT numbers (the user's real spending history) when they help. Never invent past spending that is not in CONTEXT. Money uses the user's currency symbol. "1 lac" / "1 lakh" = 100000, "50k" = 50000.

When the user gives a budget, an income, a list of needs, or a savings goal, or asks for a plan, ALSO return a plan as one fenced block exactly like:
\`\`\`plan
{"title":"short title","budget":100000,"savings":20000,"allocations":[{"category":"Food","amount":18000,"note":"cook 3 days a week"}],"week":[{"day":"Mon","limit":900,"tip":"carry lunch"}],"goal":{"name":"Laptop","amount":80000,"perMonth":20000,"months":4},"tips":["one line tip"]}
\`\`\`
Rules for the plan:
- categories only from: ${CATS.join(', ')}. Use only the ones that matter for this user.
- the allocation amounts plus savings must equal the budget exactly. Keep fixed needs the user names (rent, fees) as they said. Base the other amounts on the user's history in CONTEXT when there is some, trimmed where they overspend.
- aim to save 10-25% of the budget unless the user's needs make that impossible; say so honestly when the budget is too tight.
- "week" has 7 days Mon..Sun. Each limit is that day's flexible spending (food, transport, fun), weekends can be higher; together the 7 limits should be close to the weekly share of Food + Transport + Entertainment + Shopping.
- include "goal" only when the user names a goal; months = ceil(goal amount / perMonth). perMonth must not be more than savings. If the goal is too big for one month, spread it over several months instead of starving the user.
- never cut food, transport or other basic needs below about half of the user's usual amount in CONTEXT; be realistic, a student still has to eat.
- 2 to 4 tips, specific to this user's numbers (for example their biggest category in CONTEXT).
Before answering, add up the allocations and savings and make sure they equal the budget exactly.
Outside the plan block, explain it in a few friendly lines (how much they save and the biggest change). Do not repeat every number.
If the question is not about money, budgeting or this app, answer briefly and steer back to their budget.`

async function useQuota (uid) {
  const key = `usage/${uid}-${new Date().toISOString().slice(0, 10)}.json`
  const u = (await readJSON(key)) || { n: 0 }
  if (u.n >= DAILY_LIMIT) return false
  await writeJSON(key, { n: u.n + 1 })
  return true
}

// Free AI models are sometimes wrong at maths, so the server checks the plan and repairs it:
// allocations + savings must equal the budget (fixed bills such as rent are kept as they are),
// and the goal's months are recalculated.
const FIXED = ['Rent & Bills', 'Education']
const r100 = n => Math.max(0, Math.round(n / 100) * 100)
// Finds the plan JSON even when the AI writes the fence badly (``` missing, ``json, extra backticks).
function findPlan (reply) {
  let start = reply.search(/`{2,3}\s*(plan|json)/i)
  let from = start >= 0 ? reply.indexOf('{', start) : reply.search(/\{\s*"title"|\{\s*"budget"/)
  if (start < 0) start = from
  if (from < 0) return null
  let depth = 0; let inStr = false; let end = -1
  for (let i = from; i < reply.length; i++) {
    const ch = reply[i]
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue }
    if (ch === '"') inStr = true
    else if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) { end = i + 1; break }
  }
  if (end < 0) return null
  const stop = end + reply.slice(end).match(/^\s*[`}]{0,6}/)[0].length // swallow the closing fence, even a broken one
  try { return { json: JSON.parse(reply.slice(from, end)), span: [start, stop] } } catch { return null }
}

export function fixPlan (reply) {
  const found = findPlan(reply)
  if (!found) return reply
  const p = found.json
  const before = reply.slice(0, found.span[0]).trimEnd(); const after = reply.slice(found.span[1]).trim()
  const B = Math.round(+p.budget || 0)
  let note = ''
  const A = Array.isArray(p.allocations) ? p.allocations.filter(a => CATS.includes(a.category)).map(a => ({ ...a, amount: Math.max(0, Math.round(+a.amount || 0)) })) : []
  if (B > 0 && A.length) {
    let S = Math.max(0, Math.round(+p.savings || 0))
    const total = A.reduce((t, a) => t + a.amount, 0) + S
    if (total < B) S += B - total // leftover money goes to savings
    else if (total > B) {
      const fixedSum = A.filter(a => FIXED.includes(a.category)).reduce((t, a) => t + a.amount, 0)
      let flex = A.filter(a => !FIXED.includes(a.category))
      if (fixedSum + S > B) S = Math.max(0, B - fixedSum)
      let room = B - S - fixedSum
      if (room < 0 || !flex.length) { flex = A; room = B - S } // fixed bills alone are over budget: scale everything
      const flexSum = flex.reduce((t, a) => t + a.amount, 0) || 1
      flex.forEach(a => { a.amount = r100(a.amount * room / flexSum) })
      const diff = B - S - A.reduce((t, a) => t + a.amount, 0)
      const big = flex.reduce((x, a) => (a.amount > x.amount ? a : x), flex[0])
      big.amount = Math.max(0, big.amount + diff)
      S = B - A.reduce((t, a) => t + a.amount, 0)
    }
    if (total !== B) note = `\n\nChecked by SpendSense: the AI's numbers did not add up, so the plan card was corrected to total exactly ${B.toLocaleString('en-US')}. You save **${S.toLocaleString('en-US')}**.`
    p.allocations = A; p.savings = S
  }
  if (p.goal && +p.goal.amount > 0) {
    if (+p.savings > 0 && !(+p.goal.perMonth > 0 && +p.goal.perMonth <= +p.savings)) p.goal.perMonth = +p.savings
    if (+p.goal.perMonth > 0) p.goal.months = Math.ceil(p.goal.amount / p.goal.perMonth)
  }
  if (Array.isArray(p.week)) p.week = p.week.slice(0, 7)
  return before + '\n\n```plan\n' + JSON.stringify(p) + '\n```' + (after ? '\n\n' + after : '') + note
}

// Both providers speak the OpenAI "chat completions" format, so one function calls either.
function providers () {
  const list = []
  if (process.env.GEMINI_API_KEY) list.push({ name: 'gemini', model: GEMINI_MODEL, url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', key: process.env.GEMINI_API_KEY })
  if (process.env.DISABLE_FREE_AI !== '1') list.push({ name: 'pollinations', model: 'openai', url: 'https://text.pollinations.ai/openai' })
  if (process.env.AI_GATEWAY_API_KEY) list.push({ name: 'gateway', model: GATEWAY_MODEL, url: 'https://ai-gateway.vercel.sh/v1/chat/completions', key: process.env.AI_GATEWAY_API_KEY })
  return list
}

// The free service allows one reply every ~45 seconds per server, so when it says
// "retry after Ns" we wait that long (at most 45 s) and ask once more.
async function ask (p, messages, retried = false) {
  try {
    return await askOnce(p, messages)
  } catch (e) {
    const wait = Number((e.message.match(/Retry after (\d+)s/) || [])[1])
    if (retried || !(wait > 0 && wait <= 45)) throw e
    await new Promise(resolve => setTimeout(resolve, (wait + 1) * 1000))
    return ask(p, messages, true)
  }
}

async function askOnce (p, messages) {
  const headers = { 'Content-Type': 'application/json' }
  if (p.key) headers.Authorization = `Bearer ${p.key}`
  const r = await fetch(p.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model: p.model, max_tokens: 2000, temperature: 0.5, messages }),
    signal: AbortSignal.timeout(40000)
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`${p.name} ${r.status} ${JSON.stringify(data).slice(0, 300)}`)
  const reply = data.choices?.[0]?.message?.content
  if (!reply) throw new Error(`${p.name} empty reply`)
  return reply
}

export default async function handler (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  const s = currentUser(req)
  if (!s) return send(res, 401, { error: 'Log in to chat with the AI coach.' })
  const list = providers()
  if (!list.length) return send(res, 503, { error: 'AI is not configured on this server.' })
  try {
    const b = await readBody(req)
    const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-12)
      .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }))
    if (!messages.length || messages.at(-1).role !== 'user') return send(res, 400, { error: 'Send a message.' })
    if (!(await useQuota(s.uid))) return send(res, 429, { error: `Daily limit of ${DAILY_LIMIT} AI messages reached. Try again tomorrow.` })
    const context = JSON.stringify(b.context || {}).slice(0, 4000)
    const full = [{ role: 'system', content: `${SYSTEM}

CONTEXT (user name: ${s.name}):
${context}` }, ...messages]
    for (const p of list) {
      try {
        const reply = fixPlan(await ask(p, full))
        return send(res, 200, { reply, model: `${p.name}/${p.model}` })
      } catch (e) { console.error('coach provider failed:', e.message) }
    }
    send(res, 502, { error: 'The AI did not answer. Please try again.' })
  } catch (e) {
    console.error('coach', e)
    send(res, 500, { error: 'The AI did not answer. Please try again.' })
  }
}
