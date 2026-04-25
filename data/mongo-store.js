function createMongoStore() {
  let client = null;
  let db = null;

  async function connect() {
    if (db) return;

    let MongoClient;
    try {
      ({ MongoClient } = require("mongodb"));
    } catch (error) {
      throw new Error("mongodb package missing. Run: npm install");
    }

    const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017";
    const dbName = process.env.MONGO_DB_NAME || "edusync";

    client = new MongoClient(uri);
    await client.connect();
    db = client.db(dbName);
  }

  async function getState(key, fallback) {
    await connect();
    const doc = await db.collection("settings").findOne({ _id: key });
    if (!doc || doc.value === undefined) return fallback;
    return doc.value;
  }

  async function setState(key, value) {
    await connect();
    await db.collection("settings").updateOne(
      { _id: key },
      { $set: { value, updatedAt: new Date() } },
      { upsert: true }
    );
    return value;
  }

  async function getIdState(key, listKey) {
    const fallback = { nextId: 1, [listKey]: [] };
    const state = await getState(key, fallback);
    return {
      nextId: Number.isFinite(state.nextId) ? state.nextId : 1,
      [listKey]: Array.isArray(state[listKey]) ? state[listKey] : []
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
      const settings = await db.collection("settings").find({}).toArray();
      const users = await db.collection("users").find({}).toArray();
      const mappedSettings = {};
      settings.forEach((item) => {
        mappedSettings[item._id] = item.value;
      });
      return { users, ...mappedSettings };
    },

    async findUserByEmailAndRole(email, role) {
      await connect();
      return db.collection("users").findOne({ email, role });
    },

    async resetUserPassword(email, role, password) {
      await connect();
      const result = await db.collection("users").findOneAndUpdate(
        { email, role },
        { $set: { password } },
        { returnDocument: "after" }
      );
      return result.value || null;
    },

    async setUserEnabled(email, role, enabled) {
      await connect();
      const result = await db.collection("users").findOneAndUpdate(
        { email, role },
        { $set: { active: Boolean(enabled) } },
        { returnDocument: "after" }
      );
      return result.value || null;
    },

    async getAdminOverview() {
      const state = await getState("adminOverview", null);
      if (!state) throw new Error("adminOverview not found in MongoDB settings collection");
      return state;
    },

    async updateAdminOverview(overview) {
      return setState("adminOverview", overview);
    },

    async getTeachers() {
      const state = await getIdState("teacherManagement", "teachers");
      return state.teachers;
    },

    async addTeacher(teacher) {
      const state = await getIdState("teacherManagement", "teachers");
      const created = { ...teacher, id: state.nextId++ };
      state.teachers.push(created);
      await setState("teacherManagement", state);
      return created;
    },

    async updateTeacher(id, teacher) {
      const state = await getIdState("teacherManagement", "teachers");
      const updated = updateById(state.teachers, id, teacher);
      if (!updated) return null;
      await setState("teacherManagement", state);
      return updated;
    },

    async deleteTeacher(id) {
      const state = await getIdState("teacherManagement", "teachers");
      const result = deleteById(state.teachers, id);
      if (result.removed) {
        state.teachers = result.filtered;
        await setState("teacherManagement", state);
      }
      return result.removed;
    },

    async getStudents() {
      const state = await getIdState("studentManagement", "students");
      return state.students;
    },

    async addStudent(student) {
      const state = await getIdState("studentManagement", "students");
      const created = { ...student, id: state.nextId++ };
      state.students.push(created);
      await setState("studentManagement", state);
      return created;
    },

    async addStudentsBulk(students) {
      const state = await getIdState("studentManagement", "students");
      const created = students.map((student) => ({ ...student, id: state.nextId++ }));
      state.students.push(...created);
      await setState("studentManagement", state);
      return created;
    },

    async updateStudent(id, student) {
      const state = await getIdState("studentManagement", "students");
      const updated = updateById(state.students, id, student);
      if (!updated) return null;
      await setState("studentManagement", state);
      return updated;
    },

    async getSubjects() {
      const state = await getIdState("subjectManagement", "subjects");
      return state.subjects;
    },

    async addSubject(subject) {
      const state = await getIdState("subjectManagement", "subjects");
      const created = { ...subject, id: state.nextId++ };
      state.subjects.push(created);
      await setState("subjectManagement", state);
      return created;
    },

    async updateSubject(id, subject) {
      const state = await getIdState("subjectManagement", "subjects");
      const updated = updateById(state.subjects, id, subject);
      if (!updated) return null;
      await setState("subjectManagement", state);
      return updated;
    },

    async deleteSubject(id) {
      const state = await getIdState("subjectManagement", "subjects");
      const result = deleteById(state.subjects, id);
      if (result.removed) {
        state.subjects = result.filtered;
        await setState("subjectManagement", state);
      }
      return result.removed;
    },

    async getClassrooms() {
      const state = await getIdState("classroomManagement", "classrooms");
      return state.classrooms;
    },

    async addClassroom(classroom) {
      const state = await getIdState("classroomManagement", "classrooms");
      const created = { ...classroom, id: state.nextId++ };
      state.classrooms.push(created);
      await setState("classroomManagement", state);
      return created;
    },

    async updateClassroom(id, classroom) {
      const state = await getIdState("classroomManagement", "classrooms");
      const updated = updateById(state.classrooms, id, classroom);
      if (!updated) return null;
      await setState("classroomManagement", state);
      return updated;
    },

    async getTimetable() {
      return getState("timetableManagement", { generatedAt: "", timetable: [], meta: {} });
    },

    async setTimetable(timetable, generatedAt, meta) {
      return setState("timetableManagement", { generatedAt, timetable, meta: meta || {} });
    },

    async getHolidays() {
      return getState("holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
    },

    async addHoliday(holiday) {
      const state = await getState("holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
      const created = { ...holiday, id: Number.isFinite(state.nextId) ? state.nextId++ : 1 };
      state.holidays = Array.isArray(state.holidays) ? state.holidays : [];
      state.holidays.push(created);
      await setState("holidayManagement", state);
      return created;
    },

    async addReschedule(entries) {
      const state = await getState("holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
      state.reschedules = Array.isArray(state.reschedules) ? state.reschedules : [];
      state.reschedules.push(...entries);
      await setState("holidayManagement", state);
      return state.reschedules;
    },

    async getAttendanceState() {
      return getState("attendanceManagement", { sessions: [], records: [] });
    },

    async addAttendanceSession(session) {
      const state = await getState("attendanceManagement", { sessions: [], records: [] });
      state.sessions = Array.isArray(state.sessions) ? state.sessions : [];
      state.sessions.push(session);
      await setState("attendanceManagement", state);
      return session;
    },

    async addAttendanceRecords(records) {
      const state = await getState("attendanceManagement", { sessions: [], records: [] });
      state.records = Array.isArray(state.records) ? state.records : [];
      state.records.push(...records);
      await setState("attendanceManagement", state);
      return records;
    },

    async getSecurityState() {
      return getState("securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
    },

    async addRole(roleName) {
      const state = await getState("securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
      state.roles = Array.isArray(state.roles) ? state.roles : ["admin", "teacher", "student"];
      if (!state.roles.includes(roleName)) {
        state.roles.push(roleName);
        await setState("securityManagement", state);
      }
      return state.roles;
    },

    async addLoginActivity(entry) {
      const state = await getState("securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
      state.loginActivity = Array.isArray(state.loginActivity) ? state.loginActivity : [];
      state.loginActivity.unshift(entry);
      state.loginActivity = state.loginActivity.slice(0, 200);
      await setState("securityManagement", state);
      return entry;
    },

    async getFeatureState() {
      return getState("featureManagement", {
        darkModeDefault: false,
        emailNotificationEnabled: false,
        smsOtpEnabled: false,
        cloudBackupEnabled: false
      });
    },

    async updateFeatureState(patch) {
      const current = await this.getFeatureState();
      const updated = { ...current, ...patch };
      await setState("featureManagement", updated);
      return updated;
    }
  };
}

module.exports = { createMongoStore };
