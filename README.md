# CondorOPS

Centro de operaciones para fuerza aérea virtual (DCS, Falcon BMS, MSFS).

## Características
- Dashboard con mapa interactivo (MapLibre GL JS)
- Gestión de bases (códigos ICAO), flota, pilotos y habilitaciones
- Generación automática de misiones (adiestramiento de caza y transporte)
- Sistema de PIREPs con actualización de horas y posición de aeronaves
- Calendario de eventos
- Tráfico aéreo real vía OpenSky Network
- Telemetría en tiempo real desde Falcon BMS (lectura del archivo ACMI)
- **Briefing y Kneeboard** de la misión en curso (requiere `bms_briefing_server.py`)
- Persistencia segura (funciona aunque `localStorage` esté bloqueado)

## Uso rápido
1. Abre `index.html` en el navegador (o sírvelo con un servidor local).
2. Para la posición de tu avión en BMS:
   - Ajusta la ruta `ACMI_FOLDER` en `bms_acmi_reader.py` si es necesario.
   - Ejecuta: `python bms_acmi_reader.py`
3. Para el briefing y kneeboard:
   - Ajusta las rutas en `bms_briefing_server.py`.
   - Ejecuta: `python bms_briefing_server.py`
   - En BMS activa "Briefing output to file" y coloca las imágenes de kneeboard en la carpeta configurada.

## Requisitos
- Navegador moderno
- Python 3 (para los lectores de BMS, sin dependencias externas)

## Nota
El archivo `index.html` completo se actualiza localmente. Para la última versión con Briefing/Kneeboard y fix de localStorage, copia el `condorops.html` de los artefactos de la conversación y renómbralo a `index.html`.
