// Captures the README screenshots from the real app: real backend, seeded
// MongoDB, built frontend. Run by .github/workflows/readme-screenshots.yml.
//
// It first adds a few realistic complaints, votes and status changes through
// the API (so the dashboards and charts are not empty), then takes the shots.
//
//   MODE=populate  -> only add the sample data
//   MODE=shots     -> only take the screenshots
//   (unset)        -> both
// The workflow runs populate, then backend/scripts/spreadDemoDates.js, then shots,
// so the charts show complaints spread over two weeks.
//
//   BASE_URL=http://localhost:4173 API_URL=http://localhost:5000 node e2e/readme-shots.mjs

import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173';
const API_URL = process.env.API_URL || 'http://localhost:5000';
const OUT = process.env.SHOTS_DIR || 'readme-shots';
const MODE = process.env.MODE || 'all';
const PASSWORD = 'password123';

const STUDENTS = [
  'saranya23bcs179@iiitkottayam.ac.in',
  'hima23bcs86@iiitkottayam.ac.in',
  'rinu23bcs29@iiitkottayam.ac.in',
  'sruthi23bcd50@iiitkottayam.ac.in',
];
const ADMIN = 'maintenance.admin@iiitkottayam.ac.in';
const SUPER = 'superadmin@iiitkottayam.ac.in';

mkdirSync(OUT, { recursive: true });

// ---------- sample data through the real API ----------
async function api(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${data.message || ''}`);
  return data;
}
const login = async (email) => (await api('/auth/login', { method: 'POST', body: { email, password: PASSWORD } })).accessToken;

const SAMPLES = [
  // [student index, title, description]
  [0, 'Ceiling fan making loud noise', 'The ceiling fan in room 312 makes a loud grinding noise and wobbles at high speed. It feels unsafe at night.'],
  [0, 'Mosquito mesh torn in room 312', 'The mosquito mesh on the window of room 312 is torn and mosquitoes come in every night.'],
  [0, 'Hot water not available in B-block', 'There has been no hot water in the B-block second floor bathrooms since Monday morning.'],
  [1, 'Wi-Fi drops every evening', 'The hostel Wi-Fi disconnects every evening between 8 and 11 pm on the third floor, right when we study.'],
  [1, 'Unknown people entering at night', 'Outsiders were seen entering through the back gate after 11 pm. The gate was not locked and the guard was missing.'],
  [2, 'Dustbins not cleared on 2nd floor', 'The dustbins near the 2nd floor washroom have not been emptied for three days and the corridor smells.'],
  [2, 'Undercooked rice at lunch', 'The rice served at lunch today was undercooked and several students felt unwell afterwards.'],
  [3, 'Tube light flickering in study room', 'The tube light in the ground floor study room keeps flickering and makes it hard to read.'],
  // described by another student in other words: flagged as a possible duplicate
  [3, 'Wi-Fi disconnects every evening', 'The hostel Wi-Fi disconnects every evening between 8 and 11 pm on the second floor, right when we study.'],
  [3, 'LAN port not working in room 108', 'The LAN port in room 108 shows no connection, so I cannot use wired internet for my lab work.'],
];

async function populate() {
  const tokens = await Promise.all(STUDENTS.map(login));
  const created = [];
  for (const [who, title, description] of SAMPLES) {
    created.push(await api('/complaints', { token: tokens[who], method: 'POST', body: { title, description } }));
  }
  // community upvotes
  const all = (await api('/complaints?limit=100', { token: tokens[0] })).complaints || [];
  for (const c of all) {
    for (let i = 0; i < tokens.length; i++) {
      if ((c.title.length + i) % 2 === 0) await api(`/complaints/${c._id}/vote`, { token: tokens[i], method: 'PATCH' }).catch(() => {});
    }
  }
  // the admin works on a few of them
  const admin = await login(ADMIN);
  const byTitle = (t) => created.find((c) => (c.complaint || c).title === t);
  const id = (t) => (byTitle(t)?.complaint || byTitle(t))?._id;
  const moves = [
    ['Ceiling fan making loud noise', 'resolved'],
    ['Mosquito mesh torn in room 312', 'in-progress'],
    ['LAN port not working in room 108', 'in-progress'],
    ['Dustbins not cleared on 2nd floor', 'resolved'],
    ['Tube light flickering in study room', 'resolved'],
    ['Wi-Fi drops every evening', 'in-progress'],
  ];
  for (const [t, status] of moves) {
    if (id(t)) await api(`/complaints/${id(t)}/status`, { token: admin, method: 'PUT', body: { status } }).catch((e) => console.log(e.message));
  }
  console.log(`added ${created.length} complaints`);
}

if (MODE !== 'shots') await populate();
if (MODE === 'populate') process.exit(0);

// ---------- screenshots ----------
const browser = await chromium.launch();
let failed = 0;

async function shot(name, fn, contextOptions = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  try {
    await fn(page);
    await page.waitForTimeout(1200); // let charts and fade-ins finish
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`OK    ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}: ${err.message.split('\n')[0]}`);
    await page.screenshot({ path: `${OUT}/${name}-FAILED.png` }).catch(() => {});
  } finally {
    await context.close();
  }
}

async function loginAs(page, path, email) {
  await page.goto(`${BASE_URL}${path}`);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
}

await shot('landing', async (page) => {
  await page.goto(BASE_URL);
  await page.getByText(/student/i).first().waitFor({ timeout: 15000 });
});

await shot('student-dashboard', async (page) => {
  await loginAs(page, '/student-login', STUDENTS[0]);
  await page.waitForURL('**/student-dashboard', { timeout: 15000 });
  await page.getByText('Hot water not available in B-block').first().waitFor({ timeout: 15000 });
});

await shot('ai-suggestion', async (page) => {
  await loginAs(page, '/student-login', STUDENTS[0]);
  await page.waitForURL('**/student-dashboard', { timeout: 15000 });
  await page.getByRole('button', { name: /Submit a Complaint/ }).click();
  await page.getByPlaceholder('Brief description of the issue').fill('Water leaking from the bathroom ceiling');
  await page
    .getByPlaceholder(/Provide detailed information/)
    .fill('Water has been dripping from the ceiling of the 3rd floor bathroom since last night and the floor is slippery.');
  await page.getByTestId('ai-suggestion').waitFor({ timeout: 10000 });
  await page.getByTestId('ai-suggestion').scrollIntoViewIfNeeded();
});

// Admin: the dashboard top (charts) and the complaint list sorted by AI urgency
await shot('admin-dashboard', async (page) => {
  await loginAs(page, '/admin-login', ADMIN);
  await page.waitForURL('**/admin-dashboard', { timeout: 15000 });
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
});

await shot('admin-complaints-ai', async (page) => {
  await loginAs(page, '/admin-login', ADMIN);
  await page.waitForURL('**/admin-dashboard', { timeout: 15000 });
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
  await page.getByLabel('Sort complaints').selectOption('priority');
  await page.getByText(/Possible duplicate/).first().waitFor({ timeout: 10000 });
  await page.getByLabel('Search complaints').evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY - 24;
    window.scrollTo({ top, behavior: 'instant' });
  });
});

await shot('analytics', async (page) => {
  await loginAs(page, '/admin-login', ADMIN);
  await page.waitForURL('**/admin-dashboard', { timeout: 15000 });
  await page.getByText('Complaint analytics').first().waitFor({ timeout: 15000 });
  await page.getByText('Complaint analytics').first().evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY - 24;
    window.scrollTo({ top, behavior: 'instant' });
  });
});

// Superadmin: user management tab
await shot('superadmin-users', async (page) => {
  await loginAs(page, '/admin-login', SUPER);
  await page.waitForURL('**/superadmin-dashboard', { timeout: 15000 });
  await page.getByText('Broken AC in Room 204').first().waitFor({ timeout: 15000 });
  const usersTab = page.getByRole('button', { name: /^Users$/ });
  await usersTab.click();
  await page.getByText('maintenance.admin@iiitkottayam.ac.in').first().waitFor({ timeout: 10000 });
  await usersTab.evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY - 24;
    window.scrollTo({ top, behavior: 'instant' });
  });
});

await shot(
  'student-mobile',
  async (page) => {
    await loginAs(page, '/student-login', STUDENTS[0]);
    await page.waitForURL('**/student-dashboard', { timeout: 15000 });
    await page.getByText('Hot water not available in B-block').first().waitFor({ timeout: 15000 });
  },
  { ...devices['iPhone 13'] }
);

await browser.close();
if (failed) {
  console.log(`${failed} screenshot(s) failed`);
  process.exit(1);
}
