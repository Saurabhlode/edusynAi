try { require("dotenv").config(); } catch (_) {}
const fs = require("fs");
const path = require("path");

async function run() {
  let MongoClient;
  try {
    ({ MongoClient } = require("mongodb"));
  } catch (error) {
    throw new Error("mongodb package missing. Run npm install first.");
  }

  const dbPath = path.join(__dirname, "..", "db.json");
  const source = JSON.parse(fs.readFileSync(dbPath, "utf8"));

  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017";
  const dbName = process.env.MONGO_DB_NAME || "edusync";

  const client = new MongoClient(uri);
  await client.connect();

  try {
    const db = client.db(dbName);

    for (const user of source.users || []) {
      await db.collection("users").updateOne(
        { email: user.email, role: user.role },
        { $set: user },
        { upsert: true }
      );
    }

    const settingsPayload = {
      adminOverview: source.adminOverview,
      teacherManagement: source.teacherManagement || { nextId: 1, teachers: [] },
      studentManagement: source.studentManagement || { nextId: 1, students: [] },
      subjectManagement: source.subjectManagement || { nextId: 1, subjects: [] },
      classroomManagement: source.classroomManagement || { nextId: 1, classrooms: [] },
      timetableManagement: source.timetableManagement || { generatedAt: "", timetable: [], meta: {} },
      holidayManagement: source.holidayManagement || { nextId: 1, holidays: [], reschedules: [] },
      attendanceManagement: source.attendanceManagement || { sessions: [], records: [] },
      securityManagement: source.securityManagement || { roles: ["admin", "teacher", "student"], loginActivity: [] },
      featureManagement: source.featureManagement || {
        darkModeDefault: false,
        emailNotificationEnabled: false,
        smsOtpEnabled: false,
        cloudBackupEnabled: false
      }
    };

    for (const [key, value] of Object.entries(settingsPayload)) {
      await db.collection("settings").updateOne(
        { _id: key },
        { $set: { value, updatedAt: new Date() } },
        { upsert: true }
      );
    }

    console.log("Migration to MongoDB completed.");
  } finally {
    await client.close();
  }
}

run().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exit(1);
});
