// =============================================================================================
//  The three AI models of SpendSense, written from scratch (no machine-learning library).
//
//  1. Naive Bayes classifier  -> guesses the CATEGORY of an expense from its description
//  2. Linear regression        -> PREDICTS next month's spending from past months
//  3. Robust z-score           -> finds UNUSUAL expenses that are much bigger than normal
// =============================================================================================
import { CATS, SEED_WORDS } from './config.js'

/* ---------------------------------------------------------------------------------------------
   1. MULTINOMIAL NAIVE BAYES
   Idea in simple words: the model counts which words appear in which category.
   "careem" has been seen many times in Transport and never in Food, so "careem to uni" is Transport.

   Maths: P(category | words) ∝ P(category) × Π P(word | category)
          P(word | category) = (count(word, category) + 1) / (total words in category + vocabulary size)
          The "+1" (Laplace smoothing) stops one unseen word from making a probability zero.
          We add logarithms instead of multiplying tiny numbers, then turn them back into percentages.
--------------------------------------------------------------------------------------------- */
export const tokenize = text => (String(text).toLowerCase().match(/[a-z]+/g) || []).filter(w => w.length > 1)

function addToModel (m, words, cat, sign) {
  if (!words.length || !m.wordCount[cat]) return
  m.docs[cat] += sign; m.N += sign
  for (const w of words) {
    m.wordCount[cat][w] = (m.wordCount[cat][w] || 0) + sign
    m.totalWords[cat] += sign
    m.vocab.add(w)
  }
}

/** Train on the starter words plus every expense the user has saved. */
export function trainClassifier (records) {
  const m = { wordCount: {}, totalWords: {}, docs: {}, vocab: new Set(), N: 0 }
  CATS.forEach(c => { m.wordCount[c] = {}; m.totalWords[c] = 0; m.docs[c] = 0 })
  for (const c in SEED_WORDS) for (const w of SEED_WORDS[c].split(' ')) addToModel(m, [w], c, 1)
  for (const r of records) addToModel(m, tokenize(r.desc), r.cat, 1)
  return m
}

/** Returns every category with its probability, best first, or null when no word is known. */
export function classify (m, text) {
  const words = tokenize(text).filter(w => m.vocab.has(w))
  if (!words.length) return null
  const V = m.vocab.size
  const scores = CATS.map(c => {
    let logP = Math.log((m.docs[c] + 1) / (m.N + CATS.length)) // prior
    for (const w of words) logP += Math.log(((m.wordCount[c][w] || 0) + 1) / (m.totalWords[c] + V))
    return logP
  })
  const max = Math.max(...scores)
  const exp = scores.map(s => Math.exp(s - max))
  const sum = exp.reduce((a, b) => a + b, 0)
  return CATS.map((c, i) => ({ cat: c, p: exp[i] / sum })).sort((a, b) => b.p - a.p)
}

/** Leave-one-out test: hide each record, predict it, check the answer. */
export function testClassifier (m, records) {
  let right = 0, tested = 0
  const perCat = Object.fromEntries(CATS.map(c => [c, { right: 0, tested: 0 }]))
  for (const r of records) {
    const words = tokenize(r.desc)
    if (!words.length || !perCat[r.cat]) continue
    addToModel(m, words, r.cat, -1)
    const guess = classify(m, r.desc)
    addToModel(m, words, r.cat, 1)
    if (!guess) continue
    tested++; perCat[r.cat].tested++
    if (guess[0].cat === r.cat) { right++; perCat[r.cat].right++ }
  }
  return { tested, accuracy: tested ? right / tested : 0, perCat }
}

/* ---------------------------------------------------------------------------------------------
   2. LINEAR REGRESSION (ordinary least squares)
   Idea in simple words: put your monthly totals on a graph, draw the straight line that passes
   closest to all of them, and follow that line one month further.

   Maths: spend = a + b × month,   b = Σ(x - x̄)(y - ȳ) / Σ(x - x̄)²,   a = ȳ - b·x̄
          R² = 1 - SSE/SST (how well the line fits, 1 = perfect)
          95% range = forecast ± 1.96 × standard error of the residuals
--------------------------------------------------------------------------------------------- */
export function linearRegression (ys) {
  const n = ys.length
  const xMean = (n - 1) / 2
  const yMean = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0
  ys.forEach((y, x) => { sxy += (x - xMean) * (y - yMean); sxx += (x - xMean) ** 2 })
  const b = sxx ? sxy / sxx : 0
  const a = yMean - b * xMean
  const fit = ys.map((_, x) => a + b * x)
  const residuals = ys.map((y, i) => y - fit[i])
  const sse = residuals.reduce((s, r) => s + r * r, 0)
  const sst = ys.reduce((s, y) => s + (y - yMean) ** 2, 0)
  return {
    a, b, n, fit,
    r2: sst ? 1 - sse / sst : 0,
    se: n > 2 ? Math.sqrt(sse / (n - 2)) : 0,
    mae: residuals.reduce((s, r) => s + Math.abs(r), 0) / n,
    predict: x => a + b * x
  }
}

/** Walk-forward backtest: predict each month using only the months before it. */
export function backtest (ys, minHistory = 3) {
  const out = []
  for (let i = minHistory; i < ys.length; i++) {
    const model = linearRegression(ys.slice(0, i))
    out.push({ index: i, actual: ys[i], predicted: Math.max(0, model.predict(i)) })
  }
  const mape = out.length ? out.reduce((s, x) => s + Math.abs(x.actual - x.predicted) / (x.actual || 1), 0) / out.length : null
  return { points: out, mape }
}

/* ---------------------------------------------------------------------------------------------
   3. ANOMALY DETECTION (robust z-score with median and MAD)
   Idea in simple words: for each category find what a "normal" expense is. If one expense is
   far bigger than normal, flag it. Median and MAD are used instead of mean and standard
   deviation because one huge value cannot pull them up.

   Maths: z = 0.6745 × (amount - median) / MAD   → unusual when z > 3.5
--------------------------------------------------------------------------------------------- */
export const median = arr => { const s = [...arr].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2 }

export function findAnomalies (records, minPerCategory = 6) {
  const byCat = {}
  for (const r of records) (byCat[r.cat] ||= []).push(r.amount)
  const stats = {}
  for (const c in byCat) {
    const a = byCat[c]
    if (a.length < minPerCategory) continue
    const med = median(a)
    const mad = median(a.map(v => Math.abs(v - med)))
    const mean = a.reduce((s, v) => s + v, 0) / a.length
    const sd = Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / a.length)
    stats[c] = { med, mad, mean, sd }
  }
  return records.map(r => {
    const s = stats[r.cat]
    if (!s) return null
    const z = s.mad > 0 ? 0.6745 * (r.amount - s.med) / s.mad : (s.sd > 0 ? (r.amount - s.mean) / s.sd : 0)
    return (s.mad > 0 ? z > 3.5 : z > 3) ? { ...r, z, normal: s.med } : null
  }).filter(Boolean).sort((a, b) => b.amount - a.amount)
}
