'use strict'
let token = null, role = null, fullName = null
// let activeTimers = {}
let activeTimers = {}
function clearAllTimers() { activeTimers = {} }

// ── Toast ──────────────────────────────────────────────────────────────────
function toast(type, title, msg, dur) {
  dur = dur || 3500
  const icons = {success:'&#10003;', error:'&#10007;', warning:'!', info:'i'}
  let ct = document.getElementById('toast-container')
  if (!ct) { ct = document.createElement('div'); ct.id = 'toast-container'; document.body.appendChild(ct) }
  const el = document.createElement('div')
  el.className = 'toast ' + type
  el.innerHTML = '<div class="toast-icon-wrap">' + (icons[type]||'i') + '</div>' +
    '<div class="toast-body"><div class="toast-title">' + title + '</div>' +
    (msg ? '<div class="toast-msg">' + msg + '</div>' : '') + '</div>' +
    '<button class="toast-close" onclick="this.parentElement.remove()">&#215;</button>' +
    '<div class="toast-progress"></div>'
  ct.appendChild(el)
  setTimeout(function() { el.style.animation = 'slideOut 0.3s ease forwards'; setTimeout(function() { el.remove() }, 300) }, dur)
}

// ── Auth ───────────────────────────────────────────────────────────────────
function switchTab(tab) {
  document.getElementById('form-login').style.display    = tab === 'login' ? 'block' : 'none'
  document.getElementById('form-register').style.display = tab === 'register' ? 'block' : 'none'
  document.getElementById('tab-login').classList.toggle('active', tab === 'login')
  document.getElementById('tab-register').classList.toggle('active', tab === 'register')
  document.getElementById('login-error').textContent = ''
  document.getElementById('register-error').textContent = ''
}
function showLecturerPanel() {
  document.getElementById('student-auth').style.display  = 'none'
  document.getElementById('lecturer-auth').style.display = 'block'
}
function showStudentPanel() {
  document.getElementById('lecturer-auth').style.display = 'none'
  document.getElementById('student-auth').style.display  = 'block'
}

async function doRegister() {
  const fn = document.getElementById('reg-fullname').value.trim()
  const un = document.getElementById('reg-username').value.trim()
  const pw = document.getElementById('reg-password').value.trim()
  const err = document.getElementById('register-error')
  err.textContent = ''
  if (!fn || !un || !pw) { err.textContent = 'Please fill in all fields.'; return }
  if (pw.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return }
  try {
    const res = await fetch('/register', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:un, password:pw, full_name:fn})})
    const d = await res.json()
    if (!res.ok) { err.textContent = d.detail || 'Registration failed.'; return }
    toast('success', 'Account Created!', 'Please sign in with your new credentials.')
    switchTab('login')
  } catch { err.textContent = 'Server error. Please try again.' }
}

async function doLogin() {
  const un = document.getElementById('login-username').value.trim()
  const pw = document.getElementById('login-password').value.trim()
  const err = document.getElementById('login-error')
  err.textContent = ''
  if (!un || !pw) { err.textContent = 'Please enter your username and password.'; return }
  try {
    const res = await fetch('/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:un, password:pw})})
    const d = await res.json()
    if (!res.ok) { err.textContent = d.detail || 'Login failed.'; return }
    launchApp(d)
  } catch { err.textContent = 'Server error. Please try again.' }
}

async function doLecturerLogin() {
  const un = document.getElementById('lec-username').value.trim()
  const pw = document.getElementById('lec-password').value.trim()
  const err = document.getElementById('lec-error')
  err.textContent = ''
  if (!un || !pw) { err.textContent = 'Please enter your credentials.'; return }
  try {
    const res = await fetch('/lecturer/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:un, password:pw})})
    const d = await res.json()
    if (!res.ok) { err.textContent = d.detail || 'Login failed.'; return }
    launchApp(d)
  } catch { err.textContent = 'Server error. Please try again.' }
}

// ── Launch ─────────────────────────────────────────────────────────────────
function launchApp(data) {
  token = data.token; role = data.role; fullName = data.full_name
  document.getElementById('nav-name').textContent  = fullName
  document.getElementById('nav-role').textContent  = role === 'lecturer' ? 'LECTURER' : 'STUDENT'
  document.getElementById('page-login').classList.remove('active')
  document.getElementById('page-app').classList.add('active')
  document.getElementById('dashboard-welcome').textContent = 'Welcome back, ' + fullName

  const L = role === 'lecturer'
  set('nav-results-btn',     'display', L ? '' : 'none')
  set('nav-leaderboard-btn', 'display', L ? 'none' : '')
  set('btn-upload-show',     'display', L ? '' : 'none')
  set('btn-upload-show2',    'display', L ? '' : 'none')
  set('lecturer-quiz-form',  'display', L ? 'block' : 'none')
  set('level-display',       'display', L ? 'none' : '')
  set('card-correct',        'display', L ? 'none' : '')
  set('card-score',          'display', L ? 'none' : '')
  set('card-remaining',      'display', L ? 'none' : '')
  set('card-lec-quizzes',    'display', L ? '' : 'none')
  set('card-lec-students',   'display', L ? '' : 'none')
  set('card-lec-classscore', 'display', L ? '' : 'none')
  set('student-overview',    'display', L ? '' : 'none')
  set('subj-breakdown-wrap', 'display', L ? 'none' : '')
  set('lec-subj-wrap',       'display', L ? '' : 'none')

  goTab('dashboard', document.getElementById('nav-dashboard-btn'))
  loadDashboard(); loadMaterials(); loadQuiz()
  if (!L) loadLeaderboard()
  if (L) loadResults()
}

function set(id, prop, val) { const el = document.getElementById(id); if (el) el.style[prop] = val }

function doLogout() {
  clearAllTimers()
  token = null; role = null; fullName = null
  document.getElementById('page-app').classList.remove('active')
  document.getElementById('page-login').classList.add('active')
  ;['login-username','login-password','lec-username','lec-password'].forEach(function(id) { document.getElementById(id).value = '' })
  showStudentPanel(); switchTab('login')
}

function goTab(name, btn) {
  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active') })
  document.querySelectorAll('.nav-link').forEach(function(l) { l.classList.remove('active') })
  const t = document.getElementById('tab-' + name); if (t) t.classList.add('active')
  if (btn) btn.classList.add('active')
}

// ── Dashboard ──────────────────────────────────────────────────────────────
function loadDashboard() { role === 'lecturer' ? loadLecturerDashboard() : loadStudentDashboard() }

function getLevel(pct, att) {
  if (att === 0) return {label:'Not Started Yet', color:'#64748b', bg:'#f1f5f9', pct:0}
  if (pct >= 90) return {label:'Expert Level', color:'#b45309', bg:'#fffbeb', pct:100}
  if (pct >= 75) return {label:'Advanced Level', color:'#6d28d9', bg:'#f5f3ff', pct:80}
  if (pct >= 60) return {label:'Intermediate Level', color:'#15803d', bg:'#f0fdf4', pct:60}
  if (pct >= 40) return {label:'Beginner Level', color:'#1d4ed8', bg:'#eff6ff', pct:40}
  return {label:'Just Getting Started', color:'#b91c1c', bg:'#fff7ed', pct:20}
}

async function loadStudentDashboard() {
  try {
    const d = await (await fetch('/stats/student?token=' + token)).json()
    document.getElementById('stat-attempts').textContent  = d.attempted
    document.getElementById('stat-correct').textContent   = d.correct
    document.getElementById('stat-score').textContent     = d.score_percent + '%'
    document.getElementById('stat-remaining').textContent = Math.max(0, d.total_quizzes - d.attempted)
    const lvl = getLevel(d.score_percent, d.attempted)
    const el = document.getElementById('level-display')
    el.style.background = lvl.bg
    el.innerHTML = '<div class="level-label" style="color:' + lvl.color + '">' + lvl.label + '</div>' +
      '<div class="level-bar-wrap"><div class="level-bar" style="width:' + lvl.pct + '%;background:' + lvl.color + '"></div></div>' +
      '<div class="level-hint">Score: ' + d.score_percent + '%  —  ' + d.attempted + ' of ' + d.total_quizzes + ' questions attempted</div>'
    // Subject breakdown
    const bd = document.getElementById('subj-breakdown-body')
    bd.innerHTML = ''
    if (d.subject_breakdown && d.subject_breakdown.length) {
      document.getElementById('subj-breakdown-wrap').style.display = ''
      d.subject_breakdown.forEach(function(s) {
        const barColor = s.score_percent >= 75 ? '#15803d' : s.score_percent >= 50 ? '#b45309' : '#b91c1c'
        bd.innerHTML += '<div class="subj-row">' +
          '<div class="subj-row-header"><span class="subj-name">' + s.subject + '</span>' +
          '<span class="subj-score" style="color:' + barColor + '">' + s.score_percent + '% (' + s.correct + '/' + s.attempted + ')</span></div>' +
          '<div class="subj-bar-wrap"><div class="subj-bar" style="width:' + s.score_percent + '%;background:' + barColor + '"></div></div>' +
          '</div>'
      })
    }
  } catch(e) { console.error(e) }
}

async function loadLecturerDashboard() {
  try {
    const d = await (await fetch('/stats/lecturer?token=' + token)).json()
    document.getElementById('stat-attempts').textContent       = d.total_attempts
    document.getElementById('lec-stat-quizzes').textContent    = d.total_quizzes
    document.getElementById('lec-stat-students').textContent   = d.total_students
    document.getElementById('lec-stat-classscore').textContent = d.class_score_percent + '%'
    // Student table
    const tb = document.getElementById('student-table-body'); tb.innerHTML = ''
    if (!d.students.length) {
      tb.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:28px;font-size:16px">No students registered yet.</td></tr>'
    } else {
      d.students.forEach(function(s, i) {
        const bc = s.score_percent >= 75 ? '#15803d' : s.score_percent >= 50 ? '#b45309' : '#b91c1c'
        const tr = document.createElement('tr')
        tr.innerHTML = '<td style="font-weight:700;font-size:16px">' + (i+1) + '</td>' +
          '<td><strong style="font-size:16px">' + s.full_name + '</strong><br><span style="color:#94a3b8;font-size:14px">@' + s.username + '</span></td>' +
          '<td style="font-size:16px">' + s.attempts + '</td>' +
          '<td style="font-size:16px">' + s.correct + '</td>' +
          '<td><div style="display:flex;align-items:center;gap:12px">' +
            '<div style="flex:1;height:12px;background:#e2e8f0;border-radius:6px;overflow:hidden">' +
              '<div style="height:100%;width:' + s.score_percent + '%;background:' + bc + ';border-radius:6px"></div></div>' +
            '<span style="font-weight:800;color:' + bc + ';min-width:52px;font-size:16px">' + s.score_percent + '%</span></div></td>'
        tb.appendChild(tr)
      })
    }
    // Subject stats for lecturer
    const sb = document.getElementById('lec-subj-body'); sb.innerHTML = ''
    if (d.subject_stats && d.subject_stats.length) {
      d.subject_stats.forEach(function(s) {
        const bc = s.score_percent >= 75 ? '#15803d' : s.score_percent >= 50 ? '#b45309' : '#b91c1c'
        sb.innerHTML += '<div class="subj-row">' +
          '<div class="subj-row-header"><span class="subj-name">' + s.subject + '</span>' +
          '<span class="subj-score" style="color:' + bc + '">' + s.score_percent + '% (' + s.correct + '/' + s.attempts + ' correct)</span></div>' +
          '<div class="subj-bar-wrap"><div class="subj-bar" style="width:' + s.score_percent + '%;background:' + bc + '"></div></div>' +
          '</div>'
      })
    } else {
      sb.innerHTML = '<p style="color:#94a3b8;font-size:15px">No quiz attempts yet.</p>'
    }
  } catch(e) { console.error(e) }
}

// ── Materials ──────────────────────────────────────────────────────────────
async function loadMaterials() {
  try {
    const data = await (await fetch('/materials?token=' + token)).json()
    const ct = document.getElementById('mat-list'); ct.innerHTML = ''
    if (!data.length) { ct.innerHTML = '<div class="empty-msg"><strong>No materials yet</strong>Upload study materials for students to download.</div>'; return }
    const groups = {}
    data.forEach(function(m) { const k = m.subject||'General'; if (!groups[k]) groups[k]=[]; groups[k].push(m) })
    Object.keys(groups).sort().forEach(function(subj) {
      const mats = groups[subj]
      const sec = document.createElement('div'); sec.className = 'subject-section'
      sec.innerHTML = '<div class="subject-header">' + subj + ' <span class="subject-count">' + mats.length + ' file' + (mats.length>1?'s':'') + '</span></div>'
      mats.forEach(function(m) {
        const ext = (m.file_type||'').toUpperCase()
        const bc = ext==='PDF' ? 'badge-pdf' : ext==='PPTX' ? 'badge-pptx' : 'badge-docx'
        const card = document.createElement('div'); card.className = 'mat-card'
        card.innerHTML = '<div class="mat-info"><div class="mat-card-title">' + m.title +
          ' <span class="mat-badge ' + bc + '">' + ext + '</span></div>' +
          '<div class="mat-card-meta">' + (m.subject||'') + '</div></div>' +
          '<div class="card-actions">' +
          '<button class="btn-dl" onclick="downloadMaterial(\'' + m.id + '\')">Download</button>' +
          (role==='lecturer' ? '<button class="btn-del" onclick="deleteMaterial(\'' + m.id + '\',\'' + m.title.replace(/'/g,'') + '\')">Delete</button>' : '') +
          '</div>'
        sec.appendChild(card)
      })
      ct.appendChild(sec)
    })
  } catch(e) { console.error(e) }
}
async function uploadMaterial() {
  const title = document.getElementById('mat-title').value.trim()
  const subj  = document.getElementById('mat-subject').value.trim()
  const file  = document.getElementById('mat-file').files[0]
  if (!title || !file) { toast('warning','Missing Fields','Please enter a title and select a file.'); return }
  const ext = file.name.split('.').pop().toLowerCase()
  if (!['pdf','pptx','docx'].includes(ext)) { toast('error','Invalid File','Only PDF, PPTX, or DOCX files are allowed.'); return }
  const pw = document.getElementById('upload-progress-wrap')
  const pb = document.getElementById('upload-progress-bar')
  const pp = document.getElementById('upload-progress-label-pct')
  pw.style.display = 'block'; pb.style.width = '0%'; pp.textContent = '0%'
  toast('info','Uploading...', file.name + ' is being uploaded.', 15000)
  const form = new FormData()
  form.append('token', token); form.append('title', title)
  form.append('subject', subj||'General'); form.append('file', file)
  try {
    await new Promise(function(res, rej) {
      const xhr = new XMLHttpRequest()
      xhr.upload.onprogress = function(e) {
        if (e.lengthComputable) { const p = Math.round(e.loaded/e.total*95); pb.style.width=p+'%'; pp.textContent=p+'%' }
      }
      xhr.onload = function() {
        pb.style.width = '100%'; pp.textContent = '100%'
        if (xhr.status >= 200 && xhr.status < 300) res()
        else { try { rej(new Error(JSON.parse(xhr.responseText).detail||'Failed')) } catch { rej(new Error('Upload failed')) } }
      }
      xhr.onerror = function() { rej(new Error('Network error')) }
      xhr.open('POST', '/materials/upload'); xhr.send(form)
    })
    pw.style.display = 'none'
    toast('success','Upload Complete!','"' + title + '" saved successfully.')
    hideUploadForm()
    document.getElementById('mat-title').value = ''
    document.getElementById('mat-subject').value = ''
    document.getElementById('mat-file').value = ''
    loadMaterials()
  } catch(e) { pw.style.display='none'; toast('error','Upload Failed', e.message||'Please try again.') }
}
function downloadMaterial(id) { toast('info','Downloading...','Your file will download shortly.'); window.location.href='/materials/download/'+id+'?token='+token }
async function deleteMaterial(id, title) {
  if (!confirm('Delete "' + title + '"?\nThis cannot be undone.')) return
  try {
    const res = await fetch('/materials/delete/'+id+'?token='+token, {method:'DELETE'})
    const d = await res.json()
    if (!res.ok) { toast('error','Delete Failed', d.detail||'Could not delete.'); return }
    toast('success','Deleted','"' + title + '" has been removed.')
    loadMaterials()
  } catch { toast('error','Delete Failed','Network error. Try again.') }
}

// ── Quiz ───────────────────────────────────────────────────────────────────
// function clearAllTimers() {
//   Object.keys(activeTimers).forEach(function(id) { clearInterval(activeTimers[id]) })
//   activeTimers = {}
// }

// function startTimer(quizId, seconds) {
//   const timerEl = document.getElementById('timer-' + quizId)
//   if (!timerEl) return
//   let remaining = seconds
//   function updateTimer() {
//     const mins = Math.floor(remaining / 60)
//     const secs = remaining % 60
//     const display = mins > 0 ? mins + ':' + (secs < 10 ? '0' : '') + secs : secs + 's'
//     timerEl.textContent = 'Time: ' + display
//     timerEl.parentElement.className = 'quiz-timer' + (remaining <= 10 ? ' danger' : remaining <= 20 ? ' warning' : '')
//     if (remaining <= 0) {
//       clearInterval(activeTimers[quizId])
//       delete activeTimers[quizId]
//       timerEl.textContent = 'Time Up!'
//       // Auto-disable all options
//       const card = document.getElementById('quiz-' + quizId)
//       if (card) {
//         card.querySelectorAll('.opt-btn').forEach(function(b) { b.disabled = true })
//         const fb = document.getElementById('feedback-' + quizId)
//         if (fb) { fb.style.display = 'block'; fb.className = 'feedback-box feedback-wrong'; fb.innerHTML = '<div class="result-row" style="color:#b91c1c">Time is up!</div><div class="ai-feedback-text">You did not answer this question in time. Review the topic and try the next question.</div>' }
//       }
//     }
//     remaining--
//   }
//   updateTimer()
//   activeTimers[quizId] = setInterval(updateTimer, 1000)
// }

// Updated loadQuiz - Line ~320
async function loadQuiz() {
  try {
    const res = await fetch('/quiz?token=' + token);
    const data = await res.json();

    if (role === 'lecturer') {
      document.getElementById('lecturer-quiz-form').style.display = 'block';
      document.getElementById('subject-categories').style.display = 'none';
      document.getElementById('selected-subject-quizzes').style.display = 'block';
      renderLecturerQuizzes(data);
    } else {
      document.getElementById('lecturer-quiz-form').style.display = 'none';
      document.getElementById('selected-subject-quizzes').style.display = 'none';
      renderSubjectCategories(data);
    }
  } catch(e) { 
    console.error(e); 
  }
}
// function renderLecturerQuizzes(data) {
//   const list = document.getElementById('quiz-list');
//   list.innerHTML = '';

//   if (!data.length) {
//     list.innerHTML = '<div class="empty-msg"><strong>No questions yet</strong>Add your first quiz question using the form above.</div>';
//     return;
//   }

//   // Group by subject
//   const groups = {};
//   data.forEach(q => {
//     const subj = q.subject || 'General';
//     if (!groups[subj]) groups[subj] = [];
//     groups[subj].push(q);
//   });

//   Object.keys(groups).sort().forEach(subject => {
//     const qs = groups[subject];

//     const sec = document.createElement('div');
//     sec.className = 'quiz-subject-section';
//     sec.innerHTML = `
//       <div class="quiz-subject-header">
//         ${subject}
//         <span class="quiz-subject-badge">${qs.length} question${qs.length > 1 ? 's' : ''}</span>
//       </div>
//     `;

//     const tableWrap = document.createElement('div');
//     tableWrap.className = 'table-wrap';

//     const table = document.createElement('table');
//     table.className = 'student-table';
//     table.innerHTML = `
//       <thead>
//         <tr>
//           <th>#</th>
//           <th>Question</th>
//           <th>Correct Answer</th>
//           <th>Action</th>
//         </tr>
//       </thead>
//     `;

//     const tbody = document.createElement('tbody');

//     qs.forEach((q, i) => {
//       const optMap = { a: q.option_a, b: q.option_b, c: q.option_c, d: q.option_d };
//       const correctText = optMap[q.correct_option?.toLowerCase()] || '';

//       const tr = document.createElement('tr');
//       tr.innerHTML = `
//         <td style="font-weight:700">${i + 1}</td>
//         <td style="font-size:14px; max-width:320px">${q.question}</td>
//         <td>
//           <span class="quiz-correct-badge">${q.correct_option?.toUpperCase()}</span>
//           <span style="font-size:13px; color:#94a3b8; margin-left:6px">${correctText}</span>
//         </td>
//         <td>
//           <button class="btn-del btn-sm" onclick="deleteQuiz('${q.id}')">🗑 Delete</button>
//         </td>
//       `;
//       tbody.appendChild(tr);
//     });

//     table.appendChild(tbody);
//     tableWrap.appendChild(table);
//     sec.appendChild(tableWrap);
//     list.appendChild(sec);
//   });
// }
// ==================== LECTURER VIEW ====================
function renderLecturerQuizzes(quizzes) {
  const container = document.getElementById('quiz-list-for-subject');
  container.innerHTML = `
    <div class="subj-breakdown-title" style="margin-bottom:24px;">
      All Quiz Questions <span style="font-size:18px;color:var(--gray-600)">(${quizzes.length} total)</span>
    </div>
  `;

  if (!quizzes.length) {
    container.innerHTML += '<div class="empty-msg"><strong>No questions yet</strong>Use the form above to create questions.</div>';
    return;
  }

  const groups = {};
  quizzes.forEach(q => {
    const subj = q.subject || 'General';
    if (!groups[subj]) groups[subj] = [];
    groups[subj].push(q);
  });

  Object.keys(groups).sort().forEach(subject => {
    const qs = groups[subject];
    const sec = document.createElement('div');
    sec.className = 'quiz-subject-section';
    sec.innerHTML = `
      <div class="quiz-subject-header">
        ${subject} 
        <span class="quiz-subject-badge">${qs.length} question${qs.length > 1 ? 's' : ''}</span>
      </div>
    `;

    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-wrap';
    const table = document.createElement('table');
    table.className = 'student-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>#</th>
          <th>Question</th>
          <th>Correct Answer</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;

    const tbody = table.querySelector('tbody');
    qs.forEach((q, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700">${i+1}</td>
        <td style="max-width:420px; line-height:1.4;">${q.question}</td>
        <td><span class="quiz-correct-badge">${q.correct_option.toUpperCase()}</span></td>
        <td>
          <button class="btn-del btn-sm" onclick="deleteQuiz('${q.id}')">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tableWrap.appendChild(table);
    sec.appendChild(tableWrap);
    container.appendChild(sec);
  });
}
// function renderSubjectCategories(quizzes) {
//   const groups = {};
//   quizzes.forEach(q => {
//     const subj = q.subject || 'General';
//     if (!groups[subj]) groups[subj] = [];
//     groups[subj].push(q);
//   });

//   const container = document.getElementById('subject-list');
//   container.innerHTML = '';

//   Object.keys(groups).sort().forEach(subject => {
//     const qs = groups[subject];
//     const remaining = qs.filter(q => !q.already_attempted).length;
//     const total = qs.length;

//     const card = document.createElement('div');
//     card.className = 'subject-card';
//     card.innerHTML = `
//       <div class="subject-name">${subject}</div>
//       <div class="subject-meta">
//         ${total} questions<br>
//         <span class="remaining">${remaining} remaining</span>
//       </div>
//     `;
//     card.onclick = () => showSubjectQuizzes(subject, qs);
//     container.appendChild(card);
//   });

//   document.getElementById('subject-categories').style.display = 'block';
// }
// ==================== STUDENT VIEW ====================
function renderSubjectCategories(quizzes) {
  const groups = {};
  quizzes.forEach(q => {
    const subj = q.subject || 'General';
    if (!groups[subj]) groups[subj] = [];
    groups[subj].push(q);
  });

  const container = document.getElementById('subject-list');
  container.innerHTML = '';

  Object.keys(groups).sort().forEach(subject => {
    const qs = groups[subject];
    const remaining = qs.filter(q => !q.already_attempted).length;
    const total = qs.length;

    const card = document.createElement('div');
    card.className = 'subject-card';
    card.innerHTML = `
      <div class="subject-name">${subject}</div>
      <div class="subject-meta">
        ${total} questions<br>
        <span class="remaining">${remaining} remaining</span>
      </div>
    `;
    card.onclick = () => showSubjectQuizzes(subject, qs);
    container.appendChild(card);
  });

  document.getElementById('subject-categories').style.display = 'block';
}

function showSubjectQuizzes(subject, quizzes) {
  document.getElementById('subject-categories').style.display = 'none';
  document.getElementById('selected-subject-quizzes').style.display = 'block';

  document.getElementById('current-subject-title').textContent = subject;
  document.getElementById('current-subject-count').textContent = `${quizzes.length} Total Questions`;

  const container = document.getElementById('quiz-list-for-subject');
  container.innerHTML = '';

  const available = quizzes.filter(q => !q.already_attempted);

  if (available.length === 0) {
    container.innerHTML = `<div class="empty-msg"><strong>All Done in ${subject}!</strong><br>Check My Results for feedback.</div>`;
    return;
  }

  available.forEach(q => {
    const qE = JSON.stringify(q).replace(/"/g,'&quot;');
    const card = document.createElement('div');
    card.className = 'quiz-card';
    card.id = 'quiz-' + q.id;
    card.innerHTML = `
      <div class="quiz-card-title">${q.question}</div>
      <div class="quiz-card-meta">${q.subject}</div>
      <button class="opt-btn" onclick="submitAnswer('${q.id}','a',this,${qE})">A. ${q.option_a}</button>
      <button class="opt-btn" onclick="submitAnswer('${q.id}','b',this,${qE})">B. ${q.option_b}</button>
      <button class="opt-btn" onclick="submitAnswer('${q.id}','c',this,${qE})">C. ${q.option_c}</button>
      <button class="opt-btn" onclick="submitAnswer('${q.id}','d',this,${qE})">D. ${q.option_d}</button>
      <div id="feedback-${q.id}" class="feedback-box" style="display:none"></div>
    `;
    container.appendChild(card);
  });
}

function backToSubjects() {
  document.getElementById('selected-subject-quizzes').style.display = 'none';
  document.getElementById('subject-categories').style.display = 'block';
}
async function submitAnswer(quizId, sel, btn, qData) {
  if (activeTimers[quizId]) { clearInterval(activeTimers[quizId]); delete activeTimers[quizId] }
  const card = document.getElementById('quiz-' + quizId)
  card.querySelectorAll('.opt-btn').forEach(function(b) { b.disabled = true })
  try {
    const res = await fetch('/quiz/submit', {method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({quiz_id:quizId, selected_option:sel, token:token})})
    const result = await res.json()
    if (!res.ok) { toast('warning','Notice', result.detail); return }
    const opts = ['a','b','c','d']
    card.querySelectorAll('.opt-btn').forEach(function(b, i) {
      if (opts[i] === result.correct_option) b.classList.add('opt-correct')
      else if (opts[i] === sel && !result.is_correct) b.classList.add('opt-wrong')
    })
    const fbEl = document.getElementById('feedback-' + quizId)
    fbEl.style.display = 'block'; fbEl.className = 'feedback-box loading-feedback'
    fbEl.innerHTML = '<span class="spinner"></span> Getting AI feedback...'
    const fbRes = await fetch('/ai/feedback', {method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({token:token, quiz_id:quizId, question:qData.question,
        correct_option:result.correct_option, selected_option:sel,
        option_a:qData.option_a, option_b:qData.option_b, option_c:qData.option_c, option_d:qData.option_d,
        subject:qData.subject||''})})
    const fb = await fbRes.json()
    fbEl.className = 'feedback-box ' + (result.is_correct ? 'feedback-correct' : 'feedback-wrong')
    if (result.is_correct) {
      fbEl.innerHTML = '<div class="result-row" style="color:#15803d">&#10003; Your answer is Correct!</div>' +
        '<div class="ai-feedback-text"><span class="feedback-label">Feedback: </span>' + fb.ai_feedback + '</div>'
    } else {
      fbEl.innerHTML = '<div class="result-row" style="color:#b91c1c">&#10007; Your answer is Incorrect</div>' +
        '<div class="correct-ans-row">Correct answer: <strong style="color:#15803d">' + result.correct_option.toUpperCase() + '. ' + fb.correct_answer + '</strong></div>' +
        '<div class="ai-feedback-text"><span class="feedback-label">Feedback: </span>' + fb.ai_feedback + '</div>'
    }
    loadStudentDashboard()
  } catch(e) { console.error(e) }
}

async function deleteQuiz(id) {
  if (!confirm('Delete this question? This cannot be undone.')) return
  try {
    const res = await fetch('/quiz/delete/'+id+'?token='+token, {method:'DELETE'})
    const d = await res.json()
    if (!res.ok) { toast('error','Delete Failed', d.detail); return }
    toast('success','Question Deleted','The question has been removed.')
    loadQuiz(); loadLecturerDashboard()
  } catch { toast('error','Delete Failed','Network error. Try again.') }
}

// async function createQuiz() {
//   const q  = document.getElementById('q-question').value.trim()
//   const a  = document.getElementById('q-a').value.trim()
//   const b  = document.getElementById('q-b').value.trim()
//   const c  = document.getElementById('q-c').value.trim()
//   const d  = document.getElementById('q-d').value.trim()
//   const co = document.getElementById('q-correct').value
//   const s  = document.getElementById('q-subject').value.trim()
  
//   if (!q||!a||!b||!c||!d||!s) { toast('warning','Missing Fields','Please complete all fields.'); return }
//   try {
//     const res = await fetch('/quiz/create?token='+token, {method:'POST', headers:{'Content-Type':'application/json'},
//     body: JSON.stringify({question:q, option_a:a, option_b:b, option_c:c, option_d:d, correct_option:co, subject:s, time_limit:s})})
//     const data = await res.json()
//     if (!res.ok) { toast('error','Failed', data.detail); return }
//     toast('success','Question Created!','New question added to ' + s + '.')
//     ;['q-question','q-a','q-b','q-c','q-d','q-subject'].forEach(function(id) { document.getElementById(id).value = '' })
  
//     loadQuiz(); loadLecturerDashboard()
//   } catch { toast('error','Failed','Could not create question. Try again.') }
// }
async function createQuiz() {
  const q  = document.getElementById('q-question').value.trim()
  const a  = document.getElementById('q-a').value.trim()
  const b  = document.getElementById('q-b').value.trim()
  const c  = document.getElementById('q-c').value.trim()
  const d  = document.getElementById('q-d').value.trim()
  const co = document.getElementById('q-correct').value
  const s  = document.getElementById('q-subject').value.trim()
  if (!q||!a||!b||!c||!d||!s) { toast('warning','Missing Fields','Please complete all fields.'); return }
  try {
    const res = await fetch('/quiz/create?token='+token, {method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({question:q, option_a:a, option_b:b, option_c:c, option_d:d, correct_option:co, subject:s})})
    const data = await res.json()
    if (!res.ok) { toast('error','Failed', data.detail); return }
    toast('success','Question Created!','New question added to ' + s + '.')
    ;['q-question','q-a','q-b','q-c','q-d','q-subject'].forEach(function(id) { document.getElementById(id).value = '' })
    loadQuiz(); loadLecturerDashboard()
  } catch { toast('error','Failed','Could not create question. Try again.') }
}

// ── Leaderboard ────────────────────────────────────────────────────────────
async function loadLeaderboard() {
  try {
    const data = await (await fetch('/leaderboard?token='+token)).json()
    const list = document.getElementById('leaderboard-list'); list.innerHTML = ''
    if (!data.length) { list.innerHTML = '<div class="empty-msg"><strong>No scores yet</strong>Be the first to complete a quiz!</div>' }
    else {
      const medals = {1:'1st', 2:'2nd', 3:'3rd'}
      data.forEach(function(u, i) {
        const rank = i + 1
        const card = document.createElement('div')
        card.className = 'lb-card' + (u.full_name === fullName ? ' lb-mine' : '')
        card.innerHTML = '<span class="lb-rank">' + (medals[rank]||'#'+rank) + '</span>' +
          '<span class="lb-name">' + u.full_name + (u.full_name===fullName ? ' <span class="you-badge">You</span>' : '') + '</span>' +
          '<span class="lb-score">' + u.correct_answers + ' correct &nbsp;|&nbsp; ' + u.score_percent + '%</span>'
        list.appendChild(card)
      })
    }
  } catch(e) { console.error(e) }
  try {
    const hist = await (await fetch('/ai/feedback/history?token='+token)).json()
    const el = document.getElementById('leaderboard-feedback-history'); el.innerHTML = ''
    if (!hist.length) { el.innerHTML = '<div class="empty-msg"><strong>No attempts yet</strong>Complete some quizzes to see your feedback here.</div>'; return }
    // Group by subject
    const groups = {}
    hist.forEach(function(f) { const k = f.subject||'General'; if (!groups[k]) groups[k]=[]; groups[k].push(f) })
    Object.keys(groups).sort().forEach(function(subj) {
      const items = groups[subj]
      const cor = items.filter(function(x) { return x.is_correct }).length
      const sec = document.createElement('div'); sec.style.marginBottom = '32px'
      sec.innerHTML = '<div class="subject-header">' + subj + ' <span class="subject-count">' + cor + '/' + items.length + ' correct</span></div>'
      items.forEach(function(f) { sec.appendChild(buildFeedbackCard(f)) })
      el.appendChild(sec)
    })
  } catch(e) { console.error(e) }
}

function buildFeedbackCard(f) {
  const opts = {a:f.option_a, b:f.option_b, c:f.option_c, d:f.option_d}
  const card = document.createElement('div')
  card.className = 'feedback-history-card ' + (f.is_correct ? 'feedback-correct' : 'feedback-wrong')
  const badge = f.is_correct ? '<span class="result-badge correct-badge">&#10003; Correct</span>' : '<span class="result-badge wrong-badge">&#10007; Incorrect</span>'
  const yours = f.selected_option && opts[f.selected_option] ? '<div class="fh-answer">Your answer: <strong>' + f.selected_option.toUpperCase() + '. ' + opts[f.selected_option] + '</strong></div>' : ''
  const corr  = !f.is_correct && f.correct_option && opts[f.correct_option] ? '<div class="fh-answer correct-ans">Correct answer: <strong>' + f.correct_option.toUpperCase() + '. ' + opts[f.correct_option] + '</strong></div>' : ''
  card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
    '<div class="fh-question">' + f.question + '</div>' + badge + '</div>' +
    yours + corr +
    '<div class="fh-feedback">' + f.ai_response + '</div>' +
    '<div class="fh-date">' + new Date(f.generated_at).toLocaleString() + '</div>'
  return card
}

// ── Student Results (Lecturer) ─────────────────────────────────────────────
// async function loadResults() {
//   try {
//     const data = await (await fetch('/ai/feedback/history/all?token='+token)).json()
//     const list = document.getElementById('results-list'); list.innerHTML = ''
//     if (!data.student_summaries || (!data.student_summaries.length && !data.feedbacks.length)) {
//       list.innerHTML = '<div class="empty-msg"><strong>No results yet</strong>Student quiz results will appear here once students complete quizzes.</div>'
//       return
//     }
//     // Guidance cards section
//     if (data.student_summaries && data.student_summaries.length) {
//       const h = document.createElement('div')
//       h.innerHTML = '<div class="section-title" style="margin-bottom:20px">Lecturer Guidance — Student Performance by Subject</div>'
//       list.appendChild(h)
//       data.student_summaries.forEach(function(s) {
//         const bc = s.score_percent>=75 ? 'badge-high' : s.score_percent>=50 ? 'badge-mid' : 'badge-low'
//         const card = document.createElement('div'); card.className = 'guidance-card'
//         card.innerHTML = '<div class="guidance-header">' +
//           '<div><div class="guidance-name">' + s.full_name + ' <span style="opacity:0.6;font-weight:400;font-size:15px">@' + s.username + '</span></div>' +
//           '<div class="guidance-subject">' + s.subject + '</div></div>' +
//           '<span class="guidance-score-badge ' + bc + '">' + s.score_percent + '%</span></div>' +
//           '<div class="guidance-body">' +
//           '<div class="guidance-stats">' +
//             '<div class="guidance-stat">Attempted: <strong>' + s.attempts + '</strong></div>' +
//             '<div class="guidance-stat">Correct: <strong>' + s.correct + '</strong></div>' +
//           '</div>' +
//           '<div class="guidance-text">' + s.lecturer_guidance + '</div>' +
//           '</div>'
//         list.appendChild(card)
//       })
//     }
//     // Individual results grouped by student
//     if (data.feedbacks && data.feedbacks.length) {
//       const h2 = document.createElement('div')
//       h2.style.margin = '40px 0 20px'
//       h2.innerHTML = '<div class="section-title">Detailed Quiz Results by Student</div>'
//       list.appendChild(h2)
//       const byStudent = {}
//       data.feedbacks.forEach(function(f) {
//         const key = f.username
//         if (!byStudent[key]) byStudent[key] = {full_name:f.full_name, username:f.username, items:[]}
//         byStudent[key].items.push(f)
//       })
//       Object.values(byStudent).forEach(function(st) {
//         const cor = st.items.filter(function(x) { return x.is_correct }).length
//         const grp = document.createElement('div'); grp.className = 'student-result-group'
//         const hdr = document.createElement('div'); hdr.className = 'student-result-header'
//         hdr.innerHTML = '<div><div class="student-result-name">' + st.full_name + '</div>' +
//           '<div class="student-result-stats">@' + st.username + '  —  ' + cor + '/' + st.items.length + ' correct</div></div>' +
//           '<span class="result-badge ' + (cor/st.items.length>=0.75 ? 'correct-badge' : cor/st.items.length>=0.5 ? '' : 'wrong-badge') + '" style="' + (cor/st.items.length>=0.5&&cor/st.items.length<0.75?'background:#fef3c7;color:#92400e':'') + '">' + Math.round(cor/st.items.length*100) + '%</span>'
//         grp.appendChild(hdr)
//         const cards = document.createElement('div'); cards.className = 'student-result-cards'
//         st.items.forEach(function(f) { cards.appendChild(buildFeedbackCard(f)) })
//         grp.appendChild(cards); list.appendChild(grp)
//       })
//     }
//   } catch(e) { console.error(e) }
// }
// async function loadResults() {
//   try {
//     const data = await (await fetch('/ai/feedback/history/all?token='+token)).json();
//     const container = document.getElementById('results-list');
//     container.innerHTML = '';

//     if (!data.student_summaries || data.student_summaries.length === 0) {
//       container.innerHTML = '<div class="empty-msg"><strong>No student attempts yet.</strong></div>';
//       return;
//     }

//     data.student_summaries.forEach(student => {
//       const group = document.createElement('div');
//       group.className = 'student-result-group';

//       let subjectHTML = '';
//       let totalCorrect = 0, totalAttempts = 0;

//       student.subjects.forEach(sub => {
//         totalCorrect += sub.correct;
//         totalAttempts += sub.attempts;
        
//         const color = getScoreColor(sub.score_percent);
//         subjectHTML += `
//           <div class="subj-row" style="margin-bottom: 22px;">
//             <div class="subj-row-header">
//               <span class="subj-name">${sub.subject}</span>
//               <span class="subj-score" style="color:${color}">${sub.score_percent}% (${sub.correct}/${sub.attempts})</span>
//             </div>
//             <div class="subj-bar-wrap">
//               <div class="subj-bar" style="width:${sub.score_percent}%; background:${color}"></div>
//             </div>
//           </div>
//         `;
//       });

//       const overallScore = totalAttempts > 0 ? round((totalCorrect / totalAttempts * 100), 1) : 0;

//       group.innerHTML = `
//         <div class="student-result-header">
//           <div>
//             <div class="student-result-name">${student.full_name}</div>
//             <div class="student-result-stats">@${student.username} • Overall: <strong>${overallScore}%</strong></div>
//           </div>
//         </div>
//         <div class="student-result-cards">
//           ${subjectHTML || '<p style="color:#94a3b8; padding:20px;">No attempts in any subject yet.</p>'}
//         </div>
//       `;
//       container.appendChild(group);
//     });
//   } catch(e) {
//     console.error(e);
//   }
// }

// function getScoreColor(percent) {
//   if (percent >= 75) return '#15803d';     // Green
//   if (percent >= 50) return '#b45309';     // Orange
//   if (percent >= 35) return '#ca8a04';     // Yellow
//   return '#b91c1c';                         // Red
// }

// function round(num, decimals) {
//   return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
// }
async function loadResults() {
  try {
    const data = await (await fetch('/ai/feedback/history/all?token='+token)).json();
    const container = document.getElementById('results-list');
    container.innerHTML = '';

    if (!data.student_summaries || data.student_summaries.length === 0) {
      container.innerHTML = '<div class="empty-msg"><strong>No student attempts yet.</strong></div>';
      return;
    }

    // ── Header Row ──
    const tableHeader = document.createElement('div');
    tableHeader.className = 'results-table-header';
    tableHeader.innerHTML = `
      <span>#</span>
      <span>Student</span>
      <span>Subject</span>
      <span>Attempted</span>
      <span>Correct</span>
      <span>Score</span>
    `;
    container.appendChild(tableHeader);

    let rowIndex = 1;

    data.student_summaries.forEach(student => {
      const group = document.createElement('div');
      group.className = 'student-result-group';

      let totalCorrect = 0, totalAttempts = 0;
      student.subjects.forEach(s => { totalCorrect += s.correct; totalAttempts += s.attempts; });
      const overallScore = totalAttempts > 0 ? round((totalCorrect / totalAttempts * 100), 1) : 0;
      const overallColor = getScoreColor(overallScore);

      // ── Student Header ──
      const header = document.createElement('div');
      header.className = 'student-result-header';
      header.innerHTML = `
        <div class="student-info">
          <div class="student-result-name">${student.full_name}</div>
          <div class="student-result-stats">@${student.username}</div>
        </div>
        <div class="overall-badge" style="background:${overallColor}20; color:${overallColor}; border:1.5px solid ${overallColor}">
          Overall: <strong>${overallScore}%</strong>
        </div>
      `;
      group.appendChild(header);

      // ── Per-Subject Rows ──
      if (student.subjects.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'no-attempts-msg';
        empty.textContent = 'No quiz attempts yet.';
        group.appendChild(empty);
      } else {
        student.subjects.forEach(sub => {
          const color = getScoreColor(sub.score_percent);
          const label = getScoreLabel(sub.score_percent);

          const row = document.createElement('div');
          row.className = 'subject-row';
          row.innerHTML = `
            <div class="subject-row-top">
              <span class="subj-name">${sub.subject}</span>
              <span class="subj-stats">${sub.correct}/${sub.attempts} correct</span>
              <span class="subj-score-badge" style="background:${color}20; color:${color}; border:1px solid ${color}">
                ${label} — ${sub.score_percent}%
              </span>
            </div>
            <div class="subj-bar-wrap">
              <div class="subj-bar" style="width:${sub.score_percent}%; background:${color}; transition: width 0.6s ease;"></div>
            </div>
          `;
          group.appendChild(row);
        });
      }

      container.appendChild(group);
      rowIndex++;
    });

  } catch(e) {
    console.error(e);
  }
}

// ── Color thresholds ──
function getScoreColor(percent) {
  if (percent >= 75) return '#15803d';   // Green
  if (percent >= 50) return '#ca8a04';   // Yellow
  if (percent >= 35) return '#b45309';   // Orange
  return '#b91c1c';                       // Red
}

// ── Label thresholds ──
function getScoreLabel(percent) {
  if (percent >= 75) return '🟢 Excellent';
  if (percent >= 50) return '🟡 Average';
  if (percent >= 35) return '🟠 Weak';
  return '🔴 Poor';
}

function round(num, decimals) {
  return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
}