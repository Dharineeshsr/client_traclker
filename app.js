(function () {
  "use strict";

  const STORAGE_KEY = "faculty_tracker_v3";
  const SCRIPT_URL_KEY = "faculty_tracker_script_url";
  // Optional: paste your deployed Google Apps Script Web App URL here so every browser uses it automatically
  const DEFAULT_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbzth_kW3cN2G8ksTdOJQAENDYrP2p6OV1XSLqZZIEv97wVfQYwk5P_AmtnnPZwyLJ0c/exec";
  const DEFAULT_CLIENTS = ["NPR", "AVS", "SINCET", "IFET", "IG", "ARJUN"];
  const ACTIVITY_YEARS = [
    { key: "y1", label: "1st Year" },
    { key: "y2", label: "2nd Year" },
    { key: "y3", label: "3rd Year" }
  ];

  function todayISO() {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 10);
  }

  function createSeedState() {
    const today = todayISO();
    return {
      users: [
        {
          id: "u-admin",
          role: "admin",
          name: "System Admin",
          username: "admin",
          password: "admin123",
          department: "Administration",
          clients: []
        },
        {
          id: "u-fac-1",
          role: "faculty",
          name: "Dr. Priya Sharma",
          username: "priya",
          password: "pass123",
          department: "Computer Science",
          clients: [...DEFAULT_CLIENTS]
        },
        {
          id: "u-fac-2",
          role: "faculty",
          name: "Prof. Arjun Nair",
          username: "arjun",
          password: "pass123",
          department: "Management Studies",
          clients: [...DEFAULT_CLIENTS]
        }
      ],
      reports: [
        {
          id: "r-seed-1",
          facultyId: "u-fac-1",
          date: today,
          clients: [
            {
              name: "NPR",
              status: "completed",
              remarks: "",
              activityYears: {
                y1: { status: "completed", remarks: "" },
                y2: { status: "completed", remarks: "" },
                y3: { status: "completed", remarks: "" }
              },
              calendarStatus: "completed",
              calendarRemarks: "",
              grievance: ""
            },
            {
              name: "AVS",
              status: "not_completed",
              remarks: "Awaiting client sign-off on weekly deliverables.",
              activityYears: {
                y1: { status: "completed", remarks: "" },
                y2: { status: "not_completed", remarks: "Awaiting client sign-off on 2nd year deliverables." },
                y3: { status: "completed", remarks: "" }
              },
              calendarStatus: "completed",
              calendarRemarks: "",
              grievance: "Need updated lab schedule shared before Friday."
            },
            {
              name: "SINCET",
              status: "completed",
              remarks: "",
              activityYears: {
                y1: { status: "completed", remarks: "" },
                y2: { status: "completed", remarks: "" },
                y3: { status: "completed", remarks: "" }
              },
              calendarStatus: "completed",
              calendarRemarks: "",
              grievance: ""
            },
            {
              name: "IFET",
              status: "completed",
              remarks: "",
              activityYears: {
                y1: { status: "completed", remarks: "" },
                y2: { status: "completed", remarks: "" },
                y3: { status: "completed", remarks: "" }
              },
              calendarStatus: "not_completed",
              calendarRemarks: "Pending calendar invite confirmation.",
              grievance: ""
            },
            {
              name: "IG",
              status: "completed",
              remarks: "",
              activityYears: {
                y1: { status: "completed", remarks: "" },
                y2: { status: "completed", remarks: "" },
                y3: { status: "completed", remarks: "" }
              },
              calendarStatus: "completed",
              calendarRemarks: "",
              grievance: ""
            },
            {
              name: "ARJUN",
              status: "completed",
              remarks: "",
              activityYears: {
                y1: { status: "completed", remarks: "" },
                y2: { status: "completed", remarks: "" },
                y3: { status: "completed", remarks: "" }
              },
              calendarStatus: "completed",
              calendarRemarks: "",
              grievance: ""
            }
          ],
          updatedAt: new Date().toISOString()
        }
      ],
      customClients: [...DEFAULT_CLIENTS],
      trainingDetails: [
        {
          id: "tr-1",
          trainingType: "online",
          duration: "3 Days",
          startDate: "",
          endDate: "",
          time: "09:30 AM - 04:30 PM",
          collegeName: "NPR",
          year: "3rd Year",
          training: "Full Stack Web Development",
          strength: "120",
          createdAt: today
        },
        {
          id: "tr-2",
          trainingType: "online",
          duration: "5 Days",
          startDate: "",
          endDate: "",
          time: "10:00 AM - 04:00 PM",
          collegeName: "AVS",
          year: "2nd Year",
          training: "Python & Data Science",
          strength: "90",
          createdAt: today
        },
        {
          id: "tr-3",
          trainingType: "online",
          duration: "2 Days",
          startDate: "",
          endDate: "",
          time: "09:00 AM - 03:00 PM",
          collegeName: "SINCET",
          year: "1st Year",
          training: "Soft Skills & Aptitude",
          strength: "150",
          createdAt: today
        },
        {
          id: "tr-4",
          trainingType: "offline",
          duration: "4 Days",
          startDate: today,
          endDate: today,
          time: "09:30 AM - 04:30 PM",
          collegeName: "IFET",
          year: "3rd Year",
          training: "Embedded Systems & IoT",
          strength: "80",
          createdAt: today
        }
      ],
      sessionUserId: null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        saveState(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.users) || !Array.isArray(parsed.reports)) {
        throw new Error("Invalid stored state");
      }
      return parsed;
    } catch (_err) {
      const seed = createSeedState();
      saveState(seed);
      return seed;
    }
  }

  function saveState(nextState) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  }

  let state = loadState();
  let draftClients = [];
  let adminDraftClients = [];
  let editingReportDraft = null;

  // DOM Elements
  const el = {
    toastContainer: document.getElementById("toast-container"),
    loginView: document.getElementById("login-view"),
    loginForm: document.getElementById("login-form"),
    loginUsername: document.getElementById("login-username"),
    loginPassword: document.getElementById("login-password"),
    loginError: document.getElementById("login-error"),
    appShell: document.getElementById("app-shell"),
    userRoleBadge: document.getElementById("user-role-badge"),
    sheetStatusPill: document.getElementById("sheet-status-pill"),
    syncNowBtn: document.getElementById("sync-now-btn"),
    currentUserLabel: document.getElementById("current-user-label"),
    logoutBtn: document.getElementById("logout-btn"),
    adminView: document.getElementById("admin-view"),
    facultyView: document.getElementById("faculty-view"),
    resetDemoBtn: document.getElementById("reset-demo-btn"),
    adminStats: document.getElementById("admin-stats"),
    dashFilterDate: document.getElementById("dash-filter-date"),
    adminCompletionDashboard: document.getElementById("admin-completion-dashboard"),
    facultyCompletionDashboard: document.getElementById("faculty-completion-dashboard"),
    adminSectionDropdown: document.getElementById("admin-section-dropdown"),
    clientsTab: document.getElementById("clients-tab"),
    globalClientCount: document.getElementById("global-client-count"),
    addGlobalClientForm: document.getElementById("add-global-client-form"),
    newGlobalClientInput: document.getElementById("new-global-client-input"),
    clientsManageTable: document.getElementById("clients-manage-table"),
    tabBtns: document.querySelectorAll(".tab-btn"),
    reportsTab: document.getElementById("reports-tab"),
    facultiesTab: document.getElementById("faculties-tab"),
    sheetTab: document.getElementById("sheet-tab"),
    sheetConfigForm: document.getElementById("sheet-config-form"),
    scriptUrlInput: document.getElementById("script-url-input"),
    sheetConfigMsg: document.getElementById("sheet-config-msg"),
    disconnectSheetBtn: document.getElementById("disconnect-sheet-btn"),
    filterFaculty: document.getElementById("filter-faculty"),
    filterDate: document.getElementById("filter-date"),
    filterStatus: document.getElementById("filter-status"),
    clearFiltersBtn: document.getElementById("clear-filters-btn"),
    adminReportsList: document.getElementById("admin-reports-list"),
    createFacultyForm: document.getElementById("create-faculty-form"),
    facName: document.getElementById("fac-name"),
    facDept: document.getElementById("fac-dept"),
    facUsername: document.getElementById("fac-username"),
    facPassword: document.getElementById("fac-password"),
    facClients: document.getElementById("fac-clients"),
    createFacultyError: document.getElementById("create-faculty-error"),
    facultyCountPill: document.getElementById("faculty-count-pill"),
    facultyDirectory: document.getElementById("faculty-directory"),
    reportDate: document.getElementById("report-date"),
    facultyChecklistForm: document.getElementById("faculty-checklist-form"),
    clientActivitiesList: document.getElementById("client-activities-list"),
    calendarTableList: document.getElementById("calendar-table-list"),
    grievanceTableList: document.getElementById("grievance-table-list"),
    facultyFormError: document.getElementById("faculty-form-error"),
    facultyHistoryList: document.getElementById("faculty-history-list"),
    facultyNavBtns: document.querySelectorAll("[data-faculty-panel-target]"),
    facultyPanels: document.querySelectorAll(".faculty-panel"),
    adminNavBtns: document.querySelectorAll("[data-admin-panel-target]"),
    adminPanels: document.querySelectorAll(".admin-panel"),
    adminReportDate: document.getElementById("admin-report-date"),
    adminChecklistForm: document.getElementById("admin-checklist-form"),
    adminClientActivitiesList: document.getElementById("admin-client-activities-list"),
    adminCalendarTableList: document.getElementById("admin-calendar-table-list"),
    adminGrievanceTableList: document.getElementById("admin-grievance-table-list"),
    adminFormError: document.getElementById("admin-form-error"),
    adminMyHistoryList: document.getElementById("admin-my-history-list"),
    adminEditModal: document.getElementById("admin-edit-modal"),
    adminEditModalSubtitle: document.getElementById("admin-edit-modal-subtitle"),
    adminEditModalClose: document.getElementById("admin-edit-modal-close"),
    adminEditSubmissionForm: document.getElementById("admin-edit-submission-form"),
    adminEditReportId: document.getElementById("admin-edit-report-id"),
    adminEditClientsContainer: document.getElementById("admin-edit-clients-container"),
    adminEditError: document.getElementById("admin-edit-error"),
    adminEditCancelBtn: document.getElementById("admin-edit-cancel-btn"),
    // Training Elements
    adminTrainingFileInput: document.getElementById("admin-training-file-input"),
    adminTrainingExportBtn: document.getElementById("admin-training-export-btn"),
    adminTrainingSampleBtn: document.getElementById("admin-training-sample-btn"),
    adminAddTrainingForm: document.getElementById("admin-add-training-form"),
    trDuration: document.getElementById("tr-duration"),
    trStartDate: document.getElementById("tr-start-date"),
    trEndDate: document.getElementById("tr-end-date"),
    adminTrStartDateWrap: document.getElementById("admin-tr-start-date-wrap"),
    adminTrEndDateWrap: document.getElementById("admin-tr-end-date-wrap"),
    adminTrainingFormHeading: document.getElementById("admin-training-form-heading"),
    adminTrainingFormSub: document.getElementById("admin-training-form-sub"),
    adminTrainingTableHeading: document.getElementById("admin-training-table-heading"),
    adminCountOnlinePill: document.getElementById("admin-count-online-pill"),
    adminCountOfflinePill: document.getElementById("admin-count-offline-pill"),
    adminTrainingModeBtns: document.querySelectorAll("[data-admin-training-mode]"),
    trTime: document.getElementById("tr-time"),
    trCollege: document.getElementById("tr-college"),
    trYear: document.getElementById("tr-year"),
    trTraining: document.getElementById("tr-training"),
    trStrength: document.getElementById("tr-strength"),
    adminTrainingSearch: document.getElementById("admin-training-search"),
    adminTrainingCount: document.getElementById("admin-training-count"),
    adminTrainingTableContainer: document.getElementById("admin-training-table-container"),
    facTrainingFileInput: document.getElementById("fac-training-file-input"),
    facTrainingExportBtn: document.getElementById("fac-training-export-btn"),
    facTrainingSampleBtn: document.getElementById("fac-training-sample-btn"),
    facAddTrainingForm: document.getElementById("fac-add-training-form"),
    facTrDuration: document.getElementById("fac-tr-duration"),
    facTrStartDate: document.getElementById("fac-tr-start-date"),
    facTrEndDate: document.getElementById("fac-tr-end-date"),
    facTrStartDateWrap: document.getElementById("fac-tr-start-date-wrap"),
    facTrEndDateWrap: document.getElementById("fac-tr-end-date-wrap"),
    facTrainingFormHeading: document.getElementById("fac-training-form-heading"),
    facTrainingFormSub: document.getElementById("fac-training-form-sub"),
    facTrainingTableHeading: document.getElementById("fac-training-table-heading"),
    facCountOnlinePill: document.getElementById("fac-count-online-pill"),
    facCountOfflinePill: document.getElementById("fac-count-offline-pill"),
    facTrainingModeBtns: document.querySelectorAll("[data-fac-training-mode]"),
    facTrTime: document.getElementById("fac-tr-time"),
    facTrCollege: document.getElementById("fac-tr-college"),
    facTrYear: document.getElementById("fac-tr-year"),
    facTrTraining: document.getElementById("fac-tr-training"),
    facTrStrength: document.getElementById("fac-tr-strength"),
    facTrainingSearch: document.getElementById("fac-training-search"),
    facTrainingCount: document.getElementById("fac-training-count"),
    facTrainingTableContainer: document.getElementById("fac-training-table-container")
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  function currentUser() {
    return state.users.find((u) => u.id === state.sessionUserId) || null;
  }

  function faculties() {
    return state.users.filter((u) => u.role === "faculty");
  }

  function hasIncomplete(report) {
    return report.clients.some((c) => {
      const actSummary = computeActivitySummary(c.activityYears, c.status, c.remarks);
      return actSummary.status !== "completed" || c.calendarStatus !== "completed";
    });
  }

  function hasGrievance(report) {
    return report.clients.some((c) => (c.grievance || "").trim().length > 0);
  }

  function formatTimestamp(iso) {
    try {
      return new Date(iso).toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch (_e) {
      return iso;
    }
  }

  // ---- GOOGLE SHEET SYNC ----
  function getScriptUrl() {
    return (localStorage.getItem(SCRIPT_URL_KEY) || DEFAULT_SCRIPT_URL || "").trim();
  }

  function setScriptUrl(url) {
    const clean = (url || "").trim();
    if (clean) {
      localStorage.setItem(SCRIPT_URL_KEY, clean);
    } else {
      localStorage.removeItem(SCRIPT_URL_KEY);
    }
    updateSheetStatusUI();
  }

  function updateSheetStatusUI() {
    const url = getScriptUrl();
    const connected = Boolean(url);
    el.sheetStatusPill.textContent = connected ? "Google Sheet Connected" : "Local Cache";
    el.sheetStatusPill.className = `badge ${connected ? "badge-success" : "badge-warn"}`;
    el.syncNowBtn.classList.toggle("hidden", !connected);
    if (el.scriptUrlInput && document.activeElement !== el.scriptUrlInput) {
      el.scriptUrlInput.value = url;
    }
  }

  async function sheetGet(action) {
    const url = getScriptUrl();
    if (!url) throw new Error("Google Apps Script URL is not configured.");
    const sep = url.includes("?") ? "&" : "?";
    const res = await fetch(`${url}${sep}action=${encodeURIComponent(action)}`, {
      method: "GET",
      redirect: "follow"
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Sheet request failed.");
    return data;
  }

  async function sheetPost(payload) {
    const url = getScriptUrl();
    if (!url) return { ok: false, skipped: true };
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Sheet save failed.");
    return data;
  }

  async function syncFromSheet({ init = false, quiet = false } = {}) {
    if (!getScriptUrl()) return false;
    try {
      const data = await sheetGet(init ? "init" : "getAll");
      const admins = state.users.filter((u) => u.role === "admin");
      const sheetFaculties = Array.isArray(data.faculties) ? data.faculties : [];
      state.users = [...admins, ...sheetFaculties];
      state.reports = Array.isArray(data.reports) ? data.reports : [];
      if (Array.isArray(data.trainingDetails)) {
        state.trainingDetails = data.trainingDetails;
      }
      saveState(state);
      renderApp();
      if (!quiet) {
        showToast("Synced with Google Sheet.");
      }
      return true;
    } catch (err) {
      if (!quiet) {
        showToast(`Google Sheet sync error: ${err.message}`);
      }
      return false;
    }
  }

  // ---- AUTH ----
  el.loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = el.loginForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.textContent : "Sign In";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Verifying...";
    }

    const username = el.loginUsername.value.trim().toLowerCase();
    const password = el.loginPassword.value;
    let matched = state.users.find(
      (u) => u.username.toLowerCase() === username && u.password === password
    );

    // If credentials aren't found locally, fetch latest users from Google Sheet
    if (!matched && getScriptUrl()) {
      await syncFromSheet({ quiet: true });
      matched = state.users.find(
        (u) => u.username.toLowerCase() === username && u.password === password
      );
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText;
    }

    if (!matched) {
      el.loginError.textContent = "Invalid username or password.";
      el.loginError.classList.remove("hidden");
      return;
    }

    el.loginError.classList.add("hidden");
    state.sessionUserId = matched.id;
    saveState(state);
    el.loginForm.reset();
    el.reportDate.value = todayISO();
    renderApp();
    syncFromSheet({ quiet: true });
  });

  el.logoutBtn.addEventListener("click", () => {
    state.sessionUserId = null;
    saveState(state);
    renderApp();
  });

  el.syncNowBtn.addEventListener("click", () => {
    syncFromSheet();
  });

  // ---- APP ROUTING ----
  function renderApp() {
    updateSheetStatusUI();
    const user = currentUser();
    if (!user) {
      el.loginView.classList.remove("hidden");
      el.appShell.classList.add("hidden");
      return;
    }

    el.loginView.classList.add("hidden");
    el.appShell.classList.remove("hidden");
    el.userRoleBadge.textContent = user.role;
    el.currentUserLabel.textContent = `${user.name} (${user.department})`;

    if (user.role === "admin") {
      el.adminView.classList.remove("hidden");
      el.facultyView.classList.add("hidden");
      renderAdminView();
    } else {
      el.adminView.classList.add("hidden");
      el.facultyView.classList.remove("hidden");
      if (!el.reportDate.value) {
        el.reportDate.value = todayISO();
      }
      setFacultyActivePanel("fac-dashboard-panel");
      loadFacultyDraftForDate(user, el.reportDate.value);
      renderFacultyHistory(user);
    }
  }

  function setFacultyActivePanel(panelId) {
    if (el.facultyPanels) {
      el.facultyPanels.forEach((p) => {
        p.classList.toggle("hidden", p.id !== panelId);
      });
    }
    if (el.facultyNavBtns) {
      el.facultyNavBtns.forEach((btn) => {
        const target = btn.getAttribute("data-faculty-panel-target");
        btn.classList.toggle("active", target === panelId);
      });
    }
    if (panelId === "fac-training-panel") {
      renderTrainingTable({ isAdmin: false });
    }
  }

  if (el.facultyNavBtns) {
    el.facultyNavBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-faculty-panel-target");
        if (target) setFacultyActivePanel(target);
      });
    });
  }

  // ---- ADMIN VIEW ----
  function setAdminActivePanel(panelId) {
    if (el.adminPanels) {
      el.adminPanels.forEach((p) => {
        p.classList.toggle("hidden", p.id !== panelId);
      });
    }
    if (el.adminNavBtns) {
      el.adminNavBtns.forEach((btn) => {
        const target = btn.getAttribute("data-admin-panel-target");
        btn.classList.toggle("active", target === panelId);
      });
    }
    if (panelId === "admin-clients-panel") {
      renderClientsManageTable();
    } else if (panelId === "admin-submissions-panel") {
      renderAdminReports();
    } else if (panelId === "admin-faculties-panel") {
      renderFacultyDirectory();
    } else if (panelId === "admin-myreports-panel") {
      renderAdminMyHistory();
    } else if (panelId === "admin-logtasks-panel") {
      loadAdminDraftForDate(el.adminReportDate.value || todayISO());
    } else if (panelId === "admin-training-panel") {
      renderTrainingTable({ isAdmin: true });
    }
  }

  if (el.adminNavBtns) {
    el.adminNavBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-admin-panel-target");
        if (target) setAdminActivePanel(target);
      });
    });
  }

  el.sheetConfigForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = el.scriptUrlInput.value.trim();
    if (!url || !url.startsWith("https://")) {
      el.sheetConfigMsg.textContent = "Please paste a valid https:// Google Apps Script Web App URL.";
      el.sheetConfigMsg.className = "error-text";
      el.sheetConfigMsg.classList.remove("hidden");
      return;
    }

    setScriptUrl(url);
    el.sheetConfigMsg.textContent = "Connecting and initializing sheet headers...";
    el.sheetConfigMsg.className = "small-text muted";
    el.sheetConfigMsg.classList.remove("hidden");

    const ok = await syncFromSheet({ init: true, quiet: true });
    if (ok) {
      el.sheetConfigMsg.textContent = "Connected! Sheet tabs and column headers are initialized and synced.";
      el.sheetConfigMsg.className = "small-text";
      el.sheetConfigMsg.style.color = "var(--success)";
      showToast("Google Sheet connected and initialized!");
    } else {
      el.sheetConfigMsg.textContent = "Could not reach Web App URL. Verify deployment access is set to 'Anyone'.";
      el.sheetConfigMsg.className = "error-text";
    }
  });

  el.disconnectSheetBtn.addEventListener("click", () => {
    setScriptUrl("");
    el.scriptUrlInput.value = "";
    el.sheetConfigMsg.classList.add("hidden");
    showToast("Disconnected Google Sheet. Using local browser cache.");
  });

  el.resetDemoBtn.addEventListener("click", () => {
    if (!confirm("Reset all faculties and reports back to initial demo data?")) {
      return;
    }
    const adminId = state.sessionUserId;
    state = createSeedState();
    state.sessionUserId = adminId;
    saveState(state);
    renderAdminView();
    showToast("Demo data restored.");
  });

  el.createFacultyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = el.facName.value.trim();
    const department = el.facDept.value.trim();
    const username = el.facUsername.value.trim();
    const password = el.facPassword.value.trim();
    const rawClients = el.facClients.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!name || !department || !username || !password) {
      el.createFacultyError.textContent = "Please fill in all required faculty fields.";
      el.createFacultyError.classList.remove("hidden");
      return;
    }

    const duplicate = state.users.some(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    if (duplicate) {
      el.createFacultyError.textContent = `Username "${username}" is already taken.`;
      el.createFacultyError.classList.remove("hidden");
      return;
    }

    el.createFacultyError.classList.add("hidden");
    const uniqueClients = [...new Set(rawClients.length ? rawClients : DEFAULT_CLIENTS)];

    const newFaculty = {
      id: "u-fac-" + Date.now(),
      role: "faculty",
      name,
      department,
      username,
      password,
      clients: uniqueClients
    };
    state.users.push(newFaculty);
    saveState(state);
    el.createFacultyForm.reset();
    renderAdminView();
    showToast(`Faculty "${name}" created.`);

    sheetPost({ action: "createFaculty", faculty: newFaculty })
      .then((res) => {
        if (!res.skipped) showToast(`Saved "${name}" to Google Sheet.`);
      })
      .catch((err) => showToast(`Sheet sync failed: ${err.message}`));
  });

  [el.filterFaculty, el.filterDate, el.filterStatus].forEach((control) => {
    control.addEventListener("change", renderAdminReports);
  });

  el.clearFiltersBtn.addEventListener("click", () => {
    el.filterFaculty.value = "all";
    el.filterDate.value = "";
    el.filterStatus.value = "all";
    renderAdminReports();
  });

  el.dashFilterDate.addEventListener("change", renderAdminCompletionDashboard);

  function renderAdminView() {
    if (!el.dashFilterDate.value) {
      el.dashFilterDate.value = todayISO();
    }
    if (el.adminReportDate && !el.adminReportDate.value) {
      el.adminReportDate.value = todayISO();
    }
    renderFacultyFilterOptions();
    renderAdminCompletionDashboard();
    renderFacultyDirectory();
    renderClientsManageTable();
    renderAdminReports();
    renderAdminMyHistory();
  }

  function getAllColleges() {
    if (!Array.isArray(state.customClients)) {
      state.customClients = [...DEFAULT_CLIENTS];
    }
    const list = [...state.customClients];
    state.users.forEach((u) => {
      if (Array.isArray(u.clients)) {
        u.clients.forEach((c) => {
          if (!list.some((existing) => existing.toLowerCase() === c.toLowerCase())) {
            list.push(c);
          }
        });
      }
    });
    return list;
  }

  function renderClientsManageTable() {
    if (!el.clientsManageTable) return;
    const colleges = getAllColleges();
    if (el.globalClientCount) {
      el.globalClientCount.textContent = `${colleges.length} Clients`;
    }

    if (colleges.length === 0) {
      el.clientsManageTable.innerHTML = `<div class="empty-state">No clients available. Add one using the form above.</div>`;
      return;
    }

    const rowsHtml = colleges
      .map(
        (college, idx) => `
        <tr data-client-row="${idx}">
          <td style="width:50px;color:var(--muted);">${idx + 1}</td>
          <td>
            <div class="client-name-display" data-name-display="${idx}" style="font-weight:600;">
              ${escapeHtml(college)}
            </div>
            <div class="client-edit-form hidden" data-edit-form="${idx}" style="display:flex;gap:0.4rem;align-items:center;">
              <input type="text" data-edit-input="${idx}" value="${escapeHtml(college)}" style="max-width:240px;padding:0.35rem 0.55rem;font-size:0.88rem;" />
              <button type="button" class="btn btn-primary btn-sm" data-save-edit="${idx}">Save</button>
              <button type="button" class="btn btn-ghost btn-sm" data-cancel-edit="${idx}">Cancel</button>
            </div>
          </td>
          <td style="width:160px;text-align:right;">
            <div style="display:inline-flex;gap:0.4rem;">
              <button type="button" class="btn btn-ghost btn-sm" data-trigger-edit="${idx}">Edit</button>
              <button type="button" class="btn btn-danger-ghost btn-sm" data-delete-client="${idx}">Delete</button>
            </div>
          </td>
        </tr>`
      )
      .join("");

    el.clientsManageTable.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th style="width:50px;">#</th>
            <th>Client / College Name</th>
            <th style="width:160px;text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    // Hook edit triggers
    el.clientsManageTable.querySelectorAll("[data-trigger-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = btn.dataset.triggerEdit;
        const display = el.clientsManageTable.querySelector(`[data-name-display="${idx}"]`);
        const form = el.clientsManageTable.querySelector(`[data-edit-form="${idx}"]`);
        if (display && form) {
          display.classList.add("hidden");
          form.classList.remove("hidden");
          const input = form.querySelector(`[data-edit-input="${idx}"]`);
          if (input) input.focus();
        }
      });
    });

    // Hook cancel edit
    el.clientsManageTable.querySelectorAll("[data-cancel-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = btn.dataset.cancelEdit;
        const display = el.clientsManageTable.querySelector(`[data-name-display="${idx}"]`);
        const form = el.clientsManageTable.querySelector(`[data-edit-form="${idx}"]`);
        if (display && form) {
          form.classList.add("hidden");
          display.classList.remove("hidden");
        }
      });
    });

    // Hook save edit
    el.clientsManageTable.querySelectorAll("[data-save-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.saveEdit);
        const input = el.clientsManageTable.querySelector(`[data-edit-input="${idx}"]`);
        const newName = input ? input.value.trim() : "";
        const oldName = colleges[idx];
        if (!newName) {
          showToast("Client name cannot be blank.");
          return;
        }
        if (newName.toLowerCase() !== oldName.toLowerCase() && colleges.some((c) => c.toLowerCase() === newName.toLowerCase())) {
          showToast(`"${newName}" already exists.`);
          return;
        }

        // Update in customClients
        if (!Array.isArray(state.customClients)) state.customClients = [...colleges];
        const cIdx = state.customClients.findIndex((c) => c.toLowerCase() === oldName.toLowerCase());
        if (cIdx >= 0) {
          state.customClients[cIdx] = newName;
        } else {
          state.customClients.push(newName);
        }

        // Update in faculties clients
        state.users.forEach((u) => {
          if (Array.isArray(u.clients)) {
            u.clients = u.clients.map((c) => (c.toLowerCase() === oldName.toLowerCase() ? newName : c));
          }
        });

        // Update in reports clients
        state.reports.forEach((r) => {
          if (Array.isArray(r.clients)) {
            r.clients.forEach((c) => {
              if (c.name.toLowerCase() === oldName.toLowerCase()) c.name = newName;
            });
          }
        });

        saveState(state);
        renderClientsManageTable();
        renderAdminCompletionDashboard();
        renderFacultyDirectory();
        showToast(`Renamed "${oldName}" to "${newName}".`);
      });
    });

    // Hook delete client
    el.clientsManageTable.querySelectorAll("[data-delete-client]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.deleteClient);
        const targetName = colleges[idx];
        if (!confirm(`Delete client "${targetName}"? This removes it from the client list.`)) return;

        if (!Array.isArray(state.customClients)) state.customClients = [...colleges];
        state.customClients = state.customClients.filter((c) => c.toLowerCase() !== targetName.toLowerCase());

        // Remove from faculty client lists
        state.users.forEach((u) => {
          if (Array.isArray(u.clients)) {
            u.clients = u.clients.filter((c) => c.toLowerCase() !== targetName.toLowerCase());
          }
        });

        saveState(state);
        renderClientsManageTable();
        renderAdminCompletionDashboard();
        renderFacultyDirectory();
        showToast(`Deleted client "${targetName}".`);
      });
    });
  }

  if (el.addGlobalClientForm) {
    el.addGlobalClientForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = el.newGlobalClientInput.value.trim();
      if (!name) return;

      const colleges = getAllColleges();
      if (colleges.some((c) => c.toLowerCase() === name.toLowerCase())) {
        showToast(`"${name}" is already in the clients list.`);
        return;
      }

      if (!Array.isArray(state.customClients)) state.customClients = [...colleges];
      state.customClients.push(name);
      saveState(state);

      el.newGlobalClientInput.value = "";
      renderClientsManageTable();
      renderAdminCompletionDashboard();
      showToast(`Added client "${name}".`);
    });
  }

  function computeActivitySummary(activityYears, legacyStatus, legacyRemarks) {
    if (!activityYears) {
      const s = legacyStatus || "";
      const r = legacyRemarks || "";
      return {
        status: s,
        isCompleted: s === "completed",
        isIncomplete: s === "not_completed",
        isNotMarked: !s,
        years: {
          y1: { status: s, remarks: r },
          y2: { status: s, remarks: r },
          y3: { status: s, remarks: r }
        }
      };
    }

    const statuses = ACTIVITY_YEARS.map((y) => (activityYears[y.key] && activityYears[y.key].status) || "");
    const hasNotCompleted = statuses.some((st) => st === "not_completed");
    const allCompleted = statuses.every((st) => st === "completed");
    const allUnmarked = statuses.every((st) => !st);

    let overallStatus = "not_marked";
    if (hasNotCompleted) {
      overallStatus = "not_completed";
    } else if (allCompleted) {
      overallStatus = "completed";
    } else if (!allUnmarked && statuses.some((st) => st === "completed")) {
      overallStatus = "completed";
    }

    return {
      status: overallStatus,
      isCompleted: overallStatus === "completed",
      isIncomplete: overallStatus === "not_completed",
      isNotMarked: overallStatus === "not_marked",
      years: activityYears
    };
  }

  function getCollegeStatusForDate(collegeName, targetDate) {
    const reportsForDate = state.reports
      .filter((r) => r.date === targetDate)
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    for (const report of reportsForDate) {
      if (!Array.isArray(report.clients)) continue;
      const found = report.clients.find(
        (c) =>
          c.name.toLowerCase() === collegeName.toLowerCase() &&
          (c.status || c.activityYears || c.calendarStatus || c.grievanceStatus || (c.grievance || "").trim())
      );
      if (found) {
        const actSummary = computeActivitySummary(found.activityYears, found.status, found.remarks);
        return {
          activityStatus: actSummary.status,
          activityYears: actSummary.years,
          activityRemarks: found.remarks || "",
          calendarStatus: found.calendarStatus || "not_marked",
          calendarRemarks: found.calendarRemarks || "",
          grievanceStatus: found.grievanceStatus || (found.grievance ? "yes" : ""),
          grievance: (found.grievance || "").trim()
        };
      }
    }

    return {
      activityStatus: "not_marked",
      activityYears: null,
      activityRemarks: "",
      calendarStatus: "not_marked",
      calendarRemarks: "",
      grievanceStatus: "",
      grievance: ""
    };
  }

  function renderCollegeDashboardTable(container, items) {
    if (!container) return;
    if (items.length === 0) {
      container.innerHTML = `<div class="empty-state">No colleges found.</div>`;
      return;
    }

    const total = items.length;
    const actDone = items.filter((i) => i.activityStatus === "completed").length;
    const actNotDone = items.filter((i) => i.activityStatus === "not_completed").length;
    const actNotMarked = total - actDone - actNotDone;

    const calDone = items.filter((i) => i.calendarStatus === "completed").length;
    const calNotDone = items.filter((i) => i.calendarStatus === "not_completed").length;
    const calNotMarked = total - calDone - calNotDone;

    // Overall college completion (both Activity and Calendar completed)
    const collegeDone = items.filter(
      (i) => i.activityStatus === "completed" && i.calendarStatus === "completed"
    ).length;
    const collegeIncomplete = items.filter(
      (i) => i.activityStatus === "not_completed" || i.calendarStatus === "not_completed"
    ).length;
    const incompleteColleges = items.filter(
      (i) => i.activityStatus === "not_completed" || i.calendarStatus === "not_completed"
    );
    const collegeNotMarked = total - collegeDone - collegeIncomplete;
    const collegePct = total ? Math.round((collegeDone / total) * 100) : 0;
    const circumference = 251.327;
    const dashOffset = (circumference * (1 - collegePct / 100)).toFixed(1);
    const strokeColor = collegePct === 100 ? "#16a34a" : collegePct > 0 ? "#2563eb" : "#94a3b8";

    const actIncompleteColleges = items.filter((i) => i.activityStatus === "not_completed");
    const calIncompleteColleges = items.filter((i) => i.calendarStatus === "not_completed");
    const grievYesColleges = items.filter((i) => Boolean((i.grievance || "").trim()));
    const grievNoColleges = items.filter((i) => i.grievanceStatus === "no");
    const grievNotMarkedColleges = items.filter(
      (i) => !i.grievanceStatus && !(i.grievance || "").trim()
    );

    const actIncompleteListHtml = actIncompleteColleges.length
      ? actIncompleteColleges
          .map((col) => {
            const reasons = [];
            if (col.activityYears) {
              const yearNotes = ACTIVITY_YEARS.filter(
                (y) => col.activityYears[y.key] && col.activityYears[y.key].status === "not_completed"
              ).map((y) => {
                const rem = col.activityYears[y.key].remarks;
                return `${y.label}: ${rem || "Not Done"}`;
              });
              reasons.push(yearNotes.join(", ") || "Incomplete");
            } else {
              reasons.push(col.activityRemarks || "Not Done");
            }
            return `
            <li class="incomplete-college-item">
              <strong>${escapeHtml(col.name)}</strong>
              <span class="muted" style="font-size:0.75rem;">${escapeHtml(reasons.join(" | "))}</span>
            </li>`;
          })
          .join("")
      : `<li class="small-text muted">No incomplete activity colleges.</li>`;

    const calIncompleteListHtml = calIncompleteColleges.length
      ? calIncompleteColleges
          .map((col) => `
            <li class="incomplete-college-item">
              <strong>${escapeHtml(col.name)}</strong>
              <span class="muted" style="font-size:0.75rem;">${escapeHtml(col.calendarRemarks || "Not Done")}</span>
            </li>`)
          .join("")
      : `<li class="small-text muted">No incomplete calendar colleges.</li>`;

    const grievYesListHtml = grievYesColleges.length
      ? grievYesColleges
          .map((col) => `
            <li class="incomplete-college-item">
              <strong>${escapeHtml(col.name)}</strong>
              <span class="muted" style="font-size:0.75rem;">${escapeHtml(col.grievance || "Grievance Reported")}</span>
            </li>`)
          .join("")
      : `<li class="small-text muted">No grievances reported.</li>`;

    const incompleteListHtml = incompleteColleges.length
      ? incompleteColleges
          .map((col) => {
            const reasons = [];
            if (col.activityStatus === "not_completed") {
              if (col.activityYears) {
                const yearNotes = ACTIVITY_YEARS.filter(
                  (y) => col.activityYears[y.key] && col.activityYears[y.key].status === "not_completed"
                ).map((y) => {
                  const rem = col.activityYears[y.key].remarks;
                  return `${y.label}: ${rem || "Not Done"}`;
                });
                reasons.push("Activity (" + (yearNotes.join(", ") || "Incomplete") + ")");
              } else {
                reasons.push("Activity: " + (col.activityRemarks || "Not Done"));
              }
            }
            if (col.calendarStatus === "not_completed") {
              reasons.push("Calendar: " + (col.calendarRemarks || "Not Done"));
            }
            return `
            <li class="incomplete-college-item">
              <strong>${escapeHtml(col.name)}</strong>
              <span class="muted" style="font-size:0.75rem;">${escapeHtml(reasons.join(" | "))}</span>
            </li>`;
          })
          .join("")
      : `<li class="small-text muted">No incomplete colleges.</li>`;

    const summaryHtml = `
      <div class="progress-summary-grid">
        <div class="progress-card circular-summary-card">
          <div class="circular-chart-wrap">
            <svg width="86" height="86" viewBox="0 0 100 100" class="circular-chart" aria-label="${collegePct}% college completion">
              <circle cx="50" cy="50" r="40" stroke="#e2e8f0" stroke-width="10" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="${strokeColor}"
                stroke-width="10"
                stroke-linecap="round"
                fill="none"
                stroke-dasharray="251.327"
                stroke-dashoffset="${dashOffset}"
                transform="rotate(-90 50 50)"
                style="transition: stroke-dashoffset 0.4s ease;"
              />
              <text x="50" y="47" text-anchor="middle" font-size="18" font-weight="700" fill="var(--text)">${collegePct}%</text>
              <text x="50" y="64" text-anchor="middle" font-size="10" font-weight="600" fill="var(--muted)">${collegeDone}/${total}</text>
            </svg>
            <div class="circular-info" style="flex:1;">
              <strong style="font-size:0.95rem;">College Completion</strong>
              <span class="muted small-text">${collegeDone} of ${total} colleges fully completed</span>
              <div class="progress-meta" style="margin-top:0.35rem;align-items:center;">
                <span class="badge badge-success">${collegeDone} Completed</span>
                <span
                  class="badge badge-danger ${incompleteColleges.length ? "badge-interactive" : ""}"
                  data-toggle-incomplete="overall"
                  title="${incompleteColleges.length ? "Click down arrow to view incomplete colleges" : ""}"
                >
                  ${collegeIncomplete} Incomplete ${incompleteColleges.length ? '<span class="badge-arrow" data-arrow="overall">▼</span>' : ""}
                </span>
                <span class="badge badge-neutral">${collegeNotMarked} Not Marked</span>
              </div>
              <div class="incomplete-colleges-dropdown hidden" data-incomplete-popup="overall">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:0.8rem;color:var(--danger);">Incomplete Colleges:</strong>
                  <span class="muted" style="font-size:0.75rem;">(${incompleteColleges.length})</span>
                </div>
                <ul class="incomplete-colleges-list">${incompleteListHtml}</ul>
              </div>
            </div>
          </div>
        </div>

        <div class="progress-card">
          <div class="progress-head">
            <strong>Activities Status</strong>
            <span class="progress-pct">${actDone} / ${total}</span>
          </div>
          <div class="progress-meta" style="align-items:center;">
            <span class="badge badge-success">${actDone} Completed</span>
            <span
              class="badge badge-danger ${actIncompleteColleges.length ? "badge-interactive" : ""}"
              data-toggle-incomplete="activity"
              title="${actIncompleteColleges.length ? "Click down arrow to view incomplete activities" : ""}"
            >
              ${actNotDone} Not Completed ${actIncompleteColleges.length ? '<span class="badge-arrow" data-arrow="activity">▼</span>' : ""}
            </span>
            <span class="badge badge-neutral">${actNotMarked} Not Marked</span>
          </div>
          <div class="incomplete-colleges-dropdown hidden" data-incomplete-popup="activity">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:0.8rem;color:var(--danger);">Incomplete Activity Colleges:</strong>
              <span class="muted" style="font-size:0.75rem;">(${actIncompleteColleges.length})</span>
            </div>
            <ul class="incomplete-colleges-list">${actIncompleteListHtml}</ul>
          </div>
        </div>

        <div class="progress-card">
          <div class="progress-head">
            <strong>Calendar Status</strong>
            <span class="progress-pct">${calDone} / ${total}</span>
          </div>
          <div class="progress-meta" style="align-items:center;">
            <span class="badge badge-success">${calDone} Completed</span>
            <span
              class="badge badge-danger ${calIncompleteColleges.length ? "badge-interactive" : ""}"
              data-toggle-incomplete="calendar"
              title="${calIncompleteColleges.length ? "Click down arrow to view incomplete calendar" : ""}"
            >
              ${calNotDone} Not Completed ${calIncompleteColleges.length ? '<span class="badge-arrow" data-arrow="calendar">▼</span>' : ""}
            </span>
            <span class="badge badge-neutral">${calNotMarked} Not Marked</span>
          </div>
          <div class="incomplete-colleges-dropdown hidden" data-incomplete-popup="calendar">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:0.8rem;color:var(--danger);">Incomplete Calendar Colleges:</strong>
              <span class="muted" style="font-size:0.75rem;">(${calIncompleteColleges.length})</span>
            </div>
            <ul class="incomplete-colleges-list">${calIncompleteListHtml}</ul>
          </div>
        </div>

        <div class="progress-card">
          <div class="progress-head">
            <strong>Grievances Status</strong>
            <span class="progress-pct">${grievYesColleges.length} / ${total}</span>
          </div>
          <div class="progress-meta" style="align-items:center;">
            <span
              class="badge badge-warn ${grievYesColleges.length ? "badge-interactive" : ""}"
              data-toggle-incomplete="grievance"
              title="${grievYesColleges.length ? "Click down arrow to view reported grievances" : ""}"
            >
              ${grievYesColleges.length} Yes ${grievYesColleges.length ? '<span class="badge-arrow" data-arrow="grievance">▼</span>' : ""}
            </span>
            <span class="badge badge-success">${grievNoColleges.length} No</span>
            <span class="badge badge-neutral">${grievNotMarkedColleges.length} Not Marked</span>
          </div>
          <div class="incomplete-colleges-dropdown hidden" data-incomplete-popup="grievance">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:0.8rem;color:var(--warn);">Reported Grievances:</strong>
              <span class="muted" style="font-size:0.75rem;">(${grievYesColleges.length})</span>
            </div>
            <ul class="incomplete-colleges-list">${grievYesListHtml}</ul>
          </div>
        </div>
      </div>`;

    const rowsHtml = items
      .map((item) => {
        let actBadge = `<span class="badge badge-neutral">Not Marked</span>`;
        if (item.activityYears) {
          const yearRows = ACTIVITY_YEARS.map((y) => {
            const yr = item.activityYears[y.key] || { status: "", remarks: "" };
            let yrBadge = `<span class="badge badge-neutral">Not Marked</span>`;
            if (yr.status === "completed") {
              yrBadge = `<span class="badge badge-success">Completed</span>`;
            } else if (yr.status === "not_completed") {
              yrBadge = `<span class="badge badge-danger">Not Completed</span>` +
                (yr.remarks ? `<div class="remark-line">${escapeHtml(yr.remarks)}</div>` : "");
            }
            return `
              <div class="activity-year-dash-row">
                <span class="activity-year-dash-label">${escapeHtml(y.label)}:</span>
                <div>${yrBadge}</div>
              </div>`;
          }).join("");
          actBadge = `<div class="activity-dashboard-pills">${yearRows}</div>`;
        } else if (item.activityStatus === "completed") {
          actBadge = `<span class="badge badge-success">Completed</span>`;
        } else if (item.activityStatus === "not_completed") {
          actBadge = `<span class="badge badge-danger">Not Completed</span>` +
            (item.activityRemarks ? `<div class="remark-line">${escapeHtml(item.activityRemarks)}</div>` : "");
        }

        let calBadge = `<span class="badge badge-neutral">Not Marked</span>`;
        if (item.calendarStatus === "completed") {
          calBadge = `<span class="badge badge-success">Completed</span>`;
        } else if (item.calendarStatus === "not_completed") {
          calBadge = `<span class="badge badge-danger">Not Completed</span>` +
            (item.calendarRemarks ? `<div class="remark-line">${escapeHtml(item.calendarRemarks)}</div>` : "");
        }

        let grievanceBadge = `<span class="badge badge-neutral">Not Marked</span>`;
        if (item.grievance.length > 0 || item.grievanceStatus === "yes") {
          grievanceBadge = `<span class="badge badge-warn">Yes</span>` +
            (item.grievance ? `<div class="small-text" style="margin-top:0.3rem;">${escapeHtml(item.grievance)}</div>` : "");
        } else if (item.grievanceStatus === "no") {
          grievanceBadge = `<span class="badge badge-success">No</span>`;
        }

        return `
        <tr data-college-name="${escapeHtml(item.name)}">
          <td class="col-client" style="font-weight:700;font-size:0.95rem;">${escapeHtml(item.name)}</td>
          <td>${actBadge}</td>
          <td>${calBadge}</td>
          <td>${grievanceBadge}</td>
        </tr>`;
      })
      .join("");

    container.innerHTML = `
      ${summaryHtml}
      <div class="detailed-view-toggle-bar" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
        <div style="display:inline-flex;align-items:center;gap:0.4rem;">
          <label style="font-size:0.84rem;font-weight:600;color:var(--muted);white-space:nowrap;">Filter College:</label>
          <select data-college-filter-select style="padding:0.35rem 0.65rem;font-size:0.86rem;border-radius:8px;border:1px solid var(--border);background:var(--surface);min-width:160px;cursor:pointer;">
            <option value="all">All Colleges (${items.length})</option>
          </select>
        </div>
        <button type="button" class="detailed-view-btn" data-toggle-details>
          <span>Detailed College Table</span>
          <span class="detail-arrow" data-detail-arrow>▼</span>
        </button>
      </div>
      <div class="table-wrap mt-md hidden" data-details-container>
        <table class="checklist-table">
          <thead>
            <tr>
              <th>College Name</th>
              <th>Activity</th>
              <th>Calendar</th>
              <th>Grievance</th>
            </tr>
          </thead>
          <tbody data-details-tbody>${rowsHtml}</tbody>
        </table>
      </div>`;

    const detailBtn = container.querySelector("[data-toggle-details]");
    const detailTable = container.querySelector("[data-details-container]");
    const detailArrow = container.querySelector("[data-detail-arrow]");
    const collegeSelect = container.querySelector("[data-college-filter-select]");
    const tableBody = container.querySelector("[data-details-tbody]");

    // Populate college filter dropdown
    if (collegeSelect) {
      const collegeOptions = [
        `<option value="all">All Colleges (${items.length})</option>`,
        ...items.map((i) => `<option value="${escapeHtml(i.name)}">${escapeHtml(i.name)}</option>`)
      ].join("");
      collegeSelect.innerHTML = collegeOptions;

      collegeSelect.addEventListener("change", () => {
        const selected = collegeSelect.value;
        const rows = tableBody ? tableBody.querySelectorAll("tr[data-college-name]") : [];
        rows.forEach((row) => {
          const colName = row.getAttribute("data-college-name");
          if (selected === "all" || colName === selected) {
            row.classList.remove("hidden");
          } else {
            row.classList.add("hidden");
          }
        });
      });
    }

    if (detailBtn && detailTable) {
      detailBtn.addEventListener("click", () => {
        const isHidden = detailTable.classList.contains("hidden");
        detailTable.classList.toggle("hidden", !isHidden);
        if (detailArrow) detailArrow.classList.toggle("open", isHidden);
      });
    }

    container.querySelectorAll("[data-toggle-incomplete]").forEach((toggleBtn) => {
      const type = toggleBtn.getAttribute("data-toggle-incomplete");
      const dropdown = container.querySelector(`[data-incomplete-popup="${type}"]`);
      const arrow = container.querySelector(`[data-arrow="${type}"]`);
      if (dropdown) {
        toggleBtn.addEventListener("click", () => {
          const isHidden = dropdown.classList.contains("hidden");
          dropdown.classList.toggle("hidden", !isHidden);
          if (arrow) arrow.classList.toggle("open", isHidden);
        });
      }
    });
  }

  function renderAdminCompletionDashboard() {
    const selectedDate = el.dashFilterDate.value || todayISO();
    const colleges = getAllColleges();
    const items = colleges.map((collegeName) => ({
      name: collegeName,
      ...getCollegeStatusForDate(collegeName, selectedDate)
    }));

    renderCollegeDashboardTable(el.adminCompletionDashboard, items);
  }

  function renderAdminStats() {
    const facList = faculties();
    const today = todayISO();
    const todayReports = state.reports.filter((r) => r.date === today);
    const incompleteCount = state.reports.filter(hasIncomplete).length;
    const grievanceCount = state.reports.filter(hasGrievance).length;

    const stats = [
      { label: "Total Faculties", value: facList.length },
      { label: "Submitted Today", value: todayReports.length },
      { label: "Reports With Incomplete Items", value: incompleteCount },
      { label: "Grievances Logged", value: grievanceCount }
    ];

    el.adminStats.innerHTML = stats
      .map(
        (s) => `
      <div class="stat-card">
        <div class="stat-label">${escapeHtml(s.label)}</div>
        <div class="stat-value">${s.value}</div>
      </div>`
      )
      .join("");
  }

  function renderFacultyFilterOptions() {
    const facList = faculties();
    const optionsHtml =
      `<option value="all">All Faculties</option>` +
      facList
        .map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.name)}</option>`)
        .join("");

    const selected = el.filterFaculty.value || "all";
    el.filterFaculty.innerHTML = optionsHtml;
    el.filterFaculty.value = facList.some((f) => f.id === selected) ? selected : "all";
  }

  function renderFacultyDirectory() {
    const facList = faculties();
    el.facultyCountPill.textContent = String(facList.length);

    if (facList.length === 0) {
      el.facultyDirectory.innerHTML = `<div class="empty-state">No faculties created yet.</div>`;
      return;
    }

    el.facultyDirectory.innerHTML = facList
      .map((f) => {
        const chipsHtml = f.clients.length
          ? f.clients
              .map(
                (clientName, idx) => `
              <span class="client-chip">
                <span>${escapeHtml(clientName)}</span>
                <button
                  type="button"
                  class="chip-remove"
                  title="Remove ${escapeHtml(clientName)}"
                  aria-label="Remove ${escapeHtml(clientName)}"
                  data-remove-client-idx="${idx}"
                  data-faculty-id="${escapeHtml(f.id)}"
                >&times;</button>
              </span>`
              )
              .join("")
          : `<span class="muted small-text">No clients assigned yet.</span>`;

        return `
      <div class="faculty-row">
        <div class="faculty-row-head">
          <div>
            <strong>${escapeHtml(f.name)}</strong>
            <div class="muted small-text">${escapeHtml(f.department)}</div>
            <div class="small-text mt-md">
              Login: <code>${escapeHtml(f.username)}</code> / <code>${escapeHtml(f.password)}</code>
            </div>
          </div>
          <button type="button" class="btn btn-danger-ghost btn-sm" data-delete-faculty="${escapeHtml(f.id)}">
            Delete
          </button>
        </div>

        <div>
          <div class="small-text muted">Assigned Clients:</div>
          <div class="client-chips">${chipsHtml}</div>
          <form class="admin-client-add" data-add-client-form="${escapeHtml(f.id)}">
            <input type="text" placeholder="Add client (e.g. XYZ)..." required />
            <button type="submit" class="btn btn-ghost btn-sm">+ Add Client</button>
          </form>
        </div>
      </div>`;
      })
      .join("");

    el.facultyDirectory.querySelectorAll("[data-remove-client-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const facId = btn.dataset.facultyId;
        const idx = Number(btn.dataset.removeClientIdx);
        const target = state.users.find((u) => u.id === facId);
        if (!target || idx < 0 || idx >= target.clients.length) return;
        const removedName = target.clients[idx];
        target.clients.splice(idx, 1);
        saveState(state);
        renderFacultyDirectory();
        renderAdminCompletionDashboard();
        showToast(`Removed client "${removedName}" from ${target.name}.`);

        sheetPost({ action: "updateFacultyClients", facultyId: target.id, clients: target.clients }).catch(
          (err) => showToast(`Sheet client sync failed: ${err.message}`)
        );
      });
    });

    el.facultyDirectory.querySelectorAll("[data-add-client-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const facId = form.dataset.addClientForm;
        const target = state.users.find((u) => u.id === facId);
        const input = form.querySelector("input");
        const name = input ? input.value.trim() : "";
        if (!target || !name) return;

        if (target.clients.some((c) => c.toLowerCase() === name.toLowerCase())) {
          showToast(`"${name}" is already assigned to ${target.name}.`);
          return;
        }

        target.clients.push(name);
        saveState(state);
        renderFacultyDirectory();
        renderAdminCompletionDashboard();
        showToast(`Added client "${name}" to ${target.name}.`);

        sheetPost({ action: "updateFacultyClients", facultyId: target.id, clients: target.clients }).catch(
          (err) => showToast(`Sheet client sync failed: ${err.message}`)
        );
      });
    });

    el.facultyDirectory.querySelectorAll("[data-delete-faculty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const facId = btn.dataset.deleteFaculty;
        const target = state.users.find((u) => u.id === facId);
        if (!target) return;
        if (!confirm(`Delete faculty "${target.name}" and their submitted reports?`)) return;
        state.users = state.users.filter((u) => u.id !== facId);
        state.reports = state.reports.filter((r) => r.facultyId !== facId);
        saveState(state);
        renderAdminView();
        showToast(`Deleted faculty "${target.name}".`);

        sheetPost({ action: "deleteFaculty", facultyId: facId }).catch((err) =>
          showToast(`Sheet delete sync failed: ${err.message}`)
        );
      });
    });
  }

  function renderReportClientRows(clients, statusKey, remarksKey) {
    return clients
      .map((c) => {
        if (statusKey === "activityYears") {
          let innerHtml = "";
          if (c.activityYears) {
            const yrItems = ACTIVITY_YEARS.map((y) => {
              const yr = c.activityYears[y.key] || { status: "", remarks: "" };
              const ok = yr.status === "completed";
              const notDone = yr.status === "not_completed";
              const label = ok ? "Completed" : notDone ? "Not Completed" : "Not Marked";
              const badgeClass = ok ? "badge-success" : notDone ? "badge-danger" : "badge-neutral";
              return `
                <div style="display:flex;justify-content:space-between;gap:0.4rem;align-items:center;margin-top:0.25rem;">
                  <span class="muted small-text">${escapeHtml(y.label)}:</span>
                  <span class="badge ${badgeClass}">${label}</span>
                </div>
                ${notDone && yr.remarks ? `<div class="remark-line" style="font-size:0.75rem;">${escapeHtml(yr.remarks)}</div>` : ""}`;
            }).join("");
            innerHtml = `<div style="margin-top:0.25rem;">${yrItems}</div>`;
          } else {
            const ok = c.status === "completed";
            innerHtml = `
              <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;">
                <span class="badge ${ok ? "badge-success" : "badge-danger"}">
                  ${ok ? "Completed" : "Not Completed"}
                </span>
              </div>
              ${!ok && c.remarks ? `<div class="remark-line">Remark: ${escapeHtml(c.remarks)}</div>` : ""}`;
          }

          return `
          <li>
            <strong style="font-size:0.88rem;">${escapeHtml(c.name)}</strong>
            ${innerHtml}
          </li>`;
        }

        const ok = c[statusKey] === "completed";
        const remark = c[remarksKey];
        return `
        <li>
          <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;">
            <span>${escapeHtml(c.name)}</span>
            <span class="badge ${ok ? "badge-success" : "badge-danger"}">
              ${ok ? "Completed" : "Not Completed"}
            </span>
          </div>
          ${!ok && remark ? `<div class="remark-line">Remark: ${escapeHtml(remark)}</div>` : ""}
        </li>`;
      })
      .join("");
  }

  function renderReportCard(report, showFacultyName) {
    const fac = state.users.find((u) => u.id === report.facultyId);
    const facTitle = fac ? `${fac.name} (${fac.department})` : (report.facultyId === "u-admin" ? "System Admin" : "Deleted Faculty");
    const incomplete = hasIncomplete(report);
    const grievanceFlag = hasGrievance(report);

    const activitiesHtml = renderReportClientRows(report.clients, "activityYears", "");
    const calendarHtml = renderReportClientRows(report.clients, "calendarStatus", "calendarRemarks");
    const grievanceItems = report.clients.filter((c) => (c.grievance || "").trim().length > 0);
    const grievancesHtml = grievanceItems.length
      ? `<ul class="mini-client-list">${grievanceItems
          .map(
            (c) => `
          <li>
            <strong>${escapeHtml(c.name)}:</strong> ${escapeHtml(c.grievance)}
          </li>`
          )
          .join("")}</ul>`
      : `<div class="grievance-box"><span class='muted'>No grievances mentioned.</span></div>`;

    const user = currentUser();
    const isAdmin = user && user.role === "admin";
    const editBtnHtml = isAdmin
      ? `<button type="button" class="btn btn-ghost btn-sm" data-edit-report-id="${escapeHtml(report.id)}" style="font-size:0.8rem;">✏️ Edit Submission</button>`
      : "";

    return `
      <article class="report-card">
        <div class="report-header">
          <div>
            ${showFacultyName ? `<strong>${escapeHtml(facTitle)}</strong> · ` : ""}
            <span>Date: <strong>${escapeHtml(report.date)}</strong></span>
            <div class="muted small-text">Updated ${escapeHtml(formatTimestamp(report.updatedAt))}</div>
          </div>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;">
            <span class="badge ${incomplete ? "badge-danger" : "badge-success"}">
              ${incomplete ? "Action / Remarks Logged" : "All Completed"}
            </span>
            ${grievanceFlag ? `<span class="badge badge-warn">Grievance Reported</span>` : ""}
            ${editBtnHtml}
          </div>
        </div>

        <div class="report-grid">
          <div>
            <div class="report-block-title">1. Client Activities</div>
            <ul class="mini-client-list">${activitiesHtml}</ul>
          </div>

          <div>
            <div class="report-block-title">2. Calendar</div>
            <ul class="mini-client-list">${calendarHtml}</ul>
          </div>

          <div>
            <div class="report-block-title">3. Grievances</div>
            ${grievancesHtml}
          </div>
        </div>
      </article>`;
  }

  function renderAdminReports() {
    const facFilter = el.filterFaculty.value;
    const dateFilter = el.filterDate.value;
    const statusFilter = el.filterStatus.value;

    const filtered = state.reports
      .filter((r) => (facFilter === "all" ? true : r.facultyId === facFilter))
      .filter((r) => (!dateFilter ? true : r.date === dateFilter))
      .filter((r) => {
        if (statusFilter === "incomplete") return hasIncomplete(r);
        if (statusFilter === "complete") return !hasIncomplete(r);
        if (statusFilter === "grievance") return hasGrievance(r);
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

    if (filtered.length === 0) {
      el.adminReportsList.innerHTML = `<div class="empty-state">No faculty submissions match the selected filters.</div>`;
      return;
    }

    el.adminReportsList.innerHTML = filtered.map((r) => renderReportCard(r, true)).join("");

    el.adminReportsList.querySelectorAll("[data-edit-report-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const reportId = btn.getAttribute("data-edit-report-id");
        openAdminEditModal(reportId);
      });
    });
  }

  function renderAdminMyHistory() {
    if (!el.adminMyHistoryList) return;
    const adminReports = state.reports
      .filter((r) => r.facultyId === "u-admin")
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

    if (adminReports.length === 0) {
      el.adminMyHistoryList.innerHTML = `<div class="empty-state">No submissions logged by Admin yet. Use the Log Tasks panel to log client updates.</div>`;
      return;
    }

    el.adminMyHistoryList.innerHTML = adminReports.map((r) => renderReportCard(r, false)).join("");
    el.adminMyHistoryList.querySelectorAll("[data-edit-report-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const reportId = btn.getAttribute("data-edit-report-id");
        openAdminEditModal(reportId);
      });
    });
  }

  // ---- ADMIN LOG TASKS ----
  if (el.adminReportDate) {
    el.adminReportDate.addEventListener("change", () => {
      loadAdminDraftForDate(el.adminReportDate.value || todayISO());
    });
  }

  function loadAdminDraftForDate(date) {
    if (!el.adminFormError) return;
    el.adminFormError.classList.add("hidden");
    const existing = state.reports.find((r) => r.facultyId === "u-admin" && r.date === date);
    const colleges = getAllColleges();

    adminDraftClients = colleges.map((name) => {
      const match = existing
        ? existing.clients.find((c) => c.name.toLowerCase() === name.toLowerCase())
        : null;

      const actYears = {
        y1: { status: "", remarks: "" },
        y2: { status: "", remarks: "" },
        y3: { status: "", remarks: "" }
      };

      if (match && match.activityYears) {
        ACTIVITY_YEARS.forEach((y) => {
          if (match.activityYears[y.key]) {
            actYears[y.key] = {
              status: match.activityYears[y.key].status || "",
              remarks: match.activityYears[y.key].remarks || ""
            };
          }
        });
      } else if (match && match.status) {
        ACTIVITY_YEARS.forEach((y) => {
          actYears[y.key] = { status: match.status, remarks: match.remarks || "" };
        });
      }

      return {
        name,
        activityYears: actYears,
        calendarStatus: match ? match.calendarStatus || "" : "",
        calendarRemarks: match ? match.calendarRemarks || "" : "",
        grievanceStatus: match ? (match.grievanceStatus || (match.grievance ? "yes" : "")) : "",
        grievance: match ? match.grievance || "" : ""
      };
    });

    renderAllAdminLogTables();
  }

  function renderAllAdminLogTables(invalidActivities = new Set(), invalidCalendar = new Set(), invalidGrievances = new Set()) {
    renderAdminActivityYearsTable(invalidActivities);
    renderAdminCalendarTable(invalidCalendar);
    renderAdminGrievanceTable(invalidGrievances);
  }

  function renderAdminActivityYearsTable(invalidActivities) {
    if (!el.adminClientActivitiesList) return;
    const rowsHtml = adminDraftClients
      .map((client, idx) => {
        const isInvalid = invalidActivities.has(idx);
        const yearBlocksHtml = ACTIVITY_YEARS.map((y) => {
          const yrData = client.activityYears[y.key] || { status: "", remarks: "" };
          const showRemarks = yrData.status === "not_completed";
          return `
            <div class="activity-year-box">
              <div class="activity-year-header">
                <span class="activity-year-label">${escapeHtml(y.label)}</span>
                <div class="status-group">
                  <label class="choice-card">
                    <input type="radio" name="adminActYear-${idx}-${y.key}" value="completed" ${
                      yrData.status === "completed" ? "checked" : ""
                    } />
                    <span>Completed</span>
                  </label>
                  <label class="choice-card">
                    <input type="radio" name="adminActYear-${idx}-${y.key}" value="not_completed" ${
                      yrData.status === "not_completed" ? "checked" : ""
                    } />
                    <span>Not Completed</span>
                  </label>
                  <label class="choice-card">
                    <input type="radio" name="adminActYear-${idx}-${y.key}" value="" ${
                      !yrData.status ? "checked" : ""
                    } />
                    <span class="muted">None / Skip</span>
                  </label>
                </div>
              </div>
              <div data-admin-act-remarks="${idx}-${y.key}" class="${showRemarks ? "" : "hidden"}" style="margin-top:0.35rem;">
                <input
                  id="admin-act-remark-${idx}-${y.key}"
                  type="text"
                  placeholder="Remarks for ${escapeHtml(client.name)} (${escapeHtml(y.label)}) *"
                  value="${escapeHtml(yrData.remarks || "")}"
                />
              </div>
            </div>`;
        }).join("");

        return `
        <tr class="${isInvalid ? "invalid" : ""}" data-admin-act-row="${idx}">
          <td class="col-client" style="vertical-align:top;padding-top:1rem;">
            <strong>${escapeHtml(client.name)}</strong>
          </td>
          <td>
            <div class="activity-years-stack">${yearBlocksHtml}</div>
          </td>
        </tr>`;
      })
      .join("");

    el.adminClientActivitiesList.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th style="width:160px;">Client</th>
            <th>Year-wise Activity Status (1st, 2nd &amp; 3rd Year)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    adminDraftClients.forEach((_c, idx) => {
      const row = el.adminClientActivitiesList.querySelector(`[data-admin-act-row="${idx}"]`);
      ACTIVITY_YEARS.forEach((y) => {
        const radios = el.adminClientActivitiesList.querySelectorAll(`input[name="adminActYear-${idx}-${y.key}"]`);
        const remarkWrap = el.adminClientActivitiesList.querySelector(`[data-admin-act-remarks="${idx}-${y.key}"]`);
        const remarkInput = el.adminClientActivitiesList.querySelector(`#admin-act-remark-${idx}-${y.key}`);

        radios.forEach((radio) => {
          radio.addEventListener("change", () => {
            adminDraftClients[idx].activityYears[y.key].status = radio.value;
            const notDone = radio.value === "not_completed";
            if (remarkWrap) remarkWrap.classList.toggle("hidden", !notDone);
            if (!notDone) {
              adminDraftClients[idx].activityYears[y.key].remarks = "";
              if (remarkInput) remarkInput.value = "";
            }
            if (row) row.classList.remove("invalid");
          });
        });

        if (remarkInput) {
          remarkInput.addEventListener("input", () => {
            adminDraftClients[idx].activityYears[y.key].remarks = remarkInput.value;
            if (remarkInput.value.trim() && row) row.classList.remove("invalid");
          });
        }
      });
    });
  }

  function renderAdminCalendarTable(invalidCalendar) {
    if (!el.adminCalendarTableList) return;
    const rowsHtml = adminDraftClients
      .map((client, idx) => {
        const showRemarks = client.calendarStatus === "not_completed";
        const isInvalid = invalidCalendar.has(idx);
        return `
        <tr class="${isInvalid ? "invalid" : ""}" data-admin-cal-row="${idx}">
          <td class="col-client">${escapeHtml(client.name)}</td>
          <td class="col-status">
            <div class="status-group">
              <label class="choice-card">
                <input type="radio" name="adminCalStatus-${idx}" value="completed" ${
                  client.calendarStatus === "completed" ? "checked" : ""
                } />
                <span>Completed</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="adminCalStatus-${idx}" value="not_completed" ${
                  client.calendarStatus === "not_completed" ? "checked" : ""
                } />
                <span>Not Completed</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="adminCalStatus-${idx}" value="" ${
                  !client.calendarStatus ? "checked" : ""
                } />
                <span class="muted">None / Skip</span>
              </label>
            </div>
          </td>
          <td>
            <div data-admin-cal-remarks="${idx}" class="${showRemarks ? "" : "hidden"}">
              <input
                id="admin-cal-remark-${idx}"
                type="text"
                placeholder="Calendar remarks for ${escapeHtml(client.name)} *"
                value="${escapeHtml(client.calendarRemarks)}"
              />
            </div>
            <span data-admin-cal-dash="${idx}" class="muted small-text ${showRemarks ? "hidden" : ""}">—</span>
          </td>
        </tr>`;
      })
      .join("");

    el.adminCalendarTableList.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Status</th>
            <th>Remarks (if Not Completed)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    adminDraftClients.forEach((_c, idx) => {
      const radios = el.adminCalendarTableList.querySelectorAll(`input[name="adminCalStatus-${idx}"]`);
      const remarkWrap = el.adminCalendarTableList.querySelector(`[data-admin-cal-remarks="${idx}"]`);
      const dash = el.adminCalendarTableList.querySelector(`[data-admin-cal-dash="${idx}"]`);
      const remarkInput = el.adminCalendarTableList.querySelector(`#admin-cal-remark-${idx}`);
      const row = el.adminCalendarTableList.querySelector(`[data-admin-cal-row="${idx}"]`);

      radios.forEach((radio) => {
        radio.addEventListener("change", () => {
          adminDraftClients[idx].calendarStatus = radio.value;
          const notDone = radio.value === "not_completed";
          if (remarkWrap) remarkWrap.classList.toggle("hidden", !notDone);
          if (dash) dash.classList.toggle("hidden", notDone);
          if (!notDone) {
            adminDraftClients[idx].calendarRemarks = "";
            if (remarkInput) remarkInput.value = "";
            if (row) row.classList.remove("invalid");
          }
        });
      });

      if (remarkInput) {
        remarkInput.addEventListener("input", () => {
          adminDraftClients[idx].calendarRemarks = remarkInput.value;
          if (remarkInput.value.trim() && row) row.classList.remove("invalid");
        });
      }
    });
  }

  function renderAdminGrievanceTable(invalidGrievances) {
    if (!el.adminGrievanceTableList) return;
    const rowsHtml = adminDraftClients
      .map((client, idx) => {
        const isYes = client.grievanceStatus === "yes";
        const isInvalid = invalidGrievances.has(idx);
        return `
        <tr class="${isInvalid ? "invalid" : ""}" data-admin-griev-row="${idx}">
          <td class="col-client">${escapeHtml(client.name)}</td>
          <td class="col-status">
            <div class="status-group">
              <label class="choice-card">
                <input type="radio" name="adminGrievStatus-${idx}" value="yes" ${
                  client.grievanceStatus === "yes" ? "checked" : ""
                } />
                <span>Yes</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="adminGrievStatus-${idx}" value="no" ${
                  client.grievanceStatus === "no" ? "checked" : ""
                } />
                <span>No</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="adminGrievStatus-${idx}" value="" ${
                  !client.grievanceStatus ? "checked" : ""
                } />
                <span class="muted">None / Skip</span>
              </label>
            </div>
          </td>
          <td>
            <div data-admin-griev-wrap="${idx}" class="${isYes ? "" : "hidden"}">
              <input
                id="admin-griev-input-${idx}"
                type="text"
                placeholder="Type grievance details for ${escapeHtml(client.name)} *"
                value="${escapeHtml(client.grievance)}"
              />
            </div>
            <span data-admin-griev-dash="${idx}" class="muted small-text ${isYes ? "hidden" : ""}">—</span>
          </td>
        </tr>`;
      })
      .join("");

    el.adminGrievanceTableList.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Grievance?</th>
            <th>Grievance Details (if Yes)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    adminDraftClients.forEach((_c, idx) => {
      const radios = el.adminGrievanceTableList.querySelectorAll(`input[name="adminGrievStatus-${idx}"]`);
      const wrap = el.adminGrievanceTableList.querySelector(`[data-admin-griev-wrap="${idx}"]`);
      const dash = el.adminGrievanceTableList.querySelector(`[data-admin-griev-dash="${idx}"]`);
      const input = el.adminGrievanceTableList.querySelector(`#admin-griev-input-${idx}`);
      const row = el.adminGrievanceTableList.querySelector(`[data-admin-griev-row="${idx}"]`);

      radios.forEach((radio) => {
        radio.addEventListener("change", () => {
          adminDraftClients[idx].grievanceStatus = radio.value;
          const isYes = radio.value === "yes";
          if (wrap) wrap.classList.toggle("hidden", !isYes);
          if (dash) dash.classList.toggle("hidden", isYes);
          if (!isYes) {
            adminDraftClients[idx].grievance = "";
            if (input) input.value = "";
            if (row) row.classList.remove("invalid");
          }
        });
      });

      if (input) {
        input.addEventListener("input", () => {
          adminDraftClients[idx].grievance = input.value;
          if (input.value.trim() && row) row.classList.remove("invalid");
        });
      }
    });
  }

  if (el.adminChecklistForm) {
    el.adminChecklistForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const user = currentUser();
      if (!user || user.role !== "admin") return;

      const date = el.adminReportDate.value || todayISO();
      const invalidActivities = new Set();
      const invalidCalendar = new Set();
      const invalidGrievances = new Set();
      const errors = [];

      const markedColleges = adminDraftClients.filter((c) => {
        const actSummary = computeActivitySummary(c.activityYears);
        return (
          !actSummary.isNotMarked ||
          Boolean(c.calendarStatus) ||
          Boolean(c.grievanceStatus) ||
          Boolean((c.grievance || "").trim())
        );
      });

      if (markedColleges.length === 0) {
        errors.push("Please mark at least one college before submitting.");
      }

      adminDraftClients.forEach((c, idx) => {
        ACTIVITY_YEARS.forEach((y) => {
          const yr = c.activityYears && c.activityYears[y.key];
          if (yr && yr.status === "not_completed" && !yr.remarks.trim()) {
            invalidActivities.add(idx);
            errors.push(`Add Activity remarks for "${c.name}" (${y.label}) because it is marked Not Completed.`);
          }
        });

        if (c.calendarStatus === "not_completed" && !c.calendarRemarks.trim()) {
          invalidCalendar.add(idx);
          errors.push(`Add Calendar remarks for "${c.name}" because it is marked Not Completed.`);
        }

        if (c.grievanceStatus === "yes" && !c.grievance.trim()) {
          invalidGrievances.add(idx);
          errors.push(`Add grievance details for "${c.name}" because Grievance is marked Yes.`);
        }
      });

      if (errors.length > 0) {
        renderAllAdminLogTables(invalidActivities, invalidCalendar, invalidGrievances);
        el.adminFormError.textContent = errors[0];
        el.adminFormError.classList.remove("hidden");
        return;
      }

      el.adminFormError.classList.add("hidden");

      const payload = {
        id: "r-admin-" + Date.now(),
        facultyId: "u-admin",
        date,
        clients: markedColleges.map((c) => {
          const actSummary = computeActivitySummary(c.activityYears);
          const firstIncompleteYear = ACTIVITY_YEARS.find(
            (y) => c.activityYears && c.activityYears[y.key] && c.activityYears[y.key].status === "not_completed"
          );
          const legacyRemark = firstIncompleteYear
            ? `${firstIncompleteYear.label}: ${c.activityYears[firstIncompleteYear.key].remarks.trim()}`
            : "";

          return {
            name: c.name,
            status: actSummary.status === "not_marked" ? "" : actSummary.status,
            remarks: legacyRemark,
            activityYears: {
              y1: {
                status: (c.activityYears && c.activityYears.y1 && c.activityYears.y1.status) || "",
                remarks: (c.activityYears && c.activityYears.y1 && c.activityYears.y1.remarks.trim()) || ""
              },
              y2: {
                status: (c.activityYears && c.activityYears.y2 && c.activityYears.y2.status) || "",
                remarks: (c.activityYears && c.activityYears.y2 && c.activityYears.y2.remarks.trim()) || ""
              },
              y3: {
                status: (c.activityYears && c.activityYears.y3 && c.activityYears.y3.status) || "",
                remarks: (c.activityYears && c.activityYears.y3 && c.activityYears.y3.remarks.trim()) || ""
              }
            },
            calendarStatus: c.calendarStatus || "",
            calendarRemarks: c.calendarStatus === "not_completed" ? c.calendarRemarks.trim() : "",
            grievanceStatus: c.grievanceStatus || (c.grievance.trim() ? "yes" : ""),
            grievance: c.grievanceStatus === "yes" ? c.grievance.trim() : ""
          };
        }),
        updatedAt: new Date().toISOString()
      };

      const existingIdx = state.reports.findIndex(
        (r) => r.facultyId === "u-admin" && r.date === date
      );
      if (existingIdx >= 0) {
        payload.id = state.reports[existingIdx].id;
        state.reports[existingIdx] = payload;
      } else {
        state.reports.push(payload);
      }

      saveState(state);
      renderAdminCompletionDashboard();
      renderAdminMyHistory();
      renderAdminReports();
      showToast(`Admin report for ${date} saved.`);

      sheetPost({
        action: "saveReport",
        report: payload,
        faculty: { name: user.name, department: user.department }
      })
        .then((res) => {
          if (!res.skipped) showToast(`Admin update synced to Google Sheet!`);
        })
        .catch((err) => showToast(`Sheet save error: ${err.message}`));
    });
  }

  // ---- ADMIN EDIT SUBMISSION MODAL ----
  function openAdminEditModal(reportId) {
    const report = state.reports.find((r) => r.id === reportId);
    if (!report) {
      showToast("Report not found.");
      return;
    }

    const fac = state.users.find((u) => u.id === report.facultyId);
    const facName = fac ? fac.name : (report.facultyId === "u-admin" ? "System Admin" : "Faculty");
    el.adminEditModalSubtitle.textContent = `Editing submission for ${facName} · Date: ${report.date}`;
    el.adminEditReportId.value = report.id;
    el.adminEditError.classList.add("hidden");

    editingReportDraft = JSON.parse(JSON.stringify(report.clients || []));

    renderAdminEditModalClients();
    el.adminEditModal.classList.remove("hidden");
  }

  function closeAdminEditModal() {
    el.adminEditModal.classList.add("hidden");
    editingReportDraft = null;
  }

  if (el.adminEditModalClose) {
    el.adminEditModalClose.addEventListener("click", closeAdminEditModal);
  }
  if (el.adminEditCancelBtn) {
    el.adminEditCancelBtn.addEventListener("click", closeAdminEditModal);
  }

  function renderAdminEditModalClients() {
    if (!editingReportDraft || !el.adminEditClientsContainer) return;

    el.adminEditClientsContainer.innerHTML = editingReportDraft
      .map((client, idx) => {
        const actYears = client.activityYears || {
          y1: { status: client.status || "", remarks: client.remarks || "" },
          y2: { status: client.status || "", remarks: client.remarks || "" },
          y3: { status: client.status || "", remarks: client.remarks || "" }
        };
        const grievStatus = client.grievanceStatus || (client.grievance ? "yes" : "no");

        const yearBlocksHtml = ACTIVITY_YEARS.map((y) => {
          const yr = actYears[y.key] || { status: "", remarks: "" };
          const showRemarks = yr.status === "not_completed";
          return `
            <div class="activity-year-box" style="margin-top:0.35rem;">
              <div class="activity-year-header">
                <span class="activity-year-label">${escapeHtml(y.label)}</span>
                <div class="status-group">
                  <label class="choice-card">
                    <input type="radio" name="modalAct-${idx}-${y.key}" value="completed" ${
                      yr.status === "completed" ? "checked" : ""
                    } />
                    <span>Completed</span>
                  </label>
                  <label class="choice-card">
                    <input type="radio" name="modalAct-${idx}-${y.key}" value="not_completed" ${
                      yr.status === "not_completed" ? "checked" : ""
                    } />
                    <span>Not Completed</span>
                  </label>
                  <label class="choice-card">
                    <input type="radio" name="modalAct-${idx}-${y.key}" value="" ${
                      !yr.status ? "checked" : ""
                    } />
                    <span class="muted">None</span>
                  </label>
                </div>
              </div>
              <div data-modal-act-rem-wrap="${idx}-${y.key}" class="${showRemarks ? "" : "hidden"}" style="margin-top:0.3rem;">
                <input
                  id="modal-act-rem-${idx}-${y.key}"
                  type="text"
                  placeholder="Activity remarks (${escapeHtml(y.label)}) *"
                  value="${escapeHtml(yr.remarks || "")}"
                />
              </div>
            </div>`;
        }).join("");

        const calNotDone = client.calendarStatus === "not_completed";
        const isGrievYes = grievStatus === "yes";

        return `
        <div class="card" style="padding:1rem;background:var(--surface-alt);border:1px solid var(--border);">
          <strong style="font-size:1.05rem;color:var(--primary);">${escapeHtml(client.name)}</strong>

          <div style="margin-top:0.6rem;">
            <span class="small-text muted"><strong>1. Activity Status:</strong></span>
            <div class="activity-years-stack" style="margin-top:0.3rem;">${yearBlocksHtml}</div>
          </div>

          <div style="margin-top:0.8rem;">
            <span class="small-text muted"><strong>2. Calendar Status:</strong></span>
            <div class="status-group mt-md" style="margin-top:0.3rem;">
              <label class="choice-card">
                <input type="radio" name="modalCal-${idx}" value="completed" ${
                  client.calendarStatus === "completed" ? "checked" : ""
                } />
                <span>Completed</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="modalCal-${idx}" value="not_completed" ${
                  client.calendarStatus === "not_completed" ? "checked" : ""
                } />
                <span>Not Completed</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="modalCal-${idx}" value="" ${
                  !client.calendarStatus ? "checked" : ""
                } />
                <span class="muted">None</span>
              </label>
            </div>
            <div data-modal-cal-rem-wrap="${idx}" class="${calNotDone ? "" : "hidden"}" style="margin-top:0.35rem;">
              <input
                id="modal-cal-rem-${idx}"
                type="text"
                placeholder="Calendar remarks *"
                value="${escapeHtml(client.calendarRemarks || "")}"
              />
            </div>
          </div>

          <div style="margin-top:0.8rem;">
            <span class="small-text muted"><strong>3. Grievance:</strong></span>
            <div class="status-group" style="margin-top:0.3rem;">
              <label class="choice-card">
                <input type="radio" name="modalGriev-${idx}" value="yes" ${
                  isGrievYes ? "checked" : ""
                } />
                <span>Yes</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="modalGriev-${idx}" value="no" ${
                  grievStatus === "no" ? "checked" : ""
                } />
                <span>No</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="modalGriev-${idx}" value="" ${
                  !grievStatus ? "checked" : ""
                } />
                <span class="muted">None</span>
              </label>
            </div>
            <div data-modal-griev-wrap="${idx}" class="${isGrievYes ? "" : "hidden"}" style="margin-top:0.35rem;">
              <input
                id="modal-griev-input-${idx}"
                type="text"
                placeholder="Grievance details *"
                value="${escapeHtml(client.grievance || "")}"
              />
            </div>
          </div>
        </div>`;
      })
      .join("");

    editingReportDraft.forEach((client, idx) => {
      if (!client.activityYears) {
        client.activityYears = {
          y1: { status: client.status || "", remarks: client.remarks || "" },
          y2: { status: client.status || "", remarks: client.remarks || "" },
          y3: { status: client.status || "", remarks: client.remarks || "" }
        };
      }

      ACTIVITY_YEARS.forEach((y) => {
        const radios = el.adminEditClientsContainer.querySelectorAll(`input[name="modalAct-${idx}-${y.key}"]`);
        const wrap = el.adminEditClientsContainer.querySelector(`[data-modal-act-rem-wrap="${idx}-${y.key}"]`);
        const input = el.adminEditClientsContainer.querySelector(`#modal-act-rem-${idx}-${y.key}`);

        radios.forEach((r) => {
          r.addEventListener("change", () => {
            client.activityYears[y.key].status = r.value;
            const notDone = r.value === "not_completed";
            if (wrap) wrap.classList.toggle("hidden", !notDone);
            if (!notDone) {
              client.activityYears[y.key].remarks = "";
              if (input) input.value = "";
            }
          });
        });

        if (input) {
          input.addEventListener("input", () => {
            client.activityYears[y.key].remarks = input.value;
          });
        }
      });

      const calRadios = el.adminEditClientsContainer.querySelectorAll(`input[name="modalCal-${idx}"]`);
      const calWrap = el.adminEditClientsContainer.querySelector(`[data-modal-cal-rem-wrap="${idx}"]`);
      const calInput = el.adminEditClientsContainer.querySelector(`#modal-cal-rem-${idx}`);
      calRadios.forEach((r) => {
        r.addEventListener("change", () => {
          client.calendarStatus = r.value;
          const notDone = r.value === "not_completed";
          if (calWrap) calWrap.classList.toggle("hidden", !notDone);
          if (!notDone) {
            client.calendarRemarks = "";
            if (calInput) calInput.value = "";
          }
        });
      });
      if (calInput) {
        calInput.addEventListener("input", () => {
          client.calendarRemarks = calInput.value;
        });
      }

      const grievRadios = el.adminEditClientsContainer.querySelectorAll(`input[name="modalGriev-${idx}"]`);
      const grievWrap = el.adminEditClientsContainer.querySelector(`[data-modal-griev-wrap="${idx}"]`);
      const grievInput = el.adminEditClientsContainer.querySelector(`#modal-griev-input-${idx}`);
      grievRadios.forEach((r) => {
        r.addEventListener("change", () => {
          client.grievanceStatus = r.value;
          const isYes = r.value === "yes";
          if (grievWrap) grievWrap.classList.toggle("hidden", !isYes);
          if (!isYes) {
            client.grievance = "";
            if (grievInput) grievInput.value = "";
          }
        });
      });
      if (grievInput) {
        grievInput.addEventListener("input", () => {
          client.grievance = grievInput.value;
        });
      }
    });
  }

  if (el.adminEditSubmissionForm) {
    el.adminEditSubmissionForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const reportId = el.adminEditReportId.value;
      const reportIdx = state.reports.findIndex((r) => r.id === reportId);
      if (reportIdx < 0 || !editingReportDraft) return;

      const targetReport = state.reports[reportIdx];
      const fac = state.users.find((u) => u.id === targetReport.facultyId);
      const errors = [];

      editingReportDraft.forEach((c) => {
        ACTIVITY_YEARS.forEach((y) => {
          const yr = c.activityYears && c.activityYears[y.key];
          if (yr && yr.status === "not_completed" && !yr.remarks.trim()) {
            errors.push(`Remarks required for ${c.name} (${y.label}).`);
          }
        });
        if (c.calendarStatus === "not_completed" && !c.calendarRemarks.trim()) {
          errors.push(`Calendar remarks required for ${c.name}.`);
        }
        if (c.grievanceStatus === "yes" && !c.grievance.trim()) {
          errors.push(`Grievance details required for ${c.name}.`);
        }
      });

      if (errors.length > 0) {
        el.adminEditError.textContent = errors[0];
        el.adminEditError.classList.remove("hidden");
        return;
      }

      targetReport.clients = editingReportDraft.map((c) => {
        const actSummary = computeActivitySummary(c.activityYears);
        const firstIncompleteYear = ACTIVITY_YEARS.find(
          (y) => c.activityYears && c.activityYears[y.key] && c.activityYears[y.key].status === "not_completed"
        );
        const legacyRemark = firstIncompleteYear
          ? `${firstIncompleteYear.label}: ${c.activityYears[firstIncompleteYear.key].remarks.trim()}`
          : "";

        return {
          name: c.name,
          status: actSummary.status === "not_marked" ? "" : actSummary.status,
          remarks: legacyRemark,
          activityYears: {
            y1: {
              status: (c.activityYears && c.activityYears.y1 && c.activityYears.y1.status) || "",
              remarks: (c.activityYears && c.activityYears.y1 && c.activityYears.y1.remarks.trim()) || ""
            },
            y2: {
              status: (c.activityYears && c.activityYears.y2 && c.activityYears.y2.status) || "",
              remarks: (c.activityYears && c.activityYears.y2 && c.activityYears.y2.remarks.trim()) || ""
            },
            y3: {
              status: (c.activityYears && c.activityYears.y3 && c.activityYears.y3.status) || "",
              remarks: (c.activityYears && c.activityYears.y3 && c.activityYears.y3.remarks.trim()) || ""
            }
          },
          calendarStatus: c.calendarStatus || "",
          calendarRemarks: c.calendarStatus === "not_completed" ? c.calendarRemarks.trim() : "",
          grievanceStatus: c.grievanceStatus || (c.grievance.trim() ? "yes" : ""),
          grievance: c.grievanceStatus === "yes" ? c.grievance.trim() : ""
        };
      });
      targetReport.updatedAt = new Date().toISOString();

      saveState(state);
      renderAdminReports();
      renderAdminCompletionDashboard();
      renderAdminMyHistory();
      closeAdminEditModal();
      showToast(`Updated submission for ${targetReport.date}.`);

      sheetPost({
        action: "saveReport",
        report: targetReport,
        faculty: { name: fac ? fac.name : "Admin", department: fac ? fac.department : "Administration" }
      })
        .then((res) => {
          if (!res.skipped) showToast(`Submission updates synced to Google Sheet!`);
        })
        .catch((err) => showToast(`Sheet update error: ${err.message}`));
    });
  }

  // ---- FACULTY VIEW ----
  el.reportDate.addEventListener("change", () => {
    const user = currentUser();
    if (user && user.role === "faculty") {
      loadFacultyDraftForDate(user, el.reportDate.value || todayISO());
    }
  });

  function loadFacultyDraftForDate(user, date) {
    el.facultyFormError.classList.add("hidden");
    const existing = state.reports.find((r) => r.facultyId === user.id && r.date === date);

    const assignedClients = Array.isArray(user.clients) ? user.clients : DEFAULT_CLIENTS;

    draftClients = assignedClients.map((name) => {
      const match = existing
        ? existing.clients.find((c) => c.name.toLowerCase() === name.toLowerCase())
        : null;

      const actYears = {
        y1: { status: "", remarks: "" },
        y2: { status: "", remarks: "" },
        y3: { status: "", remarks: "" }
      };

      if (match && match.activityYears) {
        ACTIVITY_YEARS.forEach((y) => {
          if (match.activityYears[y.key]) {
            actYears[y.key] = {
              status: match.activityYears[y.key].status || "",
              remarks: match.activityYears[y.key].remarks || ""
            };
          }
        });
      } else if (match && match.status) {
        // Fallback for legacy single status
        ACTIVITY_YEARS.forEach((y) => {
          actYears[y.key] = {
            status: match.status,
            remarks: match.remarks || ""
          };
        });
      }

      return {
        name,
        activityYears: actYears,
        calendarStatus: match ? match.calendarStatus || "" : "",
        calendarRemarks: match ? match.calendarRemarks || "" : "",
        grievanceStatus: match ? (match.grievanceStatus || (match.grievance ? "yes" : "")) : "",
        grievance: match ? match.grievance || "" : ""
      };
    });

    renderAllFacultyTables();
  }

  function renderAllFacultyTables(invalidActivities = new Set(), invalidCalendar = new Set(), invalidGrievances = new Set()) {
    renderActivityYearsTable(invalidActivities);
    renderStatusTable({
      container: el.calendarTableList,
      prefix: "calendar",
      statusKey: "calendarStatus",
      remarksKey: "calendarRemarks",
      invalidSet: invalidCalendar
    });
    renderGrievanceTable(invalidGrievances);
    renderFacultyCompletionDashboard();
  }

  function renderActivityYearsTable(invalidActivities = new Set()) {
    if (!el.clientActivitiesList) return;
    if (draftClients.length === 0) {
      el.clientActivitiesList.innerHTML = `<div class="empty-state">No clients assigned by Admin yet.</div>`;
      return;
    }

    const rowsHtml = draftClients
      .map((client, idx) => {
        const isInvalid = invalidActivities.has(idx);

        const yearBlocksHtml = ACTIVITY_YEARS.map((y) => {
          const yrData = client.activityYears[y.key] || { status: "", remarks: "" };
          const showRemarks = yrData.status === "not_completed";
          return `
            <div class="activity-year-box">
              <div class="activity-year-header">
                <span class="activity-year-label">${escapeHtml(y.label)}</span>
                <div class="status-group">
                  <label class="choice-card">
                    <input type="radio" name="actYearStatus-${idx}-${y.key}" value="completed" ${
                      yrData.status === "completed" ? "checked" : ""
                    } />
                    <span>Completed</span>
                  </label>
                  <label class="choice-card">
                    <input type="radio" name="actYearStatus-${idx}-${y.key}" value="not_completed" ${
                      yrData.status === "not_completed" ? "checked" : ""
                    } />
                    <span>Not Completed</span>
                  </label>
                  <label class="choice-card">
                    <input type="radio" name="actYearStatus-${idx}-${y.key}" value="" ${
                      !yrData.status ? "checked" : ""
                    } />
                    <span class="muted">None / Skip</span>
                  </label>
                </div>
              </div>
              <div data-act-year-remarks-wrap="${idx}-${y.key}" class="${showRemarks ? "" : "hidden"}" style="margin-top:0.35rem;">
                <input
                  id="act-year-remark-${idx}-${y.key}"
                  type="text"
                  placeholder="Remarks for ${escapeHtml(client.name)} (${escapeHtml(y.label)}) *"
                  value="${escapeHtml(yrData.remarks || "")}"
                />
              </div>
            </div>`;
        }).join("");

        return `
        <tr class="${isInvalid ? "invalid" : ""}" data-activity-row="${idx}">
          <td class="col-client" style="vertical-align:top;padding-top:1rem;">
            <strong>${escapeHtml(client.name)}</strong>
          </td>
          <td>
            <div class="activity-years-stack">
              ${yearBlocksHtml}
            </div>
          </td>
        </tr>`;
      })
      .join("");

    el.clientActivitiesList.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th style="width:160px;">Client</th>
            <th>Year-wise Activity Status (1st, 2nd &amp; 3rd Year)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    draftClients.forEach((_c, idx) => {
      const row = el.clientActivitiesList.querySelector(`[data-activity-row="${idx}"]`);
      ACTIVITY_YEARS.forEach((y) => {
        const radios = el.clientActivitiesList.querySelectorAll(`input[name="actYearStatus-${idx}-${y.key}"]`);
        const remarkWrap = el.clientActivitiesList.querySelector(`[data-act-year-remarks-wrap="${idx}-${y.key}"]`);
        const remarkInput = el.clientActivitiesList.querySelector(`#act-year-remark-${idx}-${y.key}`);

        radios.forEach((radio) => {
          radio.addEventListener("change", () => {
            draftClients[idx].activityYears[y.key].status = radio.value;
            const notDone = radio.value === "not_completed";
            if (remarkWrap) remarkWrap.classList.toggle("hidden", !notDone);
            if (!notDone) {
              draftClients[idx].activityYears[y.key].remarks = "";
              if (remarkInput) remarkInput.value = "";
            }
            if (row) row.classList.remove("invalid");
            renderFacultyCompletionDashboard();
          });
        });

        if (remarkInput) {
          remarkInput.addEventListener("input", () => {
            draftClients[idx].activityYears[y.key].remarks = remarkInput.value;
            if (remarkInput.value.trim() && row) {
              row.classList.remove("invalid");
            }
          });
        }
      });
    });
  }

  function renderFacultyCompletionDashboard() {
    const targetDate = el.reportDate.value || todayISO();
    const colleges = getAllColleges();
    const items = colleges.map((collegeName) => {
      const draft = draftClients.find((c) => c.name.toLowerCase() === collegeName.toLowerCase());
      if (draft) {
        const actSummary = computeActivitySummary(draft.activityYears);
        if (!actSummary.isNotMarked || draft.calendarStatus || draft.grievanceStatus || (draft.grievance || "").trim()) {
          return {
            name: collegeName,
            activityStatus: actSummary.status,
            activityYears: draft.activityYears,
            activityRemarks: "",
            calendarStatus: draft.calendarStatus || "not_marked",
            calendarRemarks: draft.calendarRemarks || "",
            grievanceStatus: draft.grievanceStatus || (draft.grievance ? "yes" : ""),
            grievance: (draft.grievance || "").trim()
          };
        }
      }
      return {
        name: collegeName,
        ...getCollegeStatusForDate(collegeName, targetDate)
      };
    });

    renderCollegeDashboardTable(el.facultyCompletionDashboard, items);
  }

  function renderStatusTable({ container, prefix, statusKey, remarksKey, invalidSet }) {
    if (draftClients.length === 0) {
      container.innerHTML = `<div class="empty-state">No clients assigned by Admin yet.</div>`;
      return;
    }

    const rowsHtml = draftClients
      .map((client, idx) => {
        const showRemarks = client[statusKey] === "not_completed";
        const isInvalid = invalidSet.has(idx);
        return `
        <tr class="${isInvalid ? "invalid" : ""}" data-${prefix}-row="${idx}">
          <td class="col-client">${escapeHtml(client.name)}</td>
          <td class="col-status">
            <div class="status-group">
              <label class="choice-card">
                <input type="radio" name="${prefix}Status-${idx}" value="completed" ${
                  client[statusKey] === "completed" ? "checked" : ""
                } />
                <span>Completed</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="${prefix}Status-${idx}" value="not_completed" ${
                  client[statusKey] === "not_completed" ? "checked" : ""
                } />
                <span>Not Completed</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="${prefix}Status-${idx}" value="" ${
                  !client[statusKey] ? "checked" : ""
                } />
                <span class="muted">None / Skip</span>
              </label>
            </div>
          </td>
          <td>
            <div data-${prefix}-remarks-wrap="${idx}" class="${showRemarks ? "" : "hidden"}">
              <input
                id="${prefix}-remark-${idx}"
                type="text"
                placeholder="Remarks required for ${escapeHtml(client.name)} *"
                value="${escapeHtml(client[remarksKey])}"
              />
            </div>
            <span data-${prefix}-dash="${idx}" class="muted small-text ${showRemarks ? "hidden" : ""}">—</span>
          </td>
        </tr>`;
      })
      .join("");

    container.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Status</th>
            <th>Remarks (if Not Completed)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    draftClients.forEach((_c, idx) => {
      const radios = container.querySelectorAll(`input[name="${prefix}Status-${idx}"]`);
      const remarkWrap = container.querySelector(`[data-${prefix}-remarks-wrap="${idx}"]`);
      const dash = container.querySelector(`[data-${prefix}-dash="${idx}"]`);
      const remarkInput = container.querySelector(`#${prefix}-remark-${idx}`);
      const row = container.querySelector(`[data-${prefix}-row="${idx}"]`);

      radios.forEach((radio) => {
        radio.addEventListener("change", () => {
          draftClients[idx][statusKey] = radio.value;
          const notDone = radio.value === "not_completed";
          remarkWrap.classList.toggle("hidden", !notDone);
          dash.classList.toggle("hidden", notDone);
          if (!notDone) {
            draftClients[idx][remarksKey] = "";
            remarkInput.value = "";
            row.classList.remove("invalid");
          }
          renderFacultyCompletionDashboard();
        });
      });

      remarkInput.addEventListener("input", () => {
        draftClients[idx][remarksKey] = remarkInput.value;
        if (remarkInput.value.trim()) {
          row.classList.remove("invalid");
        }
      });
    });
  }

  function renderGrievanceTable(invalidGrievances = new Set()) {
    if (!el.grievanceTableList) return;
    if (draftClients.length === 0) {
      el.grievanceTableList.innerHTML = `<div class="empty-state">No clients assigned by Admin yet.</div>`;
      return;
    }

    const rowsHtml = draftClients
      .map((client, idx) => {
        const isYes = client.grievanceStatus === "yes";
        const isInvalid = invalidGrievances.has(idx);
        return `
        <tr class="${isInvalid ? "invalid" : ""}" data-grievance-row="${idx}">
          <td class="col-client">${escapeHtml(client.name)}</td>
          <td class="col-status">
            <div class="status-group">
              <label class="choice-card">
                <input type="radio" name="grievanceStatus-${idx}" value="yes" ${
                  client.grievanceStatus === "yes" ? "checked" : ""
                } />
                <span>Yes</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="grievanceStatus-${idx}" value="no" ${
                  client.grievanceStatus === "no" ? "checked" : ""
                } />
                <span>No</span>
              </label>
              <label class="choice-card">
                <input type="radio" name="grievanceStatus-${idx}" value="" ${
                  !client.grievanceStatus ? "checked" : ""
                } />
                <span class="muted">None / Skip</span>
              </label>
            </div>
          </td>
          <td>
            <div data-grievance-wrap="${idx}" class="${isYes ? "" : "hidden"}">
              <input
                id="grievance-input-${idx}"
                type="text"
                placeholder="Type grievance details for ${escapeHtml(client.name)} *"
                value="${escapeHtml(client.grievance)}"
              />
            </div>
            <span data-grievance-dash="${idx}" class="muted small-text ${isYes ? "hidden" : ""}">—</span>
          </td>
        </tr>`;
      })
      .join("");

    el.grievanceTableList.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Grievance?</th>
            <th>Grievance Details (if Yes)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    draftClients.forEach((_c, idx) => {
      const radios = el.grievanceTableList.querySelectorAll(`input[name="grievanceStatus-${idx}"]`);
      const wrap = el.grievanceTableList.querySelector(`[data-grievance-wrap="${idx}"]`);
      const dash = el.grievanceTableList.querySelector(`[data-grievance-dash="${idx}"]`);
      const input = el.grievanceTableList.querySelector(`#grievance-input-${idx}`);
      const row = el.grievanceTableList.querySelector(`[data-grievance-row="${idx}"]`);

      radios.forEach((radio) => {
        radio.addEventListener("change", () => {
          draftClients[idx].grievanceStatus = radio.value;
          const isYes = radio.value === "yes";
          if (wrap) wrap.classList.toggle("hidden", !isYes);
          if (dash) dash.classList.toggle("hidden", isYes);
          if (!isYes) {
            draftClients[idx].grievance = "";
            if (input) input.value = "";
            if (row) row.classList.remove("invalid");
          }
          renderFacultyCompletionDashboard();
        });
      });

      if (input) {
        input.addEventListener("input", () => {
          draftClients[idx].grievance = input.value;
          if (input.value.trim() && row) {
            row.classList.remove("invalid");
          }
          renderFacultyCompletionDashboard();
        });
      }
    });
  }

  el.facultyChecklistForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const user = currentUser();
    if (!user || user.role !== "faculty") return;

    const date = el.reportDate.value || todayISO();
    const invalidActivities = new Set();
    const invalidCalendar = new Set();
    const invalidGrievances = new Set();
    const errors = [];

    // Find colleges where faculty actually selected a status or typed a grievance
    const markedColleges = draftClients.filter((c) => {
      const actSummary = computeActivitySummary(c.activityYears);
      return (
        !actSummary.isNotMarked ||
        Boolean(c.calendarStatus) ||
        Boolean(c.grievanceStatus) ||
        Boolean((c.grievance || "").trim())
      );
    });

    if (markedColleges.length === 0) {
      errors.push("Please mark at least one college before submitting.");
    }

    // Only validate remarks for colleges marked as not_completed or grievance marked yes
    draftClients.forEach((c, idx) => {
      ACTIVITY_YEARS.forEach((y) => {
        const yr = c.activityYears && c.activityYears[y.key];
        if (yr && yr.status === "not_completed" && !yr.remarks.trim()) {
          invalidActivities.add(idx);
          errors.push(`Add Activity remarks for "${c.name}" (${y.label}) because it is marked Not Completed.`);
        }
      });

      if (c.calendarStatus === "not_completed" && !c.calendarRemarks.trim()) {
        invalidCalendar.add(idx);
        errors.push(`Add Calendar remarks for "${c.name}" because it is marked Not Completed.`);
      }

      if (c.grievanceStatus === "yes" && !c.grievance.trim()) {
        invalidGrievances.add(idx);
        errors.push(`Add grievance details for "${c.name}" because Grievance is marked Yes.`);
      }
    });

    if (errors.length > 0) {
      renderAllFacultyTables(invalidActivities, invalidCalendar, invalidGrievances);
      el.facultyFormError.textContent = errors[0];
      el.facultyFormError.classList.remove("hidden");
      return;
    }

    el.facultyFormError.classList.add("hidden");

    const payload = {
      id: "r-" + Date.now(),
      facultyId: user.id,
      date,
      clients: markedColleges.map((c) => {
        const actSummary = computeActivitySummary(c.activityYears);
        const firstIncompleteYear = ACTIVITY_YEARS.find(
          (y) => c.activityYears && c.activityYears[y.key] && c.activityYears[y.key].status === "not_completed"
        );
        const legacyRemark = firstIncompleteYear
          ? `${firstIncompleteYear.label}: ${c.activityYears[firstIncompleteYear.key].remarks.trim()}`
          : "";

        return {
          name: c.name,
          status: actSummary.status === "not_marked" ? "" : actSummary.status,
          remarks: legacyRemark,
          activityYears: {
            y1: {
              status: (c.activityYears && c.activityYears.y1 && c.activityYears.y1.status) || "",
              remarks: (c.activityYears && c.activityYears.y1 && c.activityYears.y1.remarks.trim()) || ""
            },
            y2: {
              status: (c.activityYears && c.activityYears.y2 && c.activityYears.y2.status) || "",
              remarks: (c.activityYears && c.activityYears.y2 && c.activityYears.y2.remarks.trim()) || ""
            },
            y3: {
              status: (c.activityYears && c.activityYears.y3 && c.activityYears.y3.status) || "",
              remarks: (c.activityYears && c.activityYears.y3 && c.activityYears.y3.remarks.trim()) || ""
            }
          },
          calendarStatus: c.calendarStatus || "",
          calendarRemarks: c.calendarStatus === "not_completed" ? c.calendarRemarks.trim() : "",
          grievanceStatus: c.grievanceStatus || (c.grievance.trim() ? "yes" : ""),
          grievance: c.grievanceStatus === "yes" ? c.grievance.trim() : ""
        };
      }),
      updatedAt: new Date().toISOString()
    };

    const existingIdx = state.reports.findIndex(
      (r) => r.facultyId === user.id && r.date === date
    );
    if (existingIdx >= 0) {
      payload.id = state.reports[existingIdx].id;
      const prevClients = state.reports[existingIdx].clients || [];
      const mergedClients = [...payload.clients];
      prevClients.forEach((prev) => {
        if (!mergedClients.some((m) => m.name.toLowerCase() === prev.name.toLowerCase())) {
          mergedClients.push(prev);
        }
      });
      payload.clients = mergedClients;
      state.reports[existingIdx] = payload;
    } else {
      state.reports.push(payload);
    }

    saveState(state);
    renderFacultyHistory(user);
    renderFacultyCompletionDashboard();
    showToast(`Report for ${date} saved locally.`);

    sheetPost({
      action: "saveReport",
      report: payload,
      faculty: { name: user.name, department: user.department }
    })
      .then((res) => {
        if (!res.skipped) {
          showToast(`Report for ${date} stored in Google Sheet!`);
        }
      })
      .catch((err) => {
        showToast(`Google Sheet save failed: ${err.message}`);
      });
  });

  function renderFacultyHistory(user) {
    const mine = state.reports
      .filter((r) => r.facultyId === user.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

    if (mine.length === 0) {
      el.facultyHistoryList.innerHTML = `<div class="empty-state">No submissions yet. Complete the 3 tasks above and submit.</div>`;
      return;
    }

    el.facultyHistoryList.innerHTML = mine.map((r) => renderReportCard(r, false)).join("");
  }

  // ==========================================
  // TRAINING DETAILS (ONLINE & OFFLINE)
  // ==========================================
  let adminActiveTrainingMode = "online"; // "online" | "offline"
  let facActiveTrainingMode = "online";   // "online" | "offline"

  function ensureTrainingArray() {
    if (!Array.isArray(state.trainingDetails)) {
      state.trainingDetails = [];
    }
    // Backward compatibility: ensure each entry has trainingType
    state.trainingDetails.forEach((t) => {
      if (!t.trainingType) t.trainingType = "online";
      if (t.startDate === undefined) t.startDate = "";
      if (t.endDate === undefined) t.endDate = "";
    });
  }

  function updateTrainingTabUI({ isAdmin = false }) {
    ensureTrainingArray();
    const mode = isAdmin ? adminActiveTrainingMode : facActiveTrainingMode;

    const onlineCount = state.trainingDetails.filter((t) => (t.trainingType || "online") === "online").length;
    const offlineCount = state.trainingDetails.filter((t) => t.trainingType === "offline").length;

    if (isAdmin) {
      if (el.adminCountOnlinePill) el.adminCountOnlinePill.textContent = onlineCount;
      if (el.adminCountOfflinePill) el.adminCountOfflinePill.textContent = offlineCount;
      if (el.adminTrainingModeBtns) {
        el.adminTrainingModeBtns.forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-admin-training-mode") === mode);
        });
      }
      if (el.adminTrainingFormHeading) {
        el.adminTrainingFormHeading.textContent = mode === "offline" ? "Add Offline Training Row" : "Add Online Training Row";
      }
      if (el.adminTrainingFormSub) {
        el.adminTrainingFormSub.textContent = mode === "offline"
          ? "Duration, Start Date, End Date, Time, College Name, Year, Training, Strength"
          : "Duration, Time, College Name, Year, Training, Strength";
      }
      if (el.adminTrainingTableHeading) {
        el.adminTrainingTableHeading.textContent = mode === "offline" ? "Offline Training Directory" : "Online Training Directory";
      }
      if (el.adminTrStartDateWrap) el.adminTrStartDateWrap.classList.toggle("hidden", mode !== "offline");
      if (el.adminTrEndDateWrap) el.adminTrEndDateWrap.classList.toggle("hidden", mode !== "offline");
      if (el.trStartDate) el.trStartDate.required = mode === "offline";
      if (el.trEndDate) el.trEndDate.required = mode === "offline";
    } else {
      if (el.facCountOnlinePill) el.facCountOnlinePill.textContent = onlineCount;
      if (el.facCountOfflinePill) el.facCountOfflinePill.textContent = offlineCount;
      if (el.facTrainingModeBtns) {
        el.facTrainingModeBtns.forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-fac-training-mode") === mode);
        });
      }
      if (el.facTrainingFormHeading) {
        el.facTrainingFormHeading.textContent = mode === "offline" ? "Add Offline Training Entry" : "Add Online Training Entry";
      }
      if (el.facTrainingFormSub) {
        el.facTrainingFormSub.textContent = mode === "offline"
          ? "Duration, Start Date, End Date, Time, College Name, Year, Training, Strength"
          : "Duration, Time, College Name, Year, Training, Strength";
      }
      if (el.facTrainingTableHeading) {
        el.facTrainingTableHeading.textContent = mode === "offline" ? "Offline Training Directory" : "Online Training Directory";
      }
      if (el.facTrStartDateWrap) el.facTrStartDateWrap.classList.toggle("hidden", mode !== "offline");
      if (el.facTrEndDateWrap) el.facTrEndDateWrap.classList.toggle("hidden", mode !== "offline");
      if (el.facTrStartDate) el.facTrStartDate.required = mode === "offline";
      if (el.facTrEndDate) el.facTrEndDate.required = mode === "offline";
    }
  }

  function renderTrainingTable({ isAdmin = false } = {}) {
    ensureTrainingArray();
    const mode = isAdmin ? adminActiveTrainingMode : facActiveTrainingMode;
    updateTrainingTabUI({ isAdmin });

    const container = isAdmin ? el.adminTrainingTableContainer : el.facTrainingTableContainer;
    const countPill = isAdmin ? el.adminTrainingCount : el.facTrainingCount;
    const searchInput = isAdmin ? el.adminTrainingSearch : el.facTrainingSearch;
    if (!container) return;

    const query = searchInput ? (searchInput.value || "").trim().toLowerCase() : "";
    const list = state.trainingDetails
      .filter((item) => (item.trainingType || "online") === mode)
      .filter((item) => {
        if (!query) return true;
        const combined = `${item.collegeName} ${item.training} ${item.year} ${item.duration} ${item.startDate || ""} ${item.endDate || ""} ${item.time} ${item.strength}`.toLowerCase();
        return combined.includes(query);
      });

    if (countPill) {
      countPill.textContent = `${list.length} ${list.length === 1 ? "Entry" : "Entries"}`;
    }

    if (list.length === 0) {
      container.innerHTML = `<div class="empty-state">${
        query
          ? "No training records match your search."
          : `No ${mode === "offline" ? "offline" : "online"} training details recorded yet. Add one using the form above or import from Excel.`
      }</div>`;
      return;
    }

    const isOffline = mode === "offline";

    const rowsHtml = list
      .map((item, idx) => `
        <tr data-training-row="${escapeHtml(item.id)}">
          <td style="width:40px;color:var(--muted);">${idx + 1}</td>
          <td>
            <div data-view-field="${escapeHtml(item.id)}-duration" style="font-weight:600;">${escapeHtml(item.duration)}</div>
            <input type="text" class="hidden" data-edit-field="${escapeHtml(item.id)}-duration" value="${escapeHtml(item.duration)}" style="padding:0.25rem 0.4rem;font-size:0.85rem;" />
          </td>
          ${
            isOffline
              ? `<td>
                  <div data-view-field="${escapeHtml(item.id)}-startdate" style="font-size:0.88rem;white-space:nowrap;">${escapeHtml(item.startDate || "—")}</div>
                  <input type="date" class="hidden" data-edit-field="${escapeHtml(item.id)}-startdate" value="${escapeHtml(item.startDate || "")}" style="padding:0.2rem 0.35rem;font-size:0.85rem;" />
                </td>
                <td>
                  <div data-view-field="${escapeHtml(item.id)}-enddate" style="font-size:0.88rem;white-space:nowrap;">${escapeHtml(item.endDate || "—")}</div>
                  <input type="date" class="hidden" data-edit-field="${escapeHtml(item.id)}-enddate" value="${escapeHtml(item.endDate || "")}" style="padding:0.2rem 0.35rem;font-size:0.85rem;" />
                </td>`
              : ""
          }
          <td>
            <div data-view-field="${escapeHtml(item.id)}-time">${escapeHtml(item.time)}</div>
            <input type="text" class="hidden" data-edit-field="${escapeHtml(item.id)}-time" value="${escapeHtml(item.time)}" style="padding:0.25rem 0.4rem;font-size:0.85rem;" />
          </td>
          <td>
            <div data-view-field="${escapeHtml(item.id)}-college" style="font-weight:700;color:var(--primary);">${escapeHtml(item.collegeName)}</div>
            <input type="text" class="hidden" data-edit-field="${escapeHtml(item.id)}-college" value="${escapeHtml(item.collegeName)}" style="padding:0.25rem 0.4rem;font-size:0.85rem;" />
          </td>
          <td>
            <div data-view-field="${escapeHtml(item.id)}-year"><span class="badge badge-neutral">${escapeHtml(item.year)}</span></div>
            <input type="text" class="hidden" data-edit-field="${escapeHtml(item.id)}-year" value="${escapeHtml(item.year)}" style="padding:0.25rem 0.4rem;font-size:0.85rem;" />
          </td>
          <td>
            <div data-view-field="${escapeHtml(item.id)}-training" style="font-weight:600;">${escapeHtml(item.training)}</div>
            <input type="text" class="hidden" data-edit-field="${escapeHtml(item.id)}-training" value="${escapeHtml(item.training)}" style="padding:0.25rem 0.4rem;font-size:0.85rem;" />
          </td>
          <td>
            <div data-view-field="${escapeHtml(item.id)}-strength"><span class="badge badge-success">${escapeHtml(item.strength)}</span></div>
            <input type="text" class="hidden" data-edit-field="${escapeHtml(item.id)}-strength" value="${escapeHtml(item.strength)}" style="padding:0.25rem 0.4rem;font-size:0.85rem;" />
          </td>
          <td style="width:140px;text-align:right;">
            <div data-view-actions="${escapeHtml(item.id)}" style="display:inline-flex;gap:0.35rem;">
              <button type="button" class="btn btn-ghost btn-sm" data-training-edit="${escapeHtml(item.id)}">Edit</button>
              <button type="button" class="btn btn-danger-ghost btn-sm" data-training-delete="${escapeHtml(item.id)}">Delete</button>
            </div>
            <div data-edit-actions="${escapeHtml(item.id)}" class="hidden" style="display:inline-flex;gap:0.35rem;">
              <button type="button" class="btn btn-primary btn-sm" data-training-save="${escapeHtml(item.id)}">Save</button>
              <button type="button" class="btn btn-ghost btn-sm" data-training-cancel="${escapeHtml(item.id)}">Cancel</button>
            </div>
          </td>
        </tr>`)
      .join("");

    container.innerHTML = `
      <table class="checklist-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Duration</th>
            ${isOffline ? `<th>Start Date</th><th>End Date</th>` : ""}
            <th>Time</th>
            <th>College Name</th>
            <th>Year</th>
            <th>Training</th>
            <th>Strength</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;

    // Hook inline Edit, Save, Cancel, Delete
    container.querySelectorAll("[data-training-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-training-edit");
        toggleTrainingInlineEdit(container, id, true, isOffline);
      });
    });

    container.querySelectorAll("[data-training-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-training-cancel");
        toggleTrainingInlineEdit(container, id, false, isOffline);
      });
    });

    container.querySelectorAll("[data-training-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-training-save");
        saveTrainingInlineEdit(container, id, isAdmin, isOffline);
      });
    });

    container.querySelectorAll("[data-training-delete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-training-delete");
        deleteTrainingRow(id, isAdmin);
      });
    });
  }

  function toggleTrainingInlineEdit(container, id, isEditing, isOffline) {
    const fields = ["duration", "time", "college", "year", "training", "strength"];
    if (isOffline) {
      fields.push("startdate", "enddate");
    }
    fields.forEach((f) => {
      const viewEl = container.querySelector(`[data-view-field="${id}-${f}"]`);
      const editEl = container.querySelector(`[data-edit-field="${id}-${f}"]`);
      if (viewEl && editEl) {
        viewEl.classList.toggle("hidden", isEditing);
        editEl.classList.toggle("hidden", !isEditing);
      }
    });

    const viewActions = container.querySelector(`[data-view-actions="${id}"]`);
    const editActions = container.querySelector(`[data-edit-actions="${id}"]`);
    if (viewActions && editActions) {
      viewActions.classList.toggle("hidden", isEditing);
      editActions.classList.toggle("hidden", !isEditing);
    }
  }

  function saveTrainingInlineEdit(container, id, isAdmin, isOffline) {
    const item = state.trainingDetails.find((t) => t.id === id);
    if (!item) return;

    const durInput = container.querySelector(`[data-edit-field="${id}-duration"]`);
    const timeInput = container.querySelector(`[data-edit-field="${id}-time"]`);
    const colInput = container.querySelector(`[data-edit-field="${id}-college"]`);
    const yearInput = container.querySelector(`[data-edit-field="${id}-year"]`);
    const trInput = container.querySelector(`[data-edit-field="${id}-training"]`);
    const strInput = container.querySelector(`[data-edit-field="${id}-strength"]`);
    const sDateInput = container.querySelector(`[data-edit-field="${id}-startdate"]`);
    const eDateInput = container.querySelector(`[data-edit-field="${id}-enddate"]`);

    if (durInput) item.duration = durInput.value.trim();
    if (timeInput) item.time = timeInput.value.trim();
    if (colInput) item.collegeName = colInput.value.trim();
    if (yearInput) item.year = yearInput.value.trim();
    if (trInput) item.training = trInput.value.trim();
    if (strInput) item.strength = strInput.value.trim();
    if (isOffline) {
      if (sDateInput) item.startDate = sDateInput.value.trim();
      if (eDateInput) item.endDate = eDateInput.value.trim();
    }

    saveState(state);
    renderTrainingTable({ isAdmin });
    showToast(`Updated training for "${item.collegeName}".`);

    sheetPost({ action: "saveTrainingRow", trainingRow: item })
      .then((res) => {
        if (!res.skipped) showToast(`Synced training update to Sheet!`);
      })
      .catch((err) => showToast(`Sheet save error: ${err.message}`));
  }

  function deleteTrainingRow(id, isAdmin) {
    const item = state.trainingDetails.find((t) => t.id === id);
    if (!item) return;
    if (!confirm(`Delete training entry for "${item.collegeName}" (${item.training})?`)) return;

    state.trainingDetails = state.trainingDetails.filter((t) => t.id !== id);
    saveState(state);
    renderTrainingTable({ isAdmin });
    showToast(`Deleted training entry.`);

    sheetPost({ action: "deleteTrainingRow", id })
      .then((res) => {
        if (!res.skipped) showToast(`Deleted from Google Sheet.`);
      })
      .catch((err) => showToast(`Sheet delete error: ${err.message}`));
  }

  function addTrainingManual(payload, isAdmin) {
    ensureTrainingArray();
    const newRow = {
      id: "tr-" + Date.now(),
      trainingType: payload.trainingType || "online",
      duration: payload.duration,
      startDate: payload.startDate || "",
      endDate: payload.endDate || "",
      time: payload.time,
      collegeName: payload.collegeName,
      year: payload.year,
      training: payload.training,
      strength: payload.strength,
      createdAt: todayISO()
    };
    state.trainingDetails.unshift(newRow);
    saveState(state);
    renderTrainingTable({ isAdmin });
    showToast(`Added ${newRow.trainingType} training for "${newRow.collegeName}".`);

    sheetPost({ action: "saveTrainingRow", trainingRow: newRow })
      .then((res) => {
        if (!res.skipped) showToast(`Saved to Google Sheet!`);
      })
      .catch((err) => showToast(`Sheet sync error: ${err.message}`));
  }

  // Hook tab switching for Admin
  if (el.adminTrainingModeBtns) {
    el.adminTrainingModeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-admin-training-mode");
        if (mode && mode !== adminActiveTrainingMode) {
          adminActiveTrainingMode = mode;
          renderTrainingTable({ isAdmin: true });
        }
      });
    });
  }

  // Hook tab switching for Faculty
  if (el.facTrainingModeBtns) {
    el.facTrainingModeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-fac-training-mode");
        if (mode && mode !== facActiveTrainingMode) {
          facActiveTrainingMode = mode;
          renderTrainingTable({ isAdmin: false });
        }
      });
    });
  }

  // Hook manual form submissions
  if (el.adminAddTrainingForm) {
    el.adminAddTrainingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const mode = adminActiveTrainingMode;
      addTrainingManual({
        trainingType: mode,
        duration: el.trDuration.value.trim(),
        startDate: mode === "offline" && el.trStartDate ? el.trStartDate.value.trim() : "",
        endDate: mode === "offline" && el.trEndDate ? el.trEndDate.value.trim() : "",
        time: el.trTime.value.trim(),
        collegeName: el.trCollege.value.trim(),
        year: el.trYear.value.trim(),
        training: el.trTraining.value.trim(),
        strength: el.trStrength.value.trim()
      }, true);
      el.adminAddTrainingForm.reset();
      updateTrainingTabUI({ isAdmin: true });
    });
  }

  if (el.facAddTrainingForm) {
    el.facAddTrainingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const mode = facActiveTrainingMode;
      addTrainingManual({
        trainingType: mode,
        duration: el.facTrDuration.value.trim(),
        startDate: mode === "offline" && el.facTrStartDate ? el.facTrStartDate.value.trim() : "",
        endDate: mode === "offline" && el.facTrEndDate ? el.facTrEndDate.value.trim() : "",
        time: el.facTrTime.value.trim(),
        collegeName: el.facTrCollege.value.trim(),
        year: el.facTrYear.value.trim(),
        training: el.facTrTraining.value.trim(),
        strength: el.facTrStrength.value.trim()
      }, false);
      el.facAddTrainingForm.reset();
      updateTrainingTabUI({ isAdmin: false });
    });
  }

  // Hook search bars
  if (el.adminTrainingSearch) {
    el.adminTrainingSearch.addEventListener("input", () => renderTrainingTable({ isAdmin: true }));
  }
  if (el.facTrainingSearch) {
    el.facTrainingSearch.addEventListener("input", () => renderTrainingTable({ isAdmin: false }));
  }

  // Excel Export
  function exportTrainingToExcel(forMode = null) {
    ensureTrainingArray();
    if (!window.XLSX) {
      showToast("Excel library not loaded.");
      return;
    }

    const mode = forMode || adminActiveTrainingMode || "online";
    const userRole = currentUser() ? currentUser().role : "admin";
    const activeMode = userRole === "faculty" ? facActiveTrainingMode : adminActiveTrainingMode;
    const exportMode = forMode || activeMode;

    const workbook = XLSX.utils.book_new();

    // Export Online Sheet
    const onlineData = state.trainingDetails
      .filter((t) => (t.trainingType || "online") === "online")
      .map((t) => ({
        Duration: t.duration,
        Time: t.time,
        "College Name": t.collegeName,
        Year: t.year,
        Training: t.training,
        Strength: t.strength
      }));
    const wsOnline = XLSX.utils.json_to_sheet(onlineData);
    XLSX.utils.book_append_sheet(workbook, wsOnline, "Online Training");

    // Export Offline Sheet
    const offlineData = state.trainingDetails
      .filter((t) => t.trainingType === "offline")
      .map((t) => ({
        Duration: t.duration,
        "Start Date": t.startDate || "",
        "End Date": t.endDate || "",
        Time: t.time,
        "College Name": t.collegeName,
        Year: t.year,
        Training: t.training,
        Strength: t.strength
      }));
    const wsOffline = XLSX.utils.json_to_sheet(offlineData);
    XLSX.utils.book_append_sheet(workbook, wsOffline, "Offline Training");

    XLSX.writeFile(workbook, `Training_Details_${todayISO()}.xlsx`);
    showToast("Downloaded Training_Details.xlsx with Online & Offline tabs!");
  }

  function downloadSampleTemplate() {
    if (!window.XLSX) {
      showToast("Excel library not loaded.");
      return;
    }
    const workbook = XLSX.utils.book_new();

    const sampleOnline = [
      {
        Duration: "3 Days",
        Time: "09:30 AM - 04:30 PM",
        "College Name": "NPR",
        Year: "3rd Year",
        Training: "Full Stack Web Development",
        Strength: "120"
      },
      {
        Duration: "5 Days",
        Time: "10:00 AM - 04:00 PM",
        "College Name": "AVS",
        Year: "2nd Year",
        Training: "Python & Machine Learning",
        Strength: "95"
      }
    ];
    const wsOnline = XLSX.utils.json_to_sheet(sampleOnline);
    XLSX.utils.book_append_sheet(workbook, wsOnline, "Online Training");

    const sampleOffline = [
      {
        Duration: "4 Days",
        "Start Date": todayISO(),
        "End Date": todayISO(),
        Time: "09:30 AM - 04:30 PM",
        "College Name": "IFET",
        Year: "3rd Year",
        Training: "Embedded Systems & IoT",
        Strength: "80"
      },
      {
        Duration: "2 Days",
        "Start Date": todayISO(),
        "End Date": todayISO(),
        Time: "10:00 AM - 03:00 PM",
        "College Name": "SINCET",
        Year: "1st Year",
        Training: "Aptitude & Soft Skills",
        Strength: "140"
      }
    ];
    const wsOffline = XLSX.utils.json_to_sheet(sampleOffline);
    XLSX.utils.book_append_sheet(workbook, wsOffline, "Offline Training");

    XLSX.writeFile(workbook, "Training_Template_Sample.xlsx");
    showToast("Downloaded Training_Template_Sample.xlsx!");
  }

  if (el.adminTrainingExportBtn) el.adminTrainingExportBtn.addEventListener("click", () => exportTrainingToExcel());
  if (el.facTrainingExportBtn) el.facTrainingExportBtn.addEventListener("click", () => exportTrainingToExcel());
  if (el.adminTrainingSampleBtn) el.adminTrainingSampleBtn.addEventListener("click", downloadSampleTemplate);
  if (el.facTrainingSampleBtn) el.facTrainingSampleBtn.addEventListener("click", downloadSampleTemplate);

  // Excel Import
  function handleExcelImport(file, isAdmin) {
    if (!file) return;
    if (!window.XLSX) {
      showToast("Excel library not ready. Check internet connection.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });

        ensureTrainingArray();
        let addedCount = 0;
        const newRows = [];

        workbook.SheetNames.forEach((sheetName) => {
          const lowerName = sheetName.toLowerCase();
          const sheetMode = lowerName.includes("offline") ? "offline" : lowerName.includes("online") ? "online" : (isAdmin ? adminActiveTrainingMode : facActiveTrainingMode);
          const worksheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

          if (!Array.isArray(rows)) return;

          rows.forEach((row, i) => {
            const duration = row["Duration"] || row["duration"] || "";
            const time = row["Time"] || row["time"] || "";
            const collegeName = row["College Name"] || row["College"] || row["collegeName"] || row["college"] || "";
            const year = row["Year"] || row["year"] || "";
            const training = row["Training"] || row["training"] || "";
            const strength = row["Strength"] || row["strength"] || "";
            const typeCol = row["Type"] || row["Training Type"] || row["type"] || row["trainingType"] || "";
            const startDate = row["Start Date"] || row["StartDate"] || row["start_date"] || row["startDate"] || "";
            const endDate = row["End Date"] || row["EndDate"] || row["end_date"] || row["endDate"] || "";

            let resolvedType = sheetMode;
            if (String(typeCol).toLowerCase().includes("offline")) resolvedType = "offline";
            else if (String(typeCol).toLowerCase().includes("online")) resolvedType = "online";
            else if (startDate || endDate) resolvedType = "offline";

            if (collegeName || training) {
              const entry = {
                id: "tr-import-" + Date.now() + "-" + i + "-" + Math.random().toString(36).substr(2, 3),
                trainingType: resolvedType,
                duration: String(duration).trim(),
                startDate: String(startDate).trim(),
                endDate: String(endDate).trim(),
                time: String(time).trim(),
                collegeName: String(collegeName).trim(),
                year: String(year).trim(),
                training: String(training).trim(),
                strength: String(strength).trim(),
                createdAt: todayISO()
              };
              newRows.push(entry);
              state.trainingDetails.push(entry);
              addedCount++;
            }
          });
        });

        if (addedCount > 0) {
          saveState(state);
          renderTrainingTable({ isAdmin });
          showToast(`Successfully imported ${addedCount} training records!`);

          sheetPost({ action: "bulkSaveTrainingRows", rows: newRows })
            .then((res) => {
              if (!res.skipped) showToast(`Synced imported records to Google Sheet!`);
            })
            .catch((err) => showToast(`Sheet bulk sync error: ${err.message}`));
        } else {
          showToast("No valid rows found. Ensure columns match the template.");
        }
      } catch (err) {
        showToast("Excel read error: " + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  if (el.adminTrainingFileInput) {
    el.adminTrainingFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      handleExcelImport(file, true);
      e.target.value = "";
    });
  }

  if (el.facTrainingFileInput) {
    el.facTrainingFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      handleExcelImport(file, false);
      e.target.value = "";
    });
  }

  // Initialize
  renderApp();
  syncFromSheet({ quiet: true });
})();
