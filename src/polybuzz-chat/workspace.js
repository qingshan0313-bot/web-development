'use strict';

const Workspace = (() => {
  const assets = $('#assetPanel');
  const propertyTabs = $('.chat-property-tabs');
  const tabs = {
    chat: [['dialogueProperties','台词'],['bubbleProperties','气泡设置'],['editProperties','聊天设置']],
    home: [['editProperties','角色卡'],['moduleProperties','页面设置']],
    inbox: [['editProperties','会话内容'],['moduleProperties','页面设置']],
    create: [['editProperties','角色资料'],['moduleProperties','播放设置']],
    call: [['moduleSelection','来电提醒','incoming'],['moduleSelection','通话界面','connected'],['editProperties','角色资料']]
  };
  let propertyIndex=0;
  let propertyModule;
  const bubbleProperties = $('#bubbleProperties');
  const dialog = $('#exportDialog');
  const exportPlay = $('#exportPlay');
  const exportScrub = $('#exportScrub');
  const currentPreset = $('#exportCurrent');
  const layerLabels = {
    chat:{ background:'背景', bubbles:'聊天气泡', nav:'顶部导航', avatars:'头像', input:'输入框与键盘', interaction:'互动', text:'文字', intro:'角色介绍' },
    home:{ nav:'顶部导航', bubbles:'角色卡', input:'底部导航' },
    inbox:{ nav:'顶部导航', bubbles:'会话列表', avatars:'角色头像', input:'底部导航' },
    create:{ nav:'顶部导航', input:'底部操作区' },
    call:{}
  };
  const moduleNames = { chat:'聊天模拟',home:'主页双列流',inbox:'会话列表',create:'角色创建',call:'通话模拟' };
  const exportLayers = { showNav:'nav',showBubbles:'bubbles',showAvatars:'avatars',showInput:'input',showIntro:'intro' };
  let tab = 'assets';
  let filter = 'all';
  let targetCard = 0;
  let sourcePreview;
  let sourceUrl;
  let importing = false;
  const batch = new Set();

  function setPropertyTab(index, scroll = true) {
    const activeTabs=tabs[state.module];
    propertyIndex=index;
    if(propertyModule!==state.module){
      propertyModule=state.module;
      propertyTabs.innerHTML=activeTabs.map(([id,label],i)=>
        `<button type="button" id="property-tab-${i}" data-property-tab="${i}" role="tab" aria-controls="${id}">${label}</button>`).join('');
    }
    const [id,,phase]=activeTabs[index];
    for(const button of propertyTabs.children){
      const active=Number(button.dataset.propertyTab)===index;
      button.setAttribute('aria-selected',String(active));
      button.tabIndex=active?0:-1;
    }
    for(const panel of $('.inspector-content').children)panel.hidden=panel.id!==id;
    $('#'+id).setAttribute('aria-labelledby','property-tab-'+index);
    if(phase)CallStudio.refreshSources(phase);
    if(scroll)$('.inspector-content').scrollTop=0;
  }

  function show(name, reveal = true) {
    if(reveal && desktop.matches && !presetPreviewPage && (name==='presets'||name==='assets')){
      if(workArea.classList.contains('stage-only'))focusStage(false);
      collapsed.resources=false;
      applyPanels();
    }
    if(name==='properties'){
      if(workArea.classList.contains('stage-only'))focusStage(false);
      const index=state.module==='call'&&CallStudio.selectedType()==='connected'?1:0;
      setPropertyTab(index);
      return;
    }
    tab=name;
    assets.hidden=name!=='assets';
    $('#presetPanel').hidden=name!=='presets';
    $$('[data-tab]').forEach(button=>{
      button.classList.toggle('active',button.dataset.tab===name);
      button.setAttribute('aria-pressed',String(button.dataset.tab===name));
    });
    if(name==='assets')refreshAssets();
    if(name==='presets')window.PresetLibrary?.refresh();
  }

  function returnPreview() {
    sourcePreview?.remove();
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceUrl=sourcePreview=undefined;
    canvas.hidden=false;
    $('#returnPreview').hidden=true;
    $('#stageTitle').textContent='成片预览 · 9:16';
    $('.playbar').hidden=false;
  }

  function reset() {
    returnPreview();
    CallStudio.reset();
    targetCard=0;
    setPropertyTab(state.module==='call'&&CallStudio.selectedType()==='connected'?1:0);
    updateInspector();
    batch.clear();
    filter=['chat','call'].includes(state.module)?'all':'image';
    show('assets',false);
  }

  function switchModule(next) {
    if (next===state.module) return;
    const previous=state.module;
    if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();
    const workTab=tab;
    state.durations ??= {create:state.duration};
    if (previous!=='chat') state.durations[previous]=state.duration;
    state.roles ??= {};
    const keys=['character','avatar','intro'];
    if (previous!=='home') state.roles[previous]={
      ...Object.fromEntries(keys.map(key=>[key,state[key]])),crop:state.imageCrops?.avatar
    };
    state.module=next;
    if(next==='chat')ProjectMedia.migrateBackground();
    if (next!=='chat') state.duration=state.durations[next]??(['home','inbox'].includes(next)?HomeExplore.playbackDefaults.duration:12);
    if (next!=='home') {
      const values=state.roles[next]||initial;
      for(const key of keys)state[key]=values[key];
      state.imageCrops??={};
      if(values.crop)state.imageCrops.avatar=values.crop;
      else delete state.imageCrops.avatar;
    }
    exportView=false;
    reset();
    if(workTab==='presets')show('presets');
    ScreenLanguage.cancel();
  }

  function bubbleLimitOptions() {
    const limit = String(state.bubbleLimit ?? (state.personFirst ? '3' : '0'));
    return ['1','2','3','0'].map(value =>
      `<option value="${value}" ${limit===value?'selected':''}>${value==='0'?'不限':value+' 条'}</option>`
    ).join('');
  }

  function renderBubbleSettings() {
    const check = (key, label, value) =>
      `<label class="check"><input type="checkbox" data-key="${key}" ${value?'checked':''}> ${label}</label>`;
    const opacity = (key, label) =>
      `<label>${label}<output>${state[key]}%</output><input type="range" data-key="${key}" min="0" max="100" value="${state[key]}" aria-label="${label}"></label>`;
    bubbleProperties.innerHTML = `
      <p class="bubble-settings-scope">应用于全部聊天气泡</p>
      <section class="bubble-settings-group">
        <h2>文字</h2>
        <div class="property-fields">
          <label>字号（1080p）<input data-key="fontSize" type="number" min="22" max="60" value="${state.fontSize}"></label>
          <label>字体粗细<select data-key="fontWeight">${[[300,'偏细'],[350,'适中'],[400,'标准'],[500,'偏粗']].map(([value,label]) =>
            `<option value="${value}" ${Number(state.fontWeight)===value?'selected':''}>${label}</option>`).join('')}</select></label>
        </div>
      </section>
      <section class="bubble-settings-group">
        <h2>气泡外观</h2>
        ${opacity('bubbleOpacity','角色气泡不透明度')}
        ${opacity('userOpacity','用户气泡不透明度')}
        <div class="bubble-settings-checks">
          ${check('voiceBadge','语音图标',state.voiceBadge!==false)}
          ${check(chatFreeBadgeKey(),'Free 标签',state[chatFreeBadgeKey()]===true)}
          ${check('showSpeakerNames','显示角色名称',showChatSpeakerNames())}
        </div>
      </section>
      <section class="bubble-settings-group">
        <h2>显示与动画</h2>
        <div class="property-fields">
          <label>同时显示气泡<select data-key="bubbleLimit">${bubbleLimitOptions()}</select></label>
          <label>入场时长 / 秒<input data-key="enterDuration" type="number" min="0" max="1.5" step="0.05" value="${state.enterDuration}"></label>
        </div>
        ${check('personFirst','人物优先',state.personFirst===true)}
        ${state.historyTailLines>0?`<label>开场消息只显示末尾几行（0 为完整）<input data-key="historyTailLines" type="number" min="0" max="30" value="${Number(state.historyTailLines)}"></label>`:''}
      </section>`;
  }

  function afterEditor() {
    const editor=$('#editor');
    const properties=$('#moduleProperties');
    properties.replaceChildren();
    if(state.module==='chat'){
      renderBubbleSettings();
      editor.querySelector('.chat-roles')?.insertAdjacentHTML('afterend',`<div class="chat-display-fields">
        <label class="check"><input type="checkbox" data-display="characterAvatarVisible" ${state.characterAvatarVisible!==false?'checked':''}> 显示角色头像</label>
        <label class="check"><input type="checkbox" data-display="userAvatarVisible" ${state.userAvatarVisible!==false?'checked':''}> 显示用户头像</label>
      </div>`);
      const wasOpen=$('#alignmentPanel details')?.open;
      const subtitlesOpen=$('#alignmentPanel [data-subtitle-tools]')?.open;
      $('#alignmentPanel').innerHTML=BackgroundMedia.alignmentPanel(wasOpen,subtitlesOpen);
    }else if(state.module==='inbox'){
      InboxList.ensure().forEach(row=>imageFor(row.image));
      properties.innerHTML=InboxStudio.pageHTML()+['nav','bubbles','avatars','input'].map(key=>`<label class="check"><input type="checkbox" data-property-layer="${key}" ${compositionOpts()[key]?'checked':''}> 显示${layerLabels.inbox[key]}</label>`).join('');
    }else if(state.module!=='call'){
      const duration=editor.querySelector('[data-key=duration]')?.closest('.field');
      if(duration)properties.append(state.module==='home'?duration.closest('.row'):duration);
      if(state.module==='home'){
        const settings=editor.querySelector('.home-settings');if(settings){properties.append(settings);settings.insertAdjacentHTML('afterbegin',InboxStudio.backgroundHTML());}
        const language=editor.querySelector('.home-language');if(language)properties.prepend(language);
        const cards=[...editor.querySelectorAll('[data-card]')];
        targetCard=Math.min(targetCard,Math.max(0,cards.length-1));
        editor.insertAdjacentHTML('afterbegin',`<div class="card-list inbox-choices" role="group" aria-label="选择角色卡">${state.cards.map((card,index)=>
          `<button type="button" data-select-card="${index}" aria-pressed="${index===targetCard}">${rolePicture(card.image,card.crop,'card')}<span class="role-name">${esc(card.name||'未命名角色')}</span></button>`).join('')}</div>`);
        for(const card of cards){
          card.hidden=+card.dataset.card!==targetCard;
          card.insertAdjacentHTML('beforeend','<div class="asset-actions"><button class="small" data-card-move="-1">上移</button><button class="small" data-card-move="1">下移</button></div>');
        }
      }else editor.insertAdjacentHTML('beforeend','<button data-avatar-picker>从素材区选择头像</button>');
      const settings=state.module==='home'?['nav','bubbles','input']:['nav','input'];
      properties.insertAdjacentHTML('beforeend',settings.map(key=>
        `<label class="check"><input type="checkbox" data-property-layer="${key}" ${compositionOpts()[key]?'checked':''}> 显示${layerLabels[state.module][key]}</label>`).join(''));
    }
    refreshRolePictures(editor);
    setPropertyTab(propertyModule===state.module?propertyIndex:0,false);
    updateInspector();
    if(tab==='assets')refreshAssets();
    ScreenLanguage.refresh();
  }

  function updateInspector() {
    const interaction=state.module==='chat'&&!$('#storyInspector').hidden&&!!$('#storyInspector .ix-tabs');
    propertyTabs.hidden=interaction;
    $('#alignmentPanel').hidden=interaction;
    propertyTabs.parentElement.classList.toggle('editing-interaction',interaction);
    $('#inspectorEmpty').hidden=state.module!=='chat'||!['storyInspector','clipPanel','chatDialogueList'].every(id=>$('#'+id).hidden);
  }

  function refreshAssets() {
    refreshChatTiles();
    const inventory=[...ProjectMedia.legacyVisible(),...ProjectMedia.visible()];
    const {module}=state;
    const call=module==='call';
    const supportsAudio=call||module==='chat';
    const rows=inventory.filter(asset=>(supportsAudio||asset.type!=='audio')&&(filter==='all'||asset.type===filter));
    const types=[['all','全部'],['image','图片'],['video','视频']];
    if(supportsAudio)types.push(['audio','音频']);
    const renderRows=items=>`<div class="asset-grid">${items.map(asset=>{
        const video=asset.type==='video';
        const audio=asset.type==='audio';
        const action=call?'用于通话…':audio?'':video?(module==='chat'?'＋ 添加到时间轴':''):{home:'替换角色图',inbox:'替换会话头像',create:'设为头像',chat:'应用图片…'}[module];
        const file=video||audio?ProjectMedia.source(asset.id):null;
        const thumb=asset.image||asset.thumb||(video&&StoryStrip.cover(file,()=>{if(tab==='assets')refreshAssets();}));
        return `<article><button class="asset-thumb${video&&!file?' is-missing':''}" data-source="${asset.id}" aria-label="预览 ${esc(asset.name)}" ${(module==='chat'&&(asset.type==='image'||video&&file)||!video&&module==='home')?'draggable="true"':''}>
          ${thumb?`<img loading="lazy" decoding="async" src="${esc(thumb)}" alt="">`:(audio?'♫ 音频':video?(file?'生成预览…':'重新导入'):'图片')}${video&&file?'<span class="asset-play" aria-hidden="true">▶</span>':''}<small>${video||audio?Number(asset.length).toFixed(1)+' 秒':'图片'}</small></button>
          <p class="asset-name" title="${esc(asset.name)}">${esc(asset.name)}</p>
          ${action?`<button data-apply="${asset.id}">${action}</button>`:''}
          ${video&&file&&asset.thumb&&module==='chat'?`<button data-add-video-message="${asset.id}">用作视频消息</button>`:''}
          ${asset.type==='image'&&module==='chat'?`<button data-add-background="${asset.id}">＋ 添加到时间轴</button>`:''}
          ${!video&&module==='home'?`<label class="check"><input type="checkbox" data-batch="${asset.id}" ${batch.has(asset.id)?'checked':''}> 选中以新增</label>`:''}</article>`;
      }).join('')}</div>`;
    const shared=rows.filter(asset=>!asset.presetModule),scoped=rows.filter(asset=>asset.presetModule);
    assets.innerHTML=`<div class="asset-entry-actions"><button class="primary" data-import ${importing?'disabled':''}>＋ 导入图片 / 视频${supportsAudio?' / 音频':''}</button>
      ${module==='chat'?'<button type="button" data-writer="new">＋ 新建对话</button><button type="button" data-restore-conversation hidden>恢复新建前的项目</button><button data-insert="interaction">＋ 插入互动</button><button data-insert="text">＋ 插入文字</button><button data-insert="recognize">识别并生成气泡</button>':''}
      ${call?'<button data-call-insert="incoming" title="在播放头位置插入来电提醒">＋ 插入来电提醒</button><button data-call-insert="connected" title="在播放头位置插入通话">＋ 插入通话</button>':''}</div>
      <input id="mediaPicker" type="file" accept="image/*,video/*,.mp4,.mov,.m4v,.webm${supportsAudio?",audio/*,.mp3,.wav,.m4a,.aac,.ogg":""}" multiple hidden>
      <div class="asset-filters">${types.map(([key,label])=>
        `<button data-filter="${key}" class="${filter===key?'active':''}">${label}</button>`).join('')}</div>
      <p class="subtle">项目共用素材${module==='chat'?' · 图片和视频可拖入背景轨，音频可用于文稿匹配':''}</p>
      ${module==='home'?`<label>换图目标<select id="cardTarget">${state.cards.map((card,index)=>`<option value="${index}" ${index===targetCard?'selected':''}>${esc(card.name)}</option>`).join('')}</select></label>`:''}
      ${renderRows(shared)}
      ${scoped.length?'<p class="subtle">本模块预设素材</p>'+renderRows(scoped):''}
      ${!rows.length?'<p class="subtle">可多选文件或拖入这里。点击缩略图预览。</p>':''}
      ${module==='home'&&batch.size?`<button class="wide" data-new-cards>新增 ${batch.size} 张角色卡</button>`:''}`;
    window.DialogueWriter?.showRestore();
  }

  async function importFiles(files) {
    if(!files.length||importing||exporting||BackgroundMedia.busy)return;
    importing=true;
    const owner=state;
    refreshAssets();
    const errors=[];
    for(const file of files){
      if(owner!==state)break;
      try{await ProjectMedia.importFile(file,owner);}
      catch(error){errors.push(file.name+'：'+error.message);}
    }
    importing=false;
    if(owner!==state)return;
    if(files.some(file=>file.type.startsWith('video/'))&&filter==='image')filter='all';
    refreshAssets();
    if(state.module==='call')CallStudio.refreshSources();
    update();
    if(errors.length)toast(errors[0]+(errors.length>1?'，另有 '+(errors.length-1)+' 项未导入':''));
  }

  function preview(asset) {
    const file=ProjectMedia.source(asset.id);
    if(asset.type!=='image'&&!file){toast('请重新导入原素材');return;}
    stop();
    returnPreview();
    sourcePreview=document.createElement(asset.type==='image'?'img':asset.type);
    sourcePreview.id='sourcePreview';
    if(file){
      sourceUrl=URL.createObjectURL(file);
      sourcePreview.src=sourceUrl;
      sourcePreview.controls=true;
      sourcePreview.playsInline=true;
    }else{
      sourcePreview.src=asset.image;
      sourcePreview.alt=asset.name;
    }
    canvas.hidden=true;
    $('.canvaswrap').append(sourcePreview);
    $('#returnPreview').hidden=false;
    $('#stageTitle').textContent='素材预览 · '+asset.name;
    $('.playbar').hidden=true;
  }

  function applyImage(asset) {
    if(state.module==='inbox'){InboxStudio.applyImage(asset);return;}
    if(state.module==='home'){
      if(!state.cards[targetCard]){toast('请先添加角色卡');return;}
      state.cards[targetCard].image=asset.image;
      delete state.cards[targetCard].crop;
      returnPreview();
      editor();
      update();
      return;
    }
    if(state.module==='create'){
      state.avatar=asset.image;
      if(state.imageCrops)delete state.imageCrops.avatar;
      returnPreview();
      editor();
      update();
      return;
    }
    const picker=document.createElement('dialog');
    picker.innerHTML='<h2>应用图片</h2><div class="asset-actions"><button data-use="avatar">角色头像</button><button data-use="userAvatar">用户头像</button><button data-use="background">添加到背景轨</button><button data-use="message">图片消息</button><button data-use="cancel">取消</button></div>';
    picker.onclick=event=>{
      const use=event.target.dataset.use;
      if(!use)return;
      if(use==='background'){picker.close();returnPreview();StoryEditor.addAsset(asset);return;}
      if(use==='message')StoryEditor.addImage(asset.image);
      else if(use!=='cancel'){
        state[use]=asset.image;
        if(state.imageCrops)delete state.imageCrops[use];
      }
      picker.close();
      returnPreview();
      editor();
      update();
    };
    picker.addEventListener('close',()=>picker.remove(),{once:true});
    document.body.append(picker);
    picker.showModal();
  }

  function layers() {
    const values=compositionOpts();
    const definitions=layerLabels[state.module];
    $('#layerTracks').innerHTML=Object.entries(definitions).filter(([key])=>state.module!=='chat'||!['background','bubbles','interaction','text'].includes(key))
      .map(([key,label])=>`<div class="layer-row"><button data-layer="${key}" aria-pressed="${values[key]!==false}">${values[key]===false?'⊘':'◉'} ${label}</button><span>${values[key]===false?'已隐藏':'全程显示'}</span></div>`).join('');
    $$('.story-labels [data-layer]').forEach(button=>{
      const visible=values[button.dataset.layer]!==false;
      button.setAttribute('aria-pressed',String(visible));
      button.textContent=visible?'◉':'⊘';
    });
  }

  const videoPreview = () => ['video','mov'].includes($('#format').value);
  const callOverlayMode=()=>state.module==='call'&&$('#format').value==='mov';
  let callOverlayRAF=0;
  function stopCallOverlayPreview(){
    cancelAnimationFrame(callOverlayRAF);
    callOverlayRAF=0;
  }
  function overlayPlan(){
    if(!callOverlayMode())return null;
    try{return callOverlayPlan($('#range').value==='custom'?exportInterval():null);}
    catch{return null;}
  }

  function exportPreviewRange() {
    if (!dialog.open || !videoPreview()) return null;
    if(callOverlayMode())return overlayPlan();
    const range=exportInterval();
    return Number.isFinite(range.start)&&Number.isFinite(range.end)&&range.start>=0&&range.start<range.end ? range : null;
  }

  function setCurrentPreset(active) {
    currentPreset.classList.toggle('active',active);
    currentPreset.setAttribute('aria-pressed',String(active));
  }

  function useCurrentPreset() {
    const options=compositionOpts();
    $('#exportScope').value='full';
    $('#format').value='video';
    $('#transparent').checked=false;
    $('#crop').checked=false;
    for (const [id,layer] of Object.entries(exportLayers)) $('#'+id).checked=options[layer]!==false;
    $$('.presets button').forEach(button=>button.classList.remove('active'));
    setCurrentPreset(true);
  }

  function updateExportControls() {
    stopCallOverlayPreview();
    dialog.classList.toggle('call-alpha-preview',callOverlayMode());
    $('#hideCallTimer').disabled=callOverlayMode()&&$('#callMovLayer').value==='timer';
    if (currentPreset.classList.contains('active')) {
      const options=compositionOpts();
      const matches=$('#range').value==='all'&&$('#format').value==='video'&&$('#exportScope').value==='full'&&!$('#transparent').checked&&
        Object.entries(exportLayers).every(([id,layer])=>!Object.hasOwn(layerLabels[state.module],layer)||
          $('#'+id).checked===(options[layer]!==false));
      setCurrentPreset(matches);
    }
    if (!dialog.open) return;
    const range=exportPreviewRange();
    showPreviewError('');
    if (!range || time<range.start || time>range.end) {
      if(playing)stop();
      if(range){time=Math.max(range.start,Math.min(time,range.end));sync();}
    }
  }

  function showPreviewError(message) {
    const error=$('#exportPreviewError');
    error.textContent=message;
    error.hidden=!message;
  }

  function toggleExportPlayback() {
    if (exporting) return;
    showPreviewError('');
    if (playing) { stop(); sync(); return; }
    const range=exportPreviewRange();
    if (!range) return;
    if(callOverlayMode()){
      if(callOverlayRAF){stopCallOverlayPreview();paintExport();return;}
      const from=time<range.start||time>=range.end?range.start:time;
      const start=performance.now();
      function tick(now){
        if(!dialog.open||exporting||!callOverlayMode()){stopCallOverlayPreview();return;}
        time=Math.min(range.end,from+(now-start)/1000);
        callOverlayRAF=time<range.end?requestAnimationFrame(tick):0;
        paintExport();
      }
      callOverlayRAF=requestAnimationFrame(tick);
      return;
    }
    StoryEditor.clearPreview();
    const start=time<range.start||time>=range.end?range.start:time;
    try { startPlayback(start,range.end); }
    catch (error) { showPreviewError(error.message); }
  }

  function openExport() {
    if(exporting)return;

    returnPreview();
    if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();
    stop();
    StoryEditor.clearPreview();
    time=Math.min(time,total());
    $('#exportTitle').textContent='导出 · '+moduleNames[state.module];
    const previous=state.moduleExport?.[state.module] ??
      (state.module==='chat'&&!state.moduleExport?state.exportOptions:null);
    for(const [id,value] of Object.entries({resolution:'1080',fps:'30',range:'all',rangeStart:'0',rangeEnd:'10'}))$('#'+id).value=value;
    useCurrentPreset();
    $('#hideCallTimer').checked=false;
    $('#callMovLayer').value='full';
    restoreExportSettings(previous);
    if(previous)setCurrentPreset(false);
    exportView=true;
    resetExportResult();
    dialog.scrollTop=0;
    for(const [id,key] of Object.entries(exportLayers)){
      const label=$('#'+id).closest('label');
      label.hidden=!Object.hasOwn(layerLabels[state.module],key);
      if(!label.hidden)label.lastChild.textContent=' '+layerLabels[state.module][key];
    }
    const chat=state.module==='chat';
    $('#exportScope').previousElementSibling.hidden=$('#exportScope').hidden=!chat;
    $('[data-preset=transparent]').hidden=!chat;
    const call=state.module==='call';
    const exportUI=$('#exportUiPng');
    exportUI.hidden=!chat&&!call;
    exportUI.querySelector('small').textContent=call
      ? CallStudio.connectedUi(time).label+' · 1080 × 1920 · 不含背景与人物'
      : '1080 × 1920 · 保留顶部和输入栏，不含对话气泡';
    $('#crop').closest('label').hidden=!chat;
    $('#transparent').closest('label').hidden=call;
    $('#format').querySelector('[value=sequence]').hidden=call;
    $('#callTimerToggles').hidden=!call;
    $('#format').querySelector('[value=mov]').hidden=false;
    $('#format').querySelector('[value=video]').textContent=call?'MP4 · 带声音':'视频 · MP4 / WebM';
    exportSettings();
    if(window.parent!==window&&new URLSearchParams(location.search).has('frame')){
      const fit=()=>dialog.style.setProperty('--export-mobile-height',Math.max(300,window.parent.innerHeight-106)+'px');
      fit();
      const controller=new AbortController();
      window.parent.addEventListener('resize',fit,{signal:controller.signal});
      dialog.addEventListener('close',()=>controller.abort(),{once:true});
    }
    dialog.showModal();
    updateExportControls();
    sync();
  }

  function paintExport() {
    if(!dialog.open||exporting)return;
    const context=$('#exportCanvas').getContext('2d');
    const output=opts();
    if(callOverlayMode()){
      const range=overlayPlan();
      if(range)range.paint(context,Math.min(range.end,Math.max(range.start,time)));
      else {context.clearRect(0,0,1080,1920);showPreviewError('导出范围未包含所选通话片段');}
    }else render(context,time,output);
    if(output.transparent&&$('#format').value==='png'&&$('#crop').checked){
      const bounds=alphaBounds(context);
      if(bounds){
        context.strokeStyle='#bca7ff';
        context.lineWidth=4;
        context.setLineDash([12,8]);
        context.strokeRect(bounds.x,bounds.y,bounds.w,bounds.h);
        context.setLineDash([]);
      }
    }
    const range=exportPreviewRange();
    const previewRunning=playing||Boolean(callOverlayRAF);
    const label=previewRunning?'暂停导出预览':'播放导出预览';
    exportPlay.hidden=!videoPreview();
    exportPlay.disabled=!range;
    exportPlay.textContent=previewRunning?'Ⅱ':'▶';
    exportPlay.setAttribute('aria-label',label);
    exportPlay.title=label;
    exportScrub.min=range?.start??0;
    exportScrub.max=range?.end??total();
    exportScrub.value=time;
    $('#exportClock').textContent=ftime(time)+' / '+ftime(range?.end??total());
  }

  propertyTabs.onclick=event=>{
    const button=event.target.closest('[role=tab]');
    if(button&&!exporting)setPropertyTab(Number(button.dataset.propertyTab));
  };
  propertyTabs.onkeydown=event=>{
    if(exporting||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    const count=propertyTabs.children.length;
    const next=event.key==='Home'?0:event.key==='End'?count-1:
      (propertyIndex+count+(event.key==='ArrowLeft'?-1:1))%count;
    setPropertyTab(next);
    propertyTabs.children[next].focus();
  };
  $('.work-tabs').onclick=event=>{if(event.target.dataset.tab)show(event.target.dataset.tab);};
  assets.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||exporting)return;
    if(button.hasAttribute('data-import'))$('#mediaPicker').click();
    if(button.dataset.callInsert)CallStudio.insertClip(button.dataset.callInsert);
    if(button.dataset.insert==='interaction')StoryEditor.insertOverlay();
    if(button.dataset.insert==='text')StoryEditor.insertOverlay(true);
    if(button.dataset.insert==='recognize')StoryEditor.recognizeDialog();
    if(button.dataset.filter){filter=button.dataset.filter;refreshAssets();}
    if(button.dataset.source)preview(ProjectMedia.find(button.dataset.source));
    if(button.dataset.addVideoMessage){returnPreview();StoryEditor.addVideo(ProjectMedia.find(button.dataset.addVideoMessage));}
    if(button.dataset.addBackground){returnPreview();StoryEditor.addAsset(ProjectMedia.find(button.dataset.addBackground));}
    if(button.dataset.apply){
      const asset=ProjectMedia.find(button.dataset.apply);
      if(state.module==='call')CallStudio.setAsset(asset.id);
      else if(asset.type==='video'){returnPreview();StoryEditor.addAsset(asset);}
      else applyImage(asset);
    }
    if(button.hasAttribute('data-new-cards')){
      if(state.cards.length+batch.size>100){toast('最多 100 张角色卡');return;}
      for(const id of batch){
        const image=ProjectMedia.find(id);
        if(image)state.cards.push({name:image.name.replace(/\.[^.]+$/,''),description:'',image:image.image,tag:'For you'});
      }
      batch.clear();
      targetCard=state.cards.length-1;
      show('properties');
      editor();
      update();
    }
  };
  assets.onchange=event=>{
    const element=event.target;
    if(element.id==='mediaPicker')importFiles([...element.files]);
    if(element.id==='cardTarget'){targetCard=+element.value;editor();}
    if(element.dataset.batch){
      if(element.checked)batch.add(element.dataset.batch);
      else batch.delete(element.dataset.batch);
      refreshAssets();
    }
  };
  assets.ondragstart=event=>{
    const id=event.target.closest('[data-source]')?.dataset.source;
    if(id)event.dataTransfer.setData('application/x-polybuzz-asset',id);
  };
  assets.ondragover=event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();assets.classList.add('drag-active');}};
  assets.ondragleave=event=>{if(!assets.contains(event.relatedTarget))assets.classList.remove('drag-active');};
  assets.ondrop=event=>{event.preventDefault();assets.classList.remove('drag-active');importFiles([...event.dataTransfer.files]);};

  function cardAt(event) {
    const {x,y}=previewPoint(event);
    return bubbleHits.find(hit=>hit.card!==undefined&&x>=hit.x&&x<=hit.x+hit.w&&y>=hit.y&&y<=hit.y+hit.h)?.card;
  }
  $('#dialogueRecognize').onclick=()=>{if(state.module==='chat'&&!exporting)StoryEditor.recognizeDialog();};

  canvas.addEventListener('click',event=>{
    if(state.module!=='home'||exporting)return;
    const index=cardAt(event);
    if(index===undefined)return;
    targetCard=index;
    editor();
    show('properties');
  });
  canvas.addEventListener('dragover',event=>{
    if(state.module==='home'&&!exporting&&event.dataTransfer.types.includes('application/x-polybuzz-asset')&&cardAt(event)!==undefined)
      event.preventDefault();
  });
  canvas.addEventListener('drop',event=>{
    if(state.module!=='home'||exporting)return;
    const index=cardAt(event);
    const image=ProjectMedia.find(event.dataTransfer.getData('application/x-polybuzz-asset'));
    if(index===undefined||image?.type!=='image')return;
    event.preventDefault();
    targetCard=index;
    applyImage(image);
  });

  $('#editor').addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button||exporting)return;
    if(button.hasAttribute('data-avatar-picker')||button.hasAttribute('data-card-image-picker')){
      filter='image';
      show('assets');
    }
    if(state.module!=='home')return;
    if(button.hasAttribute('data-card-crop')||button.hasAttribute('data-share-role-image')){
      const owner=state,card=state.cards[Number(button.closest('[data-card]').dataset.card)],src=card?.image;
      if(!src)return;
      if(button.hasAttribute('data-share-role-image')){shareImage(src,card.name+' 角色图');return;}
      try{
        const crop=await chooseImageComposition(src,'card',card.crop);
        if(crop&&state===owner&&state.cards.includes(card)&&card.image===src&&!exporting){card.crop=crop;if(state.module==='home')editor();update();}
      }catch(error){toast(error.message);}
      return;
    }
    if(button.dataset.selectCard!==undefined){
      targetCard=Number(button.dataset.selectCard);
      editor();
      $('#editor [data-select-card="'+targetCard+'"]')?.focus();
    }
    if(button.dataset.cardMove){
      const to=targetCard+Number(button.dataset.cardMove);
      if(to<0||to>=state.cards.length)return;
      [state.cards[targetCard],state.cards[to]]=[state.cards[to],state.cards[targetCard]];
      targetCard=to;
      editor();
      update();
    }
  });
  $('#editor').addEventListener('change',event=>{
    const input=event.target;
    if(exporting)return;
    if(input.dataset.display){state[input.dataset.display]=input.checked;update();}
    if(input.hasAttribute('data-intro-visible')){
      ((state.layers??={}).chat??={}).intro=input.checked;
      update();
    }
  });
  function changeProperty(event){
    const input=event.target;
    if(input.dataset.homeUi){HomeLocale.setUi(state,input.dataset.homeUi,input.value);update();return;}
    if(input.dataset.key==='homeLocale'){HomeLocale.switchTo(state,input.value);editor();update();toast('已切换录屏语言，各语言修改分别保存');return;}
    const layer=input.dataset.propertyLayer;
    if(layer&&!exporting){((state.layers??={})[state.module]??={})[layer]=input.checked;update();return;}
    const key=input.dataset.key;
    if(!key||exporting||(input.type==='number'&&input.value===''))return;
    const limits={duration:[1,120],scrollSpeed:[0,3000],history:[0,state.messages.length],historyTailLines:[0,30],hold:[0,60],fontSize:[22,60],
      fontWeight:[300,500],bubbleOpacity:[0,100],userOpacity:[0,100],enterDuration:[0,1.5]}[key];
    state[key]=key==='duration'?pageDuration(input.value):input.type==='checkbox'?input.checked:limits?StoryModel.clamp(Number(input.value),...limits):input.value;
    const output=input.closest('label')?.querySelector('output');
    if(output)output.textContent=state[key]+'%';
    if(key==='personFirst'&&state.bubbleLimit===undefined){
      bubbleProperties.querySelector('[data-key=bubbleLimit]').value=state.personFirst?'3':'0';
    }
    if(input.type==='checkbox'||input.tagName==='SELECT')update();
    else queueInputUpdate();
  }
  const moduleProperties=$('#moduleProperties');
  moduleProperties.oninput=changeProperty;
  const commitDuration=event=>{
    if(event.target.dataset.key==='duration')event.target.value=state.duration;
    flushDraftSave();
  };
  moduleProperties.addEventListener('change',commitDuration);
  moduleProperties.addEventListener('focusout',commitDuration);
  bubbleProperties.oninput=changeProperty;
  bubbleProperties.onchange=event=>{
    if(event.target.type==='number')event.target.value=state[event.target.dataset.key];
  };
  $('main > .timeline').addEventListener('click',event=>{
    const key=event.target.closest('[data-layer]')?.dataset.layer;
    if(!key||exporting||!Object.hasOwn(layerLabels[state.module],key))return;
    const visible=compositionOpts()[key]!==false;
    state.layers??={};
    (state.layers[state.module]??={})[key]=!visible;
    const control=$('[data-property-layer="'+key+'"]');
    if(control)control.checked=!visible;
    if(key==='intro'&&$('[data-intro-visible]'))$('[data-intro-visible]').checked=!visible;
    if(exportView){
      const id=Object.keys(exportLayers).find(id=>exportLayers[id]===key);
      if(id)$('#'+id).checked=!visible;
    }
    persist();
    updateExportControls();
    StoryEditor.render();
    layers();
    draw();
  });
  function shareImage(src,name){
    const assets=ProjectMedia.list();
    if(assets.some(item=>item.type==='image'&&!item.presetModule&&!ProjectMedia.isAutoInbox(item)&&item.image===src)){
      toast('此图片已在项目素材中');return;
    }
    assets.push({id:crypto.randomUUID(),type:'image',name,image:src,length:3});
    persist();if(tab==='assets')refreshAssets();toast('已加入项目素材');
  }
  $('#returnPreview').onclick=()=>{returnPreview();draw();};
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!sourcePreview||document.querySelector('dialog[open]'))return;
    event.preventDefault();returnPreview();draw();
  });
  $('#topExport').onclick=openExport;
  currentPreset.onclick=()=>{
    if(exporting||bubbleDrag)return;
    useCurrentPreset();
    resetExportResult();
    exportSettings();
    saveExportSettings();
  };
  exportPlay.onclick=toggleExportPlayback;
  $('#exportClose').onclick=()=>{if(!exporting){stop();dialog.close();}};
  dialog.addEventListener('cancel',event=>{if(exporting)event.preventDefault();else stop();});
  dialog.addEventListener('close',()=>{
    stopCallOverlayPreview();
    stop();
    exportView=false;
    StoryEditor.render();
    sync();
  });
  exportScrub.oninput=event=>{
    if(exporting)return;
    stopCallOverlayPreview();
    stop();
    StoryEditor.clearPreview();
    showPreviewError('');
    time=event.target.valueAsNumber;
    if($('#format').value==='png')resetExportResult();
    sync();
  };

  const split = $('#workspaceSplit');
  const workArea = split.parentElement;
  const desktop = matchMedia('(min-width: 1050px)');
  const layoutKey = 'frame.layout.simulator';
  let preferences = {};
  try { preferences = JSON.parse(localStorage.getItem(layoutKey)) || {}; } catch {}
  let splitPosition = 55;
  let preferredSplit = Number(preferences.split) || 0;
  const collapsed = {resources:preferences.resources===false,timeline:preferences.timeline===false};
  const saveLayout = () => {
    try { localStorage.setItem(layoutKey, JSON.stringify({
      split:preferredSplit,resources:!collapsed.resources,timeline:!collapsed.timeline
    })); } catch {}
  };
  function applyPanels(){
    workArea.classList.toggle('no-resources', collapsed.resources);
    workArea.classList.toggle('no-timeline', collapsed.timeline);
    $('#toggleResources').setAttribute('aria-expanded',String(!collapsed.resources));
    $('#toggleTimeline').setAttribute('aria-expanded',String(!collapsed.timeline));
  }
  function focusStage(active){
    workArea.classList.toggle('stage-only',active);
    $('#focusStage').setAttribute('aria-pressed',String(active));
    $('#focusStage span').textContent=active?'返回编辑':'专注预览';
  }
  $('#focusStage').onclick=()=>focusStage(!workArea.classList.contains('stage-only'));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!event.defaultPrevented&&workArea.classList.contains('stage-only')&&!$('dialog[open]')){
      focusStage(false);
      $('#focusStage').focus({preventScroll:true});
    }
  });
  for(const [key,button] of [['resources',$('#toggleResources')],['timeline',$('#toggleTimeline')]]){
    button.onclick=()=>{collapsed[key]=!collapsed[key];applyPanels();saveLayout();};
  }
  applyPanels();
  function setSplit(percent) {
    splitPosition = StoryModel.clamp(percent,25,desktop.matches?80:72);
    workArea.style.setProperty('--editor-share',splitPosition+'%');
    split.setAttribute('aria-valuenow',String(Math.round(splitPosition)));
  }
  function fitSplit(){
    if(activePointer!==null)return;
    const room=workArea.clientHeight;
    const target=100-Math.max(238,Math.min(430,room*.33))/Math.max(1,room)*100;
    if(desktop.matches)setSplit(preferredSplit || Math.max(55,target));
  }
  let activePointer=null;
  function rememberSplit(){
    if(desktop.matches){preferredSplit=splitPosition;saveLayout();}
  }
  desktop.addEventListener('change',()=>{
    split.setAttribute('aria-valuemax',desktop.matches?'80':'72');
    focusStage(false);
    if(!desktop.matches)setSplit(55);
    fitSplit();
  });
  split.setAttribute('aria-valuemax',desktop.matches?'80':'72');
  split.title='拖动调整时间轴高度，双击恢复';
  split.addEventListener('dblclick',()=>{preferredSplit=0;saveLayout();fitSplit();});
  split.addEventListener('lostpointercapture',()=>{activePointer=null;rememberSplit();});
  new ResizeObserver(fitSplit).observe(workArea);
  split.addEventListener('pointerdown', event => {
    if(event.button===0){activePointer=event.pointerId;split.setPointerCapture(event.pointerId);}
  });
  split.addEventListener('pointermove', event => {
    if(!split.hasPointerCapture(event.pointerId))return;
    const bounds=workArea.getBoundingClientRect();
    setSplit((event.clientY-bounds.top)/bounds.height*100);
  });
  split.addEventListener('keydown',event=>{
    if(!['ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    setSplit(splitPosition+(event.key==='ArrowUp'?-2:2));
    rememberSplit();
  });

  reset();
  return {shareImage,selectCard:index=>{targetCard=index;},show,reset,switchModule,afterEditor,updateInspector,refreshAssets,returnPreview,layers,paintExport,stopCallOverlayPreview,exportPreviewRange,updateExportControls,setCurrentPreset};
})();
