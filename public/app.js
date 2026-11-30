document.addEventListener('DOMContentLoaded', function() {
  
  // 1. ПРОВЕРКА АВТОРИЗАЦИИ
  var loginForm = document.getElementById('login-form');
  var adminPanel = document.getElementById('admin-panel');
  var loginSection = document.getElementById('login-section');
  var loginError = document.getElementById('login-error');

  function checkAuth() {
    fetch('/api/me').then(function(res) { return res.json(); }).then(function(data) {
      if (data.user) {
        if (loginSection) {
          loginSection.style.display = 'none';
          adminPanel.style.display = 'block';
          document.getElementById('user-login').textContent = data.user.login;
          document.getElementById('user-role').textContent = data.user.role;
          
          var inboxTitle = document.getElementById('inbox-title');
          var inboxList = document.getElementById('inbox-list');
          var eventsManager = document.getElementById('events-manager');
          var pollsManager = document.getElementById('polls-manager');
          var clubsManager = document.getElementById('clubs-manager');

          if (data.user.role === 'parliament' || data.user.role === 'zavuch' || data.user.role === 'leader') {
              if(eventsManager) eventsManager.style.display = 'block';
              if(pollsManager) pollsManager.style.display = 'block';
              if(clubsManager) clubsManager.style.display = 'block';

    loadApplications(); // <-- ВОТ ЭТА СТРОЧКА

              if(data.user.role === 'parliament') {
                  if(inboxTitle) inboxTitle.style.display = 'block';
                  if(inboxList) inboxList.style.display = 'block';
                  loadInbox(); 
              } else {
                  if(inboxTitle) inboxTitle.style.display = 'none';
                  if(inboxList) inboxList.style.display = 'none';
              }
          }
        }
      } else {
        if (loginSection) {
          loginSection.style.display = 'block';
          adminPanel.style.display = 'none';
        }
      }
    });
  }
  checkAuth(); 

  // 2. ВХОД
  if (loginForm) {
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();
      fetch('/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: document.getElementById('login').value, password: document.getElementById('password').value })
      }).then(function(res) { return res.json(); }).then(function(data) {
        if (data.ok) { loginError.textContent = ''; checkAuth(); } 
        else { loginError.textContent = data.error; }
      }).catch(function() { loginError.textContent = 'Ошибка соединения'; });
    });
  }

  // 3. ВЫХОД
  var logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function() {
      fetch('/api/logout', { method: 'POST' }).then(function() { location.reload(); });
    });
  }

  // 4. АНОНИМКИ (Модерация)
  function loadInbox() {
    var inboxList = document.getElementById('inbox-list');
    if (!inboxList) return;
    fetch('/api/messages/inbox').then(function(res) { return res.json(); }).then(function(messages) {
      if (messages.error) { inboxList.innerHTML = '<p style="color: red;">' + messages.error + '</p>'; return; }
      if (messages.length === 0) { inboxList.innerHTML = '<p>Пока нет новых сообщений.</p>'; return; }
      var html = '';
      for (var i = 0; i < messages.length; i++) {
        var m = messages[i];
        html += '<div class="card" style="background: #fff; border-left: 4px solid #e74c3c; padding: 15px; margin-bottom: 10px;">';
        html += '<p>' + m.text + '</p>';
        html += '<small style="color: #888;">' + m.created_at + '</small>';
        html += '<div style="margin-top: 10px;">';
        html += '<button onclick="moderateMsg(' + m.id + ', \'idea\')" style="background: #2ecc71; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer;">💡 В Идеи</button> ';
        html += '<button onclick="moderateMsg(' + m.id + ', \'delete\')" style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 3px; cursor: pointer;">🗑 Удалить</button>';
        html += '</div></div>';
      }
      inboxList.innerHTML = html;
    });
  }

  window.moderateMsg = function(id, action) {
    if (action === 'delete' && !confirm('Удалить сообщение навсегда?')) return;
    fetch('/api/messages/' + id + '/moderate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: action })
    }).then(function() { loadInbox(); });
  };

  // 5. ОТПРАВКА АНОНИМКИ
  var messageForm = document.getElementById('message-form');
  if (messageForm) {
    messageForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var text = document.getElementById('message-text').value;
      fetch('/api/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text })
      }).then(function(res) { return res.json(); }).then(function(data) {
        var msg = document.getElementById('status-msg');
        if (data.ok) { msg.style.color = 'green'; msg.textContent = 'Отправлено!'; messageForm.reset(); } 
        else { msg.style.color = 'red'; msg.textContent = data.error; }
      });
    });
  }

  // 6. ФОРМЫ В АДМИНКЕ (Ивенты, Опросы, Клубы)
  var eventForm = document.getElementById('event-form');
  if (eventForm) {
    eventForm.addEventListener('submit', function(e) {
      e.preventDefault();
      fetch('/api/events', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: document.getElementById('event-title').value, description: document.getElementById('event-desc').value, event_date: document.getElementById('event-date').value })
      }).then(function(res) { return res.json(); }).then(function(data) {
        var status = document.getElementById('event-status');
        if (data.ok) { status.style.color = 'green'; status.textContent = 'Ивент добавлен!'; eventForm.reset(); }
        else { status.style.color = 'red'; status.textContent = 'Ошибка: ' + data.error; }
      });
    });
  }

  var pollForm = document.getElementById('poll-form');
  if (pollForm) {
    pollForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var options = [document.getElementById('poll-opt1').value, document.getElementById('poll-opt2').value];
      var opt3 = document.getElementById('poll-opt3').value;
      if (opt3.trim() !== '') options.push(opt3);
      
      fetch('/api/polls', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: document.getElementById('poll-question').value, options: options })
      }).then(function(res) { return res.json(); }).then(function(data) {
        var status = document.getElementById('poll-status');
        if (data.ok) { status.style.color = 'green'; status.textContent = 'Опрос создан!'; pollForm.reset(); }
        else { status.style.color = 'red'; status.textContent = 'Ошибка: ' + data.error; }
      });
    });
  }

  var clubForm = document.getElementById('club-form');
  if (clubForm) {
    clubForm.addEventListener('submit', function(e) {
      e.preventDefault();
      fetch('/api/clubs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: document.getElementById('club-name').value, 
          description: document.getElementById('club-desc').value,
          schedule: document.getElementById('club-schedule').value,
          contact: document.getElementById('club-contact').value
        })
      }).then(function(res) { return res.json(); }).then(function(data) {
        var status = document.getElementById('club-status');
        if (data.ok) { status.style.color = 'green'; status.textContent = 'Клуб добавлен!'; clubForm.reset(); }
        else { status.style.color = 'red'; status.textContent = 'Ошибка: ' + data.error; }
      });
    });
  }

  // 7. ИВЕНТЫ (Публичная часть)
  var eventsList = document.getElementById('events-list');
  if (eventsList) {
    fetch('/api/me').then(function(res) { return res.json(); }).then(function(authData) {
      var isAdmin = authData.user && (authData.user.role === 'parliament' || authData.user.role === 'zavuch' || authData.user.role === 'leader');
      fetch('/api/events').then(function(res) { return res.json(); }).then(function(events) {
        if (events.length === 0) { eventsList.innerHTML = '<p>Пока нет ивентов.</p>'; return; }
        var html = '';
        for (var i = 0; i < events.length; i++) {
          var ev = events[i];
          html += '<div class="card" style="position: relative;">';
          html += '<h3>' + ev.title + '</h3><p>' + ev.description + '</p><small>Дата: ' + ev.event_date + '</small>';
          if (isAdmin) html += '<button onclick="deleteEvent(' + ev.id + ')" style="position: absolute; top: 10px; right: 10px; background: #e74c3c; color: white; border: none; border-radius: 3px; padding: 5px 10px; cursor: pointer;">🗑 Удалить</button>';
          html += '</div>';
        }
        eventsList.innerHTML = html;
      });
    });
  }

  window.deleteEvent = function(id) {
    if (!confirm('Удалить ивент?')) return;
    fetch('/api/events/' + id, { method: 'DELETE' }).then(function() { location.reload(); });
  };

  // 8. ГОЛОСОВАНИЯ (Публичная часть)
  var pollsList = document.getElementById('polls-list');
  if (pollsList) {
    loadPolls();
  }

  function loadPolls() {
    fetch('/api/me').then(function(res) { return res.json(); }).then(function(authData) {
      var isAdmin = authData.user && (authData.user.role === 'parliament' || authData.user.role === 'zavuch' || authData.user.role === 'leader');
      fetch('/api/polls').then(function(res) { return res.json(); }).then(function(polls) {
        if (polls.length === 0) { pollsList.innerHTML = '<p>Пока нет активных голосований.</p>'; return; }
        var html = '';
        for (var i = 0; i < polls.length; i++) {
          var p = polls[i];
          html += '<div class="card" style="margin-bottom: 20px; position: relative;">';
          html += '<h3>' + p.question + '</h3>';
          if (isAdmin) html += '<button onclick="deletePoll(' + p.id + ')" style="position: absolute; top: 15px; right: 15px; background: #e74c3c; color: white; border: none; border-radius: 3px; padding: 5px 10px; cursor: pointer;">🗑 Удалить</button>';
          html += '<p style="font-size: 14px; color: #666;">Всего проголосовало: ' + p.total_votes + '</p><div style="margin-top: 15px;">';
          for (var j = 0; j < p.options.length; j++) {
            var opt = p.options[j];
            var percent = p.total_votes === 0 ? 0 : Math.round((opt.votes / p.total_votes) * 100);
            html += '<div style="margin-bottom: 10px;"><div style="display: flex; justify-content: space-between; margin-bottom: 5px;"><span>' + opt.option_text + '</span><span>' + percent + '% (' + opt.votes + ')</span></div>';
            html += '<div style="width: 100%; background: #eee; height: 20px; border-radius: 10px; overflow: hidden;"><div style="width: ' + percent + '%; background: #3498db; height: 100%;"></div></div>';
            html += '<button onclick="vote(' + p.id + ', ' + opt.id + ')" style="margin-top: 5px; padding: 5px 10px; background: #ecf0f1; border: 1px solid #bdc3c7; border-radius: 5px; cursor: pointer;">Голосовать</button></div>';
          }
          html += '</div></div>';
        }
        pollsList.innerHTML = html;
      });
    });
  }

  window.vote = function(pollId, optionId) {
    fetch('/api/polls/' + pollId + '/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ option_id: optionId }) })
      .then(function(res) { return res.json(); }).then(function(data) {
        if (data.ok) { loadPolls(); } else { alert(data.error); }
      });
  };

  window.deletePoll = function(id) {
    if (!confirm('Удалить опрос?')) return;
    fetch('/api/polls/' + id, { method: 'DELETE' }).then(function() { loadPolls(); });
  };

  // 9. КЛУБЫ (Публичная часть)
  var clubsList = document.getElementById('clubs-list');
  if (clubsList) {
    loadClubs();
  }

  function loadClubs() {
    fetch('/api/me').then(function(res) { return res.json(); }).then(function(authData) {
      var isAdmin = authData.user && (authData.user.role === 'parliament' || authData.user.role === 'zavuch');
      
      fetch('/api/clubs').then(function(res) { return res.json(); }).then(function(clubs) {
        if (clubs.length === 0) { clubsList.innerHTML = '<p>Пока нет клубов.</p>'; return; }
        var html = '';
        for (var i = 0; i < clubs.length; i++) {
          var c = clubs[i];
          html += '<div class="card" style="position: relative; border-left: 4px solid #9b59b6; padding: 20px;">';
          html += '<h3>' + c.name + '</h3>';
          html += '<p><strong>О клубе:</strong> ' + c.description + '</p>';
          html += '<p><strong>Расписание:</strong> ' + c.schedule + '</p>';
          html += '<p style="color: #666;"><strong>Контакт:</strong> ' + c.contact + '</p>';
          html += '<button onclick="applyToClub(' + c.id + ', \'' + c.name + '\')" style="padding: 10px 20px; background: #3498db; color: white; border: none; border-radius: 5px; cursor: pointer; margin-top: 10px;">✉️ Подать заявку</button>';
          
          if (isAdmin) {
            html += '<button onclick="deleteClub(' + c.id + ')" style="position: absolute; top: 15px; right: 15px; background: #e74c3c; color: white; border: none; border-radius: 3px; padding: 5px 10px; cursor: pointer;">🗑 Удалить</button>';
          }
          html += '</div>';
        }
        clubsList.innerHTML = html;
      });
    });
  }

  window.deleteClub = function(id) {
    if (!confirm('Удалить этот клуб?')) return;
    fetch('/api/clubs/' + id, { method: 'DELETE' })
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (data.ok) { loadClubs(); } 
        else { alert('Ошибка: ' + data.error); }
      });
  };

  window.applyToClub = function(id, name) {
    alert('Вы нажали "Подать заявку" в клуб "' + name + '". Скоро здесь появится анкета!');
  };

  // 10. СОЗДАНИЕ КЛУБА С РЕГИСТРАЦИЕЙ
  var btnCreate = document.getElementById('btn-create-club');
  var createSection = document.getElementById('create-club-section');
  
  if (btnCreate) {
    btnCreate.addEventListener('click', function() {
      createSection.style.display = 'block';
      btnCreate.style.display = 'none';
      window.scrollTo(0, document.body.scrollHeight); 
    });
  }

  var newClubForm = document.getElementById('new-club-form');
  if (newClubForm) {
    newClubForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var status = document.getElementById('create-club-status');
      status.style.color = 'blue';
      status.textContent = 'Создаем...';

      fetch('/api/clubs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: document.getElementById('new-leader-login').value,
          password: document.getElementById('new-leader-pass').value,
          name: document.getElementById('club-name').value,
          description: document.getElementById('club-desc').value,
          schedule: document.getElementById('club-schedule').value,
          contact: document.getElementById('club-contact').value
        })
      }).then(function(res) { return res.json(); }).then(function(data) {
        if (data.ok) {
          status.style.color = 'green';
          status.textContent = 'Клуб успешно создан! Теперь вы можете войти в Админку под своим логином.';
          newClubForm.reset();
          loadClubs();
        } else {
          status.style.color = 'red';
          status.textContent = 'Ошибка: ' + data.error;
        }
      });
    });
  }
// 11. ЗАЯВКИ В КЛУБЫ
window.applyToClub = function(id, name) {
  document.getElementById('apply-modal').style.display = 'flex';
  document.getElementById('modal-club-name').textContent = 'Заявка в клуб "' + name + '"';
  document.getElementById('apply-club-id').value = id;
  document.getElementById('apply-status').textContent = '';
};

var closeModal = document.getElementById('close-modal');
if (closeModal) {
  closeModal.addEventListener('click', function() {
    document.getElementById('apply-modal').style.display = 'none';
  });
}

var applyForm = document.getElementById('apply-form');
if (applyForm) {
  applyForm.addEventListener('submit', function(e) {
    e.preventDefault();
    var status = document.getElementById('apply-status');
    status.style.color = 'blue';
    status.textContent = 'Отправляем...';

    fetch('/api/clubs/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        club_id: document.getElementById('apply-club-id').value,
        student_name: document.getElementById('app-name').value,
        student_class: document.getElementById('app-class').value,
        student_age: document.getElementById('app-age').value,
        message: document.getElementById('app-msg').value
      })
    }).then(function(res) { return res.json(); }).then(function(data) {
      if (data.ok) {
        status.style.color = 'green';
        status.textContent = 'Заявка успешно отправлена! Лидер клуба скоро свяжется с вами.';
        applyForm.reset();
        setTimeout(function() { document.getElementById('apply-modal').style.display = 'none'; }, 3000);
      } else {
        status.style.color = 'red';
        status.textContent = 'Ошибка: ' + data.error;
      }
    });
  });
}

function loadApplications() {
  var list = document.getElementById('applications-list');
  var section = document.getElementById('applications-section');
  if (!list) return;

  fetch('/api/clubs/applications').then(function(res) { return res.json(); }).then(function(apps) {
    if (apps.error) {
      section.style.display = 'none';
      return;
    }
    if (apps.length === 0) {
      section.style.display = 'block';
      list.innerHTML = '<p>Пока нет новых заявок.</p>';
      return;
    }
    section.style.display = 'block';
    var html = '';
    for (var i = 0; i < apps.length; i++) {
      var a = apps[i];
      html += '<div class="card" style="background: #fff; border-left: 4px solid #2ecc71; padding: 15px; margin-bottom: 10px;">';
      html += '<h4>Клуб: ' + a.club_name + '</h4>';
      html += '<p><strong>Ученик:</strong> ' + a.student_name + ' (' + a.student_class + ', ' + a.student_age + ' лет)</p>';
      html += '<p><strong>Сообщение:</strong> ' + a.message + '</p>';
      html += '<small style="color: #888;">' + a.created_at + '</small>';
      html += '</div>';
    }
    list.innerHTML = html;
  });
}
});