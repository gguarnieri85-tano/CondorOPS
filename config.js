// CondorOPS - Config
const SUPABASE_URL = 'https://mpduysslxglfmskwshqk.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1RKylfjNI5QBf2Ed_e4LvA_k1sbK7aO';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const APP_PASSWORD = 'condor2027';

document.addEventListener('DOMContentLoaded', () => {
  const debug = document.getElementById('debug-info');
  if (debug) {
    const keyOk = SUPABASE_KEY && SUPABASE_KEY.length > 20;
    debug.innerHTML = `URL: ${SUPABASE_URL ? 'OK' : 'FALTA'}<br>Key: ${keyOk ? 'OK' : 'FALTA'}<br>Client: ${typeof supabase !== 'undefined' ? 'OK' : 'ERROR'}`;
  }
});
