# Takes the pictures of all tools and belongings again and puts them on one sheet: tex/icons.webp
# Needed after a tool or a belonging got another look, or a new one was added (then also put the printed list in ICN in art.js).
# pip install playwright pillow. Run in the folder of the game: python3 tools/icons.py
import base64, functools, http.server, io, threading
from PIL import Image
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory='.')); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 320, 'height': 180}); g.set_default_timeout(180000)
    g.add_init_script("window.LP_NOVOICE=1;window.LP_TAKE=1"); g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_function('!!window.lostProperty', polling=300); g.evaluate('lostProperty.auto=false'); g.wait_for_timeout(5000) # by now every photo is there
    got = g.evaluate("()=>{const A=lostProperty.A3,o=[];A.icons();for(const k in A.TOOLS)if(!k.endsWith('_c'))o.push([k,A.TOOLS[k]]);for(const i of A.ITEMS)o.push([i.name,i.img]);return o}"); b.close()
S = 176; sheet = Image.new('RGBA', (8 * S, -(-len(got) // 8) * S))
for k, (n, u) in enumerate(got): sheet.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA'), (k % 8 * S, k // 8 * S))
sheet.save('tex/icons.webp', quality=95, alpha_quality=100, method=6); print([n for n, _ in got])
