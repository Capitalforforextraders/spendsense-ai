// Fixed lists used everywhere: categories, their icons and colours, payment methods, and the
// starter words that teach the AI what each category sounds like.

export const CATS = ['Food', 'Transport', 'Education', 'Rent & Bills', 'Shopping', 'Entertainment', 'Health', 'Mobile & Internet', 'Other']
export const CAT_ICON = ['food', 'car', 'book', 'house', 'bag', 'play', 'heart', 'phone', 'dots']
export const METHODS = ['Cash', 'Card', 'JazzCash / Easypaisa', 'Bank transfer']

// Validated categorical palette (dark surface): every neighbour stays distinct for colour-blind readers.
export const CAT_COLOR = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263', '#7d8899']
export const catColor = c => CAT_COLOR[Math.max(0, CATS.indexOf(c))]

// Starter vocabulary: before you add anything, the AI already knows these words.
export const SEED_WORDS = {
  'Food': 'lunch dinner breakfast biryani pizza burger cafe canteen tea chai coffee shawarma restaurant snacks grocery groceries juice fries kfc mcdonalds foodpanda bakery fruit milk bread meal paratha samosa icecream',
  'Transport': 'bus fuel petrol uber careem indrive rickshaw taxi metro train fare bike parking ride van yango',
  'Education': 'book books notes photocopy printing print stationery fee fees course semester registration pen notebook lab assignment udemy tuition exam project',
  'Rent & Bills': 'rent hostel electricity bill gas water mess room utility utilities',
  'Shopping': 'clothes shoes shirt jeans bag watch daraz amazon mall gift perfume cosmetics hoodie',
  'Entertainment': 'movie cinema netflix spotify game games gaming outing concert trip party bowling pubg steam youtube',
  'Health': 'medicine medicines pharmacy doctor clinic hospital gym checkup tablets dental',
  'Mobile & Internet': 'mobile load balance recharge package internet wifi data sim jazz zong telenor ufone',
  'Other': 'charity donation misc laundry haircut salon fine repair'
}

// Simple line icons (24x24 paths).
export const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendar: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  plus: 'M12 5v14M5 12h14', x: 'M18 6 6 18M6 6l12 12', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16', upload: 'M12 21V9M7 14l5-5 5 5M4 3h16',
  food: 'M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17.5 21V3c-2 0-3.5 2.5-3.5 6s1.5 4 3.5 4',
  car: 'M5 16V12l2-5h10l2 5v4zM5 12h14M5 16v2.5M19 16v2.5M8 14h.01M16 14h.01',
  book: 'M4 19.5V5a2 2 0 0 1 2-2h14v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H20',
  house: 'M3 21h18M5 21V9l7-5 7 5v12M10 21v-6h4v6', bag: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',
  play: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.5l5 3.5-5 3.5z',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z',
  phone: 'M8 2h8a1.5 1.5 0 0 1 1.5 1.5v17A1.5 1.5 0 0 1 16 22H8a1.5 1.5 0 0 1-1.5-1.5v-17A1.5 1.5 0 0 1 8 2zM11 18h2',
  dots: 'M5 12h.01M12 12h.01M19 12h.01', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01',
  gauge: 'M12 14l4-4M3.5 18a9 9 0 1 1 17 0', alert: 'M12 3 2 21h20zM12 10v5M12 18h.01',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12zM8.5 12h.01M12 12h.01M15.5 12h.01',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z', piggy: 'M19 9.5c1 .5 2 1.6 2 3.5h-2c-.4 1.5-1.4 2.6-2.5 3.2V19h-3v-2h-3v2h-3v-3C5.4 15 4.5 13.3 4.5 11.5 4.5 8 7.6 5.5 11.5 5.5c1.2 0 2.3.2 3.3.6L17.5 5v3zM15 10.5h.01',
  check: 'M20 6 9 17l-5-5', file: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6', cloud: 'M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1 0 8z'
}
export const icon = (name, size = 20) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`
