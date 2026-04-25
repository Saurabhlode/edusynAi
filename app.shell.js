roleTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    selectedRole = tab.dataset.role;
    roleTabs.forEach((btn) => btn.classList.remove("active"));
    tab.classList.add("active");
    setLoginMessage("", false);
  });
});

if (overviewForm) {
  overviewForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const token = sessionStorage.getItem("edusyncToken");
    if (!token) {
      setOverviewMessage("Session expired. Login again.", true);
      return;
    }

    let payload;
    try {
      payload = collectOverviewPayload();
    } catch (error) {
      setOverviewMessage(error.message, true);
      return;
    }

    try {
      const response = await fetch("/api/admin/overview", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok || !result.ok) {
        setOverviewMessage(result.message || "Update failed", true);
        return;
      }

      renderOverviewData(result.data);
      setOverviewMessage("Overview updated successfully", false);
    } catch (_error) {
      setOverviewMessage("Unable to update overview", true);
    }
  });
}

if (addSlotBtn) {
  addSlotBtn.addEventListener("click", () => {
    const day = String(slotDayEl.value || "").trim();
    const start = String(slotStartEl.value || "").trim();
    const end = String(slotEndEl.value || "").trim();
    const classroom = String(slotClassroomEl.value || "").trim();

    if (!day || !start || !end || !classroom) {
      setTeacherMessage("Fill day, time and classroom to add slot", true);
      return;
    }

    if (start >= end) {
      setTeacherMessage("End time must be after start time", true);
      return;
    }

    teacherSlotsDraft.push({ day, start, end, classroom });
    slotStartEl.value = "";
    slotEndEl.value = "";
    slotClassroomEl.value = "";
    renderSlotDraft();
    setTeacherMessage("Slot added", false);
  });
}

if (cancelTeacherEditBtn) {
  cancelTeacherEditBtn.addEventListener("click", resetTeacherForm);
}

if (teacherForm) {
  teacherForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const token = sessionStorage.getItem("edusyncToken");
    if (!token) {
      setTeacherMessage("Session expired. Login again.", true);
      return;
    }

    const payload = buildTeacherPayload();
    if (!payload.ok) {
      setTeacherMessage(payload.message, true);
      return;
    }

    const id = Number(teacherIdEl.value || 0);
    const url = id ? `/api/admin/teachers/${id}` : "/api/admin/teachers";
    const method = id ? "PUT" : "POST";

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload.data)
      });

      const result = await response.json();
      if (!response.ok || !result.ok) {
        setTeacherMessage(result.message || "Unable to save teacher", true);
        showConflictWarning(result.warning);
        return;
      }

      setTeacherMessage(result.message || "Teacher saved", false);
      showConflictWarning(result.warning);
      resetTeacherForm(false);
      await loadTeachers();
      await loadSecurityAccounts();
    } catch (_error) {
      setTeacherMessage("Unable to save teacher", true);
    }
  });
}

if (teacherTableBody) {
  teacherTableBody.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const id = Number(target.dataset.id || 0);
    if (!id) return;

    if (target.dataset.action === "edit") {
      startTeacherEdit(id);
      return;
    }

    if (target.dataset.action === "delete") {
      await deleteTeacher(id);
    }
  });
}

if (studentForm) {
  studentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const token = sessionStorage.getItem("edusyncToken");
    if (!token) {
      setStudentMessage("Session expired. Login again.", true);
      return;
    }

    const payload = buildStudentPayload();
    if (!payload.ok) {
      setStudentMessage(payload.message, true);
      return;
    }

    const id = Number(studentIdEl.value || 0);
    const url = id ? `/api/admin/students/${id}` : "/api/admin/students";
    const method = id ? "PUT" : "POST";

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload.data)
      });

      const result = await response.json();
      if (!response.ok || !result.ok) {
        setStudentMessage(result.message || "Unable to save student", true);
        return;
      }

      setStudentMessage(result.message || "Student saved", false);
      resetStudentForm(false);
      await loadStudents();
      await loadSecurityAccounts();
    } catch (_error) {
      setStudentMessage("Unable to save student", true);
    }
  });
}

if (cancelStudentEditBtn) {
  cancelStudentEditBtn.addEventListener("click", resetStudentForm);
}

if (uploadCsvBtn) {
  uploadCsvBtn.addEventListener("click", uploadStudentsCsv);
}

if (studentTableBody) {
  studentTableBody.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const id = Number(target.dataset.id || 0);
    if (!id) return;

    if (target.dataset.action === "edit") {
      startStudentEdit(id);
      return;
    }

    if (target.dataset.action === "deactivate") {
      await deactivateStudent(id);
    }
  });
}

async function initApp() {
  normalizeUiLabels();
  setupAdvancedHandlers();
  await initGoogleLogin();
  await renderDashboard();
  initPasswordLogin();
  renderSlotDraft();
}

async function initGoogleLogin() {
  if (!googleLoginPanel || !googleLoginBtn || !googleLoginHint) return;

  googleLoginPanel.classList.add("hidden");
  googleLoginHint.textContent = "";

  try {
    const response = await fetch("/api/config");
    const result = await response.json();
    if (!response.ok || !result.ok || !result.googleEnabled || !result.googleClientId) {
      return;
    }

    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      googleLoginHint.textContent = "Google Sign-In script did not load. Refresh the page.";
      googleLoginPanel.classList.remove("hidden");
      return;
    }

    window.google.accounts.id.initialize({
      client_id: result.googleClientId,
      callback: handleGoogleCredentialResponse,
      auto_select: false,
      cancel_on_tap_outside: true
    });

    googleLoginBtn.innerHTML = "";
    window.google.accounts.id.renderButton(googleLoginBtn, {
      theme: "outline",
      size: "large",
      type: "standard",
      shape: "pill",
      text: "signin_with",
      width: 280
    });

    googleLoginHint.textContent = "Use the same role tab you selected above before signing in.";
    googleLoginPanel.classList.remove("hidden");
  } catch (_error) {
    googleLoginHint.textContent = "Google Sign-In is unavailable right now.";
    googleLoginPanel.classList.remove("hidden");
  }
}

function initPasswordLogin() {
  if (!loginForm) return;
  loginForm.addEventListener("submit", handlePasswordLogin);
}

async function handlePasswordLogin(event) {
  event.preventDefault();
  const email = String(loginEmailEl && loginEmailEl.value ? loginEmailEl.value : "").trim().toLowerCase();
  const password = String(loginPasswordEl && loginPasswordEl.value ? loginPasswordEl.value : "").trim();

  if (!email || !password) {
    setLoginMessage("Email and password are required", true);
    return;
  }

  try {
    const apiResponse = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, role: selectedRole })
    });

    const result = await apiResponse.json();
    if (!apiResponse.ok || !result.ok) {
      setLoginMessage(result.message || "Login failed", true);
      return;
    }

    setLoginSuccess(result);
    if (loginForm) loginForm.reset();
  } catch (_error) {
    setLoginMessage("Backend not connected. Open app from http://localhost:3000", true);
  }
}

function setLoginSuccess(result) {
  setLoginMessage("Login successful", false);
  saveSession(result.user, result.token);
  renderDashboard();
}

async function handleGoogleCredentialResponse(response) {
  const credential = String(response && response.credential ? response.credential : "").trim();
  if (!credential) {
    setLoginMessage("Google sign-in failed. Please try again.", true);
    return;
  }

  try {
    const apiResponse = await fetch("/api/login/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential, role: selectedRole })
    });

    const result = await apiResponse.json();
    if (!apiResponse.ok || !result.ok) {
      setLoginMessage(result.message || "Google login failed", true);
      return;
    }

    setLoginSuccess(result);
  } catch (_error) {
    setLoginMessage("Unable to complete Google sign-in right now.", true);
  }
}

async function renderDashboard() {
  const role = getSessionValue(SESSION_KEYS.role);
  const name = getSessionValue(SESSION_KEYS.name);
  applyTheme(false);

  if (!role || !dashboards[role]) return;

  dashRole.textContent = role;
  dashTitle.textContent = `${name} Dashboard`;
  if (mobileDashboardEl) mobileDashboardEl.classList.remove("hidden");
  mobileNavView = "dashboard";
  renderMobileBottomView(role, "dashboard");
  if (dashHeaderEl) dashHeaderEl.classList.remove("hidden");
  dashboardCards.classList.remove("hidden");

  if (role === "admin") {
    adminOverview.classList.remove("hidden");
    setAdminOverviewMode("admin");
    if (studentAttendanceSection) studentAttendanceSection.classList.add("hidden");
    setDashboardMenuOpen(false);
    await renderAdminOverview();
    await loadTeachers();
    await loadStudents();
    await loadSubjects();
    await loadClassrooms();
    await loadTimetable();
    await loadSecurityAccounts();
    await loadFeatures();
    await loadIntegrationsStatus();
  } else if (role === "teacher") {
    adminOverview.classList.remove("hidden");
    setAdminOverviewMode("teacher");
    if (studentAttendanceSection) studentAttendanceSection.classList.add("hidden");
    setDashboardMenuOpen(false);
    clearOverviewMessage();
    destroyCharts();
  } else if (role === "student") {
    adminOverview.classList.add("hidden");
    if (studentAttendanceSection) studentAttendanceSection.classList.remove("hidden");
    setDashboardMenuOpen(false);
    clearOverviewMessage();
    destroyCharts();
    showOnlyStudentPanel("studentModuleDataPanel");
    await loadStudentModulesData();
    await loadStudentAttendanceSession();
  } else {
    adminOverview.classList.add("hidden");
    if (studentAttendanceSection) studentAttendanceSection.classList.add("hidden");
    clearOverviewMessage();
    destroyCharts();
  }

  dashboardCards.innerHTML = dashboards[role]
    .map((card) => `
      <article class="card">
        <h3>${card.title}</h3>
        <p>${card.text}</p>
      </article>
    `)
    .join("");

  loginPanel.classList.add("hidden");
  dashboardPanel.classList.remove("hidden");
}

function renderMobileBottomView(role) {
  mobileNavView = "dashboard";
  syncMobileBottomNav();
  renderRoleModules(role);
  const messages = {
    admin: "Admin modules ready.",
    teacher: "Teacher modules ready.",
    student: "Student modules ready."
  };
  setMessage(moduleStatusEl, messages[role] || "", false);
}

function syncMobileBottomNav() {
  if (!mobileBottomNav) return;
  mobileBottomNav.querySelectorAll("button[data-view]").forEach((btn) => {
    if (!(btn instanceof HTMLElement)) return;
    btn.classList.toggle("active", btn.dataset.view === mobileNavView);
  });
}

function setDashboardMenuOpen(open) {
  isDashboardMenuOpen = !!open;
  if (dashboardMenuEl) dashboardMenuEl.classList.toggle("hidden", !isDashboardMenuOpen);
  if (menuBackdropEl) menuBackdropEl.classList.toggle("hidden", !isDashboardMenuOpen);
  if (mobileMenuBtn) mobileMenuBtn.setAttribute("aria-expanded", isDashboardMenuOpen ? "true" : "false");
}

function toggleDashboardMenu() {
  const role = sessionStorage.getItem("edusyncRole");
  if (!role) return;
  if (!isDashboardMenuOpen) {
    moduleQuery = "";
    renderRoleModules(role);
  }
  setDashboardMenuOpen(!isDashboardMenuOpen);
}

function renderRoleModules(role) {
  if (!moduleGridEl) return;
  const allModules = roleModules[role] || [];
  const modules = allModules.filter((item) => String(item.label || "").toLowerCase().includes(moduleQuery.toLowerCase()));
  moduleGridEl.innerHTML = modules
    .map((item) => `
      <button type="button" class="module-card ${item.comingSoon ? "is-disabled" : ""}" data-module-id="${item.id}" data-coming-soon="${item.comingSoon ? "1" : "0"}">
        <div class="module-icon">${getModuleBadge(item.label)}</div>
        <p>${item.label}</p>
      </button>
    `)
    .join("");
  if (!modules.length) {
    setMessage(moduleStatusEl, "No matching module found.", true);
  }
}

function getModuleBadge(label) {
  const words = String(label || "")
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "MD";
}

async function onModuleCardClick(event) {
  const card = event.target instanceof HTMLElement ? event.target.closest("[data-module-id]") : null;
  if (!card) return;

  const role = sessionStorage.getItem("edusyncRole");
  const modules = roleModules[role] || [];
  const selected = modules.find((item) => item.id === card.getAttribute("data-module-id"));
  if (!selected) return;
  setDashboardMenuOpen(false);
  setMessage(moduleStatusEl, "", false);

  if (selected.comingSoon) {
    setMessage(moduleStatusEl, `${selected.label} will be available soon.`, false);
    return;
  }

  window.location.href = `pages/${role}-${selected.id}.html`;
}

function showOnlyAdminPanel(targetId) {
  adminModulePanels.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === targetId) el.classList.remove("hidden");
    else el.classList.add("hidden");
  });
}

function showAllAdminPanels() {
  adminModulePanels.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === "teacherAttendancePanel") el.classList.add("hidden");
    else el.classList.remove("hidden");
  });
}

function showOnlyStudentPanel(targetId) {
  studentPanels.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === targetId) el.classList.remove("hidden");
    else el.classList.add("hidden");
  });
}

function setAdminOverviewMode(mode) {
  if (!adminOverview) return;
  const children = Array.from(adminOverview.children);
  children.forEach((el) => el.classList.remove("hidden"));

  if (mode === "teacher") {
    if (adminOverviewTitleEl) adminOverviewTitleEl.textContent = "Teacher Attendance Panel";
    children.forEach((el) => {
      if (el !== adminOverviewTitleEl && el !== teacherAttendancePanel) {
        el.classList.add("hidden");
      }
    });
    if (teacherAttendancePanel) teacherAttendancePanel.classList.remove("hidden");
    return;
  }

  if (adminOverviewTitleEl) adminOverviewTitleEl.textContent = "Overview Panel";
  showAllAdminPanels();
}

async function renderAdminOverview() {
  const token = sessionStorage.getItem("edusyncToken");
  if (!token) {
    setOverviewMessage("Session expired. Login again.", true);
    return;
  }

  try {
    const response = await fetch("/api/admin/overview", {
      headers: { Authorization: `Bearer ${token}` }
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      throw new Error(result.message || "Failed to load admin overview");
    }

    renderOverviewData(result.data);
    clearOverviewMessage();
  } catch (error) {
    setOverviewMessage(error.message || "Unable to load data", true);
  }
}

function renderOverviewData(data) {
  setText("totalTeachers", data.totalTeachers);
  setText("totalStudents", data.totalStudents);
  setText("totalClassrooms", data.totalClassrooms);
  setText("todayClasses", data.todayClasses);
  setText("freeClassrooms", data.freeClassrooms);
  setText("attendancePercentage", `${data.attendancePercentage}%`);

  const holidayList = document.getElementById("holidayList");
  holidayList.innerHTML = data.upcomingHolidays
    .map((holiday) => `<li>${holiday.date} - ${holiday.name}</li>`)
    .join("");

  fillOverviewForm(data);
  renderCharts(data);
}

function fillOverviewForm(data) {
  setInputValue("ovTeachers", data.totalTeachers);
  setInputValue("ovStudents", data.totalStudents);
  setInputValue("ovClassrooms", data.totalClassrooms);
  setInputValue("ovTodayClasses", data.todayClasses);
  setInputValue("ovFreeClassrooms", data.freeClassrooms);
  setInputValue("ovAttendance", data.attendancePercentage);
  setInputValue("ovGrades", data.classesByGrade.labels.join(", "));
  setInputValue("ovGradeValues", data.classesByGrade.values.join(", "));
  setInputValue("ovOccupied", data.classroomOccupancy.values[0] || 0);
  setInputValue("ovFree", data.classroomOccupancy.values[1] || 0);
  setInputValue("ovHolidays", data.upcomingHolidays.map((h) => `${h.date}|${h.name}`).join("\n"));
}

function collectOverviewPayload() {
  const totalTeachers = toNonNegativeInt("ovTeachers", "Total Teachers");
  const totalStudents = toNonNegativeInt("ovStudents", "Total Students");
  const totalClassrooms = toNonNegativeInt("ovClassrooms", "Total Classrooms");
  const todayClasses = toNonNegativeInt("ovTodayClasses", "Today's Classes");
  const freeClassrooms = toNonNegativeInt("ovFreeClassrooms", "Free Classrooms");
  const attendancePercentage = toRangeInt("ovAttendance", "Attendance Percentage", 0, 100);

  const labels = getInputValue("ovGrades").split(",").map((item) => item.trim()).filter(Boolean);
  const gradeValues = getInputValue("ovGradeValues").split(",").map((item) => Number(item.trim()));

  if (!labels.length || labels.length !== gradeValues.length || gradeValues.some((n) => !Number.isFinite(n) || n < 0)) {
    throw new Error("Grade labels and values must be valid and equal in count");
  }

  const occupied = toNonNegativeInt("ovOccupied", "Occupied Classrooms");
  const free = toNonNegativeInt("ovFree", "Free Classrooms (Chart)");

  const upcomingHolidays = getInputValue("ovHolidays")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [date, ...nameParts] = line.split("|");
      const name = nameParts.join("|").trim();
      const cleanDate = String(date || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !name) {
        throw new Error("Holiday format must be YYYY-MM-DD|Holiday Name");
      }
      return { date: cleanDate, name };
    });

  return {
    totalTeachers,
    totalStudents,
    totalClassrooms,
    todayClasses,
    freeClassrooms,
    attendancePercentage,
    upcomingHolidays,
    classesByGrade: { labels, values: gradeValues.map((value) => Math.round(value)) },
    classroomOccupancy: { labels: ["Occupied", "Free"], values: [occupied, free] }
  };
}
