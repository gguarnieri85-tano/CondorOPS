// CondorOPS - Login con roles
function togglePass() {
  const input = document.getElementById('login-pass');
  if (input.type === 'password') {
    input.type = 'text';
  } else {
    input.type = 'password';
  }
}
window.togglePass = togglePass;

function checkPassword() {
  const userSelect = document.getElementById('login-user');
  const passInput = document.getElementById('login-pass');
  const err = document.getElementById('login-error');
  if (!passInput || !userSelect) {
    err.textContent = 'Error: campos no encontrados';
    return;
  }

  const username = userSelect.value;
  const password = (passInput.value || '').trim();

  const user = LOCAL_USERS.find(u => u.username === username && u.password === password);

  if (user) {
    currentUser = user;
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    const badge = document.getElementById('user-role');
    if (badge) badge.textContent = user.role.toUpperCase();
    startApp();
  } else {
    err.textContent = 'Contraseña incorrecta. Usuario: ' + username;
    passInput.focus();
  }
}
window.checkPassword = checkPassword;

const passInput = document.getElementById('login-pass');
if (passInput) passInput.addEventListener('keydown', e => { if (e.key === 'Enter') checkPassword(); });

function startApp() {
  const s = document.createElement('script');
  s.src = 'main.js';
  document.body.appendChild(s);
}
