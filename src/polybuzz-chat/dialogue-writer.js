'use strict';

window.DialogueWriter = (() => {
  if (presetPreviewPage) return;

  const endpoint = '/api/dialogue-writer';
  const newExample = {
    character: 'Noah',
    intro: 'You brought your office rival to a wedding and told everyone he fell for you first.',
    messages: [
      {role:'char',text:'*You asked Noah to be your plus-one because he owed you a favor. After two years of competing for everything at work, pretending to like each other sounded easy. Then your aunt asked how you met, and you told her he fell for you first. Noah waits until she leaves before he leans over.* “So when did I fall for you, apparently?”'},
      {role:'user',text:'At the office. You couldn’t resist my charm.'},
      {role:'char',text:'Close. It was the day you got the promotion I wanted.'},
      {role:'user',text:'You barely spoke to me that day.'},
      {role:'char',text:'*He laughs under his breath.* “You brought me a slice of your cake. I was trying really hard to stay mad at you.”'}
    ]
  };
  const dialogue = document.createElement('dialog');
  dialogue.id = 'dialogueWriter';
  dialogue.setAttribute('aria-labelledby','writerTitle');
  dialogue.innerHTML = `
    <div class="paneltitle"><h2 id="writerTitle">新建对话</h2><button type="button" data-writer-action="close">关闭</button></div>
    <div class="writer-success" data-writer-success hidden>
      <strong role="status" data-writer-success-text></strong>
      <button type="button" data-writer-action="close">查看已写入的对话 →</button>
    </div>
    <p class="subtle" data-writer-scope></p>
    <div class="writer-tabs" role="group" aria-label="创建方式">
      <button type="button" data-writer-tab="manual">手动编写</button>
      <button type="button" data-writer-tab="paste">粘贴脚本</button>
      <button type="button" data-writer-tab="ai">AI 编剧</button>
    </div>
    <div class="writer-body" data-writer-pane="manual">
      <label>角色名称（可选）<input data-writer-name maxlength="80" placeholder="例如 Noah"></label>
      <label>Intro<textarea data-writer-intro rows="2" maxlength="500" placeholder="一句话交代剧情"></textarea></label>
      <div data-writer-lines></div>
      <div class="writer-actions"><button type="button" data-writer-action="add">＋ 添加气泡</button>
      <button type="button" class="primary" data-writer-action="create">创建对话</button></div>
    </div>
    <div class="writer-body" data-writer-pane="paste">
      <div class="writer-paste-modes" role="group" aria-label="台词生成方式">
        <button type="button" class="writer-paste-card" data-paste-mode="audio" aria-pressed="false">
          <span class="writer-paste-icon" aria-hidden="true">◖))</span><strong>按视频原声对齐</strong>
          <span>已有视频和台词，自动匹配每句话的出现时间</span>
        </button>
        <button type="button" class="writer-paste-card" data-paste-mode="sequence" aria-pressed="false">
          <span class="writer-paste-icon" aria-hidden="true">☷</span><strong>按顺序生成</strong>
          <span>按脚本顺序创建独立对话，之后调整出现时间</span>
        </button>
      </div>
      <p class="subtle" data-paste-video-hint></p>
      <div data-paste-match hidden></div>
      <div class="writer-body" data-paste-sequence>
      <label>脚本<textarea data-writer-paste rows="9" maxlength="45000" placeholder="Intro: Your rival is your date tonight.&#10;AI: *He leans closer.* “Ready?”&#10;User: I think so."></textarea></label>
      <p class="subtle">每条消息以 Intro:、AI: 或 User: 开头。星号包裹的旁白会显示成斜体。</p>
      <div class="writer-actions"><button type="button" class="primary" data-writer-action="parse">读取并检查</button></div>
      </div>
    </div>
    <div class="writer-body" data-writer-pane="ai">
      <details data-api-config>
        <summary style="cursor:pointer;padding:10px 0;font-weight:600">⚙ API 配置</summary>
        <p data-api-access class="subtle">登录网站所有者账号后可配置。</p>
        <div data-api-fields hidden>
          <p class="subtle">Agent Plan · doubao-seed-2.1-lite<br>https://ark.cn-beijing.volces.com/api/plan/v3</p>
          <label>专属 API Key<input data-api-key type="password" autocomplete="off" maxlength="2048" placeholder="粘贴 Agent Plan 专属 Key"></label>
          <p class="subtle">仅网站所有者可修改。密钥加密存储在服务端，保存后不回显。</p>
          <div class="writer-actions"><button type="button" data-api-save>保存 Key</button><button type="button" data-api-test>测试连接</button></div>
          <p class="subtle">测试连接会发起一次简短模型调用，使用你的套餐额度。</p>
        </div>
        <p data-api-status role="status" class="subtle"></p>
      </details>
      <p data-writer-mode class="subtle">正在检查模型配置…</p>
      <a data-writer-sign-in href="/signin-with-chatgpt?return_to=%2F" target="_top" hidden>登录 ChatGPT</a>
      <div data-writer-thread class="writer-thread" role="log" aria-label="与 AI 编剧的对话"></div>
      <div data-writer-results></div>
      <form data-writer-request>
        <label>写作要求<textarea rows="3" maxlength="2500" placeholder="用中文描述剧情，或告诉 AI 想怎么改"></textarea></label>
        <div class="writer-actions">
          <button type="button" data-writer-action="demo" hidden>查看示例效果</button>
          <button type="submit" class="primary" disabled>发送</button>
        </div>
      </form>
    </div>
    <p data-writer-status class="subtle writer-status" role="status"></p>`;
  document.body.append(dialogue);

  const find = selector => dialogue.querySelector(selector);
  const scope = find('[data-writer-scope]');
  const tabs = find('.writer-tabs');
  const lines = find('[data-writer-lines]');
  const intro = find('[data-writer-intro]');
  const character = find('[data-writer-name]');
  const paste = find('[data-writer-paste]');
  const modeLabel = find('[data-writer-mode]');
  const signIn = find('[data-writer-sign-in]');
  const requestForm = find('[data-writer-request]');
  const requestBox = requestForm.querySelector('textarea');
  const send = requestForm.querySelector('button[type=submit]');
  const demo = find('[data-writer-action=demo]');
  const thread = find('[data-writer-thread]');
  const results = find('[data-writer-results]');
  const status = find('[data-writer-status]');
  const success = find('[data-writer-success]');
  const successText = find('[data-writer-success-text]');
  function clearSuccess() {
    success.hidden = true;
    successText.textContent = '';
  }
  let session, request, committing = false;
  let pasteController=null,matchingBusy=false;

  function choosePasteMode(mode){
    if(matchingBusy)return;
    if(pasteController){paste.value=pasteController.getText();pasteController.dispose();pasteController=null;}
    session.pasteMode=mode;
    for(const button of dialogue.querySelectorAll('[data-paste-mode]'))
      button.setAttribute('aria-pressed',String(button.dataset.pasteMode===mode));
    find('[data-paste-sequence]').hidden=mode!=='sequence';
    const host=find('[data-paste-match]');host.hidden=mode!=='audio';
    find('[data-paste-video-hint]').textContent=ScriptMatcher.hasTimelineVideo()?'':'按视频原声对齐需要先把视频加入时间轴。';
    if(mode==='audio')pasteController=ScriptMatcher.mount(host,{embedded:true,text:paste.value,
      onBusy(value){matchingBusy=value;for(const button of dialogue.querySelectorAll('.writer-tabs button,[data-paste-mode]'))button.disabled=value;},
      onApply(count){
        successText.textContent='已写入 '+count+' 条对齐气泡，当前视频和时间轴已保留。';success.hidden=false;
        success.querySelector('button').focus();
      }});
    scope.textContent=mode==='audio'?'在当前时间轴生成气泡，保留视频、裁剪和已有内容。':'创建独立的聊天草稿。可在素材区恢复新建前的项目。';
    status.textContent='';
  }

  async function configureAPI(action) {
    const saveButton=find('[data-api-save]'), testButton=find('[data-api-test]');
    const feedback=find('[data-api-status]'), keyInput=find('[data-api-key]');
    saveButton.disabled=testButton.disabled=true;
    feedback.textContent=action==='save'?'正在保存…':'正在测试连接…';
    try {
      const response=await fetch(endpoint+'/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='save'?{action,key:keyInput.value}:{action})});
      const data=await response.json();
      if (!response.ok) throw Error(data.error || '操作未完成，请重试');
      if (action==='save') keyInput.value='';
      feedback.textContent=data.message;
      if(session) await checkMode(session);
    } catch(error) { feedback.textContent=error.message; }
    finally { saveButton.disabled=testButton.disabled=false; }
  }
  find('[data-api-save]').addEventListener('click',()=>configureAPI('save'));
  find('[data-api-test]').addEventListener('click',()=>configureAPI('test'));
  dialogue.addEventListener('close',()=>{find('[data-api-key]').value='';});

  function showRestore() {
    const button = $('[data-restore-conversation]');
    if (button) window.PresetLibrary?.hasConversationBackup().then(key=>{
      button.hidden = !key;
    }).catch(()=>{});
  }

  function tab(name) {
    if(matchingBusy)return;
    for (const button of tabs.querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(button.dataset.writerTab === name));
    for (const pane of dialogue.querySelectorAll('[data-writer-pane]'))
      pane.hidden = pane.dataset.writerPane !== name;
    status.textContent = '';
    if(name==='paste'){
      if(!session.pasteMode)choosePasteMode(ScriptMatcher.hasTimelineVideo()?'audio':'sequence');
      else scope.textContent=session.pasteMode==='audio'?'在当前时间轴生成气泡，保留视频、裁剪和已有内容。':'创建独立的聊天草稿。可在素材区恢复新建前的项目。';
    }else setScope();
    if (name==='ai' && !session.checking && !session.mode) void checkMode(session);
  }

  function addLine({role,text} = {}) {
    if (lines.children.length >= 200) throw Error('每段最多 200 条气泡');
    const row = document.createElement('fieldset');
    const index = lines.children.length;
    const first = index===0;
    row.className = 'writer-line';
    row.innerHTML = `<legend>${first?'角色开场':'气泡'}</legend>
      <div class="writer-line-tools">
        <select aria-label="说话人" ${first?'disabled':''}><option value="char">AI 角色</option><option value="user">用户</option></select>
        ${first?'':'<button type="button" data-writer-action="remove">移除</button>'}
      </div>
      <textarea rows="${first?4:2}" maxlength="3000" aria-label="${first?'角色开场消息':'气泡台词'}" placeholder="${first?'*旁白交代场景和人物关系。* 角色开场台词':'输入台词'}"></textarea>`;
    row.querySelector('select').value = first?'char':role || (lines.lastElementChild?.querySelector('select').value==='char'?'user':'char');
    row.querySelector('textarea').value = text || '';
    lines.append(row);
    return row;
  }

  function fillManual(draft) {
    intro.value = draft.intro;
    character.value = draft.character || '';
    lines.replaceChildren();
    draft.messages.forEach(addLine);
  }

  function manualDraft() {
    return {character:character.value.trim(),intro:intro.value.trim(),messages:[...lines.children].map(row=>({
      role:row.querySelector('select').value,
      text:row.querySelector('textarea').value.trim()
    }))};
  }

  function parseScript(value) {
    const draft = {intro:'',messages:[]};
    let current, hasIntro=false;
    for (const sourceLine of value.replace(/\r\n?/g,'\n').split('\n')) {
      const line=sourceLine.trim();
      const label=/^(?:\*\*)?(intro|ai(?:\s+角色)?|character|角色|user|you|用户)(?:\*\*)?\s*[:：]\s*(?:\*\*\s*)?(.*)$/i.exec(line);
      if (label) {
        const speaker=label[1].toLowerCase();
        if (speaker==='intro') {
          if (hasIntro || draft.messages.length) throw Error('把一条 Intro 放在剧本最前面。');
          hasIntro=true;
          draft.intro=label[2];
          current=null;
        } else {
          current={role:/^(user|you|用户)$/.test(speaker)?'user':'char',text:label[2]};
          draft.messages.push(current);
        }
      } else if (current) {
        current.text+='\n'+sourceLine;
      } else if (line && hasIntro) {
        draft.intro+=' '+line;
      } else if (line) {
        throw Error('每条消息用 Intro:、AI: 或 User: 标记。');
      }
    }
    draft.messages.forEach(message=>{message.text=message.text.trim();});
    return draft;
  }

  function validateDraft(draft) {
    if (!draft.intro || draft.intro.length>500) throw Error('请填写不超过 500 字符的 Intro。');
    if (draft.messages[0]?.role!=='char') throw Error('第一条消息由 AI 角色开场。');
    if (draft.messages.length>200 || !draft.messages.some(message=>message.role==='user') ||
        draft.messages.some(message=>!message.text || message.text.length>3000))
      throw Error('请填写角色与用户的台词。每条最多 3,000 字符，共最多 200 条。');
    return draft;
  }

  function setScope() {
    dialogue.querySelector('h2').textContent = session.kind==='new'?'新建对话':'AI 编剧';
    scope.textContent = session.kind==='new'?'创建独立的聊天草稿。可在素材区恢复新建前的项目。':
      `${session.target.label} · ${session.kind==='line'?'改写选中台词':'回填 Intro 和台词'}`;
    tabs.hidden = session.kind!=='new';
  }

  function open(kind) {
    if (dialogue.open || state.module!=='chat' || exporting || BackgroundMedia.busy) return;
    try {
      const target = kind==='new'?null:StoryEditor.writerTarget(kind==='line');
      session={kind,target,history:[],project:state,mode:null};
      clearSuccess();
      find('[data-api-key]').value='';
      find('[data-api-status]').textContent='';
      thread.replaceChildren();
      results.replaceChildren();
      paste.value = requestBox.value = '';
      fillManual({intro:'',messages:[{role:'char',text:''},{role:'user',text:''}]});
      setScope();
      tab(kind==='new'?'manual':'ai');
      dialogue.showModal();
    } catch (error) { toast(error.message); }
  }

  function updateAccess() {
    const mode = session?.mode;
    modeLabel.textContent = {
      live:'用中文沟通，默认写成英文。发送时会将写作要求和相关台词文本交给火山 Agent Plan 处理。',
      demo:'示例模式。可以试用回填流程，Frame 尚未接入生成服务。',
      restricted:session?.signedIn?'当前账号未开通 AI 写作权限。可查看示例。':'登录已开通 AI 写作权限的账号，或查看示例。',
      unavailable:'暂时无法检查模型，可查看示例或重新打开重试。'
    }[mode] || '正在检查模型配置…';
    requestBox.disabled = send.disabled = mode!=='live' || Boolean(request) || committing;
    demo.hidden = !mode || mode==='live';
    signIn.hidden = !mode || Boolean(session?.signedIn);
    find('[data-api-fields]').hidden = !session?.canConfigure;
    find('[data-api-access]').textContent = session?.canConfigure ? '已登录所有者账号，可保存或更换专属 Key。' : session?.signedIn ? '当前账号不是网站所有者，无法配置 Key。' : '请点击下方「登录 ChatGPT」，使用网站所有者账号登录后配置。';
  }

  async function checkMode(current) {
    current.checking=true;
    updateAccess();
    current.mode='demo';
    current.canConfigure=false;
    current.signedIn=true;
    current.checking=false;
    if(session===current)updateAccess();
  }

  async function createDraft(draft) {
    validateDraft(draft);
    if (state!==session.project || exporting || BackgroundMedia.busy) throw Error('项目已变更，请重新打开新建对话。');
    const original=state;
    await window.PresetLibrary.backupConversation();
    if (state!==original) throw Error('项目已变更，请重新打开新建对话。');
    const next = structuredClone(state);
    RecognitionAppearance.newDialogue(next);
    for (const key of ['sequence','story','videoName','videoSettings','transcript','chatUndo','alignmentUndo'])
      delete next[key];
    next.name=defaultProjectName;
    next.character=draft.character || 'AI Character';
    next.avatar=initial.avatar;
    next.userAvatar=initial.userAvatar;
    next.background='';
    if (next.imageCrops) for (const key of ['avatar','userAvatar','background']) delete next.imageCrops[key];
    next.intro=draft.intro;
    delete next.introLocales;
    next.history=0;
    next.hold=2;
    next.endHold=2;
    ((next.layers??={}).chat??={}).intro=true;
    next.layers.chat.bubbles=true;
    next.messages=draft.messages.map((message,index)=>{
      const words=draft.messages[index-1]?.text.trim().split(/\s+/).length??0;
      return {...message,type:'text',mode:'pop',cps:14,delay:index?Math.min(4,Math.max(.7,words*.075)):.35};
    });
    await openProject(next);
    showRestore();
  }

  async function applyDraft(draft, keepOpen) {
    if (committing) return;
    committing=true;
    const current=session;
    try {
      if (current.kind==='new') {
        await createDraft(draft);
        if (keepOpen) {
          current.kind='rewrite';
          current.project=state;
          current.target=StoryEditor.writerTarget();
          setScope();
        }
      } else {
        StoryEditor.applyWriter(current.target,draft);
        current.target=StoryEditor.writerTarget(current.kind==='line');
      }
      results.replaceChildren();
      status.textContent='';
      if (keepOpen) {
        success.hidden=false;
        successText.textContent=current.kind==='line'?'✓ 已更新选中气泡':`✓ 已写入对话 · ${draft.messages.length} 条台词`;
      } else {
        dialogue.close();
        toast('已写入对话，可在成片区预览');
      }
    } finally {
      committing=false;
      updateAccess();
    }
  }

  function addTurn(role,text) {
    const item=document.createElement('p');
    item.className='writer-turn '+role;
    item.textContent=text;
    thread.append(item);
    thread.scrollTop=thread.scrollHeight;
  }

  function showOptions(drafts) {
    results.replaceChildren();
    for (const [index,draft] of drafts.entries()) {
      const option=document.createElement('article');
      option.className='writer-option';
      const preview=document.createElement('details');
      const label=document.createElement('summary');
      label.textContent=draft.label || `版本 ${index+1}`;
      const text=document.createElement('p');
      text.textContent=[draft.character,draft.intro,...draft.messages.map(message=>`${message.role==='char'?'AI':'User'} · ${message.text}`)].filter(Boolean).join('\n\n');
      preview.append(label,text);
      const use=document.createElement('button');
      use.type='button';
      use.textContent='应用这版';
      use.onclick=()=>void applyDraft(draft,true).catch(error=>{status.textContent=error.message;});
      option.append(preview,use);
      results.append(option);
    }
  }

  function example() {
    if (session.kind==='new') {
      addTurn('assistant','这是一段示例脚本。应用后，Intro、角色开场和双方台词会写入新的对话。');
      showOptions([{...newExample,label:'婚礼上的假约会'}]);
      return;
    }
    const script=session.target.script;
    const messages=script.messages.map(message=>({...message}));
    const index=messages.length-1;
    const role=messages[index].role;
    const line=role==='char'?'*He lowers his voice.* “Do you really not remember me?”':'Wait. How do you know my name?';
    messages[index].text=line;
    addTurn('assistant','这是一条示例改写。应用后可以在时间轴撤销。');
    showOptions([{label:'示例改写',intro:script.intro,messages}]);
  }

  requestForm.onsubmit=async event=>{
    event.preventDefault();
    const current=session,instruction=requestBox.value.trim();
    if (!instruction || current.mode!=='live' || request || committing) return;
    const script=current.kind==='new'?{intro:'',messages:[]}:current.target.script;
    const body=JSON.stringify({scope:current.kind,request:instruction,script,history:current.history.slice(-8)});
    const controller=new AbortController();
    request=controller;
    updateAccess();
    clearSuccess();
    status.textContent='正在写作…';
    results.replaceChildren();
    addTurn('user',instruction);
    try {
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:controller.signal});
      const data=await response.json();
      if (!response.ok) throw Error(data.error||'生成失败，请重试。');
      if (session!==current || !dialogue.open) return;
      requestBox.value='';
      current.history.push({role:'user',text:instruction},{role:'assistant',text:data.reply});
      status.textContent='';
      addTurn('assistant',data.reply);
      if (data.action==='apply') {
        try { await applyDraft(data.drafts[0],true); }
        catch (error) { status.textContent=error.message; showOptions(data.drafts); }
      } else if (data.action==='suggest') showOptions(data.drafts);
    } catch (error) {
      if (!controller.signal.aborted) status.textContent=error.message||'生成失败，请重试。';
    } finally {
      if (request===controller) request=null;
      if (session===current) updateAccess();
    }
  };

  dialogue.onclick=async event=>{
    const button=event.target.closest('button');
    if (!button || committing) return;
    if(button.dataset.pasteMode){clearSuccess();choosePasteMode(button.dataset.pasteMode);return;}
    if (button.dataset.writerTab) { tab(button.dataset.writerTab); return; }
    try {
      switch (button.dataset.writerAction) {
        case 'close': dialogue.close(); break;
        case 'add-video': dialogue.close();Workspace.show('assets');toast('请导入视频并添加到时间轴，再打开新建对话的粘贴脚本。');break;
        case 'demo': example(); break;
        case 'add': addLine().querySelector('textarea').focus(); break;
        case 'remove': button.closest('fieldset').remove(); break;
        case 'parse': {
          const draft=validateDraft(parseScript(paste.value));
          fillManual(draft);
          tab('manual');
          status.textContent=`已读取 ${draft.messages.length} 条台词。检查后点击「创建对话」。`;
          break;
        }
        case 'create': await applyDraft(manualDraft(),false); break;
      }
    } catch (error) { status.textContent=error.message; }
  };

  dialogue.addEventListener('cancel',event=>{if(committing)event.preventDefault();});
  dialogue.addEventListener('close',()=>{
    pasteController?.dispose();pasteController=null;matchingBusy=false;
    request?.abort();
    request=null;
    session=null;
  });

  let restoring=false;
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-writer],[data-restore-conversation]');
    if (!button) return;
    if (button.dataset.writer) { open(button.dataset.writer); return; }
    if (restoring || exporting || BackgroundMedia.busy ||
        !confirm('恢复新建前的项目？如需保留当前对话，请先保存项目或共享预设。')) return;
    restoring=true;
    try {
      await window.PresetLibrary.restoreConversation();
      Workspace.show('assets');
      showRestore();
      toast('已恢复新建前的项目');
    } catch (error) { toast(error.message); }
    finally { restoring=false; }
  });
  showRestore();
  return {showRestore};
})();
