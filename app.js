// CondorOPS - Login (self-contained)
const USERS = [
  { username: 'admin', password: 'condor2027', role: 'admin' },
  { username: 'piloto', password: 'vuelo2027', role: 'pilot' },
  { username: 'visor', password: 'ver2027', role: 'viewer' }
];

let currentUser = null;

function getRolePermissions(role) {
  const perms = {
    admin:  { editBases: true, editAircraft: true, editPilots: true },
    pilot:  { editBases: false, editAircraft: false, editPilots: false },
    viewer: { editBases: false, editAircraft: false, editPilots: false }
  };
  return perms[role] || perms.viewer;
}
window.getRolePermissions = getRolePermissions;

function togglePass() {
  const input = document.getElementById('login-pass');
  input.type = input.type === 'password' ? 'text' : 'password';
}
window.togglePass = togglePass;

function checkPassword() {
  const userSelect = document.getElementById('login-user');
  const passInput = document.getElementById('login-pass');
  const err = document.getElementById('login-error');

  const username = userSelect.value;
  const password = (passInput.value || '').trim();

  const user = USERS.find(u => u.username === username && u.password === password);

  if (user) {
    currentUser = user;
    window.currentUser = user;
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    const badge = document.getElementById('user-role');
    if (badge) badge.textContent = user.role.toUpperCase();
    startApp();
  } else {
    err.textContent = 'Contraseña incorrecta';
    passInput.focus();
  }
}
window.checkPassword = checkPassword;

function startApp() {
  const s = document.createElement('script');
  s.src = 'main.js';
  document.body.appendChild(s);
}

const passInput = document.getElementById('login-pass');
if (passInput) passInput.addEventListener('keydown', e => { if (e.key === 'Enter') checkPassword(); });

function logout() {
  currentUser = null;
  window.currentUser = null;
  document.getElementById('main-app').style.display = 'none';
  document.getElementById('login-overlay').style.display = 'flex';
  document.getElementById('login-pass').value = '';
  document.getElementById('login-error').textContent = '';
}
window.logout = logout;
