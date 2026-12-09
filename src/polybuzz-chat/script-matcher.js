'use strict';
const ScriptMatcher=(()=>{
  const languages=[['english','英语'],['chinese','中文（含繁体台词）'],['japanese','日语'],['korean','韩语'],['french','法语'],['german','德语'],['spanish','西班牙语'],['portuguese','葡萄牙语（含巴西）'],['turkish','土耳其语'],['italian','意大利语'],['thai','泰语'],['russian','俄语']];
  function sources(){
    const clips=ProjectMedia.placed().filter(({item})=>item.assetId&&ProjectMedia.find(item.assetId)?.type!=='image').map(({item,start})=>({
      key:'clip:'+item.id,assetId:item.assetId,from:item.from,to:item.to,targetId:item.id,label:(ProjectMedia.find(item.assetId)?.name||'缺失素材')+' · 时间轴 '+start.toFixed(2)+' 秒'}));
    if(!ProjectMedia.active())for(const t of StoryEditor.matchingTargets()){if(t.assetId)clips.push({key:'legacy:'+t.id,assetId:t.assetId,from:t.start+(t.sourceBase||0),to:t.end+(t.sourceBase||0),targetId:t.id,label:(ProjectMedia.find(t.assetId)?.name||'视频')+' · 当前裁剪片段'});}
    const assets=[...ProjectMedia.list(),...['legacy-a','legacy-b'].map(id=>ProjectMedia.find(id)).filter(Boolean)]
      .filter(a=>['video','audio'].includes(a.type)).map(a=>({key:'asset:'+a.id,assetId:a.id,from:0,to:a.length,label:a.name+' · '+(a.type==='audio'?'音频':'完整素材')}));
    return [...clips,...assets];
  }
  function preferredSource(inventory=sources()){
    const target=StoryEditor.matchingSelection();
    return inventory.findIndex(source=>source.targetId===target);
  }
  const hasTimelineVideo=()=>sources().some(source=>source.targetId&&ProjectMedia.find(source.assetId)?.type==='video');
  function mount(d,options={}){
    if(exporting||BackgroundMedia.busy||state.module!=='chat')return;
    const embedded=options.embedded===true;
    const inventory=sources(),targets=StoryEditor.matchingTargets(),owner=state;
    if(!inventory.length||!targets.length||embedded&&!hasTimelineVideo()){
      const message=embedded?'请先在素材区导入视频，并添加到时间轴，再用原声对齐台词。':!inventory.length?'请先在素材区导入视频或音频':'请先选择一个可写入气泡的时间轴片段';
      if(embedded)d.innerHTML=`<div class="writer-paste-empty"><p>${message}</p><button type="button" data-writer-action="add-video">返回素材区添加视频</button></div>`;
      else toast(message);
      return null;
    }
    stop();
    d.innerHTML=`<div class="script-match-heading"><div>${embedded?'':'<h2 id="scriptMatchTitle">重新对齐已有台词</h2>'}<p class="subtle">${embedded?'保留当前背景和时间轴，按视频原声匹配台词时间，确认后新增气泡。':'按素材原声重新匹配已有台词时间，确认前保留原状。'}</p></div><button type="button" data-close ${embedded?'hidden':''}>关闭</button></div>
      <section data-config><div class="script-match-fields"><label>匹配素材<select data-source>${inventory.map((s,i)=>`<option value="${i}">${esc(s.label)}${ProjectMedia.source(s.assetId)?'':' · 需重新导入'}</option>`).join('')}</select></label>
      <label>写入目标<select data-target>${targets.map(t=>`<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('')}</select></label>
      <label>原素材起点 / 秒<input data-from type="number" min="0" step=".01"></label><label>原素材终点 / 秒<input data-to type="number" min="0" step=".01"></label>
      <label>识别语言<select data-language>${languages.map(([id,name])=>`<option value="${id}" ${id===(state.speechLanguage||'english')?'selected':''}>${name}</option>`).join('')}</select></label>
      <label ${embedded?'hidden':''}>写入方式<select data-mode><option value="new">按文稿新建气泡（保留原气泡）</option><option value="update">只更新现有气泡时间</option></select></label></div>
      <p data-range class="subtle"></p><div class="script-match-heading"><label for="scriptMatchText">文稿（建议一句一行，无需时间码）</label><button type="button" data-load>载入目标气泡文稿</button></div>
      <textarea id="scriptMatchText" data-script rows="8" maxlength="40000" placeholder="Ethan: You came back.&#10;User: Were you waiting for me?"></textarea>
      <p class="subtle">建议一句一行。可用“角色名: 台词”、AI: 或 User: 指定说话人，也可在结果中逐句选择。Intro 行不参与匹配，*星号* 中的动作描写也会跳过。</p></section>
      <p data-status role="status" aria-live="polite">尚未开始匹配。首次使用需下载本机识别模型。</p><progress data-progress hidden aria-label="文稿匹配进度"></progress>
      <section data-results hidden><div class="script-match-heading"><h3>逐句确认</h3><button type="button" data-back>返回修改文稿</button></div>
      <p class="subtle">时间以本次处理片段起点为 0 秒。待校正句不填推测时间；补齐时间并勾选后才会写入。</p>
      <div class="script-match-table-wrap"><table class="script-match-table"><thead><tr><th>写入</th><th>台词</th><th>说话人</th><th>起点 / 秒</th><th>终点 / 秒</th><th>状态</th></tr></thead><tbody></tbody></table></div><p data-summary role="status"></p></section>
      <footer class="script-match-footer"><button type="button" class="primary" data-start>开始匹配</button><button type="button" class="primary" data-apply hidden>确认写入</button><button type="button" data-cancel hidden>取消处理</button></footer>`;
    const q=s=>d.querySelector(s),config=q('[data-config]'),result=q('[data-results]'),status=q('[data-status]');
    let rows=null,capture=null,running=false,request=0,sourceFile=null,disposed=false;
    const isOpen=()=>!disposed&&(embedded?d.closest('dialog')?.open:d.open);
    const selectedSource=()=>inventory[+q('[data-source]').value],selectedTarget=()=>targets.find(t=>t.id===q('[data-target]').value);
    const number=input=>input.value.trim()===''?null:Number(input.value);
    function range(){
      const source=selectedSource(),from=number(q('[data-from]')),to=number(q('[data-to]')),target=selectedTarget();
      if(!Number.isFinite(from)||!Number.isFinite(to)||from<source.from||to>source.to+.000001||to<=from)throw Error('处理范围需位于所选素材或片段内，且终点大于起点');
      if(to-from>120)throw Error('一次最多匹配 120 秒，请缩小处理范围');
      const offset=source.assetId===target.assetId?from-(target.sourceBase||0):target.start;
      return {source,from,to,duration:to-from,offset,target};
    }
    const timelineTime=(target,at)=>{const t=StoryEditor.matchingTime(target,at);return Number.isFinite(t)?t.toFixed(2)+' 秒':'目标可见范围外';};
    function showRange(){try{const r=range();q('[data-range]').textContent='处理 '+r.from.toFixed(2)+'–'+r.to.toFixed(2)+' 秒 · 共 '+r.duration.toFixed(2)+' 秒；写入目标素材内 '+r.offset.toFixed(2)+' 秒起，时间轴 '+timelineTime(r.target,r.offset)+' 起。';}catch(e){q('[data-range]').textContent=e.message;}}
    function chooseSource(){
      const s=selectedSource();q('[data-from]').value=s.from;q('[data-to]').value=s.to;q('[data-from]').min=s.from;q('[data-to]').max=s.to;
      const target=targets.find(t=>t.id===s.targetId)||targets.find(t=>t.assetId===s.assetId);
      if(target)q('[data-target]').value=target.id;showRange();
    }
    function loadText(){try{
      const target=StoryEditor.matchingTarget(q('[data-target]').value);
      if(!target.entries.length)throw Error('目标范围没有文字气泡');
      q('[data-script]').value=target.entries.map(({message})=>chatSpeakerName(message)+': '+message.text).join('\n');
      status.textContent='已载入 '+target.entries.length+' 句台词。点击开始匹配后逐句确认。';
    }catch(e){status.textContent=e.message;}}
    q('[data-source]').onchange=chooseSource;
    for(const s of ['[data-from]','[data-to]','[data-target]'])q(s).onchange=showRange;
    q('[data-mode]').onchange=()=>{if(q('[data-mode]').value==='update'&&!q('[data-script]').value.trim())loadText();};q('[data-load]').onclick=loadText;
    function lock(value){config.querySelectorAll('input,select,textarea,button').forEach(el=>el.disabled=value);q('[data-start]').disabled=value;q('[data-close]').textContent=value?'取消并关闭':'关闭';q('[data-progress]').hidden=q('[data-cancel]').hidden=!value;options.onBusy?.(value);}
    function summary(){const count=rows.filter(r=>r.selected).length,matched=rows.filter(r=>r.status==='matched').length;q('[data-summary]').textContent='已可靠匹配 '+matched+' / '+rows.length+' 句，选中 '+count+' 句；未勾选句保留原状。';q('[data-apply]').disabled=!count;}
    function mapped(i){const row=rows[i];q(`tr[data-row="${i}"] [data-mapped]`).textContent=row.start===null?'时间待确认':'写入时间轴 '+timelineTime(capture.target,capture.offset+row.start);}
    function drawRows(){
      q('tbody').innerHTML=rows.map((r,i)=>`<tr data-row="${i}" class="${r.status==='matched'?'':'needs-review'}"><td><input type="checkbox" data-field="selected" aria-label="写入第 ${i+1} 句" ${r.selected?'checked':''}></td>
        <td><span class="script-match-line">${esc(r.text)}</span><small data-mapped></small></td><td><select data-field="speaker" aria-label="第 ${i+1} 句说话人">${chatSpeakerOptions(r.speaker)}</select></td>
        <td><input type="number" data-field="start" min="0" max="${capture.duration}" step=".001" value="${r.start===null?'':r.start.toFixed(3)}" aria-label="第 ${i+1} 句起点"></td>
        <td><input type="number" data-field="end" min="0" max="${capture.duration}" step=".001" value="${r.end===null?'':r.end.toFixed(3)}" aria-label="第 ${i+1} 句终点"></td><td data-row-status>${r.status==='matched'?'已匹配 '+Math.round(r.confidence*100)+'%':'待校正'}</td></tr>`).join('');rows.forEach((r,i)=>mapped(i));summary();
    }
    q('tbody').oninput=event=>{
      const input=event.target,key=input.dataset.field,tr=input.closest('[data-row]');if(!tr||!key)return;
      const i=+tr.dataset.row,row=rows[i];row[key]=key==='selected'?input.checked:key==='speaker'?input.value:number(input);
      if(key==='start'||key==='end'){row.status='manual';tr.querySelector('[data-row-status]').textContent='手动校正';mapped(i);}summary();
    };
    function cancel(){request++;if(running){BackgroundMedia.cancel();running=false;}lock(false);status.textContent='已取消处理，原气泡与时间未修改。';}
    q('[data-cancel]').onclick=cancel;q('[data-close]').onclick=()=>d.close();
    q('[data-back]').onclick=()=>{rows=null;capture=null;result.hidden=true;config.hidden=false;lock(false);q('[data-start]').hidden=false;q('[data-apply]').hidden=true;status.textContent='修改后可重新匹配，原气泡尚未修改。';};
    q('[data-start]').onclick=async()=>{
      if(running||exporting||BackgroundMedia.busy)return;const run=++request;
      try{
        if(state!==owner)throw Error('项目已切换，请重新打开匹配');
        const r=range(),target=StoryEditor.matchingTarget(r.target.id),mode=q('[data-mode]').value,speakers=[{id:'user',name:'用户'},...chatRoles()];
        let lines=ScriptMatchModel.parse(q('[data-script]').value,speakers);
        if(mode==='update'){
          if(lines.length!==target.entries.length||lines.some((l,i)=>!ScriptMatchModel.sameText(l.text,target.entries[i].message.text)))throw Error('文稿需与目标气泡逐句对应。请点击「载入目标气泡文稿」后再匹配');
          lines=lines.map((line,i)=>({...line,speaker:line.explicitSpeaker?line.speaker:chatSpeakerKey(target.entries[i].message)}));
        }
        sourceFile=ProjectMedia.source(r.source.assetId);if(!sourceFile)throw Error('素材文件缺失，请先在素材区重新导入原文件');
        capture={...r,target,mode};running=true;lock(true);status.textContent='正在提取所选范围的音频…';state.speechLanguage=q('[data-language]').value;persist();
        const heard=await BackgroundMedia.recognizeClips([{id:'script-match',assetId:r.source.assetId,from:r.from,to:r.to}],{raw:true,onProgress:text=>{if(run===request&&isOpen())status.textContent=text;}});
        if(run!==request||!isOpen())return;
        if(state!==owner||ProjectMedia.source(r.source.assetId)!==sourceFile)throw Error('素材或项目已变更，请重新匹配');
        if(!heard.some(h=>h.chunks.length))throw Error('所选范围没有可识别的台词，请检查音轨、语言及裁剪范围');
        rows=ScriptMatchModel.match(lines,heard.flatMap(h=>h.chunks),r.duration);config.hidden=true;result.hidden=false;q('[data-start]').hidden=true;q('[data-apply]').hidden=false;
        drawRows();status.textContent='匹配完成，请确认时间、说话人及勾选项后写入。原气泡尚未修改。';
      }catch(e){if(run===request&&isOpen())status.textContent='匹配未完成：'+e.message+'。原气泡与时间已保留。';}
      finally{if(run===request){running=false;lock(false);}}
    };
    q('[data-apply]').onclick=()=>{try{
      if(!rows||running||ProjectMedia.source(capture.source.assetId)!==sourceFile)throw Error('素材已变更，请重新匹配');
      const count=StoryEditor.applyScriptMatch(capture.target,rows,capture);
      result.hidden=true;config.hidden=true;q('[data-apply]').hidden=true;q('[data-start]').hidden=true;
      status.textContent='已'+(capture.mode==='new'?'新建':'更新')+' '+count+' 条气泡。可播放检查，并在时间轴撤销。';status.classList.add('script-match-success');q('[data-close]').textContent='完成';
      if(embedded)options.onApply?.(count);else q('[data-close]').focus();
    }catch(e){status.textContent=e.message;}};
    const preferred=preferredSource(inventory);
    if(preferred>=0)q('[data-source]').value=String(preferred);
    chooseSource();
    q('[data-mode]').value=options.mode==='update'?'update':'new';
    q('[data-script]').value=options.text||'';
    if(options.loadExisting)loadText();
    return {getText:()=>q('[data-script]').value,setText:text=>{q('[data-script]').value=text;},
      dispose(){if(disposed)return;cancel();disposed=true;if(embedded)d.replaceChildren();}};
  }
  function open(options={mode:'update',loadExisting:true}){
    const d=document.createElement('dialog');d.className='script-match-dialog';d.setAttribute('aria-labelledby','scriptMatchTitle');
    const controller=mount(d,options);
    if(!controller)return;
    d.addEventListener('close',()=>{controller.dispose();d.remove();},{once:true});
    document.body.append(d);d.showModal();d.querySelector('[data-script]').focus();
  }
  document.querySelector('#alignmentPanel').addEventListener('click',e=>{if(e.target.closest('#pasteScriptMatch'))open();});
  return {open,mount,hasTimelineVideo};
})();
