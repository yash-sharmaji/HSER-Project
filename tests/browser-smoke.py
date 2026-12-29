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
  for name in ['regional','report','awareness','reports']:
   page.goto(base+'#'+name);page.wait_for_timeout(120)
   assert page.locator('main h1').count()==1,name
  assert page.locator('#mainnav a[href="#contacts"]').count()==0
  assert page.locator('#mainnav .nav-cta').is_hidden()
  page.goto(base+'#home');assert page.locator('#contacts').count()==1
  assert 'Community participation' not in page.locator('main').inner_text()
  assert 'Research at MineShield' not in page.locator('main').inner_text()
  for route in ['research','architecture','dashboard','telemetry','evacuation','optimization','lab','ledger']:
   page.goto(base+'#'+route);assert 'access is required' in page.locator('main').inner_text()
  page.goto(base+'#regional');page.select_option('#publicRegion','dhanbad');assert page.locator('.citizen-notice').count()==2
  page.goto(base+'#account');page.get_by_role('button',name='Citizen',exact=True).click()
  assert page.locator('#mainnav .nav-cta').is_hidden()
  page.goto(base+'#dashboard');assert 'access is required' in page.locator('main').inner_text()
  page.goto(base+'#report');page.select_option('[name=region]','dhanbad');page.select_option('[name=type]','Gas or smoke');page.fill('textarea','Synthetic gas warning in a test zone');page.click('#file button');page.wait_for_selector('.case')
  page.goto(base+'#reports');assert 'Synthetic gas warning' not in page.locator('main').inner_text()
  for role in ['Admin','Moderator']:
   page.goto(base+'#account');page.get_by_text('Exit demo',exact=True).click();page.get_by_role('button',name=role,exact=True).click();assert 'Synthetic gas warning' in page.locator('main').inner_text()
  assert page.locator('#mainnav .nav-cta').is_visible()
  page.goto(base+'#awareness');page.click('#toggleLanguage');assert 'खनन' in page.locator('#awareness h2').first.inner_text()
  page.goto(base+'#evacuation');page.select_option('#scenario','gas');page.wait_for_timeout(100);assert 'Blocked by hazard' in page.locator('.route-summary').inner_text()
  a=page.locator('#evacMap').evaluate('(c)=>c.toDataURL()');page.wait_for_timeout(350);assert page.locator('#evacMap').evaluate('(c)=>c.toDataURL()')!=a
  page.click('#offline');assert 'Local edge simulation' in page.locator('.controlbar').inner_text()
  page.click('#offline')
  page.goto(base+'#optimization');page.fill('#sensorCount','5');page.click('#optimize');assert '5 nodes' in page.locator('.panel-head').first.inner_text()
  page.wait_for_timeout(2800);assert 'Generation 60 / 60' in page.locator('#coverageProgress').inner_text()
  page.goto(base+'#lab');page.click('#runModels');page.wait_for_selector('#modelChart');assert 'Lowest RMSE' in page.locator('.result-summary').inner_text();page.screenshot(path='/tmp/mineshield-lab.png',full_page=True)
  page.get_by_role('tab',name='Experiment history').click();assert page.locator('[data-open-run]').count()==1
  page.get_by_role('tab',name='Model registry').click();page.fill('#modelName','Forest test');page.click('button[type=submit]');assert 'Forest test' in page.locator('table').inner_text()
  page.reload();assert 'access is required' in page.locator('main').inner_text()
  page.goto(base+'#account');page.get_by_role('button',name='Moderator',exact=True).click()
  page.goto(base+'#lab');page.get_by_role('tab',name='Experiment history').click();assert page.locator('[data-open-run]').count()==1
  page.goto(base+'#ledger');page.fill('#entryDetail','Calibration demonstration');page.click('#ledgerForm button');page.wait_for_timeout(400);page.click('#verify');page.wait_for_timeout(300);assert page.locator('#ledgerState').inner_text()=='Valid'
  assert page.locator('.audit-record').count()>0
  page.select_option('#ledgerFilter','Calibration');assert page.locator('.audit-record').count()>=1
  page.goto(base+'#dashboard');page.screenshot(path='/tmp/mineshield-dashboard.png',full_page=True)
  page.set_viewport_size({'width':390,'height':844});page.goto(base+'#home');page.wait_for_timeout(300);page.screenshot(path='/tmp/mineshield-mobile.png',full_page=True);assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  for view in ['regional','report','awareness','reports','dashboard','telemetry','evacuation','optimization','lab','ledger']:
   page.goto(base+'#'+view);page.wait_for_timeout(200);assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),view
  # Simulate authenticated API sessions without sending OTP email or writing to Atlas.
  rolepage=browser.new_page(viewport={'width':1280,'height':900})
  auth={'role':'Citizen','checked':0,'allow':True}
  def backend(route):
   action=route.request.post_data_json.get('action')
   if action=='me':route.fulfill(json={'role':auth['role'],'email':'qa@example.test','reports':[],'users':[],'subscribed':False})
   elif action=='public':route.fulfill(json=[])
   elif action=='researchAccess':
    auth['checked']+=1
    if auth['allow'] and auth['role'] in ['Admin','Moderator']:route.fulfill(json={'role':auth['role']})
    else:route.fulfill(status=403,json={'error':'Research access requires staff.'})
   else:route.fulfill(status=403,json={'error':'Forbidden'})
  rolepage.route('**/api/portal',backend)
  rolepage.goto(base+'#account');rolepage.get_by_text('qa@example.test').wait_for()
  assert rolepage.locator('#mainnav .nav-cta').is_hidden()
  rolepage.goto(base+'#dashboard');assert 'access is required' in rolepage.locator('main').inner_text()
  auth['role']='Admin';rolepage.reload();rolepage.get_by_role('heading',name='Mine safety overview').wait_for()
  assert auth['checked']>0 and rolepage.locator('#mainnav .nav-cta').is_visible()
  auth['allow']=False;rolepage.goto(base+'#lab');rolepage.wait_for_timeout(300)
  assert rolepage.locator('#mainnav .nav-cta').is_hidden()
  assert 'access is required' in rolepage.locator('main').inner_text()
  rolepage.close()
  print('Browser navigation, scenario, offline, optimizer, run, registry, persistence, ledger, mobile checks passed. Errors:',errors);assert not errors
  browser.close()
finally: server.terminate()