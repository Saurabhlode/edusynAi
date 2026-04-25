try { require("dotenv").config(); } catch (_) {}
const fs = require("fs");
const path = require("path");

async function run() {
  let mysql;
  try {
    mysql = require("mysql2/promise");
  } catch (error) {
    throw new Error("mysql2 package missing. Run npm install first.");
  }

  const dbPath = path.join(__dirname, "..", "db.json");
  const source = JSON.parse(fs.readFileSync(dbPath, "utf8"));

  const connection = await mysql.createConnection({
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "",
    database: process.env.MYSQL_DATABASE || "edusync"
  });

  try {
    await connection.query(
      `
        CREATE TABLE IF NOT EXISTS users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          password VARCHAR(255) NOT NULL,
          role VARCHAR(50) NOT NULL,
          name VARCHAR(255) NOT NULL,
          active TINYINT(1) DEFAULT 1,
          UNIQUE KEY uq_user_email_role (email, role)
        )
      `
    );

    await connection.query(
      `
        CREATE TABLE IF NOT EXISTS app_settings (
          setting_key VARCHAR(100) PRIMARY KEY,
          setting_value JSON NOT NULL
        )
      `
    );

    for (const user of source.users || []) {
      await connection.query(
        `
          INSERT INTO users (email, password, role, name, active)
          VALUES (?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            password = VALUES(password),
            name = VALUES(name),
            active = VALUES(active)
        `,
        [user.email, user.password, user.role, user.name, user.active === false ? 0 : 1]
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
      await connection.query(
        `
          INSERT INTO app_settings (setting_key, setting_value)
          VALUES (?, ?)
          ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
        `,
        [key, JSON.stringify(value)]
      );
    }

    console.log("Migration to MySQL completed.");
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exit(1);
});
