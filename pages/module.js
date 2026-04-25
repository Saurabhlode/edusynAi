(function () {
  const role = document.body.dataset.role || "";
  const moduleId = document.body.dataset.module || "";
  const title = document.body.dataset.title || "Module";
  const contentEl = document.getElementById("content");
  const messageEl = document.getElementById("message");
  const refreshBtn = document.getElementById("refreshBtn");
  const connectRuntime = {
    pollTimer: null,
    callPollTimer: null,
    typingTimer: null,
    peerConnection: null,
    localStream: null,
    remoteStream: null,
    currentCallId: null,
    selectedConversationId: null,
    appliedCandidateKeys: new Set(),
    offerSent: false
  };

  function setMessage(text) {
    if (messageEl) messageEl.textContent = text || "";
  }

  function token() {
    return sessionStorage.getItem("edusyncToken") || "";
  }

  function headers() {
    const t = token();
    return t ? { Authorization: `Bearer ${t}` } : {};
  }

  async function apiGet(url) {
    const response = await fetch(url, { headers: headers() });
    const json = await response.json();
    if (!response.ok || !json.ok) throw new Error(json.message || "Request failed");
    return json.data;
  }

  async function apiPost(url, body) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers() },
      body: JSON.stringify(body || {})
    });
    const json = await response.json();
    if (!response.ok || !json.ok) throw new Error(json.message || "Request failed");
    return json;
  }

  async function apiPatch(url, body) {
    const response = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers() },
      body: JSON.stringify(body || {})
    });
    const json = await response.json();
    if (!response.ok || !json.ok) throw new Error(json.message || "Request failed");
    return json;
  }

  async function apiDelete(url) {
    const response = await fetch(url, {
      method: "DELETE",
      headers: headers()
    });
    const json = await response.json();
    if (!response.ok || !json.ok) throw new Error(json.message || "Request failed");
    return json;
  }

  function emptyState(text) {
    return `<div class="panel empty-state">${escapeHtml(text || "Nothing to show yet.")}</div>`;
  }

  function renderTable(columns, rows) {
    if (!rows || !rows.length) return emptyState("No records available yet.");
    const head = `<tr>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr>`;
    const body = rows
      .map((row) => `<tr>${columns.map((c) => `<td>${escapeHtml(row[c.key] ?? "")}</td>`).join("")}</tr>`)
      .join("");
    return `<div class="panel"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
  }

  function renderList(rows, mapper) {
    if (!rows || !rows.length) return emptyState("No records available yet.");
    return `<div class="panel"><ul class="list">${rows.map((r) => `<li>${mapper(r)}</li>`).join("")}</ul></div>`;
  }

  function downloadText(text, fileName, mime) {
    const blob = new Blob([text], { type: mime || "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function renderStatusCards(rows) {
    return `
      <div class="status-grid">
        ${rows.map((row) => `
          <div class="panel status-card">
            <strong>${escapeHtml(row.label)}</strong>
            <span class="${row.active ? "status-on" : "status-off"}">${escapeHtml(row.state)}</span>
            ${row.note ? `<small>${escapeHtml(row.note)}</small>` : ""}
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderInfoCards(rows) {
    if (!rows || !rows.length) return emptyState("No records available yet.");
    return `
      <div class="info-grid">
        ${rows.map((row) => `
          <div class="panel info-card">
            <small>${escapeHtml(row.label)}</small>
            <strong>${escapeHtml(row.value)}</strong>
            ${row.note ? `<span>${escapeHtml(row.note)}</span>` : ""}
          </div>
        `).join("")}
      </div>
    `;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderKeyValueList(rows) {
    if (!rows || !rows.length) return emptyState("No details available.");
    return `
      <div class="panel">
        <div class="kv-list">
          ${rows.map((row) => `
            <div class="kv-item">
              <span>${escapeHtml(row.label)}</span>
              <strong>${escapeHtml(row.value)}</strong>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function describeRecord(record) {
    return Object.entries(record || {})
      .filter(([, value]) => value !== undefined && value !== null && value !== "")
      .map(([key, value]) => ({ label: key, value: typeof value === "object" ? JSON.stringify(value) : String(value) }));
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
    return nextDateForWeekday(dayName, baseDate).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function formatDateLabel(value) {
    if (!value) return "";
    const parsed = new Date(String(value));
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function formatLastSeen(value) {
    if (!value) return "Offline";
    const diffMinutes = Math.max(0, Math.round((Date.now() - new Date(String(value)).getTime()) / 60000));
    if (diffMinutes <= 1) return "Online now";
    if (diffMinutes < 60) return `${diffMinutes} min ago`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} hr ago`;
    return new Date(String(value)).toLocaleString();
  }

  function typingText(conversation) {
    const rows = Array.isArray(conversation && conversation.typing) ? conversation.typing : [];
    if (!rows.length) return "";
    return `${rows.map((item) => item.name || item.email).join(", ")} typing...`;
  }

  async function renderConnectWorkspace(userRole) {
    clearInterval(connectRuntime.pollTimer);
    const bootstrap = await apiGet(`/api/${userRole}/connect/bootstrap`);
    const state = {
      selectedConversationId: connectRuntime.selectedConversationId || (bootstrap.conversations[0] ? Number(bootstrap.conversations[0].id) : null),
      draftAttachment: null
    };

    function selectedConversation() {
      return (bootstrap.conversations || []).find((item) => Number(item.id) === Number(state.selectedConversationId)) || null;
    }

    function selectedMessages() {
      return (bootstrap.messages || []).filter((item) => Number(item.conversationId) === Number(state.selectedConversationId));
    }

    function directPeerForConversation(conversation) {
      if (!conversation || conversation.type !== "direct") return null;
      return (conversation.members || []).find((member) => `${member.role}::${member.email}` !== `${bootstrap.me.role}::${bootstrap.me.email}`) || null;
    }

    function render() {
      const conversation = selectedConversation();
      const messages = selectedMessages();
      const currentPeer = directPeerForConversation(conversation);
      contentEl.innerHTML = `
        <div class="panel connect-layout premium-connect">
          <div class="connect-sidebar">
            <h3>People</h3>
            <div class="connect-list">
              ${(bootstrap.peers || []).map((peer) => `
                <button class="contact-card" data-peer-email="${escapeHtml(peer.email)}" data-peer-role="${escapeHtml(peer.role)}">
                  <strong>${escapeHtml(peer.name || peer.email)}</strong>
                  <span>${escapeHtml(peer.role)} | ${escapeHtml(formatLastSeen(peer.lastSeenAt))}</span>
                  <small>${peer.className ? `${escapeHtml(peer.className)}-${escapeHtml(peer.division || "")}` : ""}</small>
                </button>
              `).join("")}
            </div>
            <h3>Groups</h3>
            <div class="connect-list">
              ${(bootstrap.groups || []).map((group) => `
                <button class="contact-card" data-conversation-id="${escapeHtml(group.conversationId)}">
                  <strong>${escapeHtml(group.name)}</strong>
                  <span>${(group.members || []).length} members</span>
                </button>
              `).join("") || `<div class="muted-box">No groups yet.</div>`}
            </div>
            <h3>Chats</h3>
            <div class="connect-list">
              ${(bootstrap.conversations || []).map((item) => `
                <button class="chat-row ${Number(item.id) === Number(state.selectedConversationId) ? "active" : ""}" data-conversation-id="${escapeHtml(item.id)}">
                  <div>
                    <strong>${escapeHtml(item.name)}</strong>
                    <span>${escapeHtml(item.preview || "No messages yet")}</span>
                  </div>
                  <div class="chat-meta">
                    ${item.unreadCount ? `<b class="badge">${item.unreadCount}</b>` : ""}
                  </div>
                </button>
              `).join("") || `<div class="muted-box">No chats yet.</div>`}
            </div>
          </div>
          <div class="connect-main">
            <div class="connect-head glass-panel">
              <div>
                <h3>${escapeHtml(conversation ? conversation.name : "Select a person or group")}</h3>
                <p>${escapeHtml(typingText(conversation) || (currentPeer ? formatLastSeen((bootstrap.peers || []).find((peer) => peer.email === currentPeer.email && peer.role === currentPeer.role)?.lastSeenAt) : conversation ? conversation.type : "Start a chat from the left panel"))}</p>
              </div>
            </div>
            <div class="messages-box">
              ${messages.length ? messages.map((message) => `
                <div class="message-bubble ${message.from && message.from.email === bootstrap.me.email ? "mine" : ""}">
                  <div class="message-head">
                    <strong>${escapeHtml(message.from && message.from.name ? message.from.name : "System")}</strong>
                    <small>${escapeHtml(new Date(String(message.createdAt || "")).toLocaleString())}${message.editedAt ? " | edited" : ""}</small>
                  </div>
                  <p>${escapeHtml(message.deletedAt ? "This message was deleted." : (message.text || ""))}</p>
                  ${message.attachment ? `
                    <div class="attachment-chip">
                      <span>${escapeHtml(message.attachment.kind)}: ${escapeHtml(message.attachment.name)}</span>
                      <a href="${escapeHtml(message.attachment.dataUrl)}" download="${escapeHtml(message.attachment.name)}">Open</a>
                    </div>
                  ` : ""}
                  ${message.from && message.from.email === bootstrap.me.email && !message.system && !message.deletedAt ? `
                    <div class="message-actions">
                      <button class="link-btn" data-edit-message="${message.id}">Edit</button>
                      <button class="link-btn danger" data-delete-message="${message.id}">Delete</button>
                    </div>
                  ` : ""}
                </div>
              `).join("") : `<div class="muted-box">No messages yet. Send the first message.</div>`}
            </div>
            <div class="panel composer glass-panel">
              <textarea id="messageInput" rows="3" placeholder="Type a message"></textarea>
              <input id="attachmentInput" type="file" />
              <div id="attachmentMeta" class="message"></div>
              <button id="sendMessageBtn" class="btn">Send Message</button>
            </div>

          </div>
        </div>
      `;

      contentEl.querySelectorAll("[data-peer-email]").forEach((button) => {
        button.addEventListener("click", () => {
          const peer = (bootstrap.peers || []).find((item) => item.email === button.getAttribute("data-peer-email") && item.role === button.getAttribute("data-peer-role"));
          if (!peer) return;
          let conversationMatch = (bootstrap.conversations || []).find((item) => item.type === "direct" && (item.members || []).some((member) => member.email === peer.email && member.role === peer.role));
          if (!conversationMatch) {
            conversationMatch = { id: -1, type: "direct", name: peer.name || peer.email, members: [bootstrap.me, peer] };
            bootstrap.conversations.unshift(conversationMatch);
          }
          state.selectedConversationId = Number(conversationMatch.id);
          connectRuntime.selectedConversationId = state.selectedConversationId;
          render();
        });
      });

      contentEl.querySelectorAll("[data-conversation-id]").forEach((button) => {
        button.addEventListener("click", async () => {
          state.selectedConversationId = Number(button.getAttribute("data-conversation-id"));
          connectRuntime.selectedConversationId = state.selectedConversationId;
          if (state.selectedConversationId > 0) {
            try { await apiPost(`/api/${userRole}/connect/read`, { conversationId: state.selectedConversationId }); } catch (_e) {}
          }
          render();
        });
      });

      contentEl.querySelectorAll("[data-edit-message]").forEach((button) => {
        button.addEventListener("click", async () => {
          const id = Number(button.getAttribute("data-edit-message"));
          const row = messages.find((item) => Number(item.id) === id);
          const text = window.prompt("Edit message", row && row.text ? row.text : "");
          if (text === null) return;
          try {
            await apiPatch(`/api/${userRole}/connect/messages/${id}`, { text });
            await renderConnectWorkspace(userRole);
          } catch (e) {
            setMessage(e.message || "Unable to edit message");
          }
        });
      });

      contentEl.querySelectorAll("[data-delete-message]").forEach((button) => {
        button.addEventListener("click", async () => {
          const id = Number(button.getAttribute("data-delete-message"));
          try {
            await apiDelete(`/api/${userRole}/connect/messages/${id}`);
            await renderConnectWorkspace(userRole);
          } catch (e) {
            setMessage(e.message || "Unable to delete message");
          }
        });
      });

      const attachmentInput = document.getElementById("attachmentInput");
      const attachmentMeta = document.getElementById("attachmentMeta");
      if (attachmentInput) {
        attachmentInput.addEventListener("change", async () => {
          const file = attachmentInput.files ? attachmentInput.files[0] : null;
          if (!file) {
            state.draftAttachment = null;
            if (attachmentMeta) attachmentMeta.textContent = "";
            return;
          }
          const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file";
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          state.draftAttachment = { kind, name: file.name, dataUrl, size: file.size };
          if (attachmentMeta) attachmentMeta.textContent = `Attached: ${file.name}`;
        });
      }

      const sendBtn = document.getElementById("sendMessageBtn");
      const messageInput = document.getElementById("messageInput");
      if (messageInput) {
        messageInput.addEventListener("input", () => {
          const conversationNow = selectedConversation();
          if (!conversationNow || conversationNow.id < 1) return;
          apiPost(`/api/${userRole}/connect/typing`, { conversationId: conversationNow.id, isTyping: true }).catch(() => {});
          clearTimeout(connectRuntime.typingTimer);
          connectRuntime.typingTimer = setTimeout(() => {
            apiPost(`/api/${userRole}/connect/typing`, { conversationId: conversationNow.id, isTyping: false }).catch(() => {});
          }, 1200);
        });
      }
      if (sendBtn) {
        sendBtn.addEventListener("click", async () => {
          const text = String(messageInput && messageInput.value ? messageInput.value : "").trim();
          const conversationNow = selectedConversation();
          if (!conversationNow) {
            setMessage("Select a chat first.");
            return;
          }
          const directTarget = directPeerForConversation(conversationNow);
          const payload = conversationNow.type === "group"
            ? { groupId: bootstrap.groups.find((group) => Number(group.conversationId) === Number(conversationNow.id))?.id, text, attachment: state.draftAttachment }
            : { target: directTarget, text, attachment: state.draftAttachment };
          if (conversationNow.type !== "group" && (!directTarget || !directTarget.email || !directTarget.role)) {
            setMessage("Open a valid chat before sending a message.");
            return;
          }
          try {
            await apiPost(`/api/${userRole}/connect/messages`, payload);
            connectRuntime.selectedConversationId = conversationNow.id;
            await renderConnectWorkspace(userRole);
          } catch (e) {
            setMessage(e.message || "Unable to send message");
          }
        });
      }

    }

    render();
    if (state.selectedConversationId > 0) {
      apiPost(`/api/${userRole}/connect/read`, { conversationId: state.selectedConversationId }).catch(() => {});
    }
    connectRuntime.pollTimer = setInterval(() => {
      renderConnectWorkspace(userRole).catch(() => {});
    }, 5000);
  }

  async function renderAdmin(moduleName) {
    if (moduleName === "overview") {
      const d = await apiGet("/api/admin/overview");
      contentEl.innerHTML = renderList(
        [
          ["Total Teachers", d.totalTeachers],
          ["Total Students", d.totalStudents],
          ["Total Classrooms", d.totalClassrooms],
          ["Today Classes", d.todayClasses],
          ["Free Classrooms", d.freeClassrooms],
          ["Attendance", `${d.attendancePercentage}%`]
        ],
        (x) => `<strong>${x[0]}:</strong> ${x[1]}`
      );
      return;
    }

    if (moduleName === "teachers") {
      const d = await apiGet("/api/admin/teachers");
      contentEl.innerHTML = renderTable(
        [{ key: "name", label: "Name" }, { key: "email", label: "Email" }],
        d
      );
      return;
    }

    if (moduleName === "students") {
      const d = await apiGet("/api/admin/students");
      contentEl.innerHTML = renderTable(
        [
          { key: "name", label: "Name" },
          { key: "email", label: "Email" },
          { key: "className", label: "Class" },
          { key: "division", label: "Division" }
        ],
        d
      );
      return;
    }

    if (moduleName === "subjects") {
      const d = await apiGet("/api/admin/subjects");
      contentEl.innerHTML = renderTable(
        [
          { key: "name", label: "Subject" },
          { key: "assignedFaculty", label: "Faculty" },
          { key: "semester", label: "Semester" }
        ],
        d
      );
      return;
    }

    if (moduleName === "classrooms") {
      const d = await apiGet("/api/admin/classrooms");
      contentEl.innerHTML = renderTable(
        [
          { key: "name", label: "Classroom" },
          { key: "capacity", label: "Capacity" },
          { key: "roomType", label: "Type" }
        ],
        d.data || d
      );
      return;
    }

    if (moduleName === "timetable") {
      const d = await apiGet("/api/admin/timetable");
      const baseDate = d.generatedAt ? new Date(d.generatedAt) : new Date();
      const rows = (d.timetable || []).map((item) => ({
        ...item,
        dateLabel: formatTimetableDateLabel(item.day, baseDate),
        timeRange: `${item.start} - ${item.end}`
      }));
      contentEl.innerHTML = renderTable(
        [
          { key: "dateLabel", label: "Date" },
          { key: "day", label: "Day" },
          { key: "timeRange", label: "Time" },
          { key: "subjectName", label: "Subject" },
          { key: "faculty", label: "Faculty" }
        ],
        rows
      );
      return;
    }

    if (moduleName === "holiday") {
      const d = await apiGet("/api/admin/holidays");
      contentEl.innerHTML = renderTable(
        [{ key: "date", label: "Date" }, { key: "name", label: "Holiday" }],
        d.holidays || []
      );
      return;
    }

    if (moduleName === "reports") {
      const d = await apiGet("/api/admin/reports");
      contentEl.innerHTML = renderList(
        [
          ["Monthly Attendance", `${d.monthlyAttendancePercentage}%`],
          ["Teacher Workload Entries", (d.teacherWorkload || []).length],
          ["Classroom Usage Entries", (d.classroomUsage || []).length]
        ],
        (x) => `<strong>${x[0]}:</strong> ${x[1]}`
      );
      return;
    }

    if (moduleName === "security") {
      const d = await apiGet("/api/admin/security/login-activity");
      contentEl.innerHTML = renderTable(
        [
          { key: "at", label: "At" },
          { key: "email", label: "Email" },
          { key: "method", label: "Method" },
          { key: "success", label: "Success" }
        ],
        d.slice(0, 40)
      );
      return;
    }

    if (moduleName === "features") {
      const d = await apiGet("/api/admin/integrations/status");
      contentEl.innerHTML = renderStatusCards([
        {
          label: "Google Login",
          state: d.googleLogin && d.googleLogin.configured ? "Configured" : "Not Configured",
          active: Boolean(d.googleLogin && d.googleLogin.configured),
          note: d.googleLogin && d.googleLogin.provider ? `Provider: ${d.googleLogin.provider}` : ""
        },
        {
          label: "Email Notifications",
          state: d.email && d.email.configured ? "Live" : "Mock Mode",
          active: Boolean(d.email && d.email.configured),
          note: d.email ? `Feature ${d.email.enabled ? "enabled" : "disabled"}` : ""
        },
        {
          label: "SMS OTP",
          state: d.smsOtp && d.smsOtp.configured ? "Live" : "Mock Mode",
          active: Boolean(d.smsOtp && d.smsOtp.configured),
          note: d.smsOtp ? `Feature ${d.smsOtp.enabled ? "enabled" : "disabled"}` : ""
        },
        {
          label: "Backup Export",
          state: d.cloudBackup && d.cloudBackup.enabled ? "Enabled" : "Disabled",
          active: Boolean(d.cloudBackup && d.cloudBackup.enabled),
          note: "Creates a downloadable JSON snapshot from the current data store."
        }
      ]);
      return;
    }

    if (moduleName === "notifications") {
      const d = await apiGet("/api/admin/integrations/status");
      contentEl.innerHTML = `
        ${renderStatusCards([
          {
            label: "Email Mode",
            state: d.email && d.email.configured ? "Live Delivery" : "Mock Delivery",
            active: Boolean(d.email && d.email.configured),
            note: "Uses SMTP2GO when configured."
          },
          {
            label: "SMS Mode",
            state: d.smsOtp && d.smsOtp.configured ? "Live Delivery" : "Mock Delivery",
            active: Boolean(d.smsOtp && d.smsOtp.configured),
            note: "Uses Twilio when configured."
          }
        ])}
        <div class="panel stack">
          <h3>Send Email Notification</h3>
          <div class="form-grid">
            <input id="notifyToInput" type="email" placeholder="Recipient email" />
            <input id="notifySubjectInput" placeholder="Subject" />
            <textarea id="notifyBodyInput" rows="4" placeholder="Message body"></textarea>
            <button id="sendEmailBtn" class="btn">Send Email</button>
          </div>
        </div>
        <div class="panel stack">
          <h3>Send Phone OTP</h3>
          <div class="form-grid">
            <input id="smsPhoneInput" placeholder="Phone number" />
            <button id="sendSmsBtn" class="btn secondary">Send Phone OTP</button>
          </div>
        </div>
      `;
      document.getElementById("sendEmailBtn").addEventListener("click", async () => {
        const to = String(document.getElementById("notifyToInput").value || "").trim();
        const subject = String(document.getElementById("notifySubjectInput").value || "").trim();
        const body = String(document.getElementById("notifyBodyInput").value || "").trim();
        try {
          const result = await apiPost("/api/admin/notify/email", { to, subject, body });
          const provider = result.data && result.data.provider ? ` [${result.data.provider}]` : "";
          setMessage(`${result.message || "Email sent"}${provider}`);
        } catch (e) {
          setMessage(e.message || "Unable to send email");
        }
      });
      document.getElementById("sendSmsBtn").addEventListener("click", async () => {
        const phone = String(document.getElementById("smsPhoneInput").value || "").trim();
        try {
          const result = await apiPost("/api/admin/notify/sms-otp", { phone });
          const provider = result.data && result.data.provider ? ` [${result.data.provider}]` : "";
          const extra = result.data && result.data.provider === "mock" && result.data.otp ? ` OTP: ${result.data.otp}` : "";
          setMessage(`${result.message || "SMS sent"}${provider}${extra}`);
        } catch (e) {
          setMessage(e.message || "Unable to send SMS");
        }
      });
      return;
    }

    if (moduleName === "backup") {
      const d = await apiGet("/api/admin/backup");
      contentEl.innerHTML = `
        ${renderStatusCards([
          {
            label: "Backup Type",
            state: "JSON Export",
            active: true,
            note: "Downloads the current app data snapshot."
          }
        ])}
        <div class="panel stack">
          <h3>Backup Snapshot</h3>
          <p><strong>Generated At:</strong> ${escapeHtml(d.generatedAt || new Date().toISOString())}</p>
          <p><strong>Collections:</strong> ${escapeHtml(Object.keys(d.data || {}).join(", ") || "No collections found")}</p>
          <button id="downloadBackupBtn" class="btn">Download JSON Backup</button>
        </div>
      `;
      document.getElementById("downloadBackupBtn").addEventListener("click", () => {
        downloadText(JSON.stringify(d.data || {}, null, 2), `edusync-backup-${Date.now()}.json`, "application/json");
        setMessage("Backup exported as JSON.");
      });
      return;
    }

    contentEl.innerHTML = `<div class="panel">Module not mapped yet.</div>`;
  }

  async function renderTeacher(moduleName) {
    if (moduleName === "attendance_otp") {
      contentEl.innerHTML = `
        <div class="panel">
          <h3>Generate Attendance OTP</h3>
          <p class="message">Enter class, division, and subject to create a fresh OTP session.</p>
          <div class="form-grid">
            <input id="className" placeholder="Class (e.g. Class 10)" />
            <input id="division" placeholder="Division (e.g. A)" />
            <input id="subject" placeholder="Subject (e.g. Math)" />
            <button id="startOtpBtn" class="btn">Start OTP</button>
          </div>
          <div id="otpResult" class="message"></div>
        </div>
      `;
      document.getElementById("startOtpBtn").addEventListener("click", async () => {
        const className = String(document.getElementById("className").value || "").trim();
        const division = String(document.getElementById("division").value || "").trim().toUpperCase();
        const subject = String(document.getElementById("subject").value || "").trim();
        const resultEl = document.getElementById("otpResult");
        if (!className || !division || !subject) {
          resultEl.textContent = "Class, division, and subject are required.";
          return;
        }
        try {
          const result = await apiPost("/api/teacher/attendance/start-otp", {
            className,
            division,
            subject
          });
          resultEl.textContent = `${result.message}. OTP: ${result.data.otp} | Target students: ${result.targetStudents}`;
        } catch (e) {
          resultEl.textContent = e.message;
        }
      });
      return;
    }

    if (moduleName === "attendance_report") {
      const d = await apiGet("/api/teacher/attendance/report");
      contentEl.innerHTML = `
        ${renderInfoCards([
          { label: "Overall Attendance", value: `${d.overallAttendance || 0}%` },
          { label: "Students", value: String((d.rows || []).length) },
          { label: "Defaulters", value: String((d.defaulters || []).length) }
        ])}
        ${renderTable(
        [
          { key: "name", label: "Student" },
          { key: "className", label: "Class" },
          { key: "division", label: "Division" },
          { key: "attendance", label: "Attendance %" }
        ],
        d.rows || []
      )}
      `;
      return;
    }

    if (moduleName === "progress") {
      const d = await apiGet("/api/teacher/class-progress");
      contentEl.innerHTML = `
        ${renderInfoCards([
          { label: "Overall Attendance", value: `${d.overallAttendance || 0}%` },
          { label: "Students Tracked", value: String((d.rows || []).length) },
          { label: "Needs Attention", value: String((d.defaulters || []).length) }
        ])}
        ${renderTable(
          [
            { key: "name", label: "Student" },
            { key: "className", label: "Class" },
            { key: "division", label: "Division" },
            { key: "present", label: "Present" },
            { key: "total", label: "Total Classes" },
            { key: "attendance", label: "Attendance %" }
          ],
          d.rows || []
        )}
      `;
      return;
    }

    const map = {
      timetable: "/api/teacher/timetable",
      subjects: "/api/teacher/subjects",
      assignments: "/api/teacher/assignments",
      announcement: "/api/teacher/announcements",
      connect: "/api/teacher/connect"
    };
    if (moduleName === "connect") {
      await renderConnectWorkspace("teacher");
      return;
    }
    const endpoint = map[moduleName];
    if (!endpoint) {
      contentEl.innerHTML = `<div class="panel">Module not mapped yet.</div>`;
      return;
    }
    const d = await apiGet(endpoint);
    if (moduleName === "timetable" && Array.isArray(d)) {
      const rows = d.map((item) => ({
        ...item,
        dateLabel: formatTimetableDateLabel(item.day, new Date()),
        timeRange: `${item.start} - ${item.end}`
      }));
      contentEl.innerHTML = renderTable(
        [
          { key: "dateLabel", label: "Date" },
          { key: "day", label: "Day" },
          { key: "timeRange", label: "Time" },
          { key: "subjectName", label: "Subject" },
          { key: "classroomName", label: "Classroom" }
        ],
        rows
      );
    } else if (moduleName === "subjects" && Array.isArray(d)) {
      contentEl.innerHTML = renderTable(
        [
          { key: "name", label: "Subject" },
          { key: "assignedFaculty", label: "Faculty" },
          { key: "semester", label: "Semester" },
          { key: "hoursPerWeek", label: "Hours / Week" }
        ],
        d
      );
    } else if (moduleName === "assignments" && Array.isArray(d)) {
      const rows = d.map((item) => ({ ...item, dueDateLabel: formatDateLabel(item.dueDate) }));
      contentEl.innerHTML = renderTable(
        [
          { key: "title", label: "Title" },
          { key: "subjectName", label: "Subject" },
          { key: "dueDateLabel", label: "Due Date" },
          { key: "status", label: "Status" },
          { key: "submittedCount", label: "Submissions" }
        ],
        rows
      );
    } else if (moduleName === "announcement" && Array.isArray(d)) {
      const rows = d.map((item) => ({ ...item, dateLabel: formatDateLabel(item.date) }));
      contentEl.innerHTML = `
        <div class="panel stack">
          <h3>Publish Announcement</h3>
          <div class="form-grid">
            <input id="teacherAnnouncementTitle" placeholder="Announcement title" />
            <textarea id="teacherAnnouncementMessage" rows="4" placeholder="Announcement message"></textarea>
            <button id="publishAnnouncementBtn" class="btn">Publish</button>
          </div>
        </div>
        ${renderTable(
          [
            { key: "dateLabel", label: "Date" },
            { key: "title", label: "Announcement" },
            { key: "author", label: "Author" }
          ],
          rows
        )}
      `;
      const publishBtn = document.getElementById("publishAnnouncementBtn");
      if (publishBtn) {
        publishBtn.addEventListener("click", async () => {
          const title = String(document.getElementById("teacherAnnouncementTitle").value || "").trim();
          const message = String(document.getElementById("teacherAnnouncementMessage").value || "").trim();
          try {
            const result = await apiPost("/api/teacher/announcements", { title, message });
            setMessage(result.message || "Announcement published");
            await renderTeacher("announcement");
          } catch (error) {
            setMessage(error.message || "Unable to publish announcement");
          }
        });
      }
    } else if (Array.isArray(d)) {
      contentEl.innerHTML = renderList(d, (x) => escapeHtml(JSON.stringify(x)));
    } else {
      contentEl.innerHTML = renderKeyValueList(describeRecord(d));
    }
  }

  async function renderStudent(moduleName) {
    if (moduleName === "connect") {
      await renderConnectWorkspace("student");
      return;
    }
    if (moduleName === "attendance" || moduleName === "self_attendance") {
      const [moduleData, activeResponse] = await Promise.all([
        apiGet("/api/student/modules-data"),
        fetch("/api/student/attendance/active", { headers: headers() }).then(async (response) => {
          const json = await response.json();
          if (!response.ok || !json.ok) throw new Error(json.message || "Unable to load OTP session");
          return json;
        })
      ]);

      const summary = moduleName === "attendance" ? moduleData.attendance : moduleData.selfAttendance;
      contentEl.innerHTML = `
        <div class="panel">
          <h3>${moduleName === "attendance" ? "Attendance OTP" : "Self Attendance OTP"}</h3>
          <p><strong>Attendance:</strong> ${escapeHtml(summary && summary.attendance)}% | Present ${escapeHtml(summary && summary.present)}/${escapeHtml(summary && summary.total)}</p>
          <p id="sessionInfo">${activeResponse.data ? `Active session: ${escapeHtml(activeResponse.data.subject)} | ${escapeHtml(activeResponse.data.className)}-${escapeHtml(activeResponse.data.division)} | Expires: ${escapeHtml(new Date(activeResponse.data.expiresAt).toLocaleTimeString())}` : "No active OTP session right now."}</p>
          <div class="form-grid">
            <input id="studentOtpInput" placeholder="Enter 6-digit OTP" maxlength="6" />
            <button id="submitStudentOtpBtn" class="btn">Submit OTP</button>
            <button id="refreshStudentOtpBtn" class="btn secondary">Refresh Session</button>
          </div>
          <div id="studentOtpResult" class="message">${escapeHtml(activeResponse.message || "")}</div>
        </div>
      `;

      const sessionInfoEl = document.getElementById("sessionInfo");
      const resultEl = document.getElementById("studentOtpResult");
      const refreshSession = async () => {
        try {
          const response = await fetch("/api/student/attendance/active", { headers: headers() });
          const json = await response.json();
          if (!response.ok || !json.ok) throw new Error(json.message || "Unable to load OTP session");
          sessionInfoEl.textContent = json.data
            ? `Active session: ${json.data.subject} | ${json.data.className}-${json.data.division} | Expires: ${new Date(json.data.expiresAt).toLocaleTimeString()}`
            : "No active OTP session right now.";
          resultEl.textContent = json.message || "";
        } catch (e) {
          sessionInfoEl.textContent = "No active OTP session right now.";
          resultEl.textContent = e.message || "Unable to load OTP session";
        }
      };

      document.getElementById("refreshStudentOtpBtn").addEventListener("click", refreshSession);
      document.getElementById("submitStudentOtpBtn").addEventListener("click", async () => {
        const otp = String(document.getElementById("studentOtpInput").value || "").trim();
        if (!/^\d{6}$/.test(otp)) {
          resultEl.textContent = "Enter a valid 6-digit OTP.";
          return;
        }
        try {
          const result = await apiPost("/api/student/attendance/submit-otp", { otp });
          resultEl.textContent = result.message || "Attendance marked";
          document.getElementById("studentOtpInput").value = "";
          await refreshSession();
        } catch (e) {
          resultEl.textContent = e.message;
        }
      });
      return;
    }

    const d = await apiGet("/api/student/modules-data");
    const map = {
      timetable: d.timetable,
      event: d.events,
      assignment: d.assignments,
      attendance: [d.attendance],
      subjects: d.subjects,
      exam: d.results,
      announcement: d.announcements,
      holiday: d.holidays,
      result: d.results,
      connect: d.connect,
      quiz: d.quizzes,
      study: d.studyMaterials,
      fees: [d.fees],
      classmates: d.classMates,
      self_attendance: [d.selfAttendance]
    };
    const rows = map[moduleName] || [];
    if (moduleName === "timetable") {
      const timetableRows = rows.map((item) => ({
        ...item,
        dateLabel: formatTimetableDateLabel(item.day, new Date()),
        timeRange: `${item.start} - ${item.end}`
      }));
      contentEl.innerHTML = renderTable(
        [
          { key: "dateLabel", label: "Date" },
          { key: "day", label: "Day" },
          { key: "timeRange", label: "Time" },
          { key: "subject", label: "Subject" },
          { key: "classroom", label: "Classroom" }
        ],
        timetableRows
      );
      return;
    }
    if (moduleName === "event") {
      const eventRows = rows.map((item) => ({ ...item, dateLabel: formatDateLabel(item.date) }));
      contentEl.innerHTML = renderTable(
        [
          { key: "dateLabel", label: "Date" },
          { key: "title", label: "Event" }
        ],
        eventRows
      );
      return;
    }
    if (moduleName === "assignment") {
      const assignmentRows = rows.map((item) => ({ ...item, dueDateLabel: formatDateLabel(item.dueDate) }));
      contentEl.innerHTML = `
        <div class="panel stack">
          <h3>Assignment Submission</h3>
          <p class="message">Pending assignment par click karke notes ke saath submit kar sakte ho.</p>
        </div>
        <div class="panel">
          <table>
            <thead>
              <tr>
                <th>Assignment</th>
                <th>Subject</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${assignmentRows.map((item) => `
                <tr>
                  <td>${escapeHtml(item.title)}</td>
                  <td>${escapeHtml(item.subjectName || "")}</td>
                  <td>${escapeHtml(item.dueDateLabel || "")}</td>
                  <td>${escapeHtml(item.status || "")}</td>
                  <td>${item.status === "Submitted"
                    ? `<span class="status-on">Submitted</span>`
                    : `<button class="btn" data-submit-assignment="${escapeHtml(item.id)}">Submit</button>`}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
      contentEl.querySelectorAll("[data-submit-assignment]").forEach((button) => {
        button.addEventListener("click", async () => {
          const assignmentId = Number(button.getAttribute("data-submit-assignment"));
          const notes = window.prompt("Submission note likho", "Completed and ready for review.");
          if (notes === null) return;
          try {
            const result = await apiPost(`/api/student/assignments/${assignmentId}/submit`, { notes });
            setMessage(result.message || "Assignment submitted");
            await renderStudent("assignment");
          } catch (error) {
            setMessage(error.message || "Unable to submit assignment");
          }
        });
      });
      return;
    }
    if (moduleName === "subjects") {
      contentEl.innerHTML = renderTable(
        [
          { key: "name", label: "Subject" },
          { key: "faculty", label: "Faculty" },
          { key: "semester", label: "Semester" }
        ],
        rows
      );
      return;
    }
    if (moduleName === "exam" || moduleName === "result") {
      contentEl.innerHTML = renderTable(
        [
          { key: "subject", label: "Subject" },
          { key: "score", label: "Score" },
          { key: "grade", label: "Grade" }
        ],
        rows
      );
      return;
    }
    if (moduleName === "announcement") {
      const announcementRows = rows.map((item) => ({ ...item, dateLabel: formatDateLabel(item.date) }));
      contentEl.innerHTML = `
        <div class="info-grid">
          ${announcementRows.map((item) => `
            <div class="panel info-card">
              <small>${escapeHtml(item.dateLabel || "")}</small>
              <strong>${escapeHtml(item.title || "")}</strong>
              <span>${escapeHtml(item.message || item.author || "")}</span>
            </div>
          `).join("")}
        </div>
      `;
      return;
    }
    if (moduleName === "holiday") {
      const holidayRows = rows.map((item) => ({ ...item, dateLabel: formatDateLabel(item.date) }));
      contentEl.innerHTML = renderTable(
        [
          { key: "dateLabel", label: "Date" },
          { key: "name", label: "Holiday" }
        ],
        holidayRows
      );
      return;
    }
    if (moduleName === "quiz") {
      contentEl.innerHTML = `
        <div class="panel stack">
          <h3>Quiz Center</h3>
          <p class="message">Pending quiz ko attempt karke submit kar sakte ho.</p>
        </div>
        <div class="panel">
          <table>
            <thead>
              <tr>
                <th>Quiz</th>
                <th>Subject</th>
                <th>Questions</th>
                <th>Status</th>
                <th>Score</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((item) => `
                <tr>
                  <td>${escapeHtml(item.title)}</td>
                  <td>${escapeHtml(item.subjectName || "")}</td>
                  <td>${escapeHtml(item.questions)}</td>
                  <td>${escapeHtml(item.status || "")}</td>
                  <td>${item.score === null || item.score === undefined ? "-" : escapeHtml(item.score)}</td>
                  <td>${item.status === "Submitted"
                    ? `<span class="status-on">Done</span>`
                    : `<button class="btn" data-submit-quiz="${escapeHtml(item.id)}">Attempt</button>`}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
      contentEl.querySelectorAll("[data-submit-quiz]").forEach((button) => {
        button.addEventListener("click", async () => {
          const quizId = Number(button.getAttribute("data-submit-quiz"));
          const score = window.prompt("Quiz score enter karo (0-100)", "80");
          if (score === null) return;
          try {
            const result = await apiPost(`/api/student/quizzes/${quizId}/submit`, { score: Number(score) });
            setMessage(result.message || "Quiz submitted");
            await renderStudent("quiz");
          } catch (error) {
            setMessage(error.message || "Unable to submit quiz");
          }
        });
      });
      return;
    }
    if (moduleName === "study") {
      contentEl.innerHTML = `
        <div class="panel">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Subject</th>
                <th>Type</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((item) => `
                <tr>
                  <td>${escapeHtml(item.title)}</td>
                  <td>${escapeHtml(item.subjectName || "")}</td>
                  <td>${escapeHtml(item.type || "")}</td>
                  <td><button class="btn secondary" data-open-material="${escapeHtml(item.id)}">${escapeHtml(item.linkLabel || "Open")}</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
      contentEl.querySelectorAll("[data-open-material]").forEach((button) => {
        button.addEventListener("click", () => {
          const row = rows.find((item) => String(item.id) === String(button.getAttribute("data-open-material")));
          setMessage(`${row && row.title ? row.title : "Material"} opened for study.`);
        });
      });
      return;
    }
    if (moduleName === "fees") {
      const fee = rows[0] || {};
      contentEl.innerHTML = `
        ${renderInfoCards([
          { label: "Status", value: fee.status || "Unknown" },
          { label: "Next Due Date", value: fee.nextDueDate ? formatDateLabel(fee.nextDueDate) : "-" },
          { label: "Amount Due", value: `Rs. ${fee.amountDue || 0}` }
        ])}
        <div class="panel stack">
          <h3>Fee Payment</h3>
          <button id="payFeesBtn" class="btn" ${fee.status === "Paid" ? "disabled" : ""}>${fee.status === "Paid" ? "Already Paid" : "Mark as Paid"}</button>
        </div>
      `;
      const payBtn = document.getElementById("payFeesBtn");
      if (payBtn && fee.status !== "Paid") {
        payBtn.addEventListener("click", async () => {
          try {
            const result = await apiPost("/api/student/fees/pay", {});
            setMessage(result.message || "Fee payment recorded");
            await renderStudent("fees");
          } catch (error) {
            setMessage(error.message || "Unable to update fees");
          }
        });
      }
      return;
    }
    if (moduleName === "classmates" || moduleName === "connect") {
      contentEl.innerHTML = renderTable(
        [
          { key: "name", label: "Name" },
          { key: "email", label: "Email" }
        ],
        rows
      );
      return;
    }
    contentEl.innerHTML = renderList(rows, (x) => escapeHtml(JSON.stringify(x)));
  }

  async function render() {
    setMessage("");
    if (!token()) {
      setMessage("Session missing. Please login from dashboard.");
      contentEl.innerHTML = `<div class="panel empty-state"><a class="btn" href="/index.html">Go to login</a></div>`;
      return;
    }
    try {
      if (role === "admin") await renderAdmin(moduleId);
      else if (role === "teacher") await renderTeacher(moduleId);
      else if (role === "student") await renderStudent(moduleId);
      else contentEl.innerHTML = `<div class="panel">Invalid role mapping.</div>`;
    } catch (e) {
      setMessage(e.message || "Unable to load module data.");
      contentEl.innerHTML = `<div class="panel">Request failed.</div>`;
    }
  }

  document.getElementById("title").textContent = title;
  document.getElementById("meta").textContent = `Role: ${role} | Module: ${moduleId}`;
  if (refreshBtn) refreshBtn.addEventListener("click", render);
  render();
})();

