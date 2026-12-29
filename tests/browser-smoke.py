from playwright.sync_api import sync_playwright
import subprocess,time, pathlib, os
root=pathlib.Path(__file__).resolve().parent.parent
server=subprocess.Popen(['python3','-m','http.server','4188','--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.4)
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1440,'height':1000})
  errors=[]
  page.on('pageerror',lambda err: errors.append(str(err)))
  base='http://127.0.0.1:4188/'
  page.goto(base);page.wait_for_selector('.citizen-hero');page.screenshot(path='/tmp/mineshield-home.png',full_page=True)
  for name in ['regional','report','awareness','reports','research','architecture','dashboard','telemetry','evacuation','optimization','lab','ledger']:
   page.goto(base+'#'+name);page.wait_for_timeout(120)
   assert page.locator('main h1').count()==1,name
  page.goto(base+'#regional');page.select_option('#publicRegion','dhanbad');assert page.locator('.citizen-notice').count()==2
  page.goto(base+'#account');page.get_by_role('button',name='Citizen',exact=True).click()
  page.goto(base+'#report');page.select_option('[name=region]','dhanbad');page.select_option('[name=type]','Gas or smoke');page.fill('textarea','Synthetic gas warning in a test zone');page.click('#file button');page.wait_for_selector('.case')
  page.goto(base+'#reports');assert 'Synthetic gas warning' not in page.locator('main').inner_text()
  for role in ['Admin','Moderator']:
   page.goto(base+'#account');page.get_by_text('Exit demo',exact=True).click();page.get_by_role('button',name=role,exact=True).click();assert 'Synthetic gas warning' in page.locator('main').inner_text()
  page.goto(base+'#awareness');page.click('#toggleLanguage');assert 'खनन' in page.locator('#awareness h2').first.inner_text()
  page.goto(base+'#evacuation');page.select_option('#scenario','gas');page.wait_for_timeout(100);assert 'Blocked by hazard' in page.locator('.route-summary').inner_text()
  page.click('#offline');assert 'Local edge simulation' in page.locator('.controlbar').inner_text()
  page.click('#offline')
  page.goto(base+'#optimization');page.fill('#sensorCount','5');page.click('#optimize');assert '5 nodes' in page.locator('.panel-head').first.inner_text()
  page.goto(base+'#lab');page.click('#runModels');page.wait_for_selector('#modelChart');assert 'Lowest RMSE' in page.locator('.result-summary').inner_text();page.screenshot(path='/tmp/mineshield-lab.png',full_page=True)
  page.get_by_role('tab',name='Experiment history').click();assert page.locator('[data-open-run]').count()==1
  page.get_by_role('tab',name='Model registry').click();page.fill('#modelName','Forest test');page.click('button[type=submit]');assert 'Forest test' in page.locator('table').inner_text()
  page.reload();page.get_by_role('tab',name='Experiment history').click();assert page.locator('[data-open-run]').count()==1
  page.goto(base+'#ledger');page.fill('#entryDetail','Calibration demonstration');page.click('#ledgerForm button');page.wait_for_timeout(400);page.click('#verify');page.wait_for_timeout(300);assert page.locator('#ledgerState').inner_text()=='Valid'
  page.goto(base+'#dashboard');page.screenshot(path='/tmp/mineshield-dashboard.png',full_page=True)
  page.set_viewport_size({'width':390,'height':844});page.goto(base+'#home');page.wait_for_timeout(300);page.screenshot(path='/tmp/mineshield-mobile.png',full_page=True);assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  for view in ['regional','report','awareness','reports','dashboard','telemetry','evacuation','optimization','lab','ledger']:
   page.goto(base+'#'+view);page.wait_for_timeout(200);assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),view
  print('Browser navigation, scenario, offline, optimizer, run, registry, persistence, ledger, mobile checks passed. Errors:',errors);assert not errors
  browser.close()
finally: server.terminate()