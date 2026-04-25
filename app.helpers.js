function performLogout() {
  clearSession();
  applyTheme(false);
  dashboardPanel.classList.add("hidden");
  loginPanel.classList.remove("hidden");
  setLoginMessage("Logged out", false);
  adminOverview.classList.add("hidden");
  if (studentAttendanceSection) studentAttendanceSection.classList.add("hidden");
  if (mobileDashboardEl) mobileDashboardEl.classList.add("hidden");
  mobileNavView = "dashboard";
  setDashboardMenuOpen(false);
  clearOverviewMessage();
  destroyCharts();
}

function getSessionValue(key) {
  return sessionStorage.getItem(key);
}

function clearSession() {
  Object.values(SESSION_KEYS).forEach((key) => sessionStorage.removeItem(key));
}

function saveSession(user, token) {
  sessionStorage.setItem(SESSION_KEYS.role, user.role);
  sessionStorage.setItem(SESSION_KEYS.name, user.name);
  sessionStorage.setItem(SESSION_KEYS.email, user.email || "");
  sessionStorage.setItem(SESSION_KEYS.token, token);
}

function normalizeUiLabels() {
  if (mobileMenuBtn) mobileMenuBtn.textContent = "\u2630";
  if (mobileSearchBtn) mobileSearchBtn.textContent = "\u2315";
  if (mobileRefreshBtn) mobileRefreshBtn.textContent = "\u27f3";
  if (mobileLogoutBtn) mobileLogoutBtn.textContent = "\u238b";
  if (closeMenuBtn) closeMenuBtn.textContent = "\u00d7";
  if (ttPdfBtn) ttPdfBtn.textContent = "Print timetable";
  if (attPdfBtn) attPdfBtn.textContent = "Print attendance";
}

function setLoginMessage(text, isError) {
  if (!messageEl) return;
  messageEl.textContent = text;
  if (!text) {
    messageEl.className = "message";
    return;
  }
  messageEl.className = isError ? "message error" : "message success";
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function setInputValue(id, value) {
  const node = document.getElementById(id);
  if (node) node.value = value;
}

function getInputValue(id) {
  const node = document.getElementById(id);
  return node ? String(node.value || "") : "";
}

function toNonNegativeInt(id, label) {
  const value = Number(getInputValue(id));
  if (!Number.isFinite(value) || value < 0) throw new Error(`${label} must be 0 or greater`);
  return Math.round(value);
}

function toRangeInt(id, label, min, max) {
  const value = Number(getInputValue(id));
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${label} must be between ${min} and ${max}`);
  }
  return Math.round(value);
}

function setOverviewMessage(text, isError) {
  if (!overviewMessage) return;
  overviewMessage.textContent = text;
  overviewMessage.className = isError ? "message error" : "message success";
}

function clearOverviewMessage() {
  if (!overviewMessage) return;
  overviewMessage.textContent = "";
  overviewMessage.className = "message";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const WEEKDAY_ORDER = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function nextDateForWeekday(dayName, baseDate) {
  const targetIndex = WEEKDAY_ORDER.findIndex((day) => day.toLowerCase() === String(dayName || "").trim().toLowerCase());
  const seed = baseDate instanceof Date && !Number.isNaN(baseDate.getTime()) ? new Date(baseDate) : new Date();
  if (targetIndex < 0) return seed;
  const currentIndex = seed.getDay();
  let offset = (targetIndex - currentIndex + 7) % 7;
  if (offset === 0) offset = 7;
  seed.setDate(seed.getDate() + offset);
  return seed;
}

function formatTimetableDateLabel(dayName, baseDate) {
  const date = nextDateForWeekday(dayName, baseDate);
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function setMessage(node, text, isError) {
  if (!node) return;
  node.textContent = text || "";
  if (!text) node.className = "message";
  else node.className = isError ? "message error" : "message success";
}

function renderWarning(node, rows, mapper) {
  if (!node) return;
  if (!rows || !rows.length) {
    node.classList.add("hidden");
    node.innerHTML = "";
    return;
  }
  node.classList.remove("hidden");
  node.innerHTML = `<strong>Details:</strong><ul>${rows.map((r) => `<li>${escapeHtml(mapper(r))}</li>`).join("")}</ul>`;
}

function downloadText(text, fileName, mime) {
  const blob = new Blob([text], { type: mime || "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportTableAsPdf(tableBodyId, title) {
  const body = document.getElementById(tableBodyId);
  if (!body) return;
  const html = `<html><head><title>${title}</title></head><body><h2>${title}</h2><table border=\"1\" cellspacing=\"0\" cellpadding=\"6\">${body.innerHTML}</table></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}

function applyTheme(isDark) {
  document.body.classList.toggle("theme-dark", !!isDark);
}

function clearFallbackChart(canvas) {
  if (!canvas || !canvas.parentElement) return;
  const fallback = canvas.parentElement.querySelector(".chart-fallback");
  if (fallback) fallback.remove();
  canvas.classList.remove("hidden");
}

function renderFallbackBarChart(canvas, config) {
  if (!canvas || !canvas.parentElement) return;
  clearFallbackChart(canvas);
  const labels = Array.isArray(config && config.labels) ? config.labels : [];
  const values = Array.isArray(config && config.values) ? config.values : [];
  const maxValue = Math.max(1, ...values.map((value) => Number(value) || 0));
  const wrapper = document.createElement("div");
  wrapper.className = "chart-fallback";
  wrapper.innerHTML = labels.map((label, index) => {
    const value = Number(values[index]) || 0;
    const width = Math.max(8, Math.round((value / maxValue) * 100));
    return `
      <div class="chart-fallback-row">
        <div class="chart-fallback-meta">
          <span>${escapeHtml(label)}</span>
          <strong>${escapeHtml(value)}</strong>
        </div>
        <div class="chart-fallback-track">
          <span class="chart-fallback-fill" style="width:${width}%"></span>
        </div>
      </div>
    `;
  }).join("") || `<p class="google-note">No chart data available.</p>`;
  canvas.classList.add("hidden");
  canvas.insertAdjacentElement("afterend", wrapper);
}

function renderFallbackLegendChart(canvas, config) {
  if (!canvas || !canvas.parentElement) return;
  clearFallbackChart(canvas);
  const labels = Array.isArray(config && config.labels) ? config.labels : [];
  const values = Array.isArray(config && config.values) ? config.values : [];
  const colors = Array.isArray(config && config.colors) && config.colors.length ? config.colors : ["#0e8f7b", "#f59f00", "#3b82f6", "#ef4444"];
  const total = values.reduce((sum, value) => sum + (Number(value) || 0), 0);
  const wrapper = document.createElement("div");
  wrapper.className = "chart-fallback chart-fallback-legend";
  wrapper.innerHTML = `
    <div class="chart-fallback-ring">${escapeHtml(total)}</div>
    <div class="chart-fallback-list">
      ${labels.map((label, index) => {
        const value = Number(values[index]) || 0;
        const pct = total > 0 ? Math.round((value / total) * 100) : 0;
        const color = colors[index % colors.length];
        return `
          <div class="chart-fallback-legend-row">
            <span class="chart-fallback-dot" style="background:${escapeHtml(color)}"></span>
            <span>${escapeHtml(label)}</span>
            <strong>${escapeHtml(value)} (${escapeHtml(pct)}%)</strong>
          </div>
        `;
      }).join("") || `<p class="google-note">No chart data available.</p>`}
    </div>
  `;
  canvas.classList.add("hidden");
  canvas.insertAdjacentElement("afterend", wrapper);
}
