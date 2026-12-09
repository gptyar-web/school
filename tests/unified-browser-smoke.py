from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'docs'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width':1366,'height':900})
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        # No production accounts, tokens, API calls or credentials are used.
        page.route('https://efibfevyiepkwpnobaro.supabase.co/**', lambda r: r.abort())
        page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', lambda r: r.fulfill(
            content_type='application/javascript',
            body="window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})};"
        ))
        page.route('https://cdn.jsdelivr.net/**', lambda r: r.abort())
        page.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        base=f'http://127.0.0.1:{server.server_port}/unified.html'
        page.goto(base, wait_until='domcontentloaded')
        page.locator('[data-module="system"] #loginForm').wait_for(state='visible')
        assert page.url==base
        page.get_by_role('button',name='اتصال حساب اجرایی',exact=True).click()
        page.locator('[data-module="kh2"] #login-form').wait_for(state='visible')
        assert page.url==base
        page.get_by_role('button',name='اتصال حساب زنگ‌ها',exact=True).click()
        page.locator('[data-module="bells"] #login-form').wait_for(state='visible')
        assert page.url==base
        assert page.locator('iframe').count()==0
        for width in [390,768,1366]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), width
        assert not errors, errors
        print('PASS: three native login views, same URL, no frame, responsive layout')
        browser.close()
finally:
    server.shutdown()
