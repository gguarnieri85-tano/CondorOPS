// CondorOPS - Config + Roles
const SUPABASE_URL = 'https://mpduysslxglfmskwshqk.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1RKylfjNI5QBf2Ed_e4LvA_k1sbK7aO';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Usuarios locales (fallback)
const LOCAL_USERS = [
  { username: 'admin', password: 'condor2027', role: 'admin' },
  { username: 'piloto', password: 'vuelo2027', role: 'pilot' },
  { username: 'visor', password: 'ver2027', role: 'viewer' }
];

let currentUser = null;

function getRolePermissions(role) {
  const perms = {
    admin:  { editBases: true, editAircraft: true, editPilots: true, generateMissions: true, viewAll: true },
    pilot:  { editBases: false, editAircraft: false, editPilots: false, generateMissions: false, viewAll: true },
    viewer: { editBases: false, editAircraft: false, editPilots: false, generateMissions: false, viewAll: true }
  };
  return perms[role] || perms.viewer;
}
