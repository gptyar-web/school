from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path.cwd()/ 'docs'
http=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=http.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1366,'height':900})
        errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{http.server_port}/',wait_until='domcontentloaded',timeout=8000)
        page.get_by_text('نشانی پنل هنوز تنظیم نشده است.').wait_for(timeout=5000)
        for w in [360,390,768,1366,1920]:
            page.set_viewport_size({'width':w,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),w
            assert page.evaluate('document.documentElement.dir')=='rtl'
            print('PASS viewport',w)
        assert not errors,errors
        browser.close()
finally:
    http.shutdown()
