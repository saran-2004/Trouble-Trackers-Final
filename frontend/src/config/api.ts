// Base URL of the backend, e.g. "https://trouble-trackers-api.onrender.com".
// Vite bakes VITE_* variables into the bundle at BUILD time, so on Vercel
// it must be set in Project Settings > Environment Variables before deploying.
const rawUrl = import.meta.env.VITE_API_URL as string | undefined;

if (!rawUrl) {
  console.error('VITE_API_URL is not set. API requests will fail.');
}

// Remove a trailing slash so we never build URLs like "...com//api"
export const API_BASE_URL = (rawUrl ?? '').replace(/\/+$/, '');
export const API_URL = `${API_BASE_URL}/api`;

// The free Render server goes to sleep after 15 minutes without traffic and
// takes 30-60 seconds to wake up. We send one tiny request as soon as the site
// opens, so the server is already waking while the user reads the landing page
// or types their password. It is a plain GET with no custom headers, so the
// browser sends it directly (no CORS preflight). Errors are ignored on purpose.
export function wakeUpServer(): void {
  if (!API_BASE_URL) return;
  fetch(`${API_URL}/health`, { method: 'GET' }).catch(() => {});
}
