// Cookie settings for the refresh token.
//
// In production the frontend (Vercel) and the backend (Render) live on
// different domains, so the browser treats every API call as "cross-site".
// A cross-site cookie is only sent if it is marked SameSite=None, and
// browsers only accept SameSite=None together with Secure (HTTPS only).
// In local development both run on localhost over plain HTTP, so we use
// SameSite=Lax and Secure=false instead.
const isProduction = process.env.NODE_ENV === "production";

export const refreshCookieOptions = {
  httpOnly: true, // JavaScript in the page can never read this cookie
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

export const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days
