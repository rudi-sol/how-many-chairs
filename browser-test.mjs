// Optional: npm install --no-save playwright-core; provide CHROME executable.
// Where Chromium cannot start its sandbox (many containers), set CHROME_NO_SANDBOX=1.
// The page under test is this directory's own file and the context is offline.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const b=await chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:!process.env.CHROME_NO_SANDBOX});
try {
  const ctx=await b.newContext({offline:true,viewport:{width:360,height:720}});
  const page=await ctx.newPage(), requests=[], errors=[];
  page.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url());});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(new URL('./chairs.html',import.meta.url).href);
  const rows=page.locator('tbody tr');
  const status=async text=>{
    await page.waitForFunction(t=>document.querySelector('#status').textContent.endsWith(t),text);
  };
  await status('1 possible tally.');
  assert.deepEqual(await rows.first().locator('td').allTextContents(),['17','4','6','7']);
  await page.selectOption('#other','largest-remainder');
  await page.locator('#other').press('Tab'); await page.keyboard.press('Enter');
  await status('2 matching room sizes.');
  assert.deepEqual(await rows.nth(1).locator('td').allTextContents(),['29','No fit','7, 10, 12']);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.selectOption('#other','');
  await page.selectOption('#rule','largest-remainder');
  assert.equal(await rows.count(),0); // stale answers disappear on edit
  const search=()=>page.getByRole('button',{name:'Find tallies'}).click();
  await search(); await status('2 possible tallies.');
  assert.deepEqual(await rows.nth(1).locator('td').allTextContents(),['29','7','10','12']);
  await page.fill('#ink','24.0,35,41');
  await search(); await status('Largest remainder needs one shared display unit');
  await page.fill('#minimum','69'); await page.fill('#capacity','69'); await page.fill('#ink','14,14,72');
  await page.selectOption('#rule','half-up'); await search(); await status('No tally fits under these assumptions.');
  await page.fill('#minimum','1'); await page.fill('#ink','100'); await page.fill('#capacity','51');
  await search(); await status('First 50 tallies; at least one more fits.');
  assert.equal(await rows.count(),50);
  // Cancel synchronously, before any worker response is delivered.
  await page.evaluate(()=>{document.querySelector('form').requestSubmit(); document.querySelector('#cancel').click();});
  await status('Search cancelled.'); assert.equal(await rows.count(),0);
  assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
  console.log('Offline file, rule switch, validation, truncation and cancel passed.');
} finally { await b.close(); }
