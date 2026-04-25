async function loadReports() {
  try {
    const { response, result } = await apiJson("/api/admin/reports", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load reports");
    const d = result.data || {};
    setMessage(reportsMessageEl, "Reports loaded", false);
    if (reportsSummaryEl) {
      reportsSummaryEl.innerHTML = [
        `Monthly Attendance: ${d.monthlyAttendancePercentage || 0}%`,
        `Teacher Workload Entries: ${(d.teacherWorkload || []).length}`,
        `Classroom Usage Entries: ${(d.classroomUsage || []).length}`
      ].map((x) => `<div class="slot-chip"><span>${x}</span></div>`).join("");
    }
    renderReportCharts(d);
  } catch (error) {
    setMessage(reportsMessageEl, error.message, true);
  }
}

function renderReportCharts(d) {
  clearFallbackChart(teacherWorkloadCanvas);
  clearFallbackChart(subjectDistributionCanvas);
  if (teacherWorkloadChart) teacherWorkloadChart.destroy();
  if (subjectDistributionChart) subjectDistributionChart.destroy();
  if (typeof Chart === "undefined") {
    renderFallbackBarChart(teacherWorkloadCanvas, {
      labels: (d.teacherWorkload || []).map((x) => x.teacherName),
      values: (d.teacherWorkload || []).map((x) => x.weeklyLectures)
    });
    renderFallbackLegendChart(subjectDistributionCanvas, {
      labels: (d.subjectDistribution || []).map((x) => x.subjectName),
      values: (d.subjectDistribution || []).map((x) => x.hoursScheduled),
      colors: ["#0e8f7b", "#f59f00", "#3b82f6", "#ef4444", "#10b981", "#6366f1"]
    });
    return;
  }
  if (teacherWorkloadCanvas) {
    teacherWorkloadChart = new Chart(teacherWorkloadCanvas, {
      type: "bar",
      data: { labels: (d.teacherWorkload || []).map((x) => x.teacherName), datasets: [{ label: "Weekly Lectures", data: (d.teacherWorkload || []).map((x) => x.weeklyLectures), backgroundColor: "#0e8f7bcc" }] }
    });
  }
  if (subjectDistributionCanvas) {
    subjectDistributionChart = new Chart(subjectDistributionCanvas, {
      type: "pie",
      data: { labels: (d.subjectDistribution || []).map((x) => x.subjectName), datasets: [{ data: (d.subjectDistribution || []).map((x) => x.hoursScheduled), backgroundColor: ["#0e8f7b", "#f59f00", "#3b82f6", "#ef4444", "#10b981", "#6366f1"] }] }
    });
  }
}

async function onCreateRole(e) {
  e.preventDefault();
  try {
    const { response, result } = await apiJson("/api/admin/security/roles", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ role: String(newRoleNameEl.value || "").trim() }) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to create role");
    setMessage(securityMessageEl, result.message || "Role created", false);
    roleForm.reset();
  } catch (error) { setMessage(securityMessageEl, error.message, true); }
}

async function loadSecurityAccounts() {
  try {
    const { response, result } = await apiJson("/api/admin/security/accounts", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load accounts");
    managedAccountsCache = Array.isArray(result.data) ? result.data : [];
    renderSecurityAccounts();
  } catch (error) {
    managedAccountsCache = [];
    renderSecurityAccounts();
    setMessage(securityMessageEl, error.message, true);
  }
}

function renderSecurityAccounts() {
  if (!accountsTableBody) return;
  if (!managedAccountsCache.length) {
    accountsTableBody.innerHTML = `<tr><td colspan="6">No managed accounts yet.</td></tr>`;
    return;
  }
  accountsTableBody.innerHTML = managedAccountsCache
    .map((account) => {
      const enabled = account.active !== false && account.enabled !== false;
      return `<tr>
        <td>${escapeHtml(account.name || "-")}</td>
        <td>${escapeHtml(account.email || "-")}</td>
        <td>${escapeHtml(account.role || "-")}</td>
        <td>${enabled ? "Enabled" : "Disabled"}</td>
        <td>${account.linkedProfile ? "Linked" : "Unlinked"}</td>
        <td><div class="action-row">
          <button class="btn-small" data-action="prefill" data-email="${escapeHtml(account.email)}" data-role="${escapeHtml(account.role)}">Fill</button>
          <button class="btn-small" data-action="toggle" data-email="${escapeHtml(account.email)}" data-role="${escapeHtml(account.role)}" data-enabled="${enabled ? "true" : "false"}">${enabled ? "Disable" : "Enable"}</button>
        </div></td>
      </tr>`;
    })
    .join("");
}

function prefillSecurityForms(email, role) {
  if (secEmailEl) secEmailEl.value = email;
  if (secRoleEl) secRoleEl.value = role;
  if (accEmailEl) accEmailEl.value = email;
  if (accRoleEl) accRoleEl.value = role;
  const account = managedAccountsCache.find((item) => item.email === email && item.role === role);
  if (accEnabledEl && account) {
    const enabled = account.active !== false && account.enabled !== false;
    accEnabledEl.value = enabled ? "false" : "true";
  }
  setMessage(securityMessageEl, `Filled security forms for ${email}`, false);
}

async function quickToggleAccount(email, role, isCurrentlyEnabled) {
  try {
    const { response, result } = await apiJson("/api/admin/security/accounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ email, role, enabled: !isCurrentlyEnabled })
    });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to update account");
    setMessage(securityMessageEl, result.message || "Account updated", false);
    await loadSecurityAccounts();
    await loadStudents();
  } catch (error) {
    setMessage(securityMessageEl, error.message, true);
  }
}

async function onResetPassword(e) {
  e.preventDefault();
  try {
    const { response, result } = await apiJson("/api/admin/security/reset-password", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ email: secEmailEl.value, role: secRoleEl.value, newPassword: secPasswordEl.value }) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to reset password");
    setMessage(securityMessageEl, result.message || "Password reset", false);
    await loadSecurityAccounts();
  } catch (error) { setMessage(securityMessageEl, error.message, true); }
}

async function onToggleAccount(e) {
  e.preventDefault();
  try {
    const { response, result } = await apiJson("/api/admin/security/accounts", { method: "PATCH", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ email: accEmailEl.value, role: accRoleEl.value, enabled: accEnabledEl.value === "true" }) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to update account");
    setMessage(securityMessageEl, result.message || "Account updated", false);
    await loadSecurityAccounts();
    await loadStudents();
  } catch (error) { setMessage(securityMessageEl, error.message, true); }
}

async function loadLoginActivity() {
  try {
    const { response, result } = await apiJson("/api/admin/security/login-activity", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load activity");
    const rows = result.data || [];
    if (loginActivityListEl) {
      loginActivityListEl.innerHTML = rows.slice(0, 25).map((r) => `<div class="slot-chip"><span>${escapeHtml(r.at || "-")} | ${escapeHtml(r.email || "-")} | ${r.success ? "Success" : "Failed"} | ${escapeHtml(r.reason || "")}</span></div>`).join("");
    }
  } catch (error) { setMessage(securityMessageEl, error.message, true); }
}

async function loadFeatures() {
  try {
    const { response, result } = await apiJson("/api/admin/features", { headers: authHeaders() });
    if (!response.ok || !result.ok) return;
    const d = result.data || {};
    if (featDarkModeEl) featDarkModeEl.checked = !!d.darkModeDefault;
    if (featEmailEl) featEmailEl.checked = !!d.emailNotificationEnabled;
    if (featSmsEl) featSmsEl.checked = !!d.smsOtpEnabled;
    if (featBackupEl) featBackupEl.checked = !!d.cloudBackupEnabled;
    applyTheme(!!d.darkModeDefault);
  } catch (_error) {}
}

async function onSaveFeatures(e) {
  e.preventDefault();
  try {
    const payload = { darkModeDefault: !!featDarkModeEl.checked, emailNotificationEnabled: !!featEmailEl.checked, smsOtpEnabled: !!featSmsEl.checked, cloudBackupEnabled: !!featBackupEl.checked };
    const { response, result } = await apiJson("/api/admin/features", { method: "PATCH", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(payload) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to save features");
    setMessage(boosterMessageEl, result.message || "Features saved", false);
    applyTheme(payload.darkModeDefault);
    await loadIntegrationsStatus();
  } catch (error) { setMessage(boosterMessageEl, error.message, true); }
}

async function onSendEmailNotify(e) {
  e.preventDefault();
  try {
    const { response, result } = await apiJson("/api/admin/notify/email", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ to: notifyToEl.value, subject: notifySubjectEl.value, body: notifyBodyEl ? notifyBodyEl.value : "" }) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to queue email");
    const provider = result.data?.provider ? ` [${result.data.provider}]` : "";
    setMessage(boosterMessageEl, `${result.message}${provider} -> ${result.data?.to || ""}`, false);
    if (notifySubjectEl) notifySubjectEl.value = "";
    if (notifyBodyEl) notifyBodyEl.value = "";
  } catch (error) { setMessage(boosterMessageEl, error.message, true); }
}

function buildNotifyContacts() {
  const contacts = [];
  const add = (name, email, role) => {
    const clean = String(email || "").trim().toLowerCase();
    if (!clean || contacts.some((c) => c.email === clean)) return;
    contacts.push({ name: String(name || clean), email: clean, role: String(role || "user") });
  };
  teachersCache.forEach((t) => add(t.name, t.email, "teacher"));
  studentsCache.forEach((s) => add(s.name, s.email, "student"));
  add(sessionStorage.getItem("edusyncName") || "Signed-in User", sessionStorage.getItem("edusyncEmail") || "", sessionStorage.getItem("edusyncRole") || "user");
  return contacts;
}

function renderNotifyContacts() {
  if (!notifyContactListEl) return;
  notifyContactsCache = buildNotifyContacts();
  if (!notifyContactsCache.length) {
    notifyContactListEl.innerHTML = `<div class="slot-chip"><span>No contacts found.</span></div>`;
    return;
  }
  notifyContactListEl.innerHTML = notifyContactsCache
    .map((c) => `<button type="button" class="notify-contact" data-email="${escapeHtml(c.email)}"><strong>${escapeHtml(c.name)}</strong><span>${escapeHtml(c.email)} (${escapeHtml(c.role)})</span></button>`)
    .join("");
}

async function onSendSmsOtp(e) {
  e.preventDefault();
  try {
    const { response, result } = await apiJson("/api/admin/notify/sms-otp", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ phone: smsPhoneEl.value }) });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to send SMS");
    const provider = result.data?.provider ? ` [${result.data.provider}]` : "";
    const otpText = result.data?.otp ? ` OTP: ${result.data.otp}` : "";
    setMessage(boosterMessageEl, `${result.message}${provider}.${otpText}`, false);
  } catch (error) { setMessage(boosterMessageEl, error.message, true); }
}

async function onBackupExport() {
  try {
    const { response, result } = await apiJson("/api/admin/backup", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to export backup");
    downloadText(JSON.stringify(result.data || {}, null, 2), `edusync-backup-${Date.now()}.json`, "application/json");
    setMessage(boosterMessageEl, "Backup exported successfully", false);
  } catch (error) { setMessage(boosterMessageEl, error.message, true); }
}

async function loadIntegrationsStatus() {
  if (!integrationStatusEl) return;
  try {
    const { response, result } = await apiJson("/api/admin/integrations/status", { headers: authHeaders() });
    if (!response.ok || !result.ok) throw new Error(result.message || "Unable to load integration status");
    renderIntegrationsStatus(result.data || {});
  } catch (error) {
    integrationStatusEl.innerHTML = `<div class="integration-chip"><strong>Integrations</strong><span class="status-off">${escapeHtml(error.message || "Unavailable")}</span></div>`;
  }
}

function renderIntegrationsStatus(data) {
  if (!integrationStatusEl) return;
  const rows = [
    { label: "Google Login", state: data.googleLogin && data.googleLogin.configured ? "Configured" : "Not Configured", active: Boolean(data.googleLogin && data.googleLogin.configured) },
    { label: "Email Notifications", state: data.email && data.email.configured ? "Configured" : "Test Mode", active: Boolean(data.email && data.email.configured), enabled: data.email && data.email.enabled },
    { label: "SMS OTP", state: data.smsOtp && data.smsOtp.configured ? "Configured" : "Test Mode", active: Boolean(data.smsOtp && data.smsOtp.configured), enabled: data.smsOtp && data.smsOtp.enabled },
    { label: "Cloud Backup", state: data.cloudBackup && data.cloudBackup.configured ? "Configured" : "Not Configured", active: Boolean(data.cloudBackup && data.cloudBackup.configured), enabled: data.cloudBackup && data.cloudBackup.enabled }
  ];
  integrationStatusEl.innerHTML = rows.map((item) => {
    const stateClass = item.active ? "status-on" : "status-off";
    const featureFlag = item.enabled === undefined ? "" : ` | Feature: ${item.enabled ? "On" : "Off"}`;
    return `<div class="integration-chip"><strong>${escapeHtml(item.label)}</strong><span class="${stateClass}">${escapeHtml(item.state)}</span><span>${escapeHtml(featureFlag)}</span></div>`;
  }).join("");
}

initApp();
