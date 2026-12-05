# Deploying Trouble Trackers (free tier)

This is the free hosting setup used for the live demo. It runs the same code as the AWS setup in [AWS_Setup.md](AWS_Setup.md), just on managed platforms.

```text
 Browser ──HTTPS──▶ Vercel (React build)          https://<app>.vercel.app
    │
    └──HTTPS + cookie──▶ Render (Express API)      https://<api>.onrender.com/api
                              │
                              ├──▶ MongoDB Atlas (M0 free cluster)
                              └──▶ ImageKit (complaint images)
```

| Part | Platform | What it runs |
| --- | --- | --- |
| Frontend | Vercel | `frontend/` built with `vite build`, served as static files |
| Backend | Render (free web service) | `backend/` with `npm start` |
| Database | MongoDB Atlas (M0) | the `MONGO_URI` connection string |
| Images | ImageKit | unchanged from local setup |

Deploy in this order, because each step needs a URL from the one before: **Atlas → Render → Vercel → back to Render**.

## 1. MongoDB Atlas

1. Sign in at https://cloud.mongodb.com and create a project.
2. **Create a cluster** → choose **M0 (Free)** → pick a region close to your Render region (for example AWS Mumbai or Singapore).
3. **Database Access** → add a database user with a password. Use a password without `@ : / ?` so you do not have to URL-encode it.
4. **Network Access** → **Add IP Address** → `0.0.0.0/0` (allow from anywhere). Render's free plan has no fixed IP, so this is required. The database is still protected by the username and password.
5. **Connect** → **Drivers** → copy the connection string and add a database name before the `?`:

   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/trouble-trackers?retryWrites=true&w=majority
   ```

   This is your `MONGO_URI`. Keep it private.

### Optional: load demo data

The seed script **deletes all users, complaints and notifications** and inserts the sample data from `backend/data/mockData.js`. Run it once, from your own computer, against the new empty database:

```bash
cd backend
MONGO_URI="<your Atlas URI>" node seed.js
```

All sample accounts use the password `password123`, and that is visible in the public repo. Before you share the link, log in as the super admin and change the admin and super admin passwords, or remove those accounts, so that strangers cannot log in as an admin.

## 2. Render (backend)

### Option A: Blueprint (uses `render.yaml`)

1. https://dashboard.render.com → **New** → **Blueprint** → connect this GitHub repo.
2. Render reads `render.yaml` and creates `trouble-trackers-api`. It generates `JWT_SECRET` and `REFRESH_SECRET` for you.
3. It asks for the secret values: `MONGO_URI`, `IMAGEKIT_*`, `BREVO_API_KEY`, `EMAIL_FROM`. For `FRONTEND_URL`, enter `http://localhost:5173` for now; you will change it after step 3.

### Option B: by hand

**New** → **Web Service** → this repo, then:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
| Region | Oregon (matches `render.yaml`) |
| Instance type | Free |
| Health Check Path | `/api/health` |

Environment variables:

| Key | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas connection string |
| `JWT_SECRET` | long random string |
| `REFRESH_SECRET` | a different long random string |
| `FRONTEND_URL` | your Vercel URL (no trailing slash) |
| `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT` | from ImageKit |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | optional, see [Email with Brevo](#email-with-brevo) |
| `GEMINI_API_KEY` | optional, see [AI categorization](#ai-categorization-gemini) |

Generate a random secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Do not set `PORT`: Render sets it and the app reads it.

### Check it

Open `https://<api>.onrender.com/api/health`. You should see:

```json
{ "status": "ok", "database": "connected", "uptimeSeconds": 12, "classifier": "gemini (gemini-3.5-flash-lite)" }
```

## 3. Vercel (frontend)

1. https://vercel.com/new → import this repo.
2. **Root Directory**: `frontend`. Vercel detects Vite (build `npm run build`, output `dist`).
3. **Environment Variables**: `VITE_API_URL` = `https://<api>.onrender.com` (no `/api`, no trailing slash).
4. **Deploy**, then copy the production URL, for example `https://trouble-trackers.vercel.app`.

`VITE_API_URL` is baked into the JavaScript at build time. If you change it later, go to **Deployments** → **Redeploy**.

`frontend/vercel.json` sends every path to `index.html`, so refreshing a page such as `/student-dashboard` loads the React app instead of a Vercel 404.

## 4. Connect them

Back in Render → your service → **Environment** → set `FRONTEND_URL` to the exact Vercel URL, then save (Render redeploys). To allow more than one frontend, separate them with commas:

```text
https://trouble-trackers.vercel.app,http://localhost:5173
```

## 5. Smoke test

1. Open the Vercel URL and log in as a student.
2. Submit a complaint with an image. The image should show in the card (ImageKit).
3. Log in as an admin and change the complaint's status.
4. Refresh the page on a dashboard. You should stay on it.
5. Log out and back in.

## Email with Brevo

The backend emails a student when their complaint is registered and when an admin changes its status. It sends through [Brevo](https://www.brevo.com)'s HTTP API (`POST https://api.brevo.com/v3/smtp/email`), because Render's free plan blocks SMTP.

1. Sign up at https://www.brevo.com (free plan).
2. **Senders, Domains & Dedicated IPs** → **Senders** → **Add a sender** with the address emails should come from (your Gmail works). Click the link Brevo emails you to verify it.
3. **SMTP & API** → **API Keys** → **Generate a new API key**. Copy it (it starts with `xkeysib-`). Use an *API key*, not the SMTP key.
4. On Render → **Environment**, set `BREVO_API_KEY` to the key and `EMAIL_FROM` to the verified sender address. `EMAIL_FROM_NAME` is optional.
5. Test locally: put the same values in `backend/.env`, then run `node scripts/testEmail.js you@example.com` from `backend`.

How it behaves:

- If `BREVO_API_KEY` and `EMAIL_FROM` are set, Brevo is used.
- Otherwise, if `EMAIL_USER`/`EMAIL_PASS` are set, Gmail SMTP is used (handy locally).
- Otherwise email is skipped.
- An email failure is only logged. It never fails creating or updating a complaint.

A free address such as Gmail is fine for a demo, but some inboxes put those emails in spam. For better delivery, verify your own domain in Brevo later.

## AI categorization (Gemini)

The complaint form suggests a category, priority, one-line summary and tags while the student types, and the server classifies every new complaint for admins. It works with no key at all (keyword rules); a free Gemini key makes it smarter.

1. Go to [Google AI Studio → API keys](https://aistudio.google.com/apikey) and sign in with a Google account.
2. Click **Create API key** (pick or create a project). Copy the key. No card is needed for the free tier.
3. On Render → **Environment**, add `GEMINI_API_KEY` = the key. Save; Render redeploys.
4. Open `/api/health`: `classifier` should say `gemini (...)`. Render **Logs** also print `Complaint classifier: gemini (...)` at startup.

Never put the key in the frontend or in Vercel: only the backend calls Gemini.

- **Free quota**: Google's free tier has per-minute and per-day limits (see AI Studio → *Rate limit*). The app caches answers, asks only once the student pauses typing, limits each student to 20 suggestions a minute, and when Gemini answers `429` (quota used up) it pauses the AI for a minute and uses keyword rules. Complaints are never blocked.
- **Model**: the default is `gemini-3.5-flash-lite`. If Google retires it, set `AI_MODEL` to a current Flash-Lite model id from AI Studio.
- **Groq instead**: create a key at [console.groq.com/keys](https://console.groq.com/keys), set `GROQ_API_KEY` (and `AI_PROVIDER=groq` if a Gemini key is also set).
- **Switch the AI off**: `AI_PROVIDER=none`.

## Free-tier notes

- **Cold starts**: a free Render service sleeps after 15 minutes without traffic. The first request after that takes about a minute. Open `/api/health` a minute before a demo or interview to wake it.
- **Email**: Render's free plan blocks outbound SMTP ports, so Gmail SMTP does not work there. The app sends email through Brevo's HTTP API instead, which uses normal HTTPS. Brevo's free plan allows 300 emails a day.
- **Atlas M0**: 512 MB storage, plenty for a demo.
- **Keep it awake (optional)**: a free [UptimeRobot](https://uptimerobot.com) HTTP monitor on `https://<your-api>.onrender.com/api/health` every 5 minutes stops the service from sleeping. The frontend also pings `/api/health` as soon as the site opens, so the server starts waking while the user types.

## Speed: put the API next to the database

Every dashboard load makes several database queries, and each one travels between Render and Atlas. If Render is in Oregon and Atlas is in Mumbai, each query adds about 250 ms. Put them in the same part of the world: **Atlas Mumbai + Render Singapore**.

The live service runs in **Oregon**, so `render.yaml` says `region: oregon`. The Blueprint must name the same region as the existing service, otherwise Render's Blueprint sync fails.

Check the regions: Atlas → your cluster shows its region (e.g. `AWS / Mumbai (ap-south-1)`); Render → your service's page shows its region next to the name.

Render cannot move an existing service to another region. To switch:

1. Create a new Web Service (or Blueprint) in **Singapore** under a new name, with the same settings and environment variables. Copy `JWT_SECRET` and `REFRESH_SECRET` from the old service so nobody gets logged out.
2. Once it is live and `/api/health` says `ok`, set `VITE_API_URL` on Vercel to the new URL and redeploy the frontend.
3. Delete the old service, then change `region` (and `name`, if it changed) in `render.yaml` to match the new service so the Blueprint keeps syncing.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Browser console shows a CORS error | `FRONTEND_URL` on Render does not exactly match the Vercel URL (check `https`, no trailing slash) |
| No email arrives | Open Render **Logs**. At startup you should see `Email provider: Brevo`; if it says `none`, `BREVO_API_KEY` or `EMAIL_FROM` is missing. When a complaint is created, look for `Brevo accepted email` (sent, so check spam and Brevo > Transactional > Logs) or `Email sending error (Brevo)` |
| `Brevo responded 401` mentioning an unrecognised IP | Brevo blocks API calls from new IPs, and Render's IP changes. Brevo > Security > **Authorised IPs** → turn off IP blocking (or authorise the IP from the warning email Brevo sends you) |
| `Brevo responded 401` "Key not found" | Wrong key, or the SMTP key (`xsmtpsib-`) was used. Use an API key (`xkeysib-`) |
| `Brevo responded 400` about the sender | `EMAIL_FROM` is not a verified sender in Brevo |
| `Brevo responded 403` "not yet activated" | New Brevo account: transactional email needs activation. Contact Brevo support or finish the account profile |
| AI suggestions say "Smart suggestion" (not "AI suggestion") | No key, or the AI failed and keywords answered. Check `/api/health` → `classifier`, then Render **Logs** for `AI classification failed, using keywords instead: ...` (`400` = wrong `AI_MODEL`, `401/403` = bad key, `429` = free quota used up for now) |
| Requests go to `undefined/api/...` | `VITE_API_URL` was not set before the Vercel build. Set it and redeploy |
| Logged out after about 15 minutes | Browser blocked the cross-site refresh cookie (Safari does this). Use Chrome for the demo, or put both apps on one custom domain |
| Render deploy fails with `Missing required environment variables: ...` | The log names the empty variables. Add them under **Environment** |
| `/api/health` says `degraded` or the deploy logs `MongoDB connection error` | Wrong `MONGO_URI`, or Atlas Network Access does not allow `0.0.0.0/0` |
| 404 on refresh in the frontend | `frontend/vercel.json` missing or the Root Directory is not `frontend` |

## How the cookie setup works

Login returns a short-lived **access token** (15 minutes) that the frontend sends in the `Authorization` header, and sets a **refresh token** (7 days) in an `httpOnly` cookie that JavaScript cannot read.

Vercel and Render are on different domains, so the browser treats calls to the API as cross-site. A cross-site cookie is only sent when it is `SameSite=None`, and browsers only accept that together with `Secure` (HTTPS). `backend/config/cookies.js` uses `SameSite=None; Secure` when `NODE_ENV=production` and `SameSite=Lax` locally. CORS only allows the origins in `FRONTEND_URL`, with `credentials: true`, so other sites cannot use the cookie.

`app.set("trust proxy", 1)` is needed because Render puts a proxy in front of the app. Without it every request would appear to come from the proxy's IP, and the login rate limiter would block everyone after 10 attempts in total.
