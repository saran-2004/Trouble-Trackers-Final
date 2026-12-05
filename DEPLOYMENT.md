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
3. It asks for the secret values: `MONGO_URI`, `IMAGEKIT_*`, `EMAIL_*`. For `FRONTEND_URL`, enter `http://localhost:5173` for now; you will change it after step 3.

### Option B: by hand

**New** → **Web Service** → this repo, then:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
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
| `EMAIL_USER`, `EMAIL_PASS` | optional, see the email note below |

Generate a random secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Do not set `PORT`: Render sets it and the app reads it.

### Check it

Open `https://<api>.onrender.com/api/health`. You should see:

```json
{ "status": "ok", "database": "connected", "uptimeSeconds": 12 }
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

## Free-tier notes

- **Cold starts**: a free Render service sleeps after 15 minutes without traffic. The first request after that takes about a minute. Open `/api/health` a minute before a demo or interview to wake it.
- **Email**: Render's free plan blocks outbound SMTP ports, so Gmail notifications are not sent from a free instance. The app keeps working: the email call times out after about 10 seconds and is only logged. Email works locally and on a paid Render instance. Leaving `EMAIL_USER`/`EMAIL_PASS` empty skips email entirely.
- **Atlas M0**: 512 MB storage, plenty for a demo.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Browser console shows a CORS error | `FRONTEND_URL` on Render does not exactly match the Vercel URL (check `https`, no trailing slash) |
| Requests go to `undefined/api/...` | `VITE_API_URL` was not set before the Vercel build. Set it and redeploy |
| Logged out after about 15 minutes | Browser blocked the cross-site refresh cookie (Safari does this). Use Chrome for the demo, or put both apps on one custom domain |
| Render deploy fails with `Missing required environment variables: ...` | The log names the empty variables. Add them under **Environment** |
| `/api/health` says `degraded` or the deploy logs `MongoDB connection error` | Wrong `MONGO_URI`, or Atlas Network Access does not allow `0.0.0.0/0` |
| 404 on refresh in the frontend | `frontend/vercel.json` missing or the Root Directory is not `frontend` |

## How the cookie setup works

Login returns a short-lived **access token** (15 minutes) that the frontend sends in the `Authorization` header, and sets a **refresh token** (7 days) in an `httpOnly` cookie that JavaScript cannot read.

Vercel and Render are on different domains, so the browser treats calls to the API as cross-site. A cross-site cookie is only sent when it is `SameSite=None`, and browsers only accept that together with `Secure` (HTTPS). `backend/config/cookies.js` uses `SameSite=None; Secure` when `NODE_ENV=production` and `SameSite=Lax` locally. CORS only allows the origins in `FRONTEND_URL`, with `credentials: true`, so other sites cannot use the cookie.

`app.set("trust proxy", 1)` is needed because Render puts a proxy in front of the app. Without it every request would appear to come from the proxy's IP, and the login rate limiter would block everyone after 10 attempts in total.
