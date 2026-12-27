/* ==========================================================================
   IndexedDB Offline-First Storage Engine (13 Object Stores)
   Supports Multi-Device UUID Deduplication, Audit Trail, & Full Backup/Restore
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

window.TPU_DB = (function () {
  const STORES = [
    "settings",
    "users",
    "staff",
    "attendance",
    "activities",
    "casualties",
    "privateWing",
    "assessments",
    "ipips",
    "governance",
    "cpd",
    "qiResearch",
    "auditLogs"
  ];

  let dbInstance = null;

  function getDeviceId() {
    let id = localStorage.getItem("tpu_device_id");
    if (!id) {
      id = "dev_" + generateUUID().slice(0, 12);
      localStorage.setItem("tpu_device_id", id);
    }
    return id;
  }

  function generateUUID() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function open() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(TPU_CONFIG.APP_META.dbName, TPU_CONFIG.APP_META.dbVersion);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        STORES.forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            const os = db.createObjectStore(storeName, { keyPath: "id" });
            if (storeName !== "settings" && storeName !== "auditLogs") {
              os.createIndex("syncStatus", "syncStatus", { unique: false });
              os.createIndex("updatedAt", "updatedAt", { unique: false });
            }
          }
        });
      };
      req.onsuccess = (e) => {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function getAll(storeName, includeDeleted = false) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => {
        const rows = req.result || [];
        resolve(includeDeleted ? rows : rows.filter((r) => !r.deleted));
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function getById(storeName, id) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(storeName, record, options = {}) {
    const db = await open();
    const now = new Date().toISOString();
    const item = Object.assign({}, record);
    if (!item.id) item.id = storeName.slice(0, 3) + "_" + generateUUID();
    if (!item.createdAt) item.createdAt = now;
    if (!options.preserveTimestamps) item.updatedAt = now;
    if (!item.deviceId) item.deviceId = getDeviceId();

    // Mark PENDING for central sync unless explicitly saving a synced record from server
    if (!options.fromSync) {
      item.syncStatus = "PENDING";
      item.recordOrigin = item.recordOrigin || "LOCAL";
    } else {
      item.syncStatus = "SYNCED";
      item.recordOrigin = "CENTRAL";
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const req = tx.objectStore(storeName).put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  }

  async function softDelete(storeName, id, actor) {
    const existing = await getById(storeName, id);
    if (!existing) return null;
    existing.deleted = true;
    existing.deletedBy = actor || "System";
    existing.deletedAt = new Date().toISOString();
    return put(storeName, existing);
  }

  async function logAudit(actor, role, action, details) {
    const entry = {
      id: "aud_" + generateUUID(),
      timestamp: new Date().toISOString(),
      actor: actor || "System",
      role: role || "SYSTEM",
      action,
      details
    };
    return put("auditLogs", entry);
  }

  async function seedIfEmpty() {
    const existingSettings = await getAll("settings", true);
    const existingStaff = await getAll("staff", true);
    if (existingSettings.length > 0 && existingStaff.length > 0) return false;

    const seed = TPU_CONFIG.getSeedData();
    for (const storeName of STORES) {
      const items = seed[storeName] || [];
      for (const item of items) {
        await put(storeName, item, { fromSync: true, preserveTimestamps: true });
      }
    }
    return true;
  }

  async function getAllStoresData(includeDeleted = false) {
    const data = {};
    for (const storeName of STORES) {
      data[storeName] = await getAll(storeName, includeDeleted);
    }
    return data;
  }

  async function getPendingRecords() {
    const pending = {};
    let totalCount = 0;
    for (const storeName of STORES) {
      const rows = await getAll(storeName, true);
      const pend = rows.filter((r) => r.syncStatus === "PENDING");
      if (pend.length > 0) {
        pending[storeName] = pend;
        totalCount += pend.length;
      }
    }
    return { pending, totalCount };
  }

  // Merge remote records without duplicates (UUID upsert, newest updatedAt wins; detects conflict)
  async function mergeRemoteSnapshot(remoteData) {
    let added = 0;
    let updated = 0;
    let conflicts = 0;

    for (const storeName of STORES) {
      const incomingList = remoteData[storeName];
      if (!Array.isArray(incomingList)) continue;

      for (const remoteRec of incomingList) {
        if (!remoteRec || !remoteRec.id) continue;
        const localRec = await getById(storeName, remoteRec.id);

        if (!localRec) {
          await put(storeName, remoteRec, { fromSync: true, preserveTimestamps: true });
          added++;
        } else {
          const rTime = new Date(remoteRec.updatedAt || remoteRec.timestamp || 0).getTime();
          const lTime = new Date(localRec.updatedAt || localRec.timestamp || 0).getTime();

          if (localRec.syncStatus === "PENDING" && rTime > lTime) {
            // Conflict: both edited; preserve remote latest and log conflict
            conflicts++;
            await put(storeName, remoteRec, { fromSync: true, preserveTimestamps: true });
            updated++;
          } else if (rTime > lTime || (rTime === lTime && localRec.syncStatus !== "SYNCED")) {
            await put(storeName, remoteRec, { fromSync: true, preserveTimestamps: true });
            updated++;
          }
        }
      }
    }
    return { added, updated, conflicts };
  }

  async function markAllPendingAsSynced() {
    for (const storeName of STORES) {
      const rows = await getAll(storeName, true);
      for (const r of rows) {
        if (r.syncStatus === "PENDING") {
          r.syncStatus = "SYNCED";
          r.recordOrigin = "CENTRAL";
          await put(storeName, r, { fromSync: true, preserveTimestamps: true });
        }
      }
    }
  }

  async function replaceAllFromBackup(backupPayload) {
    const db = await open();
    for (const storeName of STORES) {
      const items = backupPayload[storeName];
      if (!Array.isArray(items)) continue;
      await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const os = tx.objectStore(storeName);
        os.clear();
        items.forEach((item) => os.put(item));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  }

  return {
    STORES,
    open,
    getAll,
    getById,
    put,
    softDelete,
    logAudit,
    seedIfEmpty,
    getAllStoresData,
    getPendingRecords,
    mergeRemoteSnapshot,
    markAllPendingAsSynced,
    replaceAllFromBackup,
    generateUUID,
    getDeviceId
  };
})();
