// Generates 6 months of MADE-UP student expenses so every chart and model can be demonstrated.
import { ymd } from './analysis.js'

function random (seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 } }

export function sampleRecords (now = new Date()) {
  const r = random(42), pick = a => a[Math.floor(r() * a.length)], out = []
  const start = new Date(now.getFullYear(), now.getMonth() - 6, 1)
  const food = ['lunch at canteen', 'biryani', 'chai and samosa', 'pizza with friends', 'groceries', 'breakfast paratha', 'shawarma', 'coffee', 'burger', 'dinner foodpanda']
  const travel = ['careem to uni', 'bus fare', 'petrol', 'indrive ride', 'metro bus', 'rickshaw']
  const fun = ['movie ticket', 'netflix', 'outing with friends', 'gaming', 'bowling']
  const shop = ['clothes', 'shoes', 'daraz order', 'hoodie', 'gift for friend']
  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const mi = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth()
    const growth = 1 + mi * 0.035, day = d.getDate(), wd = d.getDay(), date = ymd(d), weekend = wd === 0 || wd === 6
    const add = (desc, cat, amt, method) => out.push({ id: `s${out.length}`, date, desc, cat, amount: Math.round(amt * growth), method: method || pick(['Cash', 'Cash', 'JazzCash / Easypaisa', 'Card']) })
    if (day === 1) add('hostel rent', 'Rent & Bills', 12000, 'Bank transfer')
    if (day === 5) add('mobile load package', 'Mobile & Internet', 1000)
    if (day === 10) add('electricity bill share', 'Rent & Bills', 1800 + r() * 900)
    for (let i = 0, n = weekend ? 2 : 1 + (r() < 0.5); i < n; i++) add(pick(food), 'Food', (weekend ? 350 : 180) + r() * 420)
    if (!weekend && r() < 0.8) add(pick(travel), 'Transport', 90 + r() * 200)
    if ((wd === 5 || wd === 6) && r() < 0.45) add(pick(fun), 'Entertainment', 300 + r() * 900)
    if (r() < 0.06) add(pick(shop), 'Shopping', 900 + r() * 2500)
    if (r() < 0.07) add(pick(['photocopy notes', 'printing assignment', 'stationery', 'book']), 'Education', 80 + r() * 500)
    if (r() < 0.03) add(pick(['pharmacy medicine', 'doctor checkup']), 'Health', 300 + r() * 1200)
    if (r() < 0.03) add(pick(['laundry', 'haircut']), 'Other', 200 + r() * 400)
    if (mi === 2 && day === 14) add('semester registration fee', 'Education', 6500, 'Bank transfer')
    if (mi === 4 && day === 20) add('dinner party for birthday', 'Food', 4800, 'Card')
    if (mi === 3 && day === 9) add('laptop repair', 'Other', 9500, 'Cash')
  }
  return out
}
