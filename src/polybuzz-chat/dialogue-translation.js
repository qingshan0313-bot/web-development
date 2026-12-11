'use strict';
// Use the browser's on-device Translator or, only on request, Google Cloud Translation.
const DialogueTranslation=(()=>{
 const endpoint='https://translation.googleapis.com/language/translate/v2';
 const targetCode=(tag,cloud=false)=>tag==='zh-TW'?(cloud?'zh-TW':'zh-Hant'):tag==='zh-CN'?(cloud?'zh-CN':'zh-Hans'):tag;
 const validText=value=>typeof value==='string'&&value.trim().length>0;
 function unescapeCloud(value){
  const names={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  return value.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos));/gi,(entity,decimal,hex,named)=>{
   if(named)return names[named.toLowerCase()]??entity;
   const point=decimal?Number(decimal):parseInt(hex,16);
   return point>0&&point<=0x10ffff&&!(point>=0xd800&&point<=0xdfff)?String.fromCodePoint(point):entity;
  });
 }
 async function local(lines,{source,target,api=globalThis.Translator,onDownload=()=>{},signal}){
  if(!api?.create)throw Error('当前浏览器不支持本地翻译。可使用桌面 Chrome，或手动选联网翻译。');
  const options={sourceLanguage:targetCode(source),targetLanguage:targetCode(target),signal,
   monitor(m){m.addEventListener('downloadprogress',e=>onDownload(Math.round(e.loaded*100)));}};
  let translator;
  try{
   // Start from the explicit button click so the browser can request the first model download.
   translator=await api.create(options);
   const results=[];
   for(const line of lines){
    signal?.throwIfAborted();
    const translated=await translator.translate(line,{signal});
    if(!validText(translated))throw Error('有一条本地译文为空，未覆盖现有文案。');
    results.push(translated);
   }
   return results;
  }catch(error){
   if(['NotSupportedError','NotAllowedError','InvalidStateError'].includes(error?.name))
    throw Error('当前浏览器或语种不支持本地翻译，可手动选择联网翻译。');
   throw error;
  }finally{translator?.destroy?.();}
 }
 async function online(lines,{source,target,key,request=globalThis.fetch,signal}){
  if(!key?.trim())throw Error('输入已启用 Cloud Translation 的 Google Cloud API 密钥。');
  const results=[];
  for(let i=0;i<lines.length;){
   signal?.throwIfAborted();
   const batch=[];let length=0;
   while(i<lines.length&&batch.length<12&&(!batch.length||length+lines[i].length<=6500)){
    length+=lines[i].length;batch.push(lines[i++]);
   }
   const body={q:batch,target:targetCode(target,true),format:'text'};
   if(source!=='auto')body.source=targetCode(source,true);
   const response=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key.trim()},
    body:JSON.stringify(body),signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});
   if(!response.ok){
    if([400,401,403].includes(response.status))throw Error('Google 翻译请求未获授权。请检查 API 密钥、网站限制和 Cloud Translation 是否已启用。');
    if(response.status===429)throw Error('Google 翻译额度或频率受限，请稍后重试。');
    throw Error('Google 翻译暂时不可用，请稍后重试。');
   }
   const translations=(await response.json())?.data?.translations;
   if(!Array.isArray(translations)||translations.length!==batch.length||translations.some(item=>!validText(item?.translatedText)))
    throw Error('联网翻译结果不完整，未覆盖现有文案。');
   results.push(...translations.map(item=>unescapeCloud(item.translatedText)));
  }
  return results;
 }
 return {local,online};
})();
if(typeof module!=='undefined')module.exports=DialogueTranslation;
