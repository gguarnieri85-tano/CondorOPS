#!/usr/bin/env python3
"""
BMS Briefing & Kneeboard Server for CondorOPS
Monitorea la carpeta de Briefings de Falcon BMS y sirve:
  - Último briefing.txt o HTML
  - Imágenes de kneeboard (PNG/JPG)
"""

import os
import json
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

BMS_BRIEFINGS = Path(r"C:\Falcon BMS 4.38\User\Briefings")
KNEEBOARD_FOLDER = Path(r"C:\Falcon BMS 4.38\User\Kneeboards")
PORT = 8081

def get_latest_briefing():
    if not BMS_BRIEFINGS.exists():
        return {"type": "none", "content": "Carpeta de Briefings no encontrada", "path": str(BMS_BRIEFINGS)}
    html_files = sorted(BMS_BRIEFINGS.glob("*briefing.html"), key=lambda p: p.stat().st_mtime, reverse=True)
    if html_files:
        try:
            content = html_files[0].read_text(encoding="utf-8", errors="ignore")
            return {"type": "html", "content": content, "filename": html_files[0].name}
        except Exception:
            pass
    txt = BMS_BRIEFINGS / "briefing.txt"
    if txt.exists():
        try:
            content = txt.read_text(encoding="utf-8", errors="ignore")
            return {"type": "text", "content": content, "filename": "briefing.txt"}
        except Exception as e:
            return {"type": "error", "content": str(e)}
    return {"type": "none", "content": "No se encontró briefing. Pulsa Print en BMS."}

def list_kneeboard_images():
    if not KNEEBOARD_FOLDER.exists():
        return []
    images = []
    for ext in ("*.png", "*.jpg", "*.jpeg", "*.webp"):
        for p in sorted(KNEEBOARD_FOLDER.glob(ext), key=lambda x: x.stat().st_mtime, reverse=True):
            images.append({"name": p.name, "url": f"/kneeboard/{p.name}", "mtime": p.stat().st_mtime})
    return images[:20]

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/briefing", "/briefing/"):
            data = get_latest_briefing()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps(data).encode())
        elif self.path in ("/kneeboards", "/kneeboards/"):
            images = list_kneeboard_images()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps(images).encode())
        elif self.path.startswith("/kneeboard/"):
            name = self.path.split("/kneeboard/", 1)[1]
            path = KNEEBOARD_FOLDER / name
            if path.exists() and path.is_file():
                ctype = "image/png" if name.lower().endswith(".png") else "image/jpeg"
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(path.read_bytes())
            else:
                self.send_response(404)
                self.end_headers()
        else:
            self.send_response(404)
            self.end_headers()
    def log_message(self, format, *args):
        pass

class ThreadedHTTPServer(ThreadingMixIn, HTTPServer):
    daemon_threads = True

def main():
    print("=== BMS Briefing Server para CondorOPS ===")
    print(f"Briefings: {BMS_BRIEFINGS}")
    print(f"Kneeboards: {KNEEBOARD_FOLDER}")
    print(f"http://127.0.0.1:{PORT}/briefing")
    print(f"http://127.0.0.1:{PORT}/kneeboards")
    server = ThreadedHTTPServer(("127.0.0.1", PORT), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nDetenido.")
        server.shutdown()

if __name__ == "__main__":
    main()
