# SpendSense AI — AI-Based Personal Expense Analyzer & Predictor (Project Plan)

## Goal
A student-focused web app that records expenses, analyzes spending patterns, finds the major expense
categories and predicts future monthly expenditure from historical data.

## Pipeline
Expense Records → Data Processing → AI models → Spending Analysis → Future Prediction

## Modules (5th semester scope, all built)
1. **Expense entry** – date, amount, description, category, payment method; edit, delete, undo.
2. **Storage** – records saved in the browser (localStorage); CSV import and export.
3. **Data processing** – group by month, category and weekday; fill months with no records;
   separate complete months from the current month.
4. **AI 1: Classification** – Multinomial Naive Bayes on description words (Laplace smoothing).
   Starts from a seed word list and retrains on every saved record. Evaluated with leave-one-out accuracy.
5. **AI 2: Regression** – Ordinary least squares on the last ≤12 complete monthly totals.
   Forecast for this month and next month with a 95% range (±1.96 × residual standard error).
   Same model per category. Metrics shown: R², mean absolute error.
6. **Anomaly detection** (enhancement) – per category median + MAD; robust z-score > 3.5 = unusual.
7. **Analysis dashboard** – monthly bar chart with forecast, category share, weekday pattern,
   auto-written insights, budget alert, run-rate for the current month.

## Tech
Single HTML file: HTML + CSS + vanilla JavaScript. Algorithms written from scratch (no ML library),
so every formula can be explained in the viva. No server; works offline.

## Testing
- Sample data generator (6 months of made-up student spending) to demo all features.
- Checked in Chrome desktop and a 390px phone width; no console errors.
- Note: classifier accuracy on sample data is high because the sample descriptions repeat.
  Report accuracy on your own real records.

## Future / FYP expansion
Budget prediction per category, spending alerts by notification, SMS/bank-statement parsing,
better models (seasonal regression, random forest, LSTM), user accounts with a cloud database,
financial PDF reports and a mobile app.

## How to run / show
Open `index.html` in any browser. To share online: GitHub Pages, Netlify Drop or Vercel (see README in chat).
