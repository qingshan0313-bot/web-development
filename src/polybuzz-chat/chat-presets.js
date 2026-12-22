'use strict';

(() => {
  if(presetPreviewPage)return;
  const intro = 'You always stood up for him when he was bullied, but now he’s a powerful man';
  const opening = [
    'Yes, you always defended Dextter from the biggest bullies at that school. Back then, without fear or shame of him. You would get hurt in his place.',
    'They mocked him for being a little taller, and out of envy too. He suffered so much, but you were the only one who never cared about that, and you were his friend until they finished school, each one following a different path. You gave him a strong hug in farewell and kissed his forehead; he was already madly in love with you.',
    '💞',
    'Years passed and today he is one of the most powerful men in the world, a billionaire, cold to everyone, with black hair and striking eyes.',
    'But his only weakness is you, the girl who always defended him and got hurt for him. Every day he only thinks of you, every strong memory, that same passion alive inside him, and the longing.',
    '💕',
    'Now you are at the market picking up some basic things, still with that same surreal, hypnotizing natural beauty.',
    'You go to the checkout, but as you walk there you bump into Dextter, making him drop something in his hand; you bend down to pick it up, still not recognizing him.'
  ].join('\n');

  const preset = {
    character: 'Dextter',
    avatar: 'assets/dextter-avatar.webp',
    userAvatar: initial.userAvatar,
    background: 'assets/dextter-background.webp',
    intro,
    history: 0,
    historyTailLines: 0,
    endHold: 1.7,
    fontSize: 32,
    fontWeight: initial.fontWeight,
    bubbleOpacity: 70,
    userOpacity: initial.userOpacity,
    bubbleLimit: '3',
    bubbleOffset: 0,
    personFirst: false,
    voiceBadge: false,
    freeBadge: false,
    enterDuration: initial.enterDuration,
    characterAvatarVisible: true,
    userAvatarVisible: true,
    messages: [
      { role:'char', type:'text', mode:'pop', delay:.3, cps:14, text:opening },
      { role:'user', type:'text', mode:'pop', delay:.55, cps:26,
        text:"Oh my gosh, I am so sorry! I totally wasn't looking where I was going. Are you okay?" },
      { role:'char', type:'text', mode:'pop', delay:.5, cps:14,
        text:"*He looks down at you, a flicker of recognition crossing his usually stoic face. His eyes narrow slightly, studying your features with intensity.*\n\"I'm fine. Watch where you're going next time.\"\n*His voice is deep and commanding, but there's a hint of something softer beneath the surface.*" }
    ]
  };

  const dialog=$('#presetDialog');
  const form=$('#presetForm');
  const actions=$('#presetActions');
  const grid=$('#presetGrid');
  const notice=$('#presetNotice');
  const status=$('#presetStatus');
  const nameInput=$('#presetName');
  const cover=$('#presetCover');
  const coverInput=$('#presetCoverFile');
  const restore=$('#restoreDraft');
  const endpoint='/api/presets';
  const localPrefix='chat-preset:';
  const draftKey='preset-restore-draft';
  const conversationBackupKey='conversation-restore-draft';
  const partSize=16*1024*1024;
  const moduleLabels={chat:'聊天模拟',home:'主页双列流',inbox:'会话列表',create:'角色创建',call:'通话模拟'};
  function builtinPreset(id,title,project){
    const nameKey='preset-name:'+id;
    let name=title;
    try{name=localStorage.getItem(nameKey)||title;}catch{}
    return {name,nameKey,module:project.module||'chat',builtin:true,project,cover:project.module==='inbox'?project.inboxRows?.[0]?.image:project.background||project.cards?.[0]?.image,duration:legacyPresetDuration(project)};
  }

  const builtins=[
    builtinPreset('inbox-daily-v1','会话列表 · 日常问候',{module:'inbox',inboxRows:InboxList.defaults(),inboxScrollMode:'native',inboxUnread:true,duration:6,browseBackground:'#101011',statusTime:'9:41'}),
    builtinPreset('explore-v1','探索页 · 本期 8 位角色',{module:'home',homeLocale:'en',cards:HomeExplore.cards(),...HomeExplore.playbackDefaults,scrollSpeed:130,statusTime:'9:41',homeSearchMode:'expanded',homeSearchText:HomeLocale.ui({homeLocale:'en'}).search}),
    ...FemaleExplorePresets.map(({id,title,project})=>builtinPreset(id,title,project)),
    builtinPreset('dextter','Dextter',preset),
    ...chatStoryPresets.map(({id,title,character,intro,turns,asset=id,delays})=>
      builtinPreset(id,title,{
        ...preset,
        character,
        intro,
        voiceBadge:true,
        freeBadge:false,
        bubbleLimit:'0',
        avatar:`assets/${asset}-avatar.webp`,
        background:`assets/${asset}-background.webp`,
        endHold:2.1,
        messages:turns.map((text,index)=>{
          const user=index%2===1;
          return {
            role:user?'user':'char',
            type:'text',
            mode:'pop',
            delay:delays?.[index] ?? (index===0?.4:index===1?2.6:user?.85:.55),
            cps:user?23:14,
            text
          };
        })
      })
    )
  ];
  let entries=[],selectedPreset,operation,busy=false,refreshId=0,lastModule;
  let coverBlob=null,coverVersion=0,coverUrl;
  let draftAvailable=false;
  const player=$('#presetPlayer'),previewStatus=$('#presetPreviewStatus');
  let previewController,previewData;
  function closePreview(){
    previewController?.abort();
    previewController=previewData=null;
    player.replaceChildren();
    player.hidden=true;
    player.setAttribute('aria-busy','false');
    previewStatus.hidden=true;
  }
  function previewMessage(message){
    previewStatus.textContent=message;
    previewStatus.hidden=!message;
  }
  async function openPreview(item){
    closePreview();
    const controller=previewController=new AbortController();
    const {signal}=controller;
    previewMessage('正在加载预设预览…');
    player.setAttribute('aria-busy','true');
    previewData=fetchEntry(item,{signal,onProgress:previewMessage});
    try{
      const saved=await previewData;
      if(signal.aborted)return;
      const frame=document.createElement('iframe');
      frame.title='预设播放预览';
      frame.src='./index.html?preset-preview=1';
      await new Promise((resolve,reject)=>{
        frame.addEventListener('load',resolve,{once:true});
        frame.addEventListener('error',reject,{once:true});
        signal.addEventListener('abort',resolve,{once:true});
        player.replaceChildren(frame);
      });
      if(signal.aborted)return;
      if(!frame.contentWindow?.loadPresetPreview)throw Error('播放器加载失败');
      await frame.contentWindow.loadPresetPreview(saved);
      if(signal.aborted)return;
      showCover(null);
      player.hidden=false;
      previewMessage('');
    }catch(error){
      if(!signal.aborted){
        player.replaceChildren();
        previewMessage('无法播放预览：'+(error.message||'请关闭后重试'));
      }
    }finally{if(!signal.aborted)player.setAttribute('aria-busy','false');}
  }

  async function storage(mode, run) {
    const db=await new Promise((resolve,reject)=>{
      const request=indexedDB.open('frame-polybuzz-media-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('files');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    try{
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('files', mode);
        const request=run(tx.objectStore('files'));
        tx.oncomplete=()=>resolve(request?.result);
        tx.onabort=()=>reject(tx.error||Error('无法访问本机项目素材'));
      });
    }finally{db.close();}
  }

  async function request() {
    throw Error('原站共享库未接入 Frame；可以使用内置预设和本机预设。');
  }
  async function api(path,{method='GET',key,data,body,signal}={}){
    const headers={};
    if(key)headers['X-Preset-Key']=key;
    if(data!==undefined){headers['Content-Type']='application/json';body=JSON.stringify(data);}
    return (await request(path,{method,headers,body,signal})).json();
  }

  const itemPath=item=>'/item/'+item.id;
  const keyFor=id=>{
    try{return localStorage.getItem('preset-manager:'+id);}catch{return null;}
  };
  const createKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),value=>value.toString(16).padStart(2,'0')).join('');
  const allow=()=>!busy&&!exporting&&!BackgroundMedia.busy;
  const displayTime=seconds=>typeof seconds==='number'?new Date(Math.max(0,Math.round(seconds))*1000).toISOString().slice(seconds>=3600?11:14,19):'';
  const fileBlob=(source,quality)=>new Promise((resolve,reject)=>source.toBlob(
    blob=>blob?resolve(blob):reject(Error('无法生成预设封面')),'image/jpeg',quality));
  const coverFor=entry=>entry.cover||(entry.id?endpoint+itemPath(entry)+'/cover':'');

  function showCover(src){
    if(coverUrl)URL.revokeObjectURL(coverUrl);
    coverUrl=src instanceof Blob?URL.createObjectURL(src):undefined;
    if(src)cover.src=coverUrl||src;
    else cover.removeAttribute('src');
    cover.hidden=!src;
  }

  async function snapshotCover(){
    Workspace.returnPreview();
    stop();
    StoryEditor.clearPreview();
    if(state.module==='call')await CallStudio.seek(time);
    else if(state.module==='chat')await StoryPlayback.seek(time);
    const frame=document.createElement('canvas');
    frame.width=270;frame.height=480;
    const ctx=frame.getContext('2d');
    ctx.scale(.25,.25);
    render(ctx,time,compositionOpts());
    return fileBlob(frame,.82);
  }

  async function imageCover(source){
    const image=new Image();
    image.src=source;
    await image.decode();
    const frame=document.createElement('canvas');
    frame.width=270;frame.height=480;
    const scale=Math.min(frame.width/image.width,frame.height/image.height);
    const ctx=frame.getContext('2d');
    ctx.fillStyle='#24212b';ctx.fillRect(0,0,frame.width,frame.height);
    ctx.drawImage(image,(frame.width-image.width*scale)/2,(frame.height-image.height*scale)/2,image.width*scale,image.height*scale);
    return fileBlob(frame,.82);
  }

  function renderGrid(){
    const query=$('#presetSearch').value.trim().toLowerCase();
    const matching=entries.filter(item=>item.name.toLowerCase().includes(query));
    grid.innerHTML='';
    for(const item of matching){
      const button=document.createElement('button');
      button.type='button';
      button.className='preset-card';
      const src=coverFor(item);
      button.innerHTML=`<span class="preset-thumb">${src?'<img loading="lazy" alt="">':''}
        ${item.duration!=null?'<small>'+displayTime(item.duration)+'</small>':''}</span>
        <span class="preset-card-name">${esc(item.name)}</span>${item.local?'<small>本机预设</small>':''}`;
      button.title=item.name;
      if(src)button.querySelector('img').src=src;
      button.onclick=()=>openEntry(item);
      grid.append(button);
    }
    if(!matching.length){
      const empty=document.createElement('p');
      empty.className='subtle';
      empty.textContent=query?'没有同名预设':'这个模块还没有预设';
      grid.append(empty);
    }
    restore.hidden=!draftAvailable;
  }

  async function refresh(){
    const module=state.module;
    const id=++refreshId;
    if(lastModule!==module){$('#presetSearch').value='';lastModule=module;}
    entries=builtins.filter(item=>item.module===module);
    notice.textContent='正在读取共享预设…';
    renderGrid();
    const local=module==='chat'?storage('readonly',store=>store.getAllKeys(IDBKeyRange.bound(localPrefix,'chat-preset;',false,true))):Promise.resolve([]);
    const [cloud,old,draft]=await Promise.allSettled([
      Promise.resolve([]),local,storage('readonly',store=>store.get(draftKey))
    ]);
    if(id!==refreshId||state.module!==module)return;
    if(cloud.status==='fulfilled')entries.push(...cloud.value);
    if(old.status==='fulfilled'){
      const locals=old.value.map(key=>({local:true,key,name:key.slice(localPrefix.length),module}));
      entries.push(...locals);
      for(const item of locals)storage('readonly',store=>store.get(item.key)).then(record=>{
        if(id!==refreshId||state.module!==module||!record?.project)return;
        item.cover=record.project.background||record.project.avatar;
        item.duration=legacyPresetDuration(record.project);
        renderGrid();
      }).catch(()=>{});
    }
    if(draft.status==='fulfilled'){
      const record=draft.value;
      const scoped=record?.token===state.presetUndoToken&&record?.undo?.module===module;
      draftAvailable=Boolean(scoped||record?.project);
      restore.textContent=scoped?'撤销上次应用预设':'恢复旧版预设备份';
    }
    notice.textContent=cloud.status==='rejected'?cloud.reason.message:'';
    renderGrid();
  }

  function openEntry(item){
    if(!allow())return;
    stop();
    sync();
    selectedPreset=item;
    operation=null;
    form.hidden=true;
    actions.hidden=false;
    status.textContent=[moduleLabels[item.module],displayTime(item.duration)].filter(Boolean).join(' · ')+' · 应用后替换此模块内容，保留项目素材及其他模块。';
    $('#presetTitle').textContent=item.name;
    showCover(coverFor(item));
    $('#publishLocal').hidden=true;
    const canManage=Boolean(item.id&&keyFor(item.id));
    $('#renamePreset').hidden=!(canManage||item.builtin||item.local);
    for(const id of ['replacePreset','deletePreset'])$('#'+id).hidden=!(canManage||item.local);
    dialog.showModal();
    void openPreview(item);
  }

  function setupForm(kind){
    if(!allow())return;
    operation=kind;
    form.hidden=false;
    actions.hidden=true;
    const rename=kind==='rename';
    const editing=rename||kind==='replace';
    $('#presetTitle').textContent=rename?'重命名预设':kind==='replace'?'更新本机预设':'保存到本机预设库';
    $('#presetSubmit').textContent=rename?'保存名称':kind==='replace'?'更新预设':'保存到本机';
    const renameScope=$('#presetRenameScope');
    renameScope.hidden=!(rename&&(selectedPreset.builtin||selectedPreset.local));
    renameScope.textContent='此预设的名称保存在当前浏览器。';
    $('#renamePreset').hidden=true;
    $('#presetAudience').hidden=rename;
    $('#presetCoverPicker').hidden=rename;
    nameInput.value=(editing||kind==='local'?selectedPreset.name:state.name).slice(0,80);
    coverInput.value='';
    coverBlob=null;
    status.textContent='';
    const revision=++coverVersion;
    if(!dialog.open)dialog.showModal();
    if(!rename){
      closePreview();
      showCover(null);
      const generate=kind==='local'?storage('readonly',store=>store.get(selectedPreset.key)).then(({project})=>
        imageCover(project.background||project.avatar||initial.avatar)):snapshotCover();
      generate.then(blob=>{
        if(revision!==coverVersion||!dialog.open)return;
        coverBlob=blob;
        showCover(blob);
      }).catch(error=>{if(revision===coverVersion&&dialog.open)status.textContent=error.message;});
    }
    nameInput.focus();
    nameInput.select();
  }

  function sharedProject(source){
    const project=structuredClone(source);
    const keep=[...PresetApply.fields[project.module],...({
      home:['browseBackground','duration','statusTime'],inbox:['browseBackground','duration','statusTime'],
      create:['duration'],call:['videoName','videoKey','videoSettings','story']
    }[project.module]||[])];
    const extracted={...structuredClone(initial),name:project.name,module:project.module,
      layers:{[project.module]:project.layers?.[project.module]},
      moduleExport:{[project.module]:project.moduleExport?.[project.module]},assets:[]};
    for(const key of keep)if(Object.hasOwn(project,key))extracted[key]=project[key];
    if(project.module==='chat'){
      extracted.messages=project.messages;
      const screen=ScreenLocale.normalize(project);
      extracted.screenLocales={chat:screen.screenLocales.chat};
      extracted.screenUiOverrides={chat:screen.screenUiOverrides.chat||{}};
    }
    if(project.module!=='chat'&&project.module!=='home'){
      extracted.screenLocales={[project.module]:project.screenLocales?.[project.module]||'en'};
      extracted.screenUiOverrides={[project.module]:project.screenUiOverrides?.[project.module]||{}};
    }
    for(const key of ['chUiOverrides','coUiOverrides']){
      if(project[key]?.[project.module])extracted[key]={[project.module]:project[key][project.module]};
    }
    const references=project.module==='chat'?PresetApply.chatRefs(project):new Set();
    if(project.module==='call'){
      const call=CallModel.normalize(project.call);
      for(const props of [call,...call.clips.map(clip=>clip.props)]){
        for(const key of ['incomingImage','incomingVideo','connectedVideo','connectedImage','voice'])if(props[key])references.add(props[key]);
      }
    }
    extracted.assets=(project.assets||[]).filter(asset=>references.has(asset.id));
    if(project.module==='call'){
      if(!references.has('legacy-a')){delete extracted.videoName;delete extracted.videoKey;delete extracted.videoSettings;}
      if(!references.has('legacy-b'))delete extracted.story;
    }
    for(const reference of references){
      if(!reference)continue;
      const valid=reference==='legacy-a'?extracted.videoName:reference==='legacy-b'?extracted.story?.b?.key:
        extracted.assets.some(asset=>asset.id===reference);
      if(!valid)throw Error('项目引用了缺失素材，请先重新关联。');
    }
    return extracted;
  }

  function mediaSlots(project){
    const files=(project.assets||[]).filter(asset=>asset.type!=='image')
      .map(asset=>({key:asset.id,name:asset.name,file:ProjectMedia.source(asset.id)}));
    for(const slot of PresetApply.videoSlots(project))files.push({key:slot.key,name:slot.name,file:ProjectMedia.source(slot.id)});
    return files;
  }

  async function collectMedia(project,prior,required){
    const files=await Promise.all(mediaSlots(project).map(async ({key,name,file})=>{
      const original=prior?.find(item=>item.key===key)?.file||(!prior&&file)||(!prior&&await storage('readonly',store=>store.get(key)));
      if(!(original instanceof File)||original.name!==name){
        if(required)throw Error('请先重新导入素材：'+name);
        return null;
      }
      return {key,file:original};
    }));
    return files.filter(Boolean);
  }

  async function run(action){
    if(!allow())return;
    busy=true;
    for(const input of dialog.querySelectorAll('button,input'))input.disabled=true;
    restore.disabled=true;
    try{await action();}
    catch(error){if(dialog.open)status.textContent=error.message;else toast(error.message);}
    finally{
      busy=false;
      for(const input of dialog.querySelectorAll('button,input'))input.disabled=false;
      restore.disabled=false;
    }
  }

  async function publish(name){
    const local=operation==='local'?await storage('readonly',store=>store.get(selectedPreset.key)):null;
    if(operation==='local'&&!local)throw Error('找不到本机预设');
    const source=local?.project||state;
    const project=validate(sharedProject(source));
    const files=await collectMedia(project,local?.files,true);
    const duration=local?(local.duration??legacyPresetDuration(project)):total();
    const thumbnail=coverBlob||await (local?imageCover(project.background||project.avatar):snapshotCover());
    const id=operation==='replace'?selectedPreset.id:crypto.randomUUID();
    const key=keyFor(id)||createKey();
    const stage=crypto.randomUUID();
    const upload='/upload/'+stage;
    const manifest=files.map(({key,file})=>({key,name:file.name,type:/^(video|audio)\//.test(file.type)?file.type:'',size:file.size}));
    const configBlob=new Blob([JSON.stringify(project)],{type:'application/json'});
    if(configBlob.size>24*1024*1024)throw Error('预设图片和配置超过 24 MB，请压缩图片后重试');
    if(manifest.reduce((sum,file)=>sum+file.size,0)>750*1024*1024)throw Error('预设引用的音视频共超过 750 MB，请精简素材');
    localStorage.setItem('preset-manager:'+id,key);
    await api(upload,{method:'POST',key});
    try{
      status.textContent='正在上传封面和项目…';
      await api(upload+'/cover',{method:'PUT',key,body:thumbnail});
      await api(upload+'/project',{method:'PUT',key,body:configBlob});
      for(const [index,{file}] of files.entries()){
        for(let offset=0,part=0;offset<file.size;offset+=partSize,part++){
          status.textContent='正在上传素材 '+(index+1)+'/'+files.length+' · '+file.name+' · '+Math.floor(offset/file.size*100)+'%';
          await api(upload+'/file-'+index+'-'+part,{method:'PUT',key,body:file.slice(offset,offset+partSize)});
        }
      }
      await api('/item/'+id,{method:'PUT',key,data:{stage,name,duration,module:project.module,files:manifest}});
    }catch(error){
      await api(upload,{method:'DELETE',key}).catch(()=>{});
      throw error;
    }
  }

  function legacyPresetDuration(project){
    if(['home','inbox'].includes(project.module))return Number(project.duration)||HomeExplore.playbackDefaults.duration;
    if(project.module==='create')return Number(project.duration)||12;
    if(project.sequence?.length)return project.sequence.reduce((end,item)=>{
      const length=item.pause?item.pause.duration:item.to-item.from;
      return Math.max(end,(item.at??end)+length);
    },0)+(project.endHold||0);
    let end=0;
    for(const [index,message] of project.messages.entries()){
      if(message.history??(index<project.history&&!Number.isFinite(message.at)))continue;
      const typed=typingSeconds(message);
      const next=message.at??(end+message.delay+typed);
      end=Math.max(end,next+(project.enterDuration??.45));
    }
    return Math.max(1,end+(project.endHold??project.hold??0),project.videoSettings?.end||0);
  }

  async function fetchEntry(item,{signal,onProgress=()=>{}}={}){
    if(item.builtin)return {project:{...structuredClone(initial),...structuredClone(item.project),name:item.name,
      layers:{chat:{...fullOpts,intro:true}}},files:[]};
    if(item.local){
      const saved=await storage('readonly',store=>store.get(item.key));
      if(!saved)throw Error('找不到本机预设');
      return saved;
    }
    const path=itemPath(item);
    const {files:manifest,stage}=await api(path+'/manifest',{signal});
    const version='?version='+encodeURIComponent(stage);
    const project=await api(path+'/project'+version,{signal});
    const files=[];
    for(const [index,meta] of manifest.entries()){
      const chunks=[];
      for(let offset=0,part=0;offset<meta.size;offset+=partSize,part++){
        onProgress('正在加载预览素材 '+(index+1)+'/'+manifest.length+' · '+meta.name);
        const response=await request(path+'/file-'+index+'-'+part+version,{signal});
        const blob=await response.blob();
        if(blob.size!==Math.min(partSize,meta.size-offset))throw Error('素材未完整载入：'+meta.name);
        chunks.push(blob);
      }
      files.push({key:meta.key,file:new File(chunks,meta.name,{type:meta.type})});
    }
    return {project,files};
  }

  async function openSaved(saved){
    const next=validate(saved.project);
    await storage('readwrite',store=>{
      for(const {key,file} of saved.files||[])store.put(file,key);
    });
    await openProject(next);
    restoreProjectExportOptions();
    Workspace.show('presets');
  }

  function restoreProjectExportOptions(){
    const values=state.moduleExport?.[state.module]||state.exportOptions;
    if(!values)return;
    for(const id of exportIds){
      if(!Object.hasOwn(values,id))continue;
      const input=$('#'+id);
      if(input.type==='checkbox')input.checked=Boolean(values[id]);
      else input.value=values[id];
    }
    exportSettings();
  }

  $('#newPreset').onclick=()=>setupForm('new');
  $('#presetSearch').oninput=renderGrid;
  $('#publishLocal').onclick=()=>setupForm('local');
  $('#renamePreset').onclick=()=>setupForm('rename');
  $('#replacePreset').onclick=()=>setupForm('replace');
  dialog.addEventListener('close',()=>{$('#presetSubmit').disabled=false;});
  coverInput.onchange=async()=>{
    const file=coverInput.files?.[0];
    if(!file)return;
    const revision=++coverVersion;
    const url=URL.createObjectURL(file);
    $('#presetSubmit').disabled=true;
    try{
      const blob=await imageCover(url);
      if(revision===coverVersion&&dialog.open){coverBlob=blob;showCover(blob);}
    }catch{status.textContent='无法读取封面图片';}
    finally{URL.revokeObjectURL(url);if(revision===coverVersion)$('#presetSubmit').disabled=false;}
  };
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open){coverVersion++;closePreview();showCover(null);}});
  form.onsubmit=event=>{
    event.preventDefault();
    void run(async()=>{
      const name=nameInput.value.trim();
      if(!name)throw Error('请输入预设名称');
      if(operation==='rename'){
        const item=selectedPreset;
        if(item.builtin){
          localStorage.setItem(item.nameKey,name);
        }else if(item.local&&name!==item.name){
          const original=await storage('readonly',store=>store.get(item.key));
          if(!original)throw Error('找不到本机预设');
          const newKey=localPrefix+name;
          try{
            await storage('readwrite',store=>{
              store.add(original,newKey);
              store.delete(item.key);
            });
          }catch(error){
            if(await storage('readonly',store=>store.getKey(newKey)))throw Error('已有同名本机预设');
            throw error;
          }
          item.key=newKey;
        }else if(item.id)await api(itemPath(item),{method:'PATCH',key:keyFor(item.id),data:{name}});
        item.name=name;
        operation=null;
        form.hidden=true;
        actions.hidden=false;
        $('#renamePreset').hidden=false;
        $('#presetTitle').textContent=name;
        status.textContent='名称已保存';
        await refresh();
        return;
      }
      const owner=state;
      const project=validate(sharedProject(owner));
      const files=await collectMedia(project,null,false);
      if(state!==owner)throw Error('项目已切换，请重新保存');
      const record={project,files,duration:total()};
      const key=localPrefix+name;
      if(operation==='replace'&&selectedPreset?.local){
        const prior=selectedPreset.key;
        await storage('readwrite',store=>{
          if(prior===key)store.put(record,key);
          else {store.add(record,key);store.delete(prior);}
        });
      }else{
        if(await storage('readonly',store=>store.getKey(key)))throw Error('已有同名本机预设');
        await storage('readwrite',store=>store.add(record,key));
      }
      dialog.close();
      await refresh();
      toast('本机预设已保存');
    });
  };
  $('#deletePreset').onclick=()=>{
    if(!allow()||!selectedPreset?.local||!confirm('删除本机预设「'+selectedPreset.name+'」？'))return;
    void run(async()=>{
      await storage('readwrite',store=>store.delete(selectedPreset.key));
      dialog.close();await refresh();toast('本机预设已删除');
    });
  };
  $('#applyPreset').onclick=()=>{
    if(!allow()||!confirm('将替换「'+moduleLabels[state.module]+'」的内容与设置。已导入的项目素材和其他模块会保留。是否应用？'))return;
    void run(async()=>{
      status.textContent='正在载入预设…';
      const saved=await (previewData?.catch(()=>fetchEntry(selectedPreset))??fetchEntry(selectedPreset));
      const project=structuredClone(state);
      const currentFiles=await collectMedia({module:project.module,assets:[],videoName:project.videoName,videoKey:project.videoKey,videoSettings:project.videoSettings,story:project.story},null,false);
      const plan=PresetApply.apply(state,{...saved,project:validate(saved.project)},currentFiles,()=>crypto.randomUUID());
      await storage('readwrite',store=>{
        for(const {key,file} of plan.files)store.put(file,key);
        store.put({undo:plan.undo,token:plan.token},draftKey);
      });
      await openProject(plan.next,{presetModule:project.module});
      restoreProjectExportOptions();
      Workspace.show('presets');
      dialog.close();toast('已应用到当前模块，可在预设库撤销');
    });
  };
  restore.onclick=()=>{
    if(!allow()||!confirm('返回到使用预设前的内容？'))return;
    void run(async()=>{
      const saved=await storage('readonly',store=>store.get(draftKey));
      if(!saved)throw Error('没有可恢复的内容');
      if(saved.undo){
        await openProject(PresetApply.restore(state,saved));
        restoreProjectExportOptions();
        Workspace.show('presets');
      }else await openSaved(saved);
      await storage('readwrite',store=>store.delete(draftKey));
      await refresh();
      toast('已恢复使用预设前的内容');
    });
  };
  async function backupConversation() {
    const current=state;
    const project=structuredClone(current);
    const files=await collectMedia(project,null,false);
    if (current!==state) throw Error('项目已经切换，请重新创建对话');
    await storage('readwrite',store=>store.put({project,files},conversationBackupKey));
  }
  async function restoreConversation() {
    const saved=await storage('readonly',store=>store.get(conversationBackupKey));
    if (!saved) throw Error('找不到新建前的项目');
    await openSaved(saved);
    await storage('readwrite',store=>store.delete(conversationBackupKey));
  }
  const hasConversationBackup=()=>storage('readonly',store=>store.getKey(conversationBackupKey));
  window.PresetLibrary={snapshotForEndcard:async()=>{const project=sharedProject(state);return {project,files:await collectMedia(project,undefined,true)}},refresh,backupConversation,restoreConversation,hasConversationBackup};
})();
