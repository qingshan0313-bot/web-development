'use strict';
const ScreenLanguage=(()=>{
 const names={chat:'聊天模拟',home:'主页双列流',inbox:'会话列表',create:'角色创建',call:'通话模拟'};
 const root=document.createElement('div');root.id='screenLanguageControls';root.className='screen-language-controls';
 document.querySelector('.stagehead').insertAdjacentElement('afterend',root);
 const jobs=new WeakMap();
 const statuses=new WeakMap();
 // Frame has no live inbox translation service. Built-in locale copy and manual edits are local.
 const canTranslate=module=>module==='chat';
 const language=()=>state.module==='home'?HomeLocale.valid(state.homeLocale):ScreenLocale.locale(state,state.module);
 function entries(project,module){
  if(module==='inbox')return (project.inboxRows||[]).map(owner=>({owner,key:'message',kind:'inbox',limit:2000}));
  const messages=Array.isArray(project.sequence)?project.sequence.flatMap(clip=>clip.messages||[]):
   [...project.messages,...(project.story?.bMessages||[])];
  return [{owner:project,key:'intro',kind:'intro',limit:12000},
   ...messages.filter(message=>!['image','video'].includes(message.type))
    .map(owner=>({owner,key:'text',kind:'dialogue',limit:12000}))];
 }
 async function translate(force=false){
  const project=state,module=state.module,lang=language();
  if(presetPreviewPage||exporting||!canTranslate(module)||lang==='en')return;
  const key=module+'/'+lang;
  const active=jobs.get(project)||new Set();
  if(active.has(key))return;
  const pending=entries(project,module)
   .filter(item=>item.owner[item.key]?.trim()&&(force||!ScreenLocale.hasCopy(item.owner,item.key,lang)))
   .map(item=>({...item,source:item.owner[item.key],before:item.owner[item.key+'Locales']?.[lang]}));
  if(!pending.length){refresh();return;}
  if(force&&!confirm('从英语原稿重新翻译当前语言的全部 '+pending.length+' 条文案？这会覆盖这一语言的手修译文。'))return;
  const note=statuses.get(project)||new Map();
  statuses.set(project,note);
  jobs.set(project,active);
  active.add(key);
  note.set(key,{text:'正在用豆包翻译 '+pending.length+' 条文案…'});
  refresh();
  try{
   const texts=[];
   for(let i=0;i<pending.length;){
    if(state!==project)return;
    const items=[];
    let size=0;
    while(i<pending.length&&items.length<12&&(!items.length||size+pending[i].source.length<=6500)){
     const {source,kind,limit}=pending[i++];
     size+=source.length;
     items.push({kind,text:source,limit});
    }
    const response=await fetch('./not-connected/translate',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({locale:lang,module,items})});
    const data=await response.json();
    if(!response.ok)throw Object.assign(Error(data.error||'豆包翻译暂时不可用'),{signIn:data.signIn===true});
    if(!Array.isArray(data.texts)||data.texts.length!==items.length||data.texts.some(text=>typeof text!=='string'))throw Error('翻译结果不完整');
    texts.push(...data.texts);
   }
   if(state!==project)return;
   if(exporting||module==='chat'&&project.module!=='chat')throw Error('翻译期间已离开聊天工作区或开始导出，请重新翻译');
   const live=new Set(entries(project,module).map(item=>item.owner));
   const unchanged=item=>live.has(item.owner)&&item.owner[item.key]===item.source&&item.owner[item.key+'Locales']?.[lang]===item.before;
   if(force&&pending.some(item=>!unchanged(item)))throw Error('文案已修改，请重新发起全部翻译');
   const changes=pending.flatMap((item,i)=>unchanged(item)?[{item,text:texts[i]}]:[]);
   if(changes.length&&module==='chat')StoryEditor.recordCopy();
   for(const {item,text} of changes)ScreenLocale.setCopy(item.owner,item.key,lang,text);
   note.delete(key);
   if(changes.length){
    if(project.module===module&&language()===lang&&!document.activeElement?.matches('#editor :is(input,textarea,select), #clipPanel :is(input,textarea,select)')){
     StoryEditor.refresh();
     editor();
    }
    update();
   }
  }catch(error){note.set(key,{text:error.message||'翻译失败，可重试',signIn:error.signIn});}
  finally{
   active.delete(key);
   if(state===project)refresh();
  }
 }
 function refresh(){
  const module=state.module;
  root.hidden=Boolean(presetPreviewPage);
  root.dataset.module=module;
  const styleKey=CHStyle.browseKey(module);
  const style=styleKey?CHStyle.browseKind(state[styleKey]):'';
  root.innerHTML=`<label for="recordingLanguage">成片语言</label><select id="recordingLanguage" aria-label="${names[module]}录屏界面语言">${ScreenLocale.languages.map(([id,label])=>`<option value="${id}" ${id===language()?'selected':''}>${esc(label)}</option>`).join('')}</select>${styleKey?`<select data-browse-style aria-label="界面样式"><option value="polybuzz" ${style==='polybuzz'?'selected':''}>PolyBuzz</option><option value="ch" ${style==='ch'?'selected':''}>CH 新版</option><option value="co" ${style==='co'?'selected':''}>CO（Dootchi）</option></select>`:''}<button type="button" data-screen-copy>${module==='chat'?'界面样式与文案':'界面文案'}</button>`;
  if(canTranslate(module)&&language()!=='en'){
   const lang=language(),key=module+'/'+lang;
   const active=jobs.get(state)?.has(key);
   const source=entries(state,module).filter(item=>item.owner[item.key]?.trim());
   const missing=source.filter(item=>!ScreenLocale.hasCopy(item.owner,item.key,lang)).length;
   const status=statuses.get(state)?.get(key);
   root.insertAdjacentHTML('beforeend',`<div class="screen-content-translation">
      <span role="status">${esc(status?.text||(missing?missing+' 条待翻译，当前以原文预览':source.length?'正在使用已保存的文案':'暂无可翻译的文案'))}</span>
      ${status?.signIn?'<a href="/signin-with-chatgpt?return_to=%2F" target="_top">登录 ChatGPT</a>':''}
      ${missing?`<button type="button" data-translate-missing ${active?'disabled':''}>补译缺失</button>`:''}
      ${source.length?`<button type="button" data-translate-all ${active?'disabled':''}>全部重新翻译</button>`:''}
     </div>`);
  }
  if(exporting)for(const element of root.querySelectorAll('select,button'))element.disabled=true;
 }
 root.onchange=event=>{
  if(exporting)return;
  if(event.target.hasAttribute('data-browse-style')){
   stop();Workspace.returnPreview();PreviewBrowse.reset();
   CHStyle.setBrowse(state,state.module,event.target.value);
   editor();update();return;
  }
  if(event.target.id!=='recordingLanguage')return;
  stop();Workspace.returnPreview();
  if(state.module==='home')HomeLocale.switchTo(state,event.target.value);
  else ScreenLocale.switchTo(state,state.module,event.target.value);
  StoryEditor.refresh();editor();update();
  if(canTranslate(state.module)){translate();return;}
  toast(state.module==='home'?'已切换录屏界面与内置角色卡文案':'已切换'+names[state.module]+'的录屏语言，其他模块保持原设置');
 };
 root.onclick=event=>{
  if(exporting)return;
  if(event.target.closest('[data-screen-copy]'))openCopy();
  if(event.target.closest('[data-translate-missing]'))translate();
  if(event.target.closest('[data-translate-all]'))translate(true);
 };
 function openCopy(){
  const owner=state,module=state.module,lang=language(),home=module==='home';
  const chat=module==='chat';
  const style=chat?state.chatChromeStyle:state[CHStyle.browseKey(module)];
  const skin=style==='ch'?CHStyle:style==='co'?COStyle:null;
  const chatFields=style==='ct'?[...ScreenLocale.ctChatKeys,'intro','free']:
   ScreenLocale.keys.chat.filter(key=>!ScreenLocale.ctChatKeys.includes(key));
  const fields=skin?skin.copyKeys[module]:
   home?['subscriptions','explore','search','forYou','reunited','marriage','workplace']:chat?chatFields:ScreenLocale.keys[module];
  const labels=skin?skin.copyLabels[module]:
   home?['顶部左侧','顶部右侧','搜索提示','推荐分类','重逢分类','婚后恋爱分类','职场分类']:chat?chatFields.map(key=>ScreenLocale.fieldLabels.chat[ScreenLocale.keys.chat.indexOf(key)]):ScreenLocale.fieldLabels[module];
  const getUi=()=>{
   const base=home?{...HomeLocale.ui(state),search:state.homeSearchText??HomeLocale.ui(state).search}:ScreenLocale.ui(state,module);
   return skin?{...base,...skin.copy(state,module)}:base;
  };
  const dialog=document.createElement('dialog');dialog.className=chat?'screen-copy-dialog chat-appearance-dialog':'screen-copy-dialog';dialog.setAttribute('aria-labelledby','screenCopyTitle');
  dialog.innerHTML=`<div class="screen-copy-heading"><h2 id="screenCopyTitle">${names[module]} · ${chat?'界面样式与文案':'界面文案'}</h2><button type="button" data-close-copy>完成</button></div>${chat?ChatAppearancePanel.markup:""}<section data-appearance-section="copy" ${chat?"hidden":""}><p class="subtle">${ScreenLocale.languages.find(([id])=>id===lang)[1]} · 修改即时预览，按模块和语言分别保存。内置翻译可自行调整。</p><div data-copy-fields></div><p role="status" data-copy-status></p><button type="button" data-reset-copy>恢复本语言默认文案</button></section>`;
  function showFields(){const current=getUi();dialog.querySelector('[data-copy-fields]').innerHTML=fields.map((key,i)=>`<label>${labels[i]}<input data-screen-copy-key="${key}" maxlength="240" value="${esc(current[key])}"></label>`).join('');}
  dialog.oninput=event=>{
   const key=event.target.dataset.screenCopyKey;if(!key||state!==owner||exporting||state.module!==module||language()!==lang)return;
   if(skin&&skin.copyKeys[module].includes(key))skin.setCopy(state,module,key,event.target.value);
   else if(home){HomeLocale.setUi(state,key,event.target.value);if(key==='search')state.homeSearchText=event.target.value;}
   else ScreenLocale.setUi(state,module,key,event.target.value);
   update();dialog.querySelector('[data-copy-status]').textContent='已保存当前语言文案';
  };
  dialog.onclick=event=>{
   if(event.target.closest('[data-close-copy]'))dialog.close();
   if(event.target.closest('[data-reset-copy]')&&state===owner&&!exporting&&state.module===module&&language()===lang){
    if(skin)skin.resetCopy(state,module);
    else if(home){if(state.homeUiOverrides)delete state.homeUiOverrides[lang];state.homeSearchText=HomeLocale.ui(state).search;}
    else ScreenLocale.resetUi(state,module,chat?fields:undefined);
    showFields();editor();update();dialog.querySelector('[data-copy-status]').textContent='已恢复当前模块、本语言的默认界面文案';
   }
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});showFields();document.body.append(dialog);dialog.showModal();
  if(chat)ChatAppearancePanel.bind(dialog,owner);
 }
 return {refresh,translate};
})();
