/* ==========================================================================
   Central Multi-Supervisor Sync Server (PostgreSQL + Zero-Config JSON Fallback)
   Military Hospital – Trauma Preparedness Unit (TPU)
   Developed by Dr. Andualem Shewangizaw (MD) © 2026
   ========================================================================== */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const PORT = process.env.PORT || 4000;
const API_TOKEN = process.env.API_TOKEN || '';
const DATA_DIR = path.join(__dirname, 'data');
const JSON_DB_FILE = path.join(DATA_DIR, 'tpu_store.json');

let pgPool = null;
if (process.env.DATABASE_URL) {
  try {
    const { Pool } = require('pg');
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL });
    console.log('[DB] PostgreSQL pool configured.');
  } catch (e) {
    console.warn('[DB] pg module not available, falling back to JSON file store.');
  }
}

function ensureJsonStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(JSON_DB_FILE)) fs.writeFileSync(JSON_DB_FILE, JSON.stringify({}, null, 2));
}

function readJsonStore() {
  ensureJsonStore();
  return JSON.parse(fs.readFileSync(JSON_DB_FILE, 'utf8'));
}

function writeJsonStore(obj) {
  ensureJsonStore();
  fs.writeFileSync(JSON_DB_FILE, JSON.stringify(obj, null, 2));
}

// Optional Bearer token middleware
function authMiddleware(req, res, next) {
  if (!API_TOKEN) return next();
  const hdr = req.headers.authorization || '';
  if (hdr === `Bearer ${API_TOKEN}`) return next();
  return res.status(401).json({ error: 'Unauthorized hospital sync token' });
}

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Military Hospital TPU Sync Server',
    developer: 'Dr. Andualem Shewangizaw (MD) © 2026',
    storage: pgPool ? 'PostgreSQL' : 'Local JSON Store',
    timestamp: new Date().toISOString()
  });
});

// PUSH pending offline records from a supervisor's device (UUID upsert, newest wins)
app.post('/api/sync/push', authMiddleware, async (req, res) => {
  try {
    const hospitalCode = req.body.hospitalCode || req.headers['x-hospital-code'] || 'MIL-HOSP-TPU-01';
    const recordsByStore = req.body.records || {};
    let saved = 0;

    if (pgPool) {
      for (const [storeName, list] of Object.entries(recordsByStore)) {
        if (!Array.isArray(list)) continue;
        for (const rec of list) {
          if (!rec || !rec.id) continue;
          const compositeId = `${hospitalCode}:${storeName}:${rec.id}`;
          const cleanRec = { ...rec, syncStatus: 'SYNCED', recordOrigin: 'CENTRAL' };
          await pgPool.query(
            `INSERT INTO tpu_sync_records (id, hospital_code, store_name, record_id, payload, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (id) DO UPDATE
             SET payload = EXCLUDED.payload, updated_at = EXCLUDED.updated_at
             WHERE EXCLUDED.updated_at >= tpu_sync_records.updated_at`,
            [compositeId, hospitalCode, storeName, rec.id, cleanRec, rec.updatedAt || new Date().toISOString()]
          );
          saved++;
        }
      }
    } else {
      const db = readJsonStore();
      if (!db[hospitalCode]) db[hospitalCode] = {};
      for (const [storeName, list] of Object.entries(recordsByStore)) {
        if (!Array.isArray(list)) continue;
        if (!db[hospitalCode][storeName]) db[hospitalCode][storeName] = {};
        for (const rec of list) {
          if (!rec || !rec.id) continue;
          const existing = db[hospitalCode][storeName][rec.id];
          const inTime = new Date(rec.updatedAt || 0).getTime();
          const exTime = existing ? new Date(existing.updatedAt || 0).getTime() : -1;
          if (!existing || inTime >= exTime) {
            db[hospitalCode][storeName][rec.id] = { ...rec, syncStatus: 'SYNCED', recordOrigin: 'CENTRAL' };
            saved++;
          }
        }
      }
      writeJsonStore(db);
    }

    res.json({ ok: true, saved, hospitalCode });
  } catch (err) {
    console.error('[SYNC PUSH ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

// PULL full shared hospital dataset so every supervisor sees all attendance & assessments
app.get('/api/sync/pull', authMiddleware, async (req, res) => {
  try {
    const hospitalCode = req.query.hospitalCode || req.headers['x-hospital-code'] || 'MIL-HOSP-TPU-01';
    const data = {};

    if (pgPool) {
      const result = await pgPool.query(
        'SELECT store_name, payload FROM tpu_sync_records WHERE hospital_code = $1',
        [hospitalCode]
      );
      for (const row of result.rows) {
        if (!data[row.store_name]) data[row.store_name] = [];
        data[row.store_name].push(row.payload);
      }
    } else {
      const db = readJsonStore();
      const hosp = db[hospitalCode] || {};
      for (const [storeName, map] of Object.entries(hosp)) {
        data[storeName] = Object.values(map);
      }
    }

    res.json({ ok: true, hospitalCode, data });
  } catch (err) {
    console.error('[SYNC PULL ERROR]', err);
    res.status(500).json({ error: err.message });
  }
});

// Also serve the static PWA from the parent folder when running locally!
app.use(express.static(path.join(__dirname, '..')));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Military Hospital TPU Server running on http://0.0.0.0:${PORT}`);
  console.log('Developed by Dr. Andualem Shewangizaw (MD) © 2026');
});
