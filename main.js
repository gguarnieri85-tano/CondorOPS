// CondorOPS - Main logic
const STORAGE_KEY = 'condorops_data_v1';
let memoryStorage = null;
function isLocalStorageAvailable() {
  try { localStorage.setItem('t','t'); localStorage.removeItem('t'); return true; } catch(e) { return false; }
}
const useLocalStorage = isLocalStorageAvailable();
function safeGetItem(k) { if(!useLocalStorage) return memoryStorage; try{return localStorage.getItem(k)}catch{return memoryStorage} }
function safeSetItem(k,v) { memoryStorage=v; if(!useLocalStorage) return; try{localStorage.setItem(k,v)}catch{} }

let state = { bases:[], aircraft:[], pilots:[], missions:[], pireps:[], events:[] };

async function load() {
  try {
    const [b,a,p,m,pr,e] = await Promise.all([
      supabase.from('bases').select('*'),
      supabase.from('aircraft').select('*'),
      supabase.from('pilots').select('*'),
      supabase.from('missions').select('*'),
      supabase.from('pireps').select('*'),
      supabase.from('events').select('*')
    ]);
    state.bases = b.data||[]; state.aircraft=a.data||[]; state.pilots=p.data||[];
    state.missions=m.data||[]; state.pireps=pr.data||[]; state.events=e.data||[];
    if(state.bases.length===0) await seedData();
  } catch(err) {
    console.error(err);
    const raw = safeGetItem(STORAGE_KEY);
    if(raw) try{state=JSON.parse(raw)}catch{}
    if(!state.bases.length) seedData();
  }
}
async function save() {
  safeSetItem(STORAGE_KEY, JSON.stringify(state));
  try {
    if(state.bases.length) await supabase.from('bases').upsert(state.bases);
    if(state.aircraft.length) await supabase.from('aircraft').upsert(state.aircraft);
    if(state.pilots.length) await supabase.from('pilots').upsert(state.pilots);
    if(state.missions.length) await supabase.from('missions').upsert(state.missions);
    if(state.pireps.length) await supabase.from('pireps').upsert(state.pireps);
    if(state.events.length) await supabase.from('events').upsert(state.events);
  } catch(e){ console.error(e); }
}
async function seedData() {
  state.bases = [
    {id:'LEMD',icao:'LEMD',name:'Madrid-Barajas',lat:40.4719,lon:-3.5626,country:'España'},
    {id:'LEZL',icao:'LEZL',name:'Sevilla',lat:37.4180,lon:-5.8931,country:'España'},
    {id:'LETO',icao:'LETO',name:'Madrid-Torrejón',lat:40.4967,lon:-3.4459,country:'España'}
  ];
  state.aircraft = [
    {id:'A1',type:'F-16C',registration:'CND-001',base:'LETO',hours:1240,status:'available',lat:40.4967,lon:-3.4459}
  ];
  state.pilots = [{id:'P1',name:'Cap. García',callsign:'Viper',qualifications:['F-16C'],currency:'2026-06-15',rank:'Capitán'}];
  state.events = [{id:'E1',title:'Ejercicio',date:'2026-12-15',type:'ejercicio'}];
  await save();
}

function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function formatDate(d){return new Date(d).toLocaleDateString('es-ES')}
function getAircraftAtBase(icao){return state.aircraft.filter(a=>a.base===icao&&a.status==='available')}
function getBase(icao){return state.bases.find(b=>b.icao===icao)}

const content = document.getElementById('content');
const pageTitle = document.getElementById('page-title');

function render(page){
  document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active', b.dataset.page===page));
  const titles={dashboard:'Dashboard',bases:'Bases',aircraft:'Aeronaves',pilots:'Pilotos',missions:'Misiones',pireps:'PIREPs',briefing:'Briefing',calendar:'Calendario'};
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
    <div class="card"><h2>Mapa</h2><div id="map" style="height:480px"></div></div>
  `;
  setTimeout(()=>{
    if(window.maplibregl){
      const map = new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/dark',center:[-3.7,40.4],zoom:5});
      state.bases.forEach(b=>{
        new maplibregl.Marker().setLngLat([b.lon,b.lat]).setPopup(new maplibregl.Popup().setHTML(b.name)).addTo(map);
      });
    }
  },100);
}

function renderBases(){
  content.innerHTML = `<div class="card"><table><thead><tr><th>ICAO</th><th>Nombre</th><th>Aeronaves</th></tr></thead><tbody>
    ${state.bases.map(b=>`<tr><td>${b.icao}</td><td>${b.name}</td><td>${getAircraftAtBase(b.icao).length}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function renderAircraft(){
  content.innerHTML = `<div class="card"><table><thead><tr><th>Matrícula</th><th>Tipo</th><th>Base</th><th>Horas</th></tr></thead><tbody>
    ${state.aircraft.map(a=>`<tr><td>${a.registration}</td><td>${a.type}</td><td>${a.base}</td><td>${a.hours}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function renderPilots(){
  content.innerHTML = `<div class="card"><table><thead><tr><th>Nombre</th><th>Callsign</th><th>Rango</th></tr></thead><tbody>
    ${state.pilots.map(p=>`<tr><td>${p.name}</td><td>${p.callsign}</td><td>${p.rank}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function renderMissions(){ content.innerHTML = '<div class="card"><p>Generador de misiones (próximamente)</p></div>'; }
function renderPireps(){ content.innerHTML = '<div class="card"><p>PIREPs (próximamente)</p></div>'; }
function renderBriefing(){ content.innerHTML = '<div class="card"><p>Briefing / Kneeboard (requiere servidor local)</p></div>'; }
function renderCalendar(){ content.innerHTML = '<div class="card"><div id="calendar"></div></div>'; }

document.querySelectorAll('.nav button').forEach(btn=>{
  btn.addEventListener('click',()=>render(btn.dataset.page));
});

(async()=>{ await load(); render('dashboard'); })();
