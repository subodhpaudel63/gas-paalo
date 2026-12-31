from playwright.sync_api import sync_playwright
B='http://localhost:5173/#/'; res=[]
def ok(n,c): res.append(c); print('PASS' if c else 'FAIL',n)
with sync_playwright() as p:
    br=p.chromium.launch()
    for W,H in ((360,740),(1280,800)):
        tag=f'[{W}] '; s=str(W)[:2]; errs=[]
        def page():
            g=br.new_context(viewport={'width':W,'height':H}).new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
            g.goto(B); g.wait_for_timeout(700); g.click('.language-button'); return g
        def go(g,r): g.goto(B+r); g.wait_for_timeout(900)
        def fits(g,n): ok(tag+n+' fits width',g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        def seen(g,text):
            try: g.get_by_text(text).first.wait_for(timeout=4000); return True
            except Exception: g.screenshot(path=f'/tmp/fail{len(res)}.png'); return False
        def step(n,f):
            try: ok(tag+n,f())
            except Exception as e: ok(tag+n+' '+str(e).split('\n')[0][:90],False)
        sup=page(); d='98'+s+'000001'
        def signup():
            go(sup,'supplier/register'); sup.select_option('[name=area]','Lakeside'); sup.fill('[name=name]',f'Shop {"AB"[W>500]} Gas'); sup.fill('[name=phone]',d); sup.fill('[name=password]','abc12345'); sup.click('form button.wide'); return seen(sup,'Registered')
        step('supplier registers',signup)
        def toast():
            b=sup.locator('.toast').first.bounding_box(); return b['x']+b['width']>=W-20 and b['y']>H/2 and b['y']+b['height']<=H-(64 if W<760 else 0)
        step('toast is bottom right, clear of tab bar',toast)
        ok(tag+'no sound button',sup.locator('.sound-button').count()==0)
        adm=page()
        def approve():
            go(adm,'admin'); adm.fill('input[type=password]','testtoken123456'); adm.keyboard.press('Enter'); adm.wait_for_timeout(900)
            return adm.request.post('http://localhost:5173/api/admin/approve',data={'phone':d},headers={'authorization':'Bearer testtoken123456'}).ok
        step('admin approves',approve); fits(adm,'admin')
        def login():
            go(sup,'supplier/login'); sup.fill('[name=phone]',d); sup.fill('[name=password]','abc12345'); sup.click('form button.wide'); return seen(sup,'Welcome back')
        step('supplier logs in',login)
        for r in ('supplier','supplier/queue','supplier/messages','supplier/account'): go(sup,r); fits(sup,r)
        h=page(); ph='98'+s+'000002'
        def join():
            h.select_option('[name=dealerId]',label=h.locator('option',has_text=f'Shop {"AB"[W>500]} Gas').inner_text()); h.fill('[name=name]','Sita Thapa'); h.fill('[name=phone]',ph); h.click('form button.wide'); h.wait_for_selector('.demo-code'); h.fill('[name=otp]',h.inner_text('.demo-code')); h.click('form button.wide'); h.wait_for_url('**/request/**',timeout=5000); return seen(h,'Queue position')
        step('household joins with OTP',join); fits(h,'request page')
        def cancel():
            h.get_by_role('button',name='Cancel request').click(); h.locator('dialog[open] .confirm').click(); return seen(h,'Request cancelled')
        step('household cancels',cancel)
        for r in ('','track','board','nothing-here'): go(h,r); fits(h,r or 'home')
        ok(tag+'no page errors',not errs)
        if W<500: go(sup,'supplier'); sup.screenshot(path='/tmp/sup.png'); go(h,'track'); h.fill('[name=phone]','123'); h.click('form button.wide'); h.wait_for_timeout(500); h.screenshot(path='/tmp/toast.png')
print(f'{sum(res)} passed, {len(res)-sum(res)} failed')
