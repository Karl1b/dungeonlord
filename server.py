#!/usr/bin/env python3
"""Lokaler Server mit den Headern, die SharedArrayBuffer (WASM-Threads) verlangt."""
import argparse
import functools
import os
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DIST = Path(__file__).resolve().parent / "dist"


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".wasm": "application/wasm",
        "": "application/octet-stream",
    }

    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    # Unter Windows würde Reuse einen belegten Port still doppelt vergeben
    allow_reuse_address = os.name != "nt"
    daemon_threads = True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8420)
    ap.add_argument("--ohne-browser", action="store_true")
    args = ap.parse_args()
    handler = functools.partial(Handler, directory=str(DIST))
    for port in range(args.port, args.port + 20):
        try:
            server = Server(("127.0.0.1", port), handler)
            break
        except OSError:
            continue
    else:
        raise SystemExit("Kein freier Port gefunden.")
    url = f"http://127.0.0.1:{port}/"
    print(f"Dungeon Lord läuft: {url}\nBeenden mit Strg+C", flush=True)
    if not args.ohne_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
