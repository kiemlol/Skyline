from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 t=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 t.on('pageerror',lambda a:errors.append(str(a)))
 t.on('console',lambda a:print(a.text[:500]))
 t.context.set_offline(True);t.set_content(open('DaNang.html').read())
 t.wait_for_selector('#loading',state='hidden')
 t.screenshot(path='/tmp/mobile.jpg',quality=92)
 def click(sel): t.locator(sel).evaluate('e=>e.click()')
 click('#location');click('#places button:nth-child(2)')
 t.wait_for_function("document.querySelector('#coords').innerText.includes('108.2790')")
 assert '108.279' in t.inner_text('#coords')
 t.set_viewport_size({'width':960,'height':660})
 t.wait_for_timeout(1000)
 t.screenshot(path='/tmp/near.jpg',quality=93)
 click('#options');click('#waves');click('#settings .done')
 click('#flat');click('#names')
 for i in (2,3,4):
  click('#layers button:nth-child(%s)'%i)
  t.wait_for_timeout(600)
  print(t.inner_text('#legend'))
  if i==3:t.screenshot(path='/tmp/slope.jpg',quality=88)
 click('#reset')
 print(errors)
 assert not errors
 b.close()
