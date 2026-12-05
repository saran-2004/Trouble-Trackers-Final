// Browser check of the main user flows against a real backend + seeded MongoDB.
//
// Needs: backend on API_URL (seeded with `node seed.js`), the built frontend
// served on BASE_URL (`npm run build && npx vite preview`), and Playwright.
// ImageKit is not called for real: the upload request is answered by a stub.
//
//   BASE_URL=http://localhost:4173 API_URL=http://localhost:5000 node e2e/flows.mjs

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173';
const API_URL = process.env.API_URL || 'http://localhost:5000';
const SHOTS = process.env.SHOTS_DIR || 'e2e-screenshots';
const PASSWORD = 'password123';
const JWT_SECRET = process.env.JWT_SECRET;

// Same payload as a real access token, signed with the server's secret, but already expired
function expiredCopy(token) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ ...payload, iat: now - 3600, exp: now - 60 })}`;
  return `${body}.${createHmac('sha256', JWT_SECRET).update(body).digest('base64url')}`;
}
const STUDENT = 'hima23bcs86@iiitkottayam.ac.in';
const ADMIN = 'maintenance.admin@iiitkottayam.ac.in';
const SUPER = 'superadmin@iiitkottayam.ac.in';

mkdirSync(SHOTS, { recursive: true });

const results = [];
const browser = await chromium.launch();

async function flow(name, fn) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await fn(page, context);
    if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
    results.push({ name, ok: true });
    console.log(`PASS  ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    console.log(`FAIL  ${name}\n      ${err.message.split('\n')[0]}`);
  } finally {
    const file = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await page.screenshot({ path: `${SHOTS}/${file}.png`, fullPage: false }).catch(() => {});
    await context.close();
  }
}

async function loginAs(page, path, email) {
  await page.goto(`${BASE_URL}${path}`);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
}

// ---------------------------------------------------------------------------
await flow('Landing page loads', async (page) => {
  await page.goto(BASE_URL);
  await page.getByText(/student/i).first().waitFor({ timeout: 15000 });
});

await flow('Student login with wrong password shows an error', async (page) => {
  await page.goto(`${BASE_URL}/student-login`);
  await page.locator('input[type="email"]').fill(STUDENT);
  await page.locator('input[type="password"]').fill('wrong-password');
  await page.locator('button[type="submit"]').click();
  await page.getByText(/invalid credentials/i).waitFor({ timeout: 10000 });
  if (!page.url().includes('/student-login')) throw new Error('left the login page');
});

await flow('Student logs in and sees own and community complaints', async (page) => {
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard', { timeout: 15000 });
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
  await page.getByText('WiFi Connection Issues').first().waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: /Notifications, \d+ unread/ }).waitFor();
});

await flow('Student submits a complaint with a photo', async (page) => {
  // Stand-in for ImageKit so no real upload happens
  await page.route('**/api/images/upload-images', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ images: [{ url: 'https://placehold.co/600x400.png', fileId: 'e2e-file' }] }),
    })
  );
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard');
  await page.getByRole('button', { name: /Submit a Complaint/ }).click();
  await page.getByPlaceholder('Brief description of the issue').fill('E2E: Corridor light broken');
  await page.locator('#domain').selectOption('Maintenance');
  await page.getByPlaceholder(/Provide detailed information/).fill('The corridor light near room 210 has been off for two days.');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'light.png',
    mimeType: 'image/png',
    buffer: Buffer.from('89504e470d0a1a0a', 'hex'),
  });
  await page.getByRole('button', { name: /^Submit Complaint$/ }).click();
  await page.getByText('E2E: Corridor light broken').first().waitFor({ timeout: 15000 });
});

await flow('AI suggests the category while the student types', async (page) => {
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard');
  await page.getByRole('button', { name: /Submit a Complaint/ }).click();
  await page.getByPlaceholder('Brief description of the issue').fill('E2E: Mess dinner was stale');
  await page.getByPlaceholder(/Provide detailed information/).fill('Rice and curry at dinner were stale and spoiled.');
  // No AI key in CI, so the keyword fallback answers: same UI, same flow
  await page.getByTestId('ai-suggestion').getByText('Food').first().waitFor({ timeout: 10000 });
  const picked = await page.locator('#domain').inputValue();
  if (picked !== 'Food') throw new Error(`category was not auto-filled (got "${picked}")`);
  // the student can still override it
  await page.locator('#domain').selectOption('Cleanliness');
  await page.getByRole('button', { name: /Use Food/ }).waitFor();
  await page.getByRole('button', { name: /^Submit Complaint$/ }).click();
  await page.getByText('E2E: Mess dinner was stale').first().waitFor({ timeout: 15000 });
});

await flow('Student upvotes a community complaint', async (page) => {
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard');
  const card = page.locator('article, div').filter({ hasText: 'WiFi Connection Issues' }).filter({ has: page.locator('button[aria-pressed]') }).last();
  const btn = card.locator('button[aria-pressed]');
  await btn.waitFor({ timeout: 15000 });
  const before = await btn.getAttribute('aria-pressed');
  await btn.click();
  await page.waitForFunction(
    ([el, prev]) => el.getAttribute('aria-pressed') !== prev,
    [await btn.elementHandle(), before],
    { timeout: 10000 }
  );
});

await flow('Expired access token is refreshed silently', async (page) => {
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard');
  // Replace the access token with an expired one; the refresh cookie stays.
  const expired = expiredCopy(await page.evaluate(() => localStorage.getItem('token')));
  await page.evaluate((t) => localStorage.setItem('token', t), expired);
  const refreshed = page.waitForResponse((r) => r.url().endsWith('/api/auth/refresh') && r.status() === 200, { timeout: 15000 });
  await page.reload();
  await refreshed;
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
  if (!page.url().includes('student-dashboard')) throw new Error('was sent away from the dashboard');
});

await flow('Student logout returns to the landing page', async (page) => {
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard');
  await page.getByRole('button', { name: /Logout/ }).click();
  await page.waitForURL((u) => !u.pathname.includes('dashboard'), { timeout: 10000 });
  const token = await page.evaluate(() => localStorage.getItem('token'));
  if (token) throw new Error('token still stored after logout');
});

await flow('Logged-out visitor cannot open a dashboard', async (page) => {
  await page.goto(`${BASE_URL}/superadmin-dashboard`);
  await page.waitForURL((u) => !u.pathname.includes('dashboard'), { timeout: 10000 });
});

await flow('Student cannot open the admin dashboards', async (page) => {
  await loginAs(page, '/student-login', STUDENT);
  await page.waitForURL('**/student-dashboard');
  await page.goto(`${BASE_URL}/admin-dashboard`);
  await page.waitForURL((u) => !u.pathname.includes('admin-dashboard'), { timeout: 10000 });
});

await flow('Student account is refused on the admin login', async (page) => {
  await loginAs(page, '/admin-login', STUDENT);
  await page.getByText(/denied|permission|not an admin/i).first().waitFor({ timeout: 10000 });
});

await flow('Admin logs in and sees all complaints', async (page) => {
  await loginAs(page, '/admin-login', ADMIN);
  await page.waitForURL('**/admin-dashboard', { timeout: 15000 });
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
  await page.getByText('E2E: Corridor light broken').first().waitFor({ timeout: 15000 });
});

await flow('Superadmin logs in and sees the dashboard', async (page) => {
  await loginAs(page, '/admin-login', SUPER);
  await page.waitForURL('**/superadmin-dashboard', { timeout: 15000 });
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
});

// Admin actions through the API with a real browser session cookie, so the
// check does not depend on the admin dashboard layout (being redesigned).
await flow('Admin status change reaches the student', async (page) => {
  await loginAs(page, '/admin-login', ADMIN);
  await page.waitForURL('**/admin-dashboard');
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const list = await (await fetch(`${API_URL}/api/complaints?limit=100`, { headers: { Authorization: `Bearer ${token}` } })).json();
  const target = list.complaints.find((c) => c.title === 'E2E: Corridor light broken');
  if (!target) throw new Error('E2E complaint not found');
  const res = await fetch(`${API_URL}/api/complaints/${target._id}/status`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'resolved' }),
  });
  if (res.status !== 200) throw new Error(`status update returned ${res.status}`);

  const student = await page.context().browser().newContext();
  const sp = await student.newPage();
  await loginAs(sp, '/student-login', STUDENT);
  await sp.waitForURL('**/student-dashboard');
  await sp.getByRole('button', { name: /Notifications, \d+ unread/ }).click();
  await sp.getByText(/is now resolved/).first().waitFor({ timeout: 10000 });
  await student.close();
});

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} browser flows passed`);
process.exit(failed.length ? 1 : 0);
