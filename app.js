// CondorOPS - Login con roles (dropdown)
function checkPassword() {
  const userSelect = document.getElementById('login-user');
  const passInput = document.getElementById('login-pass');
  const err = document.getElementById('login-error');
  if (!passInput || !userSelect) return;

  const username = userSelect.value;
  const password = (passInput.value || '').trim();

  // Usuarios locales
  const user = LOCAL_USERS.find(u => u.username === username && u.password === password);

  if (user) {
    currentUser = user;
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    const badge = document.getElementById('user-role');
    if (badge) badge.textContent = user.role.toUpperCase();
    startApp();
  } else {
    err.textContent = 'Contraseña incorrecta para ' + username;
    passInput.value = '';
    passInput.focus();
  }
}

const passInput = document.getElementById('login-pass');
if (passInput) passInput.addEventListener('keydown', e => { if (e.key === 'Enter') checkPassword(); });

function startApp() {
  const s = document.createElement('script');
  s.src = 'main.js';
  document.body.appendChild(s);
}
window.checkPassword = checkPassword;
