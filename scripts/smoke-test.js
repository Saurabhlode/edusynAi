"use strict";

const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const PORT = Number(process.env.SMOKE_TEST_PORT || 3100);
const ROOT = path.resolve(__dirname, "..");
const SERVER_URL = `http://127.0.0.1:${PORT}`;

async function main() {
  const child = spawn(process.execPath, ["server.js"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += String(chunk); });

  try {
    await waitForServer();

    const config = await requestJson("GET", "/api/config");
    assert(config.status === 200 && config.body.ok, "Config endpoint failed");
    assert(config.body.googleEnabled === false, "Placeholder Google client id should not be treated as configured");

    const adminLogin = await requestJson("POST", "/api/login", {
      email: "admin@edusync.ai",
      password: "Admin@123",
      role: "admin"
    });
    assert(adminLogin.status === 200 && adminLogin.body.ok, "Admin login failed");

    const adminToken = adminLogin.body.token;
    const integrations = await requestJson("GET", "/api/admin/integrations/status", null, { Authorization: `Bearer ${adminToken}` });
    assert(integrations.status === 200 && integrations.body.ok, "Integration status endpoint failed");
    assert(integrations.body.data.googleLogin.configured === false, "Google integration status should be not configured with placeholder value");

    const teacherLogin = await requestJson("POST", "/api/login", {
      email: "teacher@edusync.ai",
      password: "Teacher@123",
      role: "teacher"
    });
    assert(teacherLogin.status === 200 && teacherLogin.body.ok, "Teacher login failed");

    const timetable = await requestJson("POST", "/api/admin/timetable/generate", {
      semester: "Semester 5",
      workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      lectureDuration: 45
    }, { Authorization: `Bearer ${adminToken}` });
    assert(timetable.status === 200 && timetable.body.ok, "Timetable generation failed");

    const teacherTimetable = await requestJson("GET", "/api/teacher/timetable", null, { Authorization: `Bearer ${teacherLogin.body.token}` });
    assert(teacherTimetable.status === 200 && teacherTimetable.body.ok, "Teacher timetable endpoint failed");
    assert(Array.isArray(teacherTimetable.body.data) && teacherTimetable.body.data.length > 0, "Teacher timetable should contain generated entries");

    const googleLogin = await requestJson("POST", "/api/login/google", { credential: "fake-token", role: "admin" });
    assert(googleLogin.status === 503 && googleLogin.body.ok === false, "Google login should return not configured when using placeholder credentials");

    console.log(`Smoke test passed on ${SERVER_URL}`);
  } finally {
    child.kill();
    await new Promise((resolve) => child.once("exit", resolve));
    if (stderr.trim()) process.stderr.write(stderr);
  }
}

function waitForServer(timeoutMs = 15000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = async () => {
      try {
        const res = await requestJson("GET", "/api/config");
        if (res.status === 200) return resolve();
      } catch (_) {}
      if (Date.now() - started > timeoutMs) return reject(new Error("Server did not start in time"));
      setTimeout(attempt, 300);
    };
    attempt();
  });
}

function requestJson(method, pathname, body, headers = {}) {
  const payload = body === undefined || body === null ? null : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(`${SERVER_URL}${pathname}`, {
      method,
      headers: {
        ...(payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
        ...headers
      }
    }, (res) => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { raw += chunk; });
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode || 0, body: raw ? JSON.parse(raw) : {} });
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
