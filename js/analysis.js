// Data processing: turns the raw list of expenses into the numbers the screens show.
import { CATS } from './config.js'
import { linearRegression, backtest, findAnomalies } from './ai.js'

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = n => String(n).padStart(2, '0')
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const monthLabel = k => `${MONTHS[+k.slice(5) - 1]} '${k.slice(2, 4)}`
export const monthLong = k => `${MONTHS_LONG[+k.slice(5) - 1]} ${k.slice(0, 4)}`
export const addMonth = (k, n) => { const d = new Date(+k.slice(0, 4), +k.slice(5) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}` }
export const daysIn = k => new Date(+k.slice(0, 4), +k.slice(5), 0).getDate()
const sum = (list, f = r => r.amount) => list.reduce((s, r) => s + f(r), 0)
const FIXED = ['Rent & Bills', 'Mobile & Internet'] // paid once a month, so not spread over days

/** Everything the dashboard needs, computed in one pass. */
export function analyze (records, settings, now = new Date()) {
  if (!records.length) return null
  const cur = ymd(now).slice(0, 7)
  const byMonth = {}
  for (const r of records) { const k = r.date.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + r.amount }
  const keys = Object.keys(byMonth).sort()
  const last = keys.at(-1) > cur ? keys.at(-1) : cur
  const months = []
  for (let k = keys[0]; k <= last; k = addMonth(k, 1)) months.push({ m: k, total: byMonth[k] || 0 })

  const A = { cur, months, dayOfMonth: now.getDate(), daysInMonth: daysIn(cur) }
  A.complete = months.filter(x => x.m < cur).slice(-12)
  A.spentThisMonth = byMonth[cur] || 0
  const fixedThisMonth = sum(records.filter(r => r.date.startsWith(cur) && FIXED.includes(r.cat)))
  A.monthEndPace = A.spentThisMonth + (A.spentThisMonth - fixedThisMonth) / A.dayOfMonth * (A.daysInMonth - A.dayOfMonth)

  if (A.complete.length >= 3) {
    const ys = A.complete.map(x => x.total), n = ys.length
    const model = linearRegression(ys), margin = 1.96 * model.se
    A.model = model
    A.forecast = [0, 1].map(i => { const v = Math.max(0, model.predict(n + i)); return { m: addMonth(cur, i), value: v, low: Math.max(0, v - margin), high: v + margin } })
    A.backtest = backtest(ys)
    A.categoryForecast = CATS.map(c => {
      const cys = A.complete.map(x => sum(records.filter(r => r.cat === c && r.date.startsWith(x.m))))
      return { cat: c, next: Math.max(0, linearRegression(cys).predict(n + 1)), last: cys.at(-1) }
    }).filter(x => x.next > 0 || x.last > 0).sort((a, b) => b.next - a.next)
  }

  A.anomalies = findAnomalies(records)
  A.window = months.filter(x => x.m <= cur).slice(-3).map(x => x.m)
  A.byCategory = CATS.map(c => ({ cat: c, total: sum(records.filter(r => r.cat === c && A.window.includes(r.date.slice(0, 7)))) })).filter(x => x.total > 0).sort((a, b) => b.total - a.total)
  const catBud = (settings && settings.catBud) || {}
  A.thisMonthByCategory = CATS.map(c => ({ cat: c, total: sum(records.filter(r => r.cat === c && r.date.startsWith(cur))), budget: +catBud[c] || 0 })).filter(x => x.total > 0 || x.budget > 0).sort((a, b) => b.total - a.total)

  const dowTotal = Array(7).fill(0), dowDays = Array(7).fill(0)
  for (const r of records) dowTotal[parseDate(r.date).getDay()] += r.amount
  const first = parseDate(records.reduce((a, r) => r.date < a ? r.date : a, records[0].date))
  for (let d = new Date(first); d <= now; d.setDate(d.getDate() + 1)) dowDays[d.getDay()]++
  A.weekday = dowTotal.map((v, i) => ({ day: DAYS[i], avg: dowDays[i] ? v / dowDays[i] : 0 }))
  return A
}

/** One month in detail: a bar for every date, its categories, its biggest day. */
export function monthDetail (records, key, now = new Date()) {
  const list = records.filter(r => r.date.startsWith(key))
  const n = daysIn(key), cur = ymd(now).slice(0, 7)
  const days = Array.from({ length: n }, (_, i) => {
    const date = `${key}-${pad(i + 1)}`
    const items = list.filter(r => r.date === date)
    const byCat = {}
    for (const r of items) byCat[r.cat] = (byCat[r.cat] || 0) + r.amount
    return { day: i + 1, date, total: sum(items), count: items.length, byCat, future: key === cur && i + 1 > now.getDate() }
  })
  const total = sum(list)
  const prevTotal = sum(records.filter(r => r.date.startsWith(addMonth(key, -1))))
  const passed = key === cur ? now.getDate() : n
  const byCat = CATS.map(c => ({ cat: c, total: sum(list.filter(r => r.cat === c)) })).filter(x => x.total > 0).sort((a, b) => b.total - a.total)
  const biggest = days.reduce((a, d) => d.total > a.total ? d : a, days[0])
  return { key, list, days, total, prevTotal, count: list.length, avgPerDay: passed ? total / passed : 0, byCat, biggest, spendDays: days.filter(d => d.total > 0).length }
}
