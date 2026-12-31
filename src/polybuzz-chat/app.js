'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const defaultProjectName='模拟对话01';
const initial={version:1,name:defaultProjectName,module:'chat',character:'Ethan',avatar:'assets/avatar.jpg',userAvatar:'assets/user.jpg',background:'',intro:'An unexpected encounter. A story that starts with you.',greeting:'I was wondering when you would get here.',gender:'Male',history:0,hold:2,fontSize:42,fontWeight:350,bubbleOpacity:78,userOpacity:82,enterDuration:0.45,personFirst:false,bubbleOffset:0,voiceBadge:true,freeBadge:false,translucentFreeBadge:false,chatChromeStyle:'polybuzz',chatBubbleStyle:'polybuzz',chatQuickRepliesVisible:true,scrollSpeed:65,duration:12,messages:[{role:'char',text:'You came back.',type:'text',mode:'pop',delay:.5,cps:14},{role:'user',text:'Were you waiting for me?',type:'text',mode:'pop',delay:1,cps:14},{role:'char',text:'*He puts his phone away, a quiet smile on his face.*\nMaybe. What took you so long?',type:'text',mode:'pop',delay:1.2,cps:14},{role:'user',text:'I have a story to tell you.',type:'text',mode:'pop',delay:1.2,cps:14},{role:'char',text:'Then I’m not going anywhere. Tell me everything.',type:'text',mode:'pop',delay:1.5,cps:14}],homeLocale:'en',homeScrollMode:HomeExplore.playbackDefaults.homeScrollMode,statusTime:'9:41',homeSearchMode:'expanded',homeSearchText:HomeLocale.ui({homeLocale:'en'}).search,cards:HomeExplore.cards(),inboxRows:InboxList.defaults(),inboxScrollMode:'native',inboxUnread:true,browseBackground:'#101011'};
const presetPreviewPage=window.parent!==window&&new URLSearchParams(location.search).has('preset-preview');
if(presetPreviewPage)document.body.classList.add('preset-preview-page');
let state=structuredClone(initial);try{if(!presetPreviewPage){const v=JSON.parse(localStorage.getItem('frame-polybuzz-chat-v1'));if(v?.version===1&&Array.isArray(v.messages))state={...state,...v,name:localDraftName(v.name)}}}catch{}
// Rename the old built-in placeholder only when restoring a browser draft.
function localDraftName(name){
 return name==='PolyBuzz · 对话尾板 01'?defaultProjectName:name;
}
if(HomeExplore.isLegacy(state.cards))state.cards=HomeExplore.cards();
HomeLocale.refresh(state);
state.inboxRows=InboxList.normalize(state.inboxRows);
Object.assign(state,ScreenLocale.normalize(state));
state.story=StoryModel.normalize(state.story);
ProjectMedia.normalize();
let time=0,playing=false,exportView=false,selected=-1,last=0,playFrame=0,exporting=false,cancelled=false;const cache=new Map(),canvas=$('#preview'),ctx=canvas.getContext('2d');
function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',3200)}
let saveTimer=0,inputFrame=0;
function persist(){clearTimeout(saveTimer);saveTimer=0;if(presetPreviewPage)return;window.frameHistory?.capture();try{localStorage.setItem('frame-polybuzz-chat-v1',JSON.stringify(state));$('#saveStatus').textContent='已自动保存至本机'}catch{$('#saveStatus').textContent='存储空间不足，请保存项目文件'}}
let editorReady=false, imageFrame=0;
function imageFor(src){
 if(!src)return null;
 if(!cache.has(src)){
  const im=new Image();
  im.onload=()=>{
   if(!editorReady||imageFrame)return;
   imageFrame=requestAnimationFrame(()=>{imageFrame=0;if(!playing)draw();});
  };
  im.src=src;cache.set(src,im);
 }
 const im=cache.get(src);
 return (im.complete&&im.naturalWidth)||im.tagName==='CANVAS' ? im : null;
}
function typingSeconds(message){
 if(['image','video'].includes(message.type)||message.mode!=='type'||!message.text.length)return 0;
 return Number.isFinite(message.typingDuration)&&message.typingDuration>0
  ? message.typingDuration : [...message.text].length/Math.max(1,message.cps||14);
}
function chatMessageEvents(messages, timing=messages.map(message=>({end:message.at,history:message.history})), floor=0, ceiling=Infinity){
 const events=timing.map(({end,history})=>({start:end,end,history}));
 const indices=events.map((_,index)=>index).filter(index=>!events[index].history&&events[index].end>=floor&&events[index].end<ceiling)
  .sort((a,b)=>events[a].end-events[b].end||a-b);
 let previous=floor;
 for(const index of indices){
  const event=events[index], needed=typingSeconds(messages[index]), available=event.end-previous;
  if(needed>0){
   event.typingMin=previous;
   event.typingNeeded=needed;
   event.typingConflict=needed>available+1e-7;
   if(!event.typingConflict)event.start=Math.max(previous,event.end-needed);
  }
  previous=event.end;
 }
 return events;
}
function schedule(resolve=true){
 let next=0;
 const timing=state.messages.map((message,index)=>{
  const manual=Number.isFinite(message.at)&&message.at>=0;
  if(message.history??(index<state.history&&!manual))return {end:0,history:true};
  const end=manual?message.at:next+Number(message.delay||0)+typingSeconds(message);
  next=Math.max(next,end+entryDuration());
  return {end,history:false};
 });
 return resolve?chatMessageEvents(state.messages,timing):timing;
}
function contentDuration(){
 if(state.module==='call')return CallStudio.plan().end;
 const base=StoryPlayback.active()?StoryPlayback.plan().duration:legacyTotal();
 const overlays=state.module==='chat'?(state.story?.overlays||[]):[];
 const end=overlays.filter(p=>p.design&&p.after==='end').map(p=>p.at+p.duration);
 return end.length?Math.min(base,...end):base;
}
function endHold(){return Math.max(0,Math.min(60,Number(state.endHold)||0))}
function total(){return contentDuration()+(state.module==='chat'?endHold():0)}
function legacyTotal(){
 if(state.module==='chat'&&!state.videoName&&!BackgroundMedia.loaded&&Number.isFinite(state.story?.canvasDuration))return state.story.canvasDuration;
 return state.module==='chat'?Math.max(1,BackgroundMedia.duration(),...state.messages.map(m=>Number(m.speechEnd)||0),Math.max(...state.messages.map(m=>Number(m.bubbleEnd)||0),Math.max(0,...schedule().map(s=>s.end))+entryDuration())+Number(state.endHold===undefined?state.hold||0:0)):Number(state.duration)||(['home','inbox'].includes(state.module)?HomeExplore.playbackDefaults.duration:12)
}
const ftime=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${(t%60).toFixed(1).padStart(4,'0')}`;
function stop(){
 InteractionDesign.silence();playing=false;last=0;
 if(playFrame){cancelAnimationFrame(playFrame);playFrame=0;}
 CallStudio.stopMedia();StoryPlayback.resetPlayback();BackgroundMedia.pause();StoryMedia.pause();ProjectMedia.pause();
 syncPlayButton();
}
const seekControl=$('#seek'), playControl=$('#play'), clock=$('#time');
function setText(element,text){if(element.textContent!==text)element.textContent=text;}
const elapsed=clock.firstElementChild, durationText=clock.lastElementChild;
function syncPlayButton(){
 if(playControl.classList.contains('is-playing')===playing)return;
 const label=playing?'暂停':'播放';
 playControl.classList.toggle('is-playing',playing);
 playControl.setAttribute('aria-label',label);
 playControl.title=label+'（空格）';
}
function sync(){
 const duration=total();
 if(state.module!=='chat')time=Math.min(time,duration);
 if(Number(seekControl.max)!==duration)seekControl.max=duration;
 seekControl.value=time;
 const current=ftime(time), end=ftime(duration);
 setText(elapsed,current);
 setText(durationText,end);
 seekControl.style.setProperty('--progress',duration>0?Math.min(100,100*time/duration)+'%':'0%');
 const description=current+' / '+end;
 if(seekControl.getAttribute('aria-valuetext')!==description)seekControl.setAttribute('aria-valuetext',description);
 syncPlayButton();
 StoryEditor.playhead();CallStudio.playhead();draw();
}
function queueDraftSave(){
 if(presetPreviewPage)return;
 clearTimeout(saveTimer);
 saveTimer=setTimeout(persist,240);
 setText($('#saveStatus'),'正在保存…');
}
function flushDraftSave(){if(saveTimer)persist();}
window.addEventListener('pagehide',flushDraftSave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDraftSave();});
function queueInputUpdate(){
 queueDraftSave();
 if(!inputFrame)inputFrame=requestAnimationFrame(()=>{inputFrame=0;timeline();sync();});
}
function update(){
 if(inputFrame){cancelAnimationFrame(inputFrame);inputFrame=0;}
 persist();timeline();sync();
}
function pageDuration(value){return Math.min(120,Math.max(1,Number(value)||1));}
function field(label,key,value,type='text'){const bounds=key==='duration'?' min="1" max="120" step="any"':'';return `<div class="field"><label for="field-${key}">${label}</label><input id="field-${key}" data-key="${key}" type="${type}"${bounds} value="${esc(value)}"></div>`}
function rolePicker(src,crop,kind='avatar'){
 const card=kind==='card';
 return `<label class="frame-picker file-drop" data-file-drop data-frame-shape="${card?'card':'square'}">
   ${rolePicture(src,crop,kind)}
   <span>${src?'更换':'添加'} · ${card?'3:4':'1:1'}</span>
   <input type="file" accept="image/*" ${card?'data-card-image':'data-inbox-image'} aria-label="${card?'卡片图片':'会话头像'}">
 </label>`;
}
let importingChatBackground=false;
async function addChatBackgroundFile(file){
 if(importingChatBackground||exporting||BackgroundMedia.busy)throw Error('请等当前操作结束再导入背景素材');
 if(ProjectMedia.clips().length>=150)throw Error('时间轴最多容纳 150 个片段');
 if(!file.type.startsWith('image/')&&!file.type.startsWith('video/')&&!/\.(mp4|mov|m4v|webm)$/i.test(file.name))throw Error('请选择图片或视频');
 const project=state;
 importingChatBackground=true;
 try {
  const asset=await ProjectMedia.importFile(file,project);
  if(!asset||state!==project||state.module!=='chat')return;
  if(ProjectMedia.clips().some(clip=>clip.assetId===asset.id)) {
   editor();
   update();
   toast('已恢复背景视频');
   return;
  }
  if(asset.id==='legacy-a'||asset.id==='legacy-b') {
   editor();
   update();
   toast('已恢复背景视频');
   return;
  }
  StoryEditor.addAsset(asset);
  Workspace.refreshAssets();
  toast('素材已加入背景轨');
 } finally {
  importingChatBackground=false;
 }
}
function chatRoles(){
 return [{id:'char',name:state.character||'角色 1',avatar:state.avatar,crop:state.imageCrops?.avatar},...(state.chatRoles||[])];
}
function showChatSpeakerNames(){
 return state.showSpeakerNames??Boolean(state.chatRoles?.length);
}
function chatSpeaker(message){
 return state.chatRoles?.find(role=>role.id===message.speakerId)||
  {id:'char',name:state.character||'角色 1',avatar:state.avatar,crop:state.imageCrops?.avatar};
}
function chatSpeakerKey(message){
 return message.role==='user'?'user':chatSpeaker(message).id;
}
function chatSpeakerName(message){
 return message.role==='user'?'用户':chatSpeaker(message).name;
}
function chatTitle(){
 return state.chatTitle?.trim()||state.character||'';
}
function chatSpeakerOptions(selected){
 return [{id:'user',name:'用户'},...chatRoles()].map(({id,name})=>
  `<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(name)}</option>`).join('');
}
function setChatSpeaker(message,id){
 message.role=id==='user'?'user':'char';
 if(id==='user'||id==='char')delete message.speakerId;
 else message.speakerId=id;
}
function chatFreeBadgeKey(chromeStyle=state.chatChromeStyle){
 return ({ch:'chFreeBadge',co:'coFreeBadge',translucent:'translucentFreeBadge'})[chromeStyle]||'freeBadge';
}
function chatTile(label,key,src,crop){
 const bg=key==='background', extra=key==='role';
 const action=src&&!bg?'更换图片':bg?'添加背景':'上传头像';
 const controls=extra?'data-chat-role-action="crop"':'data-compose="'+key+'"';
 const clear=extra?'data-chat-role-action="clear"':'data-clear="'+key+'"';
 return `<div class="chat-tile ${bg?'portrait':''}">
  <strong>${label} <small>${bg?'9:16':'1:1'}</small></strong>
  <label data-frame-shape="${bg?'portrait':'square'}" class="file-drop ${src?'filled':''}" data-file-drop>
   ${src?(bg?'<img src="'+esc(src)+'" alt="">':rolePicture(src,crop)):''}
   <span class="tile-action"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5"/></svg>${action}</span>
   <input type="file" accept="${bg?'image/*,video/*,.mp4,.mov,.m4v,.webm':'image/*'}" ${extra?'data-chat-role-image':'data-upload="'+key+'"'} aria-label="${label}">
  </label>
  ${bg?`<small>${src?'预览末段 · ':''}图片或视频<br>添加到背景轨</small>`:src?`<div><button type="button" class="small" ${controls}>裁剪</button> <button type="button" class="small" ${clear}>移除</button></div>`:'<small>点击或拖入图片</small>'}
 </div>`;
}
function chatBackgroundTile(){
 const last=ProjectMedia.clips().at(-1);
 const asset=last&&ProjectMedia.find(last.assetId);
 return chatTile('聊天背景','background',last?asset?.thumb||asset?.image:state.background);
}
function refreshChatTiles(){
 if(!['chat','create'].includes(state.module))return;
 const editorRoot=$('#editor');
 const bg=editorRoot.querySelector('.chat-tile.portrait');
 if(bg)bg.outerHTML=chatBackgroundTile();
 for(const image of editorRoot.querySelectorAll('.chat-tile img[data-role-picture]')){
  const id=image.closest('[data-chat-role]')?.dataset.chatRole || (state.module==='create'?'char':null);
  const crop=id?chatRoles().find(role=>role.id===id)?.crop:state.imageCrops?.userAvatar;
  image.dataset.rolePicture=JSON.stringify(crop||null);
  refreshRolePictures(image.parentElement);
 }
}
function chatRoleEditor(){
 const roles=chatRoles();
 return field('聊天标题（可选）','chatTitle',state.chatTitle||'')+
  `<div class="asset-actions chat-role-heading"><strong>聊天角色</strong><button type="button" data-add-chat-role>＋ 新建角色</button></div><div class="chat-gallery"><section class="chat-roles">
  ${roles.map((role,index)=>`<details class="chat-role" ${index===0?'open':''} data-chat-role="${esc(role.id)}">
    <summary>${esc(role.name||'角色 '+(index+1))}</summary>
    ${chatTile('角色头像',role.id==='char'?'avatar':'role',role.avatar,role.crop)}
    ${role.id==='char'?field('角色名称','character',state.character):`<label>角色名称<input data-chat-role-name value="${esc(role.name)}"></label>`}
    ${roles.length>1?'<button type="button" class="small" data-chat-role-action="delete">删除角色</button>':''}
  </details>`).join('')}</section>`;
}
function editChatRole(id){
 const section=$('#editor [data-chat-role="'+id+'"]');
 if(!section)return;
 section.open=true;
 section.querySelector('[data-chat-role-name],[data-key=character]')?.focus();
}
async function uploadChatRoleImage(id,file){
 const owner=state;
 const role=state.chatRoles?.find(item=>item.id===id);
 if(!role||!file||exporting)return;
 const avatar=await readImage(file,true);
 if(state!==owner||exporting||state.module!=='chat'||!state.chatRoles?.includes(role))return;
 role.avatar=avatar;
 delete role.crop;
 editor();
 update();
 editChatRole(id);
}
function deleteChatRole(id){
 const owner=state;
 const roles=chatRoles();
 const remaining=roles.filter(role=>role.id!==id);
 const allMessages=[state.messages,state.story?.bMessages,...(state.sequence||[]).map(clip=>clip.messages)].flatMap(list=>list||[]);
 const affected=allMessages.filter(message=>chatSpeakerKey(message)===id);
 const apply=replacement=>{
  if(state!==owner||exporting||BackgroundMedia.busy)return;
  StoryEditor.recordCast();
  for(const message of affected)setChatSpeaker(message,replacement);
  if(id==='char'){
   const primary=remaining[0];
   state.character=primary.name;
   state.avatar=primary.avatar;
   state.imageCrops??={};
   if(primary.crop)state.imageCrops.avatar=primary.crop;
   else delete state.imageCrops.avatar;
   for(const message of allMessages)if(message.speakerId===primary.id)delete message.speakerId;
   state.chatRoles=remaining.slice(1);
  }else state.chatRoles=remaining.slice(1);
  StoryEditor.refresh();
  editor();
  update();
 };
 if(!affected.length){apply();return;}
 const dialog=document.createElement('dialog');
 dialog.innerHTML=`<form method="dialog"><h2>删除角色</h2><label>${affected.length} 条台词交给<select name="replacement">${remaining.map(role=>
  `<option value="${esc(role.id)}">${esc(role.name)}</option>`).join('')}<option value="user">用户</option></select></label>
  <div class="asset-actions"><button value="cancel">取消</button><button value="delete">转交台词并删除</button></div></form>`;
 dialog.addEventListener('close',()=>{
  if(dialog.returnValue==='delete')apply(dialog.querySelector('select').value);
  dialog.remove();
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
}
$('#editor').addEventListener('input',event=>{
 const input=event.target;
 if(state.module!=='chat'||exporting)return;
 const section=input.closest('[data-chat-role]');
 if(!section)return;
 if(input.hasAttribute('data-chat-role-name')){
  const role=state.chatRoles?.find(item=>item.id===section.dataset.chatRole);
  if(!role||!input.value.trim())return;
  role.name=input.value.trim();
  queueInputUpdate();
 }
 if(input.hasAttribute('data-chat-role-name')||input.dataset.key==='character'){
  section.querySelector('summary').textContent=chatRoles().find(role=>role.id===section.dataset.chatRole).name;
 }
});
$('#editor').addEventListener('change',event=>{
 const input=event.target;
 if(!input.hasAttribute('data-chat-role-name'))return;
 const role=state.chatRoles?.find(item=>item.id===input.closest('[data-chat-role]').dataset.chatRole);
 if(role)input.value=role.name;
});
function entryDuration(){return Math.max(0,Math.min(1.5,Number(state.enterDuration) || 0))}
function rolePicture(src,crop,kind='avatar'){
 if(!src)return '<span class="role-image '+kind+' is-empty" aria-hidden="true">♙</span>';
 const box=JSON.stringify(crop||null);
 return `<span class="role-image ${kind}"><img loading="lazy" decoding="async" src="${esc(src)}" data-role-picture="${esc(box)}" alt=""></span>`;
}
function refreshRolePictures(root){
 for(const image of root.querySelectorAll('img[data-role-picture]')){
  function fit(){
   if(!image.naturalWidth)return;
   const w=100,h=image.parentElement.classList.contains('card')?100*4/3:100;
   const p=imagePlacement(image.naturalWidth,image.naturalHeight,w,h,JSON.parse(image.dataset.rolePicture));
   Object.assign(image.style,{width:p.width+'%',height:p.height/h*100+'%',left:p.x+'%',top:p.y/h*100+'%'});
  }
  if(image.complete)fit();else image.addEventListener('load',fit,{once:true});
 }
}
function editor(){

 let html;
 if(state.module==='chat'){
  html=chatRoleEditor()+chatTile('用户头像','userAvatar',state.userAvatar,state.imageCrops?.userAvatar)+chatBackgroundTile()+'</div>'+
   `<label class="check"><input type="checkbox" data-intro-visible ${compositionOpts().intro?'checked':''}> 显示 Intro</label>
   <label>Intro. 角色介绍<textarea data-key="intro">${esc(chatCopy(state,'intro'))}</textarea></label>${state.chatChromeStyle==='co'?'<label class="check"><input type="checkbox" data-key="coChatMore" '+(state.coChatMore===true?'checked':'')+'> 显示 CO 更多菜单</label>':''}`+BackgroundMedia.videoPreferences();
 }else if(state.module==='inbox'){html=InboxStudio.editorHTML();
 }else if(state.module==='home'){html=`<p class="subtle">可在预览画面内滚轮浏览或按住拖动，查看全部角色；点击播放或导出后沿时间轴自动滑动。</p><div class="row">${field('时长 / 秒','duration',state.duration,'number')}<div class="field"><label for="homeScrollMode">滚动曲线</label><select id="homeScrollMode" data-key="homeScrollMode">${[['native','原生滑动'],['linear','匀速'],['accelerating','先慢后快']].map(([value,label])=>`<option value="${value}" ${HomeExplore.scrollMode(state.homeScrollMode)===value?'selected':''}>${label}</option>`).join('')}</select></div></div><section class="home-settings"><p class="subtle">原生滑动会模拟多次上划和松手后的惯性减速。展开的搜索框随首次上划收起，分类栏随后固定在顶部。</p>${field('状态栏时间','statusTime',state.statusTime||'9:41')}<label>搜索栏状态<select data-key="homeSearchMode"><option value="expanded" ${state.homeSearchMode!=='compact'?'selected':''}>展开搜索框</option><option value="compact" ${state.homeSearchMode==='compact'?'selected':''}>仅搜索图标</option></select></label>${field('搜索框文字','homeSearchText',state.homeSearchText??HomeLocale.ui(state).search)}${state.homeStyle==='co'?'<label class="check"><input type="checkbox" data-key="coHomeFilterOpen" '+(state.coHomeFilterOpen===true?'checked':'')+'> 展开 CO 筛选菜单</label>':HomeLocale.editor(state)}<button id="restoreExplore" class="wide">载入本期 8 张角色卡预设</button><p class="subtle">载入会替换当前角色卡；可先保存项目。</p></section>`+state.cards.map((c,i)=>`<div class="message" data-card="${i}"><div class="role-edit-top">${rolePicker(c.image,c.crop,'card')}<label>角色姓名<input data-card-key="name" value="${esc(c.name)}"></label></div><div class="asset-actions role-edit-actions"><button type="button" data-card-crop ${c.image?'':'disabled'}>裁剪角色图</button><button type="button" data-card-image-picker>从素材区换图</button><button type="button" data-share-role-image ${c.image?'':'disabled'}>加入项目素材</button></div><label>一句话剧情简介</label><textarea data-card-key="description">${esc(c.description)}</textarea><label>标签（用 · 分隔）</label><input data-card-key="tag" value="${esc(c.tag)}"><p class="subtle">角色图统一 3:4 裁剪展示；卡片高度随简介和标签自动变化。</p><label>互动量（展示值）</label><input data-card-key="interactions" value="${esc(c.interactions||'0')}"><button class="small" data-remove-card>删除卡片</button></div>`).join('')+`<button id="addCard" class="wide">＋ 添加角色卡</button>`
 }else if(state.module==='create'){html=chatTile('角色头像','avatar',state.avatar,state.imageCrops?.avatar)+field('角色名称','character',state.character)+`<label for="create-gender">性别</label><select id="create-gender" data-key="gender">${[['Male','男性'],['Female','女性'],['Non-binary','非二元']].map(([v,label])=>`<option value="${v}" ${v===state.gender?'selected':''}>${label}</option>`).join('')}</select><label for="create-intro">公开介绍</label><textarea id="create-intro" data-key="intro">${esc(state.intro)}</textarea><label for="create-greeting">开场白</label><textarea id="create-greeting" data-key="greeting">${esc(state.greeting)}</textarea>${field('动画时长 / 秒','duration',state.duration,'number')}<p class="subtle">播放时依次模拟填写名称、介绍与开场白，自动滚动表单。</p>`
 }else html=CallStudio.editor();
 $('#editor').innerHTML=html;
 $('#projectName').value=state.name;
 document.body.dataset.studioModule=state.module;
 for(const button of moduleButtons){
  const active=button.dataset.module===state.module;
  button.classList.toggle('active',active);
  button.setAttribute('aria-pressed',String(active));
 }
 Workspace.afterEditor();
 timeline();
}
function timeline(){StoryEditor.render();Workspace.layers();CallStudio.timeline();if(state.module==='call')return;$('#timelineTitle').textContent=state.module==='chat'?'时间轴':'页面时间轴';if(state.module==='chat'){$('#timelineHint').textContent='拖动边缘裁剪 · 拖动消息调时';return}const list=state.module==='chat'?schedule():[{start:0,end:total()}];$('#tracks').innerHTML=list.map((s,i)=>`<button data-jump="${i}" style="flex:${Math.max(.6,s.end-s.start+.5)}" title="${state.module==='chat'?esc(state.messages[i].text):'页面动画'}">${s.history?'历史':ftime(s.start)} · ${state.module==='chat'?esc(state.messages[i].text.slice(0,10)):(state.module==='home'?'页面滚动':state.module==='inbox'?'列表滑动':'填写动画')}</button>`).join('');$('#timelineHint').textContent=state.module==='chat'?'点击片段定位':'自动播放页面动画'}
async function readImage(file,compact=false){if(!file||!file.type.startsWith('image/'))throw Error('请选择图片文件');if(file.size>15*1024*1024)throw Error('请选择 15 MB 以内的图片');return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),ratio=Math.min(1,1600/Math.max(im.width,im.height));c.width=im.width*ratio;c.height=im.height*ratio;c.getContext('2d').drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL(compact?'image/webp':'image/png',.9))};im.onerror=()=>reject(Error('图片无法读取'));im.src=r.result};r.readAsDataURL(file)})}
$('#editor').addEventListener('input',e=>{const t=e.target,box=t.closest('[data-index]');if(t.dataset.msg==='at'&&box){const m=state.messages[box.dataset.index];m.at=t.value===''?null:Math.min(3600,Math.max(0,Number(t.value)));m.alignment='manual';queueInputUpdate();return}if(t.dataset.key==='intro'&&state.module==='chat'){ScreenLocale.setCopy(state,'intro',ScreenLocale.locale(state,'chat'),t.value);queueInputUpdate();return}if(t.dataset.key){const numeric=['history','hold','fontSize','fontWeight','duration','scrollSpeed','bubbleOpacity','userOpacity','enterDuration'];state[t.dataset.key]=t.type==='checkbox'?t.checked:numeric.includes(t.dataset.key)?Math.max(0,Number(t.value)):t.value;state.history=Math.min(state.messages.length,Math.floor(state.history));state.fontSize=Math.max(22,Math.min(60,state.fontSize));state.duration=pageDuration(state.duration);state.bubbleOpacity=Math.max(0,Math.min(100,state.bubbleOpacity));state.userOpacity=Math.max(0,Math.min(100,state.userOpacity));state.enterDuration=Math.max(0,Math.min(1.5,state.enterDuration));if(t.type==='range')t.parentElement.querySelector('output').textContent=t.value+'%';queueInputUpdate()}else if(t.dataset.msg&&box){if(t.dataset.msg==='text'&&state.messages[box.dataset.index].alignment)state.messages[box.dataset.index].alignment='stale';state.messages[box.dataset.index][t.dataset.msg]=t.type==='checkbox'?t.checked:['delay','cps'].includes(t.dataset.msg)?Math.max(t.dataset.msg==='cps'?1:0,Math.min(80,Number(t.value))):t.value;queueInputUpdate();if(['type','role'].includes(t.dataset.msg))editor()}else if(t.dataset.cardKey){const index=t.closest('[data-card]').dataset.card;state.cards[index][t.dataset.cardKey]=t.value;if(t.dataset.cardKey==='name')$('#editor [data-select-card="'+index+'"] .role-name').textContent=t.value||'未命名角色';queueInputUpdate()}});
$('#editor').addEventListener('change',async e=>{if(e.target.hasAttribute('data-inbox-image'))return;const t=e.target;
 flushDraftSave();
 try{if(t.type==='file'&&t.id!=='backgroundVideo'&&t.id!=='transcriptFile'){const file=t.files[0];
 if(!file)return;
 if(t.dataset.upload==='background'){
  try { await addChatBackgroundFile(file); } finally { t.value=''; }
  return;
 }
 if(t.hasAttribute('data-chat-role-image')){await uploadChatRoleImage(t.closest('[data-chat-role]').dataset.chatRole,file);return;}
 if(t.hasAttribute('data-card-image')){
  const owner=state,card=state.cards[+t.closest('[data-card]').dataset.card],data=await readImage(file,true);
  if(state!==owner||!state.cards.includes(card)||exporting)return;
  card.image=data;delete card.crop;if(state.module==='home')editor();update();return;
 }
 const data=await readImage(file);if(t.dataset.upload){state[t.dataset.upload]=data;if(state.imageCrops)delete state.imageCrops[t.dataset.upload]}else if(t.hasAttribute('data-message-image'))state.messages[t.closest('[data-index]').dataset.index].image=data;else state.cards[t.closest('[data-card]').dataset.card].image=data;editor();update()}}catch(err){toast(err.message)}});
$('#editor').addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button||exporting)return;
 if(button.hasAttribute('data-add-chat-role')){
  const names=new Set(chatRoles().map(role=>role.name));
  let number=chatRoles().length+1;
  while(names.has('角色 '+number))number++;
  const role={id:'npc-'+crypto.randomUUID(),name:'角色 '+number,avatar:''};
  (state.chatRoles??=[]).push(role);
  editor();update();editChatRole(role.id);
  return;
 }
 if(button.dataset.chatRoleAction){
  const id=button.closest('[data-chat-role]').dataset.chatRole;
  if(button.dataset.chatRoleAction==='delete'){if(!BackgroundMedia.busy)deleteChatRole(id);return;}
  const role=state.chatRoles.find(item=>item.id===id);
  if(button.dataset.chatRoleAction==='crop'){
   const src=role.avatar,owner=state;
   chooseImageComposition(src,'avatar',role.crop).then(crop=>{
    if(crop&&state===owner&&state.chatRoles?.includes(role)&&role.avatar===src){role.crop=crop;refreshChatTiles();update();}
   }).catch(error=>toast(error.message));
   return;
  }
  role.avatar='';
  delete role.crop;
  editor();update();editChatRole(id);
  return;
 }
 if(button.dataset.compose){editImageComposition(button.dataset.compose);return;}
 if(button.dataset.clear){
  state[button.dataset.clear]='';
  if(state.imageCrops)delete state.imageCrops[button.dataset.clear];
 }else if(button.id==='restoreExplore'){
  if(!confirm('载入本期预设会替换当前全部角色卡，是否继续？'))return;
  state.cards=HomeExplore.cards();const locale=state.homeLocale||'en';state.homeLocale='en';state.homeSearchText=HomeLocale.ui({homeLocale:'en'}).search;HomeLocale.switchTo(state,locale);Object.assign(state,HomeExplore.playbackDefaults);state.durations??={};state.durations.home=state.duration;time=0;toast('已载入本期 8 张角色卡');
 }else if(button.id==='addCard'){
  if(state.cards.length>=100){toast('最多 100 张角色卡');return;}
  state.cards.push({name:'New character',description:'Write their story.',image:'assets/explore-6.webp',tag:'Friendly',interactions:'0'});
  Workspace.selectCard(state.cards.length-1);
 }else if(button.hasAttribute('data-remove-card')){
  state.cards.splice(Number(button.closest('[data-card]').dataset.card),1);
 }else return;
 editor();update();
});
function rr(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()}
function text(c,s,x,y,size=34,color='#eee',weight='400'){c.font=`${weight} ${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,state.module)}`;c.fillStyle=color;c.fillText(s,x,y)}
function wrap(c,s,max,size=34){c.font=`${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,state.module)}`;let lines=[];for(const part of String(s).split('\n')){let line='';const tokens=part.match(/\S+\s*|\s+/gu)||[''];for(const token of tokens){if(c.measureText(line+token).width<=max){line+=token;continue}if(line){lines.push(line.trimEnd());line=''}if(c.measureText(token).width<=max)line=token;else for(const ch of token){if(c.measureText(line+ch).width>max){lines.push(line);line=''}line+=ch}}lines.push(line.trimEnd())}return lines}
function lines(c,s,x,y,width,size=34,color='#ddd',lineheight=1.45){const ls=wrap(c,s,width,size);ls.forEach((l,i)=>text(c,l,x,y+i*size*lineheight,size,color));return ls.length*size*lineheight}
async function editImageComposition(key){
 if(exporting || document.querySelector('.image-compose'))return;
 const project=state, src=project[key];
 if(!src)return;
 try{
   const crop=await chooseImageComposition(src,key,project.imageCrops?.[key]);
   if(!crop || state!==project || state[key]!==src)return;
   (state.imageCrops ??= {})[key]=crop;
   refreshChatTiles();update();
 }catch(e){toast(e.message||'无法读取图片')}
}
function pic(c,src,x,y,w,h,r=18,crop){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();const im=imageFor(src);if(im){const p=imagePlacement(im.naturalWidth||im.width,im.naturalHeight||im.height,w,h,crop);c.drawImage(im,x+p.x,y+p.y,p.width,p.height)}else{c.fillStyle='#34303e';c.fillRect(x,y,w,h);text(c,'P',x+w*.32,y+h*.65,w*.45,'#b5a3f3','600')}c.restore()}
function status(c){const value=/^\d{1,2}:\d{2}$/.test(state.statusTime||'')?state.statusTime:'9:41';text(c,value,49,58,34,'#f5f5f7','500');c.save();c.strokeStyle='#f5f5f7';c.lineWidth=3;c.lineCap='round';for(let i=0;i<4;i++)rr(c,885+i*10,57-(i+1)*6,6,(i+1)*6,1.5,'#f5f5f7');[11,19,27].forEach(r=>{c.beginPath();c.arc(963,60,r,-2.35,-.79);c.stroke()});rr(c,960,55,6,5,3,'#fff');c.beginPath();c.roundRect(1000,34,45,24,6);c.stroke();rr(c,1049,41,3,10,1,'#ddd');rr(c,1004,38,36,16,3,'#eee');c.restore()}

function homebar(c){rr(c,390,1889,300,10,5,'#eee')}
function keyboard(c,draft,chromeStyle=state.chatChromeStyle){rr(c,0,1235,1080,685,0,'#242426');if(chromeStyle==='ch')CHStyle.chatInput(c,1251,draft,100);else if(chromeStyle==='translucent')translucentChatInput(c,1251,draft,100);else if(chromeStyle==='co')COStyle.chatInput(c,1251,draft,100);else if(chromeStyle==='ct')ctChatInput(c,1251,draft,100);else{rr(c,36,1251,1008,100,28,'#454348');text(c,draft.length>42?'…'+draft.slice(-42):draft,64,1315,32,'#fff');text(c,'↑',987,1319,45,'#b6a5ff','600');}text(c,'"'+draft.split(' ').at(-1).slice(-15)+'"',150,1408,28);text(c,'I',523,1408,28);text(c,'the',830,1408,28);[['qwertyuiop',36,1460,94],['asdfghjkl',87,1567,94],['zxcvbnm',185,1674,94]].forEach(([keys,x,y,w])=>{[...keys].forEach((k,i)=>{rr(c,x+i*101,y,w,87,12,'#68686b');text(c,k,x+i*101+30,y+58,43)})});rr(c,22,1674,125,87,12,'#424246');text(c,'⇧',65,1735,48);rr(c,933,1674,125,87,12,'#424246');text(c,'⌫',966,1735,42);rr(c,22,1782,150,80,12,'#424246');text(c,'123',65,1834,32);rr(c,185,1782,150,80,12,'#424246');text(c,'☺',235,1837,36);rr(c,348,1782,435,80,12,'#68686b');text(c,'space',520,1835,31);rr(c,796,1782,262,80,12,'#424246');text(c,'return',880,1835,31);homebar(c)}
function opts(){return {hideCallTimer:$('#hideCallTimer').checked,...compositionOpts(),scope:$('#exportScope').value,transparent:$('#transparent').checked,nav:$('#showNav').checked,bubbles:$('#showBubbles').checked,avatars:$('#showAvatars').checked,input:$('#showInput').checked,intro:$('#showIntro').checked}}
const fullOpts={scope:'full',transparent:false,nav:true,bubbles:true,avatars:true,input:true,intro:true};
function compositionOpts(){return {...fullOpts,...state.layers?.[state.module]}}
function chatContent(plan, segment) {
 if(!segment)return {messages:state.messages,events:schedule(),shift:0,intro:true};
 const source=segment.source-(segment.offset??0);
 const upper=source+segment.end-segment.start;
 const ceiling=segment.end===plan.duration?upper+1e-7:upper;
 if(segment.kind==='clip'){
  const messages=ProjectMedia.messages(segment,plan);
  return {messages,events:chatMessageEvents(messages,undefined,source,ceiling),shift:source-segment.start,
   intro:plan.segments.find(item=>item.kind==='clip')?.id===segment.id};
 }
 if(segment.kind==='b'){
  const messages=state.story.bMessages.filter(message=>message.at>=plan.b.start&&message.at<=plan.b.end);
  return {messages,events:chatMessageEvents(messages,undefined,source,ceiling),shift:source-segment.start,intro:false};
 }
 const timing=schedule(false),cutoff=plan.cut?.at??plan.a.end;
 const indices=timing.map((_,i)=>i).filter(i=>timing[i].history ||
  (timing[i].end+plan.baseStart>=plan.a.start&&timing[i].end+plan.baseStart<=cutoff));
 const messages=indices.map(i=>state.messages[i]);
 return {messages,events:chatMessageEvents(messages,indices.map(i=>timing[i]),source-plan.baseStart,ceiling-plan.baseStart),
  shift:source-segment.start-plan.baseStart,intro:true};
}

function render(c,t,o,hit,realtime=false){
 if(state.module==='call')return CallStudio.render(c,t,o.hideCallTimer);
 if(state.module==='chat'&&endHold())t=Math.min(t,Math.max(0,contentDuration()-.001));
 const chat=state.module==='chat';
 const point=chat&&(StoryPlayback.active()||t>total())
  ? (t>total()?{kind:'gap',source:0}:StoryPlayback.position(t)):null;
 const frame=!exporting?StoryEditor.point():null;
 const overlay=chat&&!frame&&point?.kind!=='pause'&&o.interaction!==false?StoryPlayback.overlayAt(t,total()):null;
 const source=frame||point;
 const background=chat&&!o.transparent&&o.background!==false?StoryPlayback.backgroundFrame(source,realtime):null;
 if(exporting&&background&&!background.ready){
  if(realtime)return;
  throw Error('背景帧尚未就绪，请重试导出');
 }
 c.clearRect(0,0,1080,1920);
 c.save();
 if(!o.transparent && o.background!==false){
  const browseBG=['home','inbox'].includes(state.module)&&/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011';
  const chBrowse=state.module==='home'&&state.homeStyle==='ch'||state.module==='inbox'&&state.inboxStyle==='ch';
  const coBrowse=state.module==='home'&&state.homeStyle==='co'||state.module==='inbox'&&state.inboxStyle==='co';
  c.fillStyle=point?.kind==='gap'?'#000':chBrowse?CHStyle.background(state):coBrowse?COStyle.browseBackground(state):browseBG;
  c.fillRect(0,0,1080,1920);
  if(chat){
   c.save();
   if(!frame&&point?.kind==='pause'){
    const ramp=easeOut(point.offset/.24);
    const exit=point.pause.after==='end'?1:1-easeOut((point.offset-point.pause.duration+.24)/.24);
    if(ramp*exit>0)c.filter='blur('+12*ramp*exit+'px)';
   }
   if(background.image)c.drawImage(background.image,0,0);
   c.restore();
  }
 }
 if(chat){
  if(frame){
   if(o.nav)chatHeader(c,o.chromeStyle,o.avatars);
   if(o.input)chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);
  }else if(point?.kind==='pause'){
   if(o.interaction!==false){renderInteractionChat(c,t,point,o);StoryPlayback.renderPause(c,point,o,hit);}
   else {if(o.nav)chatHeader(c,o.chromeStyle,o.avatars);if(o.input)chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);}
  }else if(overlay){
   renderInteractionChat(c,t,point?{...point,pause:overlay.pause}:overlay,o);StoryPlayback.renderPause(c,overlay,o,hit);
  }else if(point?.kind!=='gap'){
   const plan=point?StoryPlayback.plan():null;
   const content=chatContent(plan,point);
   const chatTime=point?point.source-(point.kind==='a'?plan.baseStart:0):t;
   renderChat(c,chatTime,{...o,intro:content.intro&&o.intro,coOpening:content.intro},hit,content.messages,content.events);
  }
  if(!frame&&o.text!==false){
   const overlayText=StoryPlayback.overlayAt(t,total(),true);
   if(overlayText)StoryPlayback.renderPause(c,overlayText,o,hit);
  }
 }else if(state.module==='home')renderHome(c,t,o,hit);
 else if(state.module==='inbox')InboxList.draw(c,t,o,hit);
 else renderCreate(c,t,o);
 c.restore();
}
function renderInteractionChat(c,t,point,o){
 const p=point.pause;if(!p?.design?.showChat)return;
 const plan=StoryPlayback.plan();let underlying=point;
 if(point.kind==='pause'){
  const previous=plan.segments.filter(s=>!s.pause&&s.start<point.start).at(-1);
  if(!previous)return;
  underlying={...previous,source:previous.source+previous.end-previous.start-.001};
 }
 const content=chatContent(plan,underlying);
 const source=underlying.source??t;
 renderChat(c,source-(underlying.kind==='a'?plan.baseStart:0),{...o,nav:false,input:false,intro:false},undefined,content.messages,content.events);
}
// Pure time-based animation: scrubbing, PNG sequences and video share the same positions.
function easeOut(v){v=Math.max(0,Math.min(1,v));return 1-Math.pow(1-v,3)}
function entryProgress(t,event,duration=entryDuration()){return event.history||duration===0?1:easeOut((t-event.end)/duration)}
function richRuns(value){const runs=[];const pattern=/\*([^*]+)\*/g;let at=0,m;while((m=pattern.exec(value))){if(m.index>at)runs.push({text:value.slice(at,m.index),italic:false});runs.push({text:m[1],italic:true});at=pattern.lastIndex}if(at<value.length)runs.push({text:value.slice(at),italic:false});return runs}
function richFont(c,size,italic){c.font=`${italic?'italic ':''}${state.fontWeight||350} ${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,state.module)}`}
function richLines(c,value,max,size){const rows=[{runs:[],width:0}];function next(){rows.push({runs:[],width:0})}function add(value,italic){if(!value)return;let row=rows.at(-1);if(!row.runs.length)value=value.replace(/^ +/,'');if(!value)return;richFont(c,size,italic);const width=c.measureText(value).width;const last=row.runs.at(-1);if(last&&last.italic===italic){last.text+=value;last.width+=width}else row.runs.push({text:value,italic,width});row.width+=width}
for(const run of richRuns(value)){const tokens=run.text.match(/\n|[^\S\n]+|[^\s]+/gu)||[];for(const token of tokens){if(token==='\n'){next();continue}richFont(c,size,run.italic);const width=c.measureText(token).width;if(rows.at(-1).width+width<=max){add(token,run.italic);continue}if(/^\s+$/.test(token)){next();continue}if(width<=max){if(rows.at(-1).width)next();add(token,run.italic);continue}for(const ch of token){richFont(c,size,run.italic);if(rows.at(-1).width+c.measureText(ch).width>max)next();add(ch,run.italic)}}}return rows}
function paintRich(c,rows,x,y,size,colors=['#f1eef5','#b5b2b8']){rows.forEach((row,i)=>{let xx=x;for(const run of row.runs){richFont(c,size,run.italic);c.fillStyle=colors[run.italic?1:0];c.fillText(run.text,xx,y+i*size*1.45);xx+=run.width}})}
function voiceTab(c,x,y,icon,free){if(!icon&&!free)return;c.save();c.translate(x,y);c.scale(.85,.85);const w=icon&&free?139:icon?110:105;rr(c,0,0,w,58,[29,29,29,0],'#9785ff');if(icon){
// Reference: small inward wedge and two compact, bold sound arcs. No speaker box.
c.fillStyle='#171327';c.beginPath();c.moveTo(23,30);c.lineTo(29,24);c.lineTo(29,36);c.closePath();c.fill();c.strokeStyle='#171327';c.lineWidth=4.6;c.lineCap='round';[14,23].forEach(r=>{c.beginPath();c.arc(22,30,r,-.62,.62);c.stroke()})}
if(free)ScreenLocale.text(c,state,'chat',ScreenLocale.ui(state,'chat').free,icon?65:23,29,23,'#55448e',500,icon?65:75);c.restore()}

function keyboardAmount(t,sc){let amount=0;for(const event of sc){if(event.start>=event.end||t<event.start||t-event.end>=.28)continue;const rise=easeOut((t-event.start)/.22),fall=1-easeOut((t-event.end)/.28);amount=Math.max(amount,Math.min(rise,fall))}return amount}
// Fade a whole row before any of it crosses the top of the chat area.
function personFirstFade(y, top, fadeDistance=36){
 return Math.max(0,Math.min(1,(y-top)/fadeDistance));
}
function bubbleOffset(value){return Number.isFinite(value)?Math.max(-900,Math.min(state.bubbleAnchor==='safe'?390:24,value)):0}
function chatCopy(owner,key='text'){
 return ScreenLocale.copy(owner,key,ScreenLocale.locale(state,'chat'));
}
// Cache only stable text geometry. Media size can change as an image finishes
// decoding, so media stays in the per-layout cache.
let messageGeometry=new WeakMap();
document.fonts?.addEventListener('loadingdone',()=>{messageGeometry=new WeakMap();StoryEditor.render();draw();});
const eventOrderCache=new WeakMap();
function chatEventOrder(events){
 let cached=eventOrderCache.get(events);
 if(!cached){
  const key=i=>events[i].history?-Infinity:events[i].end;
  const indices=events.map((_,i)=>i).sort((a,b)=>{
   const ka=key(a),kb=key(b);
   return ka===kb?a-b:ka-kb;
  });
  cached={indices,ranks:new Map(indices.map((i,rank)=>[i,rank])),
   ends:indices.map(key),introFadeAt:indices.filter(i=>!events[i].history).map(i=>events[i].end)[2]};
  eventOrderCache.set(events,cached);
 }
 return cached;
}
function chatLayout(c,t,o,messages,sc,metrics=new Map()){
 let typing=-1;
 if(o.input)sc.forEach((event,i)=>{if(t>=event.start&&t<event.end)typing=i;});
 const personFirst=!o.styleSample&&state.personFirst===true;
 const limit=o.styleSample?0:state.bubbleLimit===undefined?(personFirst?3:0):(['1','2','3'].includes(String(state.bubbleLimit))?Number(state.bubbleLimit):0);
 const bubbleStyle=o.bubbleStyle??state.chatBubbleStyle;
 const ch=bubbleStyle==='ch';
 const co=bubbleStyle==='co',ct=bubbleStyle==='ct';
 const rounded=bubbleStyle==='translucent'||ch||co;
 const chromeStyle=o.chromeStyle??state.chatChromeStyle;
 const chHeader=chromeStyle==='ch',coHeader=chromeStyle==='co',ctHeader=chromeStyle==='ct';
 const showFree=state[chatFreeBadgeKey(o.chromeStyle)]===true;
 const showVoice=state.voiceBadge!==false;
 const kAmount=o.input?keyboardAmount(t,sc):0;
 const restingBase=o.input?chatInputRestingBase(o.chromeStyle,o.quickRepliesVisible):1830;
 const base=restingBase+(1215-restingBase)*kAmount;
 const anchor=!o.styleSample&&state.bubbleAnchor==='safe'?Math.min(base,RecognitionAppearance.safeBottom):base;
 const bottom=anchor+(o.styleSample?0:bubbleOffset(state.bubbleOffset)),top=o.nav?(coHeader?224:ctHeader?203:chHeader?192:145):50,font=state.fontSize*(co?1.15:1);
 const available=Math.max(0,bottom-top);
 const {indices:ordered,ranks,ends,introFadeAt}=chatEventOrder(sc);
 let low=0,high=ends.length;
 while(low<high){
  const mid=(low+high)>>>1;
  if(ends[mid]<=t)low=mid+1;
  else high=mid;
 }
 const visible=ordered.slice(limit?Math.max(0,low-limit):0,low);
 const opening=co&&o.coOpening!==false&&messages[ordered[0]]?.role==='char'?ordered[0]:-1;
 const grouped=co||Boolean(state.chatRoles?.length);
 const showNames=o.bubbles&&showChatSpeakerNames();
 const tailLines=o.styleSample?0:Math.floor(Number(state.historyTailLines)||0);
 const geometry=[font,state.fontWeight,ScreenLocale.fontFamily(state,state.module),bubbleStyle,showVoice,showFree,showNames,!!o.bubbles,tailLines].join('|');
 function measureMessage(i){
  const m=messages[i];
  let measure=metrics.get(m);
  if(!measure){
   const media=typeof ChatAttachments!=='undefined'&&ChatAttachments.isMedia(m);
   const copy=media?'':chatCopy(m);
   const geometryKey=geometry+'|'+m.role+'|'+m.type+'|'+Boolean(sc[i].history);
   const cached=media?null:messageGeometry.get(m);
   if(cached?.key===geometryKey&&cached.copy===copy){
    metrics.set(m,cached.measure);
    return cached.measure;
   }
   const dimensions=media?ChatAttachments.measure(m):null;
   const allRows=media?[]:co?COStyle.messageRows(c,copy,680,font):richLines(c,copy,ct?800:ch?742:rounded?716:696,font);
   const rows=sc[i].history&&tailLines>0?allRows.slice(-tailLines):allRows;
   const badge=!media&&m.role==='char'&&(showVoice||showFree)&&o.bubbles&&(!(ch||co||ct)||m.type==='text');
   const badgeSpace=rounded&&badge&&!co?(ch?64:84):0;
   const textHeight=co?Math.max(110,COStyle.textSpan(rows,font)+font+60):
    Math.max(90,rows.length*font*1.45+(ch?39:rounded?62:46));
   const speakerSpace=ct&&badge&&showNames?38:0;
   const bodyHeight=media?dimensions.height:m.type==='image'?480:m.type==='voice'?118:textHeight+speakerSpace;
   measure={rows,h:bodyHeight+badgeSpace,bodyHeight,badge,dimensions};
   metrics.set(m,measure);
   if(!media)messageGeometry.set(m,{key:geometryKey,copy,measure});
  }
  return measure;
 }
 const messageGap=ct||co?34:ch?33:48;
 const display=visible.filter(i=>!Number.isFinite(messages[i].bubbleEnd)||t<messages[i].bubbleEnd);
 function makeItem(i,index){
  const m=messages[i];
  const {rows,h,bodyHeight,badge,dimensions}=measureMessage(i);
  const speaker=m.role==='user'?null:chatSpeaker(m);
  const startsSpeaker=speaker&&(index===0||chatSpeakerKey(messages[display[index-1]])!==speaker.id);
  const name=speaker&&showNames?speaker.name:'';
  const head=ct&&badge?ctVoiceTabSize.height-ctVoiceTabSize.overlap:co&&badge?43:(badge&&!rounded)||name?46:0;
  const actions=co&&o.bubbles&&typing<0&&index===display.length-1&&i!==opening&&m.role==='char'&&m.type==='text';
  const height=h+head+messageGap+(actions?COStyle.actionSpace:0);
  const progress=entryProgress(t,sc[i]);
  const replacement=limit?sc[ordered[ranks.get(i)+limit]]:null;
  const retirement=replacement?(replacement.history?0:easeOut((replacement.end-t)/.2)):1;
  return {m,rows,h,bodyHeight,head,badge,dimensions,speaker,name,actions,height,showAvatar:!grouped||!speaker||startsSpeaker,
   alpha:progress*retirement,step:height*progress};
 }
 const items=[];
 let occupied=0;
 if(personFirst){
  display.forEach((i,index)=>items.push(makeItem(i,index)));
 }else{
  // Older, fully entered rows stack upward. Once the stack reaches the clip
  // edge, earlier settled rows can't affect visibility, hit testing or spans.
  const settled=t-entryDuration();
  for(let index=display.length-1;index>=0;index--){
   const i=display[index],item=makeItem(i,index);
   occupied+=item.step;
   items.push(item);
   if((sc[i].history||sc[i].end<=settled)&&bottom-occupied<=top)break;
  }
  items.reverse();
 }
 let oldestRowsClipped=false;
 if(personFirst){
  const rowHeight=row=>row.height;
  let height=items.reduce((sum,row)=>sum+rowHeight(row),0);
  while(items.length&&height>available){
   height-=rowHeight(items.shift());
   oldestRowsClipped=true;
  }
 }
 const intro=o.intro&&(limit||!oldestRowsClipped)?chatCopy(state,'intro'):'';
 const coIntro=intro&&coHeader?COStyle.introLayout(c,intro):null;
 const introFont=ch?CHStyle.introGeometry.font:30;
 const introWidth=ct?766:ch?CHStyle.introGeometry.textWidth:900;
 let introRows=intro&&!coIntro?wrap(c,ct?ScreenLocale.ui(state,'chat').intro+' '+intro:intro,introWidth,introFont):[];
 if(ct&&introRows.length>2)introRows=[introRows[0],fitChatLabel(c,introRows[1]+'…',introWidth,introFont)];
 const introHeight=coIntro?.height??(intro?(ct?introRows.length*40+74:Math.max(160,introRows.length*introFont*1.45+100)+16):0);
 if(personFirst)occupied=items.reduce((sum,item)=>sum+item.step,0);
 const introY=bottom-occupied-introHeight;
 const thirdArrival=introHeight&&limit?introFadeAt:undefined;
 const introAlpha=thirdArrival===undefined?1:1-easeOut((t-thirdArrival)/(entryDuration()||.2));
 let rowTop=bottom-occupied;
 for(const item of items){
  item.y=rowTop+item.head;
  rowTop+=item.step;
 }
 return {items,typing,kAmount,base,bottom,top,font,available,personFirst,introRows,coIntro,introHeight,introY,introAlpha,occupied,rounded,ch,co,ct,coHeader,ctHeader,showFree,showVoice};
}
function renderChat(c,t,o,hit,messages=state.messages,sc=schedule()){
const {items,typing,kAmount,base,bottom,top,font,available,introRows,coIntro,introHeight,introY,introAlpha,occupied,rounded,ch,co,ct,coHeader,ctHeader,showFree,showVoice}=chatLayout(c,t,o,messages,sc);
const ctBackdrop=!o.transparent&&o.background!==false&&((ct&&(o.bubbles&&items.length||introHeight))||(ctHeader&&o.input&&!kAmount))
 ?captureCtBackdrop(c):null;
if(introHeight&&introAlpha>0&&introY+introHeight>top){
 const clipBottom=Math.min(base,bottom-occupied);
 if(clipBottom>top){
  c.save();c.beginPath();c.rect(0,top,1080,clipBottom-top);c.clip();c.globalAlpha=introAlpha;
  if(coIntro)COStyle.chatIntro(c,introY,coIntro);
  else if(ch){
   const {textX,font:introFont}=CHStyle.introGeometry;
   CHStyle.frostIntro(c,introY,introHeight-32,!o.transparent&&o.background!==false);
   text(c,CHStyle.copy(state,'chat').intro,textX,introY+50,35,'#f3f2f4','600');
   paintRich(c,introRows.map(row=>({runs:[{text:row,italic:true,width:0}]})),textX,introY+96,introFont,['#f1f1f2','#bfc0c3']);
  }else if(ct){
   paintCtGlass(c,ctBackdrop,124,introY,832,introHeight-24,32,state.bubbleOpacity/100,true);
   introRows.forEach((row,i)=>text(c,row,157,introY+48+i*40,30,'#e1e1e3'));
  }else{
   rr(c,56,introY,968,introHeight-32,28,`rgba(17,17,20,${state.bubbleOpacity/100})`);
   text(c,ScreenLocale.ui(state,'chat').intro,88,introY+52,35,'#fff','600');
   lines(c,chatCopy(state,'intro'),88,introY+100,900,30,'#b5b2b8');
  }
  c.restore();
 }
}
c.save();c.beginPath();c.rect(0,top,1080,available);c.clip();
for(const {m,rows,h,bodyHeight,badge,dimensions,speaker,name,actions,showAvatar,alpha:alphaIn,y} of items){
if(alphaIn<=0||y+h+(actions?COStyle.actionSpace:0)+20<=top||y-70>=bottom)continue
const isUser=m.role==='user';
const avatarEnabled=!ct&&state[isUser?'userAvatarVisible':'characterAvatarVisible']!==false
 &&o.messageAvatars?.[isUser?'user':'char']!==false;
const w=dimensions?.width??(m.type==='text'?Math.min(ct?872:ch?804:co?750:rounded?792:760,Math.max(ch?(badge?235:125):co?(badge?180:104):rounded?(badge?226:164):140,...rows.map(row=>row.width+(ct?72:ch?62:co?68:rounded?76:64)))):m.type==='image'?650:440);
const x=ct?(isUser?1032-w:48):isUser?(avatarEnabled?(co?926:940):1048)-w:avatarEnabled?(co?169:154):32;
c.save();c.globalAlpha=alphaIn;
if(hit&&o.bubbles&&y<bottom&&y+h>top)hit({x,y:Math.max(y,top),w,h:Math.min(y+h,bottom)-Math.max(y,top)});
if(o.bubbles){
const opacity=(isUser?state.userOpacity:state.bubbleOpacity)/100;
const alpha=co?1-(1-opacity)**2.3:ch?1-(1-opacity)**1.75:opacity;
const radius=ct?(isUser?42:[42,42,36,26]):ch?31:co?(isUser?48:[47,47,47,13]):rounded?(isUser?[40,18,40,40]:[18,40,40,40]):[isUser?30:0,isUser?0:30,30,30];
const color=ch?(isUser?'248,248,249':'50,53,56'):co?(isUser?'43,43,44':'87,83,78'):rounded?(isUser?'70,54,173':'21,20,25'):(isUser?'77,58,187':'17,17,20');
if(!dimensions){
 if(ct)paintCtGlass(c,ctBackdrop,x,y,w,h,radius,opacity,isUser);
 else rr(c,x,y,w,h,radius,`rgba(${color},${alpha})`);
}
if(badge){
 if(co&&m.type==='text')COStyle.voice(c,x+34,y-40,showVoice,showFree);
 else if(ch)CHStyle.voice(c,x+30,y+bodyHeight+1,showVoice,showFree,chatCopy(m));
 else if(ct)ctVoiceTab(c,x+36,y-ctVoiceTabSize.height+ctVoiceTabSize.overlap,showVoice,showFree,ctBackdrop);
 else if(rounded)translucentBubbleBadge(c,x+36,y+bodyHeight,w-72,showVoice,showFree,chatCopy(m));
 else voiceTab(c,x+28,y-37,showVoice,showFree);
}
if(name){
 const nameX=x+(ct?36:badge&&(!rounded||co)?156:16);
 const nameY=ct&&badge?y+42:y-14;
 text(c,fitChatLabel(c,name,540,30,'600'),nameX,nameY,30,'#f6edf9','600');
}
if(dimensions){
 const attachmentHit=hit&&((box)=>{
  const clipTop=Math.max(box.y,top),clipBottom=Math.min(box.y+box.h,bottom);
  if(clipBottom>clipTop)hit({...box,y:clipTop,h:clipBottom-clipTop});
 });
 ChatAttachments.paint(c,m,x,y,w,bodyHeight,attachmentHit);
}
else if(m.type==='image'){if(m.image)pic(c,m.image,x+12,y+12,w-24,bodyHeight-24,20);else text(c,'请上传消息图片',x+36,y+90,32,'#9b94ab')}
else if(m.type==='voice'&&co){COStyle.voice(c,x+31,y+31,true,false);}
else if(m.type==='voice'&&ch){CHStyle.voice(c,x+30,y+34,true,false,chatCopy(m));}
else if(m.type==='voice'&&ct){ctVoiceTab(c,x+36,y+34,true,false,ctBackdrop);text(c,'0:08',x+138,y+72,30,'#ddd');}
else if(m.type==='voice'){text(c,'◖))',x+28,y+73,38,'#b8a5ff');for(let k=0;k<22;k++){const hh=14+Math.abs(Math.sin(k*2.4))*42;rr(c,x+124+k*9,y+59-hh/2,4,hh,2,'#a795e9')}text(c,'0:08',x+w-80,y+75,25,'#bbb')}
else {richFont(c,font,false);const metrics=c.measureText('Hg'),ascent=metrics.actualBoundingBoxAscent||font*.75,descent=metrics.actualBoundingBoxDescent||font*.2;const inkHeight=(co?COStyle.textSpan(rows,font):(rows.length-1)*font*1.45)+ascent+descent;
 const baseline=y+(bodyHeight-inkHeight)/2+ascent;
 if(co)COStyle.paintMessage(c,rows,x+34,baseline,font);
 else if(ct){
  c.shadowColor='rgba(0,0,0,.64)';c.shadowBlur=4;c.shadowOffsetY=1;
  paintRich(c,rows,x+36,baseline+(badge&&name?22:0),font,['#fafafa','#c8c8cb']);
  c.shadowColor='transparent';
 }else paintRich(c,rows,x+(ch?31:rounded?36:30),baseline,font,ch?(isUser?['#17171a','#535358']:['#f2f2f5','#b8b9be']):undefined);
}
if(actions)COStyle.messageActions(c,x,y+bodyHeight+15);
}if(o.avatars&&avatarEnabled&&showAvatar){
 const avatar=isUser?state.userAvatar:speaker.avatar;
 const crop=isUser?state.imageCrops?.userAvatar:speaker.crop;
 const side=co?103:ch?90:88;
 pic(c,avatar,isUser?(co?944:964):(co?45:32),y,side,side,co?30:ch?18:16,crop);
}c.restore()}
c.restore();if(o.nav)chatHeader(c,o.chromeStyle,o.avatars);
if(o.input){if(kAmount>0){let draft='';if(typing>=0){const m=messages[typing],event=sc[typing];const chars=[...chatCopy(m)];draft=chars.slice(0,Math.floor((t-event.start)/(event.end-event.start)*chars.length)).join('')}c.save();c.translate(0,540*(1-kAmount));keyboard(c,draft,o.chromeStyle);c.restore()}else chatFooter(c,o.chromeStyle,o.quickRepliesVisible,{...o,ctBackdrop})}
if(coHeader&&o.nav&&!o.styleSample&&!kAmount&&state.coChatMore===true)COStyle.more(c);
}
function renderHome(c,t,o,hit){if(state.homeStyle==='ch')CHStyle.drawHome(c,t,o,hit);else if(state.homeStyle==='co')COStyle.drawHome(c,t,o,hit);else HomeExplore.draw(c,t,o,hit)}
function renderCreate(c,t,o){
 const ui=ScreenLocale.ui(state,'create');
 const label=(value,x,y,size=34,color='#eee',weight=400,width=980,align='left')=>ScreenLocale.text(c,state,'create',value,x,y,size,color,weight,width,align);
 const progress=Math.min(1,t/Math.max(1,total()*.8));
 const name=[...state.character].slice(0,Math.floor(progress*[...state.character].length*4)).join('');
 const intro=[...state.intro].slice(0,Math.floor(Math.max(0,progress-.2)/.45*[...state.intro].length)).join('');
 const greeting=[...state.greeting].slice(0,Math.floor(Math.max(0,progress-.65)/.35*[...state.greeting].length)).join('');
 c.save();c.beginPath();c.rect(0,o.nav?220:30,1080,o.input?1510:1850);c.clip();
 c.translate(0,-Math.max(0,progress-.65)*950);
 label(ui.avatar,50,290,36,'#eee',600);pic(c,state.avatar,55,330,240,240,26,state.imageCrops?.avatar);
 text(c,'✧',482,433,70,'#c4b0ff');label(ui.generate,510,502,30,'#eee',400,300,'center');
 text(c,'⇧',823,433,70);label(ui.upload,850,502,30,'#eee',400,300,'center');
 label(ui.name,50,650,36,'#eee',600);rr(c,45,683,990,108,18,'#202023');
 label(name||ui.namePlaceholder,76,752,35,name?'#fff':'#777',400,925);
 label(ui.nameHint,55,838,25,'#777');label(ui.gender,50,930,36,'#fff',600);
 ['Male','Female','Non-binary'].forEach((gender,i)=>{
  const chosen=gender===state.gender;rr(c,45+i*333,966,311,83,16,chosen?'#44385f':'#222225');
  label(ui[['male','female','nonbinary'][i]],200+i*333,1020,31,chosen?'#d1bcff':'#ddd',400,277,'center');
 });
 label(ui.intro,50,1154,36,'#fff',600,465);label(ui.public,1025,1154,27,'#888',400,480,'right');
 rr(c,45,1190,990,248,18,'#202023');
 wrap(c,intro||ui.descriptionPlaceholder,930,32).slice(0,4).forEach((line,i)=>label(line,75,1250+i*46.4,32,intro?'#eee':'#777',400,930));
 label(ui.greeting,50,1520,36,'#fff',600);pic(c,state.avatar,50,1565,85,85,15,state.imageCrops?.avatar);
 rr(c,160,1565,865,240,22,'#222225');
 wrap(c,greeting||ui.greetingPlaceholder,795,32).slice(0,4).forEach((line,i)=>label(line,192,1625+i*46.4,32,greeting?'#eee':'#777',400,795));
 c.restore();
 if(o.nav){rr(c,0,0,1080,218,0,'#111');status(c);text(c,'×',45,162,55);label(ui.basic,540,153,37,'#fff',600,760,'center');text(c,'▣',987,156,42);}
 if(o.input){rr(c,0,1730,1080,190,0,'#111');rr(c,55,1770,970,100,50,progress>=1?'#aa92f5':'#38373d');label(ui.saveNext,540,1835,34,progress>=1?'#1d152d':'#aaa',600,895,'center');homebar(c);}
}
let bubbleHits=[],bubbleDrag=null;
// Keep all composition coordinates at 1080 × 1920; only the interactive canvas
// uses a lighter backing store. Export/cover canvases keep their requested size.
function resizePreview(){
 if(!canvas.clientWidth||!canvas.clientHeight)return false;
 const cssWidth=Math.min(canvas.clientWidth,canvas.clientHeight*9/16);
 const width=Math.max(360,Math.min(1080,Math.round(cssWidth*Math.min(2,devicePixelRatio||1)/9)*9));
 if(canvas.width===width)return false;
 canvas.width=width;canvas.height=width*16/9;
 ctx.setTransform(width/1080,0,0,width/1080,0,0);
 return true;
}
new ResizeObserver(()=>{if(editorReady&&resizePreview())draw();}).observe(canvas);
function draw(){
 if(!exporting && playing && StoryPlayback.waiting())return;
 if(!exporting){
  const frame=StoryEditor.point();
  if(state.module==='call')CallStudio.syncMedia(time,playing);
  else if(frame?.kind==='clip')ProjectMedia.sync(frame.assetId,frame.source,false,false);
  else if(frame?.kind==='b'){BackgroundMedia.pause();StoryMedia.sync(frame.source,false,false)}
  else if(frame){StoryMedia.pause();BackgroundMedia.syncSource(frame.source,false,false)}
  else StoryPlayback.sync(time,playing&&state.module==='chat');
  InteractionDesign.sync(time,playing&&state.module==='chat');
 }
 if($('#exportDialog').open){Workspace.paintExport();return;}
 bubbleHits=[];
 const browsing=typeof PreviewBrowse!=='undefined'&&!exporting&&!playing?PreviewBrowse.offset():undefined;
 render(ctx,time,{...compositionOpts(),previewScroll:browsing},box=>bubbleHits.push(box));
 StoryEditor.paintGuide(ctx);
 if(bubbleDrag){
  ctx.save();ctx.strokeStyle='#c7afff';ctx.lineWidth=4;ctx.setLineDash([14,9]);
  const safeBottom=RecognitionAppearance.safeBottom;
  ctx.beginPath();ctx.moveTo(20,safeBottom);ctx.lineTo(1060,safeBottom);ctx.stroke();
  text(ctx,'底部遮挡参考线',32,safeBottom+50,31,'#e5d7ff','600');ctx.restore();
 }
}
function previewPoint(event){
 const rect=canvas.getBoundingClientRect();
 const width=canvas.clientWidth,height=canvas.clientHeight;
 const scale=Math.min(width/1080,height/1920);
 return {x:(event.clientX-rect.left-canvas.clientLeft-(width-1080*scale)/2)/scale,
         y:(event.clientY-rect.top-canvas.clientTop-(height-1920*scale)/2)/scale};
}
function onBubble(point){
 return bubbleHits.some(box=>point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h);
}
canvas.addEventListener('pointerdown',event=>{
 if(presetPreviewPage||exporting||bubbleDrag||!event.isPrimary||event.button!==0||state.module!=='chat')return;
 const point=previewPoint(event);
 const hit=bubbleHits.findLast(box=>point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h);
 if(hit?.attachment)return;
 if(hit?.group){
  const pause=hit.pause;
  if(pause){StoryEditor.startLayer(event,hit,pause,point);return}
 }
 if(!onBubble(point))return;
 stop();
 bubbleDrag={pointer:event.pointerId,y:point.y,offset:bubbleOffset(state.bubbleOffset)};
 canvas.setPointerCapture(event.pointerId);
 canvas.style.cursor='grabbing';draw();
});
function attachmentAt(point){
 return bubbleHits.findLast(box=>box.attachment&&point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h);
}
canvas.addEventListener('click',event=>{
 if(presetPreviewPage||exporting||state.module!=='chat')return;
 const hit=attachmentAt(previewPoint(event));
 if(!hit)return;
 if(hit.step)StoryEditor.stepAttachment(hit.attachment,hit.step);
 else ChatAttachments.play(hit.attachment);
});
canvas.addEventListener('pointermove',event=>{
 const point=previewPoint(event);
 if(StoryEditor.moveLayer(event,point))return;
 if(!bubbleDrag){canvas.style.cursor=['home','inbox'].includes(state.module)?'grab':attachmentAt(point)?'pointer':onBubble(point)?'grab':'';return}
 if(event.pointerId!==bubbleDrag.pointer)return;
 state.bubbleOffset=bubbleOffset(Math.round(bubbleDrag.offset+point.y-bubbleDrag.y));
 draw();
});
function finishBubbleDrag(event){
 if(StoryEditor.endLayer(event))return;
 if(event.pointerId!==bubbleDrag?.pointer)return;
 if(event.type==='pointerup')persist();
 else state.bubbleOffset=bubbleDrag.offset;
 bubbleDrag=null;canvas.style.cursor='';StoryEditor.render();draw();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finishBubbleDrag);
function playbackSpeed(){return $('#exportDialog').open?1:Number($('#speed').value)||1}
function startPlayback(start,end){
 if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();
 if(state.module==='call')CallStudio.ready(start,end);
 else StoryPlayback.checkAssets(start,end);
 time=start;
 playing=true;
 last=0;
 if(!playFrame)playFrame=requestAnimationFrame(frame);
 sync();
}
function frame(now){
 playFrame=0;
 if(playing&&!exporting){
  const range=Workspace.exportPreviewRange();
  const end=range?.end??total();
  const next=time+(last?Math.min(.2,(now-last)/1000)*playbackSpeed():0);
  if(next>=end){time=end;stop();}
  else if(last)time=state.module==='call'?CallStudio.guard(time,next):StoryPlayback.guardPlayback(time,next);
  sync();
 }
 if(playing&&!exporting){last=now;playFrame=requestAnimationFrame(frame);}
}
// Keep native file dialogs and project history on their existing controls.
// On compact screens only, present the less frequent actions in a disclosure.
function setupProjectMenu() {
  const compact = matchMedia("(max-width:1019px)");
  const toggle = $("#projectMenu"), files = $("#projectFiles"), history = $("#historyList");
  function setMenu(show, restore = false) {
    files.hidden = compact.matches && !show;
    toggle.setAttribute("aria-expanded", String(show));
    if (restore) toggle.focus({preventScroll:true});
  }
  function arrange() {
    toggle.hidden = !compact.matches;
    if (compact.matches) files.prepend(history);
    else $(".project-label").append(history);
    setMenu(false);
  }
  arrange();
  compact.addEventListener("change", arrange);
  toggle.onclick = () => setMenu(files.hidden);
  document.addEventListener("click", event => {
    if (!compact.matches || files.hidden || toggle.contains(event.target)) return;
    if (files.contains(event.target) && !event.target.closest("button")) return;
    setMenu(false, files.contains(document.activeElement));
  });
  document.addEventListener("focusin", event => {
    if (compact.matches && !files.hidden && !files.contains(event.target) && !toggle.contains(event.target))
      setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (!compact.matches || files.hidden || event.key !== "Escape") return;
    event.preventDefault();
    setMenu(false, true);
  });
}
setupProjectMenu();

const moduleButtons=$$('.studio-modules button[data-module]');
for(const button of moduleButtons)button.onclick=()=>{
 if(exporting||button.dataset.module===state.module)return;
 stop();
 // Reset clocks before building the next module's inspector and timeline.
 time=0;selected=-1;
 Workspace.switchModule(button.dataset.module);
 editor();
 persist();
 sync();
};

$('#play').onclick=()=>{
 if(exporting)return;
 Workspace.returnPreview();
 StoryEditor.clearPreview();
 if(playing){stop();sync();return;}
 const end=total();
 try{startPlayback(time>=end?0:time,end);}catch(error){toast(error.message);}
};
$('#seek').oninput=e=>{if(exporting)return;if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();Workspace.returnPreview();StoryEditor.clearPreview();stop();time=Number(e.target.value);sync()};$('#tracks').onclick=e=>{if(exporting)return;const b=e.target.closest('[data-jump]');if(b){stop();Workspace.returnPreview();PreviewBrowse.reset();selected=Number(b.dataset.jump);time=state.module==='chat'?schedule()[selected].end+(schedule()[selected].history?0:entryDuration()):0;editor();sync()}};$('#projectName').oninput=e=>{state.name=e.target.value;queueDraftSave()};$('#projectName').onchange=flushDraftSave;
$$('[data-preset]').forEach(b=>b.onclick=()=>{const p=b.dataset.preset,clean=p==='transparent';$('#exportScope').value=clean&&state.module==='chat'?'chat':'full';$('#transparent').checked=clean;['showNav','showInput','showIntro'].forEach(id=>$('#'+id).checked=!clean);$('#showBubbles').checked=$('#showAvatars').checked=true;$('#format').value=clean?'mov':p==='record'?'video':'png';resetExportResult();$$('[data-preset]').forEach(x=>x.classList.toggle('active',x===b));Workspace.setCurrentPreset(false);exportView=true;exportSettings();saveExportSettings()});
function exportInterval(){
 const duration=total();
 const callMov=state.module==='call'&&$('#format').value==='mov';
 return $('#range').value==='custom'
  ? {start:$('#rangeStart').valueAsNumber,end:callMov?$('#rangeEnd').valueAsNumber:Math.min(duration,$('#rangeEnd').valueAsNumber)}
  : {start:0,end:duration};
}
function resetExportResult(){
 window.exportFiles.clear();
 $('#progress').hidden=true;
 $('#progress').value=0;
 $('#exportStatus').textContent='确认预览和设置后，点击导出生成文件。';
}
function exportSettings(changed){
 if(state.module!=='call'&&$('#format').value==='video'&&$('#transparent').checked){
  if(changed==='format')$('#transparent').checked=false;
  else $('#format').value='mov';
 }
 if(state.module==='call'){ $('#exportScope').value='full'; $('#transparent').checked=false; if(!['video','png','mov'].includes($('#format').value))$('#format').value='video'; }if($('#exportScope').value==='chat'){$('#showNav').checked=false;$('#showInput').checked=false;$('#showIntro').checked=false}$('#customRange').hidden=$('#range').value!=='custom';const f=$('#format').value;
 const callMov=state.module==='call'&&f==='mov';
 const timerOnly=callMov&&$('#callMovLayer').value==='timer';
 $('#callMovLayerRow').hidden=!callMov;
 $('#hideCallTimer').disabled=timerOnly;
 if(f==='mov')$('#transparent').checked=true;$('#exportBtn').textContent=state.module==='call'&&f==='video'?'↓ 录制并导出 MP4':{png:'↓ 导出当前帧 PNG',sequence:'↓ 导出全部 PNG 序列',video:'↓ 导出视频',mov:'↓ 导出透明 MOV'}[f];$('#exportNote').textContent=callMov?'ProRes 4444 · 透明无声。只导出所选通话片段，不需要视频。自定义范围会裁到该片段。':f==='mov'?'ProRes 4444 · 带 Alpha 通道 · 无音频。仅导出勾选的界面元素；用于剪辑软件叠加。首次需下载约 32 MB 本机编码组件；MOV 可能无法在浏览器内预览。':f==='video'&&state.module==='call'?'导出 9:16 MP4，包含已选的对白或视频原声，以及启用的来电和结束音。':f==='video'?'视频实时录制，包含背景视频原声（如有）。优先导出 MP4；浏览器不支持时明确使用 WebM。需要透明背景请选择 MOV · Alpha。':f==='sequence'?'按所选时间范围逐帧生成透明 PNG，打包为 ZIP。可导入剪辑软件作为图像序列。':'当前时间点导出 PNG。透明背景保留 Alpha 通道，可直接叠加到视频上。';Workspace.updateExportControls();StoryEditor.render();draw()}
const exportIds=['exportScope','format','resolution','fps','range','rangeStart','rangeEnd','transparent','showNav','showBubbles','showAvatars','showInput','showIntro','crop','hideCallTimer','callMovLayer'];function restoreExportSettings(options){
 for(const id of exportIds){
  if(!Object.hasOwn(options??{},id))continue;
  const field=$('#'+id), value=options[id];
  if(field.type==='checkbox'){if(typeof value==='boolean')field.checked=value;}
  else if(field.tagName==='SELECT'){
   if([...field.options].some(option=>option.value===String(value)))field.value=String(value);
  }else if(value!==''&&Number.isFinite(Number(value)))field.value=String(value);
 }
}
function saveExportSettings(){
 const options=Object.fromEntries(exportIds.map(id=>{const e=$('#'+id);return [id,e.type==='checkbox'?e.checked:e.value]}));
 state.moduleExport??={};
 state.moduleExport[state.module]=options;
 if(state.module==='chat')state.exportOptions=options; // Legacy chat projects.
 persist();
}
$$('.export input,.export select').forEach(el=>el.onchange=()=>{resetExportResult();exportSettings(el.id);saveExportSettings()});
function download(blob,name){if(cancelled)return;return window.exportFiles.present(blob,name)}
$('#saveProject').onclick=async()=>{
 if(exporting)return;
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<div class="paneltitle"><h2 id="saveProjectTitle">保存项目</h2><button type="button">关闭</button></div><p role="status"></p><div></div>';
 dialog.setAttribute('aria-labelledby','saveProjectTitle');
 // Frame's sandbox does not allow native form submission.
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{window.exportFiles.clear();dialog.remove();},{once:true});
 document.body.append(dialog);
 const project=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
 try{
  await window.exportFiles.present(project,safeName()+'.polybuzz.json',dialog.lastElementChild,dialog.querySelector('[role=status]'));
  dialog.showModal();
 }catch(error){dialog.remove();toast(error.message);}
};$('#loadProject').onclick=()=>{if(BackgroundMedia.busy){toast('请先完成或取消识别');return}$('#projectFile').click()};
function validate(v){
 if(v?.chatTitle!=null&&typeof v.chatTitle!=='string')throw Error('聊天标题无效');
 if(v?.chatRoles!=null&&(!Array.isArray(v.chatRoles)||v.chatRoles.some(role=>
   !role||typeof role.id!=='string'||!/^npc-[a-f0-9-]+$/.test(role.id)||
   typeof role.name!=='string'||!role.name.trim()||typeof role.avatar!=='string'||
   (role.avatar&&!/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,/.test(role.avatar)))||
   new Set(v.chatRoles.map(role=>role.id)).size!==v.chatRoles.length))throw Error('聊天角色无效');
 if(v?.version!==1||!['chat','home','inbox','create','call'].includes(v.module)||!Array.isArray(v.messages)||!Array.isArray(v.cards)||v.messages.length>200||v.cards.length>100)throw Error('不是有效的 PolyBuzz V0.1 项目');for(const m of v.messages){if(m.at!=null&&(!Number.isFinite(m.at)||m.at<0||m.at>3600))throw Error('气泡时间必须在 0–3600 秒内');if(typeof m.text!=='string'||!['user','char'].includes(m.role)||!['text','voice','image','video'].includes(m.type)||!['type','pop'].includes(m.mode)||!Number.isFinite(m.delay)||m.delay<0||!Number.isFinite(m.cps)||m.cps<1)throw Error('项目消息字段无效')}for(const k of ['name','character','intro','greeting'])if(typeof v[k]!=='string')throw Error('项目字段不完整');for(const src of [v.avatar,v.userAvatar,v.background,...v.cards.map(x=>x.image),...v.messages.map(x=>x.image)])if(src&&!/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,/.test(src))throw Error('项目图片必须为内嵌图片或内置素材');return {...initial,...v,...ScreenLocale.normalize(v),chatChromeStyle:CHStyle.kind(v.chatChromeStyle),chatBubbleStyle:CHStyle.kind(v.chatBubbleStyle),coChatMore:v.coChatMore===true,coFreeBadge:v.coFreeBadge===true,homeStyle:CHStyle.browseKind(v.homeStyle),inboxStyle:CHStyle.browseKind(v.inboxStyle),coHomeFilterOpen:v.coHomeFilterOpen===true,chFreeBadge:v.chFreeBadge===true,chatQuickRepliesVisible:v.chatQuickRepliesVisible!==false,introLocales:ScreenLocale.copyVersions(v,'intro'),freeBadge:v.freeBadge===true,translucentFreeBadge:v.translucentFreeBadge===true,inboxRows:InboxList.normalize(v.inboxRows),browseBackground:/^#[a-f0-9]{6}$/i.test(v.browseBackground||'')?v.browseBackground:'#101011',story:StoryModel.normalize(v.story),bubbleOpacity:Math.max(0,Math.min(100,Number.isFinite(v.bubbleOpacity)?v.bubbleOpacity:78)),userOpacity:Math.max(0,Math.min(100,Number.isFinite(v.userOpacity)?v.userOpacity:82)),enterDuration:Math.max(0,Math.min(1.5,Number.isFinite(v.enterDuration)?v.enterDuration:0.45)),history:Math.max(0,Math.min(v.messages.length,Math.floor(v.history)||0)),fontWeight:[300,350,400,500].includes(Number(v.fontWeight))?Number(v.fontWeight):350,fontSize:Math.min(60,Math.max(22,Number(v.fontSize)||34)),duration:Math.min(120,Math.max(1,Number(v.duration)||(v.module==='home'?HomeExplore.playbackDefaults.duration:12))),hold:Math.min(60,Math.max(0,Number(v.hold)||0))}}
function resetProjectView(){
 if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();
 stop();
 time=0;
 selected=-1;
 exportView=false;
 StoryEditor.reset();
 Workspace.reset();
 editor();
 update();
}
function openProject(next,{presetModule,newDraft=false}={}){
 ScreenLanguage.cancel();
 if(state.videoName || BackgroundMedia.loaded)BackgroundMedia.clear(true,true);
 state=HomeLocale.refresh(next);
 ProjectMedia.normalize();
 ProjectMedia.migrateBackground(presetModule);
 if(newDraft)ProjectHistory.reset();
 resetProjectView();
 return Promise.all([BackgroundMedia.restore(),StoryMedia.restore(),ProjectMedia.restore()]);
}
$('#projectFile').onchange=async e=>{
 try{
  const file=e.target.files[0];
  if(!file)return;
  if(file.size>60*1024*1024)throw Error('项目文件超过 60 MB');
  const project=validate(JSON.parse(await file.text()));
  await openProject(project,{newDraft:true});
  toast('项目已载入');
 }catch(err){toast('无法打开：'+err.message)}
 finally{e.target.value=''}
};
function safeName(){return (state.name||'polybuzz').replace(/[\\/:*?"<>|]/g,'_').slice(0,80)}
function alphaBounds(context){
 const d=context.getImageData(0,0,1080,1920).data;
 let x1=1080,y1=1920,x2=-1,y2=-1;
 for(let y=0;y<1920;y++)for(let x=0;x<1080;x++)if(d[(y*1080+x)*4+3]>0){
  x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);
 }
 return x2<0?null:{x:x1,y:y1,w:x2-x1+1,h:y2-y1+1};
}
function outputCanvas(t,o,crop=false){const c=document.createElement('canvas');c.width=1080;c.height=1920;render(c.getContext('2d'),t,o);let source=c;if(crop){
 const bounds=alphaBounds(c.getContext('2d'));
 if(!bounds)throw Error('当前帧没有可见内容，请移动时间轴后导出');
 const {x,y,w,h}=bounds;
 source=document.createElement('canvas');source.width=w;source.height=h;
 source.getContext('2d').drawImage(c,x,y,w,h,0,0,w,h);
}
const ratio=Number($('#resolution').value)/1080;if(ratio===1)return source;const scaled=document.createElement('canvas');scaled.width=Math.round(source.width*ratio);scaled.height=Math.round(source.height*ratio);scaled.getContext('2d').drawImage(source,0,0,scaled.width,scaled.height);return scaled}
// Static overlay: never visit the timeline, media, typed text or interaction layers.
// Keep the full canvas for pixel-aligned compositing, independent of crop/format.
function chatUiCanvas(){
 const canvas=document.createElement('canvas');
 canvas.width=1080;
 canvas.height=1920;
 const context=canvas.getContext('2d');
 const style=state.chatChromeStyle;
 chatHeader(context,style,false,false);
 chatFooter(context,style,false,{transparent:true,shade:false});
 return canvas;
}
$('#exportUiPng').onclick=async()=>{
 if(!['chat','call'].includes(state.module)||exporting||bubbleDrag)return;
 Workspace.stopCallOverlayPreview();
 const ui=state.module==='call'?CallStudio.connectedUi(time,{hideTimer:$('#hideCallTimer').checked&&!$('#hideCallTimer').disabled}):null;
 stop();
 resetExportResult();
 exporting=true;
 const button=$('#exportUiPng');
 button.disabled=true;
 $('#exportBtn').disabled=true;
 try{
  let canvas;
  if(ui){
   canvas=document.createElement('canvas');
   canvas.width=1080;
   canvas.height=1920;
   ui.paint(canvas.getContext('2d'));
  }else canvas=chatUiCanvas();
  const name=safeName()+(ui?'-'+ui.label.replace(' · ','-'):'')+'-UI.png';
  await window.exportFiles.present(await blobCanvas(canvas),name);
 }catch(error){
  $('#exportStatus').textContent=error.message;
  toast(error.message);
 }finally{
  exporting=false;
  button.disabled=false;
  $('#exportBtn').disabled=false;
  sync();
 }
};
const blobCanvas=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG 编码失败')),'image/png'));
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});function crc32(a){let c=0xffffffff;for(const b of a)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){let chunks=[],central=[],offset=0,cdSize=0;for(const f of files){const name=new TextEncoder().encode(f.name),data=f.data,crc=crc32(data),local=new Uint8Array(30+name.length),v=new DataView(local.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);local.set(name,30);chunks.push(local,data);const centralPart=new Uint8Array(46+name.length),d=new DataView(centralPart.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);centralPart.set(name,46);central.push(centralPart);cdSize+=centralPart.length;offset+=local.length+data.length}const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,cdSize,true);v.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/zip'})}
async function readyAssets(){
 const images=state.module==='call'?CallStudio.plan().segments.map(clip=>CallStudio.visual(clip.start).portrait):
  state.module==='home'?state.cards.map(card=>card.image):
  state.module==='inbox'?(state.inboxRows||[]).map(row=>row.image):
  state.module==='create'?[state.avatar]:[state.avatar,state.userAvatar,state.background,
   ...(state.chatRoles||[]).map(role=>role.avatar),
   ...[...state.messages,...(state.story?.bMessages||[]),...ProjectMedia.clips().flatMap(clip=>clip.messages||[])]
    .flatMap(message=>[...ChatAttachments.images(message),message.type==='video'?ChatAttachments.poster(message):null]),
   ...ProjectMedia.clips().map(clip=>ProjectMedia.find(clip.assetId)?.image)];
 await Promise.all([...new Set(images.filter(Boolean))].map(src=>{
  imageFor(src);
  return cache.get(src).decode().catch(()=>{throw Error('图片加载失败，请重新上传相关素材')});
 }));
}
let cancelVideoExport = null;
async function video(start,end,o,fps, internal){
 if(o.transparent)return exportAlphaMOV(start,end,o,fps);
 if(!window.MediaRecorder)throw Error('此浏览器不支持视频导出，请使用 PNG 序列');
 const isCall=state.module==='call';
 const formats=isCall?['video/mp4;codecs=avc1.420028','video/webm;codecs=vp9','video/webm','video/mp4']:
   ['video/mp4;codecs=avc1.42001E','video/mp4','video/webm;codecs=vp9','video/webm'];
 const mime=formats.find(x=>MediaRecorder.isTypeSupported(x));
 if(!mime)throw Error('此浏览器不支持可用的视频编码，请导出 PNG 序列');
 const isChat=state.module==='chat';
 if(isChat)await StoryPlayback.seek(start);
 if(isCall)await CallStudio.seek(start);
 if(cancelled)return;
 const c=outputCanvas(start,o),cx=c.getContext('2d'),stream=c.captureStream(fps);
 const chunks=[];
 let recorder,timer,stopTimer,finishTimer;
 let finished=false;
 try{
   recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000});
   await new Promise((resolve,reject)=>{
     let stopping=false;
     const finish=error=>{
       if(finished)return;
       finished=true;
       clearInterval(timer);
       clearTimeout(stopTimer);
       clearTimeout(finishTimer);
       cancelVideoExport=null;
       if(error)reject(error);
       else resolve();
     };
     const stopRecording=()=>{
       if(finished||stopping)return;
       stopping=true;
       clearInterval(timer);
       clearTimeout(finishTimer);
       $('#exportStatus').textContent=cancelled?'正在取消导出…':'正在完成视频封装…';
       stopTimer=setTimeout(()=>finish(Error('视频封装超时，请重试导出')),15000);
       try{recorder.stop();}catch(error){finish(error);}
     };
     cancelVideoExport=stopRecording;
     recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
     recorder.onerror=()=>finish(Error('视频编码失败，请重试导出'));
     recorder.onstop=()=>finish();
     recorder.start(500);
     let begin=performance.now();
     const position=at=>isCall?CallStudio.position(at):isChat&&StoryPlayback.active()?StoryPlayback.position(at):null;
     let segment=position(start);
     if(segment&&segment.end<=start)segment=null;
     let transitioning=false;
     const paintFrame=t=>{
       cx.save();
       try{
         cx.scale(c.width/1080,c.height/1920);
         render(cx,t,o,undefined,true);
       }finally{cx.restore();}
     };
     if(isChat)StoryPlayback.sync(start,true,true);
     if(isCall)CallStudio.syncMedia(start,true,true);
     const tick=async()=>{
       if(finished||stopping||transitioning)return;
       if(cancelled){stopRecording();return;}
       let t=Math.min(end,start+(performance.now()-begin)/1000);
       if(segment&&t>=segment.end&&segment.end<end){
         transitioning=true;
         const boundary=segment.end;
         recorder.pause();
         BackgroundMedia.pause();
         StoryMedia.pause();
         ProjectMedia.pause();
         $('#exportStatus').textContent='正在衔接下一段画面…';
         try{
           if(isCall)await CallStudio.seek(boundary);
           else await StoryPlayback.seek(boundary);
           if(finished||stopping)return;
           if(cancelled){stopRecording();return;}
           t=boundary;
           const next=position(t);
           // A held final frame still points to the previous clip. Cross its end only once.
           segment=next&&next.end>boundary?next:null;
           paintFrame(t);
           begin=performance.now()-(t-start)*1000;
           recorder.resume();
         }finally{transitioning=false;}
       }
       if(isChat)StoryPlayback.sync(t,true,true);
       if(isCall)CallStudio.syncMedia(t,true,true);
       paintFrame(Math.min(t,end-.000001));
       const progress=(t-start)/(end-start);
       internal?.(progress);
       $('#progress').value=progress;
       $('#exportStatus').textContent=`正在实时生成 ${mime.includes('mp4')?'MP4':'WebM'} · ${Math.round(progress*100)}%`;
       if(t>=end){
         clearInterval(timer);
         finishTimer=setTimeout(stopRecording,1000/fps);
       }
     };
     timer=setInterval(()=>{tick().catch(finish);},1000/fps);
   });
 }finally{
   finished=true;
   cancelVideoExport=null;
   clearInterval(timer);clearTimeout(stopTimer);clearTimeout(finishTimer);
   BackgroundMedia.pause();StoryMedia.pause();ProjectMedia.pause();CallStudio.stopMedia();
   if(recorder&&recorder.state!=='inactive'){try{recorder.stop();}catch{}}
   stream.getTracks().forEach(track=>track.stop());
 }
 if(cancelled)return;
 const picture=new Blob(chunks,{type:mime.split(';')[0]});
 if(!picture.size)throw Error('视频文件为空，请重试导出');
 $('#exportStatus').textContent='正在合成视频与原声…';
 let result=isCall?await CallStudio.exportMovie(picture,start,end,mime.includes('avc1')):
   isChat?await StoryPlayback.exportAudio(picture,start,end):picture;
 if(isChat&&o.interaction!==false&&!cancelled)result=await InteractionDesign.mix(result,start,end);
 if(internal)return result;
 if(!cancelled&&result)await download(result,safeName()+(result.type==='video/mp4'?'.mp4':'.webm'));
}
function callOverlayPlan(range){
 const timerOnly=$('#callMovLayer').value==='timer';
 const ui=CallStudio.connectedUi(time,{hideTimer:!timerOnly&&$('#hideCallTimer').checked});
 return ui.overlay(range,{timerOnly});
}
function callOverlayMOV(range,fps){
 const timerOnly=$('#callMovLayer').value==='timer';
 const overlay=callOverlayPlan(range);
 const canvas=document.createElement('canvas'), ratio=Number($('#resolution').value)/1080;
 canvas.width=Math.round(1080*ratio);
 canvas.height=Math.round(1920*ratio);
 const c=canvas.getContext('2d');
 c.scale(ratio,ratio);
 return exportAlphaMOV(overlay.start,overlay.end,{},fps,{
  paint:t=>{overlay.paint(c,t);return canvas},
  filename:safeName()+(timerOnly?'-通话计时器':'-通话UI')+'-alpha.mov',
 });
}
$('#cancelExport').onclick=()=>{cancelled=true;cancelVideoExport?.();if(activeEncoder){BackgroundMedia.cancel();activeEncoder=null}};$('#exportBtn').onclick=async()=>{if(exporting||bubbleDrag)return;if(BackgroundMedia.busy){toast('请等待音频识别完成后导出');return}Workspace.stopCallOverlayPreview();stop();const format=$('#format').value,o=opts(),fps=Number($('#fps').value),{start,end}=exportInterval(),callMov=state.module==='call'&&format==='mov';if(format!=='png'&&(!callMov||$('#range').value==='custom')&&(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||start<0)){toast('请设置有效的起止时间');return}resetExportResult();exporting=true;cancelled=false;document.querySelectorAll('#screenLanguageControls select,#screenLanguageControls button,header input,header button,nav button,#presetPanel button,#editor input,#editor textarea,#editor select,#editor button,#storyTimeline input,#storyTimeline button,#storyTimeline textarea,#storyTimeline select,#exportPlay,#exportScrub,.export input,.export select,.presets button').forEach(el=>el.disabled=true);$('#exportBtn').disabled=true;$('#cancelExport').hidden=false;$('#progress').hidden=false;$('#progress').value=0;$('#exportStatus').textContent='正在准备素材…';try{if(callMov){await callOverlayMOV($('#range').value==='custom'?{start,end}:null,fps);if(!cancelled)$('#progress').value=1;return;}if(state.module==='call')CallStudio.ready(format==='png'?time:start,format==='png'?time:end,true);else if(!o.transparent)StoryPlayback.checkAssets(format==='png'?time:start,format==='png'?time:end);await readyAssets();if(format==='png'){if(state.module==='call')await CallStudio.seek(time);else if(!o.transparent)await StoryPlayback.seek(time);await download(await blobCanvas(outputCanvas(time,o,$('#crop').checked)),safeName()+'-'+time.toFixed(2)+'s.png')}else if(format==='mov'){await exportAlphaMOV(start,end,o,fps)}else if(format==='video'){await video(start,end,o,fps)}else{const count=Math.ceil((end-start)*fps);if(count>1800)throw Error('单次序列请控制在 1800 帧以内，使用时间范围分段导出');let files=[],bytes=0;for(let i=0;i<count&&!cancelled;i++){if(!o.transparent)await StoryPlayback.seek(start+i/fps);const blob=await blobCanvas(outputCanvas(start+i/fps,o,false));bytes+=blob.size;if(bytes>400*1024*1024)throw Error('序列超过 400 MB，请缩短片段或降低分辨率');files.push({name:`frame_${String(i).padStart(5,'0')}.png`,data:new Uint8Array(await blob.arrayBuffer())});$('#progress').value=(i+1)/count;$('#exportStatus').textContent=`正在生成 ${i+1} / ${count} 帧`;if(i%3===0)await new Promise(r=>setTimeout(r,0))}if(!cancelled){files.push({name:'sequence.json',data:new TextEncoder().encode(JSON.stringify({fps,start,end,frames:count,transparent:o.transparent},null,2))});await download(zip(files),safeName()+'-png-sequence.zip')}}$('#progress').value=1;if(cancelled)$('#exportStatus').textContent='已取消导出';}catch(err){$('#exportStatus').textContent=cancelled?'已取消导出':err.message;if(!cancelled)toast(err.message)}finally{exporting=false;document.querySelectorAll('#screenLanguageControls select,#screenLanguageControls button,header input,header button,nav button,#presetPanel button,#editor input,#editor textarea,#editor select,#editor button,#storyTimeline input,#storyTimeline button,#storyTimeline textarea,#storyTimeline select,#exportPlay,#exportScrub,.export input,.export select,.presets button').forEach(el=>el.disabled=false);$('#exportBtn').disabled=false;$('#cancelExport').hidden=true;Workspace.updateExportControls();sync()}};
if(state.videoSettings){const v=state.videoSettings;state.videoSettings={start:Math.max(0,Number(v.start)||0),end:Math.max(.1,Number(v.end)||60),short:v.short==='loop'?'loop':'freeze',sound:v.sound!==false}}

window.addEventListener('DOMContentLoaded', () => {
 CallStudio.attach();
 ProjectMedia.migrateBackground();
 editor();
 StoryEditor.refresh();
 exportSettings();
 editorReady=true;
 resizePreview();
 sync();
 // Signal only after the editor and its first canvas frame exist. A document
 // load alone can succeed even when a dependency failed to initialize.
 if(window.parent!==window&&new URLSearchParams(location.search).has('frame')){
  // WebKit can attribute an animation-frame callback to the parent window.
  // Send from the editor's own DOM event so the host can verify event.source.
  window.parent.postMessage({type:'frame:chat-editor-ready'},location.origin);
 }
 if(!presetPreviewPage){
  BackgroundMedia.restore();
  StoryMedia.restore();
  ProjectMedia.restore();
 }
});


if(presetPreviewPage){
 window.loadPresetPreview=async (saved, interval)=>{
  const files=new Map((saved.files||[]).map(({key,file})=>[key,file]));
  state=HomeLocale.refresh(validate(structuredClone(saved.project)));
  ProjectMedia.normalize();
  ProjectMedia.migrateBackground();
  resetProjectView();
  const loads=[ProjectMedia.restore(files),readyAssets()];
  if(state.videoName&&files.has(state.videoKey||'background'))loads.push(BackgroundMedia.attach(files.get(state.videoKey||'background'),true));
  if(state.story?.b?.key&&files.has(state.story.b.key))loads.push(StoryMedia.attach(files.get(state.story.b.key),true));
  await Promise.all(loads);
  if(state.module==='call'){
   CallStudio.ready(0,total());
   await CallStudio.seek(0);
  }else if(state.module==='chat'){
   const {start=0,end=total()}=interval||{};StoryPlayback.checkAssets(start,end);
   await StoryPlayback.seek(start);
  }
  sync();
 };
}

if(window.parent!==window&&new URLSearchParams(location.search).has('frame')){
 const supported=()=>['chat','home'].includes(state.module);
 const top=$('#topEndcardShot'), add=$('#addEndcardShot'), assets=$('#addEndcardMaterial');
 top.hidden=false;assets.hidden=false;
 // Use the existing range controls so preview and capture cannot silently differ.
 top.addEventListener('click',()=>{if(!supported())return toast('第一版仅支持聊天模拟和主页双列流');$('#topExport').click();add.focus()});
 add.addEventListener('click',async()=>{
  if(!supported()||exporting)return;
  add.disabled=true;
  try{
   const {start,end}=exportInterval();
   if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<.1)throw Error('请选择至少 0.1 秒的有效时间范围');
   const options=compositionOpts(),shot=await window.PresetLibrary.snapshotForEndcard();
   window.parent.postMessage({type:'frame:add-endcard-shot',shot:{...shot,options:{...options,scope:'full',transparent:false},start,end}},location.origin);
   toast('已发送场景快照至尾版工作台');
  }catch(error){toast(error.message)}finally{add.disabled=false}
 });
 $('#topExport').addEventListener('click',()=>{add.hidden=!supported()});
 assets.addEventListener('click',()=>{
  const list=window.parent.frameSharedMaterials?.()||[];
  if(!list.length)return toast('还没有共用素材，请在尾版制作或 Ad Spark 添加。');
  const d=document.createElement('dialog');const h=document.createElement('h2');h.textContent='本页共用素材';d.append(h);
  for(const {file} of list){
   const b=document.createElement('button');b.type='button';b.textContent='导入 '+file.name;d.append(b);
   b.onclick=async()=>{b.disabled=true;try{const owner=state;const result=await ProjectMedia.importFile(file,owner,{relink:false});if(result){queueDraftSave();Workspace.refreshAssets();toast('素材已加入当前模拟项目');d.close();}}catch(e){toast(e.message)}finally{b.disabled=false}};
  }
  const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>d.close();d.append(close);d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 });
}
if(presetPreviewPage){
 window.frameShotRender={
  async paint(t,o){if(state.module==='chat')await StoryPlayback.seek(t);exporting=true;try{return outputCanvas(t,o)}finally{exporting=false}},
  async movie(start,end,o,width,signal,progress){
   signal?.throwIfAborted();
   const abort=()=>{cancelled=true;cancelVideoExport?.()};
   signal?.addEventListener('abort',abort,{once:true});cancelled=false;exporting=true;
   try{$('#resolution').value=width===720?'720':'1080';const blob=await video(start,end,o,30,progress||(()=>{}));signal?.throwIfAborted();return blob}
   finally{exporting=false;signal?.removeEventListener('abort',abort)}
  }
 };
}
