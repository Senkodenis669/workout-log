from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 for no3d in [False,True]:
  b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-webgl' if no3d else '--enable-unsafe-swiftshader'])
  p=b.new_page(viewport={'width':390,'height':844})
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.set_default_timeout(10000)
  p.goto('http://127.0.0.1:8123')
  assert p.evaluate("EX_BASE.every(e=>e.tip&&e.gear&&e.p.length&&e.p.concat(e.s).every(m=>MN[m]&&anatomy[m]))&&Object.keys(EXMAP).length===110")
  p.click('[data-act=model]')
  if no3d:
   p.wait_for_selector('.fig')
   assert not errors,errors
   print('fallback passed')
   break
  p.wait_for_selector('.loading',state='hidden')
  p.wait_for_timeout(500)
  p.mouse.click(180,232)
  p.wait_for_selector('.sheet')
  assert 'Большая грудная' in p.inner_text('.sheet')
  p.click('[data-act=close]')
  p.click('button[value=back]')
  p.click('button[value="+"]')
  p.click('[data-act=pickEx]')
  p.select_option('#mf','chest')
  p.select_option('#gear','Пек-дек')
  p.check('#mainOnly')
  assert p.locator('#pl .pick').count()==1
  p.click('[data-act=addEx][data-id=pec]')
  p.locator('[data-k=w]').first.fill('30')
  p.locator('[data-k=r]').first.fill('12')
  p.locator('[data-act=tick]').first.click()
  p.click('[data-act=finish]')
  p.reload()
  p.click('[data-tab=hist]')
  assert '360' in p.inner_text('#app')
  p.click('[data-tab=prog]')
  assert '42 кг' in p.inner_text('#app')
  for width in [320,390,1280]:
   p.set_viewport_size({'width':width,'height':760})
   p.click('[data-tab=body]')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  print('3D, filters, workout, history, progress passed')
  b.close()
