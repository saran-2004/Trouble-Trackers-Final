# Trouble Trackers: Hostel Complaint Management System

A full-stack MERN (TypeScript) web app for registering, tracking and resolving hostel complaints. Students raise and upvote complaints, admins are assigned and resolve them, and a superadmin manages users. Deployed on AWS (EC2, S3, CloudFront).

Built as a 4-person academic team project.

## Features

**Students**
- Submit complaints with a category, description and image attachments
- **AI auto-categorization**: while typing, AI suggests the category, priority, a one-line summary and tags; the category is filled in and the student can accept or override it
- Duplicate detection: a very similar recent complaint is rejected with a `409`
- Upvote complaints so the most-affected issues rise to the top; sort by votes or recency
- Track status: pending, in-progress, resolved, rejected
- Paginated complaint board and personal history

**Admins**
- Paginated dashboard of complaints
- AI priority (urgent / high / medium / low), summary and tags on every complaint; sort by "Most Urgent"
- Possible-duplicate flag when another open complaint describes the same problem (flagged, never blocked)
- Assign complaints to an active admin; update status
- Broadcast notifications to multiple recipients

**Superadmin**
- Create, edit, activate/deactivate and delete users and admins

**System**
- AI behind a small provider wrapper (Google Gemini by default, Groq optional): structured JSON output, validated against fixed lists, with a timeout, a cache and a keyword-rule fallback, so it works with no API key and never blocks a complaint
- Role-based access control (student / admin / superadmin) enforced in middleware
- Email confirmation on submission, plus in-app notifications on status changes
- Images are removed from ImageKit when a complaint is deleted

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, custom hooks |
| Backend | Node.js, Express, REST API |
| Database | MongoDB Atlas, Mongoose |
| Auth | JWT access + refresh tokens, bcrypt |
| Media / email | ImageKit, Brevo email API (Nodemailer + Gmail locally) |
| AI | Google Gemini API (free tier, structured JSON output); Groq optional; keyword-rule fallback |
| Testing | Jest, Supertest |
| Deployment | AWS EC2 + Nginx + PM2, S3, CloudFront |

## Architecture

```
Browser
   │  HTTPS
   ▼
CloudFront ──── /*      ──▶ S3 (Vite production build)
   │
   └────────── /api/*  ──▶ EC2: Nginx ──▶ Express (PM2) ──▶ MongoDB Atlas
```

CloudFront serves the React build from S3 and forwards `/api/*` to the backend on EC2, so the browser talks to a single HTTPS origin. Full step-by-step deployment notes, including the problems hit along the way, are in [AWS_Setup.md](AWS_Setup.md).

Code layout:

```
backend/
  app.js            Express app, CORS, route mounting
  routes/           auth, complaints, users, notifications, imageupload
  middleware/       auth (JWT), admin, superAdmin
  models/           User, Complaint, Notification
  services/ai/      complaint classifier: LLM providers, keyword fallback, duplicate check
  tests/            Jest + Supertest
frontend/src/
  pages/            Landing, student/admin/superadmin dashboards, logins
  components/       complaint cards, filters, modals, notification panel
  hooks/            data fetching, filtering, notifications
  services/         API client layer
```

## Security

- Passwords hashed with bcrypt
- Access tokens expire in 15 minutes, refresh tokens in 7 days
- Login limited to 10 attempts per 15 minutes per IP (`express-rate-limit`)
- Route protection through role middleware; students can only edit their own complaints, and only superadmins can manage users
- CORS restricted to the configured `FRONTEND_URL`
- Secrets live in environment variables; `.env` is not committed

## Tests

Six automated tests (Jest + Supertest) cover authentication and permission rules:

- valid login returns a token; wrong password is rejected
- unauthenticated complaint creation is rejected
- a student cannot edit another student's complaint
- a non-admin cannot create users
- assigning a complaint to an inactive admin is rejected

They cover access control, not every endpoint. Frontend tests are not included.

## Run locally

Prerequisites: Node.js 20+, a MongoDB instance (local or Atlas), an ImageKit account, and optionally a Brevo account for notification emails.

```bash
git clone https://github.com/clearlynew/Trouble-Trackers-Final.git
cd Trouble-Trackers-Final

# backend
cd backend
npm install
cp .env.example .env     # fill in the values
npm run dev              # http://localhost:5000

# frontend (new terminal)
cd frontend
npm install
npm run dev
```

Backend environment variables (see `backend/.env.example`): `PORT`, `MONGO_URI`, `JWT_SECRET`, `REFRESH_SECRET`, `JWT_EXPIRE`, `NODE_ENV`, `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` (or `EMAIL_USER`/`EMAIL_PASS` for local Gmail), `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`, `FRONTEND_URL`, and optionally `GEMINI_API_KEY` / `GROQ_API_KEY`, `AI_PROVIDER`, `AI_MODEL`, `AI_TIMEOUT_MS` for AI categorization.

Frontend environment variables (see `frontend/.env.example`): `VITE_API_URL`, the backend's base URL (for example `http://localhost:5000`).

Seed sample data with `node seed.js` from `backend/`. Run the tests with `npm test` from `backend/` (needs a local MongoDB for `MONGO_URI_TEST`).

## Deployment

- **Free tier (Vercel + Render + MongoDB Atlas):** step by step in [DEPLOYMENT.md](DEPLOYMENT.md). `render.yaml` and `frontend/vercel.json` hold the platform config.
- **AWS (S3 + CloudFront + EC2 + Nginx + PM2):** see [AWS_Setup.md](AWS_Setup.md).

The backend exposes `GET /api/health` (reports whether MongoDB is connected) for uptime checks.

## Limitations and future work

- Notifications are fetched on demand; real-time delivery (WebSockets) is not implemented
- The backend runs on a single instance (Render free tier or one EC2 instance) with no autoscaling; the free Render instance sleeps when idle and cannot send SMTP email
- Ideas: QR-code complaint registration, analytics on resolution time and complaint trends


## Credits

Built by the Trouble Trackers team. The team's original repository is [clearlynew/Trouble-Trackers-Final](https://github.com/clearlynew/Trouble-Trackers-Final). This repository is maintained by Saranya Kamaraj and continues the project from that codebase.
