// Isolated local backend and a routed hosted-origin fixture. Never accesses production accounts.
const assert=require("node:assert/strict"),{createHmac,randomUUID}=require("node:crypto"),{chromium}=require("playwright");
const origin=process.env.FRAME_URL||"http://127.0.0.1:4184",secret=process.env.SESSION_SECRET;
assert(secret&&/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin));
const fixtureUser=(name)=>{const data=Buffer.from(JSON.stringify({id:"fixture-"+randomUUID(),name,provider:"google",exp:Date.now()/1000+600})).toString("base64url");return data+"."+createHmac("sha256",secret).update(data).digest("base64url")};
const q="#smart-quick-list", action=name=>'#smart-quick-preset [data-quick-action="'+name+'"]',country="[data-smart-uniform=country]";
const status=".smart-quick-status";
async function check(browser,hosted=false){
 const context=await browser.newContext({viewport:{width:1440,height:900}}),cookie=fixtureUser(hosted?"Site Fixture":"Cloud Fixture");
 const base=hosted?"https://frame-qa-fixture.chatgpt.site":origin,endpoint=hosted?"/api/presets?tool=smart":"/api/smart/presets";
 const headers={Origin:origin,Cookie:"frame_session="+cookie};
 const api=async(method,body,id,rev)=>{
  const u=new URL(endpoint,origin);if(id)u.searchParams.set("id",id);if(rev)u.searchParams.set("revision",rev);
  const r=await context.request.fetch(u.href,{method,headers,...(body?{data:body}:{})});assert(r.ok(),method+" "+r.status()+" "+await r.text());return r.json();
 };
 const body=(name,c,g)=>{const uniform={values:{country:c,...(g?{gender:g}:{})},enabled:["country",...(g?["gender"]:[])]};return hosted?{name,settings:{legacyUniformOnly:true,uniform}}:{name,...uniform}};
 const a=(await api("POST",body("CH direct fixture","US","MAL"))).preset,b=(await api("POST",body("CP fixture","DE"))).preset;
 if(hosted){
  await context.route("**/*",async route=>{
   const u=new URL(route.request().url());if(u.origin!==base)return route.abort();
   const path=u.pathname+u.search;
   if(u.pathname==="/api/auth/config")return route.fulfill({json:{provider:"chatgpt",user:{id:"fixture",name:"Site Fixture"}}});
   const response=await context.request.fetch(origin+path,{method:route.request().method(),headers:{...headers,...(route.request().postData()?{"Content-Type":"application/json"}:{})},...(route.request().postData()?{data:route.request().postData()}:{})});
   await route.fulfill({response});
  });
 }else await context.addCookies([{name:"frame_session",value:cookie,url:origin}]);
 const page=await context.newPage();page.setDefaultTimeout(12000);const errs=[];page.on("pageerror",e=>errs.push(e.message));
 await page.goto(base+"/#smart");const guest=page.locator("#auth-guest-btn");if(await guest.isVisible())await guest.click();
 await page.locator(q+" option[value='"+a.id+"']").waitFor({state:"attached"});assert.equal(await page.locator(q).inputValue(),"");assert(await page.locator(action("overwrite")).isDisabled());
 await page.locator(q).selectOption(a.id);await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="US");assert(await page.locator("[data-smart-uniform-enable=gender]").isChecked());
 await page.locator(q).selectOption(b.id);await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="DE");assert(!(await page.locator("[data-smart-uniform-enable=gender]").isChecked()));
 assert.equal(await page.locator("dialog[open]").count(),0);
 await page.locator(country).selectOption("FR");
 await page.locator(action("load")).click();
 await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="DE");
 // Real file selection (a user-created 1x1 test PNG), only local preview; no AI/API calls.
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC/sAAAAASUVORK5CYII=","base64");
 await page.locator("#smart-files").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:png});
 await page.locator("[data-smart-id]").first().waitFor({state:"visible"});
 await page.locator(q).selectOption(a.id);await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="US");
 await page.locator(q).selectOption(b.id);await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="DE");
 await page.locator(country).selectOption("FR");
 if(hosted){page.once("dialog",d=>d.dismiss());await page.locator(action("overwrite")).click();}
 else{await page.locator(action("overwrite")).click();await page.locator("#smart-overwrite-dialog").waitFor({state:"visible"});await page.getByRole("button",{name:"取消",exact:true}).click();}
 const read=async id=>hosted?(await api("GET",undefined,id)).preset.settings.uniform:(await api("GET")).presets.find(p=>p.id===id);
 assert.equal((await read(b.id)).values.country,"DE");
 if(hosted){page.once("dialog",d=>d.accept());await page.locator(action("overwrite")).click();}
 else{await page.locator(action("overwrite")).click();await page.locator("#smart-overwrite-dialog").waitFor({state:"visible"});await page.getByRole("button",{name:"覆盖原预设",exact:true}).click();}
 await page.locator(status).filter({hasText:hosted?"已更新":"已覆盖"}).waitFor();assert.equal((await read(b.id)).values.country,"FR");assert.equal((await read(a.id)).values.country,"US");
 await page.locator(action("new")).click();await page.locator(".smart-quick-form input").fill("Inline fixture");await page.locator(".smart-quick-form button[type=submit]").click();await page.locator(".smart-quick-form").waitFor({state:"hidden"});
 const c=await page.locator(q).inputValue();assert(c&&c!==a.id&&c!==b.id);
 page.once("dialog",d=>d.dismiss());await page.locator(action("delete")).click();assert((await api("GET")).presets.some(p=>p.id===c));
 page.once("dialog",d=>d.accept());await page.locator(action("delete")).click();await page.locator(q+" option[value='"+c+"']").waitFor({state:"detached"});
 assert.equal((await api("GET")).presets.length,2);
 await page.locator(q).selectOption(b.id);await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="FR");
 await page.setViewportSize({width:2048,height:1295});await page.locator("#smart-quick-preset").scrollIntoViewIfNeeded();await page.screenshot({path:"/tmp/frame-inline-"+(hosted?"site":"cloud")+".png"});
 await page.setViewportSize({width:390,height:844});await page.locator("#smart-quick-preset").scrollIntoViewIfNeeded();assert(await page.locator("#smart-quick-preset").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await page.reload();await page.locator(q+" option[value='"+b.id+"']").waitFor({state:"attached"});await page.locator(q).selectOption(b.id);await page.waitForFunction(()=>document.querySelector("[data-smart-uniform=country]").value==="FR");assert.deepEqual(errs,[]);
 console.log("PASS",hosted?"Sites routed local backend":"Cloud local backend","direct load, clear stale field, overwrite cancel/confirm, save, delete cancel/confirm, 390 layout, reload");
 await context.close();
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});try{await check(browser);await check(browser,true)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
