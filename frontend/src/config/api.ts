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
