'use strict';
// A preset replaces one editor's composition, never the project or its library.
const PresetApply=(()=>{
 const fields={
  chat:['character','chatTitle','chatRoles','avatar','userAvatar','background','intro','introLocales','messages','history','hold','endHold','historyTailLines','fontSize',
   'fontWeight','bubbleOpacity','userOpacity','bubbleLimit','bubbleOffset','bubbleAnchor','personFirst','voiceBadge','freeBadge','translucentFreeBadge','chFreeBadge','coFreeBadge','coChatMore',
   'showSpeakerNames','enterDuration','chatChromeStyle','chatBubbleStyle','chatQuickRepliesVisible','characterAvatarVisible','userAvatarVisible',
   'sequence','story','videoName','videoKey','presetLegacy','videoSettings','speechLanguage','transcript','mainTrackMagnet','imageCrops'],
  home:['homeStyle','homeLocale','homeUiOverrides','cards','scrollSpeed','homeScrollMode','homeSearchMode','homeSearchText','coHomeFilterOpen'],
  inbox:['inboxStyle','inboxRows','inboxScrollMode','inboxUnread'],
  create:['character','avatar','intro','greeting','gender','imageCrops'],
  call:['call']
 };
 const maps=['layers','moduleExport','screenLocales','screenUiOverrides','chUiOverrides','coUiOverrides'];
 const callKeys=['incomingImage','incomingVideo','connectedVideo','connectedImage','voice'];
 const clone=structuredClone;
 const owns=(obj,key)=>Object.hasOwn(obj||{},key);
 const roleModule=module=>['chat','create'].includes(module);
 function copyField(target,source,key){
  if(owns(source,key)&&source[key]!==undefined)target[key]=clone(source[key]);
  else delete target[key];
 }
 function visitCall(call,fn){
  for(const entry of [call,...(call?.clips||[]).map(clip=>clip.props)]){
   if(entry)for(const key of callKeys)if(entry[key])entry[key]=fn(entry[key]);
  }
 }
 function callRefs(call){
  const found=new Set();
  for(const entry of [call,...(call?.clips||[]).map(clip=>clip.props)])
   if(entry)for(const key of callKeys)if(entry[key])found.add(entry[key]);
  return found;
 }
 function visitChatAttachments(project,visit){
  const messages=[...(project.messages||[]),...(project.story?.bMessages||[]),...(project.sequence||[]).flatMap(clip=>clip.messages||[])];
  for(const message of messages)if(message.videoAsset)visit(message);
 }
 function chatRefs(project){
  const ids=new Set((project.sequence||[]).map(clip=>clip.assetId).filter(Boolean));
  visitChatAttachments(project,message=>ids.add(message.videoAsset));
  return ids;
 }
 function videoSlots(project){
  const list=[];
  if(project.videoName)list.push({id:'legacy-a',key:project.videoKey||'background',type:'video',name:project.videoName,length:project.videoSettings?.end||.1});
  if(project.story?.b?.key){const b=project.story.b;list.push({id:'legacy-b',key:b.key,type:'video',name:b.name,length:b.length||b.end||.1});}
  return list;
 }
 function capture(project,module=project.module){
  const data={module,fields:{},maps:{},scoped:(project.assets||[]).filter(asset=>asset.presetModule===module)};
  for(const key of fields[module])copyField(data.fields,project,key);
  if(module!=='chat')copyField(data.fields,project,'duration');
  for(const key of maps)if(owns(project[key],module))data.maps[key]=project[key][module];
  return clone(data);
 }
 function replaceFields(next,snapshot){
  const {module}=snapshot;
  for(const key of fields[module])copyField(next,snapshot.fields,key);
  if(module!=='chat'){
   copyField(next,snapshot.fields,'duration');
   next.durations={...next.durations,[module]:next.duration};
  }
  for(const key of maps){
   next[key]??={};
   if(owns(snapshot.maps,key))next[key][module]=clone(snapshot.maps[key]);
   else delete next[key][module];
  }
  if(roleModule(module)){
   next.roles??={};
   next.roles[module]={character:next.character,avatar:next.avatar,intro:next.intro,crop:next.imageCrops?.avatar};
  }
 }
 function usedElsewhere(project,module){
  return module==='chat'?callRefs(project.call):chatRefs(project);
 }
 function apply(current,saved,currentFiles,uid){
  const module=current.module,source=saved.project;
  if(module!==source.module||!fields[module])throw Error('请在预设所属的模块中应用');
  const files=[],next=clone(current),undo=capture(current),incoming=new Map((saved.files||[]).map(({key,file})=>[key,file]));
  const local=new Map((currentFiles||[]).map(({key,file})=>[key,file]));
  const remap=new Map();
  const external=usedElsewhere(current,module);
  next.assets=(next.assets||[]).filter(item=>item.presetModule!==module||external.has(item.id));
  const snapshot=capture(source);
  replaceFields(next,snapshot);
  if(next.module==='chat'){
   const archived=new Map();
   for(const {id,key,...asset} of videoSlots(current)){
    if(current.presetLegacy?.[id]&&!external.has(id))continue;
    const duplicate=next.assets.find(item=>item.legacySource===key&&item.name===asset.name);
    const newId=duplicate?.id||uid();
    if(!duplicate){
     next.assets.push({...asset,id:newId,legacySource:key});
     if(local.has(key))files.push({key:newId,file:local.get(key)});
    }
    archived.set(id,newId);
   }
   visitCall(next.call,id=>archived.get(id)||id);
   next.presetLegacy={};
   for(const {id,key,name} of videoSlots(source)){
    const file=incoming.get(key);
    if(!file||file.name!==name)throw Error('预设视频未完整载入：'+name);
    const replacement=uid();files.push({key:replacement,file});
    next.presetLegacy[id]=true;
    if(id==='legacy-a')next.videoKey=replacement;
    else next.story.b.key=replacement;
   }
  }else if(module==='call'){
   const references=callRefs(source.call);
   for(const {id,key,...asset} of videoSlots(source)){
    if(!references.has(id))continue;
    const file=incoming.get(key);
    if(!file||file.name!==asset.name)throw Error('预设通话视频未完整载入：'+asset.name);
    const replacement=uid();
    remap.set(id,replacement);
    next.assets.push({...asset,id:replacement,presetModule:module});
    files.push({key:replacement,file});
   }
  }
  const references=module==='chat'?chatRefs(source):
   module==='call'?callRefs(source.call):new Set();
  for(const asset of source.assets||[]){
   if(!references.has(asset.id))continue;
   const replacement=uid();
   remap.set(asset.id,replacement);
   next.assets.push({...clone(asset),id:replacement,presetModule:module});
   if(asset.type!=='image'){
    const file=incoming.get(asset.id);
    if(!file||file.name!==asset.name)throw Error('预设素材未完整载入：'+asset.name);
    files.push({key:replacement,file});
   }
  }
  for(const id of references){
   if(id&&!remap.has(id)&&!(module==='chat'&&videoSlots(source).some(slot=>slot.id===id)))
    throw Error('预设引用了缺失的素材');
  }
  if(module==='chat')for(const clip of next.sequence||[]){
   if(remap.has(clip.assetId))clip.assetId=remap.get(clip.assetId);
   if(remap.has(clip.continuity))clip.continuity=remap.get(clip.continuity);
  }
  if(module==='chat')visitChatAttachments(next,message=>{if(remap.has(message.videoAsset))message.videoAsset=remap.get(message.videoAsset);});
  if(module==='call')visitCall(next.call,id=>remap.get(id)||id);
  next.presetUndoToken=uid();
  return {next,files,undo,token:next.presetUndoToken};
 }
 function restore(current,record){
  const {undo,token}=record;
  if(!undo||current.module!==undo.module||current.presetUndoToken!==token)throw Error('这次预设操作已不能撤销');
  const next=clone(current),external=usedElsewhere(current,undo.module);
  next.assets=(next.assets||[]).filter(asset=>asset.presetModule!==undo.module||external.has(asset.id));
  const ids=new Set(next.assets.map(asset=>asset.id));
  next.assets.push(...clone(undo.scoped.filter(asset=>!ids.has(asset.id))));
  replaceFields(next,undo);
  delete next.presetUndoToken;
  return next;
 }
 return {fields,capture,videoSlots,chatRefs,apply,restore};
})();
if(typeof module!=='undefined')module.exports=PresetApply;
