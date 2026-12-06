#!/usr/bin/env python3
"""
BMS ACMI Live Position Reader for CondorOPS
Lee el archivo ACMI más reciente de Falcon BMS y expone la posición del jugador
en http://127.0.0.1:8080/myposition

Uso:
  python bms_acmi_reader.py
  (ajusta ACMI_FOLDER si es necesario)

Requiere solo Python 3 estándar (sin librerías externas).
"""

import os
import re
import time
import json
import threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

# ===================== CONFIGURACIÓN =====================
ACMI_FOLDER = Path(r"C:\Falcon BMS 4.38\User\Acmi")
PORT = 8080
UPDATE_INTERVAL = 1.0
# =========================================================

current_position = {
    "lat": None,
    "lon": None,
    "alt": None,
    "heading": None,
    "callsign": None,
    "status": "Esperando ACMI..."
}

ref_lon = 0.0
ref_lat = 0.0
player_id = None
last_file = None
lock = threading.Lock()

def find_latest_acmi():
    if not ACMI_FOLDER.exists():
        return None
    candidates = list(ACMI_FOLDER.glob("*.acmi")) + list(ACMI_FOLDER.glob("*.zip.acmi"))
    if not candidates:
        return None
    return max(candidates, key=lambda p: p.stat().st_mtime)

def parse_line(line: str):
    global ref_lon, ref_lat, player_id
    line = line.strip()
    if not line or line.startswith("#"):
        return
    if line.startswith("0,"):
        for part in line[2:].split(","):
            if "=" in part:
                k, v = part.split("=", 1)
                if k == "ReferenceLongitude":
                    try: ref_lon = float(v)
                    except ValueError: pass
                elif k == "ReferenceLatitude":
                    try: ref_lat = float(v)
                    except ValueError: pass
        return
    if "," not in line:
        return
    obj_id, props_str = line.split(",", 1)
    props = {}
    for p in props_str.split(","):
        if "=" in p:
            k, v = p.split("=", 1)
            props[k] = v
    if props.get("Importance") == "1" or "Pilot" in props:
        player_id = obj_id
    if obj_id != player_id:
        return
    if "T" not in props:
        return
    coords = props["T"].split("|")
    if len(coords) < 2:
        return
    try:
        lon = float(coords[0]) + ref_lon if coords[0] else None
        lat = float(coords[1]) + ref_lat if coords[1] else None
        alt = float(coords[2]) if len(coords) > 2 and coords[2] else None
        heading = float(coords[5]) if len(coords) > 5 and coords[5] else None
    except ValueError:
        return
    if lon is None or lat is None:
        return
    with lock:
        current_position.update({
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "alt": round(alt, 1) if alt is not None else None,
            "heading": round(heading, 1) if heading is not None else None,
            "callsign": props.get("Pilot") or props.get("Name") or "Yo",
            "status": "En vuelo"
        })

def follow_acmi():
    global last_file, player_id
    print(f"Buscando ACMI en: {ACMI_FOLDER}")
    while True:
        try:
            latest = find_latest_acmi()
            if latest is None:
                with lock:
                    current_position["status"] = "No se encontró archivo ACMI"
                time.sleep(2)
                continue
            if latest != last_file:
                print(f"Siguiendo: {latest.name}")
                last_file = latest
                player_id = None
            with open(latest, "r", encoding="utf-8", errors="ignore") as f:
                f.seek(0, os.SEEK_END)
                size = f.tell()
                f.seek(max(0, size - 150000))
                lines = f.readlines()[-300:]
            for line in lines:
                parse_line(line)
        except Exception as e:
            with lock:
                current_position["status"] = f"Error: {str(e)[:50]}"
            print("Error leyendo ACMI:", e)
        time.sleep(UPDATE_INTERVAL)

class CORSRequestHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/myposition", "/myposition/"):
            with lock:
                data = json.dumps(current_position).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(data)
        else:
            self.send_response(404)
            self.end_headers()
    def log_message(self, format, *args):
        pass

class ThreadedHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True

def main():
    print("=== BMS ACMI Reader para CondorOPS ===")
    print(f"Endpoint: http://127.0.0.1:{PORT}/myposition")
    print("Pulsa Ctrl+C para salir\n")
    t = threading.Thread(target=follow_acmi, daemon=True)
    t.start()
    server = ThreadedHTTPServer(("127.0.0.1", PORT), CORSRequestHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nDetenido.")
        server.shutdown()

if __name__ == "__main__":
    main()
