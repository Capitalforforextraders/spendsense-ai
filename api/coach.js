// POST /api/coach  {messages:[{role,content}], context:{...}}  -> {reply}
// The AI Budget Coach: the user says "my budget is 1 lakh this month" and it splits the money
// across categories, shows the savings, daily limits and tips. It uses a Claude model through Vercel AI Gateway.
// The browser sends a short summary of the user's spending (not the raw list) so answers use real numbers.
import { currentUser, readBody, send } from '../lib/auth.js'
import { readJSON, writeJSON } from '../lib/store.js'

const MODEL = process.env.AI_MODEL || 'anthropic/claude-haiku-5.5'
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
- include "goal" only when the user names a goal; months = ceil(goal amount / perMonth).
- 2 to 4 tips, specific to this user's numbers (for example their biggest category in CONTEXT).
Outside the plan block, explain it in a few friendly lines (how much they save and the biggest change). Do not repeat every number.
If the question is not about money, budgeting or this app, answer briefly and steer back to their budget.`

async function useQuota (uid) {
  const key = `usage/${uid}-${new Date().toISOString().slice(0, 10)}.json`
  const u = (await readJSON(key)) || { n: 0 }
  if (u.n >= DAILY_LIMIT) return false
  await writeJSON(key, { n: u.n + 1 })
  return true
}

export default async function handler (req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  const s = currentUser(req)
  if (!s) return send(res, 401, { error: 'Log in to chat with the AI coach.' })
  const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || req.headers['x-vercel-oidc-token']
  if (!token) return send(res, 503, { error: 'AI is not configured on this server.' })
  try {
    const b = await readBody(req)
    const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-12)
      .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }))
    if (!messages.length || messages.at(-1).role !== 'user') return send(res, 400, { error: 'Send a message.' })
    if (!(await useQuota(s.uid))) return send(res, 429, { error: `Daily limit of ${DAILY_LIMIT} AI messages reached. Try again tomorrow.` })
    const context = JSON.stringify(b.context || {}).slice(0, 4000)

    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1400,
        temperature: 0.5,
        messages: [{ role: 'system', content: `${SYSTEM}\n\nCONTEXT (user name: ${s.name}):\n${context}` }, ...messages]
      })
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      console.error('coach gateway', r.status, JSON.stringify(data).slice(0, 300))
      return send(res, 502, { error: 'The AI did not answer. Please try again.' })
    }
    send(res, 200, { reply: data.choices?.[0]?.message?.content || '', model: MODEL })
  } catch (e) {
    console.error('coach', e)
    send(res, 500, { error: 'The AI did not answer. Please try again.' })
  }
}
