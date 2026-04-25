async function loadTeachers() {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) {
    return;
  }

  try {
    const response = await fetch("/api/admin/teachers", {
      headers: { Authorization: `Bearer ${token}` }
    });
    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.message || "Unable to fetch teachers");
    }

    teachersCache = Array.isArray(result.data) ? result.data : [];
    renderTeacherTable();
    renderNotifyContacts();
  } catch (error) {
    setTeacherMessage(error.message || "Unable to fetch teachers", true);
  }
}

function renderTeacherTable() {
  if (!teacherTableBody) {
    return;
  }

  if (!teachersCache.length) {
    teacherTableBody.innerHTML = `<tr><td colspan="5">No teachers added yet.</td></tr>`;
    return;
  }

  teacherTableBody.innerHTML = teachersCache
    .map((teacher) => {
      const subjects = (teacher.subjects || []).join(", ");
      const slots = (teacher.slots || [])
        .map((slot) => `${slot.day} ${slot.start}-${slot.end} (${slot.classroom})`)
        .join("<br>");

      return `
        <tr>
          <td>${escapeHtml(teacher.name)}</td>
          <td>${escapeHtml(teacher.email)}</td>
          <td>${escapeHtml(subjects)}</td>
          <td>${slots || "No slots"}</td>
          <td>
            <div class="action-row">
              <button class="btn-small" data-action="edit" data-id="${teacher.id}">Edit</button>
              <button class="btn-small" data-action="delete" data-id="${teacher.id}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function buildTeacherPayload() {
  const name = String(teacherNameEl.value || "").trim();
  const email = String(teacherEmailEl.value || "").trim().toLowerCase();
  const subjects = String(teacherSubjectsEl.value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!name) {
    return { ok: false, message: "Teacher name is required" };
  }

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return { ok: false, message: "Valid teacher email is required" };
  }

  if (!subjects.length) {
    return { ok: false, message: "At least one subject required" };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      subjects,
      slots: teacherSlotsDraft
    }
  };
}

function renderSlotDraft() {
  if (!slotListEl) {
    return;
  }

  if (!teacherSlotsDraft.length) {
    slotListEl.innerHTML = '<p class="google-note">No time slots added yet.</p>';
    return;
  }

  slotListEl.innerHTML = teacherSlotsDraft
    .map(
      (slot, idx) => `
      <div class="slot-chip">
        <span>${escapeHtml(slot.day)} ${escapeHtml(slot.start)}-${escapeHtml(slot.end)} (${escapeHtml(slot.classroom)})</span>
        <button type="button" data-remove-slot="${idx}">Remove</button>
      </div>
    `
    )
    .join("");

  slotListEl.querySelectorAll("button[data-remove-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const index = Number(btn.getAttribute("data-remove-slot"));
      teacherSlotsDraft = teacherSlotsDraft.filter((_, idx) => idx !== index);
      renderSlotDraft();
    });
  });
}

function startTeacherEdit(id) {
  const teacher = teachersCache.find((item) => Number(item.id) === Number(id));
  if (!teacher) {
    return;
  }

  teacherIdEl.value = teacher.id;
  teacherNameEl.value = teacher.name || "";
  teacherEmailEl.value = teacher.email || "";
  teacherSubjectsEl.value = (teacher.subjects || []).join(", ");
  teacherSlotsDraft = Array.isArray(teacher.slots) ? [...teacher.slots] : [];
  renderSlotDraft();
  cancelTeacherEditBtn.classList.remove("hidden");
  setTeacherMessage("Editing teacher", false);
}

async function deleteTeacher(id) {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) {
    return;
  }

  try {
    const response = await fetch(`/api/admin/teachers/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    });

    const result = await response.json();
    if (!response.ok || !result.ok) {
      setTeacherMessage(result.message || "Unable to delete teacher", true);
      return;
    }

    setTeacherMessage("Teacher and linked login account deleted", false);
    hideConflictWarning();
    await loadTeachers();
    await loadSecurityAccounts();
  } catch (error) {
    setTeacherMessage("Unable to delete teacher", true);
  }
}

function resetTeacherForm(clearMessage = true) {
  teacherIdEl.value = "";
  teacherNameEl.value = "";
  teacherEmailEl.value = "";
  teacherSubjectsEl.value = "";
  teacherSlotsDraft = [];
  renderSlotDraft();
  cancelTeacherEditBtn.classList.add("hidden");
  hideConflictWarning();

  if (clearMessage) {
    setTeacherMessage("", false);
  }
}

async function loadStudents() {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) {
    return;
  }

  try {
    const response = await fetch("/api/admin/students", {
      headers: { Authorization: `Bearer ${token}` }
    });
    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.message || "Unable to fetch students");
    }

    studentsCache = Array.isArray(result.data) ? result.data : [];
    renderStudentTable();
    renderNotifyContacts();
  } catch (error) {
    setStudentMessage(error.message || "Unable to fetch students", true);
  }
}

function renderStudentTable() {
  if (!studentTableBody) {
    return;
  }

  if (!studentsCache.length) {
    studentTableBody.innerHTML = `<tr><td colspan="6">No students added yet.</td></tr>`;
    return;
  }

  studentTableBody.innerHTML = studentsCache
    .map((student) => {
      const status = student.active === false ? "Inactive" : "Active";
      const disabled = student.active === false ? "disabled" : "";
      return `
        <tr>
          <td>${escapeHtml(student.name || "")}</td>
          <td>${escapeHtml(student.email || "")}</td>
          <td>${escapeHtml(student.className || "")} / ${escapeHtml(student.division || "")}</td>
          <td>${Number(student.attendancePercentage || 0)}%</td>
          <td>${status}</td>
          <td>
            <div class="action-row">
              <button class="btn-small" data-action="edit" data-id="${student.id}">Edit</button>
              <button class="btn-small" data-action="deactivate" data-id="${student.id}" ${disabled}>Deactivate</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function buildStudentPayload() {
  const name = String(studentNameEl.value || "").trim();
  const email = String(studentEmailEl.value || "").trim().toLowerCase();
  const className = String(studentClassEl.value || "").trim();
  const division = String(studentDivisionEl.value || "").trim().toUpperCase();
  const attendanceRaw = String(studentAttendanceEl.value || "").trim();
  const attendancePercentage = attendanceRaw ? Number(attendanceRaw) : 0;

  if (!name) {
    return { ok: false, message: "Student name is required" };
  }
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return { ok: false, message: "Valid student email is required" };
  }
  if (!className) {
    return { ok: false, message: "Class is required" };
  }
  if (!division) {
    return { ok: false, message: "Division is required" };
  }
  if (!Number.isFinite(attendancePercentage) || attendancePercentage < 0 || attendancePercentage > 100) {
    return { ok: false, message: "Attendance must be between 0 and 100" };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      className,
      division,
      attendancePercentage: Math.round(attendancePercentage)
    }
  };
}

function startStudentEdit(id) {
  const student = studentsCache.find((item) => Number(item.id) === Number(id));
  if (!student) {
    return;
  }

  studentIdEl.value = student.id;
  studentNameEl.value = student.name || "";
  studentEmailEl.value = student.email || "";
  studentClassEl.value = student.className || "";
  studentDivisionEl.value = student.division || "";
  studentAttendanceEl.value = Number(student.attendancePercentage || 0);
  cancelStudentEditBtn.classList.remove("hidden");
  setStudentMessage("Editing student", false);
}

async function deactivateStudent(id) {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) {
    return;
  }

  try {
    const response = await fetch(`/api/admin/students/${id}/deactivate`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` }
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      setStudentMessage(result.message || "Unable to deactivate student", true);
      return;
    }

    setStudentMessage("Student deactivated and login disabled", false);
    await loadStudents();
    await loadSecurityAccounts();
  } catch (error) {
    setStudentMessage("Unable to deactivate student", true);
  }
}

async function uploadStudentsCsv() {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) {
    setCsvMessage("Session expired. Login again.", true);
    return;
  }

  const file = studentCsvFileEl && studentCsvFileEl.files ? studentCsvFileEl.files[0] : null;
  if (!file) {
    setCsvMessage("Choose a CSV file first", true);
    return;
  }

  let text = "";
  try {
    text = await file.text();
  } catch (error) {
    setCsvMessage("Unable to read CSV file", true);
    return;
  }

  const parsed = parseStudentsCsv(text);
  if (!parsed.ok) {
    setCsvMessage(parsed.message, true);
    return;
  }

  try {
    const response = await fetch("/api/admin/students/bulk", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ students: parsed.rows })
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      setCsvMessage(result.message || "Bulk upload failed", true);
      return;
    }

    const rejectedCount = Array.isArray(result.rejected) ? result.rejected.length : 0;
    const note = rejectedCount ? ` (${rejectedCount} rows rejected)` : "";
    setCsvMessage(`${result.message}${note}`, false);
    await loadStudents();
    await loadSecurityAccounts();
  } catch (error) {
    setCsvMessage("Bulk upload failed", true);
  }
}

function parseStudentsCsv(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { ok: false, message: "CSV must include header and at least one row" };
  }

  const headers = lines[0].split(",").map((item) => item.trim());
  const required = ["name", "email", "division", "attendancePercentage"];
  const headerMap = {};
  headers.forEach((header, idx) => {
    headerMap[header] = idx;
  });

  for (const key of required) {
    if (headerMap[key] === undefined) {
      return { ok: false, message: `Missing CSV column: ${key}` };
    }
  }

  const classCol = headerMap.className !== undefined ? "className" : headerMap.class !== undefined ? "class" : "";
  if (!classCol) {
    return { ok: false, message: "Missing CSV column: className (or class)" };
  }

  const rows = lines.slice(1).map((line) => {
    const cols = line.split(",").map((item) => item.trim());
    return {
      name: cols[headerMap.name] || "",
      email: cols[headerMap.email] || "",
      className: cols[headerMap[classCol]] || "",
      division: cols[headerMap.division] || "",
      attendancePercentage: Number(cols[headerMap.attendancePercentage] || 0)
    };
  });

  return { ok: true, rows };
}

function resetStudentForm(clearMessage = true) {
  studentIdEl.value = "";
  studentNameEl.value = "";
  studentEmailEl.value = "";
  studentClassEl.value = "";
  studentDivisionEl.value = "";
  studentAttendanceEl.value = "";
  if (cancelStudentEditBtn) {
    cancelStudentEditBtn.classList.add("hidden");
  }
  if (clearMessage) {
    setStudentMessage("", false);
  }
}

function setStudentMessage(text, isError) {
  if (!studentMessageEl) {
    return;
  }
  studentMessageEl.textContent = text;
  if (!text) {
    studentMessageEl.className = "message";
    return;
  }
  studentMessageEl.className = isError ? "message error" : "message success";
}

function setCsvMessage(text, isError) {
  if (!csvMessageEl) {
    return;
  }
  csvMessageEl.textContent = text;
  if (!text) {
    csvMessageEl.className = "message";
    return;
  }
  csvMessageEl.className = isError ? "message error" : "message success";
}

function showConflictWarning(warning) {
  if (!conflictWarningEl) {
    return;
  }

  if (!warning || warning.type !== "conflict" || !Array.isArray(warning.conflicts) || !warning.conflicts.length) {
    hideConflictWarning();
    return;
  }

  conflictWarningEl.classList.remove("hidden");
  conflictWarningEl.innerHTML = `
    <strong>Conflict Warning:</strong>
    <ul>
      ${warning.conflicts
        .map(
          (item) =>
            `<li>${escapeHtml(item.day)} ${escapeHtml(item.start)}-${escapeHtml(item.end)} ${escapeHtml(item.classroom)} already booked with ${escapeHtml(item.teacherName)} (${escapeHtml(item.withStart)}-${escapeHtml(item.withEnd)})</li>`
        )
        .join("")}
    </ul>
  `;
}

function hideConflictWarning() {
  if (!conflictWarningEl) {
    return;
  }
  conflictWarningEl.classList.add("hidden");
  conflictWarningEl.innerHTML = "";
}

function setTeacherMessage(text, isError) {
  if (!teacherMessageEl) {
    return;
  }

  teacherMessageEl.textContent = text;
  if (!text) {
    teacherMessageEl.className = "message";
    return;
  }
  teacherMessageEl.className = isError ? "message error" : "message success";
}

function renderCharts(data) {
  destroyCharts();

  const barContext = document.getElementById("classesBarChart");
  const pieContext = document.getElementById("occupancyPieChart");
  if (!barContext || !pieContext) return;

  if (typeof Chart === "undefined") {
    renderFallbackBarChart(barContext, {
      labels: data.classesByGrade.labels,
      values: data.classesByGrade.values
    });
    renderFallbackLegendChart(pieContext, {
      labels: data.classroomOccupancy.labels,
      values: data.classroomOccupancy.values,
      colors: ["#0e8f7b", "#f59f00"]
    });
    return;
  }

  barChart = new Chart(barContext, {
    type: "bar",
    data: {
      labels: data.classesByGrade.labels,
      datasets: [
        {
          label: "Classes Today",
          data: data.classesByGrade.values,
          backgroundColor: "#0e8f7bcc",
          borderRadius: 8
        }
      ]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 2 } } }
    }
  });

  pieChart = new Chart(pieContext, {
    type: "pie",
    data: {
      labels: data.classroomOccupancy.labels,
      datasets: [
        {
          data: data.classroomOccupancy.values,
          backgroundColor: ["#0e8f7b", "#f59f00"]
        }
      ]
    },
    options: {
      plugins: {
        legend: { position: "bottom" }
      }
    }
  });
}

function destroyCharts() {
  clearFallbackChart(document.getElementById("classesBarChart"));
  clearFallbackChart(document.getElementById("occupancyPieChart"));

  if (barChart) {
    barChart.destroy();
    barChart = null;
  }

  if (pieChart) {
    pieChart.destroy();
    pieChart = null;
  }
}

function setupAdvancedHandlers() {
  if (subjectForm) subjectForm.addEventListener("submit", onSubjectSave);
  if (subjectCancelBtn) subjectCancelBtn.addEventListener("click", resetSubjectForm);
  if (subjectTableBody) {
    subjectTableBody.addEventListener("click", async (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const id = Number(target.dataset.id || 0);
      if (!id) return;
      if (target.dataset.action === "edit") startSubjectEdit(id);
      if (target.dataset.action === "delete") await deleteSubject(id);
    });
  }

  if (classroomForm) classroomForm.addEventListener("submit", onClassroomSave);
  if (classroomCancelBtn) classroomCancelBtn.addEventListener("click", resetClassroomForm);
  if (classroomTableBody) {
    classroomTableBody.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const id = Number(target.dataset.id || 0);
      if (!id || target.dataset.action !== "edit") return;
      startClassroomEdit(id);
    });
  }

  if (timetableForm) timetableForm.addEventListener("submit", onGenerateTimetable);
  if (ttPdfBtn) ttPdfBtn.addEventListener("click", () => exportTableAsPdf("ttTableBody", "timetable"));

  if (holidayForm) holidayForm.addEventListener("submit", onAddHoliday);

  if (attendanceOtpForm) attendanceOtpForm.addEventListener("submit", onStartAttendanceOtp);
  if (attReportBtn) attReportBtn.addEventListener("click", loadAttendanceReport);
  if (attExcelBtn) attExcelBtn.addEventListener("click", downloadAttendanceCsv);
  if (attPdfBtn) attPdfBtn.addEventListener("click", () => exportTableAsPdf("attTableBody", "attendance"));
  if (studentOtpForm) studentOtpForm.addEventListener("submit", onStudentSubmitOtp);
  if (studentRefreshOtpBtn) studentRefreshOtpBtn.addEventListener("click", loadStudentAttendanceSession);

  if (reportsLoadBtn) reportsLoadBtn.addEventListener("click", loadReports);
  if (moduleGridEl) moduleGridEl.addEventListener("click", onModuleCardClick);
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener("click", toggleDashboardMenu);
  }
  if (closeMenuBtn) closeMenuBtn.addEventListener("click", () => setDashboardMenuOpen(false));
  if (menuBackdropEl) menuBackdropEl.addEventListener("click", () => setDashboardMenuOpen(false));
  if (mobileSearchBtn) {
    mobileSearchBtn.addEventListener("click", () => {
      const role = getSessionValue(SESSION_KEYS.role);
      const q = window.prompt("Search modules", moduleQuery || "");
      if (q === null) return;
      moduleQuery = String(q || "").trim();
      renderRoleModules(role);
      setDashboardMenuOpen(true);
      if (moduleQuery) setMessage(moduleStatusEl, `Filtered by: ${moduleQuery}`, false);
      else setMessage(moduleStatusEl, "", false);
    });
  }
  if (mobileRefreshBtn) {
    mobileRefreshBtn.addEventListener("click", async () => {
      moduleQuery = "";
      setDashboardMenuOpen(false);
      await renderDashboard();
      setMessage(moduleStatusEl, "Dashboard refreshed.", false);
    });
  }
  if (mobileLogoutBtn) {
    mobileLogoutBtn.addEventListener("click", performLogout);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener("click", performLogout);
  }
  if (mobileBottomNav) {
    mobileBottomNav.addEventListener("click", (event) => {
      const target = event.target instanceof HTMLElement ? event.target.closest("button[data-view]") : null;
      if (!target) return;
      const role = getSessionValue(SESSION_KEYS.role);
      if (!role) return;
      renderMobileBottomView(role, target.dataset.view || "dashboard");
    });
  }

  if (roleForm) roleForm.addEventListener("submit", onCreateRole);
  if (resetPasswordForm) resetPasswordForm.addEventListener("submit", onResetPassword);
  if (accountToggleForm) accountToggleForm.addEventListener("submit", onToggleAccount);
  if (loadAccountsBtn) loadAccountsBtn.addEventListener("click", loadSecurityAccounts);
  if (accountsTableBody) {
    accountsTableBody.addEventListener("click", async (event) => {
      const target = event.target instanceof HTMLElement ? event.target.closest("button[data-action]") : null;
      if (!target) return;
      const email = String(target.getAttribute("data-email") || "").trim();
      const role = String(target.getAttribute("data-role") || "").trim();
      if (!email || !role) return;
      if (target.dataset.action === "prefill") prefillSecurityForms(email, role);
      if (target.dataset.action === "toggle") await quickToggleAccount(email, role, target.getAttribute("data-enabled") === "true");
    });
  }
  if (loadLoginActivityBtn) loadLoginActivityBtn.addEventListener("click", loadLoginActivity);

  if (featureForm) featureForm.addEventListener("submit", onSaveFeatures);
  if (emailNotifyForm) emailNotifyForm.addEventListener("submit", onSendEmailNotify);
  if (notifyContactListEl) {
    notifyContactListEl.addEventListener("click", (event) => {
      const target = event.target instanceof HTMLElement ? event.target.closest(".notify-contact") : null;
      if (!target) return;
      const email = String(target.getAttribute("data-email") || "").trim();
      if (!email) return;
      if (notifyToEl) notifyToEl.value = email;
      notifyContactListEl.querySelectorAll(".notify-contact").forEach((el) => el.classList.remove("active"));
      target.classList.add("active");
    });
  }
  if (smsOtpForm) smsOtpForm.addEventListener("submit", onSendSmsOtp);
  if (backupBtn) backupBtn.addEventListener("click", onBackupExport);
}

function authHeaders() {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

async function apiJson(url, options = {}) {
  const response = await fetch(url, options);
  const result = await response.json();
  return { response, result };
}

async function loadSubjects() {
  try {
    const { response, result } = await apiJson("/api/admin/subjects", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load subjects");
    subjectsCache = Array.isArray(result.data) ? result.data : [];
    renderSubjects();
  } catch (error) {
    setMessage(subjectMessageEl, error.message, true);
  }
}

function renderSubjects() {
  if (!subjectTableBody) return;
  if (!subjectsCache.length) {
    subjectTableBody.innerHTML = `<tr><td colspan="5">No subjects added yet.</td></tr>`;
    return;
  }
  subjectTableBody.innerHTML = subjectsCache.map((s) => `<tr><td>${escapeHtml(s.name)}</td><td>${s.hoursPerWeek}</td><td>${escapeHtml(s.assignedFaculty)}</td><td>${escapeHtml(s.semester)}</td><td><div class="action-row"><button class="btn-small" data-action="edit" data-id="${s.id}">Edit</button><button class="btn-small" data-action="delete" data-id="${s.id}">Delete</button></div></td></tr>`).join("");
}

async function onSubjectSave(e) {
  e.preventDefault();
  const payload = {
    name: String(subjectNameEl.value || "").trim(),
    hoursPerWeek: Number(subjectHoursEl.value || 0),
    assignedFaculty: String(subjectFacultyEl.value || "").trim(),
    semester: String(subjectSemesterEl.value || "").trim()
  };
  const id = Number(subjectIdEl.value || 0);
  const url = id ? `/api/admin/subjects/${id}` : "/api/admin/subjects";
  const method = id ? "PUT" : "POST";
  try {
    const { response, result } = await apiJson(url, { method, headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(payload) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to save subject");
    setMessage(subjectMessageEl, result.message || "Saved", false);
    resetSubjectForm(false);
    await loadSubjects();
  } catch (error) {
    setMessage(subjectMessageEl, error.message, true);
  }
}

function startSubjectEdit(id) {
  const s = subjectsCache.find((x) => Number(x.id) === Number(id));
  if (!s) return;
  subjectIdEl.value = s.id;
  subjectNameEl.value = s.name || "";
  subjectHoursEl.value = s.hoursPerWeek || 1;
  subjectFacultyEl.value = s.assignedFaculty || "";
  subjectSemesterEl.value = s.semester || "";
  if (subjectCancelBtn) subjectCancelBtn.classList.remove("hidden");
}

async function deleteSubject(id) {
  try {
    const { response, result } = await apiJson(`/api/admin/subjects/${id}`, { method: "DELETE", headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to delete subject");
    setMessage(subjectMessageEl, "Subject deleted", false);
    await loadSubjects();
  } catch (error) {
    setMessage(subjectMessageEl, error.message, true);
  }
}

function resetSubjectForm(clearMessage = true) {
  if (!subjectForm) return;
  subjectIdEl.value = "";
  subjectForm.reset();
  if (subjectCancelBtn) subjectCancelBtn.classList.add("hidden");
  if (clearMessage) setMessage(subjectMessageEl, "", false);
}

async function loadClassrooms() {
  try {
    const { response, result } = await apiJson("/api/admin/classrooms", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load classrooms");
    classroomsCache = (result.data || []).map((room) => {
      const av = (result.availability || []).find((a) => Number(a.classroomId) === Number(room.id));
      return { ...room, usage: av ? av.totalSlotsUsed : 0, status: av ? av.status : "Available" };
    });
    renderClassrooms();
  } catch (error) {
    setMessage(classroomMessageEl, error.message, true);
  }
}

function renderClassrooms() {
  if (!classroomTableBody) return;
  if (!classroomsCache.length) {
    classroomTableBody.innerHTML = `<tr><td colspan="6">No classrooms added yet.</td></tr>`;
    return;
  }
  classroomTableBody.innerHTML = classroomsCache.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td>${c.capacity}</td><td>${escapeHtml(c.roomType || "normal")}</td><td>${c.usage || 0}</td><td>${escapeHtml(c.status || "Available")}</td><td><button class="btn-small" data-action="edit" data-id="${c.id}">Edit</button></td></tr>`).join("");
}

async function onClassroomSave(e) {
  e.preventDefault();
  const payload = { name: String(classroomNameEl.value || "").trim(), capacity: Number(classroomCapacityEl.value || 0), roomType: String(classroomTypeEl.value || "normal") };
  const id = Number(classroomIdEl.value || 0);
  const url = id ? `/api/admin/classrooms/${id}` : "/api/admin/classrooms";
  const method = id ? "PUT" : "POST";
  try {
    const { response, result } = await apiJson(url, { method, headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(payload) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to save classroom");
    setMessage(classroomMessageEl, result.message || "Saved", false);
    resetClassroomForm(false);
    await loadClassrooms();
  } catch (error) {
    setMessage(classroomMessageEl, error.message, true);
  }
}

function startClassroomEdit(id) {
  const c = classroomsCache.find((x) => Number(x.id) === Number(id));
  if (!c) return;
  classroomIdEl.value = c.id;
  classroomNameEl.value = c.name || "";
  classroomCapacityEl.value = c.capacity || 1;
  classroomTypeEl.value = c.roomType || "normal";
  if (classroomCancelBtn) classroomCancelBtn.classList.remove("hidden");
}

function resetClassroomForm(clearMessage = true) {
  if (!classroomForm) return;
  classroomIdEl.value = "";
  classroomForm.reset();
  classroomTypeEl.value = "normal";
  if (classroomCancelBtn) classroomCancelBtn.classList.add("hidden");
  if (clearMessage) setMessage(classroomMessageEl, "", false);
}

async function loadTimetable() {
  try {
    const { response, result } = await apiJson("/api/admin/timetable", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load timetable");
    timetableCache = Array.isArray(result.data?.timetable) ? result.data.timetable : [];
    timetableMetaCache = result.data?.meta || {};
    timetableMetaCache.generatedAt = result.data?.generatedAt || "";
    renderTimetable();
  } catch (error) {
    setMessage(ttMessageEl, error.message, true);
  }
}

function renderTimetable() {
  if (!ttTableBody) return;
  if (!timetableCache.length) {
    ttTableBody.innerHTML = `<tr><td colspan="6">No schedule generated yet.</td></tr>`;
    return;
  }
  const baseDate = timetableMetaCache.generatedAt ? new Date(timetableMetaCache.generatedAt) : new Date();
  ttTableBody.innerHTML = timetableCache.map((x) => `<tr><td><strong>${escapeHtml(x.day)}</strong><br><span>${escapeHtml(formatTimetableDateLabel(x.day, baseDate))}</span></td><td>${escapeHtml(x.start)}-${escapeHtml(x.end)}</td><td>${escapeHtml(x.subjectName)}</td><td>${escapeHtml(x.faculty)}</td><td>${escapeHtml(x.classroomName)}</td><td>${escapeHtml(x.semester)}</td></tr>`).join("");
}

async function onGenerateTimetable(e) {
  e.preventDefault();
  const payload = {
    semester: String(ttSemesterEl.value || "").trim(),
    workingDays: String(ttWorkingDaysEl.value || "").split(",").map((x) => x.trim()).filter(Boolean),
    lectureDuration: Number(ttDurationEl.value || 60)
  };
  try {
    const { response, result } = await apiJson("/api/admin/timetable/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload)
    });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to generate timetable");
    timetableCache = Array.isArray(result.data?.timetable) ? result.data.timetable : [];
    timetableMetaCache = result.data?.meta || {};
    timetableMetaCache.generatedAt = result.data?.generatedAt || "";
    renderTimetable();
    setMessage(ttMessageEl, result.message || "Generated", false);
    renderWarning(ttWarningEl, result.warning?.unallocated || [], (u) => `${u.subjectName}: ${u.reason}`);
  } catch (error) {
    setMessage(ttMessageEl, error.message, true);
  }
}

async function onAddHoliday(e) {
  e.preventDefault();
  const payload = { date: String(holidayDateEl.value || ""), name: String(holidayNameEl.value || ""), autoReschedule: true };
  try {
    const { response, result } = await apiJson("/api/admin/holidays", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload)
    });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to add holiday");
    setMessage(holidayMessageEl, result.message || "Holiday added", false);
    renderWarning(holidaySuggestionsEl, result.suggestions || [], (s) => `${s.subjectName}: ${s.newDay} ${s.newStart}-${s.newEnd} @ ${s.classroomName}`);
  } catch (error) {
    setMessage(holidayMessageEl, error.message, true);
  }
}

async function onStartAttendanceOtp(e) {
  e.preventDefault();
  const payload = { className: String(attClassEl.value || "").trim(), division: String(attDivisionEl.value || "").trim(), subject: String(attSubjectEl.value || "").trim() };
  try {
    const { response, result } = await apiJson("/api/teacher/attendance/start-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload)
    });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to start OTP session");
    setMessage(attMessageEl, `${result.message}. OTP: ${result.data?.otp || "-"} | Target students: ${result.targetStudents || 0}`, false);
  } catch (error) {
    setMessage(attMessageEl, error.message, true);
  }
}

async function loadStudentAttendanceSession() {
  if (!studentOtpSessionInfoEl) return;
  try {
    const { response, result } = await apiJson("/api/student/attendance/active", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load OTP session");
    if (!result.data) {
      studentOtpSessionInfoEl.textContent = "No active OTP session right now.";
      setMessage(studentOtpMessageEl, result.message || "", false);
      return;
    }
    studentOtpSessionInfoEl.textContent = `Active session: ${result.data.subject} | ${result.data.className}-${result.data.division} | Expires: ${new Date(result.data.expiresAt).toLocaleTimeString()}`;
    setMessage(studentOtpMessageEl, "", false);
  } catch (error) {
    studentOtpSessionInfoEl.textContent = "No active OTP session.";
    setMessage(studentOtpMessageEl, error.message, true);
  }
}

async function loadStudentModulesData() {
  try {
    const { response, result } = await apiJson("/api/student/modules-data", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load module data");
    studentModuleData = result.data || {};
    setMessage(moduleStatusEl, "", false);
  } catch (error) {
    studentModuleData = null;
    setMessage(moduleStatusEl, error.message, true);
  }
}

function renderSimpleList(title, rows, mapper) {
  if (!studentModuleDataTitleEl || !studentModuleDataBodyEl) return;
  studentModuleDataTitleEl.textContent = title;
  if (!rows || !rows.length) {
    studentModuleDataBodyEl.innerHTML = `<div class="slot-chip"><span>No records available yet.</span></div>`;
    return;
  }
  studentModuleDataBodyEl.innerHTML = rows.map((row) => `<div class="slot-chip"><span>${escapeHtml(mapper(row))}</span></div>`).join("");
}

function openStudentModule(moduleId, label) {
  if (!studentModuleData) {
    setMessage(moduleStatusEl, "Loading module data...", false);
    return;
  }
  if (!studentModuleDataPanel) return;

  // Single-feature mode: show only the selected student panel.
  if (moduleId === "attendance" || moduleId === "self_attendance") {
    showOnlyStudentPanel("studentOtpPanel");
  } else {
    showOnlyStudentPanel("studentModuleDataPanel");
  }

  switch (moduleId) {
    case "timetable":
      renderSimpleList("Timetable", studentModuleData.timetable, (x) => `${formatTimetableDateLabel(x.day, new Date())} | ${x.start}-${x.end} | ${x.subject} | ${x.classroom}`);
      break;
    case "event":
      renderSimpleList("Events", studentModuleData.events, (x) => `${x.date} | ${x.title}`);
      break;
    case "assignment":
      renderSimpleList("Assignments", studentModuleData.assignments, (x) => `${x.title} | Due ${x.dueDate} | ${x.status}`);
      break;
    case "attendance":
      renderSimpleList("Attendance Summary", [studentModuleData.attendance], (x) => `Attendance: ${x.attendance}% | Present ${x.present}/${x.total}`);
      loadStudentAttendanceSession();
      break;
    case "subjects":
      renderSimpleList("Subject & Syllabus", studentModuleData.subjects, (x) => `${x.name} | ${x.faculty} | ${x.semester}`);
      break;
    case "exam":
      renderSimpleList("Exam", studentModuleData.results, (x) => `${x.subject} | Score ${x.score} | Grade ${x.grade}`);
      break;
    case "announcement":
      renderSimpleList("Announcements", studentModuleData.announcements, (x) => `${x.date} | ${x.title}`);
      break;
    case "holiday":
      renderSimpleList("Holidays", studentModuleData.holidays, (x) => `${x.date} | ${x.name}`);
      break;
    case "result":
      renderSimpleList("Results", studentModuleData.results, (x) => `${x.subject} | ${x.score} | ${x.grade}`);
      break;
    case "connect":
      renderSimpleList("Connect", studentModuleData.connect, (x) => `${x.name} | ${x.email}`);
      break;
    case "quiz":
      renderSimpleList("Quiz", studentModuleData.quizzes, (x) => `${x.title} | Questions: ${x.questions}`);
      break;
    case "study":
      renderSimpleList("Study Material", studentModuleData.studyMaterials, (x) => `${x.title} | ${x.type}`);
      break;
    case "fees":
      renderSimpleList("Fees", [studentModuleData.fees], (x) => `Status: ${x.status} | Due: ${x.nextDueDate} | Amount: ${x.amountDue}`);
      break;
    case "classmates":
      renderSimpleList("Classmates", studentModuleData.classMates, (x) => `${x.name} | ${x.email}`);
      break;
    case "self_attendance":
      renderSimpleList("Self Attendance", [studentModuleData.selfAttendance], (x) => `Attendance: ${x.attendance}% | Present ${x.present}/${x.total}`);
      loadStudentAttendanceSession();
      break;
    default:
      renderSimpleList(label || "Module", [], () => "");
      break;
  }

  const targetPanelId = (moduleId === "attendance" || moduleId === "self_attendance") ? "studentOtpPanel" : "studentModuleDataPanel";
  const targetPanel = document.getElementById(targetPanelId);
  if (targetPanel) targetPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function onStudentSubmitOtp(e) {
  e.preventDefault();
  const otp = String(studentOtpEl && studentOtpEl.value ? studentOtpEl.value : "").trim();
  if (!otp) {
    setMessage(studentOtpMessageEl, "Enter OTP first", true);
    return;
  }

  try {
    const { response, result } = await apiJson("/api/student/attendance/submit-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ otp })
    });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to submit OTP");
    setMessage(studentOtpMessageEl, result.message || "Attendance marked", false);
    if (studentOtpForm) studentOtpForm.reset();
    await loadStudentAttendanceSession();
  } catch (error) {
    setMessage(studentOtpMessageEl, error.message, true);
  }
}

async function loadAttendanceReport() {
  try {
    const { response, result } = await apiJson("/api/teacher/attendance/report", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load attendance report");
    const rows = result.data?.rows || [];
    if (!attTableBody) return;
    attTableBody.innerHTML = rows.length ? rows.map((r) => `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.className || "")}</td><td>${escapeHtml(r.division || "")}</td><td>${r.attendance}%</td></tr>`).join("") : `<tr><td colspan="4">No attendance rows.</td></tr>`;
    renderWarning(defaulterBox, result.data?.defaulters || [], (d) => `${d.name} (${d.attendance}%)`);
    setMessage(attMessageEl, `Monthly Attendance: ${result.data?.overallAttendance || 0}%`, false);
  } catch (error) {
    setMessage(attMessageEl, error.message, true);
  }
}

function downloadAttendanceCsv() {
  if (!attTableBody) return;
  const rows = Array.from(attTableBody.querySelectorAll("tr"));
  if (!rows.length) return;
  const csv = rows.map((tr) => Array.from(tr.querySelectorAll("td")).map((td) => `"${td.textContent.replace(/"/g, '""')}"`).join(",")).join("\n");
  downloadText(csv, "attendance_report.csv", "text/csv");
}

