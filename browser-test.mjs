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
  // Follow the README from a fresh page using only the keyboard.
  const key=k=>page.keyboard.press(k);
  const tabTo=async id=>{
    await key('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),id);
  };
  const replace=async value=>{await key('ControlOrMeta+a'); await page.keyboard.type(value);};
  await tabTo('ink'); await replace('14,14,72');
  await tabTo('hidden-bar'); await tabTo('exact'); await key('Space');
  await tabTo('headcount'); await replace('69'); await key('Enter');
  await status('The printed choices need at least 70 votes, but only 69 were cast.');
  assert.equal(await rows.count(),0);
  await key('Shift+Tab'); await key('Shift+Tab'); await key('Shift+Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'ink');
  await replace('14,14'); await tabTo('hidden-bar'); await key('Space');
  await tabTo('exact'); await tabTo('headcount'); await key('Enter');
  await status('1 possible tally.');
  assert.deepEqual(await rows.first().locator('td').allTextContents(),['69','10','10','49']);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto('about:blank');
  await page.goto(new URL('./chairs.html',import.meta.url).href);
  await status('1 possible tally.');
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
  await page.fill('#ink','37, 36, 27'); await page.fill('#minimum','12');
  await page.selectOption('#other','largest-remainder-any');
  await search(); await status('2 matching room sizes.');
  const only=rows.last().getByRole('button');
  assert.deepEqual(await rows.last().locator('td').allTextContents(),['30','No fit','11, 11, 8']);
  await rows.first().getByRole('button').last().focus(); await page.keyboard.press('Tab');
  assert.ok(await only.evaluate(e=>document.activeElement===e));
  await page.keyboard.press('Enter'); await status('1 possible tally.');
  assert.equal(await page.inputValue('#rule'),'largest-remainder-any');
  assert.ok(await page.isChecked('#exact')); assert.equal(await page.inputValue('#headcount'),'30');
  assert.deepEqual(await rows.first().locator('td').allTextContents(),['30','11','11','8']);
  await page.keyboard.press('Space'); await status('2 matching room sizes.');
  assert.equal(await page.inputValue('#ink'),'37, 36, 27'); assert.equal(await page.inputValue('#minimum'),'12');
  assert.equal(await page.inputValue('#capacity'),'30'); assert.equal(await page.inputValue('#rule'),'largest-remainder');
  assert.ok(await only.evaluate(e=>document.activeElement===e));
  await page.selectOption('#other','');
  await page.fill('#ink','24.0,35,41');
  await search(); await status('Largest remainder needs one shared display unit');
  await page.check('#exact'); await page.fill('#headcount','69'); await page.fill('#ink','14,14,72');
  assert.ok(await page.locator('#minimum').isDisabled()); assert.ok(await page.locator('#capacity').isHidden());
  await page.selectOption('#rule','half-up'); await search(); await status('The printed choices need at least 70 votes, but only 69 were cast.');
  await page.fill('#ink','14,14'); await page.check('#hidden-bar'); await search(); await status('1 possible tally.');
  assert.deepEqual(await rows.first().locator('td').allTextContents(),['69','10','10','49']);
  assert.equal(await page.locator('th').last().textContent(),'Other (unprinted)');
  await page.selectOption('#other','largest-remainder-any'); await search(); await status('1 matching room size.');
  assert.deepEqual(await rows.first().locator('td').allTextContents(),['69','10, 10, 49','No fit']);
  await rows.first().getByRole('button').click(); await status('1 possible tally.');
  await page.locator('#back').click(); await status('1 matching room size.');
  assert.ok(await page.isChecked('#exact')); assert.equal(await page.inputValue('#headcount'),'69');
  await page.uncheck('#exact'); assert.equal(await page.inputValue('#capacity'),'30');
  await page.fill('#minimum','999'); await page.fill('#capacity','1000');
  await search(); await status('2 matching room sizes.');
  await rows.last().getByRole('button').first().click(); await status('Showing 50 of 100 possible tallies.');
  assert.equal(await rows.count(),50);
  assert.equal(await page.locator('th').last().textContent(),'Other (unprinted)');
  await page.fill('#ink','50, 50'); await page.uncheck('#hidden-bar'); await search();
  await page.locator('#back').click(); await status('2 matching room sizes.');
  assert.equal(await page.inputValue('#ink'),'14,14'); assert.ok(await page.isChecked('#hidden-bar'));
  assert.equal(await page.inputValue('#minimum'),'999');
  await page.uncheck('#hidden-bar'); await page.selectOption('#other','');
  await page.fill('#minimum','1'); await page.fill('#ink','100'); await page.fill('#capacity','51');
  await search(); await status('First 50 tallies; at least one more fits.');
  assert.equal(await rows.count(),50);
  // Cancel synchronously, before any worker response is delivered.
  await page.evaluate(()=>{document.querySelector('form').requestSubmit(); document.querySelector('#cancel').click();});
  await status('Search cancelled.'); assert.equal(await rows.count(),0);
  // Stop on the first certified comparison row, before the final worker event.
  await page.selectOption('#other','half-even');
  await page.evaluate(()=>{
    const status=document.querySelector('#status');
    const observer=new MutationObserver(()=>{
      if(status.textContent.includes('Checked through')) {
        observer.disconnect(); document.querySelector('#cancel').click();
      }
    });
    observer.observe(status,{childList:true});
    document.querySelector('form').requestSubmit();
  });
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Search cancelled. Room sizes'));
  assert.equal(await rows.count(),1);
  assert.deepEqual(await rows.first().locator('td').allTextContents(),['1','1','1']);
  await rows.first().getByRole('button').last().click(); await status('1 possible tally.');
  await page.locator('#back').click();
  assert.match(await page.locator('#status').textContent(),/^Search cancelled.*Checked through 1 voter;/);
  assert.equal(await rows.count(),1);
  // Drill into a live result. Queued worker messages must not replace the
  // detail or revive a later, unobserved verdict after Back.
  await page.evaluate(()=>{
    const box=document.querySelector('#scroll');
    const observer=new MutationObserver(()=>{
      const button=box.querySelector('button');
      if(button){observer.disconnect();button.click();}
    });
    observer.observe(box,{childList:true});
    document.querySelector('form').requestSubmit();
  });
  await status('1 possible tally.'); assert.equal(await page.inputValue('#headcount'),'1');
  await page.keyboard.press('Enter');
  await status('Checked through 1 voter; no result reported beyond that size.');
  assert.match(await page.locator('#status').textContent(),/^Search stopped to inspect a tally/);
  assert.equal(await rows.count(),1); assert.ok(await page.locator('#cancel').isDisabled());
  assert.equal(await page.inputValue('#capacity'),'51');
  await page.fill('#ink',Array(32).fill('1').join(','));
  await page.fill('#capacity','10000'); await page.fill('#minimum','10000');
  await page.check('#hidden-bar'); await page.selectOption('#rule','half-up');
  await page.selectOption('#other',''); await search();
  await status('Showing 50 of '+(100n**32n)+' possible tallies.');
  assert.equal(await rows.count(),50);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.check('#exact'); await page.fill('#headcount','104'); await page.fill('#ink','13');
  await page.selectOption('#other','half-even'); await search(); await status('1 matching room size.');
  assert.match(await page.locator('#status').textContent(),/One tally fits both rules: 14, 90/);
  await page.fill('#ink','11,10'); await page.fill('#headcount','87');
  await page.selectOption('#other','largest-remainder'); await search(); await status('1 matching room size.');
  assert.match(await page.locator('#status').textContent(),/no single tally fits both/);
  await page.fill('#ink','37,36,27'); await page.fill('#headcount','30');
  await page.uncheck('#hidden-bar'); await page.selectOption('#other','');
  await page.selectOption('#rule','largest-remainder-any'); await search(); await status('1 possible tally.');
  await page.locator('#receipt summary').click();
  assert.match(await page.locator('#allocation').innerText(),/Floors \(%\): 36, 36, 26.*awarded to 1, 3.*Tied at the cutoff: 1, 2, 3/);
  await page.uncheck('#exact'); assert.ok(await page.locator('#receipt').isHidden());
  if(process.argv.includes('--sweep')){
    const {compareRooms,comparisonCaption,preview,caption}=await import('./preview.mjs');
    const rules=['half-up','half-even','largest-remainder','largest-remainder-any'];
    let comparisons=0,inspections=0;
    for(const width of [320,960]){
      await page.setViewportSize({width,height:720});
      for(const rule of rules) for(const other of rules) for(const [ink,min,max,otherBar] of [
        ['37, 36, 27',1,30,false],['14,14',999,1000,true],['0, 100',199,201,false],
        ['50, 50',1,150,false],['100.00',8,8,true],['19, 51',7,7,false]
      ]){
        const labels=ink.split(',').map(s=>s.trim()),opts={min,max,rule,otherBar};
        const expected=compareRooms(labels,opts,other);
        await page.evaluate(({ink,min,max,rule,other,otherBar})=>{
          for(const [id,value] of Object.entries({ink,minimum:min,capacity:max,rule,other}))
            document.getElementById(id).value=value;
          document.getElementById('hidden-bar').checked=otherBar;
          document.querySelector('form').requestSubmit();
        },{ink,min,max,rule,other,otherBar});
        await status(comparisonCaption(expected));
        assert.equal(await rows.count(),expected.rows.length);
        comparisons++;
        if(!expected.rows.length) continue;
        const row=expected.rows.at(-1),cells=rows.last().locator('td');
        for(const [i,tally] of [row.left,row.right].entries()){
          if(!tally){assert.equal(await cells.nth(i+1).textContent(),'No fit');continue;}
          const mode=i?other:rule,button=cells.nth(i+1).getByRole('button');
          await button.click();
          const exact=preview(labels,{...opts,min:row.size,max:row.size,rule:mode});
          await status(caption(exact));
          assert.equal(await rows.count(),exact.rows.length);
          assert.deepEqual(await rows.first().locator('td').allTextContents(),[row.size,...tally].map(String));
          assert.equal(await page.inputValue('#rule'),mode);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await page.locator('#back').click();
          await status(comparisonCaption(expected));
          assert.ok(await button.evaluate(b=>b===document.activeElement));
          assert.equal(await page.inputValue('#minimum'),String(min));
          assert.equal(await page.inputValue('#capacity'),String(max));
          assert.equal(await page.inputValue('#other'),other);
          assert.equal(await page.inputValue('#ink'),ink); inspections++;
        }
      }
    }
    console.log({comparisons,inspections});
  }
  assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
  console.log('Offline file: keyboard drill-down and return, live and cancelled comparisons, exact counts, validation and preview caps passed.');
} finally { await b.close(); }
