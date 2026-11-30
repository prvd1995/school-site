const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./school.db');

db.serialize(() => {
  db.run("CREATE TABLE IF NOT EXISTS users (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "login TEXT UNIQUE," +
    "password_hash TEXT," +
    "role TEXT CHECK(role IN ('student','parliament','zavuch','leader')) DEFAULT 'student'," +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS events (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "title TEXT, description TEXT, event_date TEXT," +
    "created_by INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS messages (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "text TEXT," +
    "status TEXT CHECK(status IN ('inbox','idea','problem')) DEFAULT 'inbox'," +
    "forwarded_at TEXT, forwarded_note TEXT," +
    "moderated_by INTEGER, moderated_at TEXT," +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS polls (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "question TEXT, is_active INTEGER DEFAULT 1," +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS poll_options (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "poll_id INTEGER, option_text TEXT" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS poll_votes (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "poll_id INTEGER, option_id INTEGER, voter_key TEXT" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS comments (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "user_id INTEGER," +
    "target_type TEXT CHECK(target_type IN ('event','poll'))," +
    "target_id INTEGER, text TEXT," +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP," +
    "is_deleted INTEGER DEFAULT 0," +
    "deleted_by INTEGER, deleted_at TEXT" +
  ")");

  db.run("CREATE TABLE IF NOT EXISTS clubs (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT," +
    "name TEXT, description TEXT," +
    "schedule TEXT, contact TEXT," +
    "leader_id INTEGER," +
    "created_at TEXT DEFAULT CURRENT_TIMESTAMP" +
  ")");
});
// 7. ЗАЯВКИ В КЛУБЫ
db.run("CREATE TABLE IF NOT EXISTS club_applications (" +
  "id INTEGER PRIMARY KEY AUTOINCREMENT," +
  "club_id INTEGER," +
  "student_name TEXT," +
  "student_class TEXT," +
  "student_age TEXT," +
  "message TEXT," +
  "created_at TEXT DEFAULT CURRENT_TIMESTAMP" +
")");
module.exports = db;