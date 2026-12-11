// CondorOPS - Main logic
function canEdit(type) {
  if (!currentUser) return false;
  const perms = getRolePermissions(currentUser.role);
  if (type === 'bases') return perms.editBases;
  if (type === 'aircraft') return perms.editAircraft;
  if (type === 'pilots') return perms.editPilots;
  return false;
}

const STORAGE_KEY = 'condorops_data_v1';
let memoryStorage = null;
function isLocalStorageAvailable() {
  try { localStorage.setItem('t','t'); localStorage.removeItem('t'); return true; } catch(e) { return false; }
}
const useLocalStorage = isLocalStorageAvailable();
function safeGetItem(k) { if(!useLocalStorage) return memoryStorage; try{return localStorage.getItem(k)}catch{return memoryStorage} }
function safeSetItem(k,v) { memoryStorage=v; if(!useLocalStorage) return; try{localStorage.setItem(k,v)}catch{} }

let state = { bases:[], aircraft:[], pilots:[], missions:[], pireps:[], events:[] };
let airportsCache = null;

function countryFlag(country) {
  if (!country) return '';
  const map = {
    'Spain':'ES','España':'ES','United States':'US','USA':'US','France':'FR','Germany':'DE',
    'Italy':'IT','United Kingdom':'GB','UK':'GB','Portugal':'PT','Netherlands':'NL',
    'Belgium':'BE','Sweden':'SE','Norway':'NO','Denmark':'DK','Finland':'FI',
    'Poland':'PL','Greece':'GR','Turkey':'TR','Canada':'CA','Mexico':'MX',
    'Brazil':'BR','Argentina':'AR','Chile':'CL','Australia':'AU','Japan':'JP',
    'China':'CN','India':'IN','South Africa':'ZA','Egypt':'EG','Morocco':'MA'
  };
  const code = map[country] || (country.length===2 ? country : country.slice(0,2).toUpperCase());
  if (code.length !== 2) return '';
  return String.fromCodePoint(...[...code].map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
}

async function loadAirportsCache() {
  if (airportsCache) return airportsCache;
  try {
    const res = await fetch('https://davidmegginson.github.io/ourairports-data/airports.csv');
    const text = await res.text();
    const lines = text.split('\n');
    const header = lines[0].split(',').map(h => h.replace(/\"/g,''));
    const icaoIdx = header.indexOf('icao_code');
    const latIdx = header.indexOf('latitude_deg');
    const lonIdx = header.indexOf('longitude_deg');
    const nameIdx = header.indexOf('name');
    const countryIdx = header.indexOf('iso_country');
    airportsCache = {};
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.replace(/\"/g,''));
      const icao = cols[icaoIdx];
      if (icao && icao.length === 4) {
        airportsCache[icao] = {
          lat: parseFloat(cols[latIdx]),
          lon: parseFloat(cols[lonIdx]),
          name: cols[nameIdx],
          country: cols[countryIdx]
        };
      }
    }
    console.log('Airports cache loaded:', Object.keys(airportsCache).length);
  } catch (e) {
    console.error('Failed to load airports', e);
  }
  return airportsCache;
}

async function lookupICAO(icao) {
  await loadAirportsCache();
  if (airportsCache && airportsCache[icao]) {
    return airportsCache[icao];
  }
  try {
    const res = await fetch(`https://rotatepilot.com/api/v1/airport/${icao}`);
    if (!res.ok) return null;
    const data = await res.json();
    return {
      lat: data.coordinates?.lat,
      lon: data.coordinates?.lon,
      country: data.country,
      name: data.name
    };
  } catch { return null; }
}

async function load() {
  // Show loading overlay immediately
  const overlay = document.createElement('div');
  overlay.id = 'db-loading';
  overlay.style.cssText = 'position:fixed;inset:0;background:#0f172a;color:#e2e8f0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:9999;font-family:system-ui';
  overlay.innerHTML = '<div style="font-size:1.2rem;margin-bottom:8px">CondorOPS</div><div style="font-size:0.95rem">Sincronizando...</div>';
  document.body.appendChild(overlay);

  try {
    const [b,a,p,m,pr,e] = await Promise.all([
      supabase.from('bases').select('*'),
      supabase.from('aircraft').select('*'),
      supabase.from('pilots').select('*'),
      supabase.from('missions').select('*'),
      supabase.from('pireps').select('*'),
      supabase.from('events').select('*')
    ]);

    // Supabase OK - use it exclusively
    state.bases = b.data || [];
    state.aircraft = a.data || [];
    state.pilots = p.data || [];
    state.missions = m.data || [];
    state.pireps = pr.data || [];
    state.events = e.data || [];

    // Overwrite local cache with DB data (never the other way)
    safeSetItem(STORAGE_KEY, JSON.stringify(state));
    console.log('Loaded from Supabase:', state.bases.length, 'bases,', state.aircraft.length, 'aircraft');

    const total = state.bases.length + state.aircraft.length + state.pilots.length;
    console.log('Database loaded. Total records:', total);
    // NEVER auto-seed. Data is preserved.
  } catch(err) {
    console.error('Supabase load failed', err);
    overlay.innerHTML = '<div style="color:#f87171">Error al conectar con la base de datos</div><div style="margin-top:8px;font-size:0.85rem">Revisa la conexión e intenta de nuevo</div>';
    // Do NOT fall back to cache in a way that can overwrite later
    return;
  } finally {
    // Remove overlay only after load finishes
    overlay.remove();
  }
}

async function save() {
  safeSetItem(STORAGE_KEY, JSON.stringify(state));
  if (!canEdit('bases') && !canEdit('aircraft') && !canEdit('pilots')) return;
  try {
    if (state.bases.length) await supabase.from('bases').upsert(state.bases);
    if (state.aircraft.length) await supabase.from('aircraft').upsert(state.aircraft);
    if (state.pilots.length) await supabase.from('pilots').upsert(state.pilots);
    if (state.events.length) await supabase.from('events').upsert(state.events);
    if (state.pireps.length) await supabase.from('pireps').upsert(state.pireps);
    if (state.missions.length) await supabase.from('missions').upsert(state.missions);
    console.log('Saved to database');
  } catch(e) {
    console.error('Save failed', e);
  }
}

function confirmAndSave() {
  if (confirm('¿Guardar cambios en la base de datos?')) {
    save();
  }
}
window.confirmAndSave = confirmAndSave;

async function seedData() {
  state.bases = [
    {id:'LEMD',icao:'LEMD',name:'Madrid-Barajas',lat:40.4719,lon:-3.5626,country:'ES'},
    {id:'SAEZ',icao:'SAEZ',name:'Ezeiza',lat:-34.8222,lon:-58.5358,country:'AR'}
  ];
  state.aircraft = [{id:'A1',type:'F-16C',registration:'CND-001',base:'LEMD',hours:1240,status:'available',lat:40.4719,lon:-3.5626}];
  state.pilots = [{id:'P1',name:'Cap. García',callsign:'Viper',qualifications:['F-16C'],currency:'2026-06-15',rank:'Capitán'}];
  // seed disabled to protect data
}

function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function formatDate(d){return new Date(d).toLocaleDateString('es-ES')}
function getAircraftAtBase(icao){return state.aircraft.filter(a=>a.base===icao&&a.status==='available')}
function getBase(icao){return state.bases.find(b=>b.icao===icao)}

const content = document.getElementById('content');
const pageTitle = document.getElementById('page-title');

function render(page){
  document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active', b.dataset.page===page));
  const titles={dashboard:'Dashboard',bases:'Bases Aéreas',aircraft:'Aeronaves',pilots:'Pilotos',missions:'Plan de Vuelo',pireps:'PIREPs',briefing:'Briefing',calendar:'Calendario'};
  pageTitle.textContent = titles[page]||page;
  if(page==='dashboard') renderDashboard();
  if(page==='bases') renderBases();
  if(page==='aircraft') renderAircraft();
  if(page==='pilots') renderPilots();
  if(page==='missions') renderMissions();
  if(page==='pireps') renderPireps();
  if(page==='briefing') renderBriefing();
  if(page==='calendar') renderCalendar();
}

function renderDashboard(){
  content.innerHTML = `
    <div class="grid">
      <div class="stat"><div class="label">Bases</div><div class="value">${state.bases.length}</div></div>
      <div class="stat"><div class="label">Aeronaves</div><div class="value">${state.aircraft.length}</div></div>
      <div class="stat"><div class="label">Pilotos</div><div class="value">${state.pilots.length}</div></div>
    </div>
    <div class="card">
      <h2 style="margin:0 0 8px">Mapa de Situación</h2>
      <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <button class="btn btn-sm" id="toggle-airports" onclick="toggleLayer('airports')">Aeropuertos</button>
        <button class="btn btn-sm" id="toggle-bases" onclick="toggleLayer('bases')">Bases</button>
        <button class="btn btn-sm" id="toggle-aircraft" onclick="toggleLayer('aircraft')">Aviones</button>
      </div>
      <div id="map" style="height:520px"></div>
    </div>
  `;
  setTimeout(initMap, 50);
}

let mapInstance = null;

let layerVisibility = { airports: true, bases: true, aircraft: true };
let airportMarkers = [];
let baseMarkers = [];
let aircraftMarkers = [];

function toggleLayer(layer) {
  layerVisibility[layer] = !layerVisibility[layer];
  const btn = document.getElementById('toggle-' + layer);
  if (btn) btn.style.opacity = layerVisibility[layer] ? '1' : '0.5';
  if (layer === 'airports') airportMarkers.forEach(m => m.getElement().style.display = layerVisibility.airports ? '' : 'none');
  if (layer === 'bases') baseMarkers.forEach(m => m.getElement().style.display = layerVisibility.bases ? '' : 'none');
  if (layer === 'aircraft') aircraftMarkers.forEach(m => m.getElement().style.display = layerVisibility.aircraft ? '' : 'none');
}
window.toggleLayer = toggleLayer;

function initMap() {
  if (mapInstance) mapInstance.remove();
  mapInstance = new maplibregl.Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/liberty',
    center: [0, 20],
    zoom: 2
  });
  mapInstance.addControl(new maplibregl.NavigationControl());

  // Group aircraft by base (position)
  const groups = {};
  state.aircraft.forEach(a => {
    const base = getBase(a.base);
    if (!base || !base.lat) return;
    const key = a.base;
    if (!groups[key]) groups[key] = { lat: base.lat, lon: base.lon, count: 0, aircraft: [], base };
    groups[key].count++;
    groups[key].aircraft.push(a);
  });

  const coords = [];
  Object.values(groups).forEach(g => {
    if (g.count === 0) return;
    coords.push([g.lon, g.lat]);
    const el = document.createElement('div');
    el.style.cursor = 'pointer';
    // Better aircraft top-down symbol (fighter style)
    const svg = `<svg width="40" height="40" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <g fill="#1e40af" stroke="#ffffff" stroke-width="2">
        <path d="M60 8 L70 35 L95 42 L88 52 L110 62 L88 58 L78 85 L60 110 L42 85 L32 58 L10 62 L32 52 L25 42 L50 35 Z"/>
        <circle cx="60" cy="40" r="5" fill="#fff"/>
        <path d="M45 70 L75 70 L70 90 L50 90 Z" fill="#1e3a8a"/>
      </g>
    </svg>`;
    if (g.count > 1) {
      el.innerHTML = `<div style="position:relative">${svg}<div style="position:absolute;top:-6px;right:-6px;background:#dc2626;color:white;border-radius:50%;width:18px;height:18px;font-size:11px;font-weight:bold;display:flex;align-items:center;justify-content:center;border:1px solid white">${g.count}</div></div>`;
    } else {
      el.innerHTML = svg;
    }
    const popupHtml = `<b>${g.base.name}</b> (${g.base.icao})<br>Aeronaves: ${g.count}<br>` +
      g.aircraft.map(a => `${a.registration} (${a.type})`).join('<br>');
    const m = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat([g.lon, g.lat])
      .setPopup(new maplibregl.Popup().setHTML(popupHtml))
      .addTo(mapInstance);
    aircraftMarkers.push(m);
  });

  // Fit bounds to all aircraft
  if (coords.length > 0) {
    const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
    mapInstance.fitBounds(bounds, { padding: 80, maxZoom: 6, duration: 800 });
  }
  setTimeout(loadAirportsOnMap, 500);
}

async function loadAirportsOnMap() {
  await loadAirportsCache();
  if (!airportsCache || !mapInstance) return;
  airportMarkers.forEach(m => m.remove());
  airportMarkers = [];
  const bounds = mapInstance.getBounds();
  let count = 0;
  for (const [icao, apt] of Object.entries(airportsCache)) {
    if (count > 300) break;
    if (apt.lat >= bounds.getSouth() && apt.lat <= bounds.getNorth() &&
        apt.lon >= bounds.getWest() && apt.lon <= bounds.getEast()) {
      const el = document.createElement('div');
      el.innerHTML = `<div style="background:#0ea5e9;color:white;padding:2px 5px;border-radius:3px;font-size:9px;font-weight:bold;border:1px solid #fff;box-shadow:0 1px 2px rgba(0,0,0,.4)" title="${icao}">${icao}</div>`;
      const m = new maplibregl.Marker({ element: el })
        .setLngLat([apt.lon, apt.lat])
        .setPopup(new maplibregl.Popup().setHTML(`<b>${icao}</b><br>${apt.name}<br>${apt.country}`))
        .addTo(mapInstance);
      airportMarkers.push(m);
      count++;
    }
  }
}
window.loadAirportsOnMap = loadAirportsOnMap;

function renderBases(){
  const admin = canEdit('bases');
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Bases Aéreas</h2>
      ${admin ? '<button class="btn" onclick="openBaseModal()">+ Nueva Base</button>' : ''}
    </div>
    <div class="card">
      <table>
        <thead><tr><th>ICAO</th><th>Nombre</th><th>País</th><th>Aeronaves</th>${admin?'<th></th>':''}</tr></thead>
        <tbody>
          ${state.bases.map(b=>{
            const flag = countryFlag(b.country);
            return `<tr>
              <td><strong>${b.icao}</strong></td>
              <td>${flag} ${b.name}</td>
              <td>${flag} ${b.country||'-'}</td>
              <td>${getAircraftAtBase(b.icao).length}</td>
              ${admin ? `<td><button class="btn btn-sm" onclick="openBaseModal('${b.id}')">Editar</button> <button class="btn btn-sm btn-danger" onclick="deleteBase('${b.id}')">Borrar</button></td>` : ''}
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function openBaseModal(id=null){
  if(!canEdit('bases')) return alert('Sin permisos');
  const b = id ? state.bases.find(x=>x.id===id) : null;
  document.getElementById('modal-content').innerHTML = `
    <h2>${b?'Editar':'Nueva'} Base</h2>
    <input id="b-icao" placeholder="Código ICAO (4 letras)" value="${b?.icao||''}" maxlength="4" style="text-transform:uppercase" oninput="lookupBaseICAO()">
    <input id="b-name" placeholder="Nombre de la base (manual)" value="${b?.name||''}">
    <div id="icao-status" style="font-size:0.85rem;color:var(--text-muted);min-height:20px;margin-bottom:8px"></div>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="saveBase('${id||''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>`;
  document.getElementById('modal').classList.add('active');
}

let pendingICAO = null;
async function lookupBaseICAO() {
  const icao = document.getElementById('b-icao').value.toUpperCase().trim();
  const status = document.getElementById('icao-status');
  if (icao.length !== 4) { status.textContent = ''; pendingICAO = null; return; }
  status.textContent = 'Buscando en OurAirports...';
  const data = await lookupICAO(icao);
  if (data && data.lat) {
    pendingICAO = { icao, ...data };
    const flag = countryFlag(data.country);
    status.innerHTML = `${flag} ${data.name || icao} — ${data.country || ''} (${data.lat.toFixed(3)}, ${data.lon.toFixed(3)})`;
    const nameInput = document.getElementById('b-name');
    if (!nameInput.value) nameInput.value = data.name || icao;
  } else {
    pendingICAO = null;
    status.textContent = 'No encontrado. Verifica el código ICAO.';
  }
}
window.lookupBaseICAO = lookupBaseICAO;

function saveBase(id){
  if(!canEdit('bases')) return;
  const icao = document.getElementById('b-icao').value.toUpperCase().trim();
  const name = document.getElementById('b-name').value.trim();
  if (!icao || icao.length !== 4 || !name) return alert('ICAO (4 letras) y nombre son obligatorios');
  if (!pendingICAO && !id) return alert('Espera a que se localice el aeropuerto');

  const lat = pendingICAO?.lat || (id ? state.bases.find(x=>x.id===id)?.lat : null);
  const lon = pendingICAO?.lon || (id ? state.bases.find(x=>x.id===id)?.lon : null);
  const country = pendingICAO?.country || (id ? state.bases.find(x=>x.id===id)?.country : '');

  if (isNaN(lat) || isNaN(lon)) return alert('No se pudo obtener la ubicación');

  if (id) {
    const b = state.bases.find(x=>x.id===id);
    Object.assign(b, { icao, name, country, lat, lon });
  } else {
    state.bases.push({ id: uid(), icao, name, country, lat, lon });
  }
  confirmAndSave(); closeModal(); render('bases');
}
function deleteBase(id){
  if(!canEdit('bases')) return;
  if(!confirm('Borrar esta base?')) return;
  state.bases=state.bases.filter(b=>b.id!==id);
  confirmAndSave(); render('bases');
}

function renderAircraft(){
  const admin = canEdit('aircraft');
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Flota</h2>
      ${admin ? '<button class="btn" onclick="openAircraftModal()">+ Nueva Aeronave</button>' : ''}
    </div>
    <div class="card">
      <table>
        <thead><tr><th>Matrícula</th><th>Tipo</th><th>Base</th><th>Horas</th><th>Estado</th>${admin?'<th></th>':''}</tr></thead>
        <tbody>
          ${state.aircraft.map(a=>`
            <tr>
              <td><strong>${a.registration}</strong></td>
              <td>${a.type}</td>
              <td>${a.base}</td>
              <td>${a.hours}</td>
              <td><span class="badge ${a.status==='available'?'badge-green':'badge-yellow'}">${a.status}</span></td>
              ${admin ? `<td><button class="btn btn-sm" onclick="openAircraftModal('${a.id}')">Editar</button> <button class="btn btn-sm btn-danger" onclick="deleteAircraft('${a.id}')">Borrar</button></td>` : ''}
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}
function openAircraftModal(id=null){
  if(!canEdit('aircraft')) return alert('Sin permisos');
  const a = id ? state.aircraft.find(x=>x.id===id) : null;
  document.getElementById('modal-content').innerHTML = `
    <h2>${a?'Editar':'Nueva'} Aeronave</h2>
    <input id="a-reg" placeholder="Matrícula" value="${a?.registration||''}">
    <input id="a-type" placeholder="Tipo" value="${a?.type||''}">
    <select id="a-base">${state.bases.map(b=>`<option value="${b.icao}" ${a?.base===b.icao?'selected':''}>${b.icao} - ${b.name}</option>`).join('')}</select>
    <input id="a-hours" type="number" step="0.1" placeholder="Horas" value="${a?.hours||0}">
    <select id="a-status">
      <option value="available" ${a?.status==='available'?'selected':''}>Disponible</option>
      <option value="maintenance" ${a?.status==='maintenance'?'selected':''}>Mantenimiento</option>
    </select>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="saveAircraft('${id||''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>`;
  document.getElementById('modal').classList.add('active');
}
function saveAircraft(id){
  if(!canEdit('aircraft')) return;
  const registration=document.getElementById('a-reg').value.trim();
  const type=document.getElementById('a-type').value.trim();
  const base=document.getElementById('a-base').value;
  const hours=parseFloat(document.getElementById('a-hours').value)||0;
  const status=document.getElementById('a-status').value;
  if(!registration||!type) return alert('Datos incompletos');
  const baseObj=getBase(base);
  if(id){
    const a=state.aircraft.find(x=>x.id===id);
    Object.assign(a,{registration,type,base,hours,status,lat:baseObj?.lat,lon:baseObj?.lon});
  } else {
    state.aircraft.push({id:uid(),registration,type,base,hours,status,lat:baseObj?.lat||0,lon:baseObj?.lon||0});
  }
  confirmAndSave(); closeModal(); render('aircraft');
}
function deleteAircraft(id){
  if(!canEdit('aircraft')) return;
  if(!confirm('Borrar esta aeronave?')) return;
  state.aircraft=state.aircraft.filter(a=>a.id!==id);
  confirmAndSave(); render('aircraft');
}

function renderPilots(){
  const admin = canEdit('pilots');
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Pilotos</h2>
      ${admin ? '<button class="btn" onclick="openPilotModal()">+ Nuevo Piloto</button>' : ''}
    </div>
    <div class="card">
      <table>
        <thead><tr><th>Nombre</th><th>Callsign</th><th>Rango</th><th>Habilitaciones</th>${admin?'<th></th>':''}</tr></thead>
        <tbody>
          ${state.pilots.map(p=>`
            <tr>
              <td>${p.name}</td>
              <td><strong>${p.callsign}</strong></td>
              <td>${p.rank}</td>
              <td>${(p.qualifications||[]).join(', ')}</td>
              ${admin ? `<td><button class="btn btn-sm" onclick="openPilotModal('${p.id}')">Editar</button> <button class="btn btn-sm btn-danger" onclick="deletePilot('${p.id}')">Borrar</button></td>` : ''}
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}
function openPilotModal(id=null){
  if(!canEdit('pilots')) return alert('Sin permisos');
  const p = id ? state.pilots.find(x=>x.id===id) : null;
  document.getElementById('modal-content').innerHTML = `
    <h2>${p?'Editar':'Nuevo'} Piloto</h2>
    <input id="p-name" placeholder="Nombre" value="${p?.name||''}">
    <input id="p-callsign" placeholder="Callsign" value="${p?.callsign||''}">
    <input id="p-rank" placeholder="Rango" value="${p?.rank||''}">
    <input id="p-quals" placeholder="Habilitaciones (coma)" value="${(p?.qualifications||[]).join(', ')}">
    <input id="p-currency" type="date" value="${p?.currency||''}">
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="savePilot('${id||''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>`;
  document.getElementById('modal').classList.add('active');
}
function savePilot(id){
  if(!canEdit('pilots')) return;
  const name=document.getElementById('p-name').value.trim();
  const callsign=document.getElementById('p-callsign').value.trim();
  const rank=document.getElementById('p-rank').value.trim();
  const qualifications=document.getElementById('p-quals').value.split(',').map(s=>s.trim()).filter(Boolean);
  const currency=document.getElementById('p-currency').value;
  if(!name||!callsign) return alert('Datos incompletos');
  if(id){
    const p=state.pilots.find(x=>x.id===id);
    Object.assign(p,{name,callsign,rank,qualifications,currency});
  } else {
    state.pilots.push({id:uid(),name,callsign,rank,qualifications,currency});
  }
  confirmAndSave(); closeModal(); render('pilots');
}
function deletePilot(id){
  if(!canEdit('pilots')) return;
  if(!confirm('Borrar este piloto?')) return;
  state.pilots=state.pilots.filter(p=>p.id!==id);
  confirmAndSave(); render('pilots');
}

function renderMissions(){
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Plan de Vuelo</h2>
      <button class="btn" onclick="openFlightPlanModal()">+ Nuevo Plan de Vuelo</button>
    </div>
    <div class="card">
      ${state.missions.length === 0 ? '<p>No hay planes de vuelo. Crea uno nuevo y sube un .ini de Falcon BMS.</p>' : `
        <table>
          <thead><tr><th>Título</th><th>Fecha (Z)</th><th>Sim</th><th>Callsign</th><th>Avión</th><th>Dep→Arr</th><th></th></tr></thead>
          <tbody>
            ${state.missions.map(m => `
              <tr>
                <td><strong>${m.title||'Sin título'}</strong></td>
                <td>${m.datetime||'-'}</td>
                <td>${m.simulator||'-'}</td>
                <td>${m.callsign||'-'}</td>
                <td>${m.actype||'-'} (${m.count||'-'})</td>
                <td>${m.dep||'-'} → ${m.arr||'-'}</td>
                <td><button class="btn btn-sm" onclick="viewFlightPlan('${m.id}')">Ver</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `}
    </div>
  `;
}

function openFlightPlanModal() {
  document.getElementById('modal-content').innerHTML = `
    <h2>Nuevo Plan de Vuelo</h2>
    <input id="fp-title" placeholder="Título de la misión">
    <input id="fp-datetime" type="datetime-local">
    <select id="fp-sim">
      <option value="">Simulador</option>
      <option value="DCS">DCS</option>
      <option value="Falcon BMS">Falcon BMS</option>
      <option value="MSFS 2020">MSFS 2020</option>
      <option value="MSFS 2024">MSFS 2024</option>
    </select>
    <input id="fp-theater" placeholder="Teatro">
    <input id="fp-actype" placeholder="Tipo de avión">
    <input id="fp-count" type="number" min="1" value="2" placeholder="Cantidad de aviones">
    <input id="fp-callsign" placeholder="Callsign">
    <input id="fp-role" placeholder="Tipo de rol (CAP, SEAD, etc.)">
    <div class="form-row">
      <input id="fp-dep" placeholder="Salida (ICAO)" maxlength="4" style="text-transform:uppercase">
      <input id="fp-arr" placeholder="Regreso (ICAO)" maxlength="4" style="text-transform:uppercase">
    </div>
    <p style="margin:12px 0 4px;font-size:0.9rem"><strong>Opcional: sube .ini de Falcon BMS</strong></p>
    <input id="fp-file" type="file" accept=".ini,.txt" style="margin-bottom:12px">
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="createFlightPlan()">Crear Plan</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>
  `;
  document.getElementById('modal').classList.add('active');
}
window.openFlightPlanModal = openFlightPlanModal;

function createFlightPlan() {
  const title = document.getElementById('fp-title').value.trim() || 'Plan sin título';
  const datetime = document.getElementById('fp-datetime').value;
  const simulator = document.getElementById('fp-sim').value;
  const theater = document.getElementById('fp-theater').value.trim();
  const actype = document.getElementById('fp-actype').value.trim();
  const count = parseInt(document.getElementById('fp-count').value) || 2;
  const callsign = document.getElementById('fp-callsign').value.trim() || 'Viper';
  const role = document.getElementById('fp-role').value.trim();
  const dep = document.getElementById('fp-dep').value.toUpperCase();
  const arr = document.getElementById('fp-arr').value.toUpperCase();
  const fileInput = document.getElementById('fp-file');
  const plan = { id: uid(), title, datetime, simulator, theater, actype, count, callsign, role, dep, arr, formations: [], rawIni: '' };

  const finish = () => {
    if (!plan.formations.length) {
      plan.formations = [
        { id: uid(), callsign: callsign, type: actype || 'F-16C', positions: [
          { seat: 1, pilot: '', aircraft: '' },
          { seat: 2, pilot: '', aircraft: '' }
        ]}
      ];
    }
    state.missions.push(plan);
    confirmAndSave();
    closeModal();
    render('missions');
  };

  if (fileInput.files && fileInput.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      plan.rawIni = e.target.result;
      const lines = plan.rawIni.split('\n');
      let section = '';
      const steerpoints = [];
      for (const line of lines) {
        const t = line.trim();
        if (t.startsWith('[') && t.endsWith(']')) {
          section = t;
          continue;
        }
        if (section === '[MISSION]' && t.startsWith('title=')) {
          plan.title = t.split('=')[1].trim() || plan.title;
        }
        if (section === '[STPT]' && t.startsWith('target_') && !t.includes('0.000000, 0.000000')) {
          const parts = t.split('=')[1].split(',').map(s => s.trim());
          if (parts.length >= 4 && parseFloat(parts[0]) !== 0) {
            steerpoints.push({
              x: parseFloat(parts[0]),
              y: parseFloat(parts[1]),
              z: parseFloat(parts[2]),
              action: parts[3]
            });
          }
        }
      }
      plan.steerpoints = steerpoints;
      plan.notes = `Steerpoints detectados: ${steerpoints.length}`;
      finish();
    };
    reader.readAsText(fileInput.files[0]);
  } else {
    finish();
  }
}
window.createFlightPlan = createFlightPlan;

function viewFlightPlan(id) {
  const plan = state.missions.find(m => m.id === id);
  if (!plan) return;
  const acOptions = state.aircraft.map(a => `<option value="${a.registration}">${a.registration} - ${a.type}</option>`).join('');
  const pilotOptions = state.pilots.map(p => `<option value="${p.callsign}">${p.callsign} (${p.name})</option>`).join('');

  let html = `<h2>${plan.title}</h2>
    <p>Fecha/Hora: ${plan.datetime || 'No definida'} Z</p>
    <p>Sim: ${plan.simulator||'-'} | Teatro: ${plan.theater||'-'} | Rol: ${plan.role||'-'}</p>
    <p>Avión: ${plan.actype||'-'} (${plan.count||'-'}) | Callsign: ${plan.callsign||'-'}</p>
    <p>${plan.dep||'-'} → ${plan.arr||'-'}</p>
    <button class="btn btn-sm" onclick="editPlanDatetime('${plan.id}')">Editar fecha/hora</button>
    ${plan.notes ? `<p style="color:var(--accent)">${plan.notes}</p>` : ''}
    ${plan.steerpoints && plan.steerpoints.length ? `
      <details style="margin:8px 0">
        <summary>Steerpoints del .ini (${plan.steerpoints.length})</summary>
        <ul style="font-size:0.85rem">
          ${plan.steerpoints.map((s,i) => `<li>STPT ${i+1}: X=${s.x.toFixed(0)} Y=${s.y.toFixed(0)} Z=${s.z}</li>`).join('')}
        </ul>
      </details>
    ` : ''}
    <hr>
    <h3>Formaciones</h3>`;

  plan.formations.forEach((f, fi) => {
    html += `<div class="card" style="margin-bottom:12px">
      <strong>${f.callsign}</strong> (${f.type})
      <table style="margin-top:8px;width:100%">
        <tr><th>Asiento</th><th>Piloto</th><th>Aeronave</th></tr>`;
    f.positions.forEach((pos, pi) => {
      html += `<tr>
        <td>${pos.seat}</td>
        <td>
          <select onchange="assignPilot('${plan.id}',${fi},${pi},this.value)">
            <option value="">-</option>
            ${pilotOptions}
          </select>
        </td>
        <td>
          <select onchange="assignAircraft('${plan.id}',${fi},${pi},this.value)">
            <option value="">-</option>
            ${acOptions}
          </select>
        </td>
      </tr>`;
    });
    html += `</table></div>`;
  });

  html += `<div style="margin-top:12px">
    <button class="btn" onclick="closeModal()">Cerrar</button>
  </div>`;

  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal').classList.add('active');
}
window.viewFlightPlan = viewFlightPlan;

function assignPilot(planId, formIdx, posIdx, value) {
  const plan = state.missions.find(m => m.id === planId);
  if (plan && plan.formations[formIdx]) {
    plan.formations[formIdx].positions[posIdx].pilot = value;
    confirmAndSave();
  }
}
window.assignPilot = assignPilot;

function assignAircraft(planId, formIdx, posIdx, value) {
  const plan = state.missions.find(m => m.id === planId);
  if (plan && plan.formations[formIdx]) {
    plan.formations[formIdx].positions[posIdx].aircraft = value;
    confirmAndSave();
  }
}
window.assignAircraft = assignAircraft;

function editPlanDatetime(planId) {
  const plan = state.missions.find(m => m.id === planId);
  if (!plan) return;
  const newDt = prompt('Nueva fecha/hora (YYYY-MM-DDTHH:MM):', plan.datetime || '');
  if (newDt !== null) {
    plan.datetime = newDt;
    confirmAndSave();
    viewFlightPlan(planId);
  }
}
window.editPlanDatetime = editPlanDatetime;

function renderPireps(){
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">PIREPs</h2>
      <button class="btn" onclick="openPirepModal()">+ Nuevo PIREP</button>
    </div>
    <div class="card">
      ${state.pireps.length === 0 ? '<p>No hay PIREPs registrados</p>' : `
        <table>
          <thead><tr><th>MSN ID</th><th>Fecha</th><th>Piloto</th><th>Sim</th><th>Avión</th><th>Dep</th><th>Arr</th><th>Horas</th><th>Noct</th><th></th></tr></thead>
          <tbody>
            ${state.pireps.map(p => `
              <tr>
                <td><strong>${p.msnId||'-'}</strong></td>
                <td>${p.date||'-'}</td>
                <td>${p.pilot||'-'}</td>
                <td>${p.simulator||'-'}</td>
                <td>${p.aircraft||'-'}</td>
                <td>${p.dep||'-'}</td>
                <td>${p.arr||'-'}</td>
                <td>${p.hours||'-'}</td>
                <td>${p.nightHours||'-'}</td>
                <td><button class="btn btn-sm" onclick="viewPirep('${p.id}')">Ver</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `}
    </div>
  `;
}

function openPirepModal() {
  const acOptions = state.aircraft.map(a => `<option value="${a.registration}|${a.type}">${a.registration} - ${a.type}</option>`).join('');
  document.getElementById('modal-content').innerHTML = `
    <h2>Nuevo PIREP</h2>
    <input id="p-msn" placeholder="MSN ID">
    <input id="p-date" type="date">
    <select id="p-sim">
      <option value="">Simulador</option>
      <option value="DCS">DCS</option>
      <option value="Falcon BMS">Falcon BMS</option>
      <option value="MSFS 2020">MSFS 2020</option>
      <option value="MSFS 2024">MSFS 2024</option>
    </select>
    <select id="p-ac">
      <option value="">Seleccionar aeronave</option>
      ${acOptions}
      <option value="manual">Otro (manual)</option>
    </select>
    <div id="manual-ac" style="display:none">
      <input id="p-reg" placeholder="Matrícula">
      <input id="p-type" placeholder="Tipo">
    </div>
    <div class="form-row">
      <input id="p-dep" placeholder="Dep (ICAO)" maxlength="4" style="text-transform:uppercase">
      <input id="p-arr" placeholder="Arr (ICAO)" maxlength="4" style="text-transform:uppercase">
    </div>
    <div class="form-row">
      <input id="p-hours" placeholder="Horas (HH:MM)">
      <input id="p-night" placeholder="Nocturnas (HH:MM)">
    </div>
    <div style="margin:8px 0">
      <label><input type="checkbox" id="p-nvg"> NVG</label>
      <label style="margin-left:12px"><input type="checkbox" id="p-ils"> ILS</label>
      <label style="margin-left:12px"><input type="checkbox" id="p-tcn"> TCN</label>
      <label style="margin-left:12px"><input type="checkbox" id="p-rol"> ROL</label>
    </div>
    <select id="p-rol-type">
      <option value="">Tipo ROL</option>
      <option value="1">1</option>
      <option value="2">2</option>
      <option value="3">3</option>
      <option value="4">4</option>
      <option value="solo">Solo</option>
    </select>
    <textarea id="p-notes" placeholder="Notas" rows="3" style="width:100%;margin-top:8px"></textarea>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="savePirep()">Guardar PIREP</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>
  `;
  document.getElementById('p-ac').addEventListener('change', function(){
    document.getElementById('manual-ac').style.display = this.value === 'manual' ? 'block' : 'none';
  });
  document.getElementById('modal').classList.add('active');
}
window.openPirepModal = openPirepModal;

function savePirep() {
  const msnId = document.getElementById('p-msn').value.trim();
  const date = document.getElementById('p-date').value;
  const simulator = document.getElementById('p-sim').value;
  const acSel = document.getElementById('p-ac').value;
  let aircraft = acSel;
  if (acSel === 'manual') {
    aircraft = (document.getElementById('p-reg').value + ' - ' + document.getElementById('p-type').value).trim();
  }
  const dep = document.getElementById('p-dep').value.toUpperCase();
  const arr = document.getElementById('p-arr').value.toUpperCase();
  const hours = document.getElementById('p-hours').value;
  const nightHours = document.getElementById('p-night').value;
  const nvg = document.getElementById('p-nvg').checked;
  const ils = document.getElementById('p-ils').checked;
  const tcn = document.getElementById('p-tcn').checked;
  const rol = document.getElementById('p-rol').checked;
  const rolType = document.getElementById('p-rol-type').value;
  const notes = document.getElementById('p-notes').value;
  if (!msnId || !date) return alert('MSN ID y fecha son obligatorios');
  state.pireps.push({
    id: uid(), msnId, date, pilot: currentUser?.username || 'piloto',
    simulator, aircraft, dep, arr, hours, nightHours,
    nvg, ils, tcn, rol, rolType, notes
  });
  confirmAndSave();
  closeModal();
  render('pireps');
}
window.savePirep = savePirep;

function viewPirep(id) {
  const p = state.pireps.find(x => x.id === id);
  if (!p) return;
  alert(`MSN: ${p.msnId}\nFecha: ${p.date}\nPiloto: ${p.pilot}\nSim: ${p.simulator}\nAvión: ${p.aircraft}\n${p.dep} → ${p.arr}\nHoras: ${p.hours} (Noct: ${p.nightHours})\nNVG:${p.nvg?'Sí':'No'} ILS:${p.ils?'Sí':'No'} TCN:${p.tcn?'Sí':'No'} ROL:${p.rol?p.rolType:'No'}\n\nNotas:\n${p.notes||'-'}`);
}
window.viewPirep = viewPirep;

function renderBriefing(){ content.innerHTML = '<div class="card"><p>Briefing / Kneeboard</p></div>'; }

function renderCalendar(){
  const isAdmin = canEdit('pilots');
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:16px">
      <h2 style="margin:0">Calendario de Eventos</h2>
      <button class="btn" onclick="openEventModal()">+ Nuevo Evento</button>
    </div>
    <div class="card" style="margin-bottom:16px">
      <h3 style="margin-top:0">Próximos eventos</h3>
      ${state.events.length === 0 ? '<p>No hay eventos</p>' : `
        <table>
          <thead><tr><th>Título</th><th>Inicio (Z)</th><th>Fin (Z)</th><th>Simulador</th><th>Teatro</th><th>Puestos</th>${isAdmin?'<th></th>':''}</tr></thead>
          <tbody>
            ${state.events.map(e => `
              <tr>
                <td><strong>${e.title}</strong></td>
                <td>${e.start ? e.start.replace('T',' ') + ' Z' : '-'}</td>
                <td>${e.end ? e.end.replace('T',' ') + ' Z' : '-'}</td>
                <td>${e.simulator||'-'}</td>
                <td>${e.theater||'-'}</td>
                <td>${e.slots||'-'}</td>
                ${isAdmin ? `<td><button class="btn btn-sm" onclick="openEventModal('${e.id}')">Editar</button> <button class="btn btn-sm btn-danger" onclick="deleteEvent('${e.id}')">Borrar</button></td>` : ''}
              </tr>
            `).join('')}
          </tbody>
        </table>
      `}
    </div>
    <div class="card"><div id="calendar"></div></div>
  `;
  setTimeout(initCalendar, 50);
}

function initCalendar() {
  const el = document.getElementById('calendar');
  if (!el || !window.FullCalendar) return;
  const calendar = new FullCalendar.Calendar(el, {
    initialView: 'dayGridMonth',
    locale: 'es',
    timeZone: 'UTC',
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek' },
    events: state.events.map(e => ({
      id: e.id,
      title: e.title,
      start: e.start,
      end: e.end,
      extendedProps: e
    })),
    eventClick: function(info) {
      const e = info.event.extendedProps;
      alert(`${e.title}\nSimulador: ${e.simulator||'-'}\nTeatro: ${e.theater||'-'}\nPuestos: ${e.slots||'-'}\nInicio: ${e.start} Z\nFin: ${e.end} Z`);
    }
  });
  calendar.render();
}

function openEventModal(id=null) {
  const e = id ? state.events.find(x => x.id === id) : null;
  document.getElementById('modal-content').innerHTML = `
    <h2>${e ? 'Editar' : 'Nuevo'} Evento (horas Zulu)</h2>
    <input id="e-title" placeholder="Título del evento" value="${e?.title||''}">
    <input id="e-start" type="datetime-local" value="${e?.start||''}">
    <input id="e-end" type="datetime-local" value="${e?.end||''}">
    <select id="e-sim">
      <option value="">Simulador</option>
      <option value="DCS" ${e?.simulator==='DCS'?'selected':''}>DCS</option>
      <option value="Falcon BMS" ${e?.simulator==='Falcon BMS'?'selected':''}>Falcon BMS</option>
      <option value="MSFS 2020" ${e?.simulator==='MSFS 2020'?'selected':''}>MSFS 2020</option>
      <option value="MSFS 2024" ${e?.simulator==='MSFS 2024'?'selected':''}>MSFS 2024</option>
    </select>
    <input id="e-theater" placeholder="Teatro" value="${e?.theater||''}">
    <input id="e-slots" type="number" placeholder="Puestos disponibles" min="1" value="${e?.slots||''}">
    <div style="display:flex;gap:8px;margin-top:12px">
      <button class="btn" onclick="saveEvent('${id||''}')">Guardar</button>
      <button class="btn btn-outline" onclick="closeModal()">Cancelar</button>
    </div>
  `;
  document.getElementById('modal').classList.add('active');
}
window.openEventModal = openEventModal;

function saveEvent(id='') {
  const title = document.getElementById('e-title').value.trim();
  const start = document.getElementById('e-start').value;
  const end = document.getElementById('e-end').value;
  const simulator = document.getElementById('e-sim').value;
  const theater = document.getElementById('e-theater').value.trim();
  const slots = parseInt(document.getElementById('e-slots').value) || 0;
  if (!title || !start) return alert('Título y fecha de inicio son obligatorios');
  if (id) {
    const ev = state.events.find(x => x.id === id);
    if (ev) Object.assign(ev, { title, start, end: end || start, simulator, theater, slots });
  } else {
    state.events.push({ id: uid(), title, start, end: end || start, simulator, theater, slots });
  }
  confirmAndSave();
  closeModal();
  render('calendar');
}
window.saveEvent = saveEvent;

function deleteEvent(id) {
  if (!canEdit('pilots')) return alert('Solo admin puede borrar eventos');
  if (!confirm('Borrar este evento?')) return;
  state.events = state.events.filter(e => e.id !== id);
  confirmAndSave();
  render('calendar');
}
window.deleteEvent = deleteEvent;

function closeModal(){ document.getElementById('modal').classList.remove('active'); pendingICAO = null; }
document.getElementById('modal').addEventListener('click', e=>{ if(e.target.id==='modal') closeModal(); });

document.querySelectorAll('.nav button').forEach(btn=>{
  btn.addEventListener('click',()=>render(btn.dataset.page));
});

(async()=>{ await load(); render('dashboard'); })();
