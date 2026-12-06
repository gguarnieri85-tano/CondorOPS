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

## Uso rápido
1. Abre `index.html` en el navegador.
2. Para la posición de tu avión en BMS:
   - Ajusta la ruta `ACMI_FOLDER` en `bms_acmi_reader.py` si es necesario.
   - Ejecuta: `python bms_acmi_reader.py`
   - El mapa de CondorOPS mostrará automáticamente tu avión.

## Requisitos
- Navegador moderno
- Python 3 (solo para el lector ACMI, sin dependencias externas)
