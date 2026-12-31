"""Render the three.js scene headlessly (embedded static server, random port)."""
import asyncio, os, sys, json, threading, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = '/workspace/output/itomori/v3/web'


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def start_server():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main():
    plate = sys.argv[1] if len(sys.argv) > 1 else 'dusk'
    w = int(sys.argv[2]) if len(sys.argv) > 2 else 1600
    h = int(sys.argv[3]) if len(sys.argv) > 3 else 900
    out = sys.argv[4] if len(sys.argv) > 4 else f'/workspace/output/itomori/v3/renders/{plate}.png'
    os.makedirs(os.path.dirname(out), exist_ok=True)
    httpd = start_server()
    port = httpd.server_address[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
            '--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=2048'])
        pg = await b.new_page(viewport={'width': w, 'height': h})
        logs = []
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'[:300]))
        pg.on('pageerror', lambda e: logs.append('pageerror: ' + str(e)[:300]))
        extra = sys.argv[5] if len(sys.argv) > 5 else ''
        url = f'http://127.0.0.1:{port}/index.html?plate={plate}&w={w}&h={h}' + extra
        try:
            await pg.goto(url, wait_until='domcontentloaded', timeout=60000)
            await pg.wait_for_function(
                'window.__RENDER_DONE__ === true || window.__ERROR__', timeout=1500000)
        except Exception as e:
            logs.append('timeout: ' + str(e)[:200])
        err = await pg.evaluate('window.__ERROR__ || null')
        info = await pg.evaluate('window.__SCENE_INFO__ || null')
        if not err:
            await pg.screenshot(path=out)
        print(json.dumps({'err': err, 'info': info,
                          'out': (out if not err else None),
                          'logs': logs[-20:]}, ensure_ascii=False, indent=1), flush=True)
        await b.close()


asyncio.run(main())
