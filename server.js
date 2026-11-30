const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(express.static('public')); 
app.use(session({
  secret: 'school-secret-key',
  resave: false,
  saveUninitialized: false
}));

// --- АВТОРИЗАЦИЯ ---
app.post('/api/login', (req, res) => {
  const { login, password } = req.body;
  db.get("SELECT * FROM users WHERE login = ?", [login], (err, user) => {
    if (err || !user) return res.status(400).json({ error: 'Неверный логин/пароль' });
    
    bcrypt.compare(password, user.password_hash, (err, isMatch) => {
      if (!isMatch) return res.status(400).json({ error: 'Неверный логин/пароль' });
      req.session.user = { id: user.id, login: user.login, role: user.role };
      res.json({ ok: true, role: user.role });
    });
  });
});

app.get('/api/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// --- ИВЕНТЫ ---
app.get('/api/events', (req, res) => {
  db.all('SELECT * FROM events ORDER BY event_date', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    res.json(rows);
  });
});

app.post('/api/events', (req, res) => {
  if (!req.session.user || (req.session.user.role !== 'parliament' && req.session.user.role !== 'zavuch')) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  const { title, description, event_date } = req.body;
  db.run('INSERT INTO events (title, description, event_date) VALUES (?, ?, ?)', 
    [title, description, event_date], 
    function(err) {
      if (err) return res.status(500).json({ error: 'Ошибка базы' });
      res.json({ ok: true });
    }
  );
});

app.delete('/api/events/:id', (req, res) => {
  if (!req.session.user || (req.session.user.role !== 'parliament' && req.session.user.role !== 'zavuch')) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  db.run('DELETE FROM events WHERE id = ?', [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    res.json({ ok: true });
  });
});

// --- АНОНИМНЫЕ СООБЩЕНИЯ ---
app.post('/api/messages', (req, res) => {
  const { text } = req.body;
  if (!text || text.trim() === '') return res.status(400).json({ error: 'Пустое сообщение' });
  db.run("INSERT INTO messages (text) VALUES (?)", [text], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    res.json({ ok: true });
  });
});

app.get('/api/messages/inbox', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'parliament') {
    return res.status(403).json({ error: 'Доступ только для парламента' });
  }
  db.all("SELECT * FROM messages WHERE status = 'inbox' ORDER BY created_at DESC", (err, rows) => {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    res.json(rows);
  });
});

app.post('/api/messages/:id/moderate', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'parliament') return res.status(403).json({ error: 'Нет доступа' });
  const action = req.body.action; 
  if (action === 'delete') {
    db.run('DELETE FROM messages WHERE id = ?', [req.params.id], () => res.json({ ok: true }));
  } else if (action === 'idea' || action === 'problem') {
    db.run('UPDATE messages SET status = ? WHERE id = ?', [action, req.params.id], () => res.json({ ok: true }));
  } else {
    res.status(400).json({ error: 'Неизвестное действие' });
  }
});

app.get('/api/messages/ideas', (req, res) => {
  if (!req.session.user || (req.session.user.role !== 'parliament' && req.session.user.role !== 'zavuch')) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  db.all("SELECT * FROM messages WHERE status = 'idea' ORDER BY created_at DESC", (err, rows) => {
    res.json(rows || []);
  });
});

// --- ГОЛОСОВАНИЯ ---
app.get('/api/polls', (req, res) => {
  db.all('SELECT * FROM polls WHERE is_active = 1 ORDER BY created_at DESC', (err, polls) => {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    if (polls.length === 0) return res.json([]);

    var pollIds = polls.map(function(p) { return p.id; }).join(',');
    
    db.all('SELECT * FROM poll_options WHERE poll_id IN (' + pollIds + ')', (err, options) => {
      if (err) return res.status(500).json({ error: 'Ошибка базы' });
      db.all('SELECT option_id, COUNT(*) as count FROM poll_votes WHERE poll_id IN (' + pollIds + ') GROUP BY option_id', (err, votes) => {
        if (err) return res.status(500).json({ error: 'Ошибка базы' });

        for (var i = 0; i < polls.length; i++) {
          var p = polls[i];
          p.options = [];
          p.total_votes = 0;
          for (var j = 0; j < options.length; j++) {
            if (options[j].poll_id === p.id) {
              var opt = options[j];
              var voteCount = 0;
              if (votes) {
                for (var k = 0; k < votes.length; k++) {
                  if (votes[k].option_id === opt.id) voteCount = votes[k].count;
                }
              }
              opt.votes = voteCount;
              p.total_votes += voteCount;
              p.options.push(opt);
            }
          }
        }
        res.json(polls);
      });
    });
  });
});

app.post('/api/polls', (req, res) => {
  if (!req.session.user || (req.session.user.role !== 'parliament' && req.session.user.role !== 'zavuch')) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  var question = req.body.question;
  var options = req.body.options;
  
  db.run('INSERT INTO polls (question) VALUES (?)', [question], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    var pollId = this.lastID;
    var stmt = db.prepare('INSERT INTO poll_options (poll_id, option_text) VALUES (?, ?)');
    for (var i = 0; i < options.length; i++) {
      stmt.run(pollId, options[i]);
    }
    stmt.finalize();
    res.json({ ok: true });
  });
});

app.post('/api/polls/:id/vote', (req, res) => {
  var pollId = req.params.id;
  var optionId = req.body.option_id;
  var voterKey = req.ip; 

  db.get('SELECT id FROM poll_votes WHERE poll_id = ? AND voter_key = ?', [pollId, voterKey], (err, row) => {
    if (row) return res.status(400).json({ error: 'Вы уже голосовали в этом опросе!' });
    db.run('INSERT INTO poll_votes (poll_id, option_id, voter_key) VALUES (?, ?, ?)', 
      [pollId, optionId, voterKey], 
      function(err) {
        if (err) return res.status(500).json({ error: 'Ошибка базы' });
        res.json({ ok: true });
      }
    );
  });
});

app.delete('/api/polls/:id', (req, res) => {
  if (!req.session.user || (req.session.user.role !== 'parliament' && req.session.user.role !== 'zavuch')) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  var pollId = req.params.id;
  
  db.run('DELETE FROM poll_options WHERE poll_id = ?', [pollId], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    db.run('DELETE FROM poll_votes WHERE poll_id = ?', [pollId], function(err) {
      if (err) return res.status(500).json({ error: 'Ошибка базы' });
      db.run('DELETE FROM polls WHERE id = ?', [pollId], function(err) {
        if (err) return res.status(500).json({ error: 'Ошибка базы' });
        res.json({ ok: true });
      });
    });
  });
});

// --- КЛУБЫ ---
app.get('/api/clubs', (req, res) => {
  db.all('SELECT * FROM clubs ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    res.json(rows);
  });
});

app.post('/api/clubs', (req, res) => {
  var login = req.body.login;
  var password = req.body.password;
  var name = req.body.name;
  var description = req.body.description;
  var schedule = req.body.schedule;
  var contact = req.body.contact;
  
  if (!login || !password || !name) {
    return res.status(400).json({ error: 'Заполните обязательные поля' });
  }

  bcrypt.hash(password, 10, (err, hash) => {
    if (err) return res.status(500).json({ error: 'Ошибка сервера' });

    db.run("INSERT INTO users (login, password_hash, role) VALUES (?, ?, 'leader')", 
      [login, hash], 
      function(err) {
        if (err) return res.status(400).json({ error: 'Этот логин уже занят' });
        
        var newLeaderId = this.lastID;

        db.run('INSERT INTO clubs (name, description, schedule, contact, leader_id) VALUES (?, ?, ?, ?, ?)', 
          [name, description, schedule, contact, newLeaderId], 
          function(err) {
            if (err) return res.status(500).json({ error: 'Ошибка базы при создании клуба' });
            res.json({ ok: true });
          }
        );
      }
    );
  });
});

app.delete('/api/clubs/:id', (req, res) => {
  if (!req.session.user || (req.session.user.role !== 'parliament' && req.session.user.role !== 'zavuch')) {
    return res.status(403).json({ error: 'Нет доступа' });
  }
  db.run('DELETE FROM clubs WHERE id = ?', [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: 'Ошибка базы' });
    res.json({ ok: true });
  });
});
// --- ЗАЯВКИ В КЛУБЫ ---
app.post('/api/clubs/apply', (req, res) => {
  var club_id = req.body.club_id;
  var name = req.body.student_name;
  var cls = req.body.student_class;
  var age = req.body.student_age;
  var msg = req.body.message;

  if (!name || !msg) return res.status(400).json({ error: 'Заполните обязательные поля' });

  db.run('INSERT INTO club_applications (club_id, student_name, student_class, student_age, message) VALUES (?, ?, ?, ?, ?)',
    [club_id, name, cls, age, msg],
    function(err) {
      if (err) return res.status(500).json({ error: 'Ошибка базы' });
      res.json({ ok: true });
    }
  );
});

app.get('/api/clubs/applications', (req, res) => {
  if (!req.session.user) return res.status(403).json({ error: 'Нет доступа' });
  
  var role = req.session.user.role;
  var userId = req.session.user.id;

  if (role === 'leader') {
    db.all('SELECT a.*, c.name as club_name FROM club_applications a JOIN clubs c ON a.club_id = c.id WHERE c.leader_id = ? ORDER BY a.created_at DESC', [userId], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Ошибка базы' });
      res.json(rows);
    });
  } else if (role === 'parliament' || role === 'zavuch') {
    db.all('SELECT a.*, c.name as club_name FROM club_applications a JOIN clubs c ON a.club_id = c.id ORDER BY a.created_at DESC', (err, rows) => {
      if (err) return res.status(500).json({ error: 'Ошибка базы' });
      res.json(rows);
    });
  } else {
    res.status(403).json({ error: 'Нет доступа' });
  }
});
// --- ЗАПУСК СЕРВЕРА ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Сервер запущен: http://localhost:' + PORT));