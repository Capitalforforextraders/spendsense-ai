// Offline budget planner. Builds the same plan the AI coach returns, using plain rules and the
// user's own history, so the coach still works in guest mode or without internet.
import { CATS } from './config.js'

const FIXED = ['Rent & Bills', 'Mobile & Internet', 'Education', 'Health']
const TRIM = { Food: 0.9, Shopping: 0.75, Entertainment: 0.75, Other: 0.85, Transport: 0.95 }
// starting split for someone with no history (percent of budget)
const DEFAULT_SPLIT = { 'Rent & Bills': 30, Food: 22, Transport: 9, Education: 6, Shopping: 6, Entertainment: 5, Health: 3, 'Mobile & Internet': 3, Other: 3 }
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const DAY_W = [1, 1, 1, 1, 1.15, 1.45, 1.4]
const DAY_TIP = ['Pack lunch from home', 'Walk or share a ride', 'No online shopping today', 'Cook dinner at home', 'One treat, not three', 'Plan the outing before you leave', 'Check the week and reset']

/** Reads "1 lac", "1.5 lakh", "50k", "40,000" into numbers. */
export function readAmounts (text) {
  const out = []
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(lac|lakh|lacs|lakhs|k|thousand|hazar|hazaar)?/gi
  let m
  while ((m = re.exec(text))) {
    let v = parseFloat(m[1].replace(/,/g, ''))
    const u = (m[2] || '').toLowerCase()
    if (u.startsWith('la')) v *= 100000; else if (u) v *= 1000
    if (v >= 100) out.push(Math.round(v))
  }
  return out
}

const round = (v, to = 100) => Math.max(0, Math.round(v / to) * to)

/** text: what the user typed. history: average spend per category per month ({cat: amount}). */
export function localPlan (text, history = {}) {
  const amounts = readAmounts(text)
  if (!amounts.length) return null
  const budget = amounts[0]
  const goalMatch = text.match(/(laptop|phone|mobile|bike|car|trip|wedding|fees?|course|goal|gift|iphone|ps5|camera)/i)
  const goalAmount = amounts[1]
  const months = (text.match(/(\d+)\s*(month|mahin|maheen)/i) || [])[1]

  const histTotal = Object.values(history).reduce((s, v) => s + v, 0)
  let alloc = {}
  if (histTotal > 0) {
    for (const c of CATS) if (history[c]) alloc[c] = FIXED.includes(c) ? history[c] : history[c] * (TRIM[c] || 0.9)
    const want = Object.values(alloc).reduce((s, v) => s + v, 0)
    const target = budget * 0.85 // keep at least ~15% for savings when possible
    if (want > target) {
      const fixed = CATS.filter(c => FIXED.includes(c) && alloc[c]).reduce((s, c) => s + alloc[c], 0)
      const flex = want - fixed
      const room = Math.max(0, Math.max(target, budget * 0.95) - fixed)
      const k = flex ? Math.min(1, room / flex) : 1
      for (const c in alloc) if (!FIXED.includes(c)) alloc[c] *= k
    }
  } else {
    for (const c in DEFAULT_SPLIT) alloc[c] = budget * DEFAULT_SPLIT[c] / 100
  }
  const allocations = Object.entries(alloc).map(([category, v]) => ({ category, amount: round(v) })).filter(a => a.amount > 0).sort((a, b) => b.amount - a.amount)
  let spent = allocations.reduce((s, a) => s + a.amount, 0)
  if (spent > budget) { // tiny overflow from rounding: take it from the biggest flexible line
    const f = allocations.find(a => !FIXED.includes(a.category)) || allocations[0]
    f.amount -= spent - budget; spent = budget
  }
  const savings = budget - spent
  const notes = { Food: 'Cook or carry lunch 3 days a week', Transport: 'Share rides, use the metro where you can', Shopping: 'Wait 48 hours before buying', Entertainment: 'One planned outing a week', 'Rent & Bills': 'Fixed, pay on the 1st', Education: 'Books, prints, fees', 'Mobile & Internet': 'Monthly package only', Health: 'Keep a small buffer', Other: 'Small extras' }
  allocations.forEach(a => { a.note = notes[a.category] })

  const flexMonth = allocations.filter(a => ['Food', 'Transport', 'Entertainment', 'Shopping'].includes(a.category)).reduce((s, a) => s + a.amount, 0)
  const weekly = flexMonth * 7 / 30, wsum = DAY_W.reduce((s, w) => s + w, 0)
  const week = DAY.map((day, i) => ({ day, limit: round(weekly * DAY_W[i] / wsum, 10), tip: DAY_TIP[i] }))

  let goal = null
  if (goalAmount && (goalMatch || months)) {
    const perMonth = months ? Math.ceil(goalAmount / +months) : Math.max(savings, 1)
    goal = { name: goalMatch ? goalMatch[1][0].toUpperCase() + goalMatch[1].slice(1) : 'Goal', amount: goalAmount, perMonth, months: Math.ceil(goalAmount / perMonth) }
  }
  const top = allocations.find(a => !FIXED.includes(a.category))
  const tips = [
    `You keep ${Math.round(savings / budget * 100)}% of your budget as savings.`,
    top ? `${top.category} is your biggest flexible cost. Stay under ${top.amount.toLocaleString('en-US')} this month.` : 'Track every expense for one week to see where it goes.',
    'Move the savings to a separate account on the day you get money.'
  ]
  if (goal && goal.perMonth > savings) tips.push(`Your goal needs ${goal.perMonth.toLocaleString('en-US')} a month, more than this plan saves. Cut flexible costs or allow more months.`)
  return { title: `Plan for a ${budget.toLocaleString('en-US')} budget`, budget, savings, allocations, week, goal, tips, offline: true }
}
