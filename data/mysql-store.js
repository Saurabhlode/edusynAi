function createMySqlStore() {
  let pool = null;

  async function connect() {
    if (pool) return;

    let mysql;
    try {
      mysql = require("mysql2/promise");
    } catch (error) {
      throw new Error("mysql2 package missing. Run: npm install");
    }

    pool = mysql.createPool({
      host: process.env.MYSQL_HOST || "127.0.0.1",
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || "root",
      password: process.env.MYSQL_PASSWORD || "",
      database: process.env.MYSQL_DATABASE || "edusync",
      connectionLimit: 10
    });

    await pool.query("SELECT 1");
  }

  async function getSettingsValue(key, fallback) {
    await connect();
    const [rows] = await pool.query("SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1", [key]);
    if (!rows.length) return fallback;
    return JSON.parse(rows[0].setting_value);
  }

  async function upsertSettingsValue(key, value) {
    await connect();
    await pool.query(
      `
        INSERT INTO app_settings (setting_key, setting_value)
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
      `,
      [key, JSON.stringify(value)]
    );
    return value;
  }

  function normalizeIdState(parsed, listKey) {
    return {
      nextId: Number.isFinite(parsed.nextId) ? parsed.nextId : 1,
      [listKey]: Array.isArray(parsed[listKey]) ? parsed[listKey] : []
    };
  }

  function updateById(list, id, patch) {
    const index = list.findIndex((item) => Number(item.id) === Number(id));
    if (index < 0) return null;
    const updated = { ...list[index], ...patch, id: Number(id) };
    list[index] = updated;
    return updated;
  }

  function deleteById(list, id) {
    const before = list.length;
    const filtered = list.filter((item) => Number(item.id) !== Number(id));
    return { filtered, removed: filtered.length !== before };
  }

  return {
    async init() {
      await connect();
    },

    async exportAll() {
      await connect();
      const [users] = await pool.query("SELECT email, password, role, name, active FROM users");
      const [settings] = await pool.query("SELECT setting_key, setting_value FROM app_settings");
      const mapped = {};
      settings.forEach((row) => {
        mapped[row.setting_key] = JSON.parse(row.setting_value);
      });
      return { users, ...mapped };
    },

    async findUserByEmailAndRole(email, role) {
      await connect();
      const [rows] = await pool.query(
        "SELECT email, password, role, name, active FROM users WHERE email = ? AND role = ? LIMIT 1",
        [email, role]
      );
      return rows[0] || null;
    },

    async resetUserPassword(email, role, password) {
      await connect();
      const [result] = await pool.query(
        "UPDATE users SET password = ? WHERE email = ? AND role = ?",
        [password, email, role]
      );
      if (!result.affectedRows) return null;
      return this.findUserByEmailAndRole(email, role);
    },

    async setUserEnabled(email, role, enabled) {
      await connect();
      const [result] = await pool.query(
        "UPDATE users SET active = ? WHERE email = ? AND role = ?",
        [enabled ? 1 : 0, email, role]
      );
      if (!result.affectedRows) return null;
      return this.findUserByEmailAndRole(email, role);
    },

    async getAdminOverview() {
      const overview = await getSettingsValue("adminOverview", null);
      if (!overview) throw new Error("adminOverview not found in app_settings table");
      return overview;
    },

    async updateAdminOverview(overview) {
      return upsertSettingsValue("adminOverview", overview);
    },

    async getTeachers() {
      const parsed = await getSettingsValue("teacherManagement", { nextId: 1, teachers: [] });
      return normalizeIdState(parsed, "teachers").teachers;
    },

    async addTeacher(teacher) {
      const parsed = await getSettingsValue("teacherManagement", { nextId: 1, teachers: [] });
      const state = normalizeIdState(parsed, "teachers");
      const created = { ...teacher, id: state.nextId++ };
      state.teachers.push(created);
      await upsertSettingsValue("teacherManagement", state);
      return created;
    },

    async updateTeacher(id, teacher) {
      const parsed = await getSettingsValue("teacherManagement", { nextId: 1, teachers: [] });
      const state = normalizeIdState(parsed, "teachers");
      const updated = updateById(state.teachers, id, teacher);
      if (!updated) return null;
      await upsertSettingsValue("teacherManagement", state);
      return updated;
    },

    async deleteTeacher(id) {
      const parsed = await getSettingsValue("teacherManagement", { nextId: 1, teachers: [] });
      const state = normalizeIdState(parsed, "teachers");
      const result = deleteById(state.teachers, id);
      if (result.removed) {
        state.teachers = result.filtered;
        await upsertSettingsValue("teacherManagement", state);
      }
      return result.removed;
    },

    async getStudents() {
      const parsed = await getSettingsValue("studentManagement", { nextId: 1, students: [] });
      return normalizeIdState(parsed, "students").students;
    },

    async addStudent(student) {
      const parsed = await getSettingsValue("studentManagement", { nextId: 1, students: [] });
      const state = normalizeIdState(parsed, "students");
      const created = { ...student, id: state.nextId++ };
      state.students.push(created);
      await upsertSettingsValue("studentManagement", state);
      return created;
    },

    async addStudentsBulk(students) {
      const parsed = await getSettingsValue("studentManagement", { nextId: 1, students: [] });
      const state = normalizeIdState(parsed, "students");
      const created = students.map((student) => ({ ...student, id: state.nextId++ }));
      state.students.push(...created);
      await upsertSettingsValue("studentManagement", state);
      return created;
    },

    async updateStudent(id, student) {
      const parsed = await getSettingsValue("studentManagement", { nextId: 1, students: [] });
      const state = normalizeIdState(parsed, "students");
      const updated = updateById(state.students, id, student);
      if (!updated) return null;
      await upsertSettingsValue("studentManagement", state);
      return updated;
    },

    async getSubjects() {
      const parsed = await getSettingsValue("subjectManagement", { nextId: 1, subjects: [] });
      return normalizeIdState(parsed, "subjects").subjects;
    },

    async addSubject(subject) {
      const parsed = await getSettingsValue("subjectManagement", { nextId: 1, subjects: [] });
      const state = normalizeIdState(parsed, "subjects");
      const created = { ...subject, id: state.nextId++ };
      state.subjects.push(created);
      await upsertSettingsValue("subjectManagement", state);
      return created;
    },

    async updateSubject(id, subject) {
      const parsed = await getSettingsValue("subjectManagement", { nextId: 1, subjects: [] });
      const state = normalizeIdState(parsed, "subjects");
      const updated = updateById(state.subjects, id, subject);
      if (!updated) return null;
      await upsertSettingsValue("subjectManagement", state);
      return updated;
    },

    async deleteSubject(id) {
      const parsed = await getSettingsValue("subjectManagement", { nextId: 1, subjects: [] });
      const state = normalizeIdState(parsed, "subjects");
      const result = deleteById(state.subjects, id);
      if (result.removed) {
        state.subjects = result.filtered;
        await upsertSettingsValue("subjectManagement", state);
      }
      return result.removed;
    },

    async getClassrooms() {
      const parsed = await getSettingsValue("classroomManagement", { nextId: 1, classrooms: [] });
      return normalizeIdState(parsed, "classrooms").classrooms;
    },

    async addClassroom(classroom) {
      const parsed = await getSettingsValue("classroomManagement", { nextId: 1, classrooms: [] });
      const state = normalizeIdState(parsed, "classrooms");
      const created = { ...classroom, id: state.nextId++ };
      state.classrooms.push(created);
      await upsertSettingsValue("classroomManagement", state);
      return created;
    },

    async updateClassroom(id, classroom) {
      const parsed = await getSettingsValue("classroomManagement", { nextId: 1, classrooms: [] });
      const state = normalizeIdState(parsed, "classrooms");
      const updated = updateById(state.classrooms, id, classroom);
      if (!updated) return null;
      await upsertSettingsValue("classroomManagement", state);
      return updated;
    },

    async getTimetable() {
      return getSettingsValue("timetableManagement", { generatedAt: "", timetable: [], meta: {} });
    },

    async setTimetable(timetable, generatedAt, meta) {
      return upsertSettingsValue("timetableManagement", { generatedAt, timetable, meta: meta || {} });
    },

    async getHolidays() {
      return getSettingsValue("holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
    },

    async addHoliday(holiday) {
      const parsed = await getSettingsValue("holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
      const state = {
        nextId: Number.isFinite(parsed.nextId) ? parsed.nextId : 1,
        holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
        reschedules: Array.isArray(parsed.reschedules) ? parsed.reschedules : []
      };
      const created = { ...holiday, id: state.nextId++ };
      state.holidays.push(created);
      await upsertSettingsValue("holidayManagement", state);
      return created;
    },

    async addReschedule(entries) {
      const parsed = await getSettingsValue("holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
      const state = {
        nextId: Number.isFinite(parsed.nextId) ? parsed.nextId : 1,
        holidays: Array.isArray(parsed.holidays) ? parsed.holidays : [],
        reschedules: Array.isArray(parsed.reschedules) ? parsed.reschedules : []
      };
      state.reschedules.push(...entries);
      await upsertSettingsValue("holidayManagement", state);
      return state.reschedules;
    },

    async getAttendanceState() {
      return getSettingsValue("attendanceManagement", { sessions: [], records: [] });
    },

    async addAttendanceSession(session) {
      const state = await getSettingsValue("attendanceManagement", { sessions: [], records: [] });
      state.sessions = Array.isArray(state.sessions) ? state.sessions : [];
      state.sessions.push(session);
      await upsertSettingsValue("attendanceManagement", state);
      return session;
    },

    async addAttendanceRecords(records) {
      const state = await getSettingsValue("attendanceManagement", { sessions: [], records: [] });
      state.records = Array.isArray(state.records) ? state.records : [];
      state.records.push(...records);
      await upsertSettingsValue("attendanceManagement", state);
      return records;
    },

    async getSecurityState() {
      return getSettingsValue("securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
    },

    async addRole(roleName) {
      const state = await getSettingsValue("securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
      state.roles = Array.isArray(state.roles) ? state.roles : ["admin", "teacher", "student"];
      if (!state.roles.includes(roleName)) {
        state.roles.push(roleName);
        await upsertSettingsValue("securityManagement", state);
      }
      return state.roles;
    },

    async addLoginActivity(entry) {
      const state = await getSettingsValue("securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
      state.loginActivity = Array.isArray(state.loginActivity) ? state.loginActivity : [];
      state.loginActivity.unshift(entry);
      state.loginActivity = state.loginActivity.slice(0, 200);
      await upsertSettingsValue("securityManagement", state);
      return entry;
    },

    async getFeatureState() {
      return getSettingsValue("featureManagement", {
        darkModeDefault: false,
        emailNotificationEnabled: false,
        smsOtpEnabled: false,
        cloudBackupEnabled: false
      });
    },

    async updateFeatureState(patch) {
      const current = await this.getFeatureState();
      const updated = { ...current, ...patch };
      await upsertSettingsValue("featureManagement", updated);
      return updated;
    }
  };
}

module.exports = { createMySqlStore };
