# Budgetly Server

Simple Node.js + Express + Mongoose backend for the Budgetly budget tracker.

## Local Development

1. Copy `.env.example` to `.env` and fill in your values (never commit `.env`).
2. Install packages:
   ```bash
   npm install
   ```
3. Create collections and indexes in MongoDB Atlas:
   ```bash
   npm run setup:db
   ```
4. (Optional) Add your email to `SEED_EMAIL` in `.env` and create demo data (safe to run multiple times without creating duplicates):
   ```bash
   npm run seed
   ```
5. Start the server:
   ```bash
   npm start
   ```

## Useful Scripts

- `npm run test:db` — tests the MongoDB Atlas connection.
- `npm run test:isolation` — verifies two users cannot see, edit, or delete each other's data.
- `npm run seed` — seeds a demo user (`SEED_EMAIL`), a 20,000 PHP budget, 10 expenses, and a bill due tomorrow.

## Deploying to Render

1. Push your repository to GitHub (make sure `server/.env` is **not** committed — it is listed in `.gitignore`).
2. In [Render](https://render.com), click **New → Web Service** and connect your GitHub repository.
3. Configure the service:
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add these **Environment Variables** in Render's **Environment** tab:

| Variable | Value / Description |
| :--- | :--- |
| `PORT` | `5000` (or leave default; Render injects `PORT` automatically) |
| `MONGODB_URI` | Your MongoDB Atlas connection string pointing to `/budgetly` |
| `JWT_SECRET` | Long random secret string for signing login tokens |
| `INTERNAL_API_KEY` | Different long random secret string for Make.com (`x-api-key`) |
| `CLIENT_URL` | Your frontend URL (e.g. `https://your-budgetly-app.netlify.app`) |
| `TIMEZONE` | IANA timezone for "Sunday" and "tomorrow" (optional; falls back to `DEFAULT_TIMEZONE`, then `Asia/Manila`) |
| `DEFAULT_TIMEZONE` | Fallback timezone if `TIMEZONE` is not set (defaults to `Asia/Manila`) |
| `RATES_MAX_AGE_HOURS` | `12` |

5. In MongoDB Atlas **Network Access**, make sure Render can reach your cluster (either allow Render's outbound IPs or `0.0.0.0/0` with strong database credentials).
6. Click **Create Web Service** and check `https://<your-render-url>/health` — it should return `{"ok":true,"database":"connected"}`.

> **Note about Render's Free Plan:** Free Web Services automatically **sleep after 15 minutes of inactivity**. The first request after sleeping can take **30–50 seconds** to wake the server up. When setting up your daily Make.com scenario to call `GET /internal/daily-emails`, give the HTTP module a timeout of at least 60 seconds (or add a quick `/health` wake-up ping right before it).

## Testing Make.com Daily Emails Safely

Use `dryRun=true` so nothing is saved to `email_logs` while testing, or `force=weekly|bill|budget&email=...` to preview a specific email right away:

```bash
curl -H "x-api-key: YOUR_INTERNAL_API_KEY" \
  "http://localhost:5000/internal/daily-emails?dryRun=true"

curl -H "x-api-key: YOUR_INTERNAL_API_KEY" \
  "http://localhost:5000/internal/daily-emails?dryRun=true&force=weekly&email=user@example.com"
```
