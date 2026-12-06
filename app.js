// CondorOPS - Login + bootstrap
const LOGIN_PASSWORD = 'condor2027';

function checkPassword() {
  const input = document.getElementById('login-pass');
  const err = document.getElementById('login-error');
  if (!input) return;
  const value = (input.value || '').trim();
  if (value === LOGIN_PASSWORD) {
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    startApp();
  } else {
    err.textContent = 'Contraseña incorrecta';
    input.value = '';
    input.focus();
  }
}

// Attach Enter key
const passInput = document.getElementById('login-pass');
if (passInput) {
  passInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') checkPassword();
  });
}

function startApp() {
  const s = document.createElement('script');
  s.src = 'main.js';
  document.body.appendChild(s);
}

// Make function globally available
window.checkPassword = checkPassword;
