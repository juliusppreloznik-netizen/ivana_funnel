# IVANA Revenue Diagnostic

Landing page + 14-question diagnostic + results teardown for IVANA. Static site (no build step) with one Vercel function for leads.

## Files
- `index.html`: landing page and the full-screen diagnostic container
- `assets/config.js`: **edit here first.** Claims needing sign-off, booking URL, benchmarks, estimate assumptions
- `assets/questions.js`: the question set (Act 1 proud, Act 2 operations, Act 3 admissions)
- `assets/scoring.js`: five-lever scoring (Fill, Show, Convert, Return, Visibility), blind spots, #1 constraint, dollar estimate, results copy
- `assets/app.js`: quiz engine, lead gate, results page, tracking hooks
- `assets/styles.css`: IVANA brand tokens (dark theme, Inter, taupe, one violet moment)
- `api/lead.js`: receives leads and forwards them to `LEAD_WEBHOOK_URL`

## Setup
1. In Vercel, set `LEAD_WEBHOOK_URL` (Zapier / Make / GHL / n8n webhook) to receive leads.
2. In `assets/config.js`, set `bookingUrl` to the real calendar link (Calendly links get name and email prefilled).
3. Review the two flagged claims in `config.claims` before running paid traffic.
4. Add the Meta pixel / GA snippet to `index.html`; the app already fires `diagnostic_start`, `diagnostic_answer`, `diagnostic_lead`, `diagnostic_book_click`.

`/?start=1` opens the diagnostic directly (useful for ads that skip the landing page).

## Local preview
`python3 -m http.server` then open http://localhost:8000 (the lead POST only works on Vercel).
