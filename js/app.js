// =============================================================================================
//  SpendSense AI — main app: login screen, navigation, and every page.
//  Pages: AI Coach (chat) · Dashboard · Months · Transactions · How the AI works · Settings
// =============================================================================================
import { CATS, CAT_ICON, METHODS, catColor, icon } from './config.js'
import { trainClassifier, classify, testClassifier } from './ai.js'
import { analyze, monthDetail, monthLong, ymd, MONTHS } from './analysis.js'
import { monthlyChart, dailyChart, donutChart, trendChart, spark, hideTip, short } from './charts.js'
import { auth, loadData, saveData } from './storage.js'
import { exportCSV, exportExcel } from './export.js'
import { sampleRecords } from './sample.js'
import { localPlan } from './planner.js'

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const DEFAULT_SETTINGS = { cur: 'Rs', budget: 45000, catBud: {} }
const newId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const today = () => ymd(new Date())

const S = {
  user: null, mode: null, records: [], settings: { ...DEFAULT_SETTINGS }, model: null, A: null,
  month: null, day: null, q: '', cat: '', shown: 60, saveState: 'saved', draws: [], chat: [], busy: false, guestCount: 0
}
const money = v => `${S.settings.cur} ${Math.round(v || 0).toLocaleString('en-US')}`
const catBubble = (c, size = 18) => `<span class="ti" style="background:color-mix(in srgb, ${catColor(c)} 20%, transparent);color:${catColor(c)}">${icon(CAT_ICON[Math.max(0, CATS.indexOf(c))], size)}</span>`

function toast (msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', innerHTML: icon('check', 18) + esc(msg) })
  $('#toasts').appendChild(t)
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300) }, 2600)
}

// numbers that count up when they appear
function countUp (root) {
  $$('[data-count]', root).forEach(el => {
    const end = +el.dataset.count, isMoney = el.dataset.fmt !== 'n', t0 = performance.now(), dur = 1100
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), v = end * (1 - Math.pow(1 - p, 3))
      el.textContent = isMoney ? money(v) : Math.round(v).toLocaleString('en-US')
      if (p < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
}

// soft light that follows the mouse over glass cards
document.addEventListener('pointermove', e => {
  const c = e.target.closest && e.target.closest('.card')
  if (!c) return
  const r = c.getBoundingClientRect()
  c.style.setProperty('--mx', `${e.clientX - r.left}px`)
  c.style.setProperty('--my', `${e.clientY - r.top}px`)
})
let resizeTimer
let lastW = innerWidth // redraw charts only when the width changes (not when a phone's address bar hides)
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (innerWidth !== lastW) { lastW = innerWidth; S.draws.forEach(f => f()) } }, 150) })

/* ---------- data ---------- */
function refresh () {
  S.model = trainClassifier(S.records)
  S.A = analyze(S.records, S.settings)
}
function persist () {
  saveData(S.mode, { records: S.records, settings: S.settings }, st => { S.saveState = st; renderSaveChip() })
}
// average spend per category per month (last 3 full months, or what exists)
function historyAvg () {
  const A = S.A
  if (!A) return {}
  let months = A.complete.slice(-3).map(m => m.m)
  if (!months.length) months = [A.cur]
  const out = {}
  for (const r of S.records) if (months.includes(r.date.slice(0, 7))) out[r.cat] = (out[r.cat] || 0) + r.amount
  for (const c in out) out[c] = Math.round(out[c] / months.length)
  return out
}

/* =============================================================================================
   LOGIN / SIGN UP
   ============================================================================================= */
function renderAuth (tab = 'login') {
  hideTip()
  $('#app').innerHTML = `
  <div class="auth">
    <section class="auth-copy">
      <div class="brand">${logo()}<span>SpendSense <b>AI</b></span></div>
      <h1>Tell the AI your budget.<br><span class="grad-text">It plans every rupee.</span></h1>
      <p>Say "my budget is 1 lakh this month" and your AI coach splits it across food, rent, transport and more, shows how much you save, and gives you a limit for every day.</p>
      <ul class="feats">
        <li><span class="fi">${icon('chat', 18)}</span>AI Budget Coach: chat in English, Urdu or Roman Urdu</li>
        <li><span class="fi">${icon('trend', 18)}</span>Predicts next month's spending from your history</li>
        <li><span class="fi">${icon('tag', 18)}</span>Sorts every expense into a category automatically</li>
      </ul>
      <div class="stage" aria-hidden="true">
        <div class="float f1"><small>THIS MONTH</small><strong>Rs 38,420</strong><div class="mini-bars">${[40, 62, 48, 75, 58, 88, 70].map((h, i) => `<i style="height:${h}%;animation-delay:${i * 90}ms"></i>`).join('')}</div></div>
        <div class="float f2"><small>AI COACH</small><strong style="font-size:15px">Save Rs 20,000 ✨</strong><div style="margin-top:6px"><span class="ai-pill">${icon('spark', 12)} Plan ready</span></div></div>
        <div class="float f3"><small>NEXT MONTH (AI)</small><strong>≈ Rs 41,200</strong></div>
      </div>
    </section>
    <section class="card auth-panel">
      <h2 id="authTitle">${tab === 'login' ? 'Welcome back' : 'Create your account'}</h2>
      <p class="sub">Your own private dashboard, on any device.</p>
      <div class="tabs" data-on="${tab}" role="tablist"><span class="pill"></span>
        <button type="button" data-tab="login" class="${tab === 'login' ? 'on' : ''}">Log in</button>
        <button type="button" data-tab="signup" class="${tab === 'signup' ? 'on' : ''}">Sign up</button>
      </div>
      <form class="auth-form" id="authForm" novalidate>
        <label class="field" ${tab === 'login' ? 'hidden' : ''}><span>Your name</span><input class="input" name="name" autocomplete="name" placeholder="e.g. Ayesha Khan"></label>
        <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" placeholder="you@example.com" required></label>
        <label class="field"><span>Password</span><input class="input" name="password" type="password" autocomplete="${tab === 'login' ? 'current-password' : 'new-password'}" placeholder="${tab === 'login' ? 'Your password' : 'At least 8 characters'}" required></label>
        <p class="err" id="authErr" role="alert"></p>
        <button class="btn btn-primary" type="submit">${tab === 'login' ? 'Log in' : 'Create account'} ${icon('trend', 16)}</button>
      </form>
      <div class="or">or</div>
      <button class="btn btn-ghost" style="width:100%" id="guestBtn">${icon('user', 16)} Continue as guest</button>
      <p class="secure">${icon('lock', 15)} Passwords are hashed with scrypt and never stored. Guest data stays on this device.</p>
    </section>
  </div>`
  $$('[data-tab]').forEach(b => b.onclick = () => renderAuth(b.dataset.tab))
  $('#guestBtn').onclick = () => { localStorage.setItem('spendsense.mode', 'guest'); start(null) }
  $('#authForm').onsubmit = async e => {
    e.preventDefault()
    const f = new FormData(e.target), btn = e.target.querySelector('button[type=submit]'), err = $('#authErr')
    err.textContent = ''; btn.disabled = true; btn.style.opacity = .7
    try {
      const user = tab === 'login'
        ? await auth.login(f.get('email'), f.get('password'))
        : await auth.signup(f.get('name'), f.get('email'), f.get('password'))
      localStorage.removeItem('spendsense.mode')
      start(user)
    } catch (ex) {
      err.textContent = [404, 405].includes(ex.status) ? 'Accounts work on the live website. You can continue as a guest here.' : ex.message
      btn.disabled = false; btn.style.opacity = 1
    }
  }
}
const logo = () => `<span class="logo"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="url(#lg)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ef0ff"/><stop offset="1" stop-color="#c084fc"/></linearGradient></defs><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg></span>`

/* =============================================================================================
   APP SHELL
   ============================================================================================= */
const PAGES = {
  coach: { title: 'AI Budget Coach', ic: 'chat', render: viewCoach },
  dashboard: { title: 'Dashboard', ic: 'home', render: viewDashboard },
  months: { title: 'Months', ic: 'calendar', render: viewMonths },
  transactions: { title: 'Transactions', ic: 'list', render: viewTransactions },
  how: { title: 'How the AI works', ic: 'spark', render: viewHow },
  settings: { title: 'Settings & export', ic: 'gear', render: viewSettings }
}

async function start (user) {
  S.user = user
  S.mode = user ? 'cloud' : 'guest'
  $('#app').innerHTML = `<div style="min-height:100vh;display:grid;place-items:center"><div class="orb" style="width:70px;height:70px"></div></div>`
  let doc
  try { doc = await loadData(S.mode) } catch { doc = { records: [], settings: null } }
  S.records = Array.isArray(doc.records) ? doc.records : []
  S.settings = { ...DEFAULT_SETTINGS, ...(doc.settings || {}) }
  S.guestCount = 0
  if (S.mode === 'cloud' && !S.records.length) { const g = await loadData('guest'); S.guestCount = (g.records || []).length }
  S.chat = JSON.parse(localStorage.getItem(chatKey()) || '[]')
  refresh()
  renderShell()
  route()
}
const chatKey = () => `spendsense.chat.${S.user ? S.user.email : 'guest'}`

function renderShell () {
  const name = S.user ? S.user.name : 'Guest'
  const nav = key => `<a href="#/${key}" data-nav="${key}">${icon(PAGES[key].ic, 19)}<span>${PAGES[key].title.replace(' & export', '')}</span>${key === 'coach' ? '<span class="badge">AI</span>' : ''}</a>`
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="side">
      <div class="brand">${logo()}<span>SpendSense <b>AI</b></span></div>
      <nav class="nav">
        <div class="nav-label">Assistant</div>${nav('coach')}
        <div class="nav-label">Money</div>${nav('dashboard')}${nav('months')}${nav('transactions')}
        <div class="nav-label">Learn & manage</div>${nav('how')}${nav('settings')}
      </nav>
      <div class="side-foot">
        <div class="user-card"><span class="avatar">${esc(name[0].toUpperCase())}</span><div class="who"><b>${esc(name)}</b><span>${S.user ? esc(S.user.email) : 'Saved on this device'}</span></div>
        <button class="icon-btn" id="logoutBtn" title="${S.user ? 'Log out' : 'Leave guest mode'}" aria-label="Log out">${icon('logout', 17)}</button></div>
      </div>
    </aside>
    <main class="main">
      <header class="top">
        <div><p class="eyebrow" id="hello"></p><h1 id="title"></h1></div>
        <div class="top-actions">
          <span class="save-chip" id="saveChip"></span>
          <a class="icon-btn only-m" href="#/how" aria-label="How the AI works">${icon('spark', 18)}</a>
          <a class="icon-btn only-m" href="#/settings" aria-label="Settings">${icon('gear', 18)}</a>
          <button class="btn btn-primary add-btn" data-add>${icon('plus', 17)} Add expense</button>
        </div>
      </header>
      <section class="view" id="view"></section>
    </main>
    <nav class="bnav" aria-label="Main">
      <a href="#/coach" data-nav="coach">${icon('chat', 21)}Coach</a>
      <a href="#/dashboard" data-nav="dashboard">${icon('home', 21)}Home</a>
      <span class="fab-slot"><button class="fab" data-add aria-label="Add expense">${icon('plus', 26)}</button></span>
      <a href="#/months" data-nav="months">${icon('calendar', 21)}Months</a>
      <a href="#/transactions" data-nav="transactions">${icon('list', 21)}Records</a>
    </nav>
  </div>`
  const h = new Date().getHours()
  $('#hello').textContent = `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${name.split(' ')[0]}`
  $('#logoutBtn').onclick = async () => { if (S.user) await auth.logout(); localStorage.removeItem('spendsense.mode'); location.hash = ''; renderAuth() }
  document.body.addEventListener('click', e => { if (e.target.closest('[data-add]')) openSheet() })
  renderSaveChip()
}

function renderSaveChip () {
  const el = $('#saveChip')
  if (!el) return
  const st = S.mode === 'guest' ? 'guest' : S.saveState
  const label = { guest: 'Guest · this device', saved: 'Saved to cloud', saving: 'Saving…', error: 'Not saved, retrying', expired: 'Log in again' }[st]
  el.className = `save-chip ${st}`
  el.innerHTML = `<i></i><span class="lbl">${label}</span>`
}

function route () {
  hideTip()
  if (!$('#view')) return // shell not drawn yet (still loading)
  const key = (location.hash.slice(2) || 'coach').split('?')[0]
  const page = PAGES[key] || PAGES.coach
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (PAGES[key] ? key : 'coach')))
  $('#title').textContent = page.title
  document.title = `${page.title} · SpendSense AI`
  S.draws = []
  const v = $('#view')
  v.className = 'view'
  page.render(v)
  countUp(v)
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' })
}
addEventListener('hashchange', () => S.mode && route())

// redraws the current page after data changes
function rerender () { refresh(); route() }

function emptyState () {
  return `<div class="card empty"><div class="big-ic">${icon('wallet', 32)}</div><h3>No expenses yet</h3>
    <p>Add your first expense, or load 6 months of example data to see every chart and the AI in action.</p>
    <div class="btns"><button class="btn btn-primary" data-add>${icon('plus', 16)} Add expense</button><button class="btn btn-ghost" data-sample>${icon('spark', 16)} Load example data</button></div></div>`
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-sample]')) { S.records = sampleRecords(); persist(); rerender(); toast('Example data loaded: 6 months of student expenses') }
  if (e.target.closest('[data-import-guest]')) importGuest()
})
async function importGuest () {
  const g = await loadData('guest')
  S.records = (g.records || []).slice()
  if (g.settings) S.settings = { ...S.settings, ...g.settings }
  S.guestCount = 0; persist(); rerender(); toast(`${S.records.length} expenses moved to your account`)
}

/* =============================================================================================
   PAGE 1 — AI BUDGET COACH (chat)
   ============================================================================================= */
const SUGGESTIONS = [
  'My budget is 1 lakh this month. Plan it for me.',
  'Mera budget 50k hai, rent 15k. Kitna bacha sakta hoon?',
  'I want to buy a laptop for 80,000 in 6 months.',
  'Where am I overspending?'
]

function viewCoach (v) {
  const A = S.A, plan = S.settings.plan
  v.innerHTML = `
  <div class="coach">
    <section class="card chat-card" style="--d:0">
      <div class="chat-scroll" id="chatScroll">${S.chat.length ? '' : coachWelcome()}</div>
      <form class="composer" id="composer">
        <input class="input" id="chatIn" autocomplete="off" placeholder="Type your budget, a goal, or a question…" aria-label="Message the AI coach">
        <button class="btn btn-primary send" aria-label="Send">${icon('send', 18)}</button>
      </form>
      <p class="chat-note">${S.mode === 'cloud' ? 'AI answers using a summary of your spending. Without internet the built-in planner answers.' : 'Guest mode uses the built-in planner. Log in for full AI chat.'}</p>
    </section>
    <aside class="coach-side">
      <section class="card" style="--d:1">
        <div class="card-h"><div><h3>Your money snapshot</h3><p>What the coach knows about you</p></div></div>
        ${A ? `<div class="snap">
          <div><small>Spent this month</small><b data-count="${A.spentThisMonth}"></b></div>
          <div><small>Average month</small><b data-count="${A.complete.length ? A.complete.reduce((s, m) => s + m.total, 0) / A.complete.length : A.spentThisMonth}"></b></div>
          <div><small>AI forecast next month</small><b>${A.forecast ? money(A.forecast[1].value) : '—'}</b></div>
          <div><small>Expenses recorded</small><b data-count="${S.records.length}" data-fmt="n"></b></div>
        </div>
        <div class="cat-list" style="margin-top:14px">${A.byCategory.slice(0, 4).map(x => catRow(x.cat, x.total / Math.max(1, A.window.length), A.byCategory[0].total / Math.max(1, A.window.length), '/mo')).join('')}</div>`
        : `<p class="sub">No expenses yet. The coach can still plan from your budget, or <button class="link" data-sample>load example data</button>.</p>`}
      </section>
      ${plan ? `<section class="card" style="--d:2">${activePlanCard(plan)}</section>` : ''}
    </aside>
  </div>`
  const box = $('#chatScroll')
  S.chat.forEach((m, i) => box.insertAdjacentHTML('beforeend', bubble(m, i)))
  box.scrollTop = box.scrollHeight
  bindChat(v)
  $('#composer').onsubmit = e => { e.preventDefault(); const t = $('#chatIn').value.trim(); if (t) sendChat(t) }
  $$('[data-suggest]', v).forEach(b => b.onclick = () => sendChat(b.dataset.suggest))
  $('#chatIn').focus({ preventScroll: true })
}

function coachWelcome () {
  return `<div class="welcome">
    <div class="orb small"></div>
    <h2>Hi! I'm your <span class="grad-text">AI budget coach</span></h2>
    <p>Tell me your monthly budget and what you need. I'll split it across categories, show how much you can save, and give you a spending limit for every day of the week.</p>
    <div class="sugg">${SUGGESTIONS.map(s => `<button class="chip" data-suggest="${esc(s)}">${icon('spark', 14)}${esc(s)}</button>`).join('')}</div>
  </div>`
}

// light markdown: **bold**, bullet lists, line breaks
function md (text) {
  const lines = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n')
  let html = '', inList = false
  for (const l of lines) {
    const li = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/)
    if (li) { if (!inList) { html += '<ul>'; inList = true } html += `<li>${li[1]}</li>`; continue }
    if (inList) { html += '</ul>'; inList = false }
    if (l.trim()) html += `<p>${l.replace(/^#+\s*/, '')}</p>`
  }
  return html + (inList ? '</ul>' : '')
}
function splitPlan (content) {
  const m = content.match(/```plan\s*([\s\S]*?)```/)
  if (!m) return { text: content, plan: null }
  let plan = null
  try { plan = JSON.parse(m[1]) } catch {}
  return { text: content.replace(m[0], '').trim(), plan }
}

function bubble (m, i) {
  if (m.role === 'user') return `<div class="msg me"><div class="b">${esc(m.content)}</div></div>`
  if (m.role === 'error') return `<div class="msg ai"><span class="ai-av">${icon('alert', 16)}</span><div class="b err-b">${esc(m.content)}</div></div>`
  const { text, plan } = splitPlan(m.content)
  return `<div class="msg ai"><span class="ai-av">${icon('spark', 16)}</span><div class="b">${md(text)}${plan ? planCard(plan, i, m.offline) : ''}</div></div>`
}

function planCard (p, i, offline) {
  const allocs = (p.allocations || []).filter(a => CATS.includes(a.category) && a.amount > 0)
  const budget = +p.budget || allocs.reduce((s, a) => s + a.amount, 0) + (+p.savings || 0)
  const savePct = budget ? Math.round((+p.savings || 0) / budget * 100) : 0
  const splitBar = [...allocs.map(a => ({ c: catColor(a.category), w: a.amount, t: `${a.category}: ${money(a.amount)}` })), { c: '#34d399', w: +p.savings || 0, t: `Savings: ${money(p.savings)}` }]
    .map(x => `<i style="flex:${x.w};background:${x.c}" title="${esc(x.t)}"></i>`).join('')
  return `<div class="plan" style="--d:0">
    <div class="plan-head">
      <div><span class="ai-pill">${icon('spark', 12)} ${offline ? 'Built-in planner' : 'AI plan'}</span><h4>${esc(p.title || 'Your budget plan')}</h4><p>Budget ${money(budget)}</p></div>
      <div class="plan-save"><small>You save</small><b>${money(p.savings)}</b><span>${savePct}% of budget</span></div>
    </div>
    <div class="split">${splitBar}</div>
    <div class="alloc">${allocs.map((a, k) => `<div class="al" style="--k:${k}">${catBubble(a.category, 16)}<div class="an"><b>${esc(a.category)}</b>${a.note ? `<span>${esc(a.note)}</span>` : ''}</div><div class="av"><b>${money(a.amount)}</b><span>${budget ? Math.round(a.amount / budget * 100) : 0}%</span></div></div>`).join('')}
      <div class="al save-row">${'<span class="ti" style="background:rgba(52,211,153,.18);color:#34d399">' + icon('piggy', 16) + '</span>'}<div class="an"><b>Savings</b><span>Put this aside first</span></div><div class="av"><b>${money(p.savings)}</b><span>${savePct}%</span></div></div>
    </div>
    ${Array.isArray(p.week) && p.week.length ? `<h5>Your 7-day spending plan</h5><div class="week">${p.week.slice(0, 7).map((d, k) => `<div class="wd" style="--k:${k}"><small>${esc(d.day)}</small><b>${short(+d.limit || 0)}</b><span>${esc(d.tip || '')}</span></div>`).join('')}</div>` : ''}
    ${p.goal && p.goal.amount ? `<div class="goal">${icon('target', 20)}<div><b>${esc(p.goal.name)}: ${money(p.goal.amount)}</b><span>Save ${money(p.goal.perMonth)} a month → ready in <b>${p.goal.months} month${p.goal.months > 1 ? 's' : ''}</b></span></div></div>` : ''}
    ${Array.isArray(p.tips) && p.tips.length ? `<ul class="ptips">${p.tips.slice(0, 4).map(t => `<li>${icon('bulb', 15)}${esc(t)}</li>`).join('')}</ul>` : ''}
    <div class="plan-actions"><button class="btn btn-primary btn-sm" data-apply="${i}">${icon('check', 15)} Apply this plan</button><span class="sub">Sets your monthly budget and category limits</span></div>
  </div>`
}

function activePlanCard (p) {
  const day = (new Date().getDay() + 6) % 7 // Monday = 0
  const limit = p.week && p.week[day] ? +p.week[day].limit : 0
  const flex = ['Food', 'Transport', 'Entertainment', 'Shopping']
  const spentToday = S.records.filter(r => r.date === today() && flex.includes(r.cat)).reduce((s, r) => s + r.amount, 0)
  const pct = limit ? Math.min(100, spentToday / limit * 100) : 0
  const tone = pct >= 100 ? 'var(--bad)' : pct > 80 ? 'var(--warn)' : 'var(--good)'
  return `<div class="card-h"><div><h3>Your active plan</h3><p>${esc(p.title || '')}</p></div><span class="ai-pill">${icon('spark', 12)} AI</span></div>
    <div class="today-limit"><div><small>Today's limit (${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day]})</small><b>${money(limit)}</b></div><div style="text-align:right"><small>Spent today</small><b style="color:${tone}">${money(spentToday)}</b></div></div>
    <div class="meter" style="height:8px"><i style="width:${pct}%;background:${tone}"></i></div>
    <p class="sub" style="margin-top:10px">${limit ? (spentToday > limit ? `Over today's limit by ${money(spentToday - limit)}. Tomorrow, go lighter.` : `${money(limit - spentToday)} left for today. ${esc(p.week[day].tip || '')}`) : 'No daily limit set.'}</p>
    <div class="snap" style="margin-top:12px"><div><small>Savings target</small><b style="color:var(--good)">${money(p.savings)}</b></div><div><small>Spending budget</small><b>${money((+p.budget || 0) - (+p.savings || 0))}</b></div></div>`
}

function bindChat (root) {
  $$('[data-apply]', root).forEach(b => b.onclick = () => {
    const m = S.chat[+b.dataset.apply]
    const { plan } = splitPlan(m.content)
    if (!plan) return
    const allocs = (plan.allocations || []).filter(a => CATS.includes(a.category))
    S.settings.budget = Math.max(0, (+plan.budget || 0) - (+plan.savings || 0)) || allocs.reduce((s, a) => s + a.amount, 0)
    S.settings.catBud = Object.fromEntries(allocs.map(a => [a.category, Math.round(a.amount)]))
    S.settings.plan = { ...plan, appliedAt: today() }
    persist(); refresh(); toast('Plan applied. Your budgets are updated.')
    route()
  })
}

function coachContext () {
  const A = S.A
  return {
    currency: S.settings.cur, today: today(), monthlyBudget: S.settings.budget,
    expensesRecorded: S.records.length,
    thisMonth: A ? { spent: Math.round(A.spentThisMonth), dayOfMonth: A.dayOfMonth, daysInMonth: A.daysInMonth, onPaceFor: Math.round(A.monthEndPace) } : null,
    lastMonths: A ? A.complete.slice(-6).map(m => ({ month: monthLong(m.m), total: Math.round(m.total) })) : [],
    averagePerMonthByCategory: historyAvg(),
    aiForecastNextMonth: A && A.forecast ? Math.round(A.forecast[1].value) : null,
    unusualExpenses: A ? A.anomalies.slice(0, 3).map(a => ({ date: a.date, what: a.desc, amount: a.amount, category: a.cat, usual: Math.round(a.normal) })) : [],
    activePlan: S.settings.plan ? { budget: S.settings.plan.budget, savings: S.settings.plan.savings } : null
  }
}

async function sendChat (text) {
  if (S.busy) return
  S.busy = true
  const box = $('#chatScroll')
  if (!S.chat.length) box.innerHTML = ''
  S.chat.push({ role: 'user', content: text })
  box.insertAdjacentHTML('beforeend', bubble(S.chat.at(-1)))
  box.insertAdjacentHTML('beforeend', `<div class="msg ai" id="typing"><span class="ai-av">${icon('spark', 16)}</span><div class="b typing"><i></i><i></i><i></i><span>Thinking about your budget…</span></div></div>`)
  box.scrollTop = box.scrollHeight
  $('#chatIn').value = ''
  let reply = null
  // the free AI allows one answer at a time, so a reply can take up to a minute when it is busy
  const slow = setTimeout(() => { const t = $('#typing span'); if (t) t.textContent = 'The free AI is busy. Waiting for a turn, this can take up to a minute…' }, 9000)
  if (S.mode === 'cloud') {
    try {
      const res = await fetch('/api/coach', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: S.chat.filter(m => m.role !== 'error').map(m => ({ role: m.role, content: m.content })), context: coachContext() }) })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.reply) reply = { role: 'assistant', content: data.reply }
      else if (res.status === 429 || res.status === 400) reply = { role: 'error', content: data.error }
    } catch {}
  }
  clearTimeout(slow)
  if (!reply) reply = offlineReply(text)
  $('#typing')?.remove()
  S.chat.push(reply)
  S.chat = S.chat.slice(-30)
  localStorage.setItem(chatKey(), JSON.stringify(S.chat))
  const i = S.chat.length - 1
  box.insertAdjacentHTML('beforeend', bubble(reply, i))
  bindChat(box)
  box.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' })
  S.busy = false
}

// built-in coach: used in guest mode or when the AI service cannot be reached
function offlineReply (text) {
  const plan = localPlan(text, historyAvg())
  if (plan) {
    const intro = `Here is a plan for **${money(plan.budget)}**. You can save **${money(plan.savings)}** (${Math.round(plan.savings / plan.budget * 100)}%) and still cover your needs. The daily limits below cover food, transport and fun.`
    return { role: 'assistant', offline: true, content: `${intro}\n\`\`\`plan\n${JSON.stringify(plan)}\n\`\`\`` }
  }
  const A = S.A
  if (A && /overspend|zyada|kahan|where|most|sab se/i.test(text) && A.byCategory.length) {
    const top = A.byCategory[0], share = Math.round(top.total / A.byCategory.reduce((s, x) => s + x.total, 0) * 100)
    return { role: 'assistant', offline: true, content: `Your biggest spending is **${top.cat}**: ${share}% of the last ${A.window.length} months (${money(top.total / A.window.length)} a month).\n- Cutting it by 15% saves about ${money(top.total / A.window.length * 0.15)} a month.\n${A.anomalies.length ? `- I also found ${A.anomalies.length} unusual expense(s), the biggest was "${A.anomalies[0].desc}" for ${money(A.anomalies[0].amount)}.` : ''}\nTell me your monthly budget and I will make a full plan.` }
  }
  return { role: 'assistant', offline: true, content: 'Tell me your monthly budget, for example **"My budget is 1 lakh this month"** or **"budget 50k, rent 15k"**, and I will split it across categories, show your savings and give you a limit for each day.' }
}

/* =============================================================================================
   PAGE 2 — DASHBOARD
   ============================================================================================= */
function catRow (c, value, max, suffix = '') {
  return `<div class="cat-row">${catBubble(c, 16).replace('class="ti"', 'class="ci"')}<div><div class="cn"><b>${c}</b><span>${money(value)}${suffix}</span></div><div class="meter"><i style="width:${max ? value / max * 100 : 0}%;background:${catColor(c)}"></i></div></div><span></span></div>`
}

function insights (A) {
  const out = [], total3 = A.byCategory.reduce((s, x) => s + x.total, 0)
  if (A.byCategory[0]) out.push({ tone: 'info', ic: 'tag', t: `${A.byCategory[0].cat} is your biggest cost`, s: `${Math.round(A.byCategory[0].total / total3 * 100)}% of everything you spent in the last ${A.window.length} months.` })
  const wk = A.weekday, wkend = (wk[0].avg + wk[6].avg) / 2, wkday = wk.slice(1, 6).reduce((s, d) => s + d.avg, 0) / 5
  if (wkday > 0 && wkend > wkday * 1.2) out.push({ tone: 'warn', ic: 'calendar', t: `Weekends cost ${(wkend / wkday).toFixed(1)}× more`, s: `About ${money(wkend)} a day on Sat/Sun vs ${money(wkday)} on weekdays.` })
  if (A.forecast && A.complete.length) {
    const last = A.complete.at(-1).total, next = A.forecast[1].value, ch = (next - last) / (last || 1) * 100
    out.push({ tone: 'ai', ic: 'trend', t: `AI expects ${money(next)} next month`, s: `${ch >= 0 ? 'Up' : 'Down'} ${Math.abs(ch).toFixed(0)}% from ${MONTHS[+A.complete.at(-1).m.slice(5) - 1]}. Likely between ${money(A.forecast[1].low)} and ${money(A.forecast[1].high)}.` })
  }
  if (S.settings.budget) {
    const over = A.monthEndPace - S.settings.budget
    out.push(over > 0 ? { tone: 'bad', ic: 'alert', t: `On track to pass your budget by ${money(over)}`, s: 'Ask the AI coach for a plan to get back under it.' } : { tone: 'good', ic: 'check', t: `On track to stay ${money(-over)} under budget`, s: 'Keep this pace until the end of the month.' })
  }
  if (A.anomalies.length) out.push({ tone: 'warn', ic: 'search', t: `${A.anomalies.length} unusual expense${A.anomalies.length > 1 ? 's' : ''} found`, s: `Biggest: "${A.anomalies[0].desc}" for ${money(A.anomalies[0].amount)}, normal is about ${money(A.anomalies[0].normal)}.` })
  return out
}

function viewDashboard (v) {
  const A = S.A
  if (!A) { v.innerHTML = guestBanner() + emptyState(); return }
  const budget = S.settings.budget, pct = budget ? A.spentThisMonth / budget : 0
  const d = monthDetail(S.records, A.cur)
  const lastFull = A.complete.at(-1)
  const ringC = 2 * Math.PI * 50, ringColor = pct >= 1 ? '#fb7185' : pct > 0.8 ? '#fbbf24' : '#5ef0ff'
  const prevAvg = lastFull ? lastFull.total / new Date(+lastFull.m.slice(0, 4), +lastFull.m.slice(5), 0).getDate() : 0
  const topThis = A.thisMonthByCategory[0]
  v.innerHTML = `${guestBanner()}
  <div class="g-hero">
    <section class="card hero" style="--d:0">
      <div class="hero-row">
        <div><p class="eyebrow">Spent in ${monthLong(A.cur)}</p><div class="big num"><span data-count="${A.spentThisMonth}"></span></div>
          <p>${budget ? (A.spentThisMonth <= budget ? `${money(budget - A.spentThisMonth)} left of your ${money(budget)} budget` : `Over budget by ${money(A.spentThisMonth - budget)}`) : 'Set a monthly budget in Settings'}</p></div>
        ${budget ? `<div class="ring"><svg width="118" height="118"><circle class="trk" cx="59" cy="59" r="50" fill="none" stroke-width="10"/><circle class="val" id="ringVal" cx="59" cy="59" r="50" fill="none" stroke="${ringColor}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${ringC}" stroke-dashoffset="${ringC}"/></svg><div class="lbl"><b>${Math.round(pct * 100)}%</b><span>of budget</span></div></div>` : ''}
      </div>
      ${spark(d.days.filter(x => !x.future).reduce((acc, x) => [...acc, (acc.at(-1) || 0) + x.total], []))}
      <div class="hero-chips"><span class="hchip">${icon('gauge', 14)} On pace for ${money(A.monthEndPace)}</span>${A.forecast ? `<span class="hchip">${icon('spark', 14)} AI: ${money(A.forecast[1].value)} next month</span>` : ''}<span class="hchip">${icon('calendar', 14)} Day ${A.dayOfMonth} of ${A.daysInMonth}</span></div>
    </section>
    <section class="card" style="--d:1">
      ${S.settings.plan ? activePlanCard(S.settings.plan) : `<div class="card-h"><div><h3>Let the AI plan your month</h3><p>Tell it your budget, get a full plan</p></div><span class="ai-pill">${icon('spark', 12)} New</span></div>
        <div class="welcome mini"><div class="orb small"></div><p>"My budget is 1 lakh this month" → a split for every category, your savings, and a limit for each day.</p><a class="btn btn-primary" href="#/coach">${icon('chat', 16)} Open AI Coach</a></div>`}
    </section>
  </div>
  <div class="g-kpi">
    ${kpi(2, 'ic-blue', 'wallet', 'Average per day', `<span data-count="${A.spentThisMonth / A.dayOfMonth}"></span>`, lastFull ? `${money(prevAvg)}/day last month` : 'this month', lastFull ? delta(A.spentThisMonth / A.dayOfMonth, prevAvg) : '')}
    ${kpi(3, 'ic-cyan', 'list', 'Expenses this month', `<span data-count="${d.count}" data-fmt="n"></span>`, `${d.spendDays} days with spending`)}
    ${kpi(4, 'ic-pink', 'tag', 'Top category', topThis ? esc(topThis.cat) : '—', topThis ? `${money(topThis.total)} · ${Math.round(topThis.total / (A.spentThisMonth || 1) * 100)}% of month` : '')}
    ${kpi(5, 'ic-violet', 'spark', 'AI forecast · next month', A.forecast ? `<span data-count="${A.forecast[1].value}"></span>` : '—', A.forecast ? `${money(A.forecast[1].low)} – ${money(A.forecast[1].high)}` : 'Needs 3 full months of data')}
  </div>
  <div class="g-2">
    <section class="card" style="--d:6">
      <div class="card-h"><div><h3>Month by month</h3><p>Click a month to see every day in it</p></div>
        <div class="legend-key"><span><i class="key-bar"></i>Spent</span><span><i class="key-bar key-ai"></i>AI forecast</span></div></div>
      <div class="chart" id="cMonthly"></div>
    </section>
    <section class="card" style="--d:7">
      <div class="card-h"><div><h3>Where it goes</h3><p>Last ${A.window.length} months by category</p></div></div>
      <div class="donut-wrap"><div id="cDonut"></div><div class="cat-list">${A.byCategory.slice(0, 5).map(x => catRow(x.cat, x.total, A.byCategory[0].total)).join('')}</div></div>
    </section>
  </div>
  <div class="g-2e">
    <section class="card" style="--d:8">
      <div class="card-h"><div><h3>AI insights</h3><p>What your numbers say, in plain words</p></div><span class="ai-pill">${icon('spark', 12)} Auto</span></div>
      <div class="insights">${insights(A).map(x => `<div class="ins tone-${x.tone}"><span class="ii">${icon(x.ic, 17)}</span><div><b>${esc(x.t)}</b><span>${esc(x.s)}</span></div></div>`).join('')}</div>
    </section>
    <section class="card" style="--d:9">
      <div class="card-h"><div><h3>Category budgets</h3><p>${monthLong(A.cur)} so far</p></div><a class="btn btn-ghost btn-sm" href="#/settings">Edit</a></div>
      <div class="cat-list">${A.thisMonthByCategory.slice(0, 7).map(x => budgetRow(x)).join('') || '<p class="sub">Nothing spent this month yet.</p>'}</div>
    </section>
  </div>
  <section class="card" style="--d:10">
    <div class="card-h"><div><h3>Recent expenses</h3><p>Your last 6</p></div><a class="btn btn-ghost btn-sm" href="#/transactions">See all</a></div>
    ${txList([...S.records].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6))}
  </section>`
  const ring = $('#ringVal')
  if (ring) requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = ringC * (1 - Math.min(1, pct)) }))
  const drawM = () => monthlyChart($('#cMonthly'), { months: A.months, cur: A.cur, forecast: A.forecast, selected: A.cur, fmt: money, onSelect: k => { S.month = k; S.day = null; location.hash = '#/months' } })
  const drawD = () => donutChart($('#cDonut'), { items: A.byCategory, fmt: money, label: `${A.window.length} months` })
  drawM(); drawD(); S.draws.push(drawM)
  bindTx(v)
}
const kpi = (d, cls, ic, label, val, sub, extra = '') => `<section class="card kpi" style="--d:${d}"><div class="k-top"><span class="k-ic ${cls}">${icon(ic, 18)}</span>${extra}</div><div class="k-val num">${val}</div><div class="k-lab">${label}</div><div class="k-sub">${sub}</div></section>`
const delta = (now, before) => { if (!before) return ''; const ch = (now - before) / before * 100; return `<span class="delta ${ch > 0 ? 'up' : 'down'}">${ch > 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(0)}%</span>` }
function budgetRow (x) {
  const pct = x.budget ? x.total / x.budget : 0, tone = !x.budget ? catColor(x.cat) : pct >= 1 ? 'var(--bad)' : pct > 0.8 ? 'var(--warn)' : 'var(--good)'
  return `<div class="cat-row">${catBubble(x.cat, 16).replace('class="ti"', 'class="ci"')}<div><div class="cn"><b>${x.cat}</b><span>${money(x.total)}${x.budget ? ` / ${money(x.budget)}` : ''}</span></div><div class="meter"><i style="width:${x.budget ? Math.min(100, pct * 100) : 100}%;background:${tone};${x.budget ? '' : 'opacity:.35'}"></i></div></div><span></span></div>`
}
const guestBanner = () => S.guestCount ? `<section class="card" style="--d:0;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div><b>${S.guestCount} expenses are saved on this device</b><p class="sub">Move them into your account so you can see them anywhere.</p></div><button class="btn btn-primary btn-sm" data-import-guest>${icon('cloud', 15)} Move to my account</button></section>` : ''

/* =============================================================================================
   PAGE 3 — MONTHS (each month on its own, with a bar for every date)
   ============================================================================================= */
function viewMonths (v) {
  const A = S.A
  if (!A) { v.innerHTML = emptyState(); return }
  const list = A.months.filter(m => m.m <= A.cur || m.total > 0)
  if (!S.month || !list.find(m => m.m === S.month)) S.month = A.cur
  const d = monthDetail(S.records, S.month)
  const ch = d.prevTotal ? (d.total - d.prevTotal) / d.prevTotal * 100 : null
  const dayList = S.day ? d.list.filter(r => r.date === S.day) : d.list
  v.innerHTML = `
  <div class="month-bar">
    <button class="icon-btn" data-step="-1" aria-label="Previous month">‹</button>
    <div class="month-chips" id="mchips">${list.map(m => `<button class="mchip${m.m === S.month ? ' on' : ''}" data-m="${m.m}"><small>${m.m.slice(0, 4)}</small><b>${MONTHS[+m.m.slice(5) - 1]}</b><span>${short(m.total)}</span></button>`).join('')}</div>
    <button class="icon-btn" data-step="1" aria-label="Next month">›</button>
  </div>
  <div class="g-kpi">
    ${kpi(0, 'ic-blue', 'wallet', `Total · ${monthLong(S.month)}`, `<span data-count="${d.total}"></span>`, ch === null ? 'first month' : `vs ${money(d.prevTotal)} the month before`, ch === null ? '' : delta(d.total, d.prevTotal))}
    ${kpi(1, 'ic-cyan', 'gauge', 'Average per day', `<span data-count="${d.avgPerDay}"></span>`, S.month === A.cur ? `over ${A.dayOfMonth} days so far` : `over ${d.days.length} days`)}
    ${kpi(2, 'ic-pink', 'alert', 'Biggest day', d.biggest.total ? money(d.biggest.total) : '—', d.biggest.total ? new Date(d.biggest.date + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) : '')}
    ${kpi(3, 'ic-green', 'list', 'Expenses', `<span data-count="${d.count}" data-fmt="n"></span>`, `${d.spendDays} of ${d.days.length} days had spending`)}
  </div>
  <section class="card" style="--d:4">
    <div class="card-h"><div><h3>Every day of ${monthLong(S.month)}</h3><p>Each bar is one date, coloured by category. Click a bar to see that day.</p></div>
      ${S.day ? `<button class="btn btn-ghost btn-sm" data-clearday>${icon('x', 14)} Show whole month</button>` : ''}</div>
    <div class="chart" id="cDaily"></div>
    <div class="legend">${d.byCat.map(x => `<span><i class="dot" style="background:${catColor(x.cat)}"></i>${x.cat}</span>`).join('')}</div>
  </section>
  <div class="g-2">
    <section class="card" style="--d:5">
      <div class="card-h"><div><h3>${S.day ? new Date(S.day + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : 'All expenses this month'}</h3><p>${dayList.length} expense${dayList.length === 1 ? '' : 's'} · ${money(dayList.reduce((s, r) => s + r.amount, 0))}</p></div></div>
      ${dayList.length ? txList([...dayList].sort((a, b) => b.date.localeCompare(a.date)).slice(0, S.day ? 99 : 40)) : '<p class="sub">No expenses.</p>'}
    </section>
    <section class="card" style="--d:6">
      <div class="card-h"><div><h3>Categories</h3><p>${monthLong(S.month)}</p></div></div>
      <div class="donut-wrap" style="grid-template-columns:1fr;justify-items:center"><div id="cMDonut"></div><div class="cat-list" style="width:100%">${d.byCat.map(x => catRow(x.cat, x.total, d.byCat[0].total)).join('') || '<p class="sub">Nothing spent.</p>'}</div></div>
    </section>
  </div>`
  const draw = () => dailyChart($('#cDaily'), { detail: d, fmt: money, activeDay: S.day, onDay: date => { S.day = S.day === date ? null : date; route() } })
  draw(); S.draws.push(draw)
  if (d.byCat.length) donutChart($('#cMDonut'), { items: d.byCat, fmt: money, label: MONTHS[+S.month.slice(5) - 1] })
  const sel = $('.mchip.on'); if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' })
  $$('[data-m]', v).forEach(b => b.onclick = () => { S.month = b.dataset.m; S.day = null; route() })
  $$('[data-step]', v).forEach(b => b.onclick = () => { const i = list.findIndex(m => m.m === S.month) + +b.dataset.step; if (list[i]) { S.month = list[i].m; S.day = null; route() } })
  const cd = $('[data-clearday]', v); if (cd) cd.onclick = () => { S.day = null; route() }
  bindTx(v)
}

/* =============================================================================================
   PAGE 4 — TRANSACTIONS
   ============================================================================================= */
function txList (list) {
  const flagged = new Set((S.A ? S.A.anomalies : []).map(a => a.id))
  const groups = {}
  for (const r of list) (groups[r.date] ||= []).push(r)
  let k = 0
  return Object.keys(groups).sort().reverse().map(date => {
    const items = groups[date], dt = new Date(date + 'T00:00')
    const label = date === today() ? 'Today' : dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: dt.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })
    return `<div class="day-group"><div class="day-head"><span>${label}</span><span>${money(items.reduce((s, r) => s + r.amount, 0))}</span></div>
      ${items.map(r => `<button class="tx" data-edit="${r.id}" style="--k:${Math.min(k++, 20)}">${catBubble(r.cat)}<span class="tn"><b>${esc(r.desc || r.cat)}</b><span>${esc(r.cat)} · ${esc(r.method || 'Cash')}</span></span><span><span class="ta">${money(r.amount)}</span>${flagged.has(r.id) ? '<span class="flag">⚠ unusual</span>' : ''}</span></button>`).join('')}</div>`
  }).join('')
}
function bindTx (root) {
  $$('[data-edit]', root).forEach(b => b.onclick = () => openSheet(S.records.find(r => r.id === b.dataset.edit)))
}

function viewTransactions (v) {
  if (!S.records.length) { v.innerHTML = emptyState(); return }
  const q = S.q.toLowerCase()
  const list = S.records.filter(r => (!S.cat || r.cat === S.cat) && (!q || `${r.desc} ${r.cat} ${r.method} ${r.amount}`.toLowerCase().includes(q))).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  v.innerHTML = `
  <section class="card" style="--d:0">
    <div class="filters">
      <label class="search">${icon('search', 18)}<input class="input" id="q" placeholder="Search expenses…" value="${esc(S.q)}"></label>
      <button class="btn btn-ghost" data-export-csv>${icon('download', 16)} CSV</button>
      <button class="btn btn-primary" data-export-xlsx>${icon('file', 16)} Excel report</button>
    </div>
    <div class="chips" style="margin-top:14px"><button class="chip${S.cat ? '' : ' on'}" data-cat="">All</button>${CATS.map(c => `<button class="chip${S.cat === c ? ' on' : ''}" data-cat="${c}"><i class="dot" style="background:${catColor(c)};margin:0"></i>${c}</button>`).join('')}</div>
  </section>
  <section class="card" style="--d:1">
    <div class="card-h"><div><h3>${list.length} expense${list.length === 1 ? '' : 's'}</h3><p>Total ${money(list.reduce((s, r) => s + r.amount, 0))}</p></div></div>
    ${list.length ? txList(list.slice(0, S.shown)) : '<p class="sub">Nothing matches.</p>'}
    ${list.length > S.shown ? `<div style="text-align:center;margin-top:14px"><button class="btn btn-ghost" id="more">Show more (${list.length - S.shown} left)</button></div>` : ''}
  </section>`
  const qi = $('#q')
  qi.oninput = () => { S.q = qi.value; S.shown = 60; const pos = qi.selectionStart; route(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos) }
  $$('[data-cat]', v).forEach(b => b.onclick = () => { S.cat = b.dataset.cat; S.shown = 60; route() })
  const m = $('#more'); if (m) m.onclick = () => { S.shown += 60; route() }
  bindTx(v)
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-export-csv]')) { exportCSV(S.records); toast('CSV downloaded') }
  const x = e.target.closest('[data-export-xlsx]')
  if (x) {
    x.disabled = true
    try { await exportExcel(S.records, { name: S.user ? S.user.name : 'Guest', currency: S.settings.cur }); toast('Excel report downloaded') } catch (err) { alert(err.message) }
    x.disabled = false
  }
})

/* =============================================================================================
   PAGE 5 — HOW THE AI WORKS (plain words)
   ============================================================================================= */
function viewHow (v) {
  const A = S.A
  const test = S.records.length ? testClassifier(S.model, S.records) : null
  const ys = A ? A.complete.map(m => m.total) : []
  v.innerHTML = `
  <section class="card ai-hero" style="--d:0">
    <div><span class="ai-pill">${icon('spark', 12)} Explained simply</span>
      <h2>SpendSense has 4 AI helpers</h2>
      <p>One chats with you and plans your budget. Three small models run right inside your browser: one sorts your expenses, one predicts next month, and one spots strange spending. Here is what each one does, in plain words.</p></div>
    <div class="orb"></div>
  </section>
  <div class="steps">
    <section class="card step" style="--d:1">
      <div><div class="step-n"><b class="ic-violet">1</b><span class="eyebrow">AI Budget Coach</span></div>
        <h3>You tell it your budget. It makes a plan.</h3>
        <p>The coach is a large language model (Claude). We send it your question plus a short summary of your spending: monthly totals and category averages, never your password.</p>
        <ul class="plain"><li><span class="n">1</span>You write: "My budget is 1 lakh this month."</li><li><span class="n">2</span>It looks at what you usually spend on each category.</li><li><span class="n">3</span>It splits the budget, keeps some for savings, and gives a limit for each day.</li><li><span class="n">4</span>You press "Apply" and the app tracks you against that plan.</li></ul></div>
      <div class="try"><label>Try it</label><div style="display:grid;gap:8px;margin-top:10px">${SUGGESTIONS.slice(0, 3).map(s => `<a class="chip" style="height:auto;padding:9px 13px;white-space:normal" href="#/coach" data-go-suggest="${esc(s)}">${icon('chat', 14)}${esc(s)}</a>`).join('')}</div></div>
    </section>
    <section class="card step" style="--d:2">
      <div><div class="step-n"><b class="ic-blue">2</b><span class="eyebrow">Auto category · Naive Bayes</span></div>
        <h3>It learns which words belong to which category.</h3>
        <p>Every time you save "careem to uni" as Transport, it remembers that "careem" means Transport. When you type a new expense, it checks each word and picks the category those words were seen in most.</p>
        ${test && test.tested ? `<div class="big-stat"><b>${Math.round(test.accuracy * 100)}%</b><span>correct when we hid each of your ${test.tested} expenses and asked it to guess</span></div>` : '<p class="sub">Add a few expenses to see how accurate it is.</p>'}</div>
      <div class="try"><label for="tryIn">Type an expense and watch it guess</label>
        <input class="input" id="tryIn" style="margin-top:8px" placeholder="e.g. biryani with friends" value="careem to university">
        <div class="prob" id="prob"></div></div>
    </section>
    <section class="card step" style="--d:3">
      <div><div class="step-n"><b class="ic-cyan">3</b><span class="eyebrow">Forecast · Linear regression</span></div>
        <h3>It draws the best straight line through your months.</h3>
        <p>Each month's total becomes a dot. The model draws the one straight line that passes closest to all the dots, then follows it one month forward. That is the forecast. The purple area is the range it will probably fall in.</p>
        ${A && A.forecast ? `<div class="score"><div><small>Next month</small><b>${money(A.forecast[1].value)}</b></div><div><small>Usually off by</small><b>${A.backtest.mape !== null ? Math.round(A.backtest.mape * 100) + '%' : '—'}</b></div><div><small>Trend per month</small><b>${A.model.b >= 0 ? '+' : '−'}${money(Math.abs(A.model.b))}</b></div></div>` : '<p class="sub">Needs at least 3 complete months of expenses.</p>'}</div>
      <div>${A && A.forecast ? `<div class="chart" id="cTrend"></div><div class="legend-key" style="margin-top:8px"><span><i class="key-bar"></i>Your months</span><span><i class="key-line"></i>AI line</span><span><i class="key-bar key-ai"></i>Forecast range</span></div>` : ''}</div>
    </section>
    <section class="card step" style="--d:4">
      <div><div class="step-n"><b class="ic-pink">4</b><span class="eyebrow">Unusual spending · Robust z-score</span></div>
        <h3>It knows your "normal" and flags what is far from it.</h3>
        <p>For each category it finds your typical amount (the middle value) and how much your amounts usually vary. If one expense is many times further away than usual, it is marked as unusual so you can check it.</p></div>
      <div>${A && A.anomalies.length ? `<div class="cat-list">${A.anomalies.slice(0, 5).map(a => `<div class="ins tone-warn"><span class="ii">${icon('alert', 16)}</span><div><b>${esc(a.desc)} · ${money(a.amount)}</b><span>${esc(a.cat)} on ${a.date}. Normal is about ${money(a.normal)}.</span></div></div>`).join('')}</div>` : '<p class="sub">Nothing unusual found yet. Good job!</p>'}</div>
    </section>
  </div>
  <details class="card maths" style="--d:5">
    <summary>Show the maths (for teachers)</summary>
    <h4>Naive Bayes with Laplace smoothing</h4><p>Pick the category c with the highest probability given the words w.</p>
    <div class="formula">P(c | w₁…wₙ) ∝ P(c) · Π P(wᵢ | c)
P(w | c) = (count(w, c) + 1) / (words in c + vocabulary size)
Accuracy: leave-one-out over all saved expenses${test ? ` → ${(test.accuracy * 100).toFixed(1)}% on ${test.tested}` : ''}</div>
    <h4>Ordinary least squares regression</h4><p>Month index x = 0, 1, 2…, total spent y.</p>
    <div class="formula">ŷ = a + b·x
b = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)²      a = ȳ − b·x̄
R² = 1 − SSE/SST${A && A.model ? `  → a = ${A.model.a.toFixed(0)}, b = ${A.model.b.toFixed(0)}, R² = ${A.model.r2.toFixed(2)}` : ''}
95% range = ŷ ± 1.96 · SE      Backtest: walk-forward MAPE${A && A.backtest && A.backtest.mape !== null ? ` = ${(A.backtest.mape * 100).toFixed(1)}%` : ''}</div>
    <h4>Robust z-score (median and MAD)</h4>
    <div class="formula">MAD = median(|xᵢ − median(x)|)
z = 0.6745 · (x − median) / MAD        unusual if z > 3.5</div>
    <h4>AI coach</h4><p>Claude (via Vercel AI Gateway) receives the question and a JSON summary of the spending, and returns text plus a structured plan (JSON) that the app draws as cards. Without internet the built-in rule planner makes the same kind of plan.</p>
  </details>`
  const tryIn = $('#tryIn'), prob = $('#prob')
  const guess = () => {
    const g = classify(S.model, tryIn.value)
    prob.innerHTML = g ? g.slice(0, 4).map(x => `<div class="prob-row"><span><i class="dot" style="background:${catColor(x.cat)}"></i>${x.cat}</span><span class="pb"><i style="width:${(x.p * 100).toFixed(1)}%;background:${catColor(x.cat)}"></i></span><b>${Math.round(x.p * 100)}%</b></div>`).join('') : '<p class="sub">I don\'t know these words yet.</p>'
  }
  tryIn.oninput = guess; guess()
  $$('[data-go-suggest]', v).forEach(a => a.onclick = e => { e.preventDefault(); location.hash = '#/coach'; setTimeout(() => sendChat(a.dataset.goSuggest), 50) })
  if (A && A.forecast) { const draw = () => trendChart($('#cTrend'), { keys: A.complete.map(m => m.m), ys, model: A.model, forecast: A.forecast, fmt: money }); draw(); S.draws.push(draw) }
}

/* =============================================================================================
   PAGE 6 — SETTINGS & EXPORT
   ============================================================================================= */
function viewSettings (v) {
  const st = S.settings
  v.innerHTML = `
  <div class="g-2e">
    <section class="card" style="--d:0">
      <div class="card-h"><div><h3>Account</h3><p>${S.user ? 'Your data is saved privately in the cloud' : 'Guest mode: data stays in this browser'}</p></div></div>
      <div class="user-card"><span class="avatar">${esc((S.user ? S.user.name : 'G')[0].toUpperCase())}</span><div class="who"><b>${esc(S.user ? S.user.name : 'Guest')}</b><span>${S.user ? esc(S.user.email) : 'Create an account to use it on any device'}</span></div></div>
      <div class="row2" style="margin-top:16px">
        <label class="field"><span>Currency</span><select class="input" id="sCur">${['Rs', 'PKR', '$', '€', '£', '₹', 'AED', 'SAR'].map(c => `<option${c === st.cur ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Monthly spending budget</span><input class="input" id="sBud" type="number" min="0" step="500" value="${st.budget || ''}"></label>
      </div>
      ${st.plan ? `<p class="sub" style="margin-top:12px">${icon('spark', 13)} Active AI plan: ${esc(st.plan.title || '')} · <button class="link" id="clearPlan">remove plan</button></p>` : ''}
    </section>
    <section class="card" style="--d:1">
      <div class="card-h"><div><h3>Download your data</h3><p>Ready to share with a teacher or bank</p></div></div>
      <div style="display:grid;gap:12px">
        <div class="exp-opt"><span class="ei ic-green">${icon('file', 22)}</span><div><b>Excel report (.xlsx)</b><span>Bold coloured headers, borders, totals. 4 sheets: Summary, Transactions, Monthly, Categories.</span></div><button class="btn btn-primary btn-sm" data-export-xlsx>${icon('download', 15)} Excel</button></div>
        <div class="exp-opt"><span class="ei ic-blue">${icon('list', 22)}</span><div><b>CSV file</b><span>Plain table for any app. CSV cannot hold colours, so use Excel for the styled report.</span></div><button class="btn btn-ghost btn-sm" data-export-csv>${icon('download', 15)} CSV</button></div>
      </div>
      <div class="xl-preview" aria-hidden="true"><div class="r0">SpendSense AI · Transactions</div><div class="r1">Prepared for ${esc(S.user ? S.user.name : 'Guest')}</div><div class="rh"><span>Date</span><span>Description</span><span>Category</span><span>Amount</span></div><div class="rr"><span>01 Dec</span><span>hostel rent</span><span style="color:#d28e05;font-weight:700">Rent & Bills</span><span>12,000</span></div><div class="rr"><span>02 Dec</span><span>biryani</span><span style="color:#338ced;font-weight:700">Food</span><span>450</span></div></div>
    </section>
  </div>
  <section class="card" style="--d:2">
    <div class="card-h"><div><h3>Category budgets</h3><p>Monthly limit for each category (0 = no limit). The AI coach fills these when you apply a plan.</p></div><button class="btn btn-primary btn-sm" id="saveBud">${icon('check', 15)} Save</button></div>
    <div class="set-grid">${CATS.map(c => `<label class="field"><span><i class="dot" style="background:${catColor(c)}"></i>${c}</span><input class="input" type="number" min="0" step="100" data-cb="${c}" value="${st.catBud[c] || ''}" placeholder="0"></label>`).join('')}</div>
  </section>
  <div class="g-2e">
    <section class="card" style="--d:3">
      <div class="card-h"><div><h3>Import & example data</h3><p>CSV columns: date, amount, description, category, method</p></div></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><label class="btn btn-ghost">${icon('upload', 16)} Import CSV<input type="file" accept=".csv,text/csv" id="csvIn" hidden></label><button class="btn btn-ghost" data-sample>${icon('spark', 16)} Load example data</button></div>
    </section>
    <section class="card danger-zone" style="--d:4">
      <div class="card-h"><div><h3>Danger zone</h3><p>This cannot be undone</p></div></div>
      <button class="btn btn-danger" id="wipe">Delete all ${S.records.length} expenses</button>
    </section>
  </div>`
  $('#sCur').onchange = e => { S.settings.cur = e.target.value; persist(); toast('Currency updated') }
  $('#sBud').onchange = e => { S.settings.budget = Math.max(0, +e.target.value || 0); persist(); refresh(); toast('Budget saved') }
  $('#saveBud').onclick = () => { $$('[data-cb]').forEach(i => { const n = +i.value; if (n > 0) S.settings.catBud[i.dataset.cb] = n; else delete S.settings.catBud[i.dataset.cb] }); persist(); refresh(); toast('Category budgets saved') }
  const cp = $('#clearPlan'); if (cp) cp.onclick = () => { delete S.settings.plan; persist(); route() }
  $('#wipe').onclick = () => { if (confirm('Delete every expense? This cannot be undone.')) { S.records = []; persist(); rerender(); toast('All expenses deleted') } }
  $('#csvIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return
    const added = parseCSV(await f.text())
    S.records.push(...added); persist(); rerender(); toast(`${added.length} expenses imported`)
  }
}

function parseCSV (text) {
  const rows = [], re = /("([^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g
  let row = [], m
  while ((m = re.exec(text)) && m[0] !== '') {
    row.push(m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1].trim())
    if (m[3] !== ',') { rows.push(row); row = [] }
  }
  const head = (rows.shift() || []).map(h => h.toLowerCase().replace(/^﻿/, ''))
  const col = names => head.findIndex(h => names.some(n => h.includes(n)))
  const iD = col(['date']), iA = col(['amount', 'price', 'cost']), iT = col(['desc', 'note', 'item', 'title']), iC = col(['cat']), iM = col(['method', 'payment'])
  return rows.map(r => {
    let date = r[iD] || ''
    const dm = date.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
    if (dm) date = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`
    const amount = Math.abs(parseFloat(String(r[iA] || '').replace(/[^\d.-]/g, '')))
    const desc = iT >= 0 ? r[iT] : ''
    let cat = iC >= 0 ? CATS.find(c => c.toLowerCase() === String(r[iC]).toLowerCase()) : null
    if (!cat) { const g = classify(S.model, desc); cat = g ? g[0].cat : 'Other' }
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && amount > 0 ? { id: newId(), date, amount, desc, cat, method: (iM >= 0 && METHODS.find(x => x.toLowerCase() === String(r[iM]).toLowerCase())) || 'Cash' } : null
  }).filter(Boolean)
}

/* =============================================================================================
   ADD / EDIT EXPENSE SHEET — the AI picks the category while you type
   ============================================================================================= */
function openSheet (rec) {
  const edit = !!rec
  const r = rec || { date: today(), amount: '', desc: '', cat: 'Food', method: 'Cash' }
  let manual = edit
  const wrap = document.createElement('div')
  wrap.className = 'overlay'
  wrap.innerHTML = `<form class="sheet" role="dialog" aria-modal="true" aria-label="${edit ? 'Edit' : 'Add'} expense">
    <div class="card-h" style="margin:0"><h3>${edit ? 'Edit expense' : 'Add expense'}</h3><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
    <div class="amount-in"><span>${esc(S.settings.cur)}</span><input name="amount" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${r.amount}" required aria-label="Amount"></div>
    <label class="field"><span>What was it?</span><input class="input" name="desc" placeholder="e.g. lunch at canteen" value="${esc(r.desc)}" autocomplete="off"></label>
    <div class="ai-suggest" id="aiSug"></div>
    <div class="field"><span>Category</span></div>
    <div class="cat-pick">${CATS.map((c, i) => `<label><input type="radio" name="cat" value="${c}"${c === r.cat ? ' checked' : ''}><span class="cp" style="--c:${catColor(c)}"><i style="background:color-mix(in srgb, ${catColor(c)} 22%, transparent);color:${catColor(c)}">${icon(CAT_ICON[i], 14)}</i>${c}</span></label>`).join('')}</div>
    <div class="row2"><label class="field"><span>Date</span><input class="input" type="date" name="date" value="${r.date}" required></label>
      <div class="field"><span>Paid with</span><select class="input" name="method">${METHODS.map(m => `<option${m === r.method ? ' selected' : ''}>${m}</option>`).join('')}</select></div></div>
    <div class="sheet-actions">${edit ? `<button type="button" class="btn btn-danger" data-del>Delete</button>` : ''}<button class="btn btn-primary">${icon('check', 17)} ${edit ? 'Save changes' : 'Add expense'}</button></div>
  </form>`
  document.body.appendChild(wrap)
  const form = $('form', wrap), sug = $('#aiSug', wrap)
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey) }
  const onKey = e => { if (e.key === 'Escape') close() }
  document.addEventListener('keydown', onKey)
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close() })
  $$('[name=cat]', form).forEach(x => x.onchange = () => { manual = true })
  form.desc.oninput = () => {
    const g = classify(S.model, form.desc.value)
    if (!g) { sug.innerHTML = ''; return }
    sug.innerHTML = `${icon('spark', 14)} AI thinks: <b>${g[0].cat}</b><span class="bar"><i style="width:${g[0].p * 100}%"></i></span>${Math.round(g[0].p * 100)}% sure`
    if (!manual) form.querySelector(`[name=cat][value="${g[0].cat}"]`).checked = true
  }
  setTimeout(() => form.amount.focus(), 50)
  form.onsubmit = e => {
    e.preventDefault()
    const amount = Math.round(parseFloat(form.amount.value) * 100) / 100
    if (!(amount > 0)) { form.amount.focus(); return }
    const data = { id: r.id || newId(), date: form.date.value, amount, desc: form.desc.value.trim(), cat: form.cat.value, method: form.method.value }
    if (edit) S.records[S.records.findIndex(x => x.id === r.id)] = data; else S.records.push(data)
    close(); persist(); rerender(); toast(edit ? 'Expense updated' : `Added ${money(amount)} · ${data.cat}`)
  }
  const del = $('[data-del]', wrap)
  if (del) del.onclick = () => { S.records = S.records.filter(x => x.id !== r.id); close(); persist(); rerender(); toast('Expense deleted') }
}

/* =============================================================================================
   START
   ============================================================================================= */
;(async () => {
  const user = await auth.me()
  if (user) return start(user)
  if (localStorage.getItem('spendsense.mode') === 'guest') return start(null)
  renderAuth()
})()
