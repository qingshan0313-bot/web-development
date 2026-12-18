const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frame-jp-qa-'));const b=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',args:['--mute-audio']});
try{
let pass=0;
const ok=(n)=>{pass++;console.log(pass,n)};
const s=await import(pathToFileURL(path.resolve(__dirname,'../src/playable-scene.js')).href);
const data={brand:'',voices:[],who:'朋',hello:'初めまして',reply:'一緒に話そう',hint:'入力',title:'タイトル',desc:'説明',begin:'始める',cry:'聞いて',ask:'質問の順番',prompt:'どちら',a:'A'.repeat(120),b:'選択 B',ra:'最初 A',rb:'最初 B',join:'次',a2:'次 A',b2:'次 B',ra2:'最後 A',rb2:'最後 B',last:'最後の行',end:'結末',summary:'',tags:'',cta:'続く',android:'javascript:alert(1)'};
const create=async(c,opts={})=>{
 const p=await b.newPage({viewport:{width:321,height:550},...opts});p.setDefaultTimeout(5500);
 const file=path.join(dir,'h5-jp-'+c.mode+'.html');fs.writeFileSync(file,s.buildScene(c));
 await p.addInitScript(()=>{window.cta=[];window.events={};window.mraid={getState:()=> 'default',isViewable:()=>true,addEventListener:(n,f)=>events[n]=f,open:u=>cta.push(u)}});
 await p.context().setOffline(true);await p.goto(pathToFileURL(file).href);return p
};
const go=(p,t)=>p.getByRole('button',{name:t,exact:true});
const r=await create({...data,mode:'rin'});
const input=r.locator('form input');
const kana=r.getByRole('button',{name:'や・ゆ・よ'});
const clickAt=async (dx,dy)=>{const z=await kana.boundingBox();const x=z.x+z.width/2,y=z.y+z.height/2;await r.mouse.move(x,y);await r.mouse.down();await r.mouse.move(x+dx,y+dy);await r.mouse.up()};
await clickAt(18,0);A.equal(await input.inputValue(),'');await clickAt(0,-18);A.equal(await input.inputValue(),'ゆ');await clickAt(0,18);A.equal(await input.inputValue(),'ゆよ');ok('Fix や・ゆ・よ flick mapping, unavailable slots do not insert punctuation');
await go(r,'123').count().then(async count=>{A.equal(count,0);await go(r,'数字と記号のキーボード').press('Enter')});
await go(r,'（').press('Enter');A.equal(await input.inputValue(),'ゆよ（');A.equal(await r.evaluate(()=>document.activeElement.textContent),'（');ok('Brackets available on symbol layout');
await input.fill('x👨‍👩‍👧‍👦');await input.evaluate(i=>i.setSelectionRange(i.value.length,i.value.length));await go(r,'削除').press('Enter');A.equal(await input.inputValue(),'x');ok('Delete one complete emoji grapheme');
await go(r,'あ').press('Enter');await input.fill('abcd');await input.evaluate(i=>i.setSelectionRange(1,3));await go(r,'左へ移動').press('Enter');A.equal(await input.evaluate(i=>i.selectionStart),1);await input.evaluate(i=>i.setSelectionRange(1,3));await go(r,'右へ移動').press('Enter');A.equal(await input.evaluate(i=>i.selectionStart),3);ok('Arrow selection collapses instead of skipping an extra character');
const z=await kana.boundingBox();await r.mouse.move(z.x+z.width/2,z.y+z.height/2);await r.mouse.down();await r.locator('.flick').waitFor();await r.evaluate(()=>dispatchEvent(new Event('blur')));await r.locator('.flick').waitFor({state:'detached'});await r.mouse.up();A.equal(await input.inputValue(),'abcd');ok('Abandoned pointer leaves no floating kana menu or text');
await kana.focus();await kana.press('Enter');A.equal(await r.evaluate(()=>document.activeElement.getAttribute('aria-label')),'や・ゆ・よ');A.equal(await input.inputValue(),'abcやd');ok('Hardware keyboard keeps focus on activated key');
await go(r,'端末のキーボード').click();A.equal(await input.getAttribute('inputmode'),'text');A.equal(await r.locator('.keys').isVisible(),false);await go(r,'かなキーに戻る').click();A.equal(await input.getAttribute('inputmode'),'none');ok('Native keyboard opt-in and return');
await input.fill('入力中');await input.dispatchEvent('compositionstart');await r.locator('form').dispatchEvent('submit');A.equal(await r.locator('.line.me').count(),0);await input.dispatchEvent('compositionend');await go(r,'送信').click();await r.getByText('一緒に話そう',{exact:true}).waitFor();ok('IME never submits the uncommitted candidate');
await input.fill('二番');await go(r,'送信').click();A.equal(await r.evaluate(()=>document.activeElement.textContent),'結末');await go(r,'もう一度').click();A.equal(await input.inputValue(),'');ok('End card focuses title and visible replay restores first composer');
const wav=Buffer.alloc(44+800);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
const q=await create({...data,mode:'branch',voices:['data:audio/wav;base64,'+wav.toString('base64')]},{reducedMotion:'reduce'});
await go(q,'始める').click();await q.waitForTimeout(200);A.equal(await q.locator('.option').count(),0);
await q.getByText(data.ask,{exact:true}).waitFor();await q.locator('.option').first().waitFor();A.equal(await q.locator('section').evaluate(e=>e.scrollWidth<=e.clientWidth),true);ok('Short voice cannot reveal choices before the question; long copy has no horizontal overflow');
A.equal(await q.locator('#art').evaluate(e=>getComputedStyle(e).transform),'none');ok('Reduced motion also suppresses actual camera crop transforms');
await q.locator('.option').first().click();await q.locator('#restart').click();await q.waitForTimeout(1300);A.equal(await q.locator('.line').count(),0);await go(q,'始める').click();await q.locator('.option').first().click();await q.getByText('次 B',{exact:true}).click();await go(q,'続く').click();A.equal(await q.evaluate(()=>cta.length),0);ok('Replay cancels old scheduled replies; malformed store target does not invoke MRAID');
A.equal(pass,12);
}finally{await b.close();fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});

