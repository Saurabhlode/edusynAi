try { require("dotenv").config(); } catch (_) {}
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const https = require("https");
const { createDataStore } = require("./data");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const TOKEN_SECRET = process.env.TOKEN_SECRET || "edusync-local-secret";
const TOKEN_TTL_SECONDS = 60 * 60 * 8;
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID || "").trim();
const SMTP2GO_API_KEY = String(process.env.SMTP2GO_API_KEY || "").trim();
const EMAIL_FROM = String(process.env.EMAIL_FROM || "no-reply@edusync.ai").trim();
const TWILIO_ACCOUNT_SID = String(process.env.TWILIO_ACCOUNT_SID || "").trim();
const TWILIO_AUTH_TOKEN = String(process.env.TWILIO_AUTH_TOKEN || "").trim();
const TWILIO_FROM_NUMBER = String(process.env.TWILIO_FROM_NUMBER || "").trim();
const dataStore = createDataStore({ rootDir: ROOT });

const MIME_TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8" };
const GOOGLE_PLACEHOLDER_CLIENT_ID = "your-google-oauth-client-id.apps.googleusercontent.com";
const GOOGLE_NO_PROXY_HOSTS = [".googleapis.com", ".gstatic.com", "accounts.google.com"];

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);

    if (u.pathname === "/api/config" && req.method === "GET") return sendJson(res, 200, { ok: true, googleEnabled: isGoogleLoginConfigured(), googleClientId: GOOGLE_CLIENT_ID });
    if (u.pathname === "/api/login" && req.method === "POST") return handlePasswordLogin(req, res);
    if (u.pathname === "/api/login/google" && req.method === "POST") return handleGoogleLogin(req, res);

    if (u.pathname === "/api/admin/overview" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getAdminOverview() }));
    if (u.pathname === "/api/admin/overview" && req.method === "PUT") return guardAdmin(req, res, async () => handleOverviewPut(req, res));

    if (u.pathname === "/api/admin/teachers" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getTeachers() }));
    if (u.pathname === "/api/admin/teachers" && req.method === "POST") return guardAdmin(req, res, async () => handleTeacherCreate(req, res));
    if (u.pathname.startsWith("/api/admin/teachers/") && req.method === "PUT") return guardAdmin(req, res, async () => handleTeacherUpdate(req, res, idFromPath(u.pathname)));
    if (u.pathname.startsWith("/api/admin/teachers/") && req.method === "DELETE") return guardAdmin(req, res, async () => handleTeacherDelete(req, res, idFromPath(u.pathname)));

    if (u.pathname === "/api/admin/students" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getStudents() }));
    if (u.pathname === "/api/admin/students" && req.method === "POST") return guardAdmin(req, res, async () => handleStudentCreate(req, res));
    if (u.pathname === "/api/admin/students/bulk" && req.method === "POST") return guardAdmin(req, res, async () => handleStudentBulk(req, res));
    if (u.pathname.startsWith("/api/admin/students/") && req.method === "PUT") return guardAdmin(req, res, async () => handleStudentUpdate(req, res, idFromPath(u.pathname)));
    if (u.pathname.endsWith("/deactivate") && req.method === "PATCH") return guardAdmin(req, res, async () => handleStudentDeactivate(req, res, idFromPath(u.pathname.replace("/deactivate", ""))));

    if (u.pathname === "/api/admin/subjects" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getSubjects() }));
    if (u.pathname === "/api/admin/subjects" && req.method === "POST") return guardAdmin(req, res, async () => handleSubjectCreate(req, res));
    if (u.pathname.startsWith("/api/admin/subjects/") && req.method === "PUT") return guardAdmin(req, res, async () => handleSubjectUpdate(req, res, idFromPath(u.pathname)));
    if (u.pathname.startsWith("/api/admin/subjects/") && req.method === "DELETE") return guardAdmin(req, res, async () => handleSubjectDelete(req, res, idFromPath(u.pathname)));

    if (u.pathname === "/api/admin/classrooms" && req.method === "GET") return guardAdmin(req, res, async () => handleClassroomsGet(res));
    if (u.pathname === "/api/admin/classrooms" && req.method === "POST") return guardAdmin(req, res, async () => handleClassroomCreate(req, res));
    if (u.pathname.startsWith("/api/admin/classrooms/") && req.method === "PUT") return guardAdmin(req, res, async () => handleClassroomUpdate(req, res, idFromPath(u.pathname)));

    if (u.pathname === "/api/admin/timetable" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getTimetable() }));
    if (u.pathname === "/api/admin/timetable/generate" && req.method === "POST") return guardAdmin(req, res, async () => handleTimetableGenerate(req, res));

    if (u.pathname === "/api/admin/holidays" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getHolidays() }));
    if (u.pathname === "/api/admin/holidays" && req.method === "POST") return guardAdmin(req, res, async () => handleHolidayCreate(req, res));

    if (u.pathname === "/api/teacher/attendance/start-otp" && req.method === "POST") return guardTeacher(req, res, async () => handleAttendanceOtp(req, res));
    if (u.pathname === "/api/teacher/attendance/report" && req.method === "GET") return guardTeacher(req, res, async () => handleAttendanceReport(res));
    if (u.pathname === "/api/teacher/timetable" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherTimetable(res));
    if (u.pathname === "/api/teacher/subjects" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherSubjects(res));
    if (u.pathname === "/api/teacher/students" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherStudents(res));
    if (u.pathname === "/api/teacher/announcements" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherAnnouncements(res));
    if (u.pathname === "/api/teacher/announcements" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleTeacherAnnouncementCreate(req, res, payload));
    if (u.pathname === "/api/teacher/assignments" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherAssignments(res));
    if (u.pathname === "/api/teacher/class-progress" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherClassProgress(res));
    if (u.pathname === "/api/teacher/study-materials" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherStudyMaterials(res));
    if (u.pathname === "/api/teacher/study-materials" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleTeacherStudyMaterialCreate(req, res, payload));
    if (u.pathname === "/api/teacher/connect" && req.method === "GET") return guardTeacher(req, res, async () => handleTeacherConnect(res));
    if (u.pathname === "/api/teacher/connect/bootstrap" && req.method === "GET") return guardTeacher(req, res, async (payload) => handleConnectBootstrap(res, payload));
    if (u.pathname === "/api/teacher/connect/messages" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleConnectMessage(req, res, payload));
    if (u.pathname.startsWith("/api/teacher/connect/messages/") && req.method === "PATCH") return guardTeacher(req, res, async (payload) => handleConnectMessageUpdate(req, res, payload, idFromPath(u.pathname)));
    if (u.pathname.startsWith("/api/teacher/connect/messages/") && req.method === "DELETE") return guardTeacher(req, res, async (payload) => handleConnectMessageDelete(req, res, payload, idFromPath(u.pathname)));
    if (u.pathname === "/api/teacher/connect/groups" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleConnectGroupCreate(req, res, payload));
    if (u.pathname === "/api/teacher/connect/typing" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleConnectTyping(req, res, payload));
    if (u.pathname === "/api/teacher/connect/read" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleConnectMarkRead(req, res, payload));
    if (u.pathname === "/api/teacher/connect/calls" && req.method === "POST") return guardTeacher(req, res, async (payload) => handleConnectCall(req, res, payload));
    if (u.pathname.startsWith("/api/teacher/connect/calls/") && req.method === "GET") return guardTeacher(req, res, async (payload) => handleConnectCallGet(res, payload, idFromPath(u.pathname)));
    if (u.pathname.startsWith("/api/teacher/connect/calls/") && req.method === "PATCH") return guardTeacher(req, res, async (payload) => handleConnectCallUpdate(req, res, payload, idFromPath(u.pathname)));
    if (u.pathname === "/api/student/attendance/active" && req.method === "GET") return guardStudent(req, res, async (payload) => handleStudentAttendanceActive(res, payload));
    if (u.pathname === "/api/student/attendance/submit-otp" && req.method === "POST") return guardStudent(req, res, async (payload) => handleStudentAttendanceSubmit(req, res, payload));
    if (u.pathname.startsWith("/api/student/assignments/") && u.pathname.endsWith("/submit") && req.method === "POST") return guardStudent(req, res, async (payload) => handleStudentAssignmentSubmit(req, res, payload, idFromPath(u.pathname.replace("/submit", ""))));
    if (u.pathname.startsWith("/api/student/quizzes/") && u.pathname.endsWith("/submit") && req.method === "POST") return guardStudent(req, res, async (payload) => handleStudentQuizSubmit(req, res, payload, idFromPath(u.pathname.replace("/submit", ""))));
    if (u.pathname === "/api/student/fees/pay" && req.method === "POST") return guardStudent(req, res, async (payload) => handleStudentFeePay(req, res, payload));
    if (u.pathname === "/api/student/modules-data" && req.method === "GET") return guardStudent(req, res, async (payload) => handleStudentModulesData(res, payload));
    if (u.pathname === "/api/student/connect/bootstrap" && req.method === "GET") return guardStudent(req, res, async (payload) => handleConnectBootstrap(res, payload));
    if (u.pathname === "/api/student/connect/messages" && req.method === "POST") return guardStudent(req, res, async (payload) => handleConnectMessage(req, res, payload));
    if (u.pathname.startsWith("/api/student/connect/messages/") && req.method === "PATCH") return guardStudent(req, res, async (payload) => handleConnectMessageUpdate(req, res, payload, idFromPath(u.pathname)));
    if (u.pathname.startsWith("/api/student/connect/messages/") && req.method === "DELETE") return guardStudent(req, res, async (payload) => handleConnectMessageDelete(req, res, payload, idFromPath(u.pathname)));
    if (u.pathname === "/api/student/connect/groups" && req.method === "POST") return guardStudent(req, res, async (payload) => handleConnectGroupCreate(req, res, payload));
    if (u.pathname === "/api/student/connect/typing" && req.method === "POST") return guardStudent(req, res, async (payload) => handleConnectTyping(req, res, payload));
    if (u.pathname === "/api/student/connect/read" && req.method === "POST") return guardStudent(req, res, async (payload) => handleConnectMarkRead(req, res, payload));
    if (u.pathname === "/api/student/connect/calls" && req.method === "POST") return guardStudent(req, res, async (payload) => handleConnectCall(req, res, payload));
    if (u.pathname.startsWith("/api/student/connect/calls/") && req.method === "GET") return guardStudent(req, res, async (payload) => handleConnectCallGet(res, payload, idFromPath(u.pathname)));
    if (u.pathname.startsWith("/api/student/connect/calls/") && req.method === "PATCH") return guardStudent(req, res, async (payload) => handleConnectCallUpdate(req, res, payload, idFromPath(u.pathname)));

    if (u.pathname === "/api/admin/reports" && req.method === "GET") return guardAdmin(req, res, async () => handleReports(res));

    if (u.pathname === "/api/admin/security/roles" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: (await dataStore.getSecurityState()).roles || [] }));
    if (u.pathname === "/api/admin/security/roles" && req.method === "POST") return guardAdmin(req, res, async () => handleRoleCreate(req, res));
    if (u.pathname === "/api/admin/security/reset-password" && req.method === "POST") return guardAdmin(req, res, async () => handleResetPassword(req, res));
    if (u.pathname === "/api/admin/security/accounts" && req.method === "GET") return guardAdmin(req, res, async () => handleSecurityAccountsGet(res));
    if (u.pathname === "/api/admin/security/accounts" && req.method === "PATCH") return guardAdmin(req, res, async () => handleSetAccount(req, res));
    if (u.pathname === "/api/admin/security/login-activity" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: (await dataStore.getSecurityState()).loginActivity || [] }));

    if (u.pathname === "/api/admin/features" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.getFeatureState() }));
    if (u.pathname === "/api/admin/features" && req.method === "PATCH") return guardAdmin(req, res, async () => handleFeaturesPatch(req, res));
    if (u.pathname === "/api/admin/integrations/status" && req.method === "GET") return guardAdmin(req, res, async () => handleIntegrationsStatus(res));
    if (u.pathname === "/api/admin/notify/email" && req.method === "POST") return guardAdmin(req, res, async () => handleEmailNotify(req, res));
    if (u.pathname === "/api/admin/notify/sms-otp" && req.method === "POST") return guardAdmin(req, res, async () => handleSmsOtp(req, res));
    if (u.pathname === "/api/admin/backup" && req.method === "GET") return guardAdmin(req, res, async () => sendJson(res, 200, { ok: true, data: await dataStore.exportAll(), generatedAt: new Date().toISOString() }));

    return serveStatic(req, res);
  } catch (e) {
    console.error(e);
    return sendJson(res, 500, { ok: false, message: "Internal server error" });
  }
});

applyGoogleAuthProxyBypass();
bootstrap();

async function bootstrap() {
  try {
    await dataStore.init();
    server.listen(PORT, () => {
      console.log(`EduSync server running at http://localhost:${PORT}`);
      console.log(`DB provider: ${dataStore.providerName}`);
    });
  } catch (e) {
    console.error("Server bootstrap failed:", e.message);
    process.exit(1);
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1e6) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (_e) { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

async function safeBody(req, res) {
  try { return await parseBody(req); } catch (_e) { sendJson(res, 400, { ok: false, message: "Invalid request body" }); return null; }
}

function base64url(input) { return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function signToken(payload) {
  const h = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const b = base64url(JSON.stringify(payload));
  const s = crypto.createHmac("sha256", TOKEN_SECRET).update(`${h}.${b}`).digest("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${h}.${b}.${s}`;
}
function verifyToken(token) {
  const p = String(token || "").split(".");
  if (p.length !== 3) return null;
  const ex = crypto.createHmac("sha256", TOKEN_SECRET).update(`${p[0]}.${p[1]}`).digest("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  if (ex !== p[2]) return null;
  try {
    const payload = JSON.parse(Buffer.from(p[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch (_e) { return null; }
}
function tokenFromReq(req) { const a = String(req.headers.authorization || ""); return a.startsWith("Bearer ") ? a.slice(7).trim() : ""; }
function guardAdmin(req, res, cb) { const p = verifyToken(tokenFromReq(req)); if (!p || p.role !== "admin") return sendJson(res, 401, { ok: false, message: "Unauthorized" }); return cb(p); }
function guardTeacher(req, res, cb) { const p = verifyToken(tokenFromReq(req)); if (!p || p.role !== "teacher") return sendJson(res, 401, { ok: false, message: "Unauthorized" }); return cb(p); }
function guardStudent(req, res, cb) { const p = verifyToken(tokenFromReq(req)); if (!p || p.role !== "student") return sendJson(res, 401, { ok: false, message: "Unauthorized" }); return cb(p); }
function isGoogleLoginConfigured() { return Boolean(GOOGLE_CLIENT_ID) && GOOGLE_CLIENT_ID !== GOOGLE_PLACEHOLDER_CLIENT_ID; }

function applyGoogleAuthProxyBypass() {
  const badProxyDetected = ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy", "ALL_PROXY", "all_proxy"].some((key) => isDiscardLoopbackProxy(process.env[key]));
  if (!badProxyDetected) return;

  process.env.NO_PROXY = appendNoProxy(process.env.NO_PROXY, GOOGLE_NO_PROXY_HOSTS);
  process.env.no_proxy = appendNoProxy(process.env.no_proxy, GOOGLE_NO_PROXY_HOSTS);
  console.warn("Detected loopback proxy on port 9; bypassing proxy for Google auth hosts.");
}

function isDiscardLoopbackProxy(value) {
  const raw = String(value || "").trim();
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    const host = String(parsed.hostname || "").trim().toLowerCase();
    const port = String(parsed.port || "").trim();
    return ["127.0.0.1", "localhost", "::1", "[::1]"].includes(host) && port === "9";
  } catch (_e) {
    return false;
  }
}

function appendNoProxy(currentValue, hosts) {
  const existing = String(currentValue || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const merged = new Set(existing);
  hosts.forEach((host) => merged.add(host));
  return Array.from(merged).join(",");
}

async function addLoginActivity(entry) { try { await dataStore.addLoginActivity({ ...entry, at: new Date().toISOString() }); } catch (_e) {} }
async function updatePresence(entry) { try { if (typeof dataStore.upsertPresence === "function") await dataStore.upsertPresence({ ...entry, lastSeenAt: new Date().toISOString() }); } catch (_e) {} }
function loginResponse(u) {
  const token = signToken({ role: u.role, name: u.name, email: u.email, exp: Date.now() + TOKEN_TTL_SECONDS * 1000 });
  return { ok: true, token, user: { email: u.email, role: u.role, name: u.name } };
}

function memberKey(member) {
  return `${String(member.role || "").trim().toLowerCase()}::${String(member.email || "").trim().toLowerCase()}`;
}

function conversationKeyForMembers(members) {
  return (members || []).map(memberKey).sort().join("|");
}

function safeAttachment(input) {
  if (!input || typeof input !== "object") return null;
  const kind = String(input.kind || "").trim().toLowerCase();
  const name = String(input.name || "").trim();
  const dataUrl = String(input.dataUrl || "").trim();
  const size = Number(input.size || 0);
  if (!["image", "video", "file"].includes(kind) || !name || !dataUrl) return null;
  return {
    kind,
    name,
    dataUrl: dataUrl.slice(0, 300000),
    size: Number.isFinite(size) && size > 0 ? size : dataUrl.length
  };
}

function isValidEmail(email) {
  return /^\S+@\S+\.\S+$/.test(String(email || "").trim());
}

function displayNameFromEmail(email, role) {
  const localPart = String(email || "").split("@")[0] || role;
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || `${String(role || "user").charAt(0).toUpperCase()}${String(role || "user").slice(1)}`;
}

function buildOpenLoginUser(email, role, password, existingUser) {
  if (existingUser) {
    return {
      ...existingUser,
      email,
      role,
      name: String(existingUser.name || displayNameFromEmail(email, role)),
      password: String(existingUser.password || password || "open-login")
    };
  }

  return {
    email,
    role,
    name: displayNameFromEmail(email, role),
    password: String(password || "open-login"),
    active: true,
    enabled: true
  };
}

async function upsertManagedUserAccount({ email, role, name, password, active, enabled }) {
  if (!email || !role) return null;
  const existing = await dataStore.findUserByEmailAndRole(String(email).trim().toLowerCase(), String(role).trim().toLowerCase());
  const payload = {
    email: String(email).trim().toLowerCase(),
    role: String(role).trim().toLowerCase(),
    name: String(name || (existing && existing.name) || displayNameFromEmail(email, role)).trim(),
    password: String(password || (existing && existing.password) || "123").trim(),
    active: active !== false,
    enabled: enabled !== false
  };
  return dataStore.upsertUser(payload);
}

async function handlePasswordLogin(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "").trim();
  const role = String(b.role || "").trim().toLowerCase();

  if (!email || !password || !role) {
    return sendJson(res, 400, { ok: false, message: "Email, password and role are required" });
  }

  if (!isValidEmail(email)) {
    await addLoginActivity({ role, email, success: false, method: "password", reason: "invalid-email" });
    return sendJson(res, 400, { ok: false, message: "Valid email is required" });
  }

  const existingUser = await dataStore.findUserByEmailAndRole(email, role);
  const u = buildOpenLoginUser(email, role, password, existingUser);
  if (u.active === false || u.enabled === false) {
    await addLoginActivity({ role, email, success: false, method: "password", reason: "account-disabled" });
    return sendJson(res, 403, { ok: false, message: "Account is disabled" });
  }

  if (role === "student") {
    await ensureStudentProfileForLogin(u);
  }

  await addLoginActivity({ role, email, success: true, method: "password" });
  await updatePresence({ email: u.email, role: u.role, name: u.name, status: "online" });
  return sendJson(res, 200, loginResponse(u));
}

async function ensureStudentProfileForLogin(user) {
  const students = await dataStore.getStudents();
  const existing = students.find((s) => String(s.email || "").trim().toLowerCase() === String(user.email || "").trim().toLowerCase());
  if (existing) return existing;

  const seed = students[0] || {};
  const payload = {
    name: String(user.name || "Student"),
    email: String(user.email || "").trim().toLowerCase(),
    className: String(seed.className || "Class 10"),
    division: String(seed.division || "A"),
    attendancePercentage: Number.isFinite(Number(seed.attendancePercentage)) ? Number(seed.attendancePercentage) : 0,
    active: true
  };
  return dataStore.addStudent(payload);
}

async function ensureStudentProfilesFromManagedUsers() {
  if (typeof dataStore.getUsers !== "function") return await dataStore.getStudents();
  const users = await dataStore.getUsers();
  const studentUsers = (users || []).filter((user) => String(user.role || "").trim().toLowerCase() === "student");
  for (const user of studentUsers) {
    await ensureStudentProfileForLogin(user);
  }
  return dataStore.getStudents();
}

async function handleGoogleLogin(req, res) {
  if (!isGoogleLoginConfigured()) return sendJson(res, 503, { ok: false, message: "Google login is not configured" });
  const b = await safeBody(req, res); if (!b) return;
  const credential = String(b.credential || "").trim();
  const role = String(b.role || "").trim().toLowerCase();
  if (!credential || !role) return sendJson(res, 400, { ok: false, message: "Google credential and role are required" });
  let gu;
  try { gu = await verifyGoogleCredential(credential); } catch (e) { await addLoginActivity({ role, email: "", success: false, method: "google", reason: "invalid-google" }); return sendJson(res, 401, { ok: false, message: e.message || "Invalid Google credential" }); }
  const u = await dataStore.findUserByEmailAndRole(gu.email, role);
  if (!u) { await addLoginActivity({ role, email: gu.email, success: false, method: "google", reason: "not-registered" }); return sendJson(res, 401, { ok: false, message: "This email is not registered for selected role" }); }
  if (u.active === false || u.enabled === false) return sendJson(res, 403, { ok: false, message: "Account is disabled" });
  await addLoginActivity({ role, email: gu.email, success: true, method: "google" });
  await updatePresence({ email: u.email, role: u.role, name: u.name, status: "online" });
  return sendJson(res, 200, loginResponse(u));
}

async function verifyGoogleCredential(idToken) {
  let OAuth2Client;
  try { ({ OAuth2Client } = require("google-auth-library")); } catch (_e) { throw new Error("google-auth-library not installed. Run npm install"); }
  const c = new OAuth2Client(GOOGLE_CLIENT_ID);
  let t;
  try {
    t = await c.verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID });
  } catch (e) {
    throw mapGoogleAuthError(e);
  }
  const p = t.getPayload();
  const email = String(p && p.email ? p.email : "").trim().toLowerCase();
  if (!email || p.email_verified !== true) throw new Error("Google email is not verified");
  return { email, name: String(p.name || "") };
}

function mapGoogleAuthError(error) {
  const message = String(error && error.message ? error.message : "").trim();
  if (message.includes("127.0.0.1:9") || message.includes("ECONNREFUSED")) {
    return new Error("Google sign-in is blocked by local proxy settings. The app now bypasses proxy port 9 for Google auth; restart the server and try again.");
  }
  return error instanceof Error ? error : new Error("Invalid Google credential");
}

function idFromPath(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  const id = Number(parts[parts.length - 1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}
async function handleOverviewPut(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const v = validateOverview(b);
  if (!v.ok) return sendJson(res, 400, { ok: false, message: v.message });
  const updated = await dataStore.updateAdminOverview(v.data);
  return sendJson(res, 200, { ok: true, message: "Overview updated successfully", data: updated });
}

async function handleTeacherCreate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeTeacherPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const conflicts = detectTeacherConflicts(p.data, await dataStore.getTeachers(), null);
  if (conflicts.length) return sendJson(res, 409, { ok: false, message: "Conflict detected. Teacher slot overlaps with existing schedule.", warning: { type: "conflict", conflicts } });
  const created = await dataStore.addTeacher(p.data);
  await upsertManagedUserAccount({ email: created.email, role: "teacher", name: created.name, active: true, enabled: true });
  return sendJson(res, 200, { ok: true, message: "Teacher added", data: created });
}

async function handleTeacherUpdate(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid teacher id" });
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeTeacherPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const conflicts = detectTeacherConflicts(p.data, await dataStore.getTeachers(), id);
  if (conflicts.length) return sendJson(res, 409, { ok: false, message: "Conflict detected. Teacher slot overlaps with existing schedule.", warning: { type: "conflict", conflicts } });
  const existing = (await dataStore.getTeachers()).find((teacher) => Number(teacher.id) === Number(id));
  const updated = await dataStore.updateTeacher(id, p.data);
  if (!updated) return sendJson(res, 404, { ok: false, message: "Teacher not found" });
  await upsertManagedUserAccount({
    email: updated.email,
    role: "teacher",
    name: updated.name,
    active: true,
    enabled: true
  });
  if (existing && existing.email && existing.email !== updated.email) {
    await dataStore.removeUser(String(existing.email).trim().toLowerCase(), "teacher");
  }
  return sendJson(res, 200, { ok: true, message: "Teacher updated", data: updated });
}

async function handleTeacherDelete(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid teacher id" });
  const existing = (await dataStore.getTeachers()).find((teacher) => Number(teacher.id) === Number(id));
  const removed = await dataStore.deleteTeacher(id);
  if (!removed) return sendJson(res, 404, { ok: false, message: "Teacher not found" });
  if (existing && existing.email) {
    await dataStore.removeUser(String(existing.email).trim().toLowerCase(), "teacher");
  }
  return sendJson(res, 200, { ok: true, message: "Teacher deleted" });
}

async function handleStudentCreate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeStudentPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const created = await dataStore.addStudent(p.data);
  await upsertManagedUserAccount({ email: created.email, role: "student", name: created.name, active: created.active !== false, enabled: created.active !== false });
  return sendJson(res, 200, { ok: true, message: "Student added", data: created });
}

async function handleStudentBulk(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const rows = Array.isArray(b.students) ? b.students : [];
  if (!rows.length) return sendJson(res, 400, { ok: false, message: "No students found in bulk payload" });
  const valid = []; const rejected = [];
  rows.forEach((row, idx) => {
    const p = normalizeStudentPayload(row);
    if (!p.ok) rejected.push({ row: idx + 1, reason: p.message }); else valid.push(p.data);
  });
  const created = valid.length ? await dataStore.addStudentsBulk(valid) : [];
  for (const student of created) {
    await upsertManagedUserAccount({ email: student.email, role: "student", name: student.name, active: student.active !== false, enabled: student.active !== false });
  }
  return sendJson(res, 200, { ok: true, message: `Bulk upload complete. Added ${created.length} students.`, data: created, rejected });
}

async function handleStudentUpdate(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid student id" });
  const b = await safeBody(req, res); if (!b) return;
  const u = {};
  if (b.className !== undefined) u.className = String(b.className || "").trim();
  if (b.division !== undefined) u.division = String(b.division || "").trim().toUpperCase();
  if (b.name !== undefined) u.name = String(b.name || "").trim();
  if (b.email !== undefined) u.email = String(b.email || "").trim().toLowerCase();
  if (b.attendancePercentage !== undefined) {
    const n = Number(b.attendancePercentage);
    if (!Number.isFinite(n) || n < 0 || n > 100) return sendJson(res, 400, { ok: false, message: "Attendance percentage must be 0-100" });
    u.attendancePercentage = Math.round(n);
  }
  if (!Object.keys(u).length) return sendJson(res, 400, { ok: false, message: "No valid fields provided" });
  const existing = (await dataStore.getStudents()).find((student) => Number(student.id) === Number(id));
  const updated = await dataStore.updateStudent(id, u);
  if (!updated) return sendJson(res, 404, { ok: false, message: "Student not found" });
  await upsertManagedUserAccount({
    email: updated.email,
    role: "student",
    name: updated.name,
    active: updated.active !== false,
    enabled: updated.active !== false
  });
  if (existing && existing.email && existing.email !== updated.email) {
    await dataStore.removeUser(String(existing.email).trim().toLowerCase(), "student");
  }
  return sendJson(res, 200, { ok: true, message: "Student updated", data: updated });
}

async function handleStudentDeactivate(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid student id" });
  const updated = await dataStore.updateStudent(id, { active: false });
  if (!updated) return sendJson(res, 404, { ok: false, message: "Student not found" });
  await upsertManagedUserAccount({ email: updated.email, role: "student", name: updated.name, active: false, enabled: false });
  return sendJson(res, 200, { ok: true, message: "Student deactivated", data: updated });
}

async function handleSubjectCreate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeSubjectPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const created = await dataStore.addSubject(p.data);
  return sendJson(res, 200, { ok: true, message: "Subject added", data: created });
}

async function handleSubjectUpdate(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid subject id" });
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeSubjectPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const updated = await dataStore.updateSubject(id, p.data);
  if (!updated) return sendJson(res, 404, { ok: false, message: "Subject not found" });
  return sendJson(res, 200, { ok: true, message: "Subject updated", data: updated });
}

async function handleSubjectDelete(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid subject id" });
  const removed = await dataStore.deleteSubject(id);
  if (!removed) return sendJson(res, 404, { ok: false, message: "Subject not found" });
  return sendJson(res, 200, { ok: true, message: "Subject deleted" });
}

async function handleClassroomsGet(res) {
  const rooms = await dataStore.getClassrooms();
  const tt = await dataStore.getTimetable();
  return sendJson(res, 200, { ok: true, data: rooms, availability: calcRoomAvailability(rooms, tt.timetable || []) });
}

async function handleClassroomCreate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeClassroomPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const created = await dataStore.addClassroom(p.data);
  return sendJson(res, 200, { ok: true, message: "Classroom added", data: created });
}

async function handleClassroomUpdate(req, res, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid classroom id" });
  const b = await safeBody(req, res); if (!b) return;
  const p = normalizeClassroomPayload(b);
  if (!p.ok) return sendJson(res, 400, { ok: false, message: p.message });
  const updated = await dataStore.updateClassroom(id, p.data);
  if (!updated) return sendJson(res, 404, { ok: false, message: "Classroom not found" });
  return sendJson(res, 200, { ok: true, message: "Classroom updated", data: updated });
}
async function handleTimetableGenerate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const semester = String(b.semester || "").trim();
  const workingDays = Array.isArray(b.workingDays) ? b.workingDays.map((d) => String(d).trim()).filter(Boolean) : [];
  const lectureDuration = Number(b.lectureDuration || 60);
  if (!semester || !workingDays.length || !Number.isFinite(lectureDuration) || lectureDuration < 30) {
    return sendJson(res, 400, { ok: false, message: "Semester, working days and valid lecture duration are required" });
  }

  const subjects = (await dataStore.getSubjects()).filter((s) => String(s.semester || "") === semester);
  const teachers = await dataStore.getTeachers();
  const rooms = await dataStore.getClassrooms();

  if (!subjects.length) return sendJson(res, 400, { ok: false, message: "No subjects found for selected semester" });
  if (!rooms.length) return sendJson(res, 400, { ok: false, message: "No classrooms available" });

  const out = generateTimetable({ subjects, teachers, classrooms: rooms, workingDays, lectureDuration, semester });
  const saved = await dataStore.setTimetable(out.entries, new Date().toISOString(), { semester, workingDays, lectureDuration, unallocated: out.unallocated });

  return sendJson(res, 200, { ok: true, message: "Time table generated and saved", data: saved, warning: out.unallocated.length ? { type: "partial", unallocated: out.unallocated } : null });
}

async function handleHolidayCreate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const date = String(b.date || "").trim();
  const name = String(b.name || "").trim();
  const autoReschedule = b.autoReschedule !== false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name) return sendJson(res, 400, { ok: false, message: "Holiday date and name are required" });

  const holiday = await dataStore.addHoliday({ date, name });
  const tt = await dataStore.getTimetable();
  const affected = affectedLectures(tt.timetable || [], date);
  let suggestions = [];
  if (autoReschedule && affected.length) {
    suggestions = suggestReschedule(affected, tt.timetable || [], await dataStore.getClassrooms(), date);
    await dataStore.addReschedule(suggestions);
  }

  return sendJson(res, 200, { ok: true, message: autoReschedule ? "Holiday added and reschedule suggestions created" : "Holiday added", data: holiday, affectedLectures: affected, suggestions });
}

async function handleAttendanceOtp(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const className = String(b.className || "").trim();
  const division = String(b.division || "").trim().toUpperCase();
  const subject = String(b.subject || "").trim();
  if (!className || !division || !subject) return sendJson(res, 400, { ok: false, message: "Class, division and subject are required" });
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const session = { id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`, className, division, subject, otp, startedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString() };
  await dataStore.addAttendanceSession(session);
  const students = await ensureStudentProfilesFromManagedUsers();
  const target = students.filter((s) => s.active !== false && String(s.className || "") === className && String(s.division || "").toUpperCase() === division);
  return sendJson(res, 200, { ok: true, message: "OTP session started", data: session, targetStudents: target.length });
}

async function handleAttendanceReport(res) {
  const students = await dataStore.getStudents();
  const st = await dataStore.getAttendanceState();
  return sendJson(res, 200, { ok: true, data: attendanceReport(students, st.records || []) });
}

async function handleStudentAttendanceActive(res, payload) {
  const student = await findStudentProfile(payload.email);
  if (!student) return sendJson(res, 404, { ok: false, message: "Student profile not found" });
  if (student.active === false) return sendJson(res, 403, { ok: false, message: "Student account is disabled" });

  const state = await dataStore.getAttendanceState();
  const now = Date.now();
  const activeSession = (state.sessions || [])
    .filter((s) =>
      String(s.className || "") === String(student.className || "") &&
      String(s.division || "").toUpperCase() === String(student.division || "").toUpperCase() &&
      new Date(String(s.expiresAt || "")).getTime() > now
    )
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];

  if (!activeSession) return sendJson(res, 200, { ok: true, data: null, message: "No active OTP session" });
  return sendJson(res, 200, {
    ok: true,
    data: {
      id: activeSession.id,
      className: activeSession.className,
      division: activeSession.division,
      subject: activeSession.subject,
      startedAt: activeSession.startedAt,
      expiresAt: activeSession.expiresAt
    }
  });
}

async function handleStudentAttendanceSubmit(req, res, payload) {
  const b = await safeBody(req, res); if (!b) return;
  const otp = String(b.otp || "").trim();
  if (!/^\d{6}$/.test(otp)) return sendJson(res, 400, { ok: false, message: "Valid 6-digit OTP is required" });

  const student = await findStudentProfile(payload.email);
  if (!student) return sendJson(res, 404, { ok: false, message: "Student profile not found" });
  if (student.active === false) return sendJson(res, 403, { ok: false, message: "Student account is disabled" });

  const state = await dataStore.getAttendanceState();
  const now = Date.now();
  const session = (state.sessions || [])
    .filter((s) =>
      String(s.className || "") === String(student.className || "") &&
      String(s.division || "").toUpperCase() === String(student.division || "").toUpperCase() &&
      new Date(String(s.expiresAt || "")).getTime() > now
    )
    .find((s) => String(s.otp || "") === otp);

  if (!session) return sendJson(res, 401, { ok: false, message: "Invalid or expired OTP" });

  const existing = (state.records || []).find((r) => String(r.sessionId) === String(session.id) && Number(r.studentId) === Number(student.id));
  if (existing) return sendJson(res, 200, { ok: true, message: "Attendance already marked", data: { sessionId: session.id } });

  const record = {
    sessionId: session.id,
    studentId: student.id,
    studentName: student.name,
    className: student.className,
    division: student.division,
    subject: session.subject,
    present: true,
    date: new Date().toISOString().slice(0, 10)
  };
  await dataStore.addAttendanceRecords([record]);
  return sendJson(res, 200, { ok: true, message: "Attendance marked successfully", data: { sessionId: session.id } });
}

async function ensureAssignmentCatalog() {
  const subjects = await dataStore.getSubjects();
  if (typeof dataStore.getAssignmentState !== "function" || typeof dataStore.saveAssignmentState !== "function") {
    const assignments = (subjects || []).slice(0, 6).map((subject, idx) => ({
      id: idx + 1,
      title: `${subject.name} worksheet ${idx + 1}`,
      subjectName: subject.name,
      faculty: subject.assignedFaculty,
      dueDate: dateAfterDays(2 + idx),
      description: `Complete the ${subject.name} practice worksheet and submit your answers.`,
      status: "Open"
    }));
    return { assignments, submissions: [] };
  }

  const state = await dataStore.getAssignmentState();
  state.assignments = Array.isArray(state.assignments) ? state.assignments : [];
  state.submissions = Array.isArray(state.submissions) ? state.submissions : [];
  state.nextId = Number.isFinite(Number(state.nextId)) ? Number(state.nextId) : 1;
  if (!state.assignments.length) {
    state.assignments = (subjects || []).slice(0, 12).map((subject, idx) => ({
      id: state.nextId++,
      title: `${subject.name} worksheet ${idx + 1}`,
      subjectName: subject.name,
      faculty: subject.assignedFaculty,
      dueDate: dateAfterDays(2 + idx),
      description: `Complete the ${subject.name} practice worksheet and submit your answers.`,
      status: "Open"
    }));
    await dataStore.saveAssignmentState(state);
  }
  return { assignments: state.assignments, submissions: state.submissions };
}

async function ensureModuleCatalogs(students) {
  const subjects = await dataStore.getSubjects();
  const roster = Array.isArray(students) ? students : await dataStore.getStudents();
  if (typeof dataStore.getModuleState !== "function" || typeof dataStore.saveModuleState !== "function") {
    return {
      announcements: [
        { id: 1, title: "Class test schedule updated", message: "Updated test schedule is available.", date: dateAfterDays(1), author: "Teacher Desk" }
      ],
      quizzes: (subjects || []).slice(0, 5).map((subject, idx) => ({ id: idx + 1, title: `${subject.name} quick quiz ${idx + 1}`, subjectName: subject.name, questions: 10 + idx * 2, maxScore: 100 })),
      quizAttempts: [],
      studyMaterials: (subjects || []).slice(0, 8).map((subject, idx) => ({ id: idx + 1, title: `${subject.name} notes ${idx + 1}`, subjectName: subject.name, type: idx % 2 === 0 ? "PDF" : "Video", linkLabel: idx % 2 === 0 ? "Open PDF" : "Watch Video" })),
      fees: (roster || []).map((student, idx) => ({ studentId: student.id, status: idx % 2 === 0 ? "Paid" : "Pending", nextDueDate: dateAfterDays(14), amountDue: idx % 2 === 0 ? 0 : 4200 }))
    };
  }

  const state = await dataStore.getModuleState();
  state.announcements = Array.isArray(state.announcements) ? state.announcements : [];
  state.quizzes = Array.isArray(state.quizzes) ? state.quizzes : [];
  state.quizAttempts = Array.isArray(state.quizAttempts) ? state.quizAttempts : [];
  state.studyMaterials = Array.isArray(state.studyMaterials) ? state.studyMaterials : [];
  state.fees = Array.isArray(state.fees) ? state.fees : [];
  state.nextAnnouncementId = Number.isFinite(Number(state.nextAnnouncementId)) ? Number(state.nextAnnouncementId) : 1;
  state.nextQuizId = Number.isFinite(Number(state.nextQuizId)) ? Number(state.nextQuizId) : 1;
  state.nextQuizAttemptId = Number.isFinite(Number(state.nextQuizAttemptId)) ? Number(state.nextQuizAttemptId) : 1;
  state.nextMaterialId = Number.isFinite(Number(state.nextMaterialId)) ? Number(state.nextMaterialId) : 1;

  let dirty = false;
  if (!state.announcements.length) {
    state.announcements.push({
      id: state.nextAnnouncementId++,
      title: "Class test schedule updated",
      message: "Updated test schedule is available.",
      date: dateAfterDays(1),
      author: "Teacher Desk"
    });
    dirty = true;
  }
  if (!state.quizzes.length) {
    state.quizzes = (subjects || []).slice(0, 8).map((subject, idx) => ({
      id: state.nextQuizId++,
      title: `${subject.name} quick quiz ${idx + 1}`,
      subjectName: subject.name,
      questions: 10 + idx * 2,
      maxScore: 100
    }));
    dirty = true;
  }
  if (!state.studyMaterials.length) {
    state.studyMaterials = (subjects || []).slice(0, 8).map((subject, idx) => ({
      id: state.nextMaterialId++,
      title: `${subject.name} notes ${idx + 1}`,
      subjectName: subject.name,
      type: idx % 2 === 0 ? "PDF" : "Video",
      linkLabel: idx % 2 === 0 ? "Open PDF" : "Watch Video"
    }));
    dirty = true;
  }
  (roster || []).forEach((student, idx) => {
    if (!state.fees.some((fee) => Number(fee.studentId) === Number(student.id))) {
      state.fees.push({
        studentId: student.id,
        status: idx % 2 === 0 ? "Paid" : "Pending",
        nextDueDate: dateAfterDays(14),
        amountDue: idx % 2 === 0 ? 0 : 4200
      });
      dirty = true;
    }
  });
  if (dirty) await dataStore.saveModuleState(state);
  return state;
}

async function handleStudentAssignmentSubmit(req, res, payload, assignmentId) {
  if (!assignmentId) return sendJson(res, 400, { ok: false, message: "Invalid assignment id" });
  const body = await safeBody(req, res); if (!body) return;
  const student = await findStudentProfile(payload.email);
  if (!student) return sendJson(res, 404, { ok: false, message: "Student profile not found" });
  const { assignments } = await ensureAssignmentCatalog();
  const assignment = (assignments || []).find((item) => Number(item.id) === Number(assignmentId));
  if (!assignment) return sendJson(res, 404, { ok: false, message: "Assignment not found" });
  if (typeof dataStore.upsertAssignmentSubmission !== "function") {
    return sendJson(res, 501, { ok: false, message: "Assignment submissions are unavailable for this database provider" });
  }
  const submission = await dataStore.upsertAssignmentSubmission({
    assignmentId: Number(assignment.id),
    studentId: Number(student.id),
    studentName: student.name,
    studentEmail: student.email,
    notes: String(body.notes || "").trim(),
    status: "Submitted",
    submittedAt: new Date().toISOString()
  });
  return sendJson(res, 200, { ok: true, message: "Assignment submitted successfully", data: submission });
}

async function handleStudentQuizSubmit(req, res, payload, quizId) {
  if (!quizId) return sendJson(res, 400, { ok: false, message: "Invalid quiz id" });
  const body = await safeBody(req, res); if (!body) return;
  const student = await findStudentProfile(payload.email);
  if (!student) return sendJson(res, 404, { ok: false, message: "Student profile not found" });
  if (typeof dataStore.getModuleState !== "function" || typeof dataStore.saveModuleState !== "function") {
    return sendJson(res, 501, { ok: false, message: "Quiz submission is unavailable for this database provider" });
  }
  const state = await ensureModuleCatalogs();
  const quiz = (state.quizzes || []).find((item) => Number(item.id) === Number(quizId));
  if (!quiz) return sendJson(res, 404, { ok: false, message: "Quiz not found" });
  const score = Math.max(0, Math.min(Number(quiz.maxScore || 100), Number(body.score || Math.round((Number(quiz.maxScore || 100) * 0.8)))));
  const existingIndex = state.quizAttempts.findIndex((item) => Number(item.quizId) === Number(quiz.id) && Number(item.studentId) === Number(student.id));
  const attempt = {
    id: existingIndex >= 0 ? Number(state.quizAttempts[existingIndex].id) : state.nextQuizAttemptId++,
    quizId: Number(quiz.id),
    studentId: Number(student.id),
    studentName: student.name,
    score: Math.round(score),
    submittedAt: new Date().toISOString()
  };
  if (existingIndex >= 0) state.quizAttempts[existingIndex] = { ...state.quizAttempts[existingIndex], ...attempt };
  else state.quizAttempts.push(attempt);
  await dataStore.saveModuleState(state);
  return sendJson(res, 200, { ok: true, message: "Quiz submitted successfully", data: attempt });
}

async function handleStudentFeePay(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const student = await findStudentProfile(payload.email);
  if (!student) return sendJson(res, 404, { ok: false, message: "Student profile not found" });
  if (typeof dataStore.getModuleState !== "function" || typeof dataStore.saveModuleState !== "function") {
    return sendJson(res, 501, { ok: false, message: "Fee payment is unavailable for this database provider" });
  }
  const state = await ensureModuleCatalogs();
  const fee = state.fees.find((item) => Number(item.studentId) === Number(student.id));
  if (!fee) return sendJson(res, 404, { ok: false, message: "Fee record not found" });
  fee.status = "Paid";
  fee.amountDue = 0;
  fee.lastPaidAt = new Date().toISOString();
  fee.nextDueDate = String(body.nextDueDate || dateAfterDays(30));
  await dataStore.saveModuleState(state);
  return sendJson(res, 200, { ok: true, message: "Fee payment recorded", data: fee });
}

async function findStudentProfile(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const students = await ensureStudentProfilesFromManagedUsers();
  const existing = students.find((s) => String(s.email || "").trim().toLowerCase() === normalizedEmail);
  if (existing) return existing;
  const linkedUser = typeof dataStore.findUserByEmailAndRole === "function" ? await dataStore.findUserByEmailAndRole(normalizedEmail, "student") : null;
  if (!linkedUser) return null;
  return ensureStudentProfileForLogin(linkedUser);
}

async function handleStudentModulesData(res, payload) {
  const student = await findStudentProfile(payload.email);
  if (!student) return sendJson(res, 404, { ok: false, message: "Student profile not found" });
  if (student.active === false) return sendJson(res, 403, { ok: false, message: "Student account is disabled" });

  const [subjects, students, ttState, holidayState, overview, attendanceState] = await Promise.all([
    dataStore.getSubjects(),
    dataStore.getStudents(),
    dataStore.getTimetable(),
    dataStore.getHolidays(),
    dataStore.getAdminOverview(),
    dataStore.getAttendanceState()
  ]);

  const timetable = (ttState.timetable || []).slice(0, 10).map((row) => ({
    day: row.day,
    start: row.start,
    end: row.end,
    subject: row.subjectName,
    faculty: row.faculty,
    classroom: row.classroomName
  }));

  const upcomingHolidays = [
    ...(Array.isArray(overview && overview.upcomingHolidays) ? overview.upcomingHolidays : []),
    ...((holidayState && Array.isArray(holidayState.holidays)) ? holidayState.holidays : [])
  ]
    .filter((h) => h && h.date && h.name)
    .filter((item, idx, arr) => arr.findIndex((x) => x.date === item.date && x.name === item.name) === idx)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 8);

  const assignmentCatalog = await ensureAssignmentCatalog();
  const assignments = (assignmentCatalog.assignments || []).map((assignment) => {
    const submission = (assignmentCatalog.submissions || []).find((item) => Number(item.assignmentId) === Number(assignment.id) && Number(item.studentId) === Number(student.id));
    return {
      id: assignment.id,
      title: assignment.title,
      dueDate: assignment.dueDate,
      subjectName: assignment.subjectName,
      faculty: assignment.faculty,
      description: assignment.description,
      status: submission ? "Submitted" : "Pending",
      submittedAt: submission ? submission.submittedAt : "",
      notes: submission ? submission.notes : ""
    };
  });

  const moduleState = await ensureModuleCatalogs(students);
  const announcements = (moduleState.announcements || []).map((item) => ({
    id: item.id,
    title: item.title,
    date: item.date,
    message: item.message,
    author: item.author
  }));

  const classMates = (students || [])
    .filter((s) => Number(s.id) !== Number(student.id))
    .filter((s) => String(s.className || "") === String(student.className || "") && String(s.division || "").toUpperCase() === String(student.division || "").toUpperCase())
    .slice(0, 12)
    .map((s) => ({ name: s.name, email: s.email }));

  const attendance = attendanceReport([student], attendanceState.records || []);
  const attendanceRow = (attendance.rows || [])[0] || { attendance: Number(student.attendancePercentage || 0), present: 0, total: 0 };

  const results = (subjects || []).slice(0, 6).map((subject, idx) => ({
    subject: subject.name,
    score: 70 + ((Number(student.id || 1) * (idx + 3)) % 26),
    grade: ["A", "A-", "B+", "B"][idx % 4]
  }));

  const studyMaterials = (moduleState.studyMaterials || []).map((item) => ({
    id: item.id,
    title: item.title,
    type: item.type,
    subjectName: item.subjectName,
    linkLabel: item.linkLabel || "Open Material"
  }));

  const quizzes = (moduleState.quizzes || []).map((quiz) => {
    const attempt = (moduleState.quizAttempts || []).find((item) => Number(item.quizId) === Number(quiz.id) && Number(item.studentId) === Number(student.id));
    return {
      id: quiz.id,
      title: quiz.title,
      subjectName: quiz.subjectName,
      questions: quiz.questions,
      score: attempt ? attempt.score : null,
      status: attempt ? "Submitted" : "Pending"
    };
  });

  const events = [
    { title: "Science Fair", date: dateAfterDays(4) },
    { title: "Sports Meet", date: dateAfterDays(10) },
    { title: "Coding Club Meetup", date: dateAfterDays(7) }
  ];

  const fees = (moduleState.fees || []).find((item) => Number(item.studentId) === Number(student.id)) || {
    status: "Pending",
    nextDueDate: dateAfterDays(14),
    amountDue: 4200
  };

  return sendJson(res, 200, {
    ok: true,
    data: {
      student: {
        name: student.name,
        className: student.className,
        division: student.division
      },
      timetable,
      events,
      assignments,
      attendance: attendanceRow,
      subjects: (subjects || []).map((s) => ({ name: s.name, faculty: s.assignedFaculty, semester: s.semester })),
      announcements,
      holidays: upcomingHolidays,
      results,
      connect: classMates,
      quizzes,
      studyMaterials,
      fees,
      classMates,
      selfAttendance: attendanceRow
    }
  });
}

async function handleTeacherTimetable(res) {
  const timetable = (await dataStore.getTimetable()).timetable || [];
  return sendJson(res, 200, { ok: true, data: timetable });
}

async function handleTeacherSubjects(res) {
  const subjects = await dataStore.getSubjects();
  return sendJson(res, 200, { ok: true, data: subjects });
}

async function handleTeacherStudents(res) {
  const students = await dataStore.getStudents();
  return sendJson(res, 200, { ok: true, data: students.filter((s) => s.active !== false) });
}

async function handleTeacherAnnouncements(res) {
  const moduleState = await ensureModuleCatalogs();
  const overview = await dataStore.getAdminOverview();
  const holidays = await dataStore.getHolidays();
  const rows = [...(moduleState.announcements || []).map((item) => ({ title: item.title, date: item.date, author: item.author, message: item.message }))];
  (overview.upcomingHolidays || []).forEach((h) => rows.push({ title: `Holiday: ${h.name}`, date: h.date }));
  ((holidays && holidays.holidays) || []).forEach((h) => rows.push({ title: `Holiday: ${h.name}`, date: h.date }));
  return sendJson(res, 200, { ok: true, data: rows.slice(0, 20) });
}

async function handleTeacherAnnouncementCreate(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const title = String(body.title || "").trim();
  const message = String(body.message || "").trim();
  if (!title || !message) return sendJson(res, 400, { ok: false, message: "Title and message are required" });
  if (typeof dataStore.getModuleState !== "function" || typeof dataStore.saveModuleState !== "function") {
    return sendJson(res, 501, { ok: false, message: "Announcement creation is unavailable for this database provider" });
  }
  const state = await ensureModuleCatalogs();
  const announcement = {
    id: state.nextAnnouncementId++,
    title,
    message,
    date: new Date().toISOString().slice(0, 10),
    author: payload.name || payload.email
  };
  state.announcements.unshift(announcement);
  await dataStore.saveModuleState(state);
  return sendJson(res, 200, { ok: true, message: "Announcement published", data: announcement });
}

async function handleTeacherAssignments(res) {
  const catalog = await ensureAssignmentCatalog();
  const rows = (catalog.assignments || []).map((assignment) => {
    const submissions = (catalog.submissions || []).filter((item) => Number(item.assignmentId) === Number(assignment.id));
    return {
      id: assignment.id,
      title: assignment.title,
      dueDate: assignment.dueDate,
      subjectName: assignment.subjectName,
      status: submissions.length ? "Submissions received" : "Awaiting submissions",
      submittedCount: submissions.length
    };
  });
  return sendJson(res, 200, { ok: true, data: rows });
}

async function handleTeacherStudyMaterials(res) {
  const state = await ensureModuleCatalogs();
  return sendJson(res, 200, { ok: true, data: state.studyMaterials || [] });
}

async function handleTeacherStudyMaterialCreate(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const title = String(body.title || "").trim();
  const subjectName = String(body.subjectName || "").trim();
  const type = String(body.type || "").trim() || "PDF";
  if (!title || !subjectName) return sendJson(res, 400, { ok: false, message: "Title and subject are required" });
  if (typeof dataStore.getModuleState !== "function" || typeof dataStore.saveModuleState !== "function") {
    return sendJson(res, 501, { ok: false, message: "Study material creation is unavailable for this database provider" });
  }
  const state = await ensureModuleCatalogs();
  const material = {
    id: state.nextMaterialId++,
    title,
    subjectName,
    type,
    linkLabel: type.toLowerCase() === "video" ? "Watch Video" : "Open Material",
    author: payload.name || payload.email
  };
  state.studyMaterials.unshift(material);
  await dataStore.saveModuleState(state);
  return sendJson(res, 200, { ok: true, message: "Study material added", data: material });
}

async function handleTeacherClassProgress(res) {
  const students = await dataStore.getStudents();
  const state = await dataStore.getAttendanceState();
  const report = attendanceReport(students, state.records || []);
  return sendJson(res, 200, { ok: true, data: report });
}

async function handleTeacherConnect(res) {
  const teachers = await dataStore.getTeachers();
  const students = await dataStore.getStudents();
  const rows = [
    ...teachers.map((t) => ({ role: "teacher", name: t.name, email: t.email })),
    ...students.filter((s) => s.active !== false).map((s) => ({ role: "student", name: s.name, email: s.email }))
  ];
  return sendJson(res, 200, { ok: true, data: rows.slice(0, 100) });
}

async function directoryUsersForConnect() {
  const [teachers, students, state] = await Promise.all([
    dataStore.getTeachers(),
    dataStore.getStudents(),
    typeof dataStore.getCommunicationState === "function" ? dataStore.getCommunicationState() : Promise.resolve({ presence: [] })
  ]);
  const presenceMap = {};
  (state.presence || []).forEach((item) => { presenceMap[memberKey(item)] = item; });
  return [
    ...teachers.map((t) => ({ role: "teacher", name: t.name, email: String(t.email || "").trim().toLowerCase() })),
    ...students.filter((s) => s.active !== false).map((s) => ({ role: "student", name: s.name, email: String(s.email || "").trim().toLowerCase(), className: s.className, division: s.division }))
  ].map((item) => {
    const presence = presenceMap[memberKey(item)] || {};
    return {
      ...item,
      status: String(presence.status || "offline"),
      lastSeenAt: String(presence.lastSeenAt || "")
    };
  });
}

function conversationTitle(conversation, me) {
  if (conversation.type === "group") return conversation.name || "Group";
  const other = (conversation.members || []).find((member) => memberKey(member) !== memberKey(me));
  return other ? other.name || other.email : "Direct Chat";
}

function conversationPreview(conversation, messages) {
  const latest = (messages || [])
    .filter((message) => Number(message.conversationId) === Number(conversation.id))
    .sort((a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime())[0];
  if (!latest) return "No messages yet";
  if (latest.deletedAt) return "Message deleted";
  if (latest.attachment && latest.attachment.kind) return `Sent ${latest.attachment.kind}`;
  return String(latest.text || "New message");
}

function isConversationMember(conversation, me) {
  return Boolean(conversation && (conversation.members || []).some((member) => memberKey(member) === memberKey(me)));
}

function unreadCountForConversation(conversationId, me, messages) {
  return (messages || []).filter((message) =>
    Number(message.conversationId) === Number(conversationId) &&
    memberKey(message.from || {}) !== memberKey(me) &&
    !message.deletedAt &&
    Array.isArray(message.unreadBy) &&
    message.unreadBy.includes(memberKey(me))
  ).length;
}

function typingMembersForConversation(conversationId, me, typing) {
  return (typing || [])
    .filter((entry) => Number(entry.conversationId) === Number(conversationId))
    .filter((entry) => entry.isTyping === true)
    .filter((entry) => memberKey(entry) !== memberKey(me))
    .filter((entry) => Date.now() - new Date(String(entry.updatedAt || 0)).getTime() < 10000)
    .map((entry) => ({ email: entry.email, role: entry.role, name: entry.name, updatedAt: entry.updatedAt }));
}

function latestConversationMessage(conversationId, messages) {
  return (messages || [])
    .filter((message) => Number(message.conversationId) === Number(conversationId))
    .sort((a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime())[0] || null;
}

function activeCallForUser(me, calls) {
  return (calls || [])
    .filter((call) => memberKey(call.from || {}) === memberKey(me) || memberKey(call.to || {}) === memberKey(me))
    .filter((call) => ["requested", "ringing", "connecting", "active"].includes(String(call.status || "")))
    .sort((a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime())[0] || null;
}

async function handleConnectBootstrap(res, payload) {
  await updatePresence({ email: payload.email, role: payload.role, name: payload.name, status: "online" });
  const [directory, commState] = await Promise.all([
    directoryUsersForConnect(),
    dataStore.getCommunicationState()
  ]);
  const me = { email: payload.email, role: payload.role, name: payload.name };
  const groups = (commState.groups || []).filter((group) => (group.members || []).some((member) => memberKey(member) === memberKey(me)));
  const directConversations = (commState.conversations || []).filter((conversation) => conversation.type === "direct" && (conversation.members || []).some((member) => memberKey(member) === memberKey(me)));
  const groupConversations = groups.map((group) => ({ id: group.conversationId, type: "group", name: group.name, members: group.members || [] }));
  const conversations = [...directConversations, ...groupConversations]
    .filter((conversation, index, arr) => arr.findIndex((item) => Number(item.id) === Number(conversation.id)) === index)
    .map((conversation) => ({
      id: conversation.id,
      type: conversation.type,
      name: conversationTitle(conversation, me),
      preview: conversationPreview(conversation, commState.messages || []),
      members: conversation.members || [],
      lastMessageAt: ((latestConversationMessage(conversation.id, commState.messages || []) || {}).createdAt || ""),
      unreadCount: unreadCountForConversation(conversation.id, me, commState.messages || []),
      typing: typingMembersForConversation(conversation.id, me, commState.typing || [])
    }))
    .sort((a, b) => new Date(String(b.lastMessageAt || 0)).getTime() - new Date(String(a.lastMessageAt || 0)).getTime());
  const visibleConversationIds = new Set(conversations.map((item) => Number(item.id)));
  const messages = (commState.messages || [])
    .filter((message) => visibleConversationIds.has(Number(message.conversationId)))
    .sort((a, b) => new Date(String(a.createdAt || 0)).getTime() - new Date(String(b.createdAt || 0)).getTime());
  const callHistory = (commState.calls || [])
    .filter((call) => memberKey(call.from || {}) === memberKey(me) || memberKey(call.to || {}) === memberKey(me))
    .sort((a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime())
    .slice(0, 20);
  return sendJson(res, 200, {
    ok: true,
    data: {
      me,
      peers: directory.filter((item) => memberKey(item) !== memberKey(me)),
      groups,
      conversations,
      messages,
      calls: callHistory,
      activeCall: activeCallForUser(me, commState.calls || [])
    }
  });
}

async function handleConnectMessage(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  await updatePresence({ email: payload.email, role: payload.role, name: payload.name, status: "online" });
  const target = body.target && typeof body.target === "object" ? {
    email: String(body.target.email || "").trim().toLowerCase(),
    role: String(body.target.role || "").trim().toLowerCase(),
    name: String(body.target.name || "").trim()
  } : null;
  const groupId = Number(body.groupId || 0);
  const text = String(body.text || "").trim();
  const attachment = safeAttachment(body.attachment);
  if (!text && !attachment) return sendJson(res, 400, { ok: false, message: "Message text or attachment required" });

  const state = await dataStore.getCommunicationState();
  let conversation = null;
  if (groupId) {
    const group = (state.groups || []).find((item) => Number(item.id) === groupId);
    if (!group) return sendJson(res, 404, { ok: false, message: "Group not found" });
    conversation = (state.conversations || []).find((item) => Number(item.id) === Number(group.conversationId)) || { id: group.conversationId, type: "group", members: group.members || [], name: group.name };
  } else {
    if (!target || !target.email || !target.role) return sendJson(res, 400, { ok: false, message: "Chat target required" });
    const members = [
      { email: payload.email, role: payload.role, name: payload.name },
      target
    ];
    const key = conversationKeyForMembers(members);
    conversation = (state.conversations || []).find((item) => item.type === "direct" && conversationKeyForMembers(item.members || []) === key) || null;
    if (!conversation) {
      conversation = await dataStore.createConversation({ type: "direct", members, key, createdAt: new Date().toISOString() });
    }
  }

  const message = await dataStore.addMessage({
    conversationId: conversation.id,
    from: { email: payload.email, role: payload.role, name: payload.name },
    text,
    attachment,
    createdAt: new Date().toISOString(),
    unreadBy: (conversation.members || []).filter((member) => memberKey(member) !== memberKey(payload)).map((member) => memberKey(member))
  });
  if (typeof dataStore.setTyping === "function") await dataStore.setTyping({ conversationId: conversation.id, email: payload.email, role: payload.role, name: payload.name, isTyping: false, updatedAt: new Date().toISOString() });
  return sendJson(res, 200, { ok: true, message: "Message sent", data: message });
}

async function handleConnectMessageUpdate(req, res, payload, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid message id" });
  const body = await safeBody(req, res); if (!body) return;
  const text = String(body.text || "").trim();
  if (!text) return sendJson(res, 400, { ok: false, message: "Message text required" });
  const state = await dataStore.getCommunicationState();
  const message = (state.messages || []).find((item) => Number(item.id) === Number(id));
  if (!message) return sendJson(res, 404, { ok: false, message: "Message not found" });
  if (memberKey(message.from || {}) !== memberKey(payload)) return sendJson(res, 403, { ok: false, message: "Only sender can edit message" });
  const updated = await dataStore.updateMessage(id, { text, editedAt: new Date().toISOString() });
  return sendJson(res, 200, { ok: true, message: "Message updated", data: updated });
}

async function handleConnectMessageDelete(req, res, payload, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid message id" });
  const state = await dataStore.getCommunicationState();
  const message = (state.messages || []).find((item) => Number(item.id) === Number(id));
  if (!message) return sendJson(res, 404, { ok: false, message: "Message not found" });
  if (memberKey(message.from || {}) !== memberKey(payload)) return sendJson(res, 403, { ok: false, message: "Only sender can delete message" });
  const updated = await dataStore.updateMessage(id, { text: "", attachment: null, deletedAt: new Date().toISOString() });
  return sendJson(res, 200, { ok: true, message: "Message deleted", data: updated });
}

async function handleConnectGroupCreate(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const name = String(body.name || "").trim();
  const members = Array.isArray(body.members) ? body.members.map((member) => ({
    email: String(member.email || "").trim().toLowerCase(),
    role: String(member.role || "").trim().toLowerCase(),
    name: String(member.name || "").trim()
  })).filter((member) => member.email && member.role) : [];
  if (!name) return sendJson(res, 400, { ok: false, message: "Group name required" });
  const me = { email: payload.email, role: payload.role, name: payload.name };
  const allMembers = [me, ...members].filter((member, index, arr) => arr.findIndex((item) => memberKey(item) === memberKey(member)) === index);
  const conversation = await dataStore.createConversation({ type: "group", name, members: allMembers, createdAt: new Date().toISOString() });
  const group = await dataStore.createGroup({ name, members: allMembers, conversationId: conversation.id, createdBy: me, createdAt: new Date().toISOString() });
  await dataStore.addMessage({
    conversationId: conversation.id,
    from: me,
    text: `${payload.name || payload.email} created the group.`,
    attachment: null,
    createdAt: new Date().toISOString(),
    system: true,
    unreadBy: allMembers.filter((member) => memberKey(member) !== memberKey(me)).map((member) => memberKey(member))
  });
  return sendJson(res, 200, { ok: true, message: "Group created", data: group });
}

async function handleConnectTyping(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const conversationId = Number(body.conversationId || 0);
  if (!conversationId) return sendJson(res, 400, { ok: false, message: "Conversation id required" });
  await dataStore.setTyping({ conversationId, email: payload.email, role: payload.role, name: payload.name, isTyping: body.isTyping === true, updatedAt: new Date().toISOString() });
  return sendJson(res, 200, { ok: true, message: "Typing state updated" });
}

async function handleConnectMarkRead(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const conversationId = Number(body.conversationId || 0);
  if (!conversationId) return sendJson(res, 400, { ok: false, message: "Conversation id required" });
  const state = await dataStore.getCommunicationState();
  const meKey = memberKey(payload);
  const updates = (state.messages || [])
    .filter((message) => Number(message.conversationId) === conversationId && Array.isArray(message.unreadBy) && message.unreadBy.includes(meKey))
    .map((message) => dataStore.updateMessage(message.id, { unreadBy: message.unreadBy.filter((entry) => entry !== meKey) }));
  await Promise.all(updates);
  return sendJson(res, 200, { ok: true, message: "Conversation marked as read" });
}

async function handleConnectCall(req, res, payload) {
  const body = await safeBody(req, res); if (!body) return;
  const to = body.to && typeof body.to === "object" ? {
    email: String(body.to.email || "").trim().toLowerCase(),
    role: String(body.to.role || "").trim().toLowerCase(),
    name: String(body.to.name || "").trim()
  } : null;
  const kind = String(body.kind || "").trim().toLowerCase();
  if (!to || !to.email || !to.role || !["audio", "video"].includes(kind)) {
    return sendJson(res, 400, { ok: false, message: "Call target and valid call type required" });
  }
  const call = await dataStore.addCall({
    kind,
    from: { email: payload.email, role: payload.role, name: payload.name },
    to,
    status: "requested",
    createdAt: new Date().toISOString(),
    offer: null,
    answer: null,
    candidates: []
  });
  return sendJson(res, 200, { ok: true, message: `${kind === "video" ? "Video" : "Audio"} call request sent`, data: call });
}

async function handleConnectCallGet(res, payload, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid call id" });
  const state = await dataStore.getCommunicationState();
  const call = (state.calls || []).find((item) => Number(item.id) === Number(id));
  if (!call) return sendJson(res, 404, { ok: false, message: "Call not found" });
  if (![memberKey(call.from || {}), memberKey(call.to || {})].includes(memberKey(payload))) {
    return sendJson(res, 403, { ok: false, message: "Unauthorized" });
  }
  return sendJson(res, 200, { ok: true, data: call });
}

async function handleConnectCallUpdate(req, res, payload, id) {
  if (!id) return sendJson(res, 400, { ok: false, message: "Invalid call id" });
  const body = await safeBody(req, res); if (!body) return;
  const state = await dataStore.getCommunicationState();
  const call = (state.calls || []).find((item) => Number(item.id) === Number(id));
  if (!call) return sendJson(res, 404, { ok: false, message: "Call not found" });
  const meKey = memberKey(payload);
  const participants = [memberKey(call.from || {}), memberKey(call.to || {})];
  if (!participants.includes(meKey)) return sendJson(res, 403, { ok: false, message: "Unauthorized" });
  const action = String(body.action || "").trim().toLowerCase();
  const patch = {};
  if (action === "ringing") patch.status = "ringing";
  if (action === "accept") patch.status = "connecting";
  if (action === "connected") patch.status = "active";
  if (action === "end" || action === "reject") patch.status = action === "reject" ? "rejected" : "ended";
  if (body.offer) patch.offer = body.offer;
  if (body.answer) patch.answer = body.answer;
  if (body.candidate) patch.candidates = [...(call.candidates || []), { from: { email: payload.email, role: payload.role, name: payload.name }, candidate: body.candidate, createdAt: new Date().toISOString() }];
  const updated = await dataStore.updateCall(id, patch);
  return sendJson(res, 200, { ok: true, message: "Call updated", data: updated });
}

function dateAfterDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

async function handleReports(res) {
  const students = await dataStore.getStudents();
  const teachers = await dataStore.getTeachers();
  const subjects = await dataStore.getSubjects();
  const rooms = await dataStore.getClassrooms();
  const tt = (await dataStore.getTimetable()).timetable || [];
  const attendance = (await dataStore.getAttendanceState()).records || [];
  return sendJson(res, 200, { ok: true, data: analyticsReports({ students, teachers, subjects, classrooms: rooms, timetable: tt, attendanceRecords: attendance }) });
}

async function handleRoleCreate(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const role = String(b.role || "").trim().toLowerCase();
  if (!role) return sendJson(res, 400, { ok: false, message: "Role name required" });
  const roles = await dataStore.addRole(role);
  return sendJson(res, 200, { ok: true, message: "Role created", data: roles });
}

async function handleSecurityAccountsGet(res) {
  const [users, teachers, students] = await Promise.all([
    dataStore.getUsers(),
    dataStore.getTeachers(),
    dataStore.getStudents()
  ]);
  const teacherEmails = new Set((teachers || []).map((item) => String(item.email || "").trim().toLowerCase()).filter(Boolean));
  const studentEmails = new Set((students || []).map((item) => String(item.email || "").trim().toLowerCase()).filter(Boolean));
  const rows = (users || []).map((user) => {
    const email = String(user.email || "").trim().toLowerCase();
    const role = String(user.role || "").trim().toLowerCase();
    const linkedProfile = role === "teacher" ? teacherEmails.has(email) : role === "student" ? studentEmails.has(email) : true;
    return {
      email,
      role,
      name: String(user.name || ""),
      active: user.active !== false,
      enabled: user.enabled !== false,
      linkedProfile
    };
  });
  return sendJson(res, 200, { ok: true, data: rows });
}

async function handleResetPassword(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const email = String(b.email || "").trim().toLowerCase();
  const role = String(b.role || "").trim().toLowerCase();
  const newPassword = String(b.newPassword || "").trim();
  if (!email || !role || !newPassword) return sendJson(res, 400, { ok: false, message: "Email, role and new password required" });
  let updated = await dataStore.resetUserPassword(email, role, newPassword);
  if (!updated) {
    updated = await upsertManagedUserAccount({ email, role, password: newPassword, active: true, enabled: true });
  }
  return sendJson(res, 200, { ok: true, message: "Password reset successful" });
}

async function handleSetAccount(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const email = String(b.email || "").trim().toLowerCase();
  const role = String(b.role || "").trim().toLowerCase();
  const enabled = b.enabled !== false;
  if (!email || !role) return sendJson(res, 400, { ok: false, message: "Email and role required" });
  let updated = await dataStore.setUserEnabled(email, role, enabled);
  if (!updated) {
    updated = await upsertManagedUserAccount({ email, role, active: enabled, enabled });
  }
  return sendJson(res, 200, { ok: true, message: enabled ? "Account enabled" : "Account disabled" });
}

async function handleFeaturesPatch(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const keys = ["darkModeDefault", "emailNotificationEnabled", "smsOtpEnabled", "cloudBackupEnabled"];
  const patch = {};
  keys.forEach((k) => { if (b[k] !== undefined) patch[k] = Boolean(b[k]); });
  const updated = await dataStore.updateFeatureState(patch);
  return sendJson(res, 200, { ok: true, message: "Features updated", data: updated });
}

async function handleIntegrationsStatus(res) {
  const features = await dataStore.getFeatureState();
  return sendJson(res, 200, {
    ok: true,
    data: {
      googleLogin: { configured: isGoogleLoginConfigured(), enabled: isGoogleLoginConfigured(), provider: "google" },
      email: { configured: Boolean(SMTP2GO_API_KEY), provider: "smtp2go", enabled: Boolean(features && features.emailNotificationEnabled) },
      smsOtp: { configured: Boolean(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM_NUMBER), provider: "twilio", enabled: Boolean(features && features.smsOtpEnabled) },
      cloudBackup: { configured: true, provider: "json-export", enabled: Boolean(features && features.cloudBackupEnabled) }
    }
  });
}

async function handleEmailNotify(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const to = String(b.to || "").trim();
  const subject = String(b.subject || "").trim();
  if (!to || !subject) return sendJson(res, 400, { ok: false, message: "Recipient and subject required" });
  if (!/^\S+@\S+\.\S+$/.test(to)) return sendJson(res, 400, { ok: false, message: "Valid recipient email required" });
  const body = String(b.body || `EduSync Notification: ${subject}`).trim();

  if (!SMTP2GO_API_KEY) {
    return sendJson(res, 200, {
      ok: true,
      message: "Email notification queued (mock). Set SMTP2GO_API_KEY for live sending.",
      data: { provider: "mock", to, subject, queuedAt: new Date().toISOString() }
    });
  }

  try {
    const payload = {
      api_key: SMTP2GO_API_KEY,
      to: [to],
      sender: EMAIL_FROM,
      subject,
      text_body: body
    };
    const providerResponse = await httpsJsonRequest({
      hostname: "api.smtp2go.com",
      path: "/v3/email/send",
      method: "POST",
      headers: { "Content-Type": "application/json" }
    }, payload);

    if (!providerResponse.ok) {
      return sendJson(res, 502, {
        ok: false,
        message: "Email provider error",
        data: { provider: "smtp2go", response: providerResponse.body }
      });
    }

    return sendJson(res, 200, {
      ok: true,
      message: "Email notification sent",
      data: { provider: "smtp2go", to, subject, queuedAt: new Date().toISOString() }
    });
  } catch (error) {
    return sendJson(res, 502, { ok: false, message: "Email send failed", data: { provider: "smtp2go", error: error.message } });
  }
}

async function handleSmsOtp(req, res) {
  const b = await safeBody(req, res); if (!b) return;
  const phone = String(b.phone || "").trim();
  if (!phone) return sendJson(res, 400, { ok: false, message: "Phone number required" });
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM_NUMBER) {
    return sendJson(res, 200, {
      ok: true,
      message: "SMS OTP sent (mock). Set TWILIO_* env vars for live sending.",
      data: { provider: "mock", phone, otp }
    });
  }

  try {
    const pathValue = `/2010-04-01/Accounts/${encodeURIComponent(TWILIO_ACCOUNT_SID)}/Messages.json`;
    const form = `To=${encodeURIComponent(phone)}&From=${encodeURIComponent(TWILIO_FROM_NUMBER)}&Body=${encodeURIComponent(`Your EduSync OTP is ${otp}`)}`;
    const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
    const providerResponse = await httpsRawRequest({
      hostname: "api.twilio.com",
      path: pathValue,
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${auth}`
      }
    }, form);

    if (!providerResponse.ok) {
      return sendJson(res, 502, {
        ok: false,
        message: "SMS provider error",
        data: { provider: "twilio", response: providerResponse.body }
      });
    }

    return sendJson(res, 200, { ok: true, message: "SMS OTP sent", data: { provider: "twilio", phone } });
  } catch (error) {
    return sendJson(res, 502, { ok: false, message: "SMS send failed", data: { provider: "twilio", error: error.message } });
  }
}
function normalizeTeacherPayload(i) {
  const name = String(i.name || "").trim();
  const email = String(i.email || "").trim().toLowerCase();
  if (!name) return { ok: false, message: "Teacher name is required" };
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Valid teacher email is required" };
  const subjects = Array.isArray(i.subjects) ? i.subjects.map((x) => String(x).trim()).filter(Boolean) : [];
  if (!subjects.length) return { ok: false, message: "At least one subject is required" };
  const slots = Array.isArray(i.slots) ? i.slots.map((s) => ({ day: String(s.day || "").trim(), start: String(s.start || "").trim(), end: String(s.end || "").trim(), classroom: String(s.classroom || "").trim() })) : [];
  for (const s of slots) {
    if (!s.day || !s.start || !s.end || !s.classroom) return { ok: false, message: "Each time slot needs day, start, end, classroom" };
    if (!isValidTime(s.start) || !isValidTime(s.end)) return { ok: false, message: "Time format must be HH:MM" };
    if (toMin(s.start) >= toMin(s.end)) return { ok: false, message: "Slot end time must be after start time" };
  }
  return { ok: true, data: { name, email, subjects, slots } };
}

function normalizeStudentPayload(i) {
  const name = String(i.name || "").trim();
  const email = String(i.email || "").trim().toLowerCase();
  const className = String(i.className || i.class || "").trim();
  const division = String(i.division || "").trim().toUpperCase();
  const attendancePercentage = Number(i.attendancePercentage ?? i.attendance ?? 0);
  if (!name) return { ok: false, message: "Student name is required" };
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Valid student email is required" };
  if (!className) return { ok: false, message: "Class is required" };
  if (!division) return { ok: false, message: "Division is required" };
  if (!Number.isFinite(attendancePercentage) || attendancePercentage < 0 || attendancePercentage > 100) return { ok: false, message: "Attendance must be between 0 and 100" };
  return { ok: true, data: { name, email, className, division, attendancePercentage: Math.round(attendancePercentage), active: i.active !== false } };
}

function normalizeSubjectPayload(i) {
  const name = String(i.name || "").trim();
  const semester = String(i.semester || "").trim();
  const assignedFaculty = String(i.assignedFaculty || i.faculty || "").trim();
  const hoursPerWeek = Number(i.hoursPerWeek || 0);
  if (!name) return { ok: false, message: "Subject name is required" };
  if (!semester) return { ok: false, message: "Semester is required" };
  if (!assignedFaculty) return { ok: false, message: "Assigned faculty is required" };
  if (!Number.isFinite(hoursPerWeek) || hoursPerWeek < 1 || hoursPerWeek > 20) return { ok: false, message: "Hours per week must be between 1 and 20" };
  return { ok: true, data: { name, semester, assignedFaculty, hoursPerWeek: Math.round(hoursPerWeek) } };
}

function normalizeClassroomPayload(i) {
  const name = String(i.name || "").trim();
  const capacity = Number(i.capacity || 0);
  const roomType = String(i.roomType || i.type || "normal").trim().toLowerCase();
  if (!name) return { ok: false, message: "Classroom name is required" };
  if (!Number.isFinite(capacity) || capacity < 1) return { ok: false, message: "Capacity must be greater than 0" };
  if (!["normal", "lab", "smart"].includes(roomType)) return { ok: false, message: "Room type must be normal/lab/smart" };
  return { ok: true, data: { name, capacity: Math.round(capacity), roomType, isLab: roomType === "lab", isSmartRoom: roomType === "smart" } };
}

function detectTeacherConflicts(candidate, allTeachers, editingId) {
  const out = [];
  for (const slot of candidate.slots) {
    for (const t of allTeachers) {
      if (editingId && Number(t.id) === Number(editingId)) continue;
      for (const e of Array.isArray(t.slots) ? t.slots : []) {
        if (String(slot.day).toLowerCase() !== String(e.day || "").toLowerCase()) continue;
        if (String(slot.classroom).toLowerCase() !== String(e.classroom || "").toLowerCase()) continue;
        if (overlap(slot.start, slot.end, e.start, e.end)) out.push({ teacherId: t.id, teacherName: t.name, classroom: slot.classroom, day: slot.day, start: slot.start, end: slot.end, withStart: e.start, withEnd: e.end });
      }
    }
  }
  return out;
}

function generateTimetable({ subjects, teachers, classrooms, workingDays, lectureDuration, semester }) {
  const entries = []; const unallocated = [];
  const tb = new Set(); const rb = new Set();
  const daySlots = buildSlots(lectureDuration);
  const sorted = [...subjects].sort((a, b) => Number(b.hoursPerWeek || 0) - Number(a.hoursPerWeek || 0));

  for (const s of sorted) {
    const need = Number(s.hoursPerWeek || 0);
    const faculty = String(s.assignedFaculty || "").trim().toLowerCase();
    const t = teachers.find((x) => String(x.email || x.name || "").trim().toLowerCase() === faculty || String(x.name || "").trim().toLowerCase() === faculty);
    for (let i = 0; i < need; i += 1) {
      let placed = false;
      for (const d of workingDays) {
        if (placed) break;
        for (const sl of daySlots) {
          if (placed) break;
          for (const c of classrooms) {
            const tk = `${t ? t.id : faculty}|${d}|${sl.start}-${sl.end}`;
            const rk = `${c.id}|${d}|${sl.start}-${sl.end}`;
            if (tb.has(tk) || rb.has(rk)) continue;
            tb.add(tk); rb.add(rk);
            entries.push({ semester, subjectId: s.id, subjectName: s.name, faculty: s.assignedFaculty, facultyId: t ? t.id : null, classroomId: c.id, classroomName: c.name, day: d, start: sl.start, end: sl.end, duration: lectureDuration });
            placed = true;
            break;
          }
        }
      }
      if (!placed) unallocated.push({ subjectId: s.id, subjectName: s.name, reason: "No free slot without teacher/classroom clash" });
    }
  }
  return { entries, unallocated };
}

function buildSlots(duration) {
  const out = []; let start = toMin("09:00"); const end = toMin("17:00");
  while (start + duration <= end) { out.push({ start: toTime(start), end: toTime(start + duration) }); start += duration; }
  return out;
}

function calcRoomAvailability(rooms, tt) {
  const usage = {}; rooms.forEach((r) => { usage[r.id] = 0; });
  tt.forEach((e) => { if (usage[e.classroomId] !== undefined) usage[e.classroomId] += 1; });
  return rooms.map((r) => ({ classroomId: r.id, classroomName: r.name, totalSlotsUsed: usage[r.id] || 0, status: (usage[r.id] || 0) > 20 ? "Busy" : "Available" }));
}

function affectedLectures(tt, date) {
  const day = dayName(date);
  return tt.filter((e) => String(e.day || "").toLowerCase() === day.toLowerCase());
}

function suggestReschedule(affected, tt, rooms, holidayDate) {
  const used = new Set(tt.map((e) => `${e.day}|${e.start}|${e.end}|${e.classroomId}|${e.faculty || e.facultyId}`));
  const suggestions = [];
  for (const e of affected) {
    let placed = null;
    for (const d of nextDays(dayName(holidayDate))) {
      if (placed) break;
      for (const r of rooms) {
        const k = `${d}|${e.start}|${e.end}|${r.id}|${e.faculty || e.facultyId}`;
        if (used.has(k)) continue;
        used.add(k);
        placed = { forHolidayDate: holidayDate, originalDay: e.day, subjectName: e.subjectName, faculty: e.faculty, from: `${e.start}-${e.end}`, newDay: d, newStart: e.start, newEnd: e.end, classroomId: r.id, classroomName: r.name };
        break;
      }
    }
    if (placed) suggestions.push(placed);
  }
  return suggestions;
}

function attendanceReport(students, rec) {
  const mk = new Date().toISOString().slice(0, 7);
  const monthly = rec.filter((r) => String(r.date || "").startsWith(mk));
  const map = {};
  students.forEach((s) => { map[s.id] = { studentId: s.id, name: s.name, className: s.className, division: s.division, present: 0, total: 0 }; });
  monthly.forEach((r) => { if (map[r.studentId]) { map[r.studentId].total += 1; if (r.present) map[r.studentId].present += 1; } });
  const rows = Object.values(map).map((r) => ({ ...r, attendance: r.total ? Math.round((r.present / r.total) * 100) : Number((students.find((s) => s.id === r.studentId)?.attendancePercentage) || 0) }));
  const def = rows.filter((r) => r.attendance < 75);
  const overall = rows.length ? Math.round(rows.reduce((a, b) => a + b.attendance, 0) / rows.length) : 0;
  return { month: mk, overallAttendance: overall, rows, defaulters: def };
}

function analyticsReports({ students, teachers, subjects, classrooms, timetable, attendanceRecords }) {
  const a = attendanceReport(students, attendanceRecords);
  return {
    monthlyAttendancePercentage: a.overallAttendance,
    teacherWorkload: teachers.map((t) => ({ teacherId: t.id, teacherName: t.name, weeklyLectures: timetable.filter((e) => String(e.faculty || "").toLowerCase() === String(t.name || "").toLowerCase() || Number(e.facultyId) === Number(t.id)).length })),
    classroomUsage: classrooms.map((c) => ({ classroomId: c.id, classroomName: c.name, usedLectures: timetable.filter((e) => Number(e.classroomId) === Number(c.id)).length })),
    subjectDistribution: subjects.map((s) => ({ subjectId: s.id, subjectName: s.name, hoursScheduled: timetable.filter((e) => Number(e.subjectId) === Number(s.id)).length })),
    attendanceRows: a.rows
  };
}
function validateOverview(input) {
  const keys = ["totalTeachers", "totalStudents", "totalClassrooms", "todayClasses", "freeClassrooms", "attendancePercentage"];
  for (const k of keys) if (!Number.isFinite(input[k]) || input[k] < 0) return { ok: false, message: `Invalid value for ${k}` };
  if (input.attendancePercentage > 100) return { ok: false, message: "Attendance percentage must be <= 100" };
  if (!Array.isArray(input.upcomingHolidays)) return { ok: false, message: "upcomingHolidays must be an array" };
  const holidays = input.upcomingHolidays.map((h) => ({ date: String(h.date || "").trim(), name: String(h.name || "").trim() }));
  for (const h of holidays) if (!h.date || !h.name || !/^\d{4}-\d{2}-\d{2}$/.test(h.date)) return { ok: false, message: "Each holiday must be YYYY-MM-DD with name" };
  if (!input.classesByGrade || !Array.isArray(input.classesByGrade.labels) || !Array.isArray(input.classesByGrade.values)) return { ok: false, message: "classesByGrade labels and values are required" };
  if (!input.classroomOccupancy || !Array.isArray(input.classroomOccupancy.labels) || !Array.isArray(input.classroomOccupancy.values)) return { ok: false, message: "classroomOccupancy labels and values are required" };
  const gl = input.classesByGrade.labels.map((x) => String(x).trim()).filter(Boolean);
  const gv = input.classesByGrade.values.map((x) => Number(x));
  const ol = input.classroomOccupancy.labels.map((x) => String(x).trim()).filter(Boolean);
  const ov = input.classroomOccupancy.values.map((x) => Number(x));
  if (!gl.length || gl.length !== gv.length || gv.some((x) => !Number.isFinite(x) || x < 0)) return { ok: false, message: "Invalid classesByGrade values" };
  if (!ol.length || ol.length !== ov.length || ov.some((x) => !Number.isFinite(x) || x < 0)) return { ok: false, message: "Invalid classroomOccupancy values" };
  return { ok: true, data: { totalTeachers: Math.round(input.totalTeachers), totalStudents: Math.round(input.totalStudents), totalClassrooms: Math.round(input.totalClassrooms), todayClasses: Math.round(input.todayClasses), freeClassrooms: Math.round(input.freeClassrooms), attendancePercentage: Math.round(input.attendancePercentage), upcomingHolidays: holidays, classesByGrade: { labels: gl, values: gv.map((x) => Math.round(x)) }, classroomOccupancy: { labels: ol, values: ov.map((x) => Math.round(x)) } } };
}

function overlap(aS, aE, bS, bE) { const a1 = toMin(aS); const a2 = toMin(aE); const b1 = toMin(bS); const b2 = toMin(bE); return a1 < b2 && b1 < a2; }
function isValidTime(v) { return /^([01]\d|2[0-3]):([0-5]\d)$/.test(v); }
function toMin(v) { const [h, m] = String(v).split(":").map(Number); return h * 60 + m; }
function toTime(v) { const h = Math.floor(v / 60); const m = v % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; }
function dayName(date) { const d = new Date(`${date}T00:00:00`); return d.toLocaleDateString("en-US", { weekday: "long" }); }
function nextDays(cur) { const ds = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]; const i = ds.findIndex((x) => x.toLowerCase() === String(cur).toLowerCase()); return i < 0 ? ds : [...ds.slice(i + 1), ...ds.slice(0, i + 1)]; }

function httpsRawRequest(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        const status = Number(res.statusCode || 0);
        resolve({ ok: status >= 200 && status < 300, status, body: data });
      });
    });
    req.on("error", reject);
    if (body !== undefined && body !== null) req.write(body);
    req.end();
  });
}

async function httpsJsonRequest(options, jsonBody) {
  const payload = JSON.stringify(jsonBody || {});
  const merged = { ...options, headers: { ...(options.headers || {}), "Content-Length": Buffer.byteLength(payload) } };
  const response = await httpsRawRequest(merged, payload);
  try {
    const parsed = response.body ? JSON.parse(response.body) : {};
    const providerOk = parsed && (parsed.data ? parsed.data.succeeded > 0 : true);
    return { ...response, ok: response.ok && providerOk, body: parsed };
  } catch (_e) {
    return response;
  }
}

function serveStatic(req, res) {
  const requestPath = req.url === "/" ? "/index.html" : req.url;
  const safePath = path.normalize(requestPath).replace(/^([.][.][/\\])+/, "");
  const filePath = path.join(ROOT, safePath);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end("Forbidden"); return; }
  fs.readFile(filePath, (error, content) => {
    if (error) { res.writeHead(404); res.end("Not found"); return; }
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(content);
  });
}
