// Hand-made SVG charts (no chart library): monthly bars, daily stacked bars, donut, AI trend line, sparkline.
// Each chart measures its container, draws crisp SVG, animates in, and shows a tooltip on hover.
import { CATS, catColor } from './config.js'
import { MONTHS } from './analysis.js'

/* ---------- tooltip ---------- */
let tipEl
const tip = () => tipEl || (tipEl = Object.assign(document.body.appendChild(document.createElement('div')), { className: 'tip' }))
export function showTip (ev, html) {
  const t = tip(); t.innerHTML = html; t.classList.add('on')
  const r = t.getBoundingClientRect(), gap = 14
  let x = ev.clientX + gap, y = ev.clientY - r.height - gap
  if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - gap
  if (y < 8) y = ev.clientY + gap
  t.style.transform = `translate(${Math.max(8, x)}px, ${y}px)`
}
export const hideTip = () => tipEl && tipEl.classList.remove('on')

/* ---------- helpers ---------- */
export const short = v => v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(Math.round(v))
function ticks (max, count = 4) {
  const raw = (max || 1) / count, p = 10 ** Math.floor(Math.log10(raw)), n = raw / p
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
  return { step, top: step * Math.ceil((max || 1) / step) }
}
// bar with rounded top corners only (data end), flat on the baseline
function topRound (x, y, w, h, r = 4) {
  if (h <= 0.5) return ''
  r = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}
function gridLines (W, P, plotH, top, step, fmt) {
  let s = ''
  for (let v = 0; v <= top + 1e-9; v += step) {
    const y = P.t + plotH * (1 - v / top)
    s += `<line class="gl${v === 0 ? ' base' : ''}" x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/><text class="tk" x="${P.l - 8}" y="${y + 4}" text-anchor="end">${fmt(v)}</text>`
  }
  return s
}
const uid = (() => { let i = 0; return p => `${p}${++i}` })()
function bindHover (el, getHtml, onClick) {
  el.querySelectorAll('[data-i]').forEach(node => {
    const i = +node.dataset.i
    node.addEventListener('pointermove', e => { showTip(e, getHtml(i)); el.querySelectorAll(`[data-col="${i}"]`).forEach(c => c.classList.add('hot')) })
    node.addEventListener('pointerleave', () => { hideTip(); el.querySelectorAll('.hot').forEach(c => c.classList.remove('hot')) })
    if (onClick) node.addEventListener('click', () => { hideTip(); onClick(i) })
  })
}

/* ---------- 1. month-by-month bars with the AI forecast ---------- */
export function monthlyChart (el, { months, cur, forecast, selected, fmt, onSelect }) {
  const items = months.filter(m => m.m <= cur).slice(-12).map(m => ({ key: m.m, total: m.total, kind: m.m === cur ? 'cur' : 'past' }))
  if (forecast) items.push({ key: forecast[1].m, total: forecast[1].value, low: forecast[1].low, high: forecast[1].high, kind: 'fc' })
  const W = Math.max(300, el.clientWidth), H = 270, P = { t: 22, r: 10, b: 30, l: 46 }
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b
  const max = Math.max(...items.map(x => Math.max(x.total, x.high || 0)), forecast ? forecast[0].value : 0)
  const { top, step } = ticks(max * 1.06)
  const band = plotW / items.length, bw = Math.min(40, band * 0.6)
  const Y = v => P.t + plotH * (1 - v / top)
  const g = uid('mg')
  let bars = '', labels = '', hits = ''
  const every = band < 34 ? 2 : 1
  items.forEach((it, i) => {
    const x = P.l + band * i + (band - bw) / 2, y = Y(it.total), h = P.t + plotH - y
    const sel = it.key === selected
    if (it.kind === 'fc') {
      bars += `<g class="col" style="--i:${i}" data-col="${i}"><path class="bar fc" d="${topRound(x, y, bw, h)}"/>` +
        `<line class="whisk" x1="${x + bw / 2}" x2="${x + bw / 2}" y1="${Y(it.high)}" y2="${Y(it.low)}"/><line class="whisk" x1="${x + bw / 2 - 6}" x2="${x + bw / 2 + 6}" y1="${Y(it.high)}" y2="${Y(it.high)}"/><line class="whisk" x1="${x + bw / 2 - 6}" x2="${x + bw / 2 + 6}" y1="${Y(it.low)}" y2="${Y(it.low)}"/></g>` +
        `<text class="vl ai" x="${x + bw / 2}" y="${Y(it.high) - 8}" text-anchor="middle">AI ${short(it.total)}</text>`
    } else {
      bars += `<g class="col${sel ? ' sel' : ''}" style="--i:${i}" data-col="${i}"><path class="bar" fill="url(#${g}${sel ? 's' : ''})" d="${topRound(x, y, bw, h)}"/></g>`
      if (sel) bars += `<text class="vl" x="${x + bw / 2}" y="${y - 8}" text-anchor="middle">${short(it.total)}</text>`
      if (it.kind === 'cur' && forecast) bars += `<line class="aimark" x1="${x - 4}" x2="${x + bw + 4}" y1="${Y(forecast[0].value)}" y2="${Y(forecast[0].value)}"/>`
    }
    if (i % every === 0 || i === items.length - 1) labels += `<text class="xl${sel ? ' on' : ''}${it.kind === 'fc' ? ' ai' : ''}" x="${P.l + band * i + band / 2}" y="${H - 9}" text-anchor="middle">${it.kind === 'fc' ? 'Next' : MONTHS[+it.key.slice(5) - 1]}</text>`
    hits += `<rect class="hit" data-i="${i}" x="${P.l + band * i}" y="${P.t}" width="${band}" height="${plotH}"/>`
  })
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending per month">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d8dff"/><stop offset="1" stop-color="#3d4fd6" stop-opacity=".55"/></linearGradient>
    <linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ef0ff"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs>
    ${gridLines(W, P, plotH, top, step, short)}${bars}${labels}${hits}</svg>`
  bindHover(el, i => {
    const it = items[i]
    if (it.kind === 'fc') return `<b>AI forecast · next month</b><div class="tr"><span>Expected</span><b>${fmt(it.total)}</b></div><div class="tr mute"><span>Likely range</span><span>${fmt(it.low)} – ${fmt(it.high)}</span></div>`
    return `<b>${MONTHS[+it.key.slice(5) - 1]} ${it.key.slice(0, 4)}${it.kind === 'cur' ? ' · so far' : ''}</b><div class="tr"><span>Spent</span><b>${fmt(it.total)}</b></div>${it.kind === 'cur' && forecast ? `<div class="tr mute"><span>AI expected</span><span>${fmt(forecast[0].value)}</span></div>` : ''}<div class="hint">Click to open this month</div>`
  }, i => items[i].kind !== 'fc' && onSelect && onSelect(items[i].key))
}

/* ---------- 2. one bar per date, stacked by category ---------- */
export function dailyChart (el, { detail, fmt, activeDay, onDay }) {
  const days = detail.days
  const W = Math.max(300, el.clientWidth), H = 260, P = { t: 20, r: 8, b: 28, l: 44 }
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b
  const max = Math.max(1, ...days.map(d => d.total))
  const { top, step } = ticks(max * 1.05)
  const band = plotW / days.length, bw = Math.max(3, Math.min(22, band * 0.68))
  const Y = v => P.t + plotH * (1 - v / top)
  const every = band < 9 ? 5 : band < 16 ? 2 : 1
  let cols = '', labels = '', hits = ''
  days.forEach((d, i) => {
    const x = P.l + band * i + (band - bw) / 2
    if (d.future) { cols += `<circle class="fut" cx="${x + bw / 2}" cy="${P.t + plotH - 3}" r="1.6"/>` } else if (d.total > 0) {
      let base = P.t + plotH, segs = ''
      const present = CATS.filter(c => d.byCat[c])
      present.forEach((c, k) => {
        const h = plotH * d.byCat[c] / top, isTop = k === present.length - 1
        const gap = present.length > 1 && !isTop && h > 3 ? 1.5 : 0
        const y = base - h
        segs += isTop ? `<path d="${topRound(x, y, bw, h, Math.min(4, bw / 2))}" fill="${catColor(c)}"/>` : `<rect x="${x}" y="${y + gap}" width="${bw}" height="${Math.max(0.5, h - gap)}" fill="${catColor(c)}"/>`
        base = y
      })
      cols += `<g class="col${activeDay === d.date ? ' sel' : ''}${activeDay && activeDay !== d.date ? ' dim' : ''}" style="--i:${i}" data-col="${i}">${segs}</g>`
    }
    if (d.day === 1 || d.day === days.length || (d.day % every === 0 && days.length - d.day >= every / 2)) labels += `<text class="xl${activeDay === d.date ? ' on' : ''}" x="${P.l + band * i + band / 2}" y="${H - 9}" text-anchor="middle">${d.day}</text>`
    hits += `<rect class="hit" data-i="${i}" x="${P.l + band * i}" y="${P.t}" width="${band}" height="${plotH}"/>`
  })
  const avgY = Y(detail.avgPerDay)
  const avg = detail.avgPerDay > 0 ? `<line class="avg" x1="${P.l}" x2="${W - P.r}" y1="${avgY}" y2="${avgY}"/><text class="avgl" x="${W - P.r - 4}" y="${avgY - 6}" text-anchor="end">avg ${short(detail.avgPerDay)}/day</text>` : ''
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending per day">${gridLines(W, P, plotH, top, step, short)}${cols}${avg}${labels}${hits}</svg>`
  bindHover(el, i => {
    const d = days[i], dt = new Date(d.date + 'T00:00')
    if (d.future) return `<b>${dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</b><div class="hint">Not here yet</div>`
    const rows = CATS.filter(c => d.byCat[c]).sort((a, b) => d.byCat[b] - d.byCat[a]).map(c => `<div class="tr"><span><i class="dot" style="background:${catColor(c)}"></i>${c}</span><span>${fmt(d.byCat[c])}</span></div>`).join('')
    return `<b>${dt.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</b><div class="tr big"><span>Total</span><b>${fmt(d.total)}</b></div>${rows || '<div class="hint">No spending</div>'}${d.total ? '<div class="hint">Click to see these expenses</div>' : ''}`
  }, i => !days[i].future && onDay && onDay(days[i].date))
}

/* ---------- 3. donut ---------- */
export function donutChart (el, { items, fmt, label }) {
  const total = items.reduce((s, x) => s + x.total, 0)
  const S = 210, R = 82, SW = 24
  let acc = 0
  const segs = items.map((x, i) => {
    const pct = total ? x.total / total * 100 : 0
    const seg = `<circle class="seg" data-i="${i}" cx="${S / 2}" cy="${S / 2}" r="${R}" pathLength="100" stroke="${catColor(x.cat)}" stroke-width="${SW}" stroke-dasharray="0 100" data-dash="${Math.max(0.1, pct - 0.8)} ${100 - Math.max(0.1, pct - 0.8)}" stroke-dashoffset="${-acc}" style="transition-delay:${i * 70}ms"/>`
    acc += pct
    return seg
  }).join('')
  el.innerHTML = `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" role="img" aria-label="Share by category"><g transform="rotate(-90 ${S / 2} ${S / 2})"><circle cx="${S / 2}" cy="${S / 2}" r="${R}" class="track" stroke-width="${SW}"/>${segs}</g>
    <text x="50%" y="46%" text-anchor="middle" class="d-lab">${label}</text><text x="50%" y="58%" text-anchor="middle" class="d-val">${fmt(total)}</text></svg>`
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.seg').forEach(c => c.setAttribute('stroke-dasharray', c.dataset.dash))))
  bindHover(el, i => `<b><i class="dot" style="background:${catColor(items[i].cat)}"></i>${items[i].cat}</b><div class="tr"><span>Spent</span><b>${fmt(items[i].total)}</b></div><div class="tr mute"><span>Share</span><span>${(items[i].total / total * 100).toFixed(1)}%</span></div>`)
}

/* ---------- 4. AI trend: real months, the best-fit line, and the forecast ---------- */
export function trendChart (el, { keys, ys, model, forecast, fmt }) {
  const n = ys.length, total = n + forecast.length
  const W = Math.max(300, el.clientWidth), H = 270, P = { t: 24, r: 18, b: 30, l: 46 }
  const plotW = W - P.l - P.r, plotH = H - P.t - P.b
  const max = Math.max(...ys, ...forecast.map(f => f.high))
  const { top, step } = ticks(max * 1.05)
  const X = i => P.l + (total === 1 ? plotW / 2 : plotW * i / (total - 1)), Y = v => P.t + plotH * (1 - Math.max(0, v) / top)
  const g = uid('tg')
  const linePts = ys.map((y, i) => `${X(i)},${Y(y)}`).join(' L')
  const area = `M${X(0)},${P.t + plotH} L${linePts} L${X(n - 1)},${P.t + plotH}Z`
  const fitPath = `M${X(0)},${Y(model.predict(0))} L${X(total - 1)},${Y(model.predict(total - 1))}`
  const band = `M${forecast.map((f, k) => `${X(n + k)},${Y(f.high)}`).join(' L')} L${forecast.map((f, k) => `${X(n + k)},${Y(f.low)}`).reverse().join(' L')}Z`
  const labels = [...keys, ...forecast.map(f => f.m)].map((k, i) => `<text class="xl${i >= n ? ' ai' : ''}" x="${X(i)}" y="${H - 9}" text-anchor="middle">${MONTHS[+k.slice(5) - 1]}</text>`).join('')
  const dots = ys.map((y, i) => `<circle class="pt" data-col="${i}" cx="${X(i)}" cy="${Y(y)}" r="4.5"/>`).join('') +
    forecast.map((f, k) => `<circle class="pt ai" data-col="${n + k}" cx="${X(n + k)}" cy="${Y(f.value)}" r="5.5"/>`).join('')
  const step2 = plotW / Math.max(1, total - 1)
  const hits = Array.from({ length: total }, (_, i) => `<rect class="hit" data-i="${i}" x="${X(i) - step2 / 2}" y="${P.t}" width="${step2}" height="${plotH}"/>`).join('')
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly spending with AI trend line">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b8cff" stop-opacity=".38"/><stop offset="1" stop-color="#5b8cff" stop-opacity="0"/></linearGradient></defs>
    ${gridLines(W, P, plotH, top, step, short)}<path class="area" d="${area}" fill="url(#${g})"/>
    <path class="band" d="${band}"/><path class="fit draw" pathLength="1" d="${fitPath}"/><path class="line draw" pathLength="1" d="M${linePts}"/>${dots}${labels}${hits}
    <text class="vl ai" x="${X(total - 1)}" y="${Y(forecast.at(-1).high) - 10}" text-anchor="end">AI ${short(forecast.at(-1).value)}</text></svg>`
  bindHover(el, i => {
    if (i >= n) { const f = forecast[i - n]; return `<b>${MONTHS[+f.m.slice(5) - 1]} · AI forecast</b><div class="tr"><span>Expected</span><b>${fmt(f.value)}</b></div><div class="tr mute"><span>Likely range</span><span>${fmt(f.low)} – ${fmt(f.high)}</span></div>` }
    return `<b>${MONTHS[+keys[i].slice(5) - 1]} ${keys[i].slice(0, 4)}</b><div class="tr"><span>Actual</span><b>${fmt(ys[i])}</b></div><div class="tr mute"><span>AI line</span><span>${fmt(model.predict(i))}</span></div>`
  })
}

/* ---------- 5. sparkline (returns SVG text) ---------- */
export function spark (values, w = 220, h = 54) {
  if (values.length < 2) return ''
  const max = Math.max(...values, 1), X = i => w * i / (values.length - 1), Y = v => h - 4 - (h - 8) * v / max
  const pts = values.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' L')
  const g = uid('sp')
  return `<svg class="spark" width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M0,${h} L${pts} L${w},${h}Z" fill="url(#${g})"/><path class="draw" pathLength="1" d="M${pts}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`
}
