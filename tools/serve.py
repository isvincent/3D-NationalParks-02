"""本機預覽：python tools/serve.py [埠號]，每次都送出最新檔案（不快取）"""
import functools, http.server, pathlib, sys

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a): pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5250
root = pathlib.Path(__file__).resolve().parent.parent
print(f'http://localhost:{port}')
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=str(root))).serve_forever()
