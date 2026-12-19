"""Serve this project or export a fully static copy. Uses Python's standard library."""
import argparse
import json
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]

def index():
    return sorted(p.name for p in (ROOT / "data").iterdir() if p.is_file() and p.suffix.lower() == ".json" and p.name != "example.json")

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/section-index.json":
            return super().do_GET()
        body = json.dumps(index()).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["serve", "build"], nargs="?", default="serve")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--out", type=Path, default=ROOT / "_site")
    args = parser.parse_args()
    if args.mode == "build":
        dest = args.out.resolve()
        if dest.exists() and (not dest.is_dir() or any(dest.iterdir())):
            parser.error("Choose a new or empty output directory.")
        dest.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "index.html", dest)
        for folder in ("config", "data", "assets", "js"):
            shutil.copytree(ROOT / folder, dest / folder)
        (dest / "section-index.json").write_text(json.dumps(index()), encoding="utf-8")
        print(dest)
    else:
        with ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=ROOT)) as server:
            print(f"Open http://localhost:{args.port}", flush=True)
            server.serve_forever()
