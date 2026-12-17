'use strict';

const ChatAppearancePanel=(()=>{
 const chromeChoices=[['polybuzz','PolyBuzz 上下栏'],['ch','CH 新版上下栏'],['co','CO（Dootchi）上下栏'],['ct','CT 磨砂上下栏']];
 const bubbleChoices=[['polybuzz','PolyBuzz 气泡'],['ch','CH 新版气泡'],['co','CO（Dootchi）气泡'],['ct','CT 磨砂气泡']];
 const combinations=[
  ['PolyBuzz 全套','polybuzz','polybuzz'],
  ['CH 新版全套','ch','ch'],
  ['CO（Dootchi）全套','co','co'],
  ['CT 磨砂全套','ct','ct']
 ];
 const options=choices=>choices.map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
 const markup=`<div class="chat-appearance-tabs" aria-label="界面设置">
   <button type="button" data-appearance-tab="style" aria-pressed="true">界面样式</button>
   <button type="button" data-appearance-tab="copy" aria-pressed="false">界面文案</button>
  </div>
  <section data-appearance-section="style" class="chat-appearance-content">
   <div class="chat-appearance-comparison" aria-label="同一段示例对话的样式对照">
    <figure><figcaption>当前样式</figcaption><canvas width="324" height="576" data-appearance-current aria-label="当前样式预览"></canvas></figure>
    <figure><figcaption>所选样式</figcaption><canvas width="324" height="576" data-appearance-draft aria-label="所选样式预览"></canvas></figure>
   </div>
   <div class="chat-appearance-options">
    <p class="subtle">仅更换界面样式；台词、角色、视频和时间轴继续沿用当前项目。</p>
    <fieldset><legend>常用搭配</legend><div class="chat-appearance-combinations">${combinations.map(([label],i)=>
     `<button type="button" data-appearance-choice="${i}" aria-pressed="false">${label}</button>`).join('')}</div></fieldset>
    <label>顶部与底部界面<select data-appearance-field="chromeStyle">${options(chromeChoices)}</select></label>
    <label>气泡样式<select data-appearance-field="bubbleStyle">${options(bubbleChoices)}</select></label>
    <label class="check" data-appearance-reply><input type="checkbox" data-appearance-field="quickRepliesVisible"> 显示快捷回复</label>
    <label class="check"><input type="checkbox" data-appearance-transparent> 透明背景预览</label>
    <button type="button" class="primary" data-apply-appearance>应用样式</button>
   </div>
  </section>`;

 function bind(dialog,owner){
  const current={
   chromeStyle:CHStyle.kind(owner.chatChromeStyle),
   bubbleStyle:CHStyle.kind(owner.chatBubbleStyle),
   quickRepliesVisible:owner.chatQuickRepliesVisible!==false
  };
  const draft={...current};
  const settings=dialog.querySelector('[data-appearance-section="style"]');
  for(const field of ['chromeStyle','bubbleStyle']){
   if(current[field]!=='translucent')continue;
   const option=document.createElement('option');
   option.value='translucent';option.textContent='旧版 CH · 当前项目';option.disabled=true;
   settings.querySelector(`[data-appearance-field="${field}"]`).append(option);
  }
  const canvasCurrent=settings.querySelector('[data-appearance-current]');
  const canvasDraft=settings.querySelector('[data-appearance-draft]');
  const transparent=settings.querySelector('[data-appearance-transparent]');
  const sample=[{role:'user',type:'text',text:'Did you find the bookstore?'},{role:'char',type:'text',text:'*He glances up from a stack of paperbacks.* I did. I saved you a seat by the window.'}];
  const events=sample.map(()=>({history:true,start:0,end:0}));

  function paint(canvas,appearance){
   const ctx=canvas.getContext('2d');
   ctx.clearRect(0,0,canvas.width,canvas.height);
   canvas.classList.toggle('chat-appearance-alpha',transparent.checked);
   ctx.save();
   ctx.scale(canvas.width/1080,canvas.height/1920);
   if(!transparent.checked){ctx.fillStyle='#14141b';ctx.fillRect(0,0,1080,1920);pic(ctx,'assets/ryan-background.webp',0,0,1080,1920,0);}
   renderChat(ctx,0,{...appearance,styleSample:true,nav:true,input:true,bubbles:true,avatars:true,intro:false,transparent:transparent.checked},null,sample,events);
   ctx.restore();
  }
  function sync(){
   if(state!==owner||!dialog.open)return;
   for(const input of settings.querySelectorAll('[data-appearance-field]')){
    const value=draft[input.dataset.appearanceField];
    if(input.type==='checkbox')input.checked=value;
    else input.value=value;
   }
   settings.querySelector('[data-appearance-reply]').hidden=draft.chromeStyle!=='translucent';
   for(const button of settings.querySelectorAll('[data-appearance-choice]')){
    const [,chrome,bubble]=combinations[Number(button.dataset.appearanceChoice)];
    button.setAttribute('aria-pressed',String(chrome===draft.chromeStyle&&bubble===draft.bubbleStyle));
   }
   paint(canvasCurrent,current);
   paint(canvasDraft,draft);
  }
  dialog.querySelector('.chat-appearance-tabs').addEventListener('click',event=>{
   const selected=event.target.closest('[data-appearance-tab]');
   if(!selected)return;
   for(const button of dialog.querySelectorAll('[data-appearance-tab]'))button.setAttribute('aria-pressed',String(button===selected));
   for(const panel of dialog.querySelectorAll('[data-appearance-section]'))panel.hidden=panel.dataset.appearanceSection!==selected.dataset.appearanceTab;
   if(selected.dataset.appearanceTab==='style')sync();
  });
  settings.addEventListener('change',event=>{
   const input=event.target,field=input.dataset.appearanceField;
   if(field)draft[field]=input.type==='checkbox'?input.checked:input.value;
   sync();
  });
  settings.addEventListener('click',event=>{
   const option=event.target.closest('[data-appearance-choice]');
   if(option){
    const [,chromeStyle,bubbleStyle]=combinations[Number(option.dataset.appearanceChoice)];
    Object.assign(draft,{chromeStyle,bubbleStyle});
    sync();
   }
   if(event.target.closest('[data-apply-appearance]')&&state===owner&&!exporting){
    CHStyle.setChat(state,draft);
    stop();
    dialog.close();
    editor();
    update();
    document.querySelector('[data-screen-copy]')?.focus();
   }
  });
  sync();
  for(const src of [owner.avatar,owner.userAvatar,'assets/ryan-background.webp'].filter(Boolean))cache.get(src)?.decode().then(sync,()=>{});
 }
 return {markup,bind,combinations};
})();
