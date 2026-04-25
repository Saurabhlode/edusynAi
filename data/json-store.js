const fs = require("fs");
const path = require("path");

function createJsonStore({ rootDir }) {
  const dbPath = path.join(rootDir, "db.json");

  function loadDb() {
    if (!fs.existsSync(dbPath)) {
      return {};
    }
    const raw = fs.readFileSync(dbPath, "utf8");
    try {
      return raw ? JSON.parse(raw) : {};
    } catch (_e) {
      return {};
    }
  }

  function saveDb(payload) {
    fs.writeFileSync(dbPath, JSON.stringify(payload, null, 2), "utf8");
  }

  function ensureCollection(db, key, fallback) {
    if (db[key] === undefined || db[key] === null) {
      db[key] = fallback;
    }
    return db[key];
  }

  function ensureState(db) {
    if (!db || typeof db !== "object") {
      db = {};
    }

    if (!Array.isArray(db.users)) {
      db.users = [];
    }

    if (!db.adminOverview || typeof db.adminOverview !== "object") {
      db.adminOverview = {
        totalTeachers: 0,
        totalStudents: 0,
        totalClassrooms: 0,
        todayClasses: 0,
        freeClassrooms: 0,
        attendancePercentage: 0,
        upcomingHolidays: [],
        classesByGrade: { labels: [], values: [] },
        classroomOccupancy: { labels: ["Occupied", "Free"], values: [0, 0] }
      };
    }
    ensureCollection(db, "teacherManagement", { nextId: 1, teachers: [] });
    ensureCollection(db, "studentManagement", { nextId: 1, students: [] });
    ensureCollection(db, "subjectManagement", { nextId: 1, subjects: [] });
    ensureCollection(db, "classroomManagement", { nextId: 1, classrooms: [] });
    ensureCollection(db, "timetableManagement", { generatedAt: "", timetable: [] });
    ensureCollection(db, "holidayManagement", { nextId: 1, holidays: [], reschedules: [] });
    ensureCollection(db, "attendanceManagement", { sessions: [], records: [] });
    ensureCollection(db, "assignmentManagement", { nextId: 1, nextSubmissionId: 1, assignments: [], submissions: [] });
    ensureCollection(db, "moduleManagement", {
      nextAnnouncementId: 1,
      nextQuizId: 1,
      nextQuizAttemptId: 1,
      nextMaterialId: 1,
      announcements: [],
      quizzes: [],
      quizAttempts: [],
      studyMaterials: [],
      fees: []
    });
    ensureCollection(db, "securityManagement", { roles: ["admin", "teacher", "student"], loginActivity: [] });
    ensureCollection(db, "communicationManagement", {
      nextConversationId: 1,
      nextGroupId: 1,
      nextMessageId: 1,
      nextCallId: 1,
      presence: [],
      conversations: [],
      groups: [],
      messages: [],
      calls: [],
      typing: []
    });
    ensureCollection(db, "featureManagement", {
      darkModeDefault: false,
      emailNotificationEnabled: false,
      smsOtpEnabled: false,
      cloudBackupEnabled: false
    });

    const idBuckets = [
      "teacherManagement",
      "studentManagement",
      "subjectManagement",
      "classroomManagement",
      "holidayManagement"
    ];

    idBuckets.forEach((key) => {
      if (!Number.isFinite(db[key].nextId) || db[key].nextId < 1) {
        db[key].nextId = 1;
      }
    });

    if (!Array.isArray(db.teacherManagement.teachers)) db.teacherManagement.teachers = [];
    if (!Array.isArray(db.studentManagement.students)) db.studentManagement.students = [];
    if (!Array.isArray(db.subjectManagement.subjects)) db.subjectManagement.subjects = [];
    if (!Array.isArray(db.classroomManagement.classrooms)) db.classroomManagement.classrooms = [];
    if (!Array.isArray(db.timetableManagement.timetable)) db.timetableManagement.timetable = [];
    if (!Array.isArray(db.holidayManagement.holidays)) db.holidayManagement.holidays = [];
    if (!Array.isArray(db.holidayManagement.reschedules)) db.holidayManagement.reschedules = [];
    if (!Array.isArray(db.attendanceManagement.sessions)) db.attendanceManagement.sessions = [];
    if (!Array.isArray(db.attendanceManagement.records)) db.attendanceManagement.records = [];
    if (!Number.isFinite(db.assignmentManagement.nextId) || db.assignmentManagement.nextId < 1) db.assignmentManagement.nextId = 1;
    if (!Number.isFinite(db.assignmentManagement.nextSubmissionId) || db.assignmentManagement.nextSubmissionId < 1) db.assignmentManagement.nextSubmissionId = 1;
    if (!Array.isArray(db.assignmentManagement.assignments)) db.assignmentManagement.assignments = [];
    if (!Array.isArray(db.assignmentManagement.submissions)) db.assignmentManagement.submissions = [];
    if (!Number.isFinite(db.moduleManagement.nextAnnouncementId) || db.moduleManagement.nextAnnouncementId < 1) db.moduleManagement.nextAnnouncementId = 1;
    if (!Number.isFinite(db.moduleManagement.nextQuizId) || db.moduleManagement.nextQuizId < 1) db.moduleManagement.nextQuizId = 1;
    if (!Number.isFinite(db.moduleManagement.nextQuizAttemptId) || db.moduleManagement.nextQuizAttemptId < 1) db.moduleManagement.nextQuizAttemptId = 1;
    if (!Number.isFinite(db.moduleManagement.nextMaterialId) || db.moduleManagement.nextMaterialId < 1) db.moduleManagement.nextMaterialId = 1;
    if (!Array.isArray(db.moduleManagement.announcements)) db.moduleManagement.announcements = [];
    if (!Array.isArray(db.moduleManagement.quizzes)) db.moduleManagement.quizzes = [];
    if (!Array.isArray(db.moduleManagement.quizAttempts)) db.moduleManagement.quizAttempts = [];
    if (!Array.isArray(db.moduleManagement.studyMaterials)) db.moduleManagement.studyMaterials = [];
    if (!Array.isArray(db.moduleManagement.fees)) db.moduleManagement.fees = [];
    if (!Array.isArray(db.securityManagement.roles)) db.securityManagement.roles = ["admin", "teacher", "student"];
    if (!Array.isArray(db.securityManagement.loginActivity)) db.securityManagement.loginActivity = [];
    if (!Number.isFinite(db.communicationManagement.nextConversationId) || db.communicationManagement.nextConversationId < 1) db.communicationManagement.nextConversationId = 1;
    if (!Number.isFinite(db.communicationManagement.nextGroupId) || db.communicationManagement.nextGroupId < 1) db.communicationManagement.nextGroupId = 1;
    if (!Number.isFinite(db.communicationManagement.nextMessageId) || db.communicationManagement.nextMessageId < 1) db.communicationManagement.nextMessageId = 1;
    if (!Number.isFinite(db.communicationManagement.nextCallId) || db.communicationManagement.nextCallId < 1) db.communicationManagement.nextCallId = 1;
    if (!Array.isArray(db.communicationManagement.presence)) db.communicationManagement.presence = [];
    if (!Array.isArray(db.communicationManagement.conversations)) db.communicationManagement.conversations = [];
    if (!Array.isArray(db.communicationManagement.groups)) db.communicationManagement.groups = [];
    if (!Array.isArray(db.communicationManagement.messages)) db.communicationManagement.messages = [];
    if (!Array.isArray(db.communicationManagement.calls)) db.communicationManagement.calls = [];
    if (!Array.isArray(db.communicationManagement.typing)) db.communicationManagement.typing = [];

    // users and overview already ensured above, no need to check again here

    return db;
  }

  function addWithId(db, bucketKey, listKey, payload) {
    const created = { ...payload, id: db[bucketKey].nextId++ };
    db[bucketKey][listKey].push(created);
    return created;
  }

  function updateById(db, bucketKey, listKey, id, patch) {
    const list = db[bucketKey][listKey];
    const index = list.findIndex((item) => Number(item.id) === Number(id));
    if (index < 0) {
      return null;
    }

    const updated = { ...list[index], ...patch, id: Number(id) };
    list[index] = updated;
    return updated;
  }

  function deleteById(db, bucketKey, listKey, id) {
    const list = db[bucketKey][listKey];
    const before = list.length;
    db[bucketKey][listKey] = list.filter((item) => Number(item.id) !== Number(id));
    return db[bucketKey][listKey].length !== before;
  }

  return {
    async init() {
      const db = ensureState(loadDb());
      saveDb(db);
    },

    async exportAll() {
      return ensureState(loadDb());
    },

    async getUsers() {
      const db = ensureState(loadDb());
      return Array.isArray(db.users) ? db.users : [];
    },

    async findUserByEmailAndRole(email, role) {
      const db = ensureState(loadDb());
      return db.users.find((item) => item.email === email && item.role === role) || null;
    },

    async upsertUser(userInput) {
      const db = ensureState(loadDb());
      const user = {
        email: String(userInput.email || "").trim().toLowerCase(),
        role: String(userInput.role || "").trim().toLowerCase(),
        name: String(userInput.name || "").trim(),
        password: String(userInput.password || "123").trim(),
        active: userInput.active !== false,
        enabled: userInput.enabled !== false
      };
      const index = db.users.findIndex((item) => item.email === user.email && item.role === user.role);
      if (index >= 0) {
        db.users[index] = { ...db.users[index], ...user };
      } else {
        db.users.push(user);
      }
      saveDb(db);
      return index >= 0 ? db.users[index] : user;
    },

    async resetUserPassword(email, role, password) {
      const db = ensureState(loadDb());
      const user = db.users.find((item) => item.email === email && item.role === role);
      if (!user) {
        return null;
      }
      user.password = password;
      saveDb(db);
      return user;
    },

    async setUserEnabled(email, role, enabled) {
      const db = ensureState(loadDb());
      const user = db.users.find((item) => item.email === email && item.role === role);
      if (!user) {
        return null;
      }
      user.active = Boolean(enabled);
      saveDb(db);
      return user;
    },

    async removeUser(email, role) {
      const db = ensureState(loadDb());
      const before = db.users.length;
      db.users = db.users.filter((item) => !(item.email === email && item.role === role));
      if (db.users.length !== before) saveDb(db);
      return db.users.length !== before;
    },

    async getAdminOverview() {
      const db = ensureState(loadDb());
      return db.adminOverview;
    },

    async updateAdminOverview(overview) {
      const db = ensureState(loadDb());
      db.adminOverview = overview;
      saveDb(db);
      return db.adminOverview;
    },

    async getTeachers() {
      const db = ensureState(loadDb());
      return db.teacherManagement.teachers;
    },

    async addTeacher(teacher) {
      const db = ensureState(loadDb());
      const created = addWithId(db, "teacherManagement", "teachers", teacher);
      saveDb(db);
      return created;
    },

    async updateTeacher(id, teacher) {
      const db = ensureState(loadDb());
      const updated = updateById(db, "teacherManagement", "teachers", id, teacher);
      if (!updated) return null;
      saveDb(db);
      return updated;
    },

    async deleteTeacher(id) {
      const db = ensureState(loadDb());
      const removed = deleteById(db, "teacherManagement", "teachers", id);
      if (removed) saveDb(db);
      return removed;
    },

    async getStudents() {
      const db = ensureState(loadDb());
      return db.studentManagement.students;
    },

    async addStudent(student) {
      const db = ensureState(loadDb());
      const created = addWithId(db, "studentManagement", "students", student);
      saveDb(db);
      return created;
    },

    async addStudentsBulk(students) {
      const db = ensureState(loadDb());
      const created = students.map((student) => addWithId(db, "studentManagement", "students", student));
      saveDb(db);
      return created;
    },

    async updateStudent(id, student) {
      const db = ensureState(loadDb());
      const updated = updateById(db, "studentManagement", "students", id, student);
      if (!updated) return null;
      saveDb(db);
      return updated;
    },

    async getSubjects() {
      const db = ensureState(loadDb());
      return db.subjectManagement.subjects;
    },

    async addSubject(subject) {
      const db = ensureState(loadDb());
      const created = addWithId(db, "subjectManagement", "subjects", subject);
      saveDb(db);
      return created;
    },

    async updateSubject(id, subject) {
      const db = ensureState(loadDb());
      const updated = updateById(db, "subjectManagement", "subjects", id, subject);
      if (!updated) return null;
      saveDb(db);
      return updated;
    },

    async deleteSubject(id) {
      const db = ensureState(loadDb());
      const removed = deleteById(db, "subjectManagement", "subjects", id);
      if (removed) saveDb(db);
      return removed;
    },

    async getClassrooms() {
      const db = ensureState(loadDb());
      return db.classroomManagement.classrooms;
    },

    async addClassroom(classroom) {
      const db = ensureState(loadDb());
      const created = addWithId(db, "classroomManagement", "classrooms", classroom);
      saveDb(db);
      return created;
    },

    async updateClassroom(id, classroom) {
      const db = ensureState(loadDb());
      const updated = updateById(db, "classroomManagement", "classrooms", id, classroom);
      if (!updated) return null;
      saveDb(db);
      return updated;
    },

    async getTimetable() {
      const db = ensureState(loadDb());
      return db.timetableManagement;
    },

    async setTimetable(timetable, generatedAt, meta) {
      const db = ensureState(loadDb());
      db.timetableManagement = {
        generatedAt,
        timetable,
        meta: meta || {}
      };
      saveDb(db);
      return db.timetableManagement;
    },

    async getHolidays() {
      const db = ensureState(loadDb());
      return db.holidayManagement;
    },

    async addHoliday(holiday) {
      const db = ensureState(loadDb());
      const created = addWithId(db, "holidayManagement", "holidays", holiday);
      saveDb(db);
      return created;
    },

    async addReschedule(entries) {
      const db = ensureState(loadDb());
      db.holidayManagement.reschedules.push(...entries);
      saveDb(db);
      return db.holidayManagement.reschedules;
    },

    async getAttendanceState() {
      const db = ensureState(loadDb());
      return db.attendanceManagement;
    },

    async addAttendanceSession(session) {
      const db = ensureState(loadDb());
      db.attendanceManagement.sessions.push(session);
      saveDb(db);
      return session;
    },

    async addAttendanceRecords(records) {
      const db = ensureState(loadDb());
      db.attendanceManagement.records.push(...records);
      saveDb(db);
      return records;
    },

    async getAssignmentState() {
      const db = ensureState(loadDb());
      return db.assignmentManagement;
    },

    async saveAssignmentState(state) {
      const db = ensureState(loadDb());
      db.assignmentManagement = {
        nextId: Number.isFinite(Number(state && state.nextId)) ? Number(state.nextId) : 1,
        nextSubmissionId: Number.isFinite(Number(state && state.nextSubmissionId)) ? Number(state.nextSubmissionId) : 1,
        assignments: Array.isArray(state && state.assignments) ? state.assignments : [],
        submissions: Array.isArray(state && state.submissions) ? state.submissions : []
      };
      saveDb(db);
      return db.assignmentManagement;
    },

    async upsertAssignmentSubmission(submission) {
      const db = ensureState(loadDb());
      const assignmentId = Number(submission.assignmentId || 0);
      const studentId = Number(submission.studentId || 0);
      const index = db.assignmentManagement.submissions.findIndex((item) => Number(item.assignmentId) === assignmentId && Number(item.studentId) === studentId);
      const payload = {
        id: index >= 0 ? Number(db.assignmentManagement.submissions[index].id) : db.assignmentManagement.nextSubmissionId++,
        assignmentId,
        studentId,
        studentName: String(submission.studentName || "").trim(),
        studentEmail: String(submission.studentEmail || "").trim().toLowerCase(),
        notes: String(submission.notes || "").trim(),
        status: String(submission.status || "Submitted").trim(),
        submittedAt: String(submission.submittedAt || new Date().toISOString())
      };
      if (index >= 0) db.assignmentManagement.submissions[index] = { ...db.assignmentManagement.submissions[index], ...payload };
      else db.assignmentManagement.submissions.push(payload);
      saveDb(db);
      return payload;
    },

    async getModuleState() {
      const db = ensureState(loadDb());
      return db.moduleManagement;
    },

    async saveModuleState(state) {
      const db = ensureState(loadDb());
      db.moduleManagement = {
        nextAnnouncementId: Number.isFinite(Number(state && state.nextAnnouncementId)) ? Number(state.nextAnnouncementId) : 1,
        nextQuizId: Number.isFinite(Number(state && state.nextQuizId)) ? Number(state.nextQuizId) : 1,
        nextQuizAttemptId: Number.isFinite(Number(state && state.nextQuizAttemptId)) ? Number(state.nextQuizAttemptId) : 1,
        nextMaterialId: Number.isFinite(Number(state && state.nextMaterialId)) ? Number(state.nextMaterialId) : 1,
        announcements: Array.isArray(state && state.announcements) ? state.announcements : [],
        quizzes: Array.isArray(state && state.quizzes) ? state.quizzes : [],
        quizAttempts: Array.isArray(state && state.quizAttempts) ? state.quizAttempts : [],
        studyMaterials: Array.isArray(state && state.studyMaterials) ? state.studyMaterials : [],
        fees: Array.isArray(state && state.fees) ? state.fees : []
      };
      saveDb(db);
      return db.moduleManagement;
    },

    async getCommunicationState() {
      const db = ensureState(loadDb());
      return db.communicationManagement;
    },

    async upsertPresence(entry) {
      const db = ensureState(loadDb());
      const email = String(entry.email || "").trim().toLowerCase();
      const role = String(entry.role || "").trim().toLowerCase();
      const index = db.communicationManagement.presence.findIndex((item) => item.email === email && item.role === role);
      const payload = {
        email,
        role,
        name: String(entry.name || "").trim(),
        lastSeenAt: String(entry.lastSeenAt || new Date().toISOString()),
        status: String(entry.status || "online").trim().toLowerCase()
      };
      if (index >= 0) db.communicationManagement.presence[index] = { ...db.communicationManagement.presence[index], ...payload };
      else db.communicationManagement.presence.push(payload);
      saveDb(db);
      return payload;
    },

    async createConversation(conversation) {
      const db = ensureState(loadDb());
      const created = { ...conversation, id: db.communicationManagement.nextConversationId++ };
      db.communicationManagement.conversations.push(created);
      saveDb(db);
      return created;
    },

    async createGroup(group) {
      const db = ensureState(loadDb());
      const created = { ...group, id: db.communicationManagement.nextGroupId++ };
      db.communicationManagement.groups.push(created);
      saveDb(db);
      return created;
    },

    async addGroupMembers(groupId, members) {
      const db = ensureState(loadDb());
      const group = db.communicationManagement.groups.find((item) => Number(item.id) === Number(groupId));
      if (!group) return null;
      const existing = Array.isArray(group.members) ? group.members : [];
      const incoming = Array.isArray(members) ? members : [];
      group.members = [...existing, ...incoming].filter((member, index, arr) => {
        const key = `${String(member.role || "").toLowerCase()}::${String(member.email || "").toLowerCase()}`;
        return arr.findIndex((item) => `${String(item.role || "").toLowerCase()}::${String(item.email || "").toLowerCase()}` === key) === index;
      });
      saveDb(db);
      return group;
    },

    async addMessage(message) {
      const db = ensureState(loadDb());
      const created = { ...message, id: db.communicationManagement.nextMessageId++ };
      db.communicationManagement.messages.push(created);
      saveDb(db);
      return created;
    },

    async updateMessage(id, patch) {
      const db = ensureState(loadDb());
      const message = db.communicationManagement.messages.find((item) => Number(item.id) === Number(id));
      if (!message) return null;
      Object.assign(message, patch || {});
      saveDb(db);
      return message;
    },

    async setTyping(entry) {
      const db = ensureState(loadDb());
      const key = `${Number(entry.conversationId || 0)}::${String(entry.email || "").trim().toLowerCase()}::${String(entry.role || "").trim().toLowerCase()}`;
      const index = db.communicationManagement.typing.findIndex((item) => `${Number(item.conversationId || 0)}::${String(item.email || "").trim().toLowerCase()}::${String(item.role || "").trim().toLowerCase()}` === key);
      const payload = {
        conversationId: Number(entry.conversationId || 0),
        email: String(entry.email || "").trim().toLowerCase(),
        role: String(entry.role || "").trim().toLowerCase(),
        name: String(entry.name || "").trim(),
        isTyping: entry.isTyping === true,
        updatedAt: String(entry.updatedAt || new Date().toISOString())
      };
      if (index >= 0) db.communicationManagement.typing[index] = { ...db.communicationManagement.typing[index], ...payload };
      else db.communicationManagement.typing.push(payload);
      db.communicationManagement.typing = db.communicationManagement.typing.filter((item) => Date.now() - new Date(String(item.updatedAt || 0)).getTime() < 30000);
      saveDb(db);
      return payload;
    },

    async addCall(call) {
      const db = ensureState(loadDb());
      const created = { ...call, id: db.communicationManagement.nextCallId++ };
      db.communicationManagement.calls.push(created);
      saveDb(db);
      return created;
    },

    async updateCall(id, patch) {
      const db = ensureState(loadDb());
      const call = db.communicationManagement.calls.find((item) => Number(item.id) === Number(id));
      if (!call) return null;
      Object.assign(call, patch || {});
      saveDb(db);
      return call;
    },

    async getSecurityState() {
      const db = ensureState(loadDb());
      return db.securityManagement;
    },

    async addRole(roleName) {
      const db = ensureState(loadDb());
      if (!db.securityManagement.roles.includes(roleName)) {
        db.securityManagement.roles.push(roleName);
        saveDb(db);
      }
      return db.securityManagement.roles;
    },

    async addLoginActivity(entry) {
      const db = ensureState(loadDb());
      db.securityManagement.loginActivity.unshift(entry);
      db.securityManagement.loginActivity = db.securityManagement.loginActivity.slice(0, 200);
      saveDb(db);
      return entry;
    },

    async getFeatureState() {
      const db = ensureState(loadDb());
      return db.featureManagement;
    },

    async updateFeatureState(patch) {
      const db = ensureState(loadDb());
      db.featureManagement = { ...db.featureManagement, ...patch };
      saveDb(db);
      return db.featureManagement;
    }
  };
}

module.exports = { createJsonStore };
