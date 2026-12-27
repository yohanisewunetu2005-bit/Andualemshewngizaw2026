/* ==========================================================================
   Multi-Supervisor Offline-First Synchronization Engine
   Automatically syncs IndexedDB with Central Server, Firebase RTDB, or Supabase
   so every supervisor sees attendance & assessments whenever online & refreshed.
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

window.TPU_SYNC = (function () {
  const SYNC_CFG_KEY = "tpu_sync_config_v2";
  const STATE = {
    status: navigator.onLine ? "ONLINE" : "OFFLINE", // ONLINE | OFFLINE | PENDING | SYNCING | SYNCED | ERROR
    simulatedOffline: false,
    pendingCount: 0,
    lastSyncAt: localStorage.getItem("tpu_last_sync_at") || null,
    lastError: null,
    listeners: []
  };

  function getConfig() {
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      provider: "none", // "none" | "server" | "firebase" | "supabase"
      endpointUrl: "",
      apiKey: "",
      hospitalCode: "MIL-HOSP-TPU-01",
      autoSyncIntervalSec: 45
    };
  }

  function saveConfig(cfg) {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
    notify();
  }

  // Allow Unit Head to share 1-click Supervisor Sync Link (?syncCfg=base64)
  function checkUrlForSharedSyncConfig() {
    try {
      const params = new URLSearchParams(window.location.search);
      const encoded = params.get("syncCfg");
      if (!encoded) return false;
      const json = atob(decodeURIComponent(encoded));
      const parsed = JSON.parse(json);
      if (parsed && parsed.provider && parsed.endpointUrl) {
        saveConfig({
          provider: parsed.provider,
          endpointUrl: parsed.endpointUrl,
          apiKey: parsed.apiKey || "",
          hospitalCode: parsed.hospitalCode || "MIL-HOSP-TPU-01",
          autoSyncIntervalSec: 45
        });
        // Clean URL so token isn't sitting in address bar
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
        return true;
      }
    } catch (e) {
      console.warn("Invalid shared sync config:", e);
    }
    return false;
  }

  function buildShareableSupervisorLink() {
    const cfg = getConfig();
    if (cfg.provider === "none" || !cfg.endpointUrl) return null;
    const payload = {
      provider: cfg.provider,
      endpointUrl: cfg.endpointUrl,
      apiKey: cfg.apiKey || "",
      hospitalCode: cfg.hospitalCode || "MIL-HOSP-TPU-01"
    };
    const encoded = encodeURIComponent(btoa(JSON.stringify(payload)));
    return window.location.origin + window.location.pathname + "?syncCfg=" + encoded;
  }

  function isOnline() {
    return navigator.onLine && !STATE.simulatedOffline;
  }

  function setSimulatedOffline(val) {
    STATE.simulatedOffline = !!val;
    refreshStatus();
  }

  function subscribe(fn) {
    STATE.listeners.push(fn);
  }

  function notify() {
    STATE.listeners.forEach((fn) => {
      try { fn({ ...STATE, config: getConfig(), online: isOnline() }); } catch (e) {}
    });
  }

  async function refreshStatus() {
    const { totalCount } = await TPU_DB.getPendingRecords();
    STATE.pendingCount = totalCount;
    if (!isOnline()) {
      STATE.status = "OFFLINE";
    } else if (STATE.status !== "SYNCING") {
      STATE.status = totalCount > 0 ? "PENDING" : (STATE.lastSyncAt ? "SYNCED" : "ONLINE");
    }
    notify();
  }

  // Provider 1: Custom Hospital Node/PostgreSQL Server
  async function syncWithHospitalServer(cfg, fullLocalData) {
    const base = cfg.endpointUrl.replace(/\/+$/, "");
    const headers = { "Content-Type": "application/json" };
    if (cfg.apiKey) headers["Authorization"] = "Bearer " + cfg.apiKey;
    headers["X-Hospital-Code"] = cfg.hospitalCode || "MIL-HOSP-TPU-01";

    // 1. Push pending local records
    const { pending, totalCount } = await TPU_DB.getPendingRecords();
    if (totalCount > 0) {
      const pushRes = await fetch(`${base}/api/sync/push`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          hospitalCode: cfg.hospitalCode,
          deviceId: TPU_DB.getDeviceId(),
          records: pending
        })
      });
      if (!pushRes.ok) throw new Error(`Server push failed (${pushRes.status})`);
      await TPU_DB.markAllPendingAsSynced();
    }

    // 2. Pull central database (includes all records from all other supervisors)
    const pullRes = await fetch(`${base}/api/sync/pull?hospitalCode=${encodeURIComponent(cfg.hospitalCode || "MIL-HOSP-TPU-01")}`, {
      method: "GET",
      headers
    });
    if (!pullRes.ok) throw new Error(`Server pull failed (${pullRes.status})`);
    const remotePayload = await pullRes.json();
    const stats = await TPU_DB.mergeRemoteSnapshot(remotePayload.data || remotePayload);
    return { pushed: totalCount, ...stats };
  }

  // Provider 2: Firebase Realtime Database (Free, zero-backend for GitHub Pages!)
  async function syncWithFirebase(cfg) {
    const base = cfg.endpointUrl.replace(/\/+$/, "");
    const authParam = cfg.apiKey ? `?auth=${encodeURIComponent(cfg.apiKey)}` : "";
    const rootNode = `${base}/tpu_hospitals/${encodeURIComponent(cfg.hospitalCode || "MIL-HOSP-TPU-01")}`;

    // 1. Push pending local records by store/id using PATCH (never overwrites other supervisors' records!)
    const { pending, totalCount } = await TPU_DB.getPendingRecords();
    if (totalCount > 0) {
      for (const storeName of Object.keys(pending)) {
        const patchObj = {};
        pending[storeName].forEach((rec) => {
          const safeId = String(rec.id).replace(/[.#$\[\]\/]/g, "_");
          patchObj[safeId] = { ...rec, syncStatus: "SYNCED", recordOrigin: "CENTRAL" };
        });
        const res = await fetch(`${rootNode}/${storeName}.json${authParam}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patchObj)
        });
        if (!res.ok) throw new Error(`Firebase push failed (${res.status}) on ${storeName}`);
      }
      await TPU_DB.markAllPendingAsSynced();
    }

    // 2. Pull full shared hospital tree so supervisor sees ALL other supervisors' records
    const pullRes = await fetch(`${rootNode}.json${authParam}`);
    if (!pullRes.ok) throw new Error(`Firebase pull failed (${pullRes.status})`);
    const tree = (await pullRes.json()) || {};

    const remoteData = {};
    TPU_DB.STORES.forEach((storeName) => {
      if (tree[storeName] && typeof tree[storeName] === "object") {
        remoteData[storeName] = Object.values(tree[storeName]);
      }
    });

    // If cloud is completely empty (first admin setup), seed cloud from current local DB
    if (Object.keys(tree).length === 0) {
      const localAll = await TPU_DB.getAllStoresData(true);
      const initialTree = {};
      TPU_DB.STORES.forEach((storeName) => {
        initialTree[storeName] = {};
        (localAll[storeName] || []).forEach((rec) => {
          const safeId = String(rec.id).replace(/[.#$\[\]\/]/g, "_");
          initialTree[storeName][safeId] = { ...rec, syncStatus: "SYNCED", recordOrigin: "CENTRAL" };
        });
      });
      await fetch(`${rootNode}.json${authParam}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initialTree)
      });
      await TPU_DB.markAllPendingAsSynced();
      return { pushed: totalCount, added: 0, updated: 0, conflicts: 0, seededCloud: true };
    }

    const stats = await TPU_DB.mergeRemoteSnapshot(remoteData);
    return { pushed: totalCount, ...stats };
  }

  // Provider 3: Supabase PostgREST (Free Cloud PostgreSQL for GitHub Pages!)
  async function syncWithSupabase(cfg) {
    const base = cfg.endpointUrl.replace(/\/+$/, "");
    const headers = {
      "Content-Type": "application/json",
      "apikey": cfg.apiKey,
      "Authorization": "Bearer " + cfg.apiKey,
      "Prefer": "resolution=merge-duplicates"
    };
    const hosp = cfg.hospitalCode || "MIL-HOSP-TPU-01";

    // 1. Push pending records via upsert into table `tpu_sync_records`
    const { pending, totalCount } = await TPU_DB.getPendingRecords();
    const rowsToPush = [];
    Object.keys(pending).forEach((storeName) => {
      pending[storeName].forEach((rec) => {
        rowsToPush.push({
          id: `${hosp}:${storeName}:${rec.id}`,
          hospital_code: hosp,
          store_name: storeName,
          record_id: rec.id,
          payload: { ...rec, syncStatus: "SYNCED", recordOrigin: "CENTRAL" },
          updated_at: rec.updatedAt || new Date().toISOString()
        });
      });
    });

    if (rowsToPush.length > 0) {
      const pushRes = await fetch(`${base}/rest/v1/tpu_sync_records?on_conflict=id`, {
        method: "POST",
        headers,
        body: JSON.stringify(rowsToPush)
      });
      if (!pushRes.ok) throw new Error(`Supabase push failed (${pushRes.status})`);
      await TPU_DB.markAllPendingAsSynced();
    }

    // 2. Pull all records for this hospital
    const pullRes = await fetch(
      `${base}/rest/v1/tpu_sync_records?hospital_code=eq.${encodeURIComponent(hosp)}&select=store_name,payload`,
      { method: "GET", headers }
    );
    if (!pullRes.ok) throw new Error(`Supabase pull failed (${pullRes.status})`);
    const remoteRows = await pullRes.json();

    const remoteData = {};
    (remoteRows || []).forEach((row) => {
      if (!remoteData[row.store_name]) remoteData[row.store_name] = [];
      if (row.payload) remoteData[row.store_name].push(row.payload);
    });

    const stats = await TPU_DB.mergeRemoteSnapshot(remoteData);
    return { pushed: totalCount, ...stats };
  }

  async function syncNow(silent = false) {
    await refreshStatus();
    if (!isOnline()) {
      STATE.status = "OFFLINE";
      notify();
      return { ok: false, offline: true, message: "Offline – records safely saved locally in IndexedDB." };
    }

    const cfg = getConfig();
    if (cfg.provider === "none" || !cfg.endpointUrl) {
      // Local standalone mode: mark synced locally on manual sync OR inform user how to connect cloud
      const { totalCount } = await TPU_DB.getPendingRecords();
      if (totalCount > 0) {
        STATE.status = "PENDING";
      } else {
        STATE.status = "ONLINE";
      }
      notify();
      return {
        ok: true,
        localOnly: true,
        message: "Local offline storage active. Configure Cloud/Server Sync in Settings to share automatically across all supervisors."
      };
    }

    STATE.status = "SYNCING";
    STATE.lastError = null;
    notify();

    try {
      let result;
      if (cfg.provider === "server") result = await syncWithHospitalServer(cfg);
      else if (cfg.provider === "firebase") result = await syncWithFirebase(cfg);
      else if (cfg.provider === "supabase") result = await syncWithSupabase(cfg);

      STATE.lastSyncAt = new Date().toISOString();
      localStorage.setItem("tpu_last_sync_at", STATE.lastSyncAt);
      const { totalCount } = await TPU_DB.getPendingRecords();
      STATE.pendingCount = totalCount;
      STATE.status = totalCount > 0 ? "PENDING" : "SYNCED";
      notify();
      return { ok: true, ...result };
    } catch (err) {
      STATE.status = "ERROR";
      STATE.lastError = err.message || String(err);
      notify();
      return { ok: false, error: STATE.lastError };
    }
  }

  // Export compact offline sync file (.tpusync.json) to send via WhatsApp/Telegram/Email
  async function exportSyncPackage() {
    const data = await TPU_DB.getAllStoresData(true);
    return {
      format: "TPU_MILITARY_HOSPITAL_SYNC_V2",
      exportedAt: new Date().toISOString(),
      exportedByDevice: TPU_DB.getDeviceId(),
      developer: TPU_CONFIG.APP_META.developer,
      data
    };
  }

  async function importSyncPackage(pkg) {
    if (!pkg || !pkg.data) throw new Error("Invalid TPU Sync Package file.");
    const stats = await TPU_DB.mergeRemoteSnapshot(pkg.data);
    await refreshStatus();
    return stats;
  }

  function initAutoSync(onSyncedCallback) {
    window.addEventListener("online", async () => {
      await refreshStatus();
      const res = await syncNow(true);
      if (onSyncedCallback) onSyncedCallback(res);
    });
    window.addEventListener("offline", () => {
      refreshStatus();
    });

    // Listen to Service Worker background sync message
    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener("message", async (evt) => {
        if (evt.data && evt.data.type === "TRIGGER_SYNC") {
          const res = await syncNow(true);
          if (onSyncedCallback) onSyncedCallback(res);
        }
      });
    }

    // Periodic refresh poll when online & connected to shared cloud/server
    setInterval(async () => {
      const cfg = getConfig();
      if (isOnline() && cfg.provider !== "none" && cfg.endpointUrl && document.visibilityState === "visible") {
        const res = await syncNow(true);
        if (res.ok && (res.added > 0 || res.updated > 0) && onSyncedCallback) {
          onSyncedCallback(res);
        }
      }
    }, 45000);
  }

  return {
    getConfig,
    saveConfig,
    checkUrlForSharedSyncConfig,
    buildShareableSupervisorLink,
    isOnline,
    setSimulatedOffline,
    subscribe,
    refreshStatus,
    syncNow,
    exportSyncPackage,
    importSyncPackage,
    initAutoSync,
    getState: () => ({ ...STATE, config: getConfig(), online: isOnline() })
  };
})();
