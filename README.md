<div align="center">

# Trouble Trackers

**A hostel complaint management system with AI auto-categorization.**
Students raise and upvote complaints, AI sorts them by category and urgency, admins resolve them, and everyone gets notified.

[![Live demo](https://img.shields.io/badge/Live_demo-trouble--trackers--final.vercel.app-6d28d9?style=for-the-badge&logo=vercel&logoColor=white)](https://trouble-trackers-final.vercel.app)

[![Full check](https://github.com/saran-2004/Trouble-Trackers-Final/actions/workflows/full-check.yml/badge.svg)](https://github.com/saran-2004/Trouble-Trackers-Final/actions/workflows/full-check.yml)
![API tests](https://img.shields.io/badge/API_tests-122_passing-16a34a)
![Browser flows](https://img.shields.io/badge/browser_flows-14_passing-16a34a)
<br>
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-AI-8E75B2?logo=googlegemini&logoColor=white)

[Live demo](https://trouble-trackers-final.vercel.app) · [Features](#features) · [Architecture](#architecture) · [Engineering decisions](#key-engineering-decisions) · [Run locally](#run-locally) · [API](#api-overview)

</div>

![Student dashboard](docs/screenshots/readme/student-dashboard.png)

## Try it

Open **[trouble-trackers-final.vercel.app](https://trouble-trackers-final.vercel.app)** and sign in with a demo account:

| Role | Login page | Email | Password |
|---|---|---|---|
| Student | Student login | `saranya23bcs179@iiitkottayam.ac.in` | `password123` |
| Admin (maintenance) | Admin login | `maintenance.admin@iiitkottayam.ac.in` | `password123` |

> The backend runs on Render's free plan and sleeps after 15 minutes without traffic, so the first request can take up to a minute. After that it is fast.

## The problem

In a college hostel, complaints (a broken fan, Wi-Fi drops, bad mess food) usually go through WhatsApp groups or paper registers. They get lost, nobody knows who is handling them, and the same issue gets reported ten times. Trouble Trackers gives every complaint an owner, a status and a history, lets students upvote shared problems instead of reposting them, and uses AI so that admins see what is urgent first.

## Features

**Students**
- Submit a complaint with a title, description and up to 5 photos
- **AI auto-categorization while typing**: the form suggests the category, a priority, a one-line summary and tags; the category is filled in for you and you can override it
- Upvote community complaints so the most common problems rise to the top
- Track each complaint through `pending → in-progress → resolved / rejected`
- Personal analytics dashboard: your complaints by status, plus hostel-wide trends
- Notification bell and email when a complaint is registered or its status changes

**Admins**
- Analytics dashboard of all complaints with filters, search and sorting (newest, most votes, **most urgent**)
- AI priority, summary and tags on every complaint
- **Possible-duplicate flag** when another open complaint describes the same problem
- Assign complaints to an active admin, update status, broadcast notifications

**Superadmin**
- Create, edit, activate/deactivate and delete students and admins (there is no public sign-up: the hostel office creates accounts)
- Deactivating a user or changing their password logs them out everywhere

## Screenshots

| AI suggests the category while you type | Admin view: sorted by AI urgency, duplicate flagged |
|---|---|
| ![AI suggestion in the complaint form](docs/screenshots/readme/ai-suggestion.png) | ![Admin complaint list with AI priority and a possible-duplicate flag](docs/screenshots/readme/admin-complaints-ai.png) |
| **Hostel analytics** | **Superadmin: user management** |
| ![Analytics charts](docs/screenshots/readme/analytics.png) | ![Superadmin user management](docs/screenshots/readme/superadmin-users.png) |
| **Landing page** | **On a phone** |
| ![Landing page](docs/screenshots/readme/landing.png) | <img src="docs/screenshots/readme/student-mobile.png" alt="Student dashboard on a phone" width="260"> |

The screenshots are captured automatically from the real app (seeded database, real backend, built frontend) by the [README screenshots](.github/workflows/readme-screenshots.yml) workflow.

## Architecture

```mermaid
flowchart LR
    U["Browser<br/>React + TypeScript SPA"]

    subgraph Vercel
        FE["Static build<br/>(Vite)"]
    end

    subgraph Render["Render (Node 20)"]
        API["Express 5 REST API"]
        MW["Middleware<br/>JWT auth · role checks · rate limits"]
        AI["AI classifier<br/>cache · timeout · keyword fallback"]
        API --- MW
        API --- AI
    end

    DB[("MongoDB Atlas<br/>users · complaints · notifications")]
    IK["ImageKit<br/>complaint photos"]
    GM["Google Gemini<br/>category + priority"]
    BR["Brevo<br/>email API"]

    U -->|loads app| FE
    U -->|"HTTPS + JWT<br/>refresh token in httpOnly cookie"| API
    API --> DB
    API --> IK
    AI -.->|JSON output| GM
    API -.->|notifications| BR
```

**How a complaint flows through the system:** the student types a complaint, the form calls `POST /api/complaints/suggest`, the server asks Gemini for a structured JSON answer (or uses keyword rules if the AI is slow or unavailable) and the form fills in the category. On submit, the server validates the input, classifies it again (usually a cache hit), checks for duplicates, saves it to MongoDB, creates an in-app notification and sends an email. Admins see it sorted by urgency and move it through the lifecycle; each status change notifies the student.

### Code layout

```
backend/
  app.js              Express app: CORS, routes, /api/health, error handler
  config/             env validation, cookie settings
  routes/             auth, complaints, users, notifications, imageupload
  middleware/         auth (JWT), admin, superAdmin
  models/             User, Complaint, Notification (Mongoose)
  services/ai/        providers (Gemini, Groq), classifier, keyword rules, duplicate check
  utils/              ImageKit client, email sender (Brevo / Gmail)
  tests/              Jest + Supertest (122 tests)
frontend/src/
  pages/              landing, logins, student / admin / superadmin dashboards
  components/         complaint cards, analytics charts, forms, notification bell
  hooks/              data fetching, filtering, notifications
  services/           API client with silent token refresh
frontend/e2e/         Playwright browser flows and README screenshots
```

## Key engineering decisions

These are the parts I would talk about in an interview, with the reason behind each choice.

1. **Short-lived access token + refresh token in an httpOnly cookie.** The access token lives 15 minutes, so a stolen one is useless quickly. The refresh token (7 days) sits in an httpOnly cookie that JavaScript cannot read, which protects it from XSS. When the access token expires, the API client refreshes it silently and retries the request, so the user never notices.

2. **Token revocation with a `tokenVersion`.** JWTs cannot be "deleted", so each user has a version number that goes into the token. Deactivating a user or changing their password bumps the number, and every old refresh token stops working immediately.

3. **Ownership comes from the token, never from the request.** `GET /api/complaints/mine` reads the student's id from the verified JWT, so a student cannot ask for someone else's complaints by changing a parameter. Role middleware guards admin and superadmin routes, and students can only edit their own complaints.

4. **AI that can never block a complaint.** The classifier asks Gemini for strict JSON, validates every field against fixed lists (5 categories, 4 priorities), and gives up after 8 seconds. Results are cached, rate-limit errors trigger a back-off, and any failure falls back to a keyword classifier. With no API key at all, the app still works. The key stays on the server, never in the browser. The provider sits behind a small wrapper, so switching to Groq is one environment variable.

5. **Two kinds of duplicate handling.** The same student submitting the exact same complaint twice in a week gets a `409`. Different students describing the same problem (word-overlap similarity of 0.45 or more, same category, still open, last 14 days) get a *possible duplicate* flag for the admin instead of a rejection, because blocking a real report is worse than showing a duplicate.

6. **Rate limits tuned for a campus.** The whole hostel can share one public IP, so the login limiter counts only *failed* attempts (10 per 15 minutes) instead of all logins. The AI suggestion endpoint is limited per user (20 per minute) to protect the free AI quota.

7. **Email over HTTP, not SMTP.** Render's free plan blocks SMTP ports, so notification emails go through Brevo's HTTPS API (Gmail SMTP is kept as a local fallback). Email failures are logged and never fail the request.

8. **Cross-site cookies done right.** The frontend (Vercel) and API (Render) are on different sites, so the refresh cookie uses `SameSite=None; Secure` in production, and CORS only allows the configured frontend origin with credentials.

9. **Tests against a real database, not mocks.** The 122 API tests run against a real MongoDB in CI; only the outside services (ImageKit, Brevo, the AI) are mocked. A second stage seeds the database, starts the real backend and the built frontend, and drives 14 user flows in a headless browser, including an expired-token refresh and role-access checks.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide icons |
| Backend | Node.js 20, Express 5, REST API |
| Database | MongoDB Atlas, Mongoose (indexes on the hot queries) |
| Auth | JWT access + refresh tokens, httpOnly cookies, bcrypt, token versioning |
| AI | Google Gemini (structured JSON output), Groq optional, keyword-rule fallback |
| Media | ImageKit (JPEG/PNG/WEBP, 5 MB, up to 5 per complaint, deleted with the complaint) |
| Email | Brevo HTTP API (Nodemailer + Gmail locally) |
| Security | express-rate-limit, role middleware, CORS allow-list, input validation |
| Testing | Jest, Supertest, Playwright |
| CI/CD | GitHub Actions; Vercel and Render deploy from `main` |
| Hosting | Vercel (frontend), Render (API), MongoDB Atlas (database) |

## Run locally

**Prerequisites:** Node.js 20+, a MongoDB database (local or a free Atlas cluster), and an ImageKit account for photo uploads. Email and AI keys are optional.

```bash
git clone https://github.com/saran-2004/Trouble-Trackers-Final.git
cd Trouble-Trackers-Final

# 1. Backend
cd backend
npm install
cp .env.example .env      # fill in MONGO_URI, JWT secrets and ImageKit keys
node seed.js              # sample users and complaints (wipes the database!)
npm run dev               # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5000
npm run dev               # http://localhost:5173
```

All seeded accounts use the password `password123` (for example `superadmin@iiitkottayam.ac.in`).

### Environment variables

**Backend** (`backend/.env`, all documented in [`.env.example`](backend/.env.example)):

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET`, `REFRESH_SECRET` | yes | Two different long random strings |
| `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT` | yes | Photo uploads |
| `FRONTEND_URL` | yes | Allowed CORS origin(s), comma-separated |
| `PORT`, `NODE_ENV` | no | `NODE_ENV=production` turns on secure cross-site cookies |
| `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` | no | Notification emails (or `EMAIL_USER` / `EMAIL_PASS` for Gmail locally) |
| `GEMINI_API_KEY` or `GROQ_API_KEY` | no | AI categorization; without a key, keyword rules are used |
| `AI_PROVIDER`, `AI_MODEL`, `AI_TIMEOUT_MS` | no | Choose provider/model, timeout (default 8000 ms) |
| `MONGO_URI_TEST` | tests only | Database used by `npm test` |

**Frontend** (`frontend/.env`): `VITE_API_URL`, the backend's base URL without `/api`.

## API overview

All routes are under `/api`. 🔒 = logged in, 🛠 = admin or superadmin, 👑 = superadmin only.

| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/auth/login` | public | Log in, returns an access token and sets the refresh cookie |
| POST | `/auth/refresh` | cookie | New access token from the refresh cookie |
| POST | `/auth/logout` | public | Clears the refresh cookie |
| GET | `/complaints` | 🔒 | Paginated list with filters and sorting (max 100 per page) |
| GET | `/complaints/mine` | 🔒 | The logged-in student's own complaints |
| GET | `/complaints/:id` | 🔒 | One complaint |
| POST | `/complaints/suggest` | 🔒 | AI category, priority, summary and tags for a draft (20/min) |
| POST | `/complaints` | 🔒 | Create a complaint (validated, classified, duplicate-checked, max 5 a day) |
| PUT | `/complaints/:id` | 🔒 owner | Edit your own complaint |
| PATCH | `/complaints/:id/vote` | 🔒 | Toggle your upvote |
| PUT | `/complaints/:id/assign` | 🛠 | Assign to an active admin |
| PUT | `/complaints/:id/status` | 🛠 | Change status, notifies the student |
| DELETE | `/complaints/:id` | 🛠 | Delete, also removes its photos from ImageKit |
| POST | `/images/upload-images` | 🔒 | Upload up to 5 photos |
| GET | `/notifications/my-notifications` | 🔒 | Your notifications |
| PUT | `/notifications/:id/mark-read`, `/notifications/mark-all-read` | 🔒 | Mark as read |
| DELETE | `/notifications/:id` | 🔒 | Delete a notification |
| POST | `/notifications`, `/notifications/send-multiple` | 🛠 | Send notifications |
| GET | `/users`, `/users/:id` | 🛠 / 🔒 | List users, get one user |
| POST, PATCH, DELETE | `/users`, `/users/:id`, `/users/:id/toggle-status` | 👑 | Manage accounts |
| GET | `/health` | public | Database status and which classifier is active |

Errors always come back as JSON `{ "message": "..." }` with a matching status code (400 validation, 401 not logged in or expired token, 403 wrong role, 404, 409 duplicate, 429 rate limit).

## Testing

```bash
cd backend && npm test      # 122 Jest + Supertest tests, needs MongoDB at MONGO_URI_TEST
```

- **API tests** ([`api.e2e.test.js`](backend/tests/api.e2e.test.js)) cover every endpoint: validation errors, role checks, students only seeing and editing their own data, token refresh and revocation, duplicates, rate limits.
- **AI classifier tests** ([`classifier.test.js`](backend/tests/classifier.test.js)) check JSON validation, the fallback, caching and duplicate scoring without calling a real AI.
- **Browser flows** ([`flows.mjs`](frontend/e2e/flows.mjs)): 14 Playwright flows against the real app, from login and complaint submission with a photo to silent token refresh and an admin status change reaching the student.

The [Full check](.github/workflows/full-check.yml) workflow runs all of it on every push and pull request, with a real MongoDB service container.

## Deployment

| Part | Platform | Config |
|---|---|---|
| Frontend | Vercel | [`frontend/vercel.json`](frontend/vercel.json) (SPA rewrites), `VITE_API_URL` |
| API | Render (free web service, Singapore) | [`render.yaml`](render.yaml), health check on `/api/health` |
| Database | MongoDB Atlas (free M0 cluster) | `MONGO_URI` on Render |

Step-by-step guide, including the free-tier gotchas: [DEPLOYMENT.md](DEPLOYMENT.md). The original team deployment on AWS (S3 + CloudFront + EC2 + Nginx + PM2) is documented in [AWS_Setup.md](AWS_Setup.md).

## Limitations and future work

- Notifications are fetched on demand; real-time delivery with WebSockets is not implemented yet
- The free Render instance sleeps when idle (slow first request) and runs a single instance
- Safari can block the cross-site refresh cookie; serving the frontend and API from one custom domain would fix it
- Ideas: QR codes on hostel rooms for one-tap complaints, resolution-time SLAs, a read-only demo mode

## Credits

Built by the Trouble Trackers team. The team's original repository is [clearlynew/Trouble-Trackers-Final](https://github.com/clearlynew/Trouble-Trackers-Final). This repository is maintained by Saranya Kamaraj and continues the project from that codebase, adding the AI categorization, analytics dashboards, security hardening, test suite and CI, and the Vercel/Render deployment.
