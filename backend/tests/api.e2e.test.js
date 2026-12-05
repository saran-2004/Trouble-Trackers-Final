// End-to-end API tests: every endpoint of the real Express app (app.js),
// against a real MongoDB test database.
//
// Outside services are faked so the tests are free, fast and repeatable:
// - ImageKit (image upload/delete) is replaced with a jest mock module
// - Brevo (email) is an HTTPS call through fetch, so global fetch is mocked
//
// Run with: npm test   (needs MongoDB at MONGO_URI_TEST)

import { jest } from "@jest/globals";

// ---- fake outside services (must be set up before the app is imported) ----
const imagekitMock = {
  upload: jest.fn(async ({ fileName }) => ({
    url: `https://ik.imagekit.io/dummy/complaints/${fileName}`,
    fileId: `file_${fileName}`,
  })),
  deleteFile: jest.fn(async () => ({})),
};
jest.unstable_mockModule("../utils/imagekit.js", () => ({ default: imagekitMock }));

process.env.BREVO_API_KEY = "test-brevo-key";
process.env.EMAIL_FROM = "noreply@test.local";
const fetchMock = jest.fn(async () => new Response(JSON.stringify({ messageId: "m1" }), { status: 201 }));
globalThis.fetch = fetchMock;

const { default: request } = await import("supertest");
const { default: mongoose } = await import("mongoose");
const { default: jwt } = await import("jsonwebtoken");
const { default: bcrypt } = await import("bcrypt");
const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Complaint } = await import("../models/Complaint.js");
const { default: Notification } = await import("../models/Notification.js");

const PASSWORD = "password123";
const ORIGIN = "http://localhost:5173";

// users created in beforeAll
const u = {};
// access tokens for each user
const t = {};

const sign = (user, opts = { expiresIn: "15m" }) =>
  jwt.sign(
    { user: { _id: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion ?? 0 } },
    process.env.JWT_SECRET,
    opts
  );

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// Each login uses its own fake client IP so the login rate limiter
// (10 per 15 min per IP) only kicks in for the test that checks it.
let ipCounter = 1;
const login = (email, password = PASSWORD) =>
  request(app)
    .post("/api/auth/login")
    .set("X-Forwarded-For", `10.0.0.${ipCounter++}`)
    .send({ email, password });

const refreshCookieFrom = (res) =>
  (res.headers["set-cookie"] || []).find((c) => c.startsWith("refreshToken="));

const emailsSentTo = (address) =>
  fetchMock.mock.calls.filter(([url, init]) => {
    if (!String(url).includes("brevo")) return false;
    const body = JSON.parse(init.body);
    return body.to.some((r) => r.email === address);
  });

const waitForEmails = () => new Promise((r) => setTimeout(r, 50));

const newComplaint = (token, overrides = {}) =>
  request(app)
    .post("/api/complaints")
    .set(bearer(token))
    .send({
      title: `Fan not working ${Math.random()}`,
      description: "The ceiling fan in my room stopped working.",
      domain: "Maintenance",
      images: [],
      ...overrides,
    });

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI_TEST.replace(/\/[^/]*$/, "/hostel_e2e_test"));
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Complaint.init(), Notification.init()]);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const make = (key, data) =>
    User.create({ passwordHash, status: "active", ...data }).then((doc) => (u[key] = doc));

  await Promise.all([
    make("alice", { name: "Alice", email: "alice@test.com", role: "student", room: "A-101" }),
    make("bob", { name: "Bob", email: "bob@test.com", role: "student", room: "B-202" }),
    make("limitStudent", { name: "Busy", email: "busy@test.com", role: "student" }),
    make("admin", { name: "Maint Admin", email: "admin@test.com", role: "admin", category: "Maintenance" }),
    make("admin2", { name: "Food Admin", email: "food@test.com", role: "admin", category: "Food" }),
    make("inactiveAdmin", { name: "Old Admin", email: "old@test.com", role: "admin", status: "inactive" }),
    make("inactiveStudent", { name: "Gone", email: "gone@test.com", role: "student", status: "inactive" }),
    make("super", { name: "Super", email: "super@test.com", role: "superadmin" }),
  ]);
  for (const k of Object.keys(u)) t[k] = sign(u[k]);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

beforeEach(() => {
  fetchMock.mockClear();
  imagekitMock.upload.mockClear();
  imagekitMock.deleteFile.mockClear();
});

// =====================================================================
describe("Health and basics", () => {
  test("GET /api/health reports the database as connected", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", database: "connected" });
  });

  test("unknown route returns JSON 404", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Route not found");
  });

  test("malformed JSON body returns 400, not 500", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
  });
});

// =====================================================================
describe("Auth: login, refresh, logout, expiry", () => {
  test("login with valid student credentials returns token, user and httpOnly refresh cookie", async () => {
    const res = await login("alice@test.com");
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user).toMatchObject({ email: "alice@test.com", role: "student", name: "Alice" });
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookie = refreshCookieFrom(res);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  test("login works for admin and superadmin too", async () => {
    expect((await login("admin@test.com")).body.user.role).toBe("admin");
    expect((await login("super@test.com")).body.user.role).toBe("superadmin");
  });

  test("login ignores email case and surrounding spaces", async () => {
    const res = await login("  ALICE@Test.com ");
    expect(res.status).toBe(200);
  });

  test("wrong password returns 400 Invalid credentials", async () => {
    const res = await login("alice@test.com", "wrong-password");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid credentials.");
  });

  test("unknown email returns the same 400 Invalid credentials", async () => {
    const res = await login("nobody@test.com");
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid credentials.");
  });

  test("missing email or password returns 400, not 500", async () => {
    const noEmail = await request(app).post("/api/auth/login").set("X-Forwarded-For", "10.9.0.1").send({ password: "x" });
    const noPassword = await request(app).post("/api/auth/login").set("X-Forwarded-For", "10.9.0.2").send({ email: "alice@test.com" });
    expect(noEmail.status).toBe(400);
    expect(noPassword.status).toBe(400);
  });

  test("inactive account cannot log in (403)", async () => {
    const res = await login("gone@test.com");
    expect(res.status).toBe(403);
  });

  test("refresh with the cookie returns a new working access token", async () => {
    const loginRes = await login("alice@test.com");
    const cookie = refreshCookieFrom(loginRes).split(";")[0];
    const res = await request(app).post("/api/auth/refresh").set("Cookie", cookie);
    expect(res.status).toBe(200);
    const mine = await request(app).get("/api/complaints/mine").set(bearer(res.body.accessToken));
    expect(mine.status).toBe(200);
  });

  test("refresh without a cookie returns 401", async () => {
    const res = await request(app).post("/api/auth/refresh");
    expect(res.status).toBe(401);
  });

  test("refresh with a forged cookie returns 401", async () => {
    const forged = jwt.sign({ user: { _id: u.alice._id, tokenVersion: 0 } }, "not-the-secret");
    const res = await request(app).post("/api/auth/refresh").set("Cookie", `refreshToken=${forged}`);
    expect(res.status).toBe(401);
  });

  test("logout clears the refresh cookie", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(200);
    const cookie = refreshCookieFrom(res);
    expect(cookie).toBeTruthy();
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  test("expired access token returns 401 (so the frontend refreshes)", async () => {
    const expired = sign(u.alice, { expiresIn: -10 });
    const res = await request(app).get("/api/complaints/mine").set(bearer(expired));
    expect(res.status).toBe(401);
  });

  test("missing or garbage access token returns 401", async () => {
    expect((await request(app).get("/api/complaints")).status).toBe(401);
    expect((await request(app).get("/api/complaints").set(bearer("garbage"))).status).toBe(401);
  });
});

// =====================================================================
describe("Complaints: create, read, ownership", () => {
  let aliceComplaint;

  test("student creates a complaint: 201, in-app notification and confirmation email", async () => {
    const res = await newComplaint(t.alice, { title: "Leaking tap", description: "Tap in bathroom leaks all night" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: "Leaking tap", status: "pending", votes: 0 });
    expect(res.body.submittedBy).toBe(u.alice._id.toString());
    aliceComplaint = res.body;

    const notif = await Notification.findOne({ recipient: u.alice._id, complaint: res.body._id });
    expect(notif).toBeTruthy();
    expect(notif.title).toMatch(/Complaint Submitted/);

    await waitForEmails();
    const emails = emailsSentTo("alice@test.com");
    expect(emails).toHaveLength(1);
    expect(JSON.parse(emails[0][1].body).subject).toMatch(/Complaint Received/);
  });

  test("complaints submitted counter is incremented", async () => {
    const alice = await User.findById(u.alice._id);
    expect(alice.complaintsSubmitted).toBe(1);
  });

  test("ownership comes from the token, not the request body", async () => {
    const res = await newComplaint(t.bob, { submittedBy: u.alice._id.toString(), status: "resolved" });
    expect(res.status).toBe(201);
    expect(res.body.submittedBy).toBe(u.bob._id.toString());
    expect(res.body.status).toBe("pending");
  });

  test("missing title/description returns 400 with a clear message", async () => {
    const res = await request(app).post("/api/complaints").set(bearer(t.alice)).send({ domain: "Food" });
    expect(res.status).toBe(400);
    expect(res.body.message).not.toMatch(/Cannot read properties/);
  });

  test("invalid domain returns 400", async () => {
    const res = await newComplaint(t.alice, { domain: "Parking" });
    expect(res.status).toBe(400);
  });

  test("same complaint twice within 7 days returns 409", async () => {
    const body = { title: "WiFi down", description: "No internet on floor 2", domain: "Internet" };
    expect((await newComplaint(t.alice, body)).status).toBe(201);
    expect((await newComplaint(t.alice, body)).status).toBe(409);
  });

  test("6th complaint in a day returns 429 (daily limit 5)", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await newComplaint(t.limitStudent)).status).toBe(201);
    }
    const res = await newComplaint(t.limitStudent);
    expect(res.status).toBe(429);
  });

  test("GET /complaints/mine returns only the caller's complaints", async () => {
    const res = await request(app).get("/api/complaints/mine").set(bearer(t.alice));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const c of res.body) expect(c.submittedBy._id).toBe(u.alice._id.toString());

    const bobs = await request(app).get("/api/complaints/mine").set(bearer(t.bob));
    for (const c of bobs.body) expect(c.submittedBy._id).toBe(u.bob._id.toString());
  });

  test("GET /complaints is paginated, newest first, and caps limit at 100", async () => {
    const res = await request(app).get("/api/complaints?limit=1000").set(bearer(t.admin));
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("total");
    expect(res.body).toHaveProperty("totalPages");
    const dates = res.body.complaints.map((c) => new Date(c.createdAt).getTime());
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);

    const page = await request(app).get("/api/complaints?limit=2&page=2").set(bearer(t.admin));
    expect(page.body.complaints).toHaveLength(2);
    expect(page.body.page).toBe(2);
  });

  test("students cannot see other students' email addresses in the complaint list", async () => {
    const res = await request(app).get("/api/complaints?limit=100").set(bearer(t.bob));
    expect(res.status).toBe(200);
    const others = res.body.complaints.filter((c) => c.submittedBy?._id !== u.bob._id.toString());
    expect(others.length).toBeGreaterThan(0);
    for (const c of others) expect(c.submittedBy.email).toBeUndefined();
  });

  test("admins still see the submitter's email", async () => {
    const res = await request(app).get(`/api/complaints/${aliceComplaint._id}`).set(bearer(t.admin));
    expect(res.status).toBe(200);
    expect(res.body.submittedBy.email).toBe("alice@test.com");
  });

  test("GET /complaints/:id: 200 for a real id, 400 for a bad id, 404 for a missing one", async () => {
    expect((await request(app).get(`/api/complaints/${aliceComplaint._id}`).set(bearer(t.alice))).status).toBe(200);
    expect((await request(app).get("/api/complaints/not-an-id").set(bearer(t.alice))).status).toBe(400);
    expect((await request(app).get(`/api/complaints/${new mongoose.Types.ObjectId()}`).set(bearer(t.alice))).status).toBe(404);
  });

  test("owner can edit title/description; status and owner cannot be changed this way", async () => {
    const res = await request(app)
      .put(`/api/complaints/${aliceComplaint._id}`)
      .set(bearer(t.alice))
      .send({ title: "Leaking tap (urgent)", status: "resolved", submittedBy: u.bob._id });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Leaking tap (urgent)");
    expect(res.body.description).toBe("Tap in bathroom leaks all night");
    expect(res.body.status).toBe("pending");
    expect(res.body.submittedBy).toBe(u.alice._id.toString());
  });

  test("another student cannot edit someone else's complaint (403)", async () => {
    const res = await request(app).put(`/api/complaints/${aliceComplaint._id}`).set(bearer(t.bob)).send({ title: "hacked" });
    expect(res.status).toBe(403);
  });

  test("editing with a bad id returns 400, missing id 404", async () => {
    expect((await request(app).put("/api/complaints/bad-id").set(bearer(t.alice)).send({ title: "x" })).status).toBe(400);
    expect((await request(app).put(`/api/complaints/${new mongoose.Types.ObjectId()}`).set(bearer(t.alice)).send({ title: "x" })).status).toBe(404);
  });

  // ---------------- status + assign ----------------
  test("students cannot change status (403)", async () => {
    const res = await request(app).put(`/api/complaints/${aliceComplaint._id}/status`).set(bearer(t.alice)).send({ status: "resolved" });
    expect(res.status).toBe(403);
  });

  test("an invalid status value is rejected with 400", async () => {
    const res = await request(app).put(`/api/complaints/${aliceComplaint._id}/status`).set(bearer(t.admin)).send({ status: "banana" });
    expect(res.status).toBe(400);
    const stored = await Complaint.findById(aliceComplaint._id);
    expect(stored.status).toBe("pending");
  });

  test("status update on a bad or missing id returns 400/404", async () => {
    expect((await request(app).put("/api/complaints/bad-id/status").set(bearer(t.admin)).send({ status: "resolved" })).status).toBe(400);
    expect((await request(app).put(`/api/complaints/${new mongoose.Types.ObjectId()}/status`).set(bearer(t.admin)).send({ status: "resolved" })).status).toBe(404);
  });

  test("admin assigns a complaint to an active admin: status in-progress, everyone notified", async () => {
    const res = await request(app)
      .put(`/api/complaints/${aliceComplaint._id}/assign`)
      .set(bearer(t.admin))
      .send({ assignee: u.admin2._id.toString() });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in-progress");
    expect(res.body.assignedTo).toBe(u.admin2._id.toString());

    const studentNote = await Notification.findOne({ recipient: u.alice._id, complaint: aliceComplaint._id, title: "Complaint Assigned" });
    const assigneeNote = await Notification.findOne({ recipient: u.admin2._id, title: "New Assignment Received" });
    expect(studentNote).toBeTruthy();
    expect(assigneeNote).toBeTruthy();
  });

  test("assign is rejected for students, inactive admins, non-admins, and bad ids", async () => {
    const path = `/api/complaints/${aliceComplaint._id}/assign`;
    expect((await request(app).put(path).set(bearer(t.alice)).send({ assignee: u.admin._id })).status).toBe(403);
    expect((await request(app).put(path).set(bearer(t.admin)).send({ assignee: u.inactiveAdmin._id })).status).toBe(400);
    expect((await request(app).put(path).set(bearer(t.admin)).send({ assignee: u.bob._id })).status).toBe(400);
    expect((await request(app).put(path).set(bearer(t.admin)).send({})).status).toBe(400);
    expect((await request(app).put("/api/complaints/bad-id/assign").set(bearer(t.admin)).send({ assignee: u.admin._id })).status).toBe(400);
  });

  test("admin resolves a complaint: resolvedAt set, student notified and emailed", async () => {
    const res = await request(app).put(`/api/complaints/${aliceComplaint._id}/status`).set(bearer(t.admin)).send({ status: "resolved" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("resolved");
    expect(res.body.resolvedAt).toBeTruthy();

    const note = await Notification.findOne({ recipient: u.alice._id, title: "Complaint Status Updated" });
    expect(note.type).toBe("success");

    await waitForEmails();
    const emails = emailsSentTo("alice@test.com");
    expect(emails).toHaveLength(1);
    expect(JSON.parse(emails[0][1].body).subject).toMatch(/is now resolved/);
  });

  test("setting the same status again sends no duplicate email", async () => {
    await request(app).put(`/api/complaints/${aliceComplaint._id}/status`).set(bearer(t.admin)).send({ status: "resolved" });
    await waitForEmails();
    expect(emailsSentTo("alice@test.com")).toHaveLength(0);
  });

  test("superadmin can also update status (rejected)", async () => {
    const c = await newComplaint(t.bob);
    const res = await request(app).put(`/api/complaints/${c.body._id}/status`).set(bearer(t.super)).send({ status: "rejected" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("rejected");
  });

  test("an email failure never breaks creating a complaint", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("down", { status: 500 }));
    const res = await newComplaint(t.bob);
    expect(res.status).toBe(201);
  });

  // ---------------- voting ----------------
  test("student vote toggles on and off; votes count follows", async () => {
    const path = `/api/complaints/${aliceComplaint._id}/vote`;
    const on = await request(app).patch(path).set(bearer(t.bob));
    expect(on.status).toBe(200);
    expect(on.body.votes).toBe(1);
    expect(on.body.votedBy).toContain(u.bob._id.toString());

    const off = await request(app).patch(path).set(bearer(t.bob));
    expect(off.body.votes).toBe(0);
  });

  test("voting ignores a userId in the body (uses the token)", async () => {
    const res = await request(app)
      .patch(`/api/complaints/${aliceComplaint._id}/vote`)
      .set(bearer(t.bob))
      .send({ userId: u.alice._id.toString() });
    expect(res.body.votedBy).toEqual([u.bob._id.toString()]);
    await request(app).patch(`/api/complaints/${aliceComplaint._id}/vote`).set(bearer(t.bob));
  });

  test("admins cannot vote (403)", async () => {
    const res = await request(app).patch(`/api/complaints/${aliceComplaint._id}/vote`).set(bearer(t.admin));
    expect(res.status).toBe(403);
  });

  test("voting on a bad id returns 400, missing id 404", async () => {
    expect((await request(app).patch("/api/complaints/bad-id/vote").set(bearer(t.bob))).status).toBe(400);
    expect((await request(app).patch(`/api/complaints/${new mongoose.Types.ObjectId()}/vote`).set(bearer(t.bob))).status).toBe(404);
  });

  // ---------------- delete ----------------
  test("students cannot delete complaints (403)", async () => {
    const res = await request(app).delete(`/api/complaints/${aliceComplaint._id}`).set(bearer(t.alice));
    expect(res.status).toBe(403);
  });

  test("admin deletes a complaint and its ImageKit images are deleted too", async () => {
    const c = await newComplaint(t.bob, {
      images: [
        { url: "https://ik.imagekit.io/dummy/a.jpg", fileId: "fid_a" },
        { url: "https://ik.imagekit.io/dummy/b.jpg", fileId: "fid_b" },
      ],
    });
    expect(c.status).toBe(201);
    const res = await request(app).delete(`/api/complaints/${c.body._id}`).set(bearer(t.admin));
    expect(res.status).toBe(200);
    expect(imagekitMock.deleteFile).toHaveBeenCalledWith("fid_a");
    expect(imagekitMock.deleteFile).toHaveBeenCalledWith("fid_b");
    expect((await request(app).get(`/api/complaints/${c.body._id}`).set(bearer(t.admin))).status).toBe(404);
  });

  test("delete still succeeds if ImageKit fails", async () => {
    imagekitMock.deleteFile.mockRejectedValueOnce(new Error("ImageKit down"));
    const c = await newComplaint(t.bob, { images: [{ url: "https://ik.imagekit.io/dummy/c.jpg", fileId: "fid_c" }] });
    const res = await request(app).delete(`/api/complaints/${c.body._id}`).set(bearer(t.admin));
    expect(res.status).toBe(200);
  });
});

// =====================================================================
describe("Notifications", () => {
  let aliceNote, bobNote;

  beforeAll(async () => {
    aliceNote = await Notification.create({ recipient: u.alice._id, title: "Hi Alice", message: "m" });
    bobNote = await Notification.create({ recipient: u.bob._id, title: "Hi Bob", message: "m" });
  });

  test("my-notifications returns only my own, newest first", async () => {
    const res = await request(app).get("/api/notifications/my-notifications").set(bearer(t.alice));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const n of res.body) expect(n.recipient).toBe(u.alice._id.toString());
    expect(res.body[0].title).toBe("Hi Alice");
  });

  test("mark one as read: own works, someone else's is 403, bad id 400", async () => {
    const own = await request(app).put(`/api/notifications/${aliceNote._id}/mark-read`).set(bearer(t.alice));
    expect(own.status).toBe(200);
    expect(own.body.isRead).toBe(true);
    expect((await request(app).put(`/api/notifications/${bobNote._id}/mark-read`).set(bearer(t.alice))).status).toBe(403);
    expect((await request(app).put("/api/notifications/bad/mark-read").set(bearer(t.alice))).status).toBe(400);
  });

  test("mark all as read only touches my notifications", async () => {
    const res = await request(app).put("/api/notifications/mark-all-read").set(bearer(t.alice));
    expect(res.status).toBe(200);
    expect(await Notification.countDocuments({ recipient: u.alice._id, isRead: false })).toBe(0);
    expect((await Notification.findById(bobNote._id)).isRead).toBe(false);
  });

  test("delete: own works, someone else's is 403", async () => {
    expect((await request(app).delete(`/api/notifications/${bobNote._id}`).set(bearer(t.alice))).status).toBe(403);
    expect((await request(app).delete(`/api/notifications/${aliceNote._id}`).set(bearer(t.alice))).status).toBe(200);
    expect(await Notification.findById(aliceNote._id)).toBeNull();
  });

  test("admin can send a notification; student cannot", async () => {
    const body = { recipient: u.bob._id, type: "info", title: "Water cut", message: "No water 2-4pm" };
    expect((await request(app).post("/api/notifications").set(bearer(t.alice)).send(body)).status).toBe(403);
    const res = await request(app).post("/api/notifications").set(bearer(t.admin)).send(body);
    expect(res.status).toBe(201);
  });

  test("admin can send to many users; missing recipients returns 400", async () => {
    const res = await request(app)
      .post("/api/notifications/send-multiple")
      .set(bearer(t.super))
      .send({ notification: { type: "warning", title: "Fire drill", message: "At 5pm" }, recipientIds: [u.alice._id, u.bob._id] });
    expect(res.status).toBe(201);
    expect(res.body).toHaveLength(2);
    const bad = await request(app).post("/api/notifications/send-multiple").set(bearer(t.super)).send({ notification: { title: "x", message: "y" } });
    expect(bad.status).toBe(400);
  });

  test("notification routes require login (401)", async () => {
    expect((await request(app).get("/api/notifications/my-notifications")).status).toBe(401);
  });
});

// =====================================================================
describe("Image uploads (ImageKit mocked)", () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);

  test("uploading JPEG/PNG images returns url + fileId for each", async () => {
    const res = await request(app)
      .post("/api/images/upload-images")
      .set(bearer(t.alice))
      .attach("images", jpg, { filename: "room.jpg", contentType: "image/jpeg" })
      .attach("images", jpg, { filename: "tap.png", contentType: "image/png" });
    expect(res.status).toBe(200);
    expect(res.body.images).toHaveLength(2);
    expect(res.body.images[0]).toHaveProperty("url");
    expect(res.body.images[0]).toHaveProperty("fileId");
    expect(imagekitMock.upload).toHaveBeenCalledTimes(2);
  });

  test("no files returns 400", async () => {
    const res = await request(app).post("/api/images/upload-images").set(bearer(t.alice));
    expect(res.status).toBe(400);
  });

  test("a non-image file returns 400 with a clear message", async () => {
    const res = await request(app)
      .post("/api/images/upload-images")
      .set(bearer(t.alice))
      .attach("images", Buffer.from("hello"), { filename: "notes.txt", contentType: "text/plain" });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/JPEG, PNG, and WEBP/);
  });

  test("an image over 5MB returns 400", async () => {
    const big = Buffer.alloc(5 * 1024 * 1024 + 10, 1);
    const res = await request(app)
      .post("/api/images/upload-images")
      .set(bearer(t.alice))
      .attach("images", big, { filename: "huge.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/5MB/);
  });

  test("more than 5 images returns 400", async () => {
    let req = request(app).post("/api/images/upload-images").set(bearer(t.alice));
    for (let i = 0; i < 6; i++) req = req.attach("images", jpg, { filename: `p${i}.jpg`, contentType: "image/jpeg" });
    const res = await req;
    expect(res.status).toBe(400);
  });

  test("upload requires login (401)", async () => {
    const res = await request(app)
      .post("/api/images/upload-images")
      .attach("images", jpg, { filename: "room.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(401);
  });

  test("ImageKit failure returns 500 with a message", async () => {
    imagekitMock.upload.mockRejectedValueOnce(new Error("ImageKit down"));
    const res = await request(app)
      .post("/api/images/upload-images")
      .set(bearer(t.alice))
      .attach("images", jpg, { filename: "room.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(500);
    expect(res.body.message).toBeTruthy();
  });
});

// =====================================================================
describe("User management (superadmin)", () => {
  let created;

  test("students cannot list users (403); admins can, without password hashes", async () => {
    expect((await request(app).get("/api/users").set(bearer(t.alice))).status).toBe(403);
    const res = await request(app).get("/api/users").set(bearer(t.admin));
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBeGreaterThan(0);
    for (const user of res.body.users) expect(user.passwordHash).toBeUndefined();
  });

  test("a student can read their own profile but not another user's", async () => {
    expect((await request(app).get(`/api/users/${u.alice._id}`).set(bearer(t.alice))).status).toBe(200);
    expect((await request(app).get(`/api/users/${u.bob._id}`).set(bearer(t.alice))).status).toBe(403);
    const asAdmin = await request(app).get(`/api/users/${u.bob._id}`).set(bearer(t.admin));
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.passwordHash).toBeUndefined();
  });

  test("admin (not superadmin) cannot create users (403)", async () => {
    const res = await request(app)
      .post("/api/users")
      .set(bearer(t.admin))
      .send({ name: "X", email: "x@test.com", password: "password123", role: "student" });
    expect(res.status).toBe(403);
  });

  test("superadmin creates a student who can then log in", async () => {
    const res = await request(app)
      .post("/api/users")
      .set(bearer(t.super))
      .send({ name: "New Student", email: " New@Test.com ", password: "password123", role: "student", room: "C-303" });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe("new@test.com");
    expect(res.body.passwordHash).toBeUndefined();
    created = res.body;
    expect((await login("new@test.com")).status).toBe(200);
  });

  test("create user validation: duplicate email 409, short password 400, bad role 400", async () => {
    const base = { name: "Dup", password: "password123", role: "student" };
    expect((await request(app).post("/api/users").set(bearer(t.super)).send({ ...base, email: "alice@test.com" })).status).toBe(409);
    expect((await request(app).post("/api/users").set(bearer(t.super)).send({ ...base, email: "s@test.com", password: "short" })).status).toBe(400);
    expect((await request(app).post("/api/users").set(bearer(t.super)).send({ ...base, email: "r@test.com", role: "king" })).status).toBe(400);
  });

  test("superadmin updates a user; a password change signs them out everywhere", async () => {
    const loginRes = await login("new@test.com");
    const cookie = refreshCookieFrom(loginRes).split(";")[0];

    const res = await request(app).patch(`/api/users/${created._id}`).set(bearer(t.super)).send({ room: "D-404", password: "newpassword1" });
    expect(res.status).toBe(200);
    expect(res.body.room).toBe("D-404");

    expect((await request(app).post("/api/auth/refresh").set("Cookie", cookie)).status).toBe(401);
    expect((await login("new@test.com", "newpassword1")).status).toBe(200);
  });

  test("admin (not superadmin) cannot update, toggle or delete users (403)", async () => {
    expect((await request(app).patch(`/api/users/${created._id}`).set(bearer(t.admin)).send({ room: "x" })).status).toBe(403);
    expect((await request(app).patch(`/api/users/${created._id}/toggle-status`).set(bearer(t.admin))).status).toBe(403);
    expect((await request(app).delete(`/api/users/${created._id}`).set(bearer(t.admin))).status).toBe(403);
  });

  test("deactivating a user blocks login and revokes their refresh token; reactivating restores login", async () => {
    const loginRes = await login("new@test.com", "newpassword1");
    const cookie = refreshCookieFrom(loginRes).split(";")[0];

    const off = await request(app).patch(`/api/users/${created._id}/toggle-status`).set(bearer(t.super));
    expect(off.body.status).toBe("inactive");
    expect((await login("new@test.com", "newpassword1")).status).toBe(403);
    expect((await request(app).post("/api/auth/refresh").set("Cookie", cookie)).status).toBe(401);

    const on = await request(app).patch(`/api/users/${created._id}/toggle-status`).set(bearer(t.super));
    expect(on.body.status).toBe("active");
    expect((await login("new@test.com", "newpassword1")).status).toBe(200);
  });

  test("a deactivated admin loses admin powers immediately, even with an unexpired token", async () => {
    const tempAdmin = await User.create({
      name: "Temp", email: "temp@test.com", role: "admin", passwordHash: "x", status: "active",
    });
    const token = sign(tempAdmin);
    await request(app).patch(`/api/users/${tempAdmin._id}/toggle-status`).set(bearer(t.super));
    const res = await request(app).get("/api/users").set(bearer(token));
    expect(res.status).toBe(403);
  });

  test("superadmin deletes a user; deleting again returns 404; bad id 400", async () => {
    expect((await request(app).delete(`/api/users/${created._id}`).set(bearer(t.super))).status).toBe(200);
    expect((await request(app).delete(`/api/users/${created._id}`).set(bearer(t.super))).status).toBe(404);
    expect((await request(app).delete("/api/users/bad").set(bearer(t.super))).status).toBe(400);
  });
});

// =====================================================================
// AI categorization. No AI key is set in tests, so the deterministic keyword
// classifier answers (the same path the app takes if the AI is down).
describe("AI categorization", () => {
  const extra = {};
  const tk = {};
  beforeAll(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 10);
    for (const [key, email] of [["carol", "carol@test.com"], ["dave", "dave@test.com"], ["spammer", "spam@test.com"]]) {
      extra[key] = await User.create({ name: key, email, passwordHash, role: "student", status: "active" });
      tk[key] = sign(extra[key]);
    }
  });

  const suggest = (token, body) => request(app).post("/api/complaints/suggest").set(bearer(token)).send(body);

  test("suggest needs a login", async () => {
    const res = await request(app).post("/api/complaints/suggest").send({ title: "WiFi down", description: "No internet" });
    expect(res.status).toBe(401);
  });

  test("suggest returns domain, priority, summary and tags", async () => {
    const res = await suggest(tk.carol, { title: "WiFi keeps disconnecting", description: "No internet on the second floor since morning." });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ domain: "Internet", priority: "high", source: "keywords" });
    expect(typeof res.body.summary).toBe("string");
    expect(Array.isArray(res.body.tags)).toBe(true);
    expect(res.body).not.toHaveProperty("model");
  });

  test("suggest validates input (too short, too long, not text)", async () => {
    expect((await suggest(tk.carol, { title: "hi", description: "" })).status).toBe(400);
    expect((await suggest(tk.carol, { title: "x".repeat(151), description: "long title" })).status).toBe(400);
    expect((await suggest(tk.carol, { title: { $gt: "" }, description: "an object, not text" })).status).toBe(400);
  });

  test("suggest is rate limited per user (20 per minute)", async () => {
    const statuses = [];
    for (let i = 0; i < 21; i++) {
      statuses.push((await suggest(tk.spammer, { title: `Fan broken ${i}`, description: "Ceiling fan is broken" })).status);
    }
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
    // another student is not affected
    expect((await suggest(tk.dave, { title: "Fan broken", description: "Ceiling fan is broken" })).status).toBe(200);
  });

  test("creating without a domain uses the AI suggestion and stores the insight", async () => {
    const res = await newComplaint(tk.carol, {
      title: "Sparking switch board",
      description: "The switch board in room C-12 is sparking and there is smoke.",
      domain: undefined,
    });
    expect(res.status).toBe(201);
    expect(res.body.domain).toBe("Maintenance");
    expect(res.body.priority).toBe("urgent");
    expect(res.body.ai).toMatchObject({ domain: "Maintenance", priority: "urgent", source: "keywords" });
    expect(res.body.ai.summary.length).toBeGreaterThan(0);
    expect(res.body.possibleDuplicateOf).toBeNull();
  });

  test("the student's own choice wins; the AI suggestion is kept for admins", async () => {
    const res = await newComplaint(tk.carol, {
      title: "Mess dinner was stale",
      description: "Rice and curry at dinner were stale and spoiled.",
      domain: "Cleanliness",
    });
    expect(res.status).toBe(201);
    expect(res.body.domain).toBe("Cleanliness");
    expect(res.body.ai.domain).toBe("Food");
  });

  test("a similar open complaint from another student is flagged, not blocked", async () => {
    const first = await newComplaint(tk.carol, {
      title: "No water in block B washrooms",
      description: "There has been no water in block B washrooms since morning.",
      domain: "Maintenance",
    });
    expect(first.status).toBe(201);

    const second = await newComplaint(tk.dave, {
      title: "Block B washrooms have no water",
      description: "No water in the block B washrooms since morning.",
      domain: "Maintenance",
    });
    expect(second.status).toBe(201);
    expect(second.body.possibleDuplicateOf).toBe(first.body._id);

    // admins see the linked complaint's title
    const one = await request(app).get(`/api/complaints/${second.body._id}`).set(bearer(t.admin));
    expect(one.body.possibleDuplicateOf).toMatchObject({ _id: first.body._id, title: first.body.title });
  });

  test("health shows which classifier is active (never a key)", async () => {
    const res = await request(app).get("/api/health");
    expect(res.body.classifier).toMatch(/keywords only/);
  });
});

// =====================================================================
describe("CORS", () => {
  test("the frontend origin is allowed, with credentials", async () => {
    const res = await request(app).get("/api/health").set("Origin", ORIGIN);
    expect(res.headers["access-control-allow-origin"]).toBe(ORIGIN);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
  });

  test("preflight (OPTIONS) is answered and cached", async () => {
    const res = await request(app)
      .options("/api/complaints")
      .set("Origin", ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type");
    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe(ORIGIN);
    expect(res.headers["access-control-max-age"]).toBe("86400");
  });

  test("an unknown origin is refused (403, no allow-origin header)", async () => {
    const res = await request(app).get("/api/health").set("Origin", "https://evil.example.com");
    expect(res.status).toBe(403);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

// =====================================================================
describe("Rate limiting", () => {
  test("login is limited to 10 attempts per 15 minutes per IP", async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "10.99.99.99")
        .send({ email: "alice@test.com", password: "wrong" });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 400)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  test("successful logins do not count (a whole hostel can share one IP)", async () => {
    for (let i = 0; i < 12; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "10.77.77.77")
        .send({ email: "alice@test.com", password: PASSWORD });
      expect(res.status).toBe(200);
    }
  });

  test("another IP is not affected", async () => {
    const res = await request(app).post("/api/auth/login").set("X-Forwarded-For", "10.88.88.88").send({ email: "alice@test.com", password: PASSWORD });
    expect(res.status).toBe(200);
  });
});
