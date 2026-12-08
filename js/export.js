// Export: a formatted Excel report (.xlsx) and a clean CSV.
// CSV is plain text, so it cannot hold colours, bold text or borders; the Excel file carries all of that.
import { CATS, CAT_COLOR } from './config.js'
import { monthLong, MONTHS } from './analysis.js'

const EXCELJS = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'
let loading = null
const loadExcelJS = () => window.ExcelJS ? Promise.resolve(window.ExcelJS) : (loading ||= new Promise((ok, fail) => {
  const s = document.createElement('script'); s.src = EXCELJS; s.onload = () => ok(window.ExcelJS); s.onerror = () => fail(new Error('Could not load the Excel library. Check your internet connection.'))
  document.head.appendChild(s)
}))

function download (blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
const stamp = () => new Date().toISOString().slice(0, 10)

/** CSV with a header row, quoted fields and a UTF-8 BOM so Excel opens it correctly. */
export function exportCSV (records) {
  const rows = [['Date', 'Description', 'Category', 'Payment method', 'Amount']]
  for (const r of [...records].sort((a, b) => a.date.localeCompare(b.date))) rows.push([r.date, r.desc, r.cat, r.method || '', r.amount.toFixed(2)])
  const csv = rows.map(row => row.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')).join('\r\n')
  download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `SpendSense-expenses-${stamp()}.csv`)
}
export const csvText = records => 'date,amount,description,category,method\n' + [...records].sort((a, b) => a.date.localeCompare(b.date)).map(r => [r.date, r.amount, r.desc, r.cat, r.method || ''].map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')).join('\n')

/** Excel report: Summary, Transactions, Monthly and Categories sheets with styled headers. */
export async function exportExcel (records, { name, currency }) {
  const ExcelJS = await loadExcelJS()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'SpendSense AI'; wb.created = new Date()
  const NAVY = 'FF0F1B3D', BLUE = 'FF2F5BEA', LIGHT = 'FFEEF2FF', ZEBRA = 'FFF7F9FC', LINE = 'FFD5DBE5', WHITE = 'FFFFFFFF'
  const money = `"${currency} "#,##0.00`
  const thin = { style: 'thin', color: { argb: LINE } }
  const box = { top: thin, left: thin, bottom: thin, right: thin }

  // Sheet title band + subtitle, then a bold white-on-blue header row with borders.
  function table (ws, title, subtitle, columns, rows, opts = {}) {
    ws.columns = columns.map(c => ({ key: c.key, width: c.width }))
    ws.mergeCells(1, 1, 1, columns.length)
    Object.assign(ws.getCell(1, 1), { value: title })
    ws.getCell(1, 1).font = { name: 'Calibri', size: 18, bold: true, color: { argb: WHITE } }
    ws.getCell(1, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }
    ws.getCell(1, 1).alignment = { vertical: 'middle', indent: 1 }
    ws.getRow(1).height = 34
    ws.mergeCells(2, 1, 2, columns.length)
    ws.getCell(2, 1).value = subtitle
    ws.getCell(2, 1).font = { size: 10, italic: true, color: { argb: 'FF5B6576' } }
    ws.getCell(2, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }
    ws.getCell(2, 1).alignment = { indent: 1 }
    const head = ws.getRow(4)
    columns.forEach((c, i) => {
      const cell = head.getCell(i + 1)
      cell.value = c.header
      cell.font = { bold: true, color: { argb: WHITE }, size: 11 }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } }
      cell.alignment = { vertical: 'middle', horizontal: c.num ? 'right' : 'left', indent: c.num ? 0 : 1 }
      cell.border = { top: { style: 'medium', color: { argb: NAVY } }, bottom: { style: 'medium', color: { argb: NAVY } }, left: thin, right: thin }
    })
    head.height = 24
    rows.forEach((r, i) => {
      const row = ws.getRow(5 + i)
      columns.forEach((c, j) => {
        const cell = row.getCell(j + 1)
        cell.value = r[c.key]
        cell.border = box
        if (i % 2) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } }
        if (c.fmt) cell.numFmt = c.fmt
        if (c.num) cell.alignment = { horizontal: 'right' }
        if (c.color && r._color) cell.font = { bold: true, color: { argb: r._color } }
      })
    })
    if (opts.total) {
      const row = ws.getRow(5 + rows.length)
      columns.forEach((c, j) => {
        const cell = row.getCell(j + 1)
        cell.value = opts.total[c.key] ?? ''
        cell.font = { bold: true }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }
        cell.border = { top: { style: 'medium', color: { argb: NAVY } }, bottom: { style: 'medium', color: { argb: NAVY } }, left: thin, right: thin }
        if (c.fmt) cell.numFmt = c.fmt
        if (c.num) cell.alignment = { horizontal: 'right' }
      })
    }
    ws.views = [{ state: 'frozen', ySplit: 4 }]
    if (opts.filter && rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: columns.length } }
  }

  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date))
  const total = sorted.reduce((s, r) => s + r.amount, 0)
  const sub = `Prepared for ${name} · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · ${sorted.length} expenses`
  const argb = hex => 'FF' + hex.slice(1).toUpperCase()

  // Summary
  const byMonth = {}; for (const r of sorted) byMonth[r.date.slice(0, 7)] = (byMonth[r.date.slice(0, 7)] || 0) + r.amount
  const byCat = CATS.map(c => ({ c, t: sorted.filter(r => r.cat === c).reduce((s, r) => s + r.amount, 0), n: sorted.filter(r => r.cat === c).length })).filter(x => x.n)
  const mk = Object.keys(byMonth)
  const top = [...byCat].sort((a, b) => b.t - a.t)[0]
  table(wb.addWorksheet('Summary', { properties: { tabColor: { argb: NAVY } } }), 'SpendSense AI · Expense report', sub,
    [{ header: 'Measure', key: 'k', width: 34 }, { header: 'Value', key: 'v', width: 30, num: true }],
    [
      { k: 'Total spent', v: total }, { k: 'Number of expenses', v: sorted.length },
      { k: 'Period', v: sorted.length ? `${sorted[0].date} to ${sorted.at(-1).date}` : '-' },
      { k: 'Months covered', v: mk.length }, { k: 'Average per month', v: mk.length ? total / mk.length : 0 },
      { k: 'Average expense', v: sorted.length ? total / sorted.length : 0 },
      { k: 'Biggest category', v: top ? `${top.c} (${Math.round(top.t / total * 100)}%)` : '-' }
    ])
  const sws = wb.getWorksheet('Summary');
  [5, 9, 10].forEach(r => { sws.getCell(r, 2).numFmt = money })

  // Transactions
  table(wb.addWorksheet('Transactions', { properties: { tabColor: { argb: BLUE } } }), 'Transactions', sub,
    [{ header: 'Date', key: 'date', width: 14, fmt: 'dd mmm yyyy' }, { header: 'Description', key: 'desc', width: 38 }, { header: 'Category', key: 'cat', width: 20, color: true }, { header: 'Payment method', key: 'method', width: 22 }, { header: 'Amount', key: 'amount', width: 16, num: true, fmt: money }],
    sorted.map(r => { const [y, m, d] = r.date.split('-').map(Number); return { date: new Date(Date.UTC(y, m - 1, d)), desc: r.desc, cat: r.cat, method: r.method || '', amount: r.amount, _color: argb(CAT_COLOR[Math.max(0, CATS.indexOf(r.cat))]) } }),
    { filter: true, total: { desc: 'Total', amount: total } })

  // Monthly
  const monthRows = mk.map((k, i) => ({ m: monthLong(k), t: byMonth[k], n: sorted.filter(r => r.date.startsWith(k)).length, ch: i ? (byMonth[k] - byMonth[mk[i - 1]]) / (byMonth[mk[i - 1]] || 1) : null }))
  table(wb.addWorksheet('Monthly', { properties: { tabColor: { argb: 'FF00A888' } } }), 'Spending by month', sub,
    [{ header: 'Month', key: 'm', width: 20 }, { header: 'Expenses', key: 'n', width: 12, num: true }, { header: 'Total spent', key: 't', width: 18, num: true, fmt: money }, { header: 'Change vs previous', key: 'ch', width: 20, num: true, fmt: '+0%;-0%;0%' }],
    monthRows, { total: { m: 'Total', n: sorted.length, t: total } })

  // Categories
  table(wb.addWorksheet('Categories', { properties: { tabColor: { argb: 'FFE76624' } } }), 'Spending by category', sub,
    [{ header: 'Category', key: 'c', width: 22, color: true }, { header: 'Expenses', key: 'n', width: 12, num: true }, { header: 'Total spent', key: 't', width: 18, num: true, fmt: money }, { header: 'Share', key: 's', width: 12, num: true, fmt: '0.0%' }],
    [...byCat].sort((a, b) => b.t - a.t).map(x => ({ c: x.c, n: x.n, t: x.t, s: total ? x.t / total : 0, _color: argb(CAT_COLOR[CATS.indexOf(x.c)]) })),
    { total: { c: 'Total', n: sorted.length, t: total, s: 1 } })

  const buf = await wb.xlsx.writeBuffer()
  download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `SpendSense-report-${stamp()}.xlsx`)
}

export { MONTHS }
