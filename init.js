const bcrypt = require('bcrypt');
const db = require('./db');

const adminPassword = 'admin123';

bcrypt.hash(adminPassword, 10, (err, hash) => {
  if (err) throw err;
  
  db.run("INSERT OR IGNORE INTO users (login, password_hash, role) VALUES ('parliament', ?, 'parliament')", [hash], function(err) {
    if (err) console.log('Ошибка парламента:', err.message);
    else console.log('Парламент создан!');
    
    db.run("INSERT OR IGNORE INTO users (login, password_hash, role) VALUES ('zavuch', ?, 'zavuch')", [hash], function(err) {
      if (err) console.log('Ошибка завуча:', err.message);
      else console.log('Завуч создан!');
    });
  });
});
