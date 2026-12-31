const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { Pool } = require('pg');

const { DATABASE_URL, BOT_TOKEN, ADMIN_ID, PORT = 3000 } = process.env;
if (!DATABASE_URL || !BOT_TOKEN || !ADMIN_ID) throw new Error('Задайте DATABASE_URL, BOT_TOKEN и ADMIN_ID');

const db = new Pool({ connectionString: DATABASE_URL });
db.on('error', e => console.error(e.message));
const app = express();
app.use(express.json({ limit: '20kb' }));

// Проверяет, что запрос действительно пришёл из вашего бота
function telegramUser(initData) {
  const params = new URLSearchParams(initData);
  const hash = Buffer.from(params.get('hash') || '', 'hex');
  params.delete('hash');
  const check = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const expected = crypto.createHmac('sha256', secret).update(check).digest();
  if (hash.length !== expected.length || !crypto.timingSafeEqual(hash, expected)) return null;
  if (Date.now() / 1000 - Number(params.get('auth_date')) > 86400) return null;
  return JSON.parse(params.get('user') || 'null');
}

const route = fn => (req, res) => fn(req, res).catch(e => { console.error(e.message); res.status(500).json({}); });
const isAdmin = user => String(user.id) === ADMIN_ID.trim();

app.use('/api', (req, res, next) => {
  req.user = telegramUser(req.get('X-Telegram-Init-Data') || '');
  req.user ? next() : res.status(401).json({});
});

app.get('/api/entries', route(async (req, res) => {
  const { rows } = await db.query('SELECT id, date, name, sets FROM entries WHERE user_id=$1', [req.user.id]);
  res.json({ admin: isAdmin(req.user), entries: rows.map(r => ({ ...r, id: Number(r.id) })) });
}));

app.post('/api/entries', route(async (req, res) => {
  const { id, date, name, sets } = req.body || {};
  const ok = Number.isSafeInteger(id) && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    typeof name === 'string' && name.length > 0 && name.length <= 100 &&
    Array.isArray(sets) && sets.length > 0 && sets.length <= 50 &&
    sets.every(s => s && Number.isFinite(s.w) && s.w >= 0 && Number.isInteger(s.r) && s.r > 0);
  if (!ok) return res.status(400).json({});
  const who = [req.user.first_name, req.user.username && '@' + req.user.username].filter(Boolean).join(' ');
  await db.query(
    'INSERT INTO entries (user_id, id, who, date, name, sets) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
    [req.user.id, id, who, date, name, JSON.stringify(sets.map(({ w, r }) => ({ w, r })))]);
  res.json({});
}));

app.delete('/api/entries/:id', route(async (req, res) => {
  await db.query('DELETE FROM entries WHERE user_id=$1 AND id=$2', [req.user.id, Number(req.params.id) || 0]);
  res.json({});
}));

app.get('/api/admin', route(async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({});
  const { rows } = await db.query('SELECT user_id, who, date, name, sets FROM entries ORDER BY date DESC, id DESC LIMIT 1000');
  res.json(rows);
}));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

db.query(`CREATE TABLE IF NOT EXISTS entries (
  user_id BIGINT, id BIGINT, who TEXT, date TEXT, name TEXT, sets JSONB,
  PRIMARY KEY (user_id, id))`)
  .then(() => app.listen(PORT, () => console.log('GymNote запущен')))
  .catch(e => { console.error(e.message); process.exit(1); });
