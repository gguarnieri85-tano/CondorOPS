// ==================== SUPABASE ====================
// Reemplaza con tus datos de Supabase
const SUPABASE_URL = 'https://mpduysslxglfmskwshqk.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1RKylfjNI5QBf2Ed_e4LvA_k1sbK7aO';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ==================== DATOS ====================
const STORAGE_KEY = 'condorops_data_v1';
let memoryStorage = null;

// Detecta si localStorage está disponible (evita el SecurityError en sandboxes)
function isLocalStorageAvailable() {
  try {
    const test = '__condorops_test__';
    localStorage.setItem(test, test);
    localStorage.removeItem(test);
    return true;
  } catch (e) {
    return false;
  }
}
const useLocalStorage = isLocalStorageAvailable();

function safeGetItem(key) {
  if (!useLocalStorage) return memoryStorage;
  try { return localStorage.getItem(key); } catch (e) { return memoryStorage; }
}
function safeSetItem(key, value) {
  memoryStorage = value;
  if (!useLocalStorage) return;
  try { localStorage.setItem(key, value); } catch (e) { /* ignorar */ }
}

let state = {
  bases: [],
  aircraft: [],
  pilots: [],
  missions: [],
  pireps: [],
  events: []
};

async function load() {
  try {
    const [bases, aircraft, pilots, missions, pireps, events] = await Promise.all([
      supabase.from('bases').select('*'),
      supabase.from('aircraft').select('*'),
      supabase.from('pilots').select('*'),
      supabase.from('missions').select('*'),
      supabase.from('pireps').select('*'),
      supabase.from('events').select('*')
    ]);
    state.bases = bases.data || [];
    state.aircraft = aircraft.data || [];
    state.pilots = pilots.data || [];
    state.missions = missions.data || [];
    state.pireps = pireps.data || [];
    state.events = events.data || [];
    if (state.bases.length === 0) await seedData();
  } catch (e) {
    console.error('Error cargando de Supabase, usando localStorage', e);
    const raw = safeGetItem(STORAGE_KEY);
    if (raw) try { state = JSON.parse(raw); } catch {}
    if (!state.bases || state.bases.length === 0) seedData();
  }
}

async function save() {
  // Guardar también en localStorage como fallback
  safeSetItem(STORAGE_KEY, JSON.stringify(state));
  // Sincronizar con Supabase (upsert)
  try {
    if (state.bases.length) await supabase.from('bases').upsert(state.bases);
    if (state.aircraft.length) await supabase.from('aircraft').upsert(state.aircraft);
    if (state.pilots.length) await supabase.from('pilots').upsert(state.pilots);
    if (state.missions.length) await supabase.from('missions').upsert(state.missions);
    if (state.pireps.length) await supabase.from('pireps').upsert(state.pireps);
    if (state.events.length) await supabase.from('events').upsert(state.events);
  } catch (e) {
    console.error('Error guardando en Supabase', e);
  }
}

async function seedData() {
  state.bases = [
    { id: 'LEMD', icao: 'LEMD', name: 'Madrid-Barajas', lat: 40.4719, lon: -3.5626, country: 'España' },
    { id: 'LEZL', icao: 'LEZL', name: 'Sevilla', lat: 37.4180, lon: -5.8931, country: 'España' },
    { id: 'LETO', icao: 'LETO', name: 'Madrid-Torrejón', lat: 40.4967, lon: -3.4459, country: 'España' },
    { id: 'LEZG', icao: 'LEZG', name: 'Zaragoza', lat: 41.6662, lon: -1.0416, country: 'España' },
    { id: 'LEAL', icao: 'LEAL', name: 'Alicante', lat: 38.2822, lon: -0.5582, country: 'España' }
  ];
  state.aircraft = [
    { id: 'A1', type: 'F-16C', registration: 'CND-001', base: 'LETO', hours: 1240, status: 'available', lat: 40.4967, lon: -3.4459 },
    { id: 'A2', type: 'F-16C', registration: 'CND-002', base: 'LETO', hours: 980, status: 'available', lat: 40.4967, lon: -3.4459 },
    { id: 'A3', type: 'Eurofighter', registration: 'CND-010', base: 'LEZG', hours: 1560, status: 'available', lat: 41.6662, lon: -1.0416 },
    { id: 'A4', type: 'C-130J', registration: 'CND-T01', base: 'LEMD', hours: 3200, status: 'available', lat: 40.4719, lon: -3.5626 },
    { id: 'A5', type: 'A400M', registration: 'CND-T02', base: 'LEZL', hours: 2100, status: 'available', lat: 37.4180, lon: -5.8931 }
  ];
  state.pilots = [
    { id: 'P1', name: 'Cap. García', callsign: 'Viper', qualifications: ['F-16C', 'Eurofighter'], currency: '2026-06-15', rank: 'Capitán' },
    { id: 'P2', name: 'Tte. López', callsign: 'Shadow', qualifications: ['F-16C'], currency: '2026-04-20', rank: 'Teniente' },
    { id: 'P3', name: 'Cap. Ruiz', callsign: 'Atlas', qualifications: ['C-130J', 'A400M'], currency: '2026-08-01', rank: 'Capitán' }
  ];
  state.events = [
    { id: 'E1', title: 'Ejercicio Red Flag Virtual', date: '2026-12-15', type: 'ejercicio' },
    { id: 'E2', title: 'Vuelo de transporte logístico', date: '2026-12-05', type: 'transporte' }
  ];
  await save();
}

// ==================== UTILIDADES ====================
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function formatDate(d) { return new Date(d).toLocaleDateString('es-ES'); }

function getAircraftAtBase(icao) {
  return state.aircraft.filter(a => a.base === icao && a.status === 'available' && Math.abs(a.lat - getBase(icao).lat) < 0.05);
}
function getBase(icao) { return state.bases.find(b => b.icao === icao); }

// ==================== RENDER ====================
const content = document.getElementById('content');
const pageTitle = document.getElementById('page-title');

function render(page) {
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  const titles = {
    dashboard: 'Dashboard', bases: 'Bases Aéreas', aircraft: 'Aeronaves',
    pilots: 'Pilotos', missions: 'Generar Misiones', pireps: 'PIREPs', briefing: 'Briefing / Kneeboard', calendar: 'Calendario'
  };
  pageTitle.textContent = titles[page] || page;
  if (page === 'dashboard') renderDashboard();
  if (page === 'bases') renderBases();
  if (page === 'aircraft') renderAircraft();
  if (page === 'pilots') renderPilots();
  if (page === 'missions') renderMissions();
  if (page === 'pireps') renderPireps();
  if (page === 'briefing') renderBriefing();
  if (page === 'calendar') renderCalendar();
}

// DASHBOARD + MAPA
let map, markers = [], trafficMarkers = [], ownshipMarker = null;
let ownshipInterval = null;
function renderDashboard() {
  content.innerHTML = `
    <div class="grid">
      <div class="stat"><div class="label">Bases</div><div class="value">${state.bases.length}</div></div>
      <div class="stat"><div class="label">Aeronaves</div><div class="value">${state.aircraft.length}</div></div>
      <div class="stat"><div class="label">Pilotos</div><div class="value">${state.pilots.length}</div></div>
      <div class="stat"><div class="label">PIREPs este mes</div><div class="value">${state.pireps.length}</div></div>
    </div>
    <div class="card">
      <h2>Mapa de Situación <button class="btn btn-sm" style="float:right" onclick="loadAirTraffic()">Cargar Tráfico Aéreo</button></h2>
      <div id="map"></div>
      <div id="traffic-status" style="margin-top:8px;font-size:0.85rem;color:var(--text-muted)"></div>
      <div id="ownship-status" style="margin-top:4px;font-size:0.85rem;color:var(--text-muted)"></div>
    </div>
    <div class="card">
      <h2>Próximos Eventos</h2>
      ${state.events.slice(0, 5).map(e => `<div style="padding:8px 0;border-bottom:1px solid var(--panel-border)">${e.title} — ${formatDate(e.date)}</div>`).join('') || '<p>Sin eventos</p>'}
    </div>
  `;
  setTimeout(initMap, 50);
  startOwnshipTracking();
}

function initMap() {
  if (map) { map.remove(); }
  map = new maplibregl.Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/dark',
    center: [-3.7, 40.4],
    zoom: 5.5,
    attributionControl: true
  });

  map.addControl(new maplibregl.NavigationControl(), 'top-right');

  markers = [];
  trafficMarkers = [];

  // Bases
  state.bases.forEach(b => {
    const count = getAircraftAtBase(b.icao).length;
    const el = document.createElement('div');
    el.className = 'base-marker';
    el.innerHTML = `<div style="background:#3b82f6;color:white;padding:4px 8px;border-radius:8px;font-size:11px;font-weight:bold;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.4)">${b.icao}<br>${count} ac</div>`;
    el.style.cursor = 'pointer';

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([b.lon, b.lat])
      .setPopup(new maplibregl.Popup({ offset: 20 }).setHTML(`<b>${b.name}</b><br>ICAO: ${b.icao}<br>Aeronaves disponibles: ${count}`))
      .addTo(map);
    markers.push(marker);
  });

  // Aeronaves fuera de base
  state.aircraft.forEach(ac => {
    const base = getBase(ac.base);
    if (!base) return;
    const dist = Math.abs(ac.lat - base.lat) + Math.abs(ac.lon - base.lon);
    if (dist > 0.05 || ac.status !== 'available') {
      const el = document.createElement('div');
      el.innerHTML = `<div style="background:#f59e0b;color:black;padding:3px 6px;border-radius:6px;font-size:10px;font-weight:bold;box-shadow:0 2px 4px rgba(0,0,0,.4)">${ac.registration}</div>`;
      el.style.cursor = 'pointer';

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([ac.lon, ac.lat])
        .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(`<b>${ac.registration}</b><br>${ac.type}<br>Horas: ${ac.hours}<br>Estado: ${ac.status}`))
        .addTo(map);
      markers.push(marker);
    }
  });
}

async function loadAirTraffic() {
  const statusEl = document.getElementById('traffic-status');
  statusEl.textContent = 'Cargando tráfico aéreo...';
  // Bounding box aproximado de la Península Ibérica
  const url = 'https://opensky-network.org/api/states/all?lamin=35.5&lomin=-10.5&lamax=44.0&lomax=4.5';
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Error en la API');
    const data = await res.json();
    clearTrafficMarkers();
    if (!data.states || data.states.length === 0) {
      statusEl.textContent = 'No hay tráfico aéreo en la zona en este momento.';
      return;
    }
    let count = 0;
    data.states.forEach(s => {
      // [icao24, callsign, origin_country, time_position, last_contact, longitude, latitude, baro_altitude, on_ground, velocity, true_track, vertical_rate, sensors, geo_altitude, squawk, spi, position_source]
      const [icao24, callsign, origin, , , lon, lat, alt, onGround, velocity, track] = s;
      if (lon == null || lat == null || onGround) return;
      const el = document.createElement('div');
      el.innerHTML = `<div style="background:#22c55e;color:white;width:10px;height:10px;border-radius:50%;border:2px solid white;box-shadow:0 0 4px #22c55e" title="${(callsign||'').trim()}"></div>`;
      el.style.cursor = 'pointer';
      const popupHtml = `<b>${(callsign||'N/A').trim() || icao24}</b><br>
        País: ${origin}<br>
        Altitud: ${alt ? Math.round(alt) + ' m' : 'N/A'}<br>
        Velocidad: ${velocity ? Math.round(velocity * 1.94384) + ' kt' : 'N/A'}<br>
        Rumbo: ${track ? Math.round(track) + '°' : 'N/A'}`;
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([lon, lat])
        .setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(popupHtml))
        .addTo(map);
      trafficMarkers.push(marker);
      count++;
    });
    statusEl.textContent = `Tráfico aéreo cargado: ${count} aeronaves en vuelo (OpenSky Network).`;
  } catch (err) {
    statusEl.textContent = 'Error al cargar tráfico aéreo. Intenta de nuevo más tarde.';
    console.error(err);
  }
}

function clearTrafficMarkers() {
  trafficMarkers.forEach(m => m.remove());
  trafficMarkers = [];
}

// ===== OWNSHIP DESDE ACMI DE BMS =====
function startOwnshipTracking() {
  if (ownshipInterval) clearInterval(ownshipInterval);
  ownshipInterval = setInterval(updateOwnship, 2000);
  updateOwnship(); // primera llamada inmediata
}

async function updateOwnship() {
  const statusEl = document.getElementById('ownship-status');
  if (!statusEl) return;
  try {
    const res = await fetch('http://127.0.0.1:8080/myposition');
    if (!res.ok) throw new Error();
    const data = await res.json();
    if (data.lat == null || data.lon == null) {
      statusEl.textContent = data.status || 'Sin posición de avión';
      if (ownshipMarker) { ownshipMarker.remove(); ownshipMarker = null; }
      return;
    }
    statusEl.textContent = `Mi avión: ${data.callsign || ''} — Alt: ${data.alt ? Math.round(data.alt) + ' m' : 'N/A'} — Rumbo: ${data.heading ? Math.round(data.heading) + '°' : 'N/A'}`;

    if (!ownshipMarker) {
      const el = document.createElement('div');
      el.innerHTML = `<div style="background:#ef4444;color:white;padding:4px 8px;border-radius:8px;font-size:11px;font-weight:bold;white-space:nowrap;box-shadow:0 0 8px #ef4444;border:2px solid white">✈ MI AVIÓN</div>`;
      el.style.cursor = 'pointer';
      ownshipMarker = new maplibregl.Marker({ element: el })
        .setPopup(new maplibregl.Popup({ offset: 20 }).setHTML('<b>Mi avión (BMS)</b>'))
        .addTo(map);
    }
    ownshipMarker.setLngLat([data.lon, data.lat]);
    ownshipMarker.getPopup().setHTML(`
      <b>${data.callsign || 'Mi avión'}</b><br>
      Lat: ${data.lat.toFixed(5)}<br>
      Lon: ${data.lon.toFixed(5)}<br>
      Altitud: ${data.alt ? Math.round(data.alt) + ' m' : 'N/A'}<br>
      Rumbo: ${data.heading ? Math.round(data.heading) + '°' : 'N/A'}
    `);
  } catch (err) {
    statusEl.textContent = 'Sin conexión con el lector ACMI (¿está ejecutando bms_acmi_reader.py?)';
    if (ownshipMarker) { ownshipMarker.remove(); ownshipMarker = null; }
  }
}

// BASES
function renderBases() {
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Bases Aéreas</h2>
      <button class="btn" onclick="openBaseModal()">+ Nueva Base</button>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>ICAO</th><th>Nombre</th><th>País</th><th>Aeronaves</th><th></th></tr></thead>
        <tbody>
          ${state.bases.map(b => `
            <tr>
              <td><strong>${b.icao}</strong></td>
              <td>${b.name}</td>
              <td>${b.country || '-'}</td>
              <td>${getAircraftAtBase(b.icao).length}</td>
              <td><button class="btn btn-sm btn-danger" onclick="deleteBase('${b.id}')">Eliminar</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openBaseModal(base = null) {
  const isEdit = !!base;
  document.getElementById('modal-content').innerHTML = `
    <h2>${isEdit ? 'Editar' : 'Nueva'} Base</h2>
    <input id="b-icao" placeholder="Código ICAO (ej: LEMD)" value="${base?.icao || ''}" maxlength="4" style="text-transform:uppercase">
    <input id="b-name" placeholder="Nombre" value="${base?.name || ''}">
    <input id="b-country" placeholder="País" value="${base?.country || ''}">
    <div class="form-row">
      <input id="b-lat" type="number" step="any" placeholder="Latitud" value="${base?.lat || ''}">
      <input id="b-lon" type="number" step="any" placeholder="Longitud" value="${base?.lon || ''}">
    </div>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="saveBase('${base?.id || ''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>
  `;
  document.getElementById('modal').classList.add('active');
}

function saveBase(id) {
  const icao = document.getElementById('b-icao').value.toUpperCase().trim();
  const name = document.getElementById('b-name').value.trim();
  const country = document.getElementById('b-country').value.trim();
  const lat = parseFloat(document.getElementById('b-lat').value);
  const lon = parseFloat(document.getElementById('b-lon').value);
  if (!icao || icao.length !== 4 || !name || isNaN(lat) || isNaN(lon)) return alert('Datos incompletos');
  if (id) {
    const b = state.bases.find(x => x.id === id);
    Object.assign(b, { icao, name, country, lat, lon });
  } else {
    state.bases.push({ id: uid(), icao, name, country, lat, lon });
  }
  save(); closeModal(); render('bases');
}
function deleteBase(id) {
  if (!confirm('¿Eliminar base?')) return;
  state.bases = state.bases.filter(b => b.id !== id);
  save(); render('bases');
}

// AERONAVES
function renderAircraft() {
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Flota</h2>
      <button class="btn" onclick="openAircraftModal()">+ Nueva Aeronave</button>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>Matrícula</th><th>Tipo</th><th>Base</th><th>Horas</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          ${state.aircraft.map(a => `
            <tr>
              <td><strong>${a.registration}</strong></td>
              <td>${a.type}</td>
              <td>${a.base}</td>
              <td>${a.hours.toFixed(1)}</td>
              <td><span class="badge ${a.status==='available'?'badge-green':a.status==='maintenance'?'badge-yellow':'badge-red'}">${a.status}</span></td>
              <td><button class="btn btn-sm" onclick="openAircraftModal('${a.id}')">Editar</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openAircraftModal(id = null) {
  const a = id ? state.aircraft.find(x => x.id === id) : null;
  document.getElementById('modal-content').innerHTML = `
    <h2>${a ? 'Editar' : 'Nueva'} Aeronave</h2>
    <input id="a-reg" placeholder="Matrícula" value="${a?.registration || ''}">
    <input id="a-type" placeholder="Tipo (ej: F-16C, C-130J)" value="${a?.type || ''}">
    <select id="a-base">
      ${state.bases.map(b => `<option value="${b.icao}" ${a?.base===b.icao?'selected':''}>${b.icao} - ${b.name}</option>`).join('')}
    </select>
    <input id="a-hours" type="number" step="0.1" placeholder="Horas de vuelo" value="${a?.hours || 0}">
    <select id="a-status">
      <option value="available" ${a?.status==='available'?'selected':''}>Disponible</option>
      <option value="maintenance" ${a?.status==='maintenance'?'selected':''}>Mantenimiento</option>
      <option value="deployed" ${a?.status==='deployed'?'selected':''}>Desplegado</option>
    </select>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="saveAircraft('${a?.id || ''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>
  `;
  document.getElementById('modal').classList.add('active');
}

function saveAircraft(id) {
  const registration = document.getElementById('a-reg').value.trim();
  const type = document.getElementById('a-type').value.trim();
  const base = document.getElementById('a-base').value;
  const hours = parseFloat(document.getElementById('a-hours').value) || 0;
  const status = document.getElementById('a-status').value;
  if (!registration || !type) return alert('Datos incompletos');
  const baseObj = getBase(base);
  if (id) {
    const ac = state.aircraft.find(x => x.id === id);
    Object.assign(ac, { registration, type, base, hours, status });
    if (status === 'available' && baseObj) { ac.lat = baseObj.lat; ac.lon = baseObj.lon; }
  } else {
    state.aircraft.push({
      id: uid(), registration, type, base, hours, status,
      lat: baseObj?.lat || 0, lon: baseObj?.lon || 0
    });
  }
  save(); closeModal(); render('aircraft');
}

// PILOTOS
function renderPilots() {
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Pilotos</h2>
      <button class="btn" onclick="openPilotModal()">+ Nuevo Piloto</button>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>Nombre</th><th>Callsign</th><th>Rango</th><th>Habilitaciones</th><th>Currency</th><th></th></tr></thead>
        <tbody>
          ${state.pilots.map(p => `
            <tr>
              <td>${p.name}</td>
              <td><strong>${p.callsign}</strong></td>
              <td>${p.rank}</td>
              <td>${(p.qualifications || []).join(', ')}</td>
              <td>${p.currency ? formatDate(p.currency) : '-'}</td>
              <td><button class="btn btn-sm" onclick="openPilotModal('${p.id}')">Editar</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openPilotModal(id = null) {
  const p = id ? state.pilots.find(x => x.id === id) : null;
  document.getElementById('modal-content').innerHTML = `
    <h2>${p ? 'Editar' : 'Nuevo'} Piloto</h2>
    <input id="p-name" placeholder="Nombre completo" value="${p?.name || ''}">
    <input id="p-callsign" placeholder="Callsign" value="${p?.callsign || ''}">
    <input id="p-rank" placeholder="Rango" value="${p?.rank || ''}">
    <input id="p-quals" placeholder="Habilitaciones (separadas por coma)" value="${(p?.qualifications || []).join(', ')}">
    <input id="p-currency" type="date" value="${p?.currency || ''}">
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="savePilot('${p?.id || ''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>
  `;
  document.getElementById('modal').classList.add('active');
}

function savePilot(id) {
  const name = document.getElementById('p-name').value.trim();
  const callsign = document.getElementById('p-callsign').value.trim();
  const rank = document.getElementById('p-rank').value.trim();
  const qualifications = document.getElementById('p-quals').value.split(',').map(s => s.trim()).filter(Boolean);
  const currency = document.getElementById('p-currency').value;
  if (!name || !callsign) return alert('Nombre y callsign obligatorios');
  if (id) {
    const p = state.pilots.find(x => x.id === id);
    Object.assign(p, { name, callsign, rank, qualifications, currency });
  } else {
    state.pilots.push({ id: uid(), name, callsign, rank, qualifications, currency });
  }
  save(); closeModal(); render('pilots');
}

// GENERACIÓN DE MISIONES
function renderMissions() {
  content.innerHTML = `
    <div class="card">
      <h2>Generar Misión de Adiestramiento (Caza)</h2>
      <select id="gen-fighter-base">
        ${state.bases.map(b => `<option value="${b.icao}">${b.icao} - ${b.name}</option>`).join('')}
      </select>
      <select id="gen-fighter-type">
        <option>F-16C</option><option>Eurofighter</option><option>F-18</option>
      </select>
      <button class="btn" onclick="generateFighterMission()">Generar Misión Caza</button>
    </div>
    <div class="card">
      <h2>Generar Vuelo de Transporte</h2>
      <select id="gen-trans-from">
        ${state.bases.map(b => `<option value="${b.icao}">${b.icao}</option>`).join('')}
      </select>
      <select id="gen-trans-to">
        ${state.bases.map(b => `<option value="${b.icao}">${b.icao}</option>`).join('')}
      </select>
      <select id="gen-trans-type">
        <option>C-130J</option><option>A400M</option><option>C-17</option>
      </select>
      <button class="btn" onclick="generateTransportMission()">Generar Transporte</button>
    </div>
    <div class="card">
      <h2>Misiones Generadas</h2>
      <table>
        <thead><tr><th>Tipo</th><th>Descripción</th><th>Aeronave</th><th>Fecha</th><th>Estado</th></tr></thead>
        <tbody>
          ${state.missions.slice().reverse().map(m => `
            <tr>
              <td>${m.kind}</td>
              <td>${m.description}</td>
              <td>${m.aircraftReg || '-'}</td>
              <td>${formatDate(m.date)}</td>
              <td><span class="badge badge-blue">${m.status}</span></td>
            </tr>`).join('') || '<tr><td colspan="5">Sin misiones</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function generateFighterMission() {
  const base = document.getElementById('gen-fighter-base').value;
  const type = document.getElementById('gen-fighter-type').value;
  const available = state.aircraft.filter(a => a.base === base && a.type === type && a.status === 'available');
  if (available.length === 0) return alert('No hay aeronaves disponibles de ese tipo en la base');
  const ac = available[0];
  const mission = {
    id: uid(), kind: 'Caza', description: `Adiestramiento aire-aire / aire-suelo desde ${base}`,
    aircraftId: ac.id, aircraftReg: ac.registration, base, date: new Date().toISOString().slice(0,10),
    status: 'programada'
  };
  state.missions.push(mission);
  state.events.push({ id: uid(), title: mission.description, date: mission.date, type: 'mision' });
  save();
  alert('Misión generada: ' + ac.registration);
  render('missions');
}

function generateTransportMission() {
  const from = document.getElementById('gen-trans-from').value;
  const to = document.getElementById('gen-trans-to').value;
  const type = document.getElementById('gen-trans-type').value;
  if (from === to) return alert('Origen y destino deben ser diferentes');
  const available = state.aircraft.filter(a => a.base === from && a.type === type && a.status === 'available');
  if (available.length === 0) return alert('No hay aeronaves disponibles');
  const ac = available[0];
  const mission = {
    id: uid(), kind: 'Transporte', description: `Transporte ${from} → ${to}`,
    aircraftId: ac.id, aircraftReg: ac.registration, from, to, date: new Date().toISOString().slice(0,10),
    status: 'programada'
  };
  state.missions.push(mission);
  state.events.push({ id: uid(), title: mission.description, date: mission.date, type: 'transporte' });
  save();
  alert('Vuelo de transporte generado');
  render('missions');
}

// PIREPS
function renderPireps() {
  content.innerHTML = `
    <div class="card">
      <h2>Registrar PIREP</h2>
      <select id="pirep-mission">
        <option value="">-- Seleccionar misión --</option>
        ${state.missions.filter(m => m.status === 'programada').map(m => `<option value="${m.id}">${m.description} (${m.aircraftReg})</option>`).join('')}
      </select>
      <select id="pirep-pilot">
        ${state.pilots.map(p => `<option value="${p.id}">${p.callsign} - ${p.name}</option>`).join('')}
      </select>
      <input id="pirep-hours" type="number" step="0.1" placeholder="Horas de vuelo de la misión">
      <textarea id="pirep-notes" placeholder="Notas / observaciones" rows="3"></textarea>
      <button class="btn btn-success" onclick="submitPirep()">Enviar PIREP</button>
    </div>
    <div class="card">
      <h2>Historial de PIREPs</h2>
      <table>
        <thead><tr><th>Fecha</th><th>Piloto</th><th>Aeronave</th><th>Horas</th><th>Notas</th></tr></thead>
        <tbody>
          ${state.pireps.slice().reverse().map(p => `
            <tr>
              <td>${formatDate(p.date)}</td>
              <td>${p.pilotCallsign}</td>
              <td>${p.aircraftReg}</td>
              <td>${p.hours}</td>
              <td>${p.notes || '-'}</td>
            </tr>`).join('') || '<tr><td colspan="5">Sin PIREPs</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

function submitPirep() {
  const missionId = document.getElementById('pirep-mission').value;
  const pilotId = document.getElementById('pirep-pilot').value;
  const hours = parseFloat(document.getElementById('pirep-hours').value) || 0;
  const notes = document.getElementById('pirep-notes').value;
  if (!missionId || hours <= 0) return alert('Selecciona misión e introduce horas');
  const mission = state.missions.find(m => m.id === missionId);
  const pilot = state.pilots.find(p => p.id === pilotId);
  const ac = state.aircraft.find(a => a.id === mission.aircraftId);
  if (!ac) return alert('Aeronave no encontrada');

  ac.hours += hours;
  // Mover aeronave según tipo de misión
  if (mission.kind === 'Transporte' && mission.to) {
    const dest = getBase(mission.to);
    if (dest) { ac.lat = dest.lat; ac.lon = dest.lon; ac.base = dest.icao; }
  } else {
    // Caza: se queda cerca de la base o vuelve
    const base = getBase(mission.base);
    if (base) { ac.lat = base.lat + (Math.random()-0.5)*0.3; ac.lon = base.lon + (Math.random()-0.5)*0.3; }
  }
  mission.status = 'completada';

  state.pireps.push({
    id: uid(), date: new Date().toISOString(), missionId, pilotId,
    pilotCallsign: pilot.callsign, aircraftReg: ac.registration, hours, notes
  });
  save();
  alert('PIREP registrado. Aeronave actualizada.');
  render('pireps');
}

// BRIEFING + KNEEBOARD
function renderBriefing() {
  content.innerHTML = `
    <div class="card">
      <h2>Briefing de la Misión</h2>
      <div id="briefing-status" style="color:var(--text-muted);margin-bottom:12px">Cargando...</div>
      <div id="briefing-content" style="background:#0f1419;padding:16px;border-radius:8px;max-height:480px;overflow:auto;white-space:pre-wrap;font-family:monospace;font-size:0.85rem"></div>
    </div>
    <div class="card">
      <h2>Kneeboard</h2>
      <div id="kneeboard-status" style="color:var(--text-muted);margin-bottom:12px"></div>
      <div id="kneeboard-images" style="display:flex;flex-wrap:wrap;gap:12px"></div>
    </div>
  `;
  loadBriefing();
  loadKneeboards();
}

async function loadBriefing() {
  const status = document.getElementById('briefing-status');
  const cont = document.getElementById('briefing-content');
  try {
    const res = await fetch('http://127.0.0.1:8081/briefing');
    const data = await res.json();
    if (data.type === 'html') {
      cont.innerHTML = data.content;
      cont.style.whiteSpace = 'normal';
      cont.style.fontFamily = 'inherit';
      status.textContent = `HTML: ${data.filename}`;
    } else if (data.type === 'text') {
      cont.textContent = data.content;
      status.textContent = `Texto: ${data.filename}`;
    } else {
      cont.textContent = data.content || 'Sin briefing disponible';
      status.textContent = 'Sin datos';
    }
  } catch (e) {
    status.textContent = 'No se pudo conectar al servidor de briefing (puerto 8081)';
    cont.textContent = 'Asegúrate de ejecutar bms_briefing_server.py';
  }
}

async function loadKneeboards() {
  const status = document.getElementById('kneeboard-status');
  const cont = document.getElementById('kneeboard-images');
  try {
    const res = await fetch('http://127.0.0.1:8081/kneeboards');
    const images = await res.json();
    if (!images.length) {
      status.textContent = 'No hay imágenes de kneeboard. Colócalas en la carpeta configurada.';
      return;
    }
    status.textContent = `${images.length} páginas`;
    cont.innerHTML = images.map(img => `
      <div style="text-align:center">
        <img src="http://127.0.0.1:8081${img.url}" style="max-width:280px;max-height:200px;border-radius:8px;border:1px solid var(--panel-border);cursor:pointer" onclick="this.requestFullscreen?.() || window.open(this.src)" />
        <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px">${img.name}</div>
      </div>
    `).join('');
  } catch (e) {
    status.textContent = 'Servidor de kneeboard no disponible';
  }
}

// CALENDARIO
let calendar;
function renderCalendar() {
  content.innerHTML = `<div class="card"><div id="calendar"></div></div>`;
  setTimeout(() => {
    const el = document.getElementById('calendar');
    if (calendar) calendar.destroy();
    calendar = new FullCalendar.Calendar(el, {
      initialView: 'dayGridMonth',
      locale: 'es',
      height: 600,
      events: state.events.map(e => ({ title: e.title, start: e.date, backgroundColor: e.type === 'transporte' ? '#10b981' : '#3b82f6' })),
      headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek' }
    });
    calendar.render();
  }, 50);
}

// MODAL
function closeModal() { document.getElementById('modal').classList.remove('active'); }
document.getElementById('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

// NAVEGACIÓN
document.querySelectorAll('.nav button').forEach(btn => {
  btn.addEventListener('click', () => render(btn.dataset.page));
});

// LOGIN
const APP_PASSWORD = 'condor2027';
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

// INIT
function startApp() {
  (async () => {
    await load();
    render('dashboard');
  })();
}
    calendar.render();
  }, 50);
}

// MODAL
function closeModal() { document.getElementById('modal').classList.remove('active'); }
document.getElementById('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

// NAVEGACIÓN
document.querySelectorAll('.nav button').forEach(btn => {
  btn.addEventListener('click', () => render(btn.dataset.page));
});

// LOGIN
const APP_PASSWORD = 'condor2027';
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

// INIT
function startApp() {
  (async () => {
    await load();
    render('dashboard');
  })();
}
