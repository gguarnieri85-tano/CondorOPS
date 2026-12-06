// CondorOPS - Login + bootstrap
function checkPassword() {
  const input = document.getElementById('login-pass');
  const err = document.getElementById('login-error');
  if (input.value === APP_PASSWORD) {
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    startApp();
  } else {
    err.textContent = 'Contraseña incorrecta';
    input.value = '';
    input.focus();
  }
}
document.getElementById('login-pass').addEventListener('keydown', e => {
  if (e.key === 'Enter') checkPassword();
});

function startApp() {
  const s = document.createElement('script');
  s.src = 'main.js';
  document.body.appendChild(s);
}
