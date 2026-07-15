/* ============================================================
   NeuroLearn backend — Node HTTP server + SQLite (node:sqlite)
   Zero external dependencies. Requires Node >= 22.5.
   Run:  node server.js      (or: npm start)
   ============================================================ */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const core = require('./neuro-core.js');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.NEUROLEARN_DB || path.join(__dirname, 'neurolearn.db');
const PUBLIC_DIR = path.join(__dirname, 'public');
const DEFAULT_SETTINGS = { sessionLength: 10, defaultSubject: 'All', reducedMotion: false, soundEffects: false, autoExplain: true };

/* ---------- database ---------- */
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS items(
    id TEXT PRIMARY KEY, subject TEXT, topic TEXT, difficulty TEXT, type TEXT,
    question TEXT, choices TEXT, answer TEXT, explanation TEXT,
    priority TEXT, next_review TEXT, last_reviewed TEXT,
    mastered INTEGER DEFAULT 0, misconception INTEGER DEFAULT 0,
    attempts INTEGER DEFAULT 0, latest_result INTEGER, latest_confidence TEXT,
    sort_order INTEGER
  );
  CREATE TABLE IF NOT EXISTS attempts(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id TEXT, correct INTEGER, confidence TEXT, date TEXT, session_id TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
`);

/* ---------- prepared statements ---------- */
const S = {
  insertItem: db.prepare(`INSERT OR REPLACE INTO items
    (id,subject,topic,difficulty,type,question,choices,answer,explanation,priority,next_review,last_reviewed,mastered,misconception,attempts,latest_result,latest_confidence,sort_order)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`),
  insertAttempt: db.prepare(`INSERT INTO attempts (item_id,correct,confidence,date,session_id,created_at) VALUES (?,?,?,?,?,?)`),
  updateItem: db.prepare(`UPDATE items SET priority=?,next_review=?,last_reviewed=?,mastered=?,misconception=?,attempts=?,latest_result=?,latest_confidence=? WHERE id=?`),
  getItem: db.prepare(`SELECT * FROM items WHERE id=?`),
  allItems: db.prepare(`SELECT * FROM items ORDER BY sort_order`),
  itemAttempts: db.prepare(`SELECT correct,confidence,date,session_id FROM attempts WHERE item_id=? ORDER BY id`),
  countItems: db.prepare(`SELECT COUNT(*) n FROM items`),
  clearAttempts: db.prepare(`DELETE FROM attempts`),
  clearItems: db.prepare(`DELETE FROM items`),
  resetItem: db.prepare(`UPDATE items SET priority='Medium',next_review=?,last_reviewed=NULL,mastered=0,misconception=0,attempts=0,latest_result=NULL,latest_confidence=NULL`),
  setSetting: db.prepare(`INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)`),
  allSettings: db.prepare(`SELECT key,value FROM settings`)
};

/* transaction helper (node:sqlite has no .transaction()) */
function runTx(fn) {
  db.exec('BEGIN');
  try { fn(); db.exec('COMMIT'); }
  catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
}

/* ---------- seeding ---------- */
function seedDemo() {
  runTx(() => {
    S.clearAttempts.run();
    S.clearItems.run();
    const items = core.buildDemoItems();
    items.forEach((it, idx) => {
      S.insertItem.run(
        it.id, it.subject, it.topic, it.difficulty, it.type, it.q,
        it.choices ? JSON.stringify(it.choices) : null, JSON.stringify(it.answer), it.explanation,
        it.priority, it.nextReview, it.lastReviewed,
        it.mastered ? 1 : 0, it.misconception ? 1 : 0, it.attempts,
        it.latestResult == null ? null : (it.latestResult ? 1 : 0), it.latestConfidence, idx
      );
      (it.history || []).forEach(h => {
        S.insertAttempt.run(it.id, h.correct ? 1 : 0, h.confidence, h.date, h.sessionId || 'demo', new Date().toISOString());
      });
    });
    for (const k in DEFAULT_SETTINGS) S.setSetting.run(k, JSON.stringify(DEFAULT_SETTINGS[k]));
  });
}
if (S.countItems.get().n === 0) { console.log('[db] empty — seeding demo data'); seedDemo(); }

/* ---------- assemble frontend-shaped objects ---------- */
function rowToItem(row) {
  const hist = S.itemAttempts.all(row.id).map(a => ({ date: a.date, correct: !!a.correct, confidence: a.confidence, sessionId: a.session_id }));
  return {
    id: row.id, subject: row.subject, topic: row.topic, difficulty: row.difficulty, type: row.type,
    q: row.question, choices: row.choices ? JSON.parse(row.choices) : null, answer: JSON.parse(row.answer), explanation: row.explanation,
    history: hist, attempts: row.attempts,
    latestResult: row.latest_result == null ? null : !!row.latest_result,
    latestConfidence: row.latest_confidence, priority: row.priority, nextReview: row.next_review,
    lastReviewed: row.last_reviewed, mastered: !!row.mastered, misconception: !!row.misconception
  };
}
function getSettings() {
  const s = Object.assign({}, DEFAULT_SETTINGS);
  S.allSettings.all().forEach(r => { try { s[r.key] = JSON.parse(r.value); } catch (e) { s[r.key] = r.value; } });
  return s;
}
function getState() { return { items: S.allItems.all().map(rowToItem), settings: getSettings() }; }

/* ---------- API handlers ---------- */
function recordAttempt(body) {
  const row = S.getItem.get(body.itemId);
  if (!row) return { error: 'unknown item' };
  const item = rowToItem(row);
  const feedback = core.scheduleReview(item, !!body.correct, body.confidence, core.todayISO(), body.sessionId || null);
  runTx(() => {
    S.insertAttempt.run(item.id, body.correct ? 1 : 0, body.confidence, core.todayISO(), body.sessionId || null, new Date().toISOString());
    S.updateItem.run(item.priority, item.nextReview, item.lastReviewed, item.mastered ? 1 : 0, item.misconception ? 1 : 0,
      item.attempts, item.latestResult ? 1 : 0, item.latestConfidence, item.id);
  });
  return { item: rowToItem(S.getItem.get(item.id)), feedback };
}
function saveSettings(settings) {
  runTx(() => { for (const k in settings) S.setSetting.run(k, JSON.stringify(settings[k])); });
  return { ok: true, settings: getSettings() };
}
function resetProgress() {
  runTx(() => { S.clearAttempts.run(); S.resetItem.run(core.todayISO()); });
  return getState();
}
function importState(payload) {
  runTx(() => {
    S.clearAttempts.run(); S.clearItems.run();
    (payload.items || []).forEach((it, idx) => {
      S.insertItem.run(
        it.id, it.subject, it.topic, it.difficulty, it.type, it.q,
        it.choices ? JSON.stringify(it.choices) : null, JSON.stringify(it.answer), it.explanation,
        it.priority || 'Medium', it.nextReview || core.todayISO(), it.lastReviewed || null,
        it.mastered ? 1 : 0, it.misconception ? 1 : 0, it.attempts || 0,
        it.latestResult == null ? null : (it.latestResult ? 1 : 0), it.latestConfidence || null, idx
      );
      (it.history || []).forEach(h => S.insertAttempt.run(it.id, h.correct ? 1 : 0, h.confidence, h.date, h.sessionId || null, new Date().toISOString()));
    });
    if (payload.settings) for (const k in payload.settings) S.setSetting.run(k, JSON.stringify(payload.settings[k]));
  });
  return getState();
}

/* ---------- static file serving ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png' };
function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/html' }); return res.end('<h1>404 Not Found</h1>'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
}

/* ---------- request router ---------- */
function json(res, code, obj, headers) {
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json' }, headers || {}));
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = ''; req.on('data', c => { data += c; if (data.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url.startsWith('/api/')) {
      if (url === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true, name: 'NeuroLearn API' });
      if (url === '/api/state' && req.method === 'GET') return json(res, 200, getState());
      if (url === '/api/attempt' && req.method === 'POST') { const b = await readBody(req); return json(res, 200, recordAttempt(b)); }
      if (url === '/api/settings' && req.method === 'PUT') { const b = await readBody(req); return json(res, 200, saveSettings(b.settings || b)); }
      if (url === '/api/reset/progress' && req.method === 'POST') return json(res, 200, resetProgress());
      if (url === '/api/reset/demo' && req.method === 'POST') { seedDemo(); return json(res, 200, getState()); }
      if (url === '/api/import' && req.method === 'POST') { const b = await readBody(req); return json(res, 200, importState(b)); }
      if (url === '/api/export' && req.method === 'GET') {
        const state = getState();
        return json(res, 200, { app: 'NeuroLearn', version: 1, exported: core.todayISO(), settings: state.settings, items: state.items },
          { 'Content-Disposition': 'attachment; filename="neurolearn-progress.json"' });
      }
      return json(res, 404, { error: 'not found' });
    }
    serveStatic(req, res);
  } catch (e) {
    console.error('[error]', e);
    json(res, 500, { error: e.message });
  }
});

server.listen(PORT, () => {
  console.log('\n  NeuroLearn full-stack app running');
  console.log('  → http://localhost:' + PORT);
  console.log('  Database: ' + DB_PATH + '\n');
});
