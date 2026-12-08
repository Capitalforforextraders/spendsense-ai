# SpendSense AI

**An AI expense analyzer and budget coach.** Tell the AI your monthly budget ("my budget is 1 lakh this month") and it splits it across categories, shows how much you can save, and gives you a spending limit for every day. It also sorts expenses into categories automatically, predicts next month's spending and flags unusual expenses.

- Live site: https://spendsense-ai-app.vercel.app
- Each person signs up and gets a private dashboard. Guests can try it without an account (data stays in their browser).

## Features

| Feature | What it does |
|---|---|
| AI Budget Coach | Chat in English, Urdu or Roman Urdu. Gives a budget plan: amount per category, savings, a 7-day limit plan, goal timeline, tips. "Apply" turns it into your budgets. |
| Auto category | Naive Bayes model guesses the category while you type ("careem to uni" → Transport). |
| Forecast | Linear regression on monthly totals predicts next month, with a 95% range. |
| Unusual spending | Robust z-score (median + MAD) flags expenses far above your normal. |
| Months view | Pick any month; one bar for every date, stacked by category. Click a bar to see that day's expenses. |
| Dashboard | Budget ring, KPIs, month-by-month chart with AI forecast, category donut, AI insights, category budgets. |
| Export | Styled Excel report (.xlsx: bold coloured headers, borders, totals, 4 sheets) and plain CSV. |
| Accounts | Sign up / log in. Passwords hashed with scrypt; HttpOnly signed session cookie. |

## Technology

- **Front end:** HTML5, CSS3 (glassmorphism, animations), JavaScript (ES modules). No framework, charts are hand-made SVG.
- **Back end:** Node.js serverless functions on Vercel (`/api`).
- **Database:** Vercel Blob (private store): one JSON file per user.
- **AI:** three models written from scratch in JavaScript (`js/ai.js`) + a large language model for the chat coach (free Pollinations.ai API by default; Gemini or Claude optional) (`api/coach.js`). A rule-based planner (`js/planner.js`) works offline.
- **Excel export:** ExcelJS (loaded from a CDN when you click Export).

## Project structure

```
index.html            page shell (background, fonts, loads js/app.js)
css/styles.css        the whole design system: colours, glass cards, charts, chat, responsive layout
js/
  app.js              the app: login screen, navigation, every page, add/edit expense sheet
  ai.js               the three AI models (Naive Bayes, linear regression, anomaly detection)
  analysis.js         turns the expense list into monthly / daily / category numbers
  charts.js           SVG charts: monthly bars, daily stacked bars, donut, trend line, sparkline
  planner.js          offline budget planner (same plan format as the AI coach)
  export.js           Excel (.xlsx) report and CSV download
  storage.js          talks to the API (logged in) or the browser storage (guest)
  sample.js           generates 6 months of example student expenses
  config.js           categories, colours, icons, starter words for the classifier
api/
  signup.js login.js logout.js me.js     accounts and sessions
  data.js             load / save the logged-in user's expenses and settings
  coach.js            the AI Budget Coach (free LLM API, with fallbacks)
lib/
  auth.js             password hashing (scrypt), signed cookies, helpers
  store.js            storage: private Vercel Blob online, .data folder on your computer
dev-server.mjs        run everything locally: node dev-server.mjs
docs/                 project report and screenshots
```

## Run it on your computer

Requires Node.js 20 or newer.

```bash
npm install
node dev-server.mjs
# open http://localhost:3000
```

Locally, accounts and data are saved as files in `.data/`. The chat coach uses the same free AI API locally (internet needed).

## Deploy

The project runs on Vercel with no build step. It needs a private Vercel Blob store connected to the project (this sets `BLOB_READ_WRITE_TOKEN`). The AI coach works with no key: it uses the free Pollinations.ai text API (no account, no card). Optional: set `GEMINI_API_KEY` to use Google Gemini first, or `AI_GATEWAY_API_KEY` for Claude via Vercel AI Gateway. If no AI answers, the built-in planner (`js/planner.js`) answers.

## How the AI works (short)

1. **Naive Bayes:** counts which words appear in which category, then picks the most likely category for new words. P(c | words) ∝ P(c) · Π P(word | c), with +1 (Laplace) smoothing.
2. **Linear regression:** fits the straight line ŷ = a + b·x through the monthly totals and extends it one month. Accuracy is checked with a walk-forward backtest (MAPE).
3. **Robust z-score:** z = 0.6745 · (amount − median) / MAD per category; z > 3.5 is unusual.
4. **AI coach:** the browser sends the question plus a summary of the user's spending; the AI model returns text and a JSON plan that the app draws as cards.
