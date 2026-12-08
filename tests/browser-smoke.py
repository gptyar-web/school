"""Optional Playwright test. Run only on an isolated local test database with mock API.
Usage: SCHOOL_TEST_URL=http://127.0.0.1:31871 SCHOOL_TEST_PASSWORD=... python tests/browser-smoke.py
"""
import os
from playwright.sync_api import sync_playwright
url=os.environ['SCHOOL_TEST_URL'].rstrip('/')
password=os.environ['SCHOOL_TEST_PASSWORD']
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':900})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(url+'/login.html',wait_until='domcontentloaded')
    page.locator('[name=username]').fill('admin')
    page.locator('[name=password]').fill(password)
    page.locator('button[type=submit]').click()
    page.wait_for_selector('h1:text("داشبورد")')
    pages={'dashboard':'داشبورد','schedules':'برنامه زنگ‌ها','homework':'مدیریت تکالیف','announcements':'اطلاعیه زنگ‌ها','destinations':'مدیریت مقصدهای ارسال','queue':'صف ارسال پیام‌ها','reports':'گزارش ارسال‌ها','settings':'تنظیمات سامانه'}
    for width in [360,390,768,1366,1920]:
        page.set_viewport_size({'width':width,'height':900})
        for name,title in pages.items():
            page.goto(url+'/#'+name,wait_until='domcontentloaded')
            page.locator('#main h1').filter(has_text=title).wait_for()
            assert page.evaluate('document.documentElement.dir')=='rtl'
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(name,width)
        print('viewport passed:',width)
    page.locator('#connection-form [name=token]').fill('browser-mock-token')
    page.locator('#connection-form button[type=submit], #connection-form button:not([type])').first.click()
    page.wait_for_selector('#connection-form [name=token][value=""]')
    assert 'browser-mock-token' not in page.evaluate('JSON.stringify(localStorage)+JSON.stringify(sessionStorage)')
    assert page.locator('#connection-form [name=token]').input_value()==''
    page.locator('[data-action=connection]').click()
    page.get_by_text('متصل',exact=True).wait_for()
    page.locator('[data-action=password]').click()
    page.locator('#modal [name=old]').fill(password)
    page.locator('#modal [name=password]').fill('BrowserNewPassword123!')
    page.locator('#modal [name=repeat]').fill('BrowserNewPassword123!')
    page.locator('#modal button[type=submit]').click()
    page.wait_for_selector('#modal:not([open])')
    page.locator('#logout').click()
    page.wait_for_url('**/login.html')
    assert not errors,errors
    browser.close()
