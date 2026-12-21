const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(3000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await page.goto((process.env.FRAME_URL||'http://127.0.0.1:4317')+'/polybuzz-chat/index.html');
 await page.evaluate(()=>{
   state.messages.forEach((m,i)=>{m.text='Hi. '+i;m.type='text';m.role=i%2?'user':'char';});
   ScreenLocale.switchTo(state,'chat','pt-BR');
   for(const m of state.messages.slice(0,3))ScreenLocale.setCopy(m,'text','pt-BR','Oi. oi.');
   editor();update();
 });
 const texts=()=>page.evaluate(()=>state.messages.map(m=>[m.text,m.textLocales?.['pt-BR']]));
 const before=await texts();
 const open=()=>page.click('[data-search-dialogue]');
 const d=page.locator('#dialogueSearch');
 await page.click('[data-find-missing]');
 assert.ok(await d.locator('[data-missing]').isChecked());
 assert.equal(await d.locator('.ds-results>div').count(),before.length-3);
 await d.locator('[data-missing]').uncheck();
 await d.locator('[type=search]').fill('oi.');
 await d.locator('[type=text]').fill('$&');
 assert.equal(await d.locator('mark').count(),6);
 await d.locator('select').selectOption({index:1});
 assert.equal(await d.locator('mark').count(),4);
 await d.locator('select').selectOption({index:0});
 await d.locator('.ds-results input').first().uncheck();
 await d.locator('[data-apply]').click();
 const after=await texts();
 assert.equal(after.filter(m=>m[1]==='$& $&').length,2);
 assert.deepEqual(after.map(m=>m[0]),before.map(m=>m[0]));
 await page.click('#historyBack');
 assert.deepEqual(await texts(),before);
 await open();
 await d.locator('[data-missing]').check();
 await d.locator('.ds-results button').first().click();
 await page.locator('[data-single-text]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS');
 }finally{await browser.close()}
})();
