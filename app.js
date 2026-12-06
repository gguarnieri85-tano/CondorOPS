// CondorOPS - Login con roles
async function checkPassword() {
  const userInput = document.getElementById('login-user');
  const passInput = document.getElementById('login-pass');
  const err = document.getElementById('login-error');
  if (!passInput) return;

  const username = (userInput?.value || 'admin').trim().toLowerCase();
  const password = (passInput.value || '').trim();

  let user = null;
  try {
    const { data } = await supabase.from('users').select('*').eq('username', username).eq('password', password).single();
    if (data) user = data;
  } catch (e) {}

  if (!user) {
    user = LOCAL_USERS.find(u => u.username === username && u.password === password);
  }

  if (user) {
    currentUser = user;
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    const badge = document.getElementById('user-role');
    if (badge) badge.textContent = user.role.toUpperCase();
    startApp();
  } else {
    err.textContent = 'Usuario o contraseña incorrectos';
    passInput.value = '';
    passInput.focus();
  }
}

const passInput = document.getElementById('login-pass');
if (passInput) passInput.addEventListener('keydown', e => { if (e.key === 'Enter') checkPassword(); });
const userInput = document.getElementById('login-user');
if (userInput) userInput.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('login-pass').focus(); });

function startApp() {
  const s = document.createElement('script');
  s.src = 'main.js';
  document.body.appendChild(s);
}
window.checkPassword = checkPassword;
