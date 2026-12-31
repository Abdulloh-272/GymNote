const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { Pool } = require('pg');

const { DATABASE_URL, BOT_TOKEN, ADMIN_ID = '', PORT = 3000 } = process.env;
if (!DATABASE_URL || !BOT_TOKEN) throw new Error('Задайте DATABASE_URL и BOT_TOKEN');

const db = new Pool({ connectionString: DATABASE_URL });
db.on('error', e => console.error(e.message));
const app = express();
app.use(express.json({ limit: '300kb' }));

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

app.use('/api', (req, res, next) => {
  req.user = telegramUser(req.get('X-Telegram-Init-Data') || '');
  req.user ? next() : res.status(401).json({});
});

const isAdmin = user => String(user.id) === ADMIN_ID.trim();

app.get('/api/stats', route(async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({});
  const { rows } = await db.query(`SELECT count(*)::int AS total,
    count(*) FILTER (WHERE seen > now() - interval '7 days')::int AS week FROM users`);
  const list = await db.query('SELECT user_id AS id, name, username, seen FROM users ORDER BY seen DESC LIMIT 500');
  res.json({ ...rows[0], users: list.rows });
}));

app.get('/api/entries', route(async (req, res) => {
  await db.query(`INSERT INTO users (user_id, seen, name, username) VALUES ($1, now(), $2, $3)
    ON CONFLICT (user_id) DO UPDATE SET seen=now(), name=EXCLUDED.name, username=EXCLUDED.username`,
    [req.user.id, req.user.first_name || '', req.user.username || null]);
  const { rows } = await db.query('SELECT id, date, name, sets FROM entries WHERE user_id=$1', [req.user.id]);
  const m = await db.query('SELECT data FROM meta WHERE user_id=$1', [req.user.id]);
  res.json({ admin: isAdmin(req.user), meta: m.rows[0]?.data || {}, entries: rows.map(r => ({ ...r, id: Number(r.id) })) });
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
    'INSERT INTO entries (user_id, id, who, date, name, sets) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id, id) DO UPDATE SET date=EXCLUDED.date, name=EXCLUDED.name, sets=EXCLUDED.sets',
    [req.user.id, id, who, date, name, JSON.stringify(sets.map(({ w, r }) => ({ w, r })))]);
  if (Math.abs(Date.now() - id) < 600000) { // только новые записи, не правки
    const due = Date.now() + 3 * 3600000, lang = req.get('X-Lang') === 'en' ? 'en' : 'ru';
    await db.query('INSERT INTO reminders VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET due=EXCLUDED.due, lang=EXCLUDED.lang',
      [req.user.id, new Date(due), lang]);
    schedule(String(req.user.id), due, lang);
  }
  res.json({});
}));

app.delete('/api/entries/:id', route(async (req, res) => {
  await db.query('DELETE FROM entries WHERE user_id=$1 AND id=$2', [req.user.id, Number(req.params.id) || 0]);
  res.json({});
}));

app.put('/api/meta', route(async (req, res) => {
  const { programs, weights } = req.body || {};
  if (!Array.isArray(programs) || !weights || typeof weights !== 'object') return res.status(400).json({});
  await db.query('INSERT INTO meta VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET data=EXCLUDED.data',
    [req.user.id, JSON.stringify({ programs, weights })]);
  res.json({});
}));

// Напоминание через 3 часа после последнего упражнения
const timers = new Map();
function schedule(id, due, lang) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => remind(id, lang).catch(e => console.error(e.message)), Math.max(0, due - Date.now())));
}
async function remind(id, lang) {
  const done = await db.query('DELETE FROM reminders WHERE user_id=$1 AND due<=now()+interval \'1 minute\'', [id]);
  if (!done.rowCount) return;
  const text = lang === 'en'
    ? 'You have not saved your workout. Open GymNote and tap “Finish and save workout”.'
    : 'Вы не сохранили тренировку. Откройте GymNote и нажмите «Завершить и сохранить тренировку».';
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: id, text })
  });
  if (!res.ok) console.error('Напоминание не отправлено:', res.status);
}

app.post('/api/finish', route(async (req, res) => {
  clearTimeout(timers.get(String(req.user.id)));
  await db.query('DELETE FROM reminders WHERE user_id=$1', [req.user.id]);
  res.json({});
}));

app.get('/ping', (req, res) => res.send('ok'));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/app.js', (req, res) => res.sendFile(path.join(__dirname, 'app.js')));

db.query(`CREATE TABLE IF NOT EXISTS entries (
  user_id BIGINT, id BIGINT, who TEXT, date TEXT, name TEXT, sets JSONB,
  PRIMARY KEY (user_id, id));
  CREATE TABLE IF NOT EXISTS meta (user_id BIGINT PRIMARY KEY, data JSONB);
  CREATE TABLE IF NOT EXISTS reminders (user_id BIGINT PRIMARY KEY, due TIMESTAMPTZ, lang TEXT);
  CREATE TABLE IF NOT EXISTS users (user_id BIGINT PRIMARY KEY, seen TIMESTAMPTZ);
  INSERT INTO users SELECT DISTINCT user_id, now() FROM entries ON CONFLICT DO NOTHING;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT, ADD COLUMN IF NOT EXISTS username TEXT`)
  .then(async () => {
    const { rows } = await db.query('SELECT * FROM reminders');
    rows.forEach(x => schedule(String(x.user_id), x.due.getTime(), x.lang));
  })
  .then(() => app.listen(PORT, () => console.log('GymNote запущен')))
  .catch(e => { console.error(e.message); process.exit(1); });
