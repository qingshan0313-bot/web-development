'use strict';
const ScreenLanguage=(()=>{
 const names={chat:'聊天模拟',home:'主页双列流',inbox:'会话列表',create:'角色创建',call:'通话模拟'};
 const root=document.createElement('div');root.id='screenLanguageControls';root.className='screen-language-controls';
 document.querySelector('.stagehead').insertAdjacentElement('afterend',root);
 const jobs=new WeakMap(), statuses=new WeakMap();
 const language=()=>state.module==='home'?HomeLocale.valid(state.homeLocale):ScreenLocale.locale(state,state.module);
 const sourceLanguageOptions=[['zh-CN','简体中文'],...ScreenLocale.languages];
 let apiKey='',sourceForLocal='en';
 function entries(project){
  const messages=Array.isArray(project.sequence)?project.sequence.flatMap(clip=>clip.messages||[]):
   [...project.messages,...(project.story?.bMessages||[])];
  const dialogue=[...new Set(messages)].filter(message=>!['image','video'].includes(message.type));
  return [{owner:project,key:'intro',label:'角色介绍'},
   ...dialogue.map((owner,index)=>({owner,key:'text',label:'台词 '+(index+1)}))];
 }
 function candidates(project,lang){
  return entries(project).filter(item=>item.owner[item.key]?.trim()&&!ScreenLocale.hasCopy(item.owner,item.key,lang))
   .map(item=>({...item,source:item.owner[item.key],before:item.owner[item.key+'Locales']?.[lang]}));
 }
 async function applyTranslation(method,source,items,key){
  const project=state,lang=language();
  if(!items.length||jobs.has(project)||presetPreviewPage||exporting)return;
  if(source===lang){toast('源语言和成片语言相同，请选择其他源语言。');return;}
  const controller=new AbortController();
  jobs.set(project,controller);
  const notes=statuses.get(project)||new Map();
  statuses.set(project,notes);
  const report=text=>{notes.set(lang,text);if(state===project&&language()===lang)refresh();};
  const settings={source,target:lang,key,signal:controller.signal,
   onDownload:percent=>report('正在下载本地语言包 · '+percent+'%')};
  report((method==='local'?'本地翻译':'联网翻译')+' '+items.length+' 条文案…');
  try{
   const texts=await DialogueTranslation[method](items.map(item=>item.source),settings);
   if(state!==project||project.module!=='chat'||language()!==lang||exporting)
    throw Error('项目、语言或导出状态已改变，未写入译文。');
   const live=new Set(entries(project).map(item=>item.owner));
   const changes=items.flatMap((item,index)=>
    live.has(item.owner)&&item.owner[item.key]===item.source&&item.owner[item.key+'Locales']?.[lang]===item.before
     ? [{item,text:texts[index]}]:[]);
   if(changes.length)StoryEditor.recordCopy();
   for(const {item,text} of changes)ScreenLocale.setCopy(item.owner,item.key,lang,text);
   if(changes.length){
    if(!document.activeElement?.matches('#editor :is(input,textarea,select), #clipPanel :is(input,textarea,select)')){
     StoryEditor.refresh();editor();
    }
    update();
   }
   report(changes.length?'已回填 '+changes.length+' 条译文，原文未改。':'文案已变化，未写入译文。');
  }catch(error){report(error.name==='AbortError'?'已取消翻译，未修改文案。':error.message||'翻译失败，请重试。');}
  finally{jobs.delete(project);if(state===project)refresh();}
 }
 function openOnline(){
  const owner=state,lang=language(),items=candidates(owner,lang);
  if(!items.length||jobs.has(owner))return;
  const dialog=document.createElement('dialog');
  dialog.className='screen-copy-dialog translation-dialog';
  dialog.setAttribute('aria-labelledby','onlineTranslateTitle');
  dialog.innerHTML=`<div class="screen-copy-heading"><h2 id="onlineTranslateTitle">联网翻译</h2><button type="button" data-close>取消</button></div>
   <p class="subtle">仅把下方勾选的文字发送给 Google Cloud Translation，不会发送视频、素材或项目文件。译文只填补当前语言的空缺，不覆盖已有译文。</p>
   <label>原文语言<select data-source><option value="auto">自动识别</option>${sourceLanguageOptions.map(([code,label])=>`<option value="${esc(code)}">${esc(label)}</option>`).join('')}</select></label>
   <label>Google Cloud API 密钥<input type="password" data-api-key autocomplete="off" spellcheck="false" placeholder="已启用 Cloud Translation 的密钥"></label>
   <p class="subtle">密钥仅在当前页面内存保留，刷新后清除；联网调用使用你的 Google Cloud 额度。</p>
   <div class="translation-selection" aria-label="选择要发送的文案">${items.map((item,index)=>`<label class="check"><input type="checkbox" data-item="${index}" checked> <span>${esc(item.label+' · '+item.source.slice(0,85)+(item.source.length>85?'…':''))}</span></label>`).join('')}</div>
   <p class="subtle" role="status" data-error></p>
   <button type="button" class="primary" data-send>发送选中文案并回填</button>`;
  dialog.querySelector('[data-api-key]').value=apiKey;
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-send]').onclick=()=>{
   if(state!==owner||state.module!=='chat'||language()!==lang||exporting){dialog.close();return;}
   const key=dialog.querySelector('[data-api-key]').value.trim();
   const source=dialog.querySelector('[data-source]').value;
   const selected=[...dialog.querySelectorAll('[data-item]:checked')].map(input=>items[Number(input.dataset.item)]);
   const error=!key?'请先填写 Google Cloud API 密钥。':!selected.length?'请至少勾选一条文案。':source===lang?'源语言和成片语言相同。':'';
   if(error){dialog.querySelector('[data-error]').textContent=error;return;}
   apiKey=key;
   dialog.close();
   applyTranslation('online',source,selected,key);
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);dialog.showModal();
 }
 function refresh(){
  const module=state.module;
  root.hidden=Boolean(presetPreviewPage);
  root.dataset.module=module;
  const styleKey=CHStyle.browseKey(module);
  const style=styleKey?CHStyle.browseKind(state[styleKey]):'';
  root.innerHTML=`<label for="recordingLanguage">成片语言</label><select id="recordingLanguage" aria-label="${names[module]}录屏界面语言">${ScreenLocale.languages.map(([id,label])=>`<option value="${id}" ${id===language()?'selected':''}>${esc(label)}</option>`).join('')}</select>${styleKey?`<select data-browse-style aria-label="界面样式"><option value="polybuzz" ${style==='polybuzz'?'selected':''}>PolyBuzz</option><option value="ch" ${style==='ch'?'selected':''}>CH 新版</option><option value="co" ${style==='co'?'selected':''}>CO（Dootchi）</option></select>`:''}<button type="button" data-screen-copy>${module==='chat'?'界面样式与文案':'界面文案'}</button>`;
  if(module==='chat'&&language()!=='en'){
   const lang=language(),active=jobs.has(state);
   const missing=candidates(state,lang).length,status=statuses.get(state)?.get(lang);
   root.insertAdjacentHTML('beforeend',`<div class="screen-content-translation">
    <span role="status">${esc(status||(missing?missing+' 条缺译文，先显示原文':'没有待翻译的台词或介绍'))}</span>
    ${active?'<button type="button" data-translate-cancel>取消翻译</button>':missing?`<label class="translation-source">原文语言<select data-translate-source aria-label="本地翻译原文语言">${sourceLanguageOptions.map(([code,label])=>`<option value="${esc(code)}" ${code===sourceForLocal?'selected':''}>${esc(label)}</option>`).join('')}</select></label><button type="button" data-translate-local>本地翻译</button><button type="button" data-translate-online>联网翻译</button>`:''}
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
  if(event.target.hasAttribute('data-translate-source')){sourceForLocal=event.target.value;return;}
  if(event.target.id!=='recordingLanguage')return;
  jobs.get(state)?.abort();
  stop();Workspace.returnPreview();
  if(state.module==='home')HomeLocale.switchTo(state,event.target.value);
  else ScreenLocale.switchTo(state,state.module,event.target.value);
  StoryEditor.refresh();editor();update();
  toast(state.module==='home'?'已切换录屏界面与内置角色卡文案':'已切换'+names[state.module]+'的录屏语言，其他模块保持原设置');
 };
 root.onclick=event=>{
  if(exporting)return;
  if(event.target.closest('[data-screen-copy]'))openCopy();
  if(event.target.closest('[data-translate-local]'))applyTranslation('local',sourceForLocal,candidates(state,language()));
  if(event.target.closest('[data-translate-online]'))openOnline();
  if(event.target.closest('[data-translate-cancel]'))jobs.get(state)?.abort();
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
 return {refresh,cancel:()=>jobs.get(state)?.abort()};
})();
