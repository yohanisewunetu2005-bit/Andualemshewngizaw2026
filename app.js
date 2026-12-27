/* ==========================================================================
   Main Application Controller – All 15 Modules, RBAC Security & Live Offline Sync
   Military Hospital – Trauma Preparedness Unit (TPU)
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

(function () {
  const state = {
    user: null,
    activePage: "dashboard",
    sidebarOpen: false,
    data: {},
    settings: TPU_CONFIG.DEFAULT_SETTINGS,
    sync: TPU_SYNC.getState(),
    selectedDoctorId: null, // For Individual Dashboard / Gap Analysis / Competency Assessment
    filters: {
      staffSearch: "",
      staffStatus: "ALL",
      staffRank: "ALL",
      dashSpecialty: "ALL",
      dashRank: "ALL",
      dashCategory: "ALL",
      attendanceDate: "",
      attendanceDoctor: "ALL",
      reportType: "departmental_summary",
      reportDoctor: "ALL"
    },
    assessmentDraft: null,
    assessmentDomainIdx: 0
  };

  const NAV_ITEMS = [
    { group: "Overview", id: "dashboard", icon: "📊", label: "Dashboard" },
    { group: "Staff & Daily Operations", id: "staff", icon: "👨‍⚕️", label: "Staff Registration" },
    { group: "Staff & Daily Operations", id: "attendance", icon: "🕒", label: "Attendance & Punctuality" },
    { group: "Staff & Daily Operations", id: "activities", icon: "📋", label: "Daily Activities" },
    { group: "Clinical & Emergency Units", id: "casualty", icon: "🚑", label: "Casualty & Emergency" },
    { group: "Clinical & Emergency Units", id: "trauma", icon: "🛡️", label: "Trauma Preparedness" },
    { group: "Clinical & Emergency Units", id: "private_wing", icon: "🏥", label: "Private Wing Participation" },
    { group: "Competency & Development", id: "competency", icon: "🎯", label: "Clinical Competency" },
    { group: "Competency & Development", id: "gaps", icon: "🔍", label: "Performance Gap Analysis" },
    { group: "Competency & Development", id: "ipip", icon: "📈", label: "Individual Improvement Plans" },
    { group: "Competency & Development", id: "cpd", icon: "🎓", label: "CPD and Training" },
    { group: "Competency & Development", id: "qi_research", icon: "🔬", label: "QI, Research & Governance" },
    { group: "Reporting & Administration", id: "reports", icon: "📑", label: "Performance Reports" },
    { group: "Reporting & Administration", id: "users", icon: "🔐", label: "User Management" },
    { group: "Reporting & Administration", id: "settings", icon: "⚙️", label: "Settings & Sync Backup" }
  ];

  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function toast(msg, type = "info") {
    const c = document.getElementById("toast-container");
    if (!c) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function openModal(title, bodyHtml, footerHtml = "") {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal">
        <div class="modal-box">
          <div class="modal-head">
            <h3>${esc(title)}</h3>
            <button class="modal-close" onclick="TPU_APP.closeModal()">&times;</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ""}
        </div>
      </div>`;
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  async function reloadData() {
    state.data = await TPU_DB.getAllStoresData(false);
    const sList = state.data.settings || [];
    state.settings = sList.length > 0 ? sList[0] : TPU_CONFIG.DEFAULT_SETTINGS;
    if (!state.selectedDoctorId && state.data.staff && state.data.staff.length > 0) {
      state.selectedDoctorId = state.user && state.user.role === "DOCTOR" && state.user.linkedDoctorId
        ? state.user.linkedDoctorId
        : state.data.staff[0].id;
    }
    await TPU_SYNC.refreshStatus();
  }

  function can(perm) {
    return TPU_CONFIG.hasPermission(state.user, perm);
  }

  function getHospitalLogo() {
    return (state.settings && state.settings.customLogoDataUrl) || TPU_CONFIG.APP_META.defaultLogo || "./emblem.svg";
  }

  function getHospitalName() {
    return (state.settings && state.settings.hospitalName) || TPU_CONFIG.APP_META.hospitalName;
  }

  function getActiveSupervisors() {
    const users = (state.data.users || []).filter((u) => u.active !== false && ["SUPER_ADMIN", "UNIT_HEAD", "SUPERVISOR"].includes(u.role));
    return users.map((u) => u.fullName);
  }

  function getVisibleStaff() {
    const all = state.data.staff || [];
    if (state.user && state.user.role === "DOCTOR" && state.user.linkedDoctorId) {
      return all.filter((s) => s.id === state.user.linkedDoctorId);
    }
    return all;
  }

  function staffName(id) {
    const doc = (state.data.staff || []).find((s) => s.id === id);
    return doc ? doc.fullName : id;
  }

  function maskRestricted(val) {
    if (can("view_restricted")) return val || "-";
    if (!val) return "-";
    return "••••••••" + String(val).slice(-3);
  }

  function scoreBadge(score, settings = state.settings) {
    if (score === null || score === undefined) return `<span class="badge badge-grey">N/O</span>`;
    const cat = TPU_SCORING.classifyScore(score, settings);
    return `<span class="badge badge-${cat.color}">${score}% · ${esc(cat.label)}</span>`;
  }

  function syncOriginBadge(rec) {
    const st = rec.syncStatus || "SYNCED";
    const org = rec.recordOrigin || "CENTRAL";
    if (st === "PENDING") return `<span class="badge badge-amber" title="Saved offline/locally; waiting to upload to central database">PENDING (LOCAL)</span>`;
    return `<span class="badge badge-green" title="Synchronized with central hospital database">SYNCED (${esc(org)})</span>`;
  }

  // ==================== AUTHENTICATION ====================
  function renderLogin() {
    const app = document.getElementById("app");
    const syncCfg = TPU_SYNC.getConfig();
    const syncInfo = syncCfg.provider !== "none" && syncCfg.endpointUrl
      ? `<div class="alert alert-success" style="font-size:12px;">Shared Hospital Sync Connected (<strong>${esc(syncCfg.provider.toUpperCase())}</strong> · ${esc(syncCfg.hospitalCode)}). All supervisors share live attendance &amp; competency records when online.</div>`
      : `<div class="alert alert-info" style="font-size:12px;">Offline-First PWA Ready. Works 100% offline; connect Firebase/Supabase/Hospital Server in <strong>Settings</strong> to sync live across all supervisors.</div>`;

    app.innerHTML = `
      <div class="login-shell">
        <div class="login-card">
          <div class="eth-tricolor-bar"></div>
          <div class="login-header">
            <img src="${esc(getHospitalLogo())}" alt="Ethiopian Military Hospital Emblem" style="width:74px;height:74px;border-radius:14px;object-fit:contain;"/>
            <h1>${esc(getHospitalName())}</h1>
            <p>Staff Doctors Performance Monitoring, Competency Assessment &amp; CPD System</p>
          </div>
          <div class="login-body">
            ${syncInfo}
            <form id="login-form">
              <div class="form-group">
                <label class="form-label">Username</label>
                <input class="form-control" name="username" required placeholder="e.g., admin or your supervisor username" value="${state.settings.showDemoQuickLogin !== false ? "admin" : ""}" />
              </div>
              <div class="form-group">
                <label class="form-label">Password</label>
                <input class="form-control" type="password" name="password" required placeholder="Enter password" value="${state.settings.showDemoQuickLogin !== false ? "admin123" : ""}" />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%;padding:10px;">Secure Login</button>
            </form>

            ${state.settings.showDemoQuickLogin !== false ? `
            <div style="margin-top:16px;border-top:1px solid var(--border);padding-top:12px;">
              <div class="text-sm muted" style="font-weight:600;margin-bottom:6px;">Quick Role Access (Pre-Seeded Accounts – Admin can hide in Settings):</div>
              <div class="demo-roles">
                <button class="demo-role-btn" onclick="TPU_APP.quickLogin('admin','admin123')">Super Admin (Col.)<small>admin / admin123 · Create Supervisors</small></button>
                <button class="demo-role-btn" onclick="TPU_APP.quickLogin('unithead','unit123')">Unit Head (Lt. Col.)<small>unithead / unit123</small></button>
                <button class="demo-role-btn" onclick="TPU_APP.quickLogin('supervisor1','sup123')">Supervisor 1 (Maj.)<small>supervisor1 / sup123</small></button>
                <button class="demo-role-btn" onclick="TPU_APP.quickLogin('supervisor2','sup123')">Supervisor 2 (Maj.)<small>supervisor2 / sup123</small></button>
                <button class="demo-role-btn" onclick="TPU_APP.quickLogin('dr.dawit','doc123')">Doctor Portal (Maj.)<small>dr.dawit / doc123</small></button>
                <button class="demo-role-btn" onclick="TPU_APP.quickLogin('director','dir123')">Medical Dir. (Brig. Gen.)<small>director / dir123</small></button>
              </div>
            </div>` : ""}
          </div>
          <div class="login-footer">
            <div>Continuous Professional Development &amp; Clinical Accountability System</div>
            <div style="margin-top:4px;color:var(--navy-800);"><strong>Developed by ${esc(TPU_CONFIG.APP_META.developer)}</strong></div>
          </div>
        </div>
      </div>`;

    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await doLogin(fd.get("username").trim(), fd.get("password"));
    });
  }

  async function doLogin(username, password) {
    const users = await TPU_DB.getAll("users");
    const found = users.find((u) => u.active !== false && u.username.toLowerCase() === username.toLowerCase() && u.passwordHash === password);
    if (!found) {
      toast("Invalid username or password, or account inactive.", "error");
      return;
    }
    state.user = found;
    sessionStorage.setItem("tpu_session_user", JSON.stringify(found));
    if (found.role === "DOCTOR" && found.linkedDoctorId) {
      state.selectedDoctorId = found.linkedDoctorId;
    }
    await TPU_DB.logAudit(found.fullName, found.role, "USER_LOGIN", `Signed in on device ${TPU_DB.getDeviceId()}`);
    await reloadData();
    // Auto-pull latest shared supervisor records on login if online
    if (TPU_SYNC.isOnline() && TPU_SYNC.getConfig().provider !== "none") {
      const res = await TPU_SYNC.syncNow(true);
      if (res.ok && (res.added > 0 || res.updated > 0)) {
        await reloadData();
        toast(`Synced ${res.added} new and ${res.updated} updated supervisor records!`, "success");
      }
    }
    render();
    toast(`Welcome, ${found.fullName}`, "success");
  }

  async function logout() {
    if (state.user) {
      await TPU_DB.logAudit(state.user.fullName, state.user.role, "USER_LOGOUT", "Secure session ended.");
    }
    state.user = null;
    sessionStorage.removeItem("tpu_session_user");
    renderLogin();
  }

  // ==================== MAIN LAYOUT SHELL ====================
  function render() {
    if (!state.user) return renderLogin();
    const app = document.getElementById("app");
    const s = state.sync;

    const visibleNav = NAV_ITEMS.filter((item) => {
      if (item.id === "users" && !can("manage_users") && !can("view_audit")) return false;
      if (item.id === "settings" && state.user.role === "DOCTOR") return false;
      return true;
    });

    let lastGroup = "";
    const navHtml = visibleNav.map((item) => {
      let grp = "";
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        grp = `<div class="nav-group-label">${esc(item.group)}</div>`;
      }
      const badge = item.id === "ipip"
        ? `<span class="nav-badge">${(state.data.ipips || []).filter((i) => i.status !== "Completed").length}</span>`
        : "";
      return `${grp}<button class="nav-item ${state.activePage === item.id ? "active" : ""}" onclick="TPU_APP.nav('${item.id}')">
        <span class="nav-icon">${item.icon}</span><span>${esc(item.label)}</span>${badge}
      </button>`;
    }).join("");

    const activeDef = NAV_ITEMS.find((n) => n.id === state.activePage) || NAV_ITEMS[0];
    const syncLabel = s.status === "PENDING" ? `PENDING (${s.pendingCount})` : s.status;

    app.innerHTML = `
      <div class="app-shell">
        <div class="sidebar-backdrop ${state.sidebarOpen ? "open" : ""}" onclick="TPU_APP.toggleSidebar(false)"></div>
        <aside class="sidebar ${state.sidebarOpen ? "open" : ""}">
          <div class="eth-tricolor-bar"></div>
          <div class="sidebar-brand">
            <img src="${esc(getHospitalLogo())}" alt="Ethiopian Military Hospital Emblem"/>
            <div>
              <div class="sidebar-brand-title">Ethiopian Military Hospital</div>
              <div class="sidebar-brand-sub">Trauma Preparedness Unit</div>
            </div>
          </div>
          <nav class="sidebar-nav">${navHtml}</nav>
          <div class="sidebar-footer">
            <div>Clinical Governance &amp; CPD System</div>
            <strong>${esc(TPU_CONFIG.APP_META.developer)}</strong>
          </div>
        </aside>

        <div class="main-wrap">
          <header class="topbar">
            <div class="topbar-left">
              <button class="menu-btn" onclick="TPU_APP.toggleSidebar(true)" aria-label="Menu">☰</button>
              <img class="topbar-logo" src="${esc(getHospitalLogo())}" alt="EMH Emblem"/>
              <h1 class="page-title">${activeDef.icon} ${esc(activeDef.label)}</h1>
            </div>
            <div class="topbar-right">
              <span class="sync-pill sync-${esc(s.status)}" title="${s.lastSyncAt ? "Last sync: " + new Date(s.lastSyncAt).toLocaleString() : "Local IndexedDB active"}">
                <span class="sync-dot"></span> ${esc(syncLabel)}
              </span>
              <button class="btn btn-secondary btn-sm" onclick="TPU_APP.manualSync()" title="Upload pending offline logs and download all updates from other supervisors">
                🔄 Refresh &amp; Sync
              </button>
              <button class="btn btn-secondary btn-sm" onclick="TPU_APP.toggleOfflineSim()" title="Test offline saving without turning off Wi-Fi">
                ${s.simulatedOffline ? "📡 Go Online" : "✈️ Offline Test"}
              </button>
              <div style="display:flex;align-items:center;gap:6px;background:var(--navy-50);border:1px solid var(--border);padding:4px 10px;border-radius:8px;font-size:12px;">
                <div>
                  <div style="font-weight:700;color:var(--navy-800);line-height:1.1;">${esc(state.user.fullName)}</div>
                  <div class="muted" style="font-size:10.5px;">${esc(TPU_CONFIG.ROLES[state.user.role]?.label || state.user.role)}</div>
                </div>
                <button class="btn btn-xs btn-secondary" onclick="TPU_APP.openChangePasswordModal()" title="Change your account password">🔑</button>
                <button class="btn btn-xs btn-secondary" onclick="TPU_APP.logout()">Logout</button>
              </div>
            </div>
          </header>

          <div class="governance-bar">
            <span>🛡️ <strong>Clinical Governance &amp; Privacy Notice:</strong> No identifiable patient information permitted. Continuous professional development &amp; clinical accountability system.</span>
            <span><strong>Developer:</strong> ${esc(TPU_CONFIG.APP_META.developer)}</span>
          </div>

          <main class="content" id="page-content"></main>

          <footer class="app-footer">
            <span>${esc(getHospitalName())} · v${esc(TPU_CONFIG.APP_META.version)} · Offline-First PWA</span>
            <span>Developed by <strong>${esc(TPU_CONFIG.APP_META.developer)}</strong></span>
          </footer>
        </div>
      </div>`;

    renderPageContent();
  }

  function renderPageContent() {
    const root = document.getElementById("page-content");
    if (!root) return;
    switch (state.activePage) {
      case "dashboard": root.innerHTML = viewDashboard(); break;
      case "staff": root.innerHTML = viewStaff(); break;
      case "attendance": root.innerHTML = viewAttendance(); break;
      case "activities": root.innerHTML = viewActivities(); break;
      case "casualty": root.innerHTML = viewCasualty(false); break;
      case "trauma": root.innerHTML = viewCasualty(true); break;
      case "private_wing": root.innerHTML = viewPrivateWing(); break;
      case "competency": root.innerHTML = viewCompetency(); break;
      case "gaps": root.innerHTML = viewGapAnalysis(); break;
      case "ipip": root.innerHTML = viewIPIP(); break;
      case "cpd": root.innerHTML = viewCPD(); break;
      case "qi_research": root.innerHTML = viewQIAndGovernance(); break;
      case "reports": root.innerHTML = viewReports(); break;
      case "users": root.innerHTML = viewUsers(); break;
      case "settings": root.innerHTML = viewSettings(); break;
      default: root.innerHTML = viewDashboard();
    }
  }

  // ==================== 1. DASHBOARD (UNIT HEAD + INDIVIDUAL) ====================
  function viewDashboard() {
    const staff = getVisibleStaff();
    const evals = staff.map((doc) => TPU_SCORING.evaluateDoctor(doc, state.data, state.settings));
    const isDocOnly = state.user.role === "DOCTOR";

    // Unit-level aggregates
    const activeStaff = staff.filter((s) => s.status === "Active");
    const avg = (arr) => {
      const valid = arr.filter((v) => v !== null && v !== undefined && !isNaN(v));
      return valid.length ? TPU_SCORING.round1(valid.reduce((a, b) => a + b, 0) / valid.length) : null;
    };
    const avgFinal = avg(evals.map((e) => e.finalScore));
    const avgComp = avg(evals.map((e) => e.latestComp ? e.latestComp.competencyScore : null));
    const avgOp = avg(evals.map((e) => e.operational.operationalScore));
    const avgAtt = avg(evals.map((e) => e.operational.attendanceStats.attendancePct));
    const pendingIPIPs = (state.data.ipips || []).filter((i) => i.status !== "Completed").length;
    const outstandingDocs = evals.filter((e) => e.finalScore !== null && e.finalScore >= 90);
    const supportDocs = evals.filter((e) => e.finalScore !== null && e.finalScore < 70);

    // Most common competency gaps across unit
    const domainAvgs = TPU_CONFIG.COMPETENCY_DOMAINS.map((dom) => {
      const sc = avg(evals.map((e) => {
        const d = e.latestComp ? e.latestComp.domains.find((x) => x.key === dom.key) : null;
        return d ? d.score : null;
      }));
      return { label: dom.name, value: sc };
    }).sort((a, b) => (a.value ?? 999) - (b.value ?? 999));

    // Selected doctor for Individual Dashboard
    const selEval = evals.find((e) => e.doctor.id === state.selectedDoctorId) || evals[0];

    let unitHtml = "";
    if (!isDocOnly) {
      const specialties = [...new Set(staff.map((s) => s.specialty).filter(Boolean))];
      const ranksPresent = [...new Set(staff.map((s) => s.rank).filter(Boolean))];
      const filteredEvals = evals.filter((e) => {
        if (state.filters.dashSpecialty !== "ALL" && e.doctor.specialty !== state.filters.dashSpecialty) return false;
        if (state.filters.dashRank !== "ALL" && e.doctor.rank !== state.filters.dashRank) return false;
        if (state.filters.dashCategory !== "ALL" && e.category.label !== state.filters.dashCategory) return false;
        return true;
      });

      unitHtml = `
        <div class="hospital-banner">
          <div class="hospital-banner-left">
            <img class="hospital-banner-logo" src="${esc(getHospitalLogo())}" alt="Ethiopian Military Hospital Emblem"/>
            <div>
              <h2>${esc(getHospitalName())}</h2>
              <p>Continuous Professional Development, Staff Competency Assessment &amp; Operational Readiness Hub</p>
            </div>
          </div>
          <div class="flex-row">
            ${can("manage_users") ? `<button class="btn btn-success btn-sm" onclick="TPU_APP.openUserModal(null, 'SUPERVISOR')">+ Create Custom Supervisor</button>` : ""}
            ${can("configure_settings") ? `<button class="btn btn-secondary btn-sm" onclick="TPU_APP.nav('settings')">🏥 Logo &amp; Sync Settings</button>` : ""}
          </div>
        </div>
        <div class="grid-5 mb-2">
          <div class="kpi-card">
            <div class="kpi-label">Registered / Active</div>
            <div class="kpi-value">${staff.length} / ${activeStaff.length}</div>
            <div class="kpi-sub">TPU Medical Staff</div>
          </div>
          <div class="kpi-card ${avgFinal >= 80 ? "green" : avgFinal >= 70 ? "" : "amber"}">
            <div class="kpi-label">Unit Performance</div>
            <div class="kpi-value">${avgFinal !== null ? avgFinal + "%" : "N/A"}</div>
            <div class="kpi-sub">70% Comp / 30% Ops</div>
          </div>
          <div class="kpi-card green">
            <div class="kpi-label">Avg Attendance</div>
            <div class="kpi-value">${avgAtt !== null ? avgAtt + "%" : "N/A"}</div>
            <div class="kpi-sub">Authorized leave excused</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Competency / Ops</div>
            <div class="kpi-value" style="font-size:20px;">${avgComp ?? "-"}% / ${avgOp ?? "-"}%</div>
            <div class="kpi-sub">${(state.data.casualties || []).length} Casualty · ${(state.data.privateWing || []).length} Priv. Wing</div>
          </div>
          <div class="kpi-card ${pendingIPIPs > 0 ? "amber" : "green"}">
            <div class="kpi-label">Pending IPIPs</div>
            <div class="kpi-value">${pendingIPIPs}</div>
            <div class="kpi-sub">${outstandingDocs.length} Outstanding · ${supportDocs.length} Need Support</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Unit Head &amp; Medical Director Staff Overview</h2>
                <p class="card-sub">Authorized performance comparison across TPU doctors</p>
              </div>
              <div class="flex-row">
                <select class="form-control" style="width:auto;" onchange="TPU_APP.setFilter('dashRank', this.value)">
                  <option value="ALL">All Ranks</option>
                  ${ranksPresent.map((rk) => `<option value="${esc(rk)}" ${state.filters.dashRank === rk ? "selected" : ""}>${esc(rk)}</option>`).join("")}
                </select>
                <select class="form-control" style="width:auto;" onchange="TPU_APP.setFilter('dashSpecialty', this.value)">
                  <option value="ALL">All Specialties</option>
                  ${specialties.map((sp) => `<option value="${esc(sp)}" ${state.filters.dashSpecialty === sp ? "selected" : ""}>${esc(sp)}</option>`).join("")}
                </select>
                <select class="form-control" style="width:auto;" onchange="TPU_APP.setFilter('dashCategory', this.value)">
                  <option value="ALL">All Categories</option>
                  ${state.settings.categories.map((c) => `<option value="${esc(c.label)}" ${state.filters.dashCategory === c.label ? "selected" : ""}>${esc(c.label)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Doctor</th><th>Attend.</th><th>Comp.</th><th>Ops</th><th>Overall</th><th>Action</th></tr></thead>
                <tbody>
                  ${filteredEvals.map((ev) => `
                    <tr>
                      <td>
                        <strong>${esc(ev.doctor.fullName)}</strong>
                        <div class="text-sm muted">${esc(ev.doctor.positionRank)}</div>
                      </td>
                      <td>${ev.operational.attendanceStats.attendancePct !== null ? ev.operational.attendanceStats.attendancePct + "%" : "N/A"}</td>
                      <td>${ev.latestComp && ev.latestComp.competencyScore !== null ? ev.latestComp.competencyScore + "%" : "Insuff."}</td>
                      <td>${ev.operational.operationalScore !== null ? ev.operational.operationalScore + "%" : "N/A"}</td>
                      <td>${scoreBadge(ev.finalScore)}</td>
                      <td><button class="btn btn-xs btn-secondary" onclick="TPU_APP.selectDoctor('${ev.doctor.id}')">Inspect</button></td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Unit Competency Profile (Lowest to Highest)</h2>
                <p class="card-sub">Identifies common departmental training priorities</p>
              </div>
            </div>
            ${TPU_CHARTS.horizontalBars(domainAvgs)}
            <div class="mt-2 flex-row">
              <span class="badge badge-green">Outstanding Staff: ${outstandingDocs.map((d) => esc(d.doctor.fullName)).join(", ") || "None yet"}</span>
              <span class="badge badge-amber">Additional Supervision: ${supportDocs.map((d) => esc(d.doctor.fullName)).join(", ") || "None"}</span>
            </div>
          </div>
        </div>`;
    }

    // Individual Doctor Dashboard Section
    let indivHtml = `<div class="card"><p class="muted">No staff doctors registered yet.</p></div>`;
    if (selEval) {
      const doc = selEval.doctor;
      const comp = selEval.latestComp;
      const prevComp = selEval.prevComp;
      const op = selEval.operational;
      const delta = (comp && comp.competencyScore !== null && prevComp && prevComp.competencyScore !== null)
        ? TPU_SCORING.round1(comp.competencyScore - prevComp.competencyScore)
        : null;

      indivHtml = `
        <div class="card">
          <div class="card-header">
            <div class="flex-row">
              ${doc.photo ? `<img class="avatar" src="${esc(doc.photo)}" alt="Photo"/>` : `<div class="avatar">${esc(doc.fullName.split(" ").slice(-2).map((w) => w[0]).join(""))}</div>`}
              <div>
                <h2 class="card-title">Individual Doctor Performance Dashboard: ${esc(doc.fullName)}</h2>
                <p class="card-sub">${esc(doc.staffId)} · ${esc(doc.positionRank)} · ${esc(doc.specialty)} · Supervisor: ${esc(doc.supervisor)}</p>
              </div>
            </div>
            ${!isDocOnly ? `
              <div class="flex-row">
                <label class="text-sm muted">Select Doctor:</label>
                <select class="form-control" style="width:auto;" onchange="TPU_APP.selectDoctor(this.value)">
                  ${staff.map((s) => `<option value="${s.id}" ${s.id === doc.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
                </select>
              </div>` : ""}
          </div>

          <div class="grid-4 mb-2">
            <div class="kpi-card ${selEval.category.color}">
              <div class="kpi-label">Overall Final Score</div>
              <div class="kpi-value">${selEval.finalScore !== null ? selEval.finalScore + "%" : "N/A"}</div>
              <div class="kpi-sub">${esc(selEval.category.label)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Clinical Competency (70%)</div>
              <div class="kpi-value">${comp && comp.competencyScore !== null ? comp.competencyScore + "%" : "Insuff."}</div>
              <div class="kpi-sub">Coverage: ${comp ? comp.overallCoverage : 0}% ${delta !== null ? `· vs Prev: ${delta >= 0 ? "+" : ""}${delta}%` : ""}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Operational Score (30%)</div>
              <div class="kpi-value">${op.operationalScore !== null ? op.operationalScore + "%" : "N/A"}</div>
              <div class="kpi-sub">Present: ${op.attendanceStats.presentDays} · Late: ${op.attendanceStats.lateDays} · Absent: ${op.attendanceStats.absentDays}</div>
            </div>
            <div class="kpi-card green">
              <div class="kpi-label">Multi-Unit Participation</div>
              <div class="kpi-value" style="font-size:19px;">${op.activityCounts.tpu + op.activityCounts.mainHospital} Act · ${op.activityCounts.casualty} Cas</div>
              <div class="kpi-sub">Private Wing Duties: ${op.privateWingStats.assigned} (${op.privateWingStats.attendancePct ?? "N/A"}%)</div>
            </div>
          </div>

          <div class="grid-3">
            <div class="card" style="margin-bottom:0;">
              <h3 class="card-title mb-1">Six-Domain Competency Radar</h3>
              ${comp ? TPU_CHARTS.radarChart(comp.domains, prevComp ? prevComp.domains : null) : `<p class="muted text-sm">No assessment recorded.</p>`}
            </div>
            <div class="card" style="margin-bottom:0;">
              <h3 class="card-title mb-1">Domain Scores Comparison</h3>
              ${comp ? TPU_CHARTS.horizontalBars(comp.domains.map((d) => ({ label: d.name, value: d.score }))) : `<p class="muted text-sm">No assessment recorded.</p>`}
            </div>
            <div class="card" style="margin-bottom:0;">
              <h3 class="card-title mb-1">Attendance &amp; Activity Mix</h3>
              ${TPU_CHARTS.attendanceDonut(op.attendanceStats)}
              <div style="margin-top:14px;border-top:1px solid #edf1f7;padding-top:10px;">
                <div class="text-sm" style="font-weight:700;margin-bottom:6px;color:var(--navy-800);">Cross-Unit Activity Count</div>
                ${TPU_CHARTS.horizontalBars([
                  { label: "Main Hospital", value: op.activityCounts.mainHospital, color: "#1e4b85" },
                  { label: "Trauma Preparedness Unit", value: op.activityCounts.tpu, color: "#0f2544" },
                  { label: "Casualty & Drills", value: op.activityCounts.casualty, color: "#b76e00" },
                  { label: "Private Wing", value: op.activityCounts.privateWing, color: "#1b7a46" }
                ], " logs", Math.max(5, op.activityCounts.mainHospital, op.activityCounts.tpu, op.activityCounts.casualty, op.activityCounts.privateWing))}
              </div>
            </div>
          </div>

          <div class="grid-2 mt-2">
            <div class="card" style="margin-bottom:0;">
              <h3 class="card-title mb-1">Monthly Competency Trend</h3>
              ${TPU_CHARTS.lineTrendChart(selEval.trend)}
            </div>
            <div class="card" style="margin-bottom:0;">
              <h3 class="card-title mb-1">Automated Performance Feedback &amp; Supervisor Notes</h3>
              <div class="alert alert-info" style="margin-bottom:10px;">${esc(selEval.gapAnalysis.narrative)}</div>
              <div class="text-sm"><strong>Latest Supervisor Feedback (${selEval.latestAssessment ? esc(selEval.latestAssessment.period) : "-"}):</strong> ${esc(selEval.latestAssessment?.supervisorFeedback || "No feedback recorded yet.")}</div>
              ${selEval.latestAssessment?.doctorComment ? `<div class="text-sm mt-1"><strong>Doctor Response:</strong> ${esc(selEval.latestAssessment.doctorComment)}</div>` : ""}
              <div class="mt-2 flex-row">
                <button class="btn btn-primary btn-sm" onclick="TPU_APP.nav('gaps')">View Gap Analysis &amp; Recommendations</button>
                <button class="btn btn-secondary btn-sm" onclick="TPU_APP.nav('ipip')">View Improvement Plans</button>
              </div>
            </div>
          </div>
        </div>`;
    }

    return unitHtml + indivHtml;
  }

  // ==================== 2. STAFF REGISTRATION ====================
  function viewStaff() {
    const staff = getVisibleStaff().filter((s) => {
      const q = (state.filters.staffSearch || "").toLowerCase();
      if (state.filters.staffStatus !== "ALL" && s.status !== state.filters.staffStatus) return false;
      if (state.filters.staffRank !== "ALL" && s.rank !== state.filters.staffRank) return false;
      if (!q) return true;
      return [s.fullName, s.staffId, s.specialty, s.rank, s.positionRank, s.supervisor].some((v) => String(v || "").toLowerCase().includes(q));
    });

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Staff Doctors Directory &amp; Registration</h2>
            <p class="card-sub">Historical records are permanently preserved even after staff transfer or departure. Medical license &amp; phone have restricted access.</p>
          </div>
          <div class="flex-row">
            ${can("edit_staff") ? `<button class="btn btn-primary" onclick="TPU_APP.openStaffModal()">+ Register New Doctor</button>` : ""}
            <button class="btn btn-secondary" onclick="TPU_APP.exportStaffCSV()">Export Staff CSV</button>
          </div>
        </div>

        <div class="flex-row mb-2">
          <input class="form-control" style="max-width:320px;" placeholder="Search name, ID, specialty, rank..." value="${esc(state.filters.staffSearch)}" oninput="TPU_APP.setFilter('staffSearch', this.value)" />
          <select class="form-control" style="width:auto;" onchange="TPU_APP.setFilter('staffRank', this.value)">
            <option value="ALL">All Military Ranks</option>
            ${TPU_CONFIG.MILITARY_RANKS.map((rk) => `<option value="${esc(rk.label)}" ${state.filters.staffRank === rk.label ? "selected" : ""}>${esc(rk.label)}</option>`).join("")}
          </select>
          <select class="form-control" style="width:auto;" onchange="TPU_APP.setFilter('staffStatus', this.value)">
            <option value="ALL">All Statuses</option>
            ${["Active", "Transferred", "On Leave", "Resigned"].map((st) => `<option value="${st}" ${state.filters.staffStatus === st ? "selected" : ""}>${st}</option>`).join("")}
          </select>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Staff ID</th>
                <th>Qualification &amp; Specialty</th>
                <th>Rank / Position</th>
                <th>License # (Restricted)</th>
                <th>Phone (Restricted)</th>
                <th>Supervisor</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${staff.map((s) => `
                <tr>
                  <td>
                    <div class="flex-row" style="gap:8px;flex-wrap:nowrap;">
                      ${s.photo ? `<img class="avatar" style="width:32px;height:32px;" src="${esc(s.photo)}"/>` : `<div class="avatar" style="width:32px;height:32px;font-size:12px;">${esc(s.fullName.split(" ").slice(-2).map((w) => w[0]).join(""))}</div>`}
                      <div><strong>${esc(s.fullName)}</strong><div class="text-sm muted">Assigned: ${esc(s.dateAssigned)}</div></div>
                    </div>
                  </td>
                  <td class="mono">${esc(s.staffId)}</td>
                  <td><div>${esc(s.qualification)}</div><div class="text-sm muted">${esc(s.specialty)}</div></td>
                  <td>${esc(s.positionRank)}</td>
                  <td class="mono">${esc(maskRestricted(s.licenseNumber))}</td>
                  <td class="mono">${esc(maskRestricted(s.phone))}</td>
                  <td>${esc(s.supervisor)}</td>
                  <td><span class="badge ${s.status === "Active" ? "badge-green" : s.status === "On Leave" ? "badge-blue" : "badge-grey"}">${esc(s.status)}</span></td>
                  <td>
                    <div class="flex-row" style="gap:4px;">
                      <button class="btn btn-xs btn-secondary" onclick="TPU_APP.selectDoctor('${s.id}');TPU_APP.nav('dashboard')">Profile</button>
                      ${can("edit_staff") ? `<button class="btn btn-xs btn-primary" onclick="TPU_APP.openStaffModal('${s.id}')">Edit</button><button class="btn btn-xs btn-danger" onclick="TPU_APP.deleteStaff('${s.id}')">Delete</button>` : ""}
                    </div>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function openStaffModal(id = null) {
    const doc = id ? (state.data.staff || []).find((s) => s.id === id) : {};
    const supervisors = getActiveSupervisors();
    const currentSup = doc.supervisor || supervisors[0] || "Lt. Col. Dr. Girma Tesfaye";
    const supInList = supervisors.includes(currentSup);

    const html = `
      <form id="staff-form" class="form-grid">
        <input type="hidden" name="id" value="${esc(doc.id || "")}"/>
        <div class="form-group">
          <label class="form-label">Ethiopian Military Rank *</label>
          <select class="form-control" name="rank" required>
            ${TPU_CONFIG.MILITARY_RANKS.map((rk) => `<option value="${esc(rk.label)}" ${(doc.rank || "Captain (ሻምበል)") === rk.label ? "selected" : ""}>${esc(rk.label)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Full Name (with Title) *</label>
          <input class="form-control" name="fullName" required value="${esc(doc.fullName || "")}" placeholder="e.g., Capt. Dr. Abebe Kebede"/>
        </div>
        <div class="form-group">
          <label class="form-label">Staff ID *</label>
          <input class="form-control" name="staffId" required value="${esc(doc.staffId || "")}" placeholder="e.g., EMH-TPU-105"/>
        </div>
        <div class="form-group">
          <label class="form-label">Clinical Position / Duty Role *</label>
          <input class="form-control" name="clinicalPosition" required value="${esc(doc.clinicalPosition || "Attending Physician")}" placeholder="e.g., Senior Clinician / Medical Officer"/>
        </div>
        <div class="form-group">
          <label class="form-label">Medical License Number (Restricted)</label>
          <input class="form-control" name="licenseNumber" value="${esc(doc.licenseNumber || "")}" placeholder="e.g., ETH-MD-70012"/>
        </div>
        <div class="form-group">
          <label class="form-label">Phone Number (Restricted)</label>
          <input class="form-control" name="phone" value="${esc(doc.phone || "")}" placeholder="+251-9XX-XXXXXX"/>
        </div>
        <div class="form-group">
          <label class="form-label">Professional Qualification *</label>
          <input class="form-control" name="qualification" required value="${esc(doc.qualification || "")}" placeholder="MD, Specialist / General Practitioner"/>
        </div>
        <div class="form-group">
          <label class="form-label">Specialty *</label>
          <input class="form-control" name="specialty" required value="${esc(doc.specialty || "")}" placeholder="Trauma / Emergency / Psychiatry"/>
        </div>
        <div class="form-group">
          <label class="form-label">Date of Employment / Assignment</label>
          <input class="form-control" type="date" name="dateAssigned" value="${esc(doc.dateAssigned || todayISO())}"/>
        </div>
        <div class="form-group">
          <label class="form-label">Assigned Department / Unit</label>
          <input class="form-control" name="department" value="${esc(doc.department || "Trauma Preparedness Unit")}"/>
        </div>
        <div class="form-group">
          <label class="form-label">Assigned Supervisor (Active Accounts) *</label>
          <select class="form-control" name="supervisorSelect" onchange="document.getElementById('sup-custom-wrap').style.display = this.value === '__CUSTOM__' ? 'block' : 'none';">
            ${supervisors.map((sup) => `<option value="${esc(sup)}" ${currentSup === sup ? "selected" : ""}>${esc(sup)}</option>`).join("")}
            <option value="__CUSTOM__" ${!supInList ? "selected" : ""}>Other / Type Custom Supervisor…</option>
          </select>
          <div id="sup-custom-wrap" style="display:${!supInList ? "block" : "none"};margin-top:6px;">
            <input class="form-control" name="supervisorCustom" value="${!supInList ? esc(currentSup) : ""}" placeholder="Enter supervisor rank & name"/>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Employment Status</label>
          <select class="form-control" name="status">
            ${["Active", "Transferred", "On Leave", "Resigned"].map((st) => `<option value="${st}" ${doc.status === st ? "selected" : ""}>${st}</option>`).join("")}
          </select>
        </div>
        <div class="form-group full">
          <label class="form-label">Photograph (Optional)</label>
          <input class="form-control" type="file" accept="image/*" id="staff-photo-input"/>
          <input type="hidden" name="photo" id="staff-photo-data" value="${esc(doc.photo || "")}"/>
        </div>
        <div class="form-group full">
          <label class="form-label">Additional Remarks</label>
          <textarea class="form-control" name="remarks" rows="2">${esc(doc.remarks || "")}</textarea>
        </div>
      </form>`;

    openModal(id ? "Edit Doctor Profile" : "Register New Staff Doctor", html, `
      <button class="btn btn-secondary" onclick="TPU_APP.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="TPU_APP.saveStaff()">Save Profile</button>`);

    const photoInput = document.getElementById("staff-photo-input");
    if (photoInput) {
      photoInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          document.getElementById("staff-photo-data").value = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }
  }

  async function saveStaff() {
    const form = document.getElementById("staff-form");
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    const id = fd.get("id") || undefined;
    const existing = id ? await TPU_DB.getById("staff", id) : {};
    const rankVal = fd.get("rank") || "Captain (ሻምበል)";
    const posVal = (fd.get("clinicalPosition") || "Attending Physician").trim();
    const supSel = fd.get("supervisorSelect");
    const supVal = supSel === "__CUSTOM__" ? (fd.get("supervisorCustom") || "").trim() : supSel;
    const rec = {
      ...existing,
      id: id || "doc_" + TPU_DB.generateUUID().slice(0, 8),
      fullName: fd.get("fullName").trim(),
      staffId: fd.get("staffId").trim(),
      licenseNumber: fd.get("licenseNumber").trim(),
      phone: fd.get("phone").trim(),
      qualification: fd.get("qualification").trim(),
      specialty: fd.get("specialty").trim(),
      rank: rankVal,
      clinicalPosition: posVal,
      positionRank: `${rankVal} / ${posVal}`,
      dateAssigned: fd.get("dateAssigned"),
      department: fd.get("department").trim(),
      supervisor: supVal || "Lt. Col. Dr. Girma Tesfaye",
      status: fd.get("status"),
      photo: fd.get("photo") || existing.photo || "",
      remarks: fd.get("remarks").trim()
    };
    await TPU_DB.put("staff", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, id ? "STAFF_UPDATED" : "STAFF_REGISTERED", `${rec.fullName} (${rec.staffId}) - ${rec.status}`);
    closeModal();
    await reloadData();
    triggerBackgroundSync();
    render();
    toast(`Saved doctor profile: ${rec.fullName}`, "success");
  }

  // ==================== 3. ATTENDANCE & PUNCTUALITY (SHARED MULTI-SUPERVISOR) ====================
  function viewAttendance() {
    const staff = getVisibleStaff();
    const list = (state.data.attendance || [])
      .filter((a) => {
        if (state.user.role === "DOCTOR" && a.doctorId !== state.user.linkedDoctorId) return false;
        if (state.filters.attendanceDoctor !== "ALL" && a.doctorId !== state.filters.attendanceDoctor) return false;
        if (state.filters.attendanceDate && a.date !== state.filters.attendanceDate) return false;
        return true;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    return `
      <div class="alert alert-info">
        <strong>Multi-Supervisor Shared Attendance:</strong> Every attendance entry saved offline stays safely in IndexedDB (<span class="badge badge-amber">PENDING</span>) and automatically uploads when internet returns so <strong>all supervisors see every recorded duty</strong> upon refresh. Approved Leave &amp; Sick Leave do not reduce performance scores.
      </div>

      ${can("record_daily") ? `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Record Attendance &amp; Punctuality</h2>
          <span class="text-sm muted">Evaluator: <strong>${esc(state.user.fullName)}</strong></span>
        </div>
        <form id="attendance-form" class="form-grid-3" onsubmit="TPU_APP.saveAttendance(event)">
          <div class="form-group">
            <label class="form-label">Doctor *</label>
            <select class="form-control" name="doctorId" required>
              ${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)} (${esc(s.staffId)})</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Scheduled Duty Date *</label>
            <input class="form-control" type="date" name="date" required value="${todayISO()}"/>
          </div>
          <div class="form-group">
            <label class="form-label">Status *</label>
            <select class="form-control" name="status" required>
              ${["Present", "Late Arrival", "Early Departure", "Absent", "Authorized Leave", "Sick Leave"].map((st) => `<option value="${st}">${st}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Scheduled Reporting Time</label>
            <input class="form-control" type="time" name="scheduledTime" value="08:00"/>
          </div>
          <div class="form-group">
            <label class="form-label">Actual Arrival Time</label>
            <input class="form-control" type="time" name="arrivalTime" value="07:55"/>
          </div>
          <div class="form-group">
            <label class="form-label">Departure Time</label>
            <input class="form-control" type="time" name="departureTime" value="16:30"/>
          </div>
          <div class="form-group full">
            <label class="form-label">Reason for Absence / Lateness / Remarks</label>
            <input class="form-control" name="reason" placeholder="Optional explanation (required if absent/late/leave)"/>
          </div>
          <div class="form-group full">
            <button type="submit" class="btn btn-primary">Save Attendance Record (Offline-Ready)</button>
          </div>
        </form>
      </div>` : ""}

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Shared Attendance Register (${list.length} records)</h2>
            <p class="card-sub">Visible across all authorized supervisors once synchronized</p>
          </div>
          <div class="flex-row">
            <select class="form-control" style="width:auto;" onchange="TPU_APP.setFilter('attendanceDoctor', this.value)">
              <option value="ALL">All Doctors</option>
              ${staff.map((s) => `<option value="${s.id}" ${state.filters.attendanceDoctor === s.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
            </select>
            <input class="form-control" type="date" style="width:auto;" value="${esc(state.filters.attendanceDate)}" onchange="TPU_APP.setFilter('attendanceDate', this.value)"/>
            ${state.filters.attendanceDate ? `<button class="btn btn-xs btn-secondary" onclick="TPU_APP.setFilter('attendanceDate','')">Clear Date</button>` : ""}
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Doctor</th><th>Sched / Arr / Dep</th><th>Status</th><th>Reason</th><th>Recorded By</th><th>Sync</th></tr></thead>
            <tbody>
              ${list.map((a) => `
                <tr>
                  <td class="mono">${esc(a.date)}</td>
                  <td><strong>${esc(staffName(a.doctorId))}</strong></td>
                  <td class="mono">${esc(a.scheduledTime || "-")} / ${esc(a.arrivalTime || "-")} / ${esc(a.departureTime || "-")}</td>
                  <td><span class="badge ${a.status === "Present" ? "badge-green" : a.status.includes("Leave") ? "badge-blue" : a.status === "Absent" ? "badge-red" : "badge-amber"}">${esc(a.status)}</span></td>
                  <td>${esc(a.reason || "-")}</td>
                  <td>${esc(a.evaluatorName || "-")}</td>
                  <td>${syncOriginBadge(a)}</td>
                </tr>`).join("") || `<tr><td colspan="7" class="muted">No attendance records match the selected filters.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  async function saveAttendance(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const rec = {
      doctorId: fd.get("doctorId"),
      date: fd.get("date"),
      scheduledTime: fd.get("scheduledTime"),
      arrivalTime: fd.get("arrivalTime"),
      departureTime: fd.get("departureTime"),
      status: fd.get("status"),
      reason: fd.get("reason").trim(),
      evaluatorName: state.user.fullName
    };
    await TPU_DB.put("attendance", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "ATTENDANCE_LOGGED", `${staffName(rec.doctorId)} on ${rec.date}: ${rec.status}`);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Attendance saved locally & queued for supervisor sync.", "success");
  }

  // ==================== 4. DAILY ACTIVITIES ====================
  function viewActivities() {
    const staff = getVisibleStaff();
    const list = (state.data.activities || [])
      .filter((a) => state.user.role !== "DOCTOR" || a.doctorId === state.user.linkedDoctorId)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    return `
      ${can("record_daily") ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Log Daily Clinical, Academic &amp; Administrative Activities</h2>
            <p class="card-sub">Multiple activities per doctor per day supported. Do not include patient-identifiable data.</p>
          </div>
        </div>
        <form id="activity-form" onsubmit="TPU_APP.saveActivity(event)">
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Doctor *</label>
              <select class="form-control" name="doctorId" required>
                ${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Date *</label>
              <input class="form-control" type="date" name="date" required value="${todayISO()}"/>
            </div>
            <div class="form-group">
              <label class="form-label">Unit *</label>
              <select class="form-control" name="unit">
                <option value="Trauma Preparedness Unit">Trauma Preparedness Unit</option>
                <option value="Main Hospital">Main Hospital</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Activity Category</label>
              <select class="form-control" name="category">
                <option value="Clinical">Routine Clinical Activities</option>
                <option value="Academic & Administrative">Academic &amp; Administrative Activities</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Teamwork &amp; Interaction (1–5)</label>
              <select class="form-control" name="teamworkRating">
                ${[5,4,3,2,1].map((n) => `<option value="${n}" ${n===4?"selected":""}>${n} – ${TPU_CONFIG.RATING_SCALE[n-1].label}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Administrative Responsibility (1–5)</label>
              <select class="form-control" name="adminRating">
                ${[5,4,3,2,1].map((n) => `<option value="${n}" ${n===4?"selected":""}>${n} – ${TPU_CONFIG.RATING_SCALE[n-1].label}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="form-group mt-1">
            <label class="form-label">Routine Clinical Activities Completed</label>
            <div class="checkbox-grid">
              ${TPU_CONFIG.ROUTINE_CLINICAL_ACTIVITIES.map((act) => `<label class="check-item"><input type="checkbox" name="items" value="${esc(act)}"/> ${esc(act)}</label>`).join("")}
            </div>
          </div>

          <div class="form-group mt-1">
            <label class="form-label">Academic &amp; Administrative Activities Completed</label>
            <div class="checkbox-grid">
              ${TPU_CONFIG.ACADEMIC_ADMIN_ACTIVITIES.map((act) => `<label class="check-item"><input type="checkbox" name="items" value="${esc(act)}"/> ${esc(act)}</label>`).join("")}
            </div>
          </div>

          <div class="form-group mt-1">
            <label class="form-label">Supervisor Observations (No Patient PII)</label>
            <textarea class="form-control" name="notes" rows="2" placeholder="Describe key clinical contributions or supervision notes..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Save Daily Activity Log</button>
        </form>
      </div>` : ""}

      <div class="card">
        <div class="card-header"><h2 class="card-title">Recorded Daily Activities (${list.length})</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Doctor</th><th>Unit &amp; Category</th><th>Activities</th><th>Team/Admin</th><th>Evaluator</th><th>Sync</th></tr></thead>
            <tbody>
              ${list.map((a) => `
                <tr>
                  <td class="mono">${esc(a.date)}</td>
                  <td><strong>${esc(staffName(a.doctorId))}</strong></td>
                  <td><span class="badge badge-navy">${esc(a.unit)}</span><div class="text-sm muted">${esc(a.category)}</div></td>
                  <td>${(a.items || []).map((x) => `<span class="badge badge-grey" style="margin:1px;">${esc(x)}</span>`).join("")}<div class="text-sm muted mt-1">${esc(a.notes || "")}</div></td>
                  <td class="mono">${a.teamworkRating || "-"}/5 · ${a.adminRating || "-"}/5</td>
                  <td>${esc(a.evaluatorName || "-")}</td>
                  <td>${syncOriginBadge(a)}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  async function saveActivity(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const items = fd.getAll("items");
    if (items.length === 0) {
      toast("Select at least one clinical, academic, or administrative activity.", "warn");
      return;
    }
    const rec = {
      doctorId: fd.get("doctorId"),
      date: fd.get("date"),
      unit: fd.get("unit"),
      category: fd.get("category"),
      items,
      teamworkRating: Number(fd.get("teamworkRating")),
      adminRating: Number(fd.get("adminRating")),
      notes: fd.get("notes").trim(),
      evaluatorName: state.user.fullName
    };
    await TPU_DB.put("activities", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "DAILY_ACTIVITY_LOGGED", `${staffName(rec.doctorId)} (${items.length} activities)`);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Daily activities saved!", "success");
  }

  // ==================== 5 & 6. CASUALTY & TRAUMA PREPAREDNESS ====================
  function viewCasualty(traumaOnly = false) {
    const staff = getVisibleStaff();
    const allCas = (state.data.casualties || []).filter((c) => state.user.role !== "DOCTOR" || c.doctorId === state.user.linkedDoctorId);
    const list = traumaOnly
      ? allCas.filter((c) => c.activityType === "Simulation" || c.activityType === "Preparedness Drill" || c.isMassCasualty)
      : allCas;

    return `
      <div class="alert alert-success">
        <strong>Fairness Safeguard Active:</strong> Doctors are NEVER penalized when no actual casualty event occurs during their assigned period. Preparedness is evaluated through drills, simulations, triage training, and disaster exercises (or marked N/O when no opportunity existed).
      </div>

      ${can("record_daily") ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${traumaOnly ? "Log Trauma Preparedness Drill / Mass-Casualty Exercise" : "Record Casualty & Emergency Management Participation"}</h2>
            <p class="card-sub">Linked across Casualty &amp; Trauma Preparedness modules without double-counting in operational score.</p>
          </div>
        </div>
        <form id="casualty-form" onsubmit="TPU_APP.saveCasualty(event)">
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Doctor *</label>
              <select class="form-control" name="doctorId" required>
                ${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Date of Activity *</label>
              <input class="form-control" type="date" name="date" required value="${todayISO()}"/>
            </div>
            <div class="form-group">
              <label class="form-label">Activity Type *</label>
              <select class="form-control" name="activityType">
                ${(traumaOnly ? ["Preparedness Drill", "Simulation", "Emergency Response"] : ["Actual Casualty", "Emergency Response", "Simulation", "Preparedness Drill"]).map((t) => `<option value="${t}">${t}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Assigned Role *</label>
              <input class="form-control" name="role" required placeholder="e.g., Triage Officer, Stabilization Lead"/>
            </div>
            <div class="form-group" style="display:flex;align-items:flex-end;">
              <label class="check-item" style="width:100%;">
                <input type="checkbox" name="isMassCasualty" ${traumaOnly ? "checked" : ""}/>
                <strong>Mass-Casualty Incident / Disaster Preparedness Exercise</strong>
              </label>
            </div>
          </div>

          <div class="mt-1 mb-1"><strong>Performance Evaluation Criteria (1–5 or N/O)</strong></div>
          <div class="form-grid-3">
            ${TPU_CONFIG.CASUALTY_CRITERIA.map((cr, idx) => `
              <div class="form-group">
                <label class="form-label">${esc(cr)}</label>
                <select class="form-control" name="cr_${idx}">
                  <option value="5">5 – Excellent</option>
                  <option value="4" selected>4 – Good</option>
                  <option value="3">3 – Satisfactory</option>
                  <option value="2">2 – Needs improvement</option>
                  <option value="1">1 – Poor</option>
                  <option value="NO">N/O – Not Observed</option>
                </select>
              </div>`).join("")}
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Doctor's Specific Contribution *</label>
              <textarea class="form-control" name="contribution" rows="2" required placeholder="Describe triage, stabilization, leadership, or coordination contribution..."></textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Supervisor Observations</label>
              <textarea class="form-control" name="observations" rows="2" placeholder="Strengths & areas for follow-up drills..."></textarea>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Save Casualty / Preparedness Record</button>
        </form>
      </div>` : ""}

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${traumaOnly ? "Mass-Casualty & Disaster Preparedness Exercises" : "Casualty & Emergency Response Log"} (${list.length})</h2>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Doctor</th><th>Type</th><th>Role</th><th>Score</th><th>Specific Contribution &amp; Observations</th><th>Evaluator</th><th>Sync</th></tr></thead>
            <tbody>
              ${list.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map((c) => {
                const vals = Object.values(c.ratings || {}).filter((v) => v !== "NO" && !isNaN(Number(v))).map(Number);
                const pct = vals.length ? TPU_SCORING.round1((vals.reduce((x,y)=>x+y,0)/vals.length/5)*100) : null;
                return `
                  <tr>
                    <td class="mono">${esc(c.date)}</td>
                    <td><strong>${esc(staffName(c.doctorId))}</strong></td>
                    <td>
                      <span class="badge ${c.activityType === "Actual Casualty" ? "badge-red" : "badge-blue"}">${esc(c.activityType)}</span>
                      ${c.isMassCasualty ? `<div><span class="badge badge-amber" style="margin-top:3px;">Mass-Casualty / Disaster</span></div>` : ""}
                    </td>
                    <td>${esc(c.role)}</td>
                    <td>${scoreBadge(pct)}</td>
                    <td><div>${esc(c.contribution)}</div><div class="text-sm muted">${esc(c.observations || "")}</div></td>
                    <td>${esc(c.evaluatorName || "-")}</td>
                    <td>${syncOriginBadge(c)}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  async function saveCasualty(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const ratings = {};
    TPU_CONFIG.CASUALTY_CRITERIA.forEach((cr, idx) => {
      const val = fd.get(`cr_${idx}`);
      ratings[cr] = val === "NO" ? "NO" : Number(val);
    });
    const rec = {
      doctorId: fd.get("doctorId"),
      date: fd.get("date"),
      activityType: fd.get("activityType"),
      isMassCasualty: !!fd.get("isMassCasualty"),
      role: fd.get("role").trim(),
      ratings,
      contribution: fd.get("contribution").trim(),
      observations: fd.get("observations").trim(),
      evaluatorName: state.user.fullName
    };
    await TPU_DB.put("casualties", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "CASUALTY_LOGGED", `${staffName(rec.doctorId)} - ${rec.activityType}`);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Casualty / Preparedness record saved!", "success");
  }

  // ==================== 7. PRIVATE WING PARTICIPATION ====================
  function viewPrivateWing() {
    const staff = getVisibleStaff();
    const pwList = (state.data.privateWing || []).filter((p) => state.user.role !== "DOCTOR" || p.doctorId === state.user.linkedDoctorId);

    const totalAssigned = pwList.length;
    const totalAttended = pwList.filter((p) => p.attendanceStatus === "Present" || p.attendanceStatus === "Late Arrival").length;
    const attPct = totalAssigned ? TPU_SCORING.round1((totalAttended / totalAssigned) * 100) : null;
    const totalActs = pwList.reduce((acc, p) => acc + ((p.clinicalActivities || []).length), 0);
    const allConduct = pwList.flatMap((p) => Object.values(p.conductRatings || {}).filter((v) => !isNaN(Number(v))).map(Number));
    const avgScore = allConduct.length ? TPU_SCORING.round1((allConduct.reduce((a,b)=>a+b,0)/allConduct.length/5)*100) : null;

    // Cross-unit totals
    const mainCount = (state.data.activities || []).filter((a) => a.unit === "Main Hospital").length;
    const tpuCount = (state.data.activities || []).filter((a) => a.unit === "Trauma Preparedness Unit").length;
    const casCount = (state.data.casualties || []).length;

    return `
      <div class="alert alert-info">
        <strong>Private Wing Integration Policy:</strong> Private Wing duties are integrated into overall Clinical Activity Participation &amp; Assigned Responsibilities <strong>without double-counting</strong> activities logged in Main Hospital or TPU. Do not enter identifiable patient details.
      </div>

      <div class="grid-4 mb-2">
        <div class="kpi-card"><div class="kpi-label">Assigned Duties</div><div class="kpi-value">${totalAssigned}</div><div class="kpi-sub">Attended: ${totalAttended}</div></div>
        <div class="kpi-card green"><div class="kpi-label">PW Attendance Rate</div><div class="kpi-value">${attPct !== null ? attPct + "%" : "N/A"}</div><div class="kpi-sub">Private Wing Shifts</div></div>
        <div class="kpi-card"><div class="kpi-label">Clinical Activities</div><div class="kpi-value">${totalActs}</div><div class="kpi-sub">Completed items logged</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Conduct Score</div><div class="kpi-value">${avgScore !== null ? avgScore + "%" : "N/A"}</div><div class="kpi-sub">6 conduct indicators</div></div>
      </div>

      <div class="card">
        <div class="card-header"><h2 class="card-title">Cross-Unit Participation Comparison (Unit-Wide)</h2></div>
        ${TPU_CHARTS.horizontalBars([
          { label: "Main Hospital Activities", value: mainCount, color: "#1e4b85" },
          { label: "Trauma Preparedness Unit Activities", value: tpuCount, color: "#0f2544" },
          { label: "Casualty & Emergency Management", value: casCount, color: "#b76e00" },
          { label: "Private Wing Participation", value: totalAssigned, color: "#1b7a46" }
        ], " logs", Math.max(5, mainCount, tpuCount, casCount, totalAssigned))}
      </div>

      ${can("record_daily") ? `
      <div class="card">
        <div class="card-header"><h2 class="card-title">Record Private Wing Duty &amp; Clinical Participation</h2></div>
        <form id="pw-form" onsubmit="TPU_APP.savePrivateWing(event)">
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Doctor *</label>
              <select class="form-control" name="doctorId" required>
                ${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Duty Date *</label>
              <input class="form-control" type="date" name="date" required value="${todayISO()}"/>
            </div>
            <div class="form-group">
              <label class="form-label">Assigned Shift *</label>
              <input class="form-control" name="shift" required value="Evening (16:00–20:00)"/>
            </div>
            <div class="form-group">
              <label class="form-label">Scheduled Duty Hours</label>
              <input class="form-control" type="number" step="0.5" name="scheduledHours" value="4"/>
            </div>
            <div class="form-group">
              <label class="form-label">Actual Arrival / Departure</label>
              <div class="flex-row" style="gap:6px;">
                <input class="form-control" type="time" name="arrivalTime" value="16:00"/>
                <input class="form-control" type="time" name="departureTime" value="20:00"/>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Attendance Status</label>
              <select class="form-control" name="attendanceStatus">
                ${["Present", "Late Arrival", "Early Departure", "Absent", "Authorized Leave"].map((st) => `<option value="${st}">${st}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="form-group mt-1">
            <label class="form-label">B. Clinical Participation in Private Wing</label>
            <div class="checkbox-grid">
              ${TPU_CONFIG.PRIVATE_WING_CLINICAL.map((it) => `<label class="check-item"><input type="checkbox" name="clinicalActivities" value="${esc(it)}" checked/> ${esc(it)}</label>`).join("")}
            </div>
          </div>

          <div class="mt-1 mb-1"><strong>C. Professional Conduct Ratings (1–5)</strong></div>
          <div class="form-grid-3">
            ${TPU_CONFIG.PRIVATE_WING_CONDUCT.map((c, idx) => `
              <div class="form-group">
                <label class="form-label">${esc(c)}</label>
                <select class="form-control" name="cond_${idx}">
                  <option value="5">5 – Excellent</option>
                  <option value="4" selected>4 – Good</option>
                  <option value="3">3 – Satisfactory</option>
                  <option value="2">2 – Needs improvement</option>
                  <option value="1">1 – Poor</option>
                </select>
              </div>`).join("")}
          </div>

          <div class="form-grid">
            <div class="form-group"><label class="form-label">Outstanding Responsibilities</label><input class="form-control" name="outstandingTasks" value="None"/></div>
            <div class="form-group"><label class="form-label">Identified Performance Gaps</label><input class="form-control" name="performanceGaps" value="None"/></div>
            <div class="form-group full"><label class="form-label">Supervisor Comments &amp; Observations</label><textarea class="form-control" name="comments" rows="2"></textarea></div>
          </div>
          <button type="submit" class="btn btn-primary">Save Private Wing Record</button>
        </form>
      </div>` : ""}

      <div class="card">
        <div class="card-header"><h2 class="card-title">Private Wing Duty Records (${pwList.length})</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Doctor</th><th>Shift / Hours</th><th>Status</th><th>Activities</th><th>Conduct</th><th>Outstanding / Gaps</th><th>Supervisor</th><th>Sync</th></tr></thead>
            <tbody>
              ${pwList.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map((p) => {
                const vals = Object.values(p.conductRatings || {}).map(Number).filter((n)=>!isNaN(n));
                const sc = vals.length ? TPU_SCORING.round1((vals.reduce((a,b)=>a+b,0)/vals.length/5)*100) : null;
                return `
                  <tr>
                    <td class="mono">${esc(p.date)}</td>
                    <td><strong>${esc(staffName(p.doctorId))}</strong></td>
                    <td>${esc(p.shift)} (${p.scheduledHours}h)</td>
                    <td><span class="badge ${p.attendanceStatus === "Present" ? "badge-green" : "badge-amber"}">${esc(p.attendanceStatus)}</span></td>
                    <td>${(p.clinicalActivities || []).length} items</td>
                    <td>${scoreBadge(sc)}</td>
                    <td class="text-sm"><div><strong>Out:</strong> ${esc(p.outstandingTasks || "None")}</div><div><strong>Gap:</strong> ${esc(p.performanceGaps || "None")}</div></td>
                    <td>${esc(p.supervisor || p.evaluatorName)}</td>
                    <td>${syncOriginBadge(p)}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  async function savePrivateWing(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const conductRatings = {};
    TPU_CONFIG.PRIVATE_WING_CONDUCT.forEach((c, idx) => {
      conductRatings[c] = Number(fd.get(`cond_${idx}`));
    });
    const rec = {
      doctorId: fd.get("doctorId"),
      date: fd.get("date"),
      shift: fd.get("shift").trim(),
      scheduledHours: Number(fd.get("scheduledHours") || 4),
      arrivalTime: fd.get("arrivalTime"),
      departureTime: fd.get("departureTime"),
      attendanceStatus: fd.get("attendanceStatus"),
      supervisor: state.user.fullName,
      clinicalActivities: fd.getAll("clinicalActivities"),
      conductRatings,
      outstandingTasks: fd.get("outstandingTasks").trim() || "None",
      performanceGaps: fd.get("performanceGaps").trim() || "None",
      comments: fd.get("comments").trim(),
      evaluatorName: state.user.fullName
    };
    await TPU_DB.put("privateWing", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "PRIVATE_WING_LOGGED", `${staffName(rec.doctorId)} on ${rec.date}`);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Private Wing duty saved!", "success");
  }

  // ==================== 8. SIX-DOMAIN CLINICAL COMPETENCY ASSESSMENT (80 ITEMS) ====================
  function ensureAssessmentDraft() {
    if (!state.assessmentDraft) {
      const staff = getVisibleStaff();
      state.assessmentDraft = {
        doctorId: state.selectedDoctorId || (staff[0] && staff[0].id) || "",
        period: new Date().toISOString().slice(0, 7),
        date: todayISO(),
        ratings: {},
        itemComments: {},
        supervisorFeedback: "",
        status: "Pending Review"
      };
    }
    return state.assessmentDraft;
  }

  function viewCompetency() {
    const staff = getVisibleStaff();
    const existing = (state.data.assessments || [])
      .filter((a) => state.user.role !== "DOCTOR" || a.doctorId === state.user.linkedDoctorId)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    let editorHtml = "";
    if (can("conduct_assessment")) {
      const draft = ensureAssessmentDraft();
      const liveScore = TPU_SCORING.scoreAssessment(draft, state.settings);
      const dom = TPU_CONFIG.COMPETENCY_DOMAINS[state.assessmentDomainIdx] || TPU_CONFIG.COMPETENCY_DOMAINS[0];
      const domScore = liveScore.domains[state.assessmentDomainIdx];

      editorHtml = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Conduct Six-Domain Clinical Competency Assessment (80 Standardized Items)</h2>
              <p class="card-sub">Scale: 1 (Poor) to 5 (Excellent) + N/O (Excluded from denominator). Supporting comment required for ratings of 1 or 5.</p>
            </div>
            <div class="flex-row">
              <span class="badge ${liveScore.insufficientData ? "badge-amber" : "badge-green"}">
                Observed Coverage: ${liveScore.overallCoverage}% (${liveScore.totalObserved}/${liveScore.totalItems})
              </span>
              <span class="badge badge-navy">
                Live Weighted Score: ${liveScore.competencyScore !== null ? liveScore.competencyScore + "%" : "Insufficient Data (<" + (state.settings.minCoveragePercent || 40) + "%)"}
              </span>
            </div>
          </div>

          <div class="form-grid-3 mb-2">
            <div class="form-group">
              <label class="form-label">Doctor Being Assessed</label>
              <select class="form-control" onchange="TPU_APP.updateDraftField('doctorId', this.value)">
                ${staff.map((s) => `<option value="${s.id}" ${draft.doctorId === s.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Assessment Period (YYYY-MM)</label>
              <input class="form-control" type="month" value="${esc(draft.period)}" onchange="TPU_APP.updateDraftField('period', this.value)"/>
            </div>
            <div class="form-group">
              <label class="form-label">Quick Actions</label>
              <div class="flex-row">
                <button type="button" class="btn btn-secondary btn-sm" onclick="TPU_APP.fillDomainDefault(4)">Fill Domain = 4</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="TPU_APP.fillDomainDefault(3)">Fill Domain = 3</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="TPU_APP.resetDraft()">New Blank</button>
              </div>
            </div>
          </div>

          <div class="tabs">
            ${TPU_CONFIG.COMPETENCY_DOMAINS.map((d, idx) => {
              const ds = liveScore.domains[idx];
              return `<button class="tab-btn ${idx === state.assessmentDomainIdx ? "active" : ""}" onclick="TPU_APP.setAssessmentDomain(${idx})">
                ${idx + 1}. ${esc(d.shortName)} (${ds.weight}%) · ${ds.score !== null ? ds.score + "%" : "N/O"}
              </button>`;
            }).join("")}
          </div>

          <div class="alert alert-info" style="font-size:12.5px;">
            <strong>Domain ${state.assessmentDomainIdx + 1}: ${esc(dom.name)}</strong> (Weight: ${domScore.weight}%) ·
            Observed: ${domScore.observedCount}/${domScore.totalCount} (${domScore.coverage}%) ·
            Score: <strong>${domScore.score !== null ? domScore.score + "%" : "N/O"}</strong>
            <div class="text-sm muted">Assessment Methods: ${esc(dom.methods.join(" · "))}</div>
          </div>

          <div>
            ${dom.items.map((it, i) => {
              const val = draft.ratings[it.id];
              const needsComment = val === 1 || val === 5;
              const comm = draft.itemComments[it.id] || "";
              return `
                <div class="rating-row ${needsComment && !comm.trim() ? "needs-comment" : ""}">
                  <div class="rating-item-text">
                    <strong>${i + 1}.</strong> ${esc(it.text)}
                    ${needsComment ? `
                      <div class="mt-1">
                        <input class="form-control" style="font-size:12px;" placeholder="Required supporting evidence/comment for rating ${val}..." value="${esc(comm)}" onchange="TPU_APP.setDraftComment('${it.id}', this.value)"/>
                      </div>` : ""}
                  </div>
                  <div class="rating-btns">
                    ${[1, 2, 3, 4, 5, "NO"].map((opt) => `
                      <button type="button" class="rate-btn ${val === opt ? "sel-" + opt : ""}" onclick="TPU_APP.setDraftRating('${it.id}', ${opt === "NO" ? "'NO'" : opt})">
                        ${opt === "NO" ? "N/O" : opt}
                      </button>`).join("")}
                  </div>
                </div>`;
            }).join("")}
          </div>

          <div class="form-group mt-2">
            <label class="form-label">Supervisor Overall Qualitative Feedback *</label>
            <textarea class="form-control" rows="2" onchange="TPU_APP.updateDraftField('supervisorFeedback', this.value)" placeholder="Provide developmental feedback, observed strengths, and coaching recommendations...">${esc(draft.supervisorFeedback)}</textarea>
          </div>

          <div class="space-between mt-2">
            <div class="flex-row">
              ${state.assessmentDomainIdx > 0 ? `<button class="btn btn-secondary" onclick="TPU_APP.setAssessmentDomain(${state.assessmentDomainIdx - 1})">← Previous Domain</button>` : ""}
              ${state.assessmentDomainIdx < 5 ? `<button class="btn btn-secondary" onclick="TPU_APP.setAssessmentDomain(${state.assessmentDomainIdx + 1})">Next Domain →</button>` : ""}
            </div>
            <button class="btn btn-success" onclick="TPU_APP.saveAssessment()">Submit &amp; Save Competency Assessment</button>
          </div>
        </div>`;
    }

    const historyHtml = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">Completed Competency Assessments (${existing.length})</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date / Period</th><th>Doctor</th><th>Weighted Score</th><th>Coverage</th><th>Evaluator</th><th>Status</th><th>Doctor Response</th><th>Actions</th></tr></thead>
            <tbody>
              ${existing.map((a) => {
                const sc = TPU_SCORING.scoreAssessment(a, state.settings);
                return `
                  <tr>
                    <td class="mono">${esc(a.period || a.date)}</td>
                    <td><strong>${esc(staffName(a.doctorId))}</strong></td>
                    <td>${scoreBadge(sc.competencyScore)}</td>
                    <td>${sc.overallCoverage}% (${sc.totalObserved}/${sc.totalItems})</td>
                    <td>${esc(a.evaluatorName)}</td>
                    <td><span class="badge ${a.status === "Approved" ? "badge-green" : "badge-amber"}">${esc(a.status)}</span></td>
                    <td class="text-sm">${esc(a.doctorComment || "No response yet")}</td>
                    <td>
                      <div class="flex-row" style="gap:4px;">
                        ${can("approve_ipip") && a.status !== "Approved" ? `<button class="btn btn-xs btn-success" onclick="TPU_APP.approveAssessment('${a.id}')">Approve</button>` : ""}
                        ${(state.user.role === "DOCTOR" || can("conduct_assessment")) ? `<button class="btn btn-xs btn-secondary" onclick="TPU_APP.commentOnAssessment('${a.id}')">Doctor Comment</button>` : ""}
                      </div>
                    </td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>`;

    return editorHtml + historyHtml;
  }

  async function saveAssessment() {
    const draft = ensureAssessmentDraft();
    // Validate required comments for 1 or 5
    const missing = [];
    TPU_CONFIG.COMPETENCY_DOMAINS.forEach((dom) => {
      dom.items.forEach((it) => {
        const v = draft.ratings[it.id];
        if ((v === 1 || v === 5) && !(draft.itemComments[it.id] || "").trim()) {
          missing.push(`${dom.shortName}: ${it.text}`);
        }
      });
    });
    if (missing.length > 0) {
      toast(`Supporting comments are mandatory for ratings of 1 or 5 (${missing.length} item(s) missing comments).`, "warn");
      return;
    }

    const sc = TPU_SCORING.scoreAssessment(draft, state.settings);
    if (sc.totalObserved === 0) {
      toast("Rate at least some competency items before submitting.", "warn");
      return;
    }

    const rec = {
      id: "asm_" + TPU_DB.generateUUID().slice(0, 8),
      doctorId: draft.doctorId,
      period: draft.period,
      date: draft.date || todayISO(),
      evaluatorName: state.user.fullName,
      status: can("approve_ipip") ? "Approved" : "Pending Review",
      ratings: { ...draft.ratings },
      itemComments: { ...draft.itemComments },
      supervisorFeedback: draft.supervisorFeedback || "",
      doctorComment: ""
    };

    await TPU_DB.put("assessments", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "ASSESSMENT_SUBMITTED", `${staffName(rec.doctorId)} (${rec.period}) Score: ${sc.competencyScore ?? "Insuff"}% Cov: ${sc.overallCoverage}%`);
    state.assessmentDraft = null;
    state.assessmentDomainIdx = 0;
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Six-domain competency assessment saved!", "success");
  }

  async function approveAssessment(id) {
    const rec = await TPU_DB.getById("assessments", id);
    if (!rec) return;
    rec.status = "Approved";
    rec.approvedBy = state.user.fullName;
    rec.approvedAt = new Date().toISOString();
    await TPU_DB.put("assessments", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "ASSESSMENT_APPROVED", `Approved assessment ${id} for ${staffName(rec.doctorId)}`);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Assessment approved!", "success");
  }

  function commentOnAssessment(id) {
    const existing = (state.data.assessments || []).find((a) => a.id === id);
    if (!existing) return;
    openModal("Doctor Review & Factual Response", `
      <p class="text-sm muted">Assessment Period: <strong>${esc(existing.period)}</strong> · Evaluator: <strong>${esc(existing.evaluatorName)}</strong></p>
      <div class="alert alert-info"><strong>Supervisor Feedback:</strong> ${esc(existing.supervisorFeedback || "None")}</div>
      <div class="form-group">
        <label class="form-label">Your Factual Comments / Request for Review</label>
        <textarea class="form-control" id="doc-comment-txt" rows="3">${esc(existing.doctorComment || "")}</textarea>
      </div>`, `
      <button class="btn btn-secondary" onclick="TPU_APP.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="TPU_APP.saveDoctorComment('${id}')">Save Response</button>`);
  }

  async function saveDoctorComment(id) {
    const rec = await TPU_DB.getById("assessments", id);
    if (!rec) return;
    rec.doctorComment = document.getElementById("doc-comment-txt").value.trim();
    await TPU_DB.put("assessments", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "ASSESSMENT_DOCTOR_COMMENT", `Added response on assessment ${id}`);
    closeModal();
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Response saved to assessment record.", "success");
  }

  // ==================== 9. PERFORMANCE GAP ANALYSIS ====================
  function viewGapAnalysis() {
    const staff = getVisibleStaff();
    const doc = staff.find((s) => s.id === state.selectedDoctorId) || staff[0];
    if (!doc) return `<div class="card"><p class="muted">No staff available.</p></div>`;

    const ev = TPU_SCORING.evaluateDoctor(doc, state.data, state.settings);
    const gap = ev.gapAnalysis;

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Automated Performance Gap Analysis &amp; Coaching Feedback</h2>
            <p class="card-sub">Automatically identifies lowest-scoring competency domains &amp; specific items and maps actionable interventions</p>
          </div>
          ${state.user.role !== "DOCTOR" ? `
            <select class="form-control" style="width:auto;" onchange="TPU_APP.selectDoctor(this.value)">
              ${staff.map((s) => `<option value="${s.id}" ${s.id === doc.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
            </select>` : ""}
        </div>

        <div class="alert alert-info" style="font-size:14px;">
          <strong>Personalized Performance Narrative (${esc(doc.fullName)}):</strong><br/>
          "${esc(gap.narrative)}"
        </div>

        <div class="grid-2">
          <div>
            <h3 class="card-title mb-1">Domain Performance Breakdown</h3>
            ${ev.latestComp ? TPU_CHARTS.horizontalBars(ev.latestComp.domains.map((d) => ({ label: d.name, value: d.score }))) : `<p class="muted">No competency assessment available.</p>`}
          </div>
          <div>
            <h3 class="card-title mb-1">Key Strengths vs. Priority Gaps</h3>
            <div class="alert alert-success">
              <strong>Top Strengths:</strong>
              <ul style="margin:6px 0 0 18px;">
                ${gap.strengths.map((s) => `<li>${esc(s.name)} — <strong>${s.score}%</strong></li>`).join("") || "<li>Insufficient data</li>"}
              </ul>
            </div>
            <div class="alert alert-warn">
              <strong>Lowest-Scoring Domains (Priority Focus):</strong>
              <ul style="margin:6px 0 0 18px;">
                ${gap.weaknesses.map((w) => `<li>${esc(w.name)} — <strong>${w.score}%</strong></li>`).join("") || "<li>Insufficient data</li>"}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Item-Linked Practical Improvement Recommendations</h2>
            <p class="card-sub">Supervisors can convert any recommendation directly into a tracked Individual Performance Improvement Plan (IPIP)</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Domain</th><th>Low-Scoring Competency Item</th><th>Priority</th><th>Recommended Action</th>${can("conduct_assessment") ? "<th>Action</th>" : ""}</tr></thead>
            <tbody>
              ${gap.recommendations.map((r, idx) => `
                <tr>
                  <td><strong>${esc(r.domainName)}</strong></td>
                  <td>${esc(r.itemText)}</td>
                  <td><span class="badge ${r.priority === "High" ? "badge-red" : r.priority === "Medium" ? "badge-amber" : "badge-blue"}">${esc(r.priority)}</span></td>
                  <td>${esc(r.recommendation)}</td>
                  ${can("conduct_assessment") ? `
                    <td><button class="btn btn-xs btn-primary" onclick="TPU_APP.createIPIPFromGap('${doc.id}', ${idx})">+ Create IPIP</button></td>` : ""}
                </tr>`).join("") || `<tr><td colspan="5" class="muted">No performance gaps identified or insufficient observations.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  // ==================== 10. INDIVIDUAL IMPROVEMENT PLANS (IPIP) ====================
  function viewIPIP() {
    const list = (state.data.ipips || []).filter((i) => state.user.role !== "DOCTOR" || i.doctorId === state.user.linkedDoctorId);

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Individual Performance Improvement Plans (IPIP)</h2>
            <p class="card-sub">Structured developmental coaching with measurable follow-up score comparisons</p>
          </div>
          ${can("conduct_assessment") ? `<button class="btn btn-primary" onclick="TPU_APP.openIPIPModal()">+ New Improvement Plan</button>` : ""}
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Doctor</th><th>Identified Gap &amp; Expected Competency</th><th>Intervention</th><th>Supervisor</th><th>Target Date</th><th>Baseline → Follow-Up</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${list.map((ip) => {
                const delta = (ip.baselineScore !== null && ip.followUpScore !== null && ip.baselineScore !== "" && ip.followUpScore !== "")
                  ? Number(ip.followUpScore) - Number(ip.baselineScore)
                  : null;
                return `
                  <tr>
                    <td><strong>${esc(staffName(ip.doctorId))}</strong></td>
                    <td><div><strong>Gap:</strong> ${esc(ip.weakness)}</div><div class="text-sm muted"><strong>Target:</strong> ${esc(ip.expectedCompetency)}</div></td>
                    <td>${esc(ip.intervention)}</td>
                    <td>${esc(ip.supervisor)}</td>
                    <td class="mono">${esc(ip.targetDate)}</td>
                    <td class="mono">
                      ${ip.baselineScore ?? "-"}% → ${ip.followUpScore ?? "-"}%
                      ${delta !== null ? `<span class="badge ${delta > 0 ? "badge-green" : "badge-amber"}">${delta >= 0 ? "+" : ""}${delta}%</span>` : ""}
                    </td>
                    <td>
                      <span class="badge ${ip.status === "Completed" ? "badge-green" : ip.status === "In progress" ? "badge-blue" : "badge-amber"}">${esc(ip.status)}</span>
                      <div class="text-sm muted">${ip.approvedBy ? "Approved: " + esc(ip.approvedBy) : "Awaiting approval"}</div>
                    </td>
                    <td>
                      ${can("conduct_assessment") ? `<button class="btn btn-xs btn-secondary" onclick="TPU_APP.openIPIPModal('${ip.id}')">Update</button>` : ""}
                      ${can("approve_ipip") && !ip.approvedBy ? `<button class="btn btn-xs btn-success" onclick="TPU_APP.approveIPIP('${ip.id}')">Approve</button>` : ""}
                    </td>
                  </tr>`;
              }).join("") || `<tr><td colspan="8" class="muted">No improvement plans recorded.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function openIPIPModal(id = null, preDoc = "", preDomain = "", preWeak = "", preInt = "") {
    const staff = getVisibleStaff();
    const ip = id ? (state.data.ipips || []).find((i) => i.id === id) : {
      doctorId: preDoc || (staff[0] && staff[0].id),
      domainKey: preDomain || "practice_based",
      weakness: preWeak,
      intervention: preInt,
      supervisor: state.user.fullName,
      targetDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      status: "Pending"
    };

    openModal(id ? "Update Improvement Plan (IPIP)" : "Create Individual Improvement Plan", `
      <form id="ipip-form" class="form-grid">
        <input type="hidden" name="id" value="${esc(ip.id || "")}"/>
        <div class="form-group">
          <label class="form-label">Doctor *</label>
          <select class="form-control" name="doctorId" required>
            ${staff.map((s) => `<option value="${s.id}" ${ip.doctorId === s.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Competency Domain</label>
          <select class="form-control" name="domainKey">
            ${TPU_CONFIG.COMPETENCY_DOMAINS.map((d) => `<option value="${d.key}" ${ip.domainKey === d.key ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group full">
          <label class="form-label">Identified Weakness / Gap *</label>
          <input class="form-control" name="weakness" required value="${esc(ip.weakness || "")}"/>
        </div>
        <div class="form-group full">
          <label class="form-label">Expected Competency Standard *</label>
          <input class="form-control" name="expectedCompetency" required value="${esc(ip.expectedCompetency || "Demonstrate satisfactory (>=75%) performance on follow-up review")}"/>
        </div>
        <div class="form-group full">
          <label class="form-label">Recommended Intervention *</label>
          <textarea class="form-control" name="intervention" rows="2" required>${esc(ip.intervention || "")}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Responsible Supervisor / Mentor</label>
          <input class="form-control" name="supervisor" value="${esc(ip.supervisor || state.user.fullName)}"/>
        </div>
        <div class="form-group">
          <label class="form-label">Target Review Date</label>
          <input class="form-control" type="date" name="targetDate" value="${esc(ip.targetDate || todayISO())}"/>
        </div>
        <div class="form-group">
          <label class="form-label">Progress Status</label>
          <select class="form-control" name="status">
            ${["Pending", "In progress", "Completed"].map((st) => `<option value="${st}" ${ip.status === st ? "selected" : ""}>${st}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Baseline Score (%) / Follow-Up Score (%)</label>
          <div class="flex-row" style="gap:6px;">
            <input class="form-control" type="number" name="baselineScore" placeholder="Baseline %" value="${esc(ip.baselineScore ?? "")}"/>
            <input class="form-control" type="number" name="followUpScore" placeholder="Follow-up %" value="${esc(ip.followUpScore ?? "")}"/>
          </div>
        </div>
        <div class="form-group full">
          <label class="form-label">Follow-Up Assessment Notes &amp; Improvement Achieved</label>
          <textarea class="form-control" name="followUpNotes" rows="2">${esc(ip.followUpNotes || "")}</textarea>
        </div>
      </form>`, `
      <button class="btn btn-secondary" onclick="TPU_APP.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="TPU_APP.saveIPIP()">Save Plan</button>`);
  }

  async function saveIPIP() {
    const form = document.getElementById("ipip-form");
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    const id = fd.get("id") || undefined;
    const existing = id ? await TPU_DB.getById("ipips", id) : {};
    const rec = {
      ...existing,
      id: id || "ipip_" + TPU_DB.generateUUID().slice(0, 8),
      doctorId: fd.get("doctorId"),
      domainKey: fd.get("domainKey"),
      weakness: fd.get("weakness").trim(),
      expectedCompetency: fd.get("expectedCompetency").trim(),
      intervention: fd.get("intervention").trim(),
      supervisor: fd.get("supervisor").trim(),
      targetDate: fd.get("targetDate"),
      status: fd.get("status"),
      baselineScore: fd.get("baselineScore") !== "" ? Number(fd.get("baselineScore")) : null,
      followUpScore: fd.get("followUpScore") !== "" ? Number(fd.get("followUpScore")) : null,
      followUpNotes: fd.get("followUpNotes").trim(),
      approvedBy: existing.approvedBy || (can("approve_ipip") ? state.user.fullName : "")
    };
    await TPU_DB.put("ipips", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "IPIP_SAVED", `${staffName(rec.doctorId)}: ${rec.weakness} [${rec.status}]`);
    closeModal();
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Individual Improvement Plan saved!", "success");
  }

  async function approveIPIP(id) {
    const rec = await TPU_DB.getById("ipips", id);
    if (!rec) return;
    rec.approvedBy = state.user.fullName;
    await TPU_DB.put("ipips", rec);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("IPIP approved by Unit Head.", "success");
  }

  // ==================== 11. CPD AND TRAINING ====================
  function viewCPD() {
    const staff = getVisibleStaff();
    const list = (state.data.cpd || []).filter((c) => state.user.role !== "DOCTOR" || c.doctorId === state.user.linkedDoctorId);

    return `
      ${(can("record_daily") || can("log_own_cpd")) ? `
      <div class="card">
        <div class="card-header"><h2 class="card-title">Log Continuing Professional Development (CPD) &amp; Training</h2></div>
        <form class="form-grid-3" onsubmit="TPU_APP.saveCPD(event)">
          <div class="form-group">
            <label class="form-label">Doctor *</label>
            <select class="form-control" name="doctorId" required>
              ${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Date *</label>
            <input class="form-control" type="date" name="date" required value="${todayISO()}"/>
          </div>
          <div class="form-group">
            <label class="form-label">Category *</label>
            <select class="form-control" name="category">
              ${["CME / Conference", "Training / Workshop", "Journal Club", "Teaching Session", "Research Seminar", "Academic Activity"].map((c) => `<option value="${c}">${c}</option>`).join("")}
            </select>
          </div>
          <div class="form-group" style="grid-column:span 2;">
            <label class="form-label">Topic / Course Title *</label>
            <input class="form-control" name="title" required placeholder="e.g., Mass-Casualty Triage Command Workshop"/>
          </div>
          <div class="form-group">
            <label class="form-label">Credit Hours</label>
            <input class="form-control" type="number" step="0.5" name="hours" value="2"/>
          </div>
          <div class="form-group full">
            <label class="form-label">Notes / Verification</label>
            <input class="form-control" name="notes" placeholder="Certificate details or learning reflection..."/>
          </div>
          <div class="form-group full"><button type="submit" class="btn btn-primary">Save CPD Log</button></div>
        </form>
      </div>` : ""}

      <div class="card">
        <div class="card-header"><h2 class="card-title">CPD &amp; Academic Training Portfolio (${list.length} logs · ${list.reduce((a,b)=>a+(Number(b.hours)||0),0)} total hrs)</h2></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Doctor</th><th>Category</th><th>Title</th><th>Hours</th><th>Notes</th><th>Sync</th></tr></thead>
            <tbody>
              ${list.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map((c) => `
                <tr>
                  <td class="mono">${esc(c.date)}</td>
                  <td><strong>${esc(staffName(c.doctorId))}</strong></td>
                  <td><span class="badge badge-navy">${esc(c.category)}</span></td>
                  <td>${esc(c.title)}</td>
                  <td class="mono">${c.hours}h</td>
                  <td class="text-sm">${esc(c.notes || "-")}</td>
                  <td>${syncOriginBadge(c)}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  async function saveCPD(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const rec = {
      doctorId: fd.get("doctorId"),
      date: fd.get("date"),
      category: fd.get("category"),
      title: fd.get("title").trim(),
      hours: Number(fd.get("hours") || 1),
      notes: fd.get("notes").trim(),
      evaluatorName: state.user.fullName
    };
    await TPU_DB.put("cpd", rec);
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("CPD activity recorded!", "success");
  }

  // ==================== 12. QI, RESEARCH & CLINICAL GOVERNANCE HUB ====================
  function viewQIAndGovernance() {
    const staff = getVisibleStaff();
    const gov = (state.data.governance || []).filter((g) => state.user.role !== "DOCTOR" || g.doctorId === state.user.linkedDoctorId);
    const qi = (state.data.qiResearch || []).filter((q) => state.user.role !== "DOCTOR" || q.doctorId === state.user.linkedDoctorId);

    return `
      <div class="alert alert-info">
        <strong>Evidence Integrity Rule:</strong> Workplace-based assessments (Mini-CEX, DOPS, CBD, 360-degree Multisource Feedback, and Supervisor Appraisals) provide structured supporting evidence for competency reviews and are <strong>not double-counted</strong> in the weighted final score.
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Workplace-Based Assessments (Mini-CEX, DOPS, CBD, 360°)</h2>
          </div>
          ${can("conduct_assessment") ? `
          <form class="form-grid mb-2" onsubmit="TPU_APP.saveGovernance(event)">
            <div class="form-group">
              <label class="form-label">Doctor</label>
              <select class="form-control" name="doctorId">${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)}</option>`).join("")}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Assessment Tool</label>
              <select class="form-control" name="type">
                ${["Mini-CEX", "DOPS", "CBD", "360-Feedback", "Supervisor Appraisal"].map((t) => `<option value="${t}">${t}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Encounter / Procedure / Case Title *</label>
              <input class="form-control" name="title" required placeholder="Brief non-identifiable clinical scenario"/>
            </div>
            <div class="form-group">
              <label class="form-label">Overall Rating (1–5)</label>
              <select class="form-control" name="rating">
                ${[5,4,3,2,1].map((n) => `<option value="${n}" ${n===4?"selected":""}>${n} – ${TPU_CONFIG.RATING_SCALE[n-1].label}</option>`).join("")}
              </select>
            </div>
            <div class="form-group full">
              <label class="form-label">Structured Findings &amp; Feedback *</label>
              <textarea class="form-control" name="details" rows="2" required placeholder="History, exam, clinical reasoning, procedural safety, or multisource peer comments..."></textarea>
            </div>
            <div class="form-group full"><button type="submit" class="btn btn-primary btn-sm">Record Governance Assessment</button></div>
          </form>` : ""}

          <div class="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Doctor</th><th>Tool</th><th>Rating</th><th>Summary</th></tr></thead>
              <tbody>
                ${gov.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map((g) => `
                  <tr>
                    <td class="mono">${esc(g.date)}</td>
                    <td><strong>${esc(staffName(g.doctorId))}</strong></td>
                    <td><span class="badge badge-navy">${esc(g.type)}</span></td>
                    <td><strong>${g.rating}/5</strong></td>
                    <td class="text-sm"><strong>${esc(g.title)}</strong><div class="muted">${esc(g.details)}</div><div class="muted">By: ${esc(g.assessor)}</div></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h2 class="card-title">Quality Improvement (QI), Audits &amp; Research</h2></div>
          ${(can("record_daily") || can("log_own_cpd")) ? `
          <form class="form-grid mb-2" onsubmit="TPU_APP.saveQI(event)">
            <div class="form-group">
              <label class="form-label">Doctor</label>
              <select class="form-control" name="doctorId">${staff.map((s) => `<option value="${s.id}">${esc(s.fullName)}</option>`).join("")}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Type</label>
              <select class="form-control" name="type">
                ${["Clinical Audit", "Quality Improvement", "Operational Research", "Case Review"].map((t) => `<option value="${t}">${t}</option>`).join("")}
              </select>
            </div>
            <div class="form-group full">
              <label class="form-label">Project / Audit Title *</label>
              <input class="form-control" name="title" required/>
            </div>
            <div class="form-group">
              <label class="form-label">Doctor's Role</label>
              <input class="form-control" name="role" value="Co-Investigator"/>
            </div>
            <div class="form-group">
              <label class="form-label">Status</label>
              <select class="form-control" name="status"><option>In Progress</option><option>Completed</option><option>Proposed</option></select>
            </div>
            <div class="form-group full">
              <label class="form-label">Impact / Findings Summary</label>
              <textarea class="form-control" name="summary" rows="2"></textarea>
            </div>
            <div class="form-group full"><button type="submit" class="btn btn-primary btn-sm">Add QI / Research Record</button></div>
          </form>` : ""}

          <div class="table-wrap">
            <table>
              <thead><tr><th>Doctor</th><th>Type</th><th>Title &amp; Impact</th><th>Status</th></tr></thead>
              <tbody>
                ${qi.map((q) => `
                  <tr>
                    <td><strong>${esc(staffName(q.doctorId))}</strong></td>
                    <td><span class="badge badge-blue">${esc(q.type)}</span></td>
                    <td class="text-sm"><strong>${esc(q.title)}</strong><div class="muted">${esc(q.summary || "")}</div></td>
                    <td><span class="badge ${q.status === "Completed" ? "badge-green" : "badge-amber"}">${esc(q.status)}</span></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  async function saveGovernance(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    await TPU_DB.put("governance", {
      doctorId: fd.get("doctorId"),
      date: todayISO(),
      type: fd.get("type"),
      title: fd.get("title").trim(),
      rating: Number(fd.get("rating")),
      details: fd.get("details").trim(),
      assessor: state.user.fullName
    });
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Clinical governance assessment saved!", "success");
  }

  async function saveQI(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    await TPU_DB.put("qiResearch", {
      doctorId: fd.get("doctorId"),
      date: todayISO(),
      type: fd.get("type"),
      title: fd.get("title").trim(),
      role: fd.get("role").trim(),
      status: fd.get("status"),
      summary: fd.get("summary").trim()
    });
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("QI / Research record saved!", "success");
  }

  // ==================== 13. PERFORMANCE REPORTS (11 TYPES, PDF/EXCEL/CSV) ====================
  function viewReports() {
    const staff = getVisibleStaff();
    const doctorFilter = state.user.role === "DOCTOR" ? state.user.linkedDoctorId : state.filters.reportDoctor;
    const report = TPU_REPORTS.buildReportData(state.filters.reportType, state.data, state.settings, {
      doctorId: doctorFilter,
      currentUser: state.user
    });

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Official Performance &amp; Clinical Governance Reports</h2>
            <p class="card-sub">Includes reporting dates, evaluator identity, scoring methodology, approval status &amp; developer attribution</p>
          </div>
          <div class="flex-row">
            <button class="btn btn-primary" onclick="TPU_APP.exportCurrentReport('pdf')">🖨️ Print / PDF</button>
            <button class="btn btn-success" onclick="TPU_APP.exportCurrentReport('excel')">📊 Export Excel (.xls)</button>
            <button class="btn btn-secondary" onclick="TPU_APP.exportCurrentReport('csv')">📄 Export CSV</button>
          </div>
        </div>

        <div class="form-grid mb-2">
          <div class="form-group">
            <label class="form-label">Select Report Type (11 Official Formats)</label>
            <select class="form-control" onchange="TPU_APP.setFilter('reportType', this.value)">
              ${TPU_REPORTS.REPORT_TYPES.map((rt) => `<option value="${rt.key}" ${state.filters.reportType === rt.key ? "selected" : ""}>${esc(rt.name)}</option>`).join("")}
            </select>
          </div>
          ${state.user.role !== "DOCTOR" ? `
          <div class="form-group">
            <label class="form-label">Filter by Doctor</label>
            <select class="form-control" onchange="TPU_APP.setFilter('reportDoctor', this.value)">
              <option value="ALL">All Staff Doctors</option>
              ${staff.map((s) => `<option value="${s.id}" ${state.filters.reportDoctor === s.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
            </select>
          </div>` : ""}
        </div>

        <div class="alert alert-info text-sm">
          <strong>${esc(report.title)}</strong> · Generated: ${esc(report.generatedAt)} · Prepared by: ${esc(report.evaluator)}<br/>
          ${esc(report.summaryNote)}
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr>${report.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${report.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${report.headers.length}" class="muted">No records available for this report.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function exportCurrentReport(fmt) {
    const doctorFilter = state.user.role === "DOCTOR" ? state.user.linkedDoctorId : state.filters.reportDoctor;
    const report = TPU_REPORTS.buildReportData(state.filters.reportType, state.data, state.settings, {
      doctorId: doctorFilter,
      currentUser: state.user
    });
    if (fmt === "csv") TPU_REPORTS.exportCSV(report);
    else if (fmt === "excel") TPU_REPORTS.exportExcel(report);
    else TPU_REPORTS.exportPrintPDF(report);
  }

  // ==================== 14. USER MANAGEMENT & AUDIT LOG ====================
  function viewUsers() {
    const users = state.data.users || [];
    const logs = (state.data.auditLogs || []).slice().sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || "")).slice(0, 60);

    return `
      ${can("manage_users") ? `
      <div class="alert alert-info">
        <strong>Super Administrator Supervisor Provisioning:</strong> Create custom supervisor accounts with official Ethiopian Military Ranks below. Newly created supervisors immediately sync to all devices and appear in the <strong>Assigned Supervisor</strong> dropdown. Click <strong>Copy Invite</strong> to send a supervisor their login credentials and 1-click app link via WhatsApp or Telegram.
      </div>` : ""}

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">System Users &amp; Five-Role Access Control (${users.length})</h2>
              <p class="card-sub">Manage Admin, Unit Head, Custom Supervisors, Doctors &amp; Hospital Management</p>
            </div>
            ${can("manage_users") ? `
            <div class="flex-row">
              <button class="btn btn-success btn-sm" onclick="TPU_APP.openUserModal(null, 'SUPERVISOR')">+ Create Custom Supervisor</button>
              <button class="btn btn-primary btn-sm" onclick="TPU_APP.openUserModal(null, 'DOCTOR')">+ Add Other Role</button>
            </div>` : ""}
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Rank &amp; Name</th><th>Username</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${users.map((u) => `
                  <tr>
                    <td>
                      <strong>${esc(u.fullName)}</strong>
                      <div class="text-sm muted">${esc(u.rank || "")}${u.title ? " · " + esc(u.title) : ""}</div>
                    </td>
                    <td class="mono">${esc(u.username)}</td>
                    <td><span class="badge ${u.role === "SUPER_ADMIN" ? "badge-red" : u.role === "SUPERVISOR" ? "badge-blue" : "badge-navy"}">${esc(TPU_CONFIG.ROLES[u.role]?.label || u.role)}</span></td>
                    <td><span class="badge ${u.active !== false ? "badge-green" : "badge-grey"}">${u.active !== false ? "Active" : "Disabled"}</span></td>
                    <td>
                      ${can("manage_users") ? `
                        <div class="flex-row" style="gap:4px;">
                          <button class="btn btn-xs btn-secondary" onclick="TPU_APP.openUserModal('${u.id}')">Edit</button>
                          <button class="btn btn-xs btn-primary" onclick="TPU_APP.copyUserInvite('${u.id}')" title="Copy login credentials & app link to send to supervisor">Copy Invite</button>
                          ${u.id !== state.user.id ? `<button class="btn btn-xs btn-danger" onclick="TPU_APP.deleteUser('${u.id}')" title="Delete this account">Delete</button>` : ""}
                        </div>` : "-"}
                    </td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h2 class="card-title">Immutable Security &amp; Governance Audit Trail</h2></div>
          <div class="table-wrap" style="max-height:420px;overflow-y:auto;">
            <table>
              <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>
                ${logs.map((l) => `
                  <tr>
                    <td class="mono" style="font-size:11px;">${new Date(l.timestamp).toLocaleString()}</td>
                    <td class="text-sm"><strong>${esc(l.actor)}</strong><div class="muted">${esc(l.role)}</div></td>
                    <td><span class="badge badge-grey">${esc(l.action)}</span></td>
                    <td class="text-sm">${esc(l.details)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  function openUserModal(id = null, defaultRole = "SUPERVISOR") {
    const u = id ? (state.data.users || []).find((x) => x.id === id) : { role: defaultRole, rank: "Major (ሻለቃ)", title: defaultRole === "SUPERVISOR" ? "TPU Clinical Supervisor" : "", active: true };
    const staff = state.data.staff || [];
    const modalTitle = id ? "Edit User / Supervisor Account" : (defaultRole === "SUPERVISOR" ? "Create Custom Supervisor Account" : "Create New User Account");

    openModal(modalTitle, `
      <form id="user-form" class="form-grid">
        <input type="hidden" name="id" value="${esc(u.id || "")}"/>
        <div class="form-group">
          <label class="form-label">Ethiopian Military Rank *</label>
          <select class="form-control" name="rank" required>
            ${TPU_CONFIG.MILITARY_RANKS.map((rk) => `<option value="${esc(rk.label)}" ${(u.rank || "Major (ሻለቃ)") === rk.label ? "selected" : ""}>${esc(rk.label)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Full Name (with Rank Prefix) *</label>
          <input class="form-control" name="fullName" required value="${esc(u.fullName || "")}" placeholder="e.g., Maj. Dr. Solomon Desta"/>
        </div>
        <div class="form-group">
          <label class="form-label">Duty Title / Section</label>
          <input class="form-control" name="title" value="${esc(u.title || "")}" placeholder="e.g., Ward & Attendance Supervisor"/>
        </div>
        <div class="form-group">
          <label class="form-label">Access Role *</label>
          <select class="form-control" name="role">
            ${Object.values(TPU_CONFIG.ROLES).map((r) => `<option value="${r.key}" ${u.role === r.key ? "selected" : ""}>${esc(r.label)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Login Username *</label>
          <input class="form-control mono" name="username" required value="${esc(u.username || "")}" placeholder="e.g., sup.solomon"/>
        </div>
        <div class="form-group">
          <label class="form-label">Password *</label>
          <div class="flex-row" style="gap:6px;">
            <input class="form-control mono" id="user-pw-input" name="passwordHash" required value="${esc(u.passwordHash || "")}" placeholder="Enter or generate password"/>
            <button type="button" class="btn btn-secondary btn-sm" onclick="TPU_APP.generateUserPassword()">Generate</button>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Linked Doctor Profile (Doctor role only)</label>
          <select class="form-control" name="linkedDoctorId">
            <option value="">None (Admin / Unit Head / Supervisor / Mgmt)</option>
            ${staff.map((s) => `<option value="${s.id}" ${u.linkedDoctorId === s.id ? "selected" : ""}>${esc(s.fullName)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Account Status</label>
          <select class="form-control" name="active">
            <option value="true" ${u.active !== false ? "selected" : ""}>Active</option>
            <option value="false" ${u.active === false ? "selected" : ""}>Disabled</option>
          </select>
        </div>
      </form>`, `
      <button class="btn btn-secondary" onclick="TPU_APP.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="TPU_APP.saveUser()">Save &amp; Sync Account</button>`);
  }

  async function saveUser() {
    const form = document.getElementById("user-form");
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    const id = fd.get("id") || undefined;
    const uname = fd.get("username").trim();

    // Prevent duplicate usernames
    const allUsers = await TPU_DB.getAll("users");
    const dup = allUsers.find((x) => x.username.toLowerCase() === uname.toLowerCase() && x.id !== id);
    if (dup) {
      toast(`Username "${uname}" already exists. Choose a unique username.`, "warn");
      return;
    }

    const existing = id ? await TPU_DB.getById("users", id) : {};
    const rec = {
      ...existing,
      id: id || "usr_" + TPU_DB.generateUUID().slice(0, 8),
      rank: fd.get("rank") || "Major (ሻለቃ)",
      title: (fd.get("title") || "").trim(),
      fullName: fd.get("fullName").trim(),
      username: uname,
      passwordHash: fd.get("passwordHash"),
      role: fd.get("role"),
      linkedDoctorId: fd.get("linkedDoctorId") || null,
      active: fd.get("active") === "true"
    };
    await TPU_DB.put("users", rec);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, id ? "USER_UPDATED" : "SUPERVISOR_USER_CREATED", `${rec.fullName} [${rec.rank}] (${rec.username} / ${rec.role})`);
    closeModal();
    await reloadData();
    triggerBackgroundSync();
    render();
    toast(`Account saved for ${rec.fullName}. Use "Copy Invite" to share credentials!`, "success");
  }

  function copyUserInvite(userId) {
    const u = (state.data.users || []).find((x) => x.id === userId);
    if (!u) return;
    const shareLink = TPU_SYNC.buildShareableSupervisorLink() || (window.location.origin + window.location.pathname);
    const msg = [
      `${getHospitalName()} – Staff Performance & Attendance App`,
      `Role: ${TPU_CONFIG.ROLES[u.role]?.label || u.role}`,
      `Name: ${u.fullName}`,
      `Username: ${u.username}`,
      `Password: ${u.passwordHash}`,
      `App Link: ${shareLink}`,
      `(Open with internet once, tap Install App / Add to Home Screen, and change your password using the 🔑 button.)`
    ].join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(msg).then(() => toast(`Copied login invite for ${u.fullName}! Paste in WhatsApp/Telegram.`, "success"));
    } else {
      openModal("Copy Supervisor Login Invite", `<textarea class="form-control mono" rows="7" readonly>${esc(msg)}</textarea>`, `<button class="btn btn-primary" onclick="TPU_APP.closeModal()">Done</button>`);
    }
  }

  function openChangePasswordModal() {
    openModal("Change Your Account Password", `
      <form id="change-pw-form">
        <div class="form-group">
          <label class="form-label">Current Password *</label>
          <input class="form-control" type="password" name="currentPw" required/>
        </div>
        <div class="form-group">
          <label class="form-label">New Password (min 6 characters) *</label>
          <input class="form-control" type="password" name="newPw" minlength="6" required/>
        </div>
        <div class="form-group">
          <label class="form-label">Confirm New Password *</label>
          <input class="form-control" type="password" name="confirmPw" minlength="6" required/>
        </div>
      </form>`, `
      <button class="btn btn-secondary" onclick="TPU_APP.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="TPU_APP.saveOwnPassword()">Update Password</button>`);
  }

  async function saveOwnPassword() {
    const form = document.getElementById("change-pw-form");
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    if (fd.get("currentPw") !== state.user.passwordHash) {
      toast("Current password is incorrect.", "error");
      return;
    }
    if (fd.get("newPw") !== fd.get("confirmPw")) {
      toast("New passwords do not match.", "warn");
      return;
    }
    const rec = await TPU_DB.getById("users", state.user.id);
    if (!rec) return;
    rec.passwordHash = fd.get("newPw");
    await TPU_DB.put("users", rec);
    state.user = rec;
    sessionStorage.setItem("tpu_session_user", JSON.stringify(rec));
    await TPU_DB.logAudit(rec.fullName, rec.role, "PASSWORD_CHANGED", "User updated own account password.");
    closeModal();
    await reloadData();
    triggerBackgroundSync();
    toast("Password updated and queued for sync!", "success");
  }

  // ==================== 15. SETTINGS, MULTI-SUPERVISOR SYNC & BACKUP ====================
  function viewSettings() {
    const cfg = TPU_SYNC.getConfig();
    const shareLink = TPU_SYNC.buildShareableSupervisorLink();
    const w = state.settings.competencyWeights;
    const ow = state.settings.operationalWeights;

    return `
      ${can("configure_settings") ? `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🏥 Ethiopian Military Hospital Branding, Logo &amp; Login Security</h2>
            <p class="card-sub">Built-in Ethiopian Military Hospital emblem is active across the app, PWA icon, and PDF reports. Upload your official scanned hospital crest anytime—it syncs to all supervisors.</p>
          </div>
        </div>
        <div class="flex-row" style="align-items:flex-start;gap:18px;">
          <div class="logo-preview-box">
            <img src="${esc(getHospitalLogo())}" alt="Hospital Logo Preview"/>
          </div>
          <form style="flex:1;min-width:260px;" onsubmit="TPU_APP.saveBranding(event)">
            <div class="form-grid">
              <div class="form-group">
                <label class="form-label">Official Hospital / Unit Name</label>
                <input class="form-control" name="hospitalName" value="${esc(getHospitalName())}" required/>
              </div>
              <div class="form-group">
                <label class="form-label">Upload Custom Hospital Logo (PNG / JPG / SVG)</label>
                <input class="form-control" type="file" accept="image/*" onchange="TPU_APP.uploadHospitalLogo(event)"/>
              </div>
              <div class="form-group full">
                <label class="check-item">
                  <input type="checkbox" name="showDemoQuickLogin" ${state.settings.showDemoQuickLogin !== false ? "checked" : ""}/>
                  <span>Show Quick Demo Login Buttons on Login Screen (uncheck for production hospital security)</span>
                </label>
              </div>
            </div>
            <div class="flex-row">
              <button type="submit" class="btn btn-primary btn-sm">Save Branding &amp; Security</button>
              ${state.settings.customLogoDataUrl ? `<button type="button" class="btn btn-secondary btn-sm" onclick="TPU_APP.resetHospitalLogo()">Reset to Built-In Ethiopian Military Emblem</button>` : ""}
            </div>
          </form>
        </div>
      </div>` : ""}

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🌐 Multi-Supervisor Live Synchronization (Offline-First + Auto-Sync)</h2>
            <p class="card-sub">Connect a free Firebase Realtime DB, Supabase PostgreSQL, or your Hospital Server so every supervisor sees all attendance &amp; records whenever they refresh with internet!</p>
          </div>
          <span class="sync-pill sync-${esc(state.sync.status)}"><span class="sync-dot"></span> ${esc(state.sync.status)}</span>
        </div>

        <form id="sync-cfg-form" class="form-grid" onsubmit="TPU_APP.saveSyncConfig(event)">
          <div class="form-group">
            <label class="form-label">Central Database Provider</label>
            <select class="form-control" name="provider">
              <option value="none" ${cfg.provider === "none" ? "selected" : ""}>Local Offline Only (Device IndexedDB + Manual Sync File)</option>
              <option value="firebase" ${cfg.provider === "firebase" ? "selected" : ""}>Firebase Realtime Database (Free Cloud – Best for GitHub Pages!)</option>
              <option value="supabase" ${cfg.provider === "supabase" ? "selected" : ""}>Supabase PostgreSQL REST (Free Cloud – GitHub Pages!)</option>
              <option value="server" ${cfg.provider === "server" ? "selected" : ""}>Self-Hosted Hospital Server (Included backend/server.js)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Hospital Unit Code (Shared Group ID)</label>
            <input class="form-control" name="hospitalCode" value="${esc(cfg.hospitalCode || "MIL-HOSP-TPU-01")}" placeholder="MIL-HOSP-TPU-01"/>
          </div>
          <div class="form-group">
            <label class="form-label">Sync Endpoint URL</label>
            <input class="form-control" name="endpointUrl" value="${esc(cfg.endpointUrl || "")}" placeholder="e.g., https://your-hospital-rtdb.firebaseio.com or http://192.168.1.50:4000"/>
          </div>
          <div class="form-group">
            <label class="form-label">API Key / Auth Token (Optional for Firebase test rules; required for Supabase)</label>
            <input class="form-control" name="apiKey" value="${esc(cfg.apiKey || "")}" placeholder="Paste Supabase Anon Key or Server Bearer Token"/>
          </div>
          <div class="form-group full flex-row">
            <button type="submit" class="btn btn-primary">Save &amp; Test Sync Connection</button>
            <button type="button" class="btn btn-success" onclick="TPU_APP.manualSync()">🔄 Sync &amp; Pull All Supervisor Records Now</button>
          </div>
        </form>

        ${shareLink ? `
          <div class="alert alert-success mt-2">
            <strong>📤 Share With Other Supervisors (1-Click Auto-Setup Link):</strong>
            <div class="text-sm mt-1">Send this link to other supervisors via WhatsApp, Telegram, or Email. When they open it on their Android phone, iPhone, or PC with internet, it automatically links them to the shared hospital database, downloads all attendance &amp; staff records, and works offline!</div>
            <div class="flex-row mt-1">
              <input class="form-control mono" id="share-sync-link" readonly value="${esc(shareLink)}" style="flex:1;"/>
              <button class="btn btn-primary btn-sm" onclick="TPU_APP.copyShareLink()">Copy Link</button>
            </div>
          </div>` : `
          <div class="alert alert-info mt-2 text-sm">
            <strong>How to enable live sharing across all supervisors from GitHub Pages:</strong> Choose <strong>Firebase Realtime Database</strong> or <strong>Supabase</strong> above (see <code>DEPLOYMENT_GUIDE.md</code> in the GitHub repo for a 3-minute free setup), paste your URL, save, and click <strong>Copy Supervisor Share Link</strong>!
          </div>`}
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h2 class="card-title">📦 Offline Sync Package &amp; Full Backup / Restore</h2></div>
          <p class="text-sm muted">Even with zero server configured, supervisors can exchange a compact <code>.tpusync.json</code> file via Telegram/WhatsApp to merge attendance &amp; assessments without duplicates.</p>
          <div class="flex-row mb-2">
            <button class="btn btn-primary btn-sm" onclick="TPU_APP.exportSyncFile()">Export Sync Package (.tpusync.json)</button>
            <label class="btn btn-secondary btn-sm" style="margin:0;">
              Import &amp; Merge Sync File
              <input type="file" accept=".json" style="display:none;" onchange="TPU_APP.importSyncFile(event)"/>
            </label>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:12px;">
            <div class="text-sm" style="font-weight:700;margin-bottom:6px;">Disaster Recovery (Full Database Replacement):</div>
            <div class="flex-row">
              <button class="btn btn-secondary btn-sm" onclick="TPU_APP.downloadFullBackup()">Download Full Backup (.json)</button>
              ${can("configure_settings") ? `
              <label class="btn btn-warning btn-sm" style="margin:0;">
                Restore Full Backup
                <input type="file" accept=".json" style="display:none;" onchange="TPU_APP.restoreFullBackup(event)"/>
              </label>
              <button class="btn btn-danger btn-sm" onclick="TPU_APP.clearDemoData()">🗑️ Clear Fictional Demo Data</button>` : ""}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h2 class="card-title">⚖️ Configurable Scoring Weights</h2></div>
          <form onsubmit="TPU_APP.saveWeights(event)">
            <div class="text-sm" style="font-weight:700;margin-bottom:6px;">Clinical Competency Domain Weights (Total = 100%)</div>
            <div class="form-grid-3">
              ${TPU_CONFIG.COMPETENCY_DOMAINS.map((d) => `
                <div class="form-group">
                  <label class="form-label">${esc(d.shortName)} (%)</label>
                  <input class="form-control" type="number" name="cw_${d.key}" value="${w[d.key]}" ${can("configure_settings") ? "" : "disabled"}/>
                </div>`).join("")}
            </div>
            <div class="text-sm" style="font-weight:700;margin:8px 0 6px;">Operational Weights (Total = 100%) &amp; Final Blend</div>
            <div class="form-grid-3">
              <div class="form-group"><label class="form-label">Attendance (%)</label><input class="form-control" type="number" name="ow_attendance" value="${ow.attendance}" ${can("configure_settings") ? "" : "disabled"}/></div>
              <div class="form-group"><label class="form-label">Clinical Act. (%)</label><input class="form-control" type="number" name="ow_clinical_activity" value="${ow.clinical_activity}" ${can("configure_settings") ? "" : "disabled"}/></div>
              <div class="form-group"><label class="form-label">Casualty (%)</label><input class="form-control" type="number" name="ow_casualty_preparedness" value="${ow.casualty_preparedness}" ${can("configure_settings") ? "" : "disabled"}/></div>
              <div class="form-group"><label class="form-label">Teamwork (%)</label><input class="form-control" type="number" name="ow_teamwork" value="${ow.teamwork}" ${can("configure_settings") ? "" : "disabled"}/></div>
              <div class="form-group"><label class="form-label">Admin (%)</label><input class="form-control" type="number" name="ow_administrative" value="${ow.administrative}" ${can("configure_settings") ? "" : "disabled"}/></div>
              <div class="form-group"><label class="form-label">Comp / Ops Blend</label><input class="form-control" name="blend" value="${state.settings.finalBlend.competency}/${state.settings.finalBlend.operational}" ${can("configure_settings") ? "" : "disabled"}/></div>
            </div>
            ${can("configure_settings") ? `<button type="submit" class="btn btn-primary btn-sm mt-1">Save Scoring Configuration</button>` : `<p class="text-sm muted">Only Super Administrators can modify scoring weights.</p>`}
          </form>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">About This Application</h3>
        <p class="text-sm mt-1">
          <strong>${esc(TPU_CONFIG.APP_META.hospitalName)}</strong> — ${esc(TPU_CONFIG.APP_META.subtitle)} (Version ${esc(TPU_CONFIG.APP_META.version)}).<br/>
          <strong>Developer:</strong> ${esc(TPU_CONFIG.APP_META.developer)}<br/>
          <strong>Device ID:</strong> <span class="mono">${esc(TPU_DB.getDeviceId())}</span>
        </p>
      </div>`;
  }

  async function saveSyncConfig(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    TPU_SYNC.saveConfig({
      provider: fd.get("provider"),
      hospitalCode: fd.get("hospitalCode").trim() || "MIL-HOSP-TPU-01",
      endpointUrl: fd.get("endpointUrl").trim(),
      apiKey: fd.get("apiKey").trim(),
      autoSyncIntervalSec: 45
    });
    toast("Sync configuration saved. Testing connection...", "info");
    await manualSync();
  }

  async function manualSync() {
    const res = await TPU_SYNC.syncNow(false);
    await reloadData();
    render();
    if (res.offline) toast(res.message, "warn");
    else if (res.localOnly) toast(res.message, "info");
    else if (res.ok) toast(`Sync complete! Pushed: ${res.pushed || 0}, Added: ${res.added || 0}, Updated: ${res.updated || 0}`, "success");
    else toast(`Sync error: ${res.error}`, "error");
  }

  function triggerBackgroundSync() {
    if (TPU_SYNC.isOnline() && TPU_SYNC.getConfig().provider !== "none") {
      TPU_SYNC.syncNow(true).then(async (res) => {
        if (res.ok) {
          await reloadData();
          render();
        }
      });
    }
  }

  async function saveWeights(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cw = {};
    let cwSum = 0;
    TPU_CONFIG.COMPETENCY_DOMAINS.forEach((d) => {
      cw[d.key] = Number(fd.get(`cw_${d.key}`));
      cwSum += cw[d.key];
    });
    const ow = {
      attendance: Number(fd.get("ow_attendance")),
      clinical_activity: Number(fd.get("ow_clinical_activity")),
      casualty_preparedness: Number(fd.get("ow_casualty_preparedness")),
      teamwork: Number(fd.get("ow_teamwork")),
      administrative: Number(fd.get("ow_administrative"))
    };
    const owSum = Object.values(ow).reduce((a, b) => a + b, 0);
    if (cwSum !== 100 || owSum !== 100) {
      toast(`Competency weights (${cwSum}%) and Operational weights (${owSum}%) must each total 100%.`, "warn");
      return;
    }
    const [bC, bO] = String(fd.get("blend") || "70/30").split("/").map(Number);
    const updated = {
      ...state.settings,
      competencyWeights: cw,
      operationalWeights: ow,
      finalBlend: (bC + bO === 100) ? { competency: bC, operational: bO } : { competency: 70, operational: 30 }
    };
    await TPU_DB.put("settings", updated);
    await TPU_DB.logAudit(state.user.fullName, state.user.role, "SETTINGS_UPDATED", "Updated scoring weight configuration.");
    await reloadData();
    triggerBackgroundSync();
    render();
    toast("Scoring weights updated!", "success");
  }

  // ==================== EXPOSED HANDLERS ====================
  window.TPU_APP = {
    quickLogin: (u, p) => doLogin(u, p),
    logout,
    nav: (page) => { state.activePage = page; state.sidebarOpen = false; render(); window.scrollTo(0, 0); },
    toggleSidebar: (open) => { state.sidebarOpen = open; render(); },
    selectDoctor: (id) => { state.selectedDoctorId = id; render(); },
    setFilter: (k, v) => { state.filters[k] = v; render(); },
    closeModal,
    openStaffModal,
    saveStaff,
    deleteStaff: async (id) => {
      const doc = (state.data.staff || []).find((s) => s.id === id);
      if (!doc) return;
      if (!confirm(`Delete doctor profile "${doc.fullName}" (${doc.staffId})? They will be removed from all lists and dropdowns.`)) return;
      await TPU_DB.softDelete("staff", id, state.user.fullName);
      await TPU_DB.logAudit(state.user.fullName, state.user.role, "STAFF_DELETED", `Removed doctor ${doc.fullName} (${doc.staffId})`);
      if (state.selectedDoctorId === id) state.selectedDoctorId = null;
      await reloadData();
      triggerBackgroundSync();
      render();
      toast(`Deleted ${doc.fullName}.`, "info");
    },
    deleteUser: async (id) => {
      if (id === state.user.id) {
        toast("You cannot delete your own currently logged-in account.", "warn");
        return;
      }
      const u = (state.data.users || []).find((x) => x.id === id);
      if (!u) return;
      if (!confirm(`Delete user/supervisor account "${u.fullName}" (${u.username})?`)) return;
      await TPU_DB.softDelete("users", id, state.user.fullName);
      await TPU_DB.logAudit(state.user.fullName, state.user.role, "USER_DELETED", `Removed account ${u.username} (${u.fullName})`);
      await reloadData();
      triggerBackgroundSync();
      render();
      toast(`Deleted account ${u.fullName}.`, "info");
    },
    clearDemoData: async () => {
      if (!confirm("Remove all pre-seeded fictional doctors (Dawit, Selamawit, Bereket, Tigist), demo accounts, and sample logs?\n\nYour Super Admin account and any real supervisors/doctors you created will be KEPT.")) return;
      const seed = TPU_CONFIG.getSeedData();
      const storesToClear = ["staff", "users", "attendance", "activities", "casualties", "privateWing", "assessments", "ipips", "governance", "cpd", "qiResearch"];
      let count = 0;
      for (const st of storesToClear) {
        for (const item of (seed[st] || [])) {
          if (st === "users" && (item.id === state.user.id || item.id === "usr_admin")) continue;
          const existing = await TPU_DB.getById(st, item.id);
          if (existing && !existing.deleted) {
            await TPU_DB.softDelete(st, item.id, state.user.fullName);
            count++;
          }
        }
      }
      await TPU_DB.logAudit(state.user.fullName, state.user.role, "DEMO_DATA_CLEARED", `Cleared ${count} pre-seeded fictional sample records.`);
      state.selectedDoctorId = null;
      await reloadData();
      triggerBackgroundSync();
      render();
      toast(`Cleared ${count} fictional demo records! Your real accounts are safe.`, "success");
    },
    exportStaffCSV: () => {
      const report = {
        title: "Staff Doctors Directory",
        generatedAt: new Date().toLocaleString(),
        evaluator: state.user.fullName,
        hospitalName: getHospitalName(),
        headers: ["Staff ID", "Military Rank", "Full Name", "Qualification", "Specialty", "Clinical Position", "Date Assigned", "Supervisor", "Status"],
        rows: getVisibleStaff().map((s) => [s.staffId, s.rank || "-", s.fullName, s.qualification, s.specialty, s.clinicalPosition || s.positionRank, s.dateAssigned, s.supervisor, s.status])
      };
      TPU_REPORTS.exportCSV(report);
    },
    saveAttendance,
    saveActivity,
    saveCasualty,
    savePrivateWing,
    setAssessmentDomain: (idx) => { state.assessmentDomainIdx = idx; render(); },
    updateDraftField: (k, v) => { ensureAssessmentDraft()[k] = v; render(); },
    setDraftRating: (itemId, val) => { ensureAssessmentDraft().ratings[itemId] = val; render(); },
    setDraftComment: (itemId, val) => { ensureAssessmentDraft().itemComments[itemId] = val; },
    fillDomainDefault: (val) => {
      const d = ensureAssessmentDraft();
      const dom = TPU_CONFIG.COMPETENCY_DOMAINS[state.assessmentDomainIdx];
      dom.items.forEach((it) => { d.ratings[it.id] = val; });
      render();
    },
    resetDraft: () => { state.assessmentDraft = null; state.assessmentDomainIdx = 0; render(); },
    saveAssessment,
    approveAssessment,
    commentOnAssessment,
    saveDoctorComment,
    openIPIPModal,
    createIPIPFromGap: (docId, recIdx) => {
      const doc = (state.data.staff || []).find((s) => s.id === docId);
      if (!doc) return;
      const ev = TPU_SCORING.evaluateDoctor(doc, state.data, state.settings);
      const r = ev.gapAnalysis.recommendations[recIdx];
      if (!r) return openIPIPModal(null, docId);
      openIPIPModal(null, docId, r.domainKey, r.itemText, r.recommendation);
    },
    saveIPIP,
    approveIPIP,
    saveCPD,
    saveGovernance,
    saveQI,
    exportCurrentReport,
    openUserModal,
    saveUser,
    copyUserInvite,
    openChangePasswordModal,
    saveOwnPassword,
    generateUserPassword: () => {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#";
      let pw = "EMH-";
      for (let i = 0; i < 6; i++) pw += chars[Math.floor(Math.random() * chars.length)];
      const inp = document.getElementById("user-pw-input");
      if (inp) inp.value = pw;
    },
    uploadHospitalLogo: (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        // Resize cleanly on canvas (max 256px) so IndexedDB & cloud sync stay super fast
        const img = new Image();
        img.onload = async () => {
          const maxDim = 256;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/png");
          const updated = { ...state.settings, customLogoDataUrl: dataUrl };
          await TPU_DB.put("settings", updated);
          await TPU_DB.logAudit(state.user.fullName, state.user.role, "LOGO_UPDATED", "Uploaded custom hospital emblem logo.");
          await reloadData();
          triggerBackgroundSync();
          render();
          toast("Custom hospital logo updated across app & reports!", "success");
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    },
    resetHospitalLogo: async () => {
      const updated = { ...state.settings, customLogoDataUrl: "" };
      await TPU_DB.put("settings", updated);
      await reloadData();
      triggerBackgroundSync();
      render();
      toast("Restored built-in Ethiopian Military Hospital emblem.", "info");
    },
    saveBranding: async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...state.settings,
        hospitalName: fd.get("hospitalName").trim() || TPU_CONFIG.APP_META.hospitalName,
        showDemoQuickLogin: !!fd.get("showDemoQuickLogin")
      };
      await TPU_DB.put("settings", updated);
      await TPU_DB.logAudit(state.user.fullName, state.user.role, "BRANDING_UPDATED", `Hospital name: ${updated.hospitalName}, Demo buttons: ${updated.showDemoQuickLogin}`);
      await reloadData();
      triggerBackgroundSync();
      render();
      toast("Hospital branding & login security saved!", "success");
    },
    saveSyncConfig,
    manualSync,
    toggleOfflineSim: () => {
      const next = !state.sync.simulatedOffline;
      TPU_SYNC.setSimulatedOffline(next);
      toast(next ? "Offline Test Mode ON – records save locally to IndexedDB." : "Back Online – click Refresh & Sync to synchronize.", "info");
    },
    copyShareLink: () => {
      const inp = document.getElementById("share-sync-link");
      if (!inp) return;
      inp.select();
      navigator.clipboard?.writeText(inp.value);
      toast("Supervisor share link copied! Send via WhatsApp/Telegram/Email.", "success");
    },
    exportSyncFile: async () => {
      const pkg = await TPU_SYNC.exportSyncPackage();
      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TPU_Supervisor_Sync_${todayISO()}.tpusync.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Exported offline supervisor sync package!", "success");
    },
    importSyncFile: async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const pkg = JSON.parse(text);
        const stats = await TPU_SYNC.importSyncPackage(pkg);
        await reloadData();
        render();
        toast(`Merged supervisor records! Added: ${stats.added}, Updated: ${stats.updated}`, "success");
      } catch (err) {
        toast("Failed to import sync package: " + err.message, "error");
      }
    },
    downloadFullBackup: async () => {
      const data = await TPU_DB.getAllStoresData(true);
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), developer: TPU_CONFIG.APP_META.developer, data }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `MilitaryHospital_TPU_FullBackup_${todayISO()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Full database backup downloaded!", "success");
    },
    restoreFullBackup: async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!confirm("Restore full backup? This will replace current local database records.")) return;
      try {
        const json = JSON.parse(await file.text());
        await TPU_DB.replaceAllFromBackup(json.data || json);
        await reloadData();
        render();
        toast("Full database restored successfully!", "success");
      } catch (err) {
        toast("Restore failed: " + err.message, "error");
      }
    },
    saveWeights
  };

  // ==================== BOOTSTRAP ====================
  async function boot() {
    // Register Service Worker for 100% Offline PWA launch
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    // Check if opened via a shared supervisor sync link (?syncCfg=...)
    const importedSync = TPU_SYNC.checkUrlForSharedSyncConfig();

    await TPU_DB.open();
    await TPU_DB.seedIfEmpty();
    await reloadData();

    TPU_SYNC.subscribe((syncState) => {
      state.sync = syncState;
      if (state.user) render();
    });

    TPU_SYNC.initAutoSync(async (res) => {
      if (res && res.ok) {
        await reloadData();
        render();
        if ((res.added || 0) + (res.updated || 0) > 0) {
          toast(`Auto-synced ${res.added} new & ${res.updated} updated supervisor records.`, "success");
        }
      }
    });

    // Restore session if already signed in during this browser tab
    try {
      const savedUser = sessionStorage.getItem("tpu_session_user");
      if (savedUser) state.user = JSON.parse(savedUser);
    } catch (e) {}

    if (importedSync) {
      toast("Shared Hospital Sync connected! Downloading latest supervisor records...", "success");
      await TPU_SYNC.syncNow(true);
      await reloadData();
    } else if (TPU_SYNC.isOnline() && TPU_SYNC.getConfig().provider !== "none") {
      // Auto-refresh with internet whenever supervisor opens/refreshes the app
      TPU_SYNC.syncNow(true).then(async (res) => {
        if (res.ok && ((res.added || 0) + (res.updated || 0) > 0)) {
          await reloadData();
          if (state.user) render();
        }
      });
    }

    render();
  }

  window.addEventListener("DOMContentLoaded", boot);
})();
