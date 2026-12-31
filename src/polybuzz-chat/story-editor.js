'use strict';

const StoryEditor = (() => {
  const largeEditor = matchMedia('(min-width: 1050px)');
  const track = $('#storyTrack');
  const viewport = $('#storyViewport');
  const inspector = $('#storyInspector');
  const dialogueList = $('#chatDialogueList');
  const bar = $('#storyToolbar');

  let focus = null;
  let interactionTab='content';
  let interactionOwner=null;
  let drag = null;
  let holdDrag = null;
  let preview = null;
  let zoom = 1;
  let baseScale = 52;
  let px = baseScale;
  let axisEnd = 0;
  let edgeFrame = 0;
  let playheadLine;
  let snap = true;
  let nextId = 0;
  let group = false;
  let messageSpans = [], typingSpans = [];
  let dialogueRows = [], dialogueMarkup = '';
  const { clamp, round } = StoryModel;
  const ensure = () => state.story ??= { pauses: [], bMessages: [] };
  const getOverlay = id => state.story?.overlays?.find(item => item.id === id);
  const getPause = id => getOverlay(id) ?? (ProjectMedia.active()?ProjectMedia.clip(id)?.pause:state.story?.pauses.find(p => p.id === id));
  const pauseSegments = (plan = StoryPlayback.plan()) => [...plan.segments.filter(item => item.pause), ...StoryPlayback.overlays(total())];
  const pauseSegment = id => pauseSegments().find(item => item.pause.id === id);
  const point = () => preview;
  const mediaMessage=message=>['image','video'].includes(message.type);
  const localizedText=message=>message.type==='image'?'图片消息':message.type==='video'?'视频消息':chatCopy(message)||'空白台词';
  const seconds = n => n.toFixed(2) + ' 秒';
  const editable = () => !exporting && !BackgroundMedia.busy;
  const snapshot = () => structuredClone({ ...RecognitionAppearance.snapshot(state), screenLocales:state.screenLocales, story: state.story, intro:state.intro, introLocales:state.introLocales, history:state.history, endHold:state.endHold, hold:state.hold, messages: state.messages, sequence:state.sequence, mainTrackMagnet:state.mainTrackMagnet });
  // State is committed by persist(), including edits outside the timeline.
  function record(){ flushDraftSave(); }
  function recordCast(){ record(); }
  function refresh() {
    if (focus?.kind==='pause'&&!getPause(focus.id)||focus?.kind==='clip'&&!ProjectMedia.clip(focus.id)||
      focus?.kind==='message'&&messageList(focus.owner)?.[focus.index]!==focus.message) focus = null;
    panel();
    clipPanel();
    Workspace.updateInspector();
    renderTypingStatus();
  }

  function fitDesktopTimeline() {
    if (!largeEditor.matches || !viewport.clientWidth || state.module!=='chat' || zoom!==1) return;
    baseScale=Math.max(18,Math.min(220,viewport.clientWidth/Math.max(1,total()+.5)));
    axisEnd=0;
  }

  function reset() {
    fitDesktopTimeline();
    focus = preview = null;
    holdDrag=null;
    axisEnd = 0;
    viewport.scrollLeft = 0;
    StoryMedia.pause();
    refresh();
  }

  function panel() {
    const p = getPause(focus?.id);
    const story = state.story;
    const hasB = story?.b;
    const select = (key, label, options, value) => `<label>${label}<select data-story-field="${key}">${options.map(([id, title]) => `<option value="${id}" ${id === value ? 'selected' : ''}>${title}</option>`).join('')}</select></label>`;
    inspector.hidden = !p && focus?.kind !== 'b';
    if (inspector.hidden) { inspector.innerHTML = ''; return; }
    const bControls = `<label class="story-upload"><span class="asset-name" title="${esc(hasB?.name)}">${hasB ? esc(hasB.name) : '＋ 添加视频 B'}</span>${hasB && !StoryMedia.loaded() ? ' · 请重新选择原文件' : ''}<input id="storyBFile" type="file" accept="video/*" aria-label="选择视频 B"></label>`;
    if (!p) {
      inspector.innerHTML = `<div class="story-inspector-title"><strong>视频 B</strong><button data-story-command="close">收起</button></div>${bControls}
        ${hasB ? `<div class="story-b-messages"><button data-story-command="delete-clip">从时间轴删除</button><button data-story-command="b-message">在播放头位置加消息</button></div>` : ''}`;
      return;
    }
    const overlay = getOverlay(p.id);
    if (overlay?.plainText) {
      inspector.innerHTML = `<div class="story-inspector-title"><strong>文字</strong><button data-story-command="close">收起</button></div>
        <label>文字内容<textarea data-story-field="prompt" rows="3" maxlength="240">${esc(p.prompt)}</textarea></label>
        <p class="subtle">拖动右侧预览中的文字调整位置，拖动时间轴片段调整显示时间。</p>
        <button data-story-command="delete">删除文字</button>`;
      return;
    }
    if(interactionOwner!==p.id){interactionOwner=p.id;interactionTab='content';}
    inspector.innerHTML=InteractionDesign.panel(p,interactionTab,overlay?'play':'freeze',bControls);
    return;
  }

  function ruler(duration) {
    const visibleWidth = viewport.clientWidth || 400;
    px = drag?.scale ?? baseScale*zoom;
    const width = Math.max(visibleWidth,duration*px);
    const minimumStep = zoom === 1 && px < 80 ? 3 : 0;
    const step = [0.1,.25,.5,1,2,3,5,10,15,30,60,120,300,600].find(value => value >= minimumStep && value * px >= 56) || 600;
    const subdivisions = step === 3 ? 6 : 5;
    const format = t => step < 1 ? t.toFixed(2).replace(/0$/, '') + 's'
      : String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
    let ticks = '';
    for (let i = 0; i * step / subdivisions <= duration + 1e-7; i++) {
      const t = i * step / subdivisions;
      const major = i % subdivisions === 0;
      const edge = i > 0 && width - t * px < 36;
      ticks += `<span aria-hidden="true" class="story-tick${major ? '' : ' is-minor'}${edge && major ? ' is-edge' : ''}" style="left:${t*px}px">${major ? format(t) : ''}</span>`;
    }
    return { width, ticks };
  }

  function block(segment, index, plan) {
    const { kind, pause, start, end, source } = segment;
    const isPause = kind === 'pause';
    const canvasOnly = kind==='a'&&!state.videoName&&!BackgroundMedia.loaded;
    const id = segment.id || pause?.id || '';
    const next = plan.segments[index + 1];
    const prev = plan.segments[index - 1];
    const asset=ProjectMedia.find(segment.assetId);
    const canSlide=isPause&&ProjectMedia.active()&&ProjectMedia.magnetic()&&prev?.kind==='clip'&&next?.kind==='clip'&&prev.assetId===next.assetId&&Math.abs(prev.source+prev.end-prev.start-next.source)<.01&&
      ProjectMedia.clip(prev.id)?.continuity&&ProjectMedia.clip(prev.id).continuity===ProjectMedia.clip(next.id)?.continuity;
    const label = kind==='clip' ? asset?.name||'缺失的背景素材' : isPause ? '定格互动' : kind === 'b' ? '视频 B' : canvasOnly ? '对话画布' : prev?.kind === 'pause' ? 'A 续播' : '视频 A';
    const part = isPause ? seconds(end - start) : source.toFixed(2) + '–' + (source + end - start).toFixed(2) + ' 秒';
    const button = (op, title, edge, dataId = id) => `<button class="story-edge ${edge}" data-story-op="${op}" data-id="${dataId}" title="${title}" aria-label="${title}">⋮</button>`;
    let left = '';
    let right = '';
    if (isPause) right = button('duration','拖动调整互动时长','right');
    if (kind==='clip') {
      left=button('clip-start','裁剪起点','left');
      right=button('clip-end','裁剪终点','right');
    }
    if (kind === 'b') {
      left = button('b-start','裁剪 B 起点','left');
      right = button('b-end','裁剪 B 终点','right');
    }
    if (kind === 'a' && BackgroundMedia.loaded) {
      if (!prev) left = button('a-start','裁剪 A 起点','left');
      if (next?.kind === 'pause') right = button('move','调整 A 与互动的交界','right',next.pause.id);
      else if (!next) right = button('a-end','裁剪 A 终点','right');
    }
    if (canvasOnly && !next) right = button('a-canvas-end','拖动调整对话画布时长','right');
    const active = id ? focus?.id === id : focus?.kind === kind;
    const file = kind==='clip'?ProjectMedia.source(segment.assetId):kind === 'a' ? BackgroundMedia.sourceFile : kind === 'b' ? StoryMedia.sourceFile() : null;
    const visual = asset?.type==='image'
      ? `<img class="story-image-cover" src="${esc(asset.image)}" alt="">`
      : StoryStrip.markup(file, source, end - start, (end - start) * px, () => { if (!drag) render(); });
    return `<div class="story-block story-${kind}${active ? ' is-selected' : ''}" style="left:${start * px}px;width:${(end - start) * px}px">
      ${isPause?interactionStages(pause):visual}<button class="story-block-body" data-story-kind="${kind}" data-id="${id}" data-start="${start}" ${canSlide?'data-story-op="slide-pause"':isPause&&!ProjectMedia.active()?'data-story-op="move"':''} ${ProjectMedia.active()&&!canSlide?'draggable="true"':''} title="${esc(label)} · ${part}"><b>${esc(label)}</b><small>${part}</small></button>${left}${right}</div>`;
  }

  function interactionStages(p){
    if(!p.design)return '';const q=StoryModel.cues(p),end=p.duration;
    return `<span class="ix-stage-wait" style="width:${100*(p.mode==='choose'?q.click:end)/end}%"></span>${p.mode==='choose'?`<span class="ix-stage-click" style="left:${100*q.click/end}%" title="模拟点击 ${q.click.toFixed(2)} 秒"></span>${p.result!=='none'||p.design.sendBubble?`<span class="ix-stage-result" style="left:${100*q.result/end}%;width:${100*(end-q.result)/end}%"></span>`:''}`:''}`;
  }
  function overlayBlock(segment) {
    const { id, pause, start, end } = segment;
    const label = pause.plainText ? pause.prompt || '文字' : (pause.prompt||'文字互动');
    const width = (end - start) * px;
    return `<div class="story-block ${pause.plainText?'story-text-clip':'story-pause'}${focus?.id===id?' is-selected':''}" style="left:${start*px}px;width:${width}px">
      ${pause.plainText?'':interactionStages(pause)}<button class="story-block-body" data-story-kind="pause" data-story-op="overlay-move" data-id="${id}" data-start="${start}" title="${esc(label)}">${esc(label)}</button>
      <button class="story-edge right" data-story-op="duration" data-id="${id}" aria-label="调整时长">⋮</button></div>`;
  }

  function messages(plan) {
    if(ProjectMedia.active())return plan.segments.flatMap(segment=>{
      if(segment.kind!=='clip')return [];
      const clip=ProjectMedia.clip(segment.id);
      return clip.messages.flatMap((message,index)=>message.history||message.at>=clip.from&&message.at<clip.to?
        [{kind:clip.id,index,message,event:{history:message.history},t:segment.start+(message.history?0:message.at-clip.from)}]:[]);
    });
    const a = schedule().map((event, index) => ({
      kind: 'a', index, event, message: state.messages[index],
      t: StoryPlayback.active() ? (event.history ? 0 : StoryModel.toTimeline(plan, 'a', plan.baseStart + event.end)) : event.end
    }));
    const b = (state.story?.bMessages || []).map((message, index) => ({
      kind: 'b', index, message, event: {}, t: StoryModel.toTimeline(plan, 'b', message.at)
    }));
    return [...a, ...b].filter(item => item.t !== null);
  }

  function messageList(kind) {
    if(ProjectMedia.active())return ProjectMedia.clip(kind)?.messages;
    return kind==='b'?state.story?.bMessages:state.messages;
  }

  function messageTarget(){
    if(!ProjectMedia.active())return focus?.owner==='b'||focus?.kind==='b'?'b':'a';
    const candidate=ProjectMedia.clip(focus?.owner??focus?.id??StoryPlayback.position(time).id);
    return candidate?.assetId?candidate.id:null;
  }

  function writerTarget(single = false) {
    if (!editable() || state.module !== 'chat') throw Error('请先完成当前操作，再使用 AI 编剧');
    if (single && focus?.kind !== 'message') throw Error('请先选中要改写的气泡');
    const owner = single ? focus.owner : messageTarget();
    const list = messageList(owner);
    if (!list) throw Error('请先选中包含台词的视频片段');
    const clip = ProjectMedia.clip(owner);
    const timing = !clip && owner === 'a' ? schedule() : null;
    const plan = StoryPlayback.plan();
    const point = owner === 'b' ? plan.b : null;
    const start = clip?.from ?? point?.start ?? 0;
    const end = clip?.to ?? point?.end ?? (state.videoName ? (plan.cut?.at ?? plan.a.end) - plan.baseStart : Infinity);
    const entries = list.flatMap((message,index) => {
      const history = timing?.[index].history ?? message.history;
      const at = timing?.[index].end ?? message.at;
      const selected = single ? index === focus.index : (history || !clip && !point || at >= start && at < end);
      return selected && !mediaMessage(message) && message.text.trim() ?
        [{message,index,at,history,version:JSON.stringify(message)}] : [];
    }).sort((a,b)=>a.at-b.at);
    if (!entries.length) throw Error('当前范围没有可改写的文字台词');
    if (!single && entries.length > 24) throw Error('一次最多改写 24 条台词。请选择一个片段或单条气泡。');
    const intro = state.intro ?? '';
    const label = single ? '选中的气泡' : clip ? ProjectMedia.find(clip.assetId)?.name || '当前视频片段' : point ? '视频 B' : '当前对话';
    return {project:state,list,owner,entries,start,end,intro,label,single,
      script:{intro:single?'':intro,messages:entries.map(({message})=>({role:message.role,text:message.text}))}};
  }

  function applyWriter(target, draft) {
    const {project,list,owner,entries,single,end,start}=target;
    if (!editable() || project!==state || messageList(owner)!==list ||
        (!single && target.intro!==(state.intro??'')) ||
        entries.some(({message,index,version})=>list[index]!==message||JSON.stringify(message)!==version))
      throw Error('当前台词已变更，请重新打开 AI 编剧');
    if (single && (draft.messages.length!==1 || draft.messages[0].role!==entries[0].message.role))
      throw Error('单条改写需保留原说话人');
    const extra=draft.messages.length-entries.length;
    const last=entries.at(-1);
    const after=Math.max(start,last.at);
    const interval=extra>0 ? Math.min(1.3,(end-after)/(extra+1)) : 0;
    if (interval<.15 && extra>0) throw Error('片段末尾没有足够时间插入新气泡，可以让 AI 保持原条数。');
    if (list.length+extra>200) throw Error('每段最多 200 条气泡');
    const timing=owner==='a'&&!ProjectMedia.active()?schedule():null;
    const replacements=new Map(entries.map((entry,index)=>[entry.message,draft.messages[index] ? {
      ...entry.message,
      ...draft.messages[index],
      speakerId:draft.messages[index].role==='char'?entry.message.speakerId:undefined,
      at:entry.at,
      history:entry.history,
      alignment:entry.message.alignment&&entry.message.text!==draft.messages[index].text?'stale':entry.message.alignment
    }:null]));
    const next=list.flatMap((message,index)=>{
      if (replacements.has(message)) return replacements.get(message)??[];
      const event=timing?.[index];
      return [event&&!event.history ? {...message,at:event.end,history:false} : message];
    });
    if (extra>0) next.push(...draft.messages.slice(entries.length).map((message,index)=>({
      ...message,type:'text',mode:'pop',history:false,delay:0,cps:14,at:round(after+(index+1)*interval)
    })));
    record();
    stop();
    preview=null;
    if (!single) state.intro=draft.intro;
    list.splice(0,list.length,...next);
    time=Math.min(time,total());
    focus=null;
    if(single){
      const replacement=replacements.get(entries[0].message);
      selectMessage({kind:owner,index:list.indexOf(replacement)});
    } else if (ProjectMedia.clip(owner)) focus={kind:'clip',id:owner};
    else if (owner==='b') focus={kind:'b'};
    refresh();
    editor();
    update();
  }

  function addDialogue(atPlayhead=false,attachment){
    const point=StoryPlayback.position(time);
    const target=atPlayhead&&point.kind==='clip'?point.id:
      atPlayhead&&attachment&&point.kind==='b'?'b':messageTarget();
    if(!target){toast('请先将播放头移到背景片段内');return;}
    const list=messageList(target);
    if(list.length>=200){toast('每个片段最多 200 条台词');return;}
    const clip=ProjectMedia.clip(target);
    const message={role:'char',type:'text',mode:'pop',delay:1,cps:14,text:'请输入对白',...attachment};
    if(attachment&&target==='a')message.at=Math.min(3600,Math.max(0,point.source-StoryPlayback.plan().baseStart));
    if(clip)message.at=point.id===clip.id?clamp(round(point.source),clip.from,clip.to-.001):clip.from;
    if(target==='b'){
      const b=StoryPlayback.plan().b;
      message.at=point.kind==='b'?Math.min(round(point.source),b.end-.001):b?.start??0;
    }
    stop();
    record();
    list.push(message);
    selectMessage({kind:target,index:list.length-1});
    refresh();
    Workspace.returnPreview();
    Workspace.show('properties');
    update();
    $('#clipPanel [data-single-text]')?.select();
  }

  function applyTranscript(match){
    const target=messageTarget();
    if(!target)throw Error('请先选中需要对齐的视频片段');
    const list=messageList(target);
    const clip=ProjectMedia.clip(target);
    const start=clip?.from??(target==='b'?StoryPlayback.plan().b?.start??0:0);
    const end=clip?.to??(target==='b'?StoryPlayback.plan().b?.end??Infinity:Infinity);
    let count=0;
    if(match){
      const selected=list.filter(message=>!mediaMessage(message)&&(!clip||(message.at>=start&&message.at<end&&!message.history)));
      if(!selected.length)throw Error('当前片段没有可匹配的台词');
      const result=ScriptAlignment.align(selected,state.transcript);
      record();
      for(const [i,message] of selected.entries()){
        const aligned=result[i];
        message.alignment=aligned.status;
        message.confidence=aligned.confidence;
        if(aligned.status!=='matched'||start+aligned.at>=end)continue;
        Object.assign(message,{at:round(start+aligned.at),mode:'pop',history:false,speechEnd:Math.min(end,start+aligned.end)});
        count++;
      }
    }else{
      const next=ScriptAlignment.generate(state.transcript)
        .filter(message=>start+message.at<end)
        .map(message=>({...message,at:round(start+message.at),speechEnd:Math.min(end,start+message.speechEnd)}));
      if(!next.length)throw Error('字幕时间超出当前片段');
      const retained=list.filter(message=>mediaMessage(message)||clip&&(message.history||message.at<start||message.at>=end));
      if(next.length+retained.length>200)throw Error('字幕超过每个片段 200 条气泡的上限，请分段导入');
      if(list.length&&!window.confirm('用字幕替换当前范围内的气泡？可以在时间轴撤销。'))return;
      record();
      list.splice(0,list.length,...[...retained,...next].sort((a,b)=>a.at-b.at));
      if(target==='a'&&!clip)state.history=0;
      count=next.length;
    }
    focus=null;
    stop();
    BackgroundMedia.note((match?'已匹配 ':'已生成 ')+count+' 条气泡，可在时间轴撤销');
    refresh();
    update();
    editor();
  }

  function matchingTargets(){
    if(ProjectMedia.active())return ProjectMedia.placed().filter(({item})=>item.assetId).map(({item,start})=>({
      id:item.id,label:(ProjectMedia.find(item.assetId)?.name||'素材片段')+' · 时间轴 '+start.toFixed(2)+' 秒',
      assetId:item.assetId,start:item.from,end:item.to,timeline:start
    }));
    const plan=StoryPlayback.plan();
    const targets=[{id:'a',label:'当前聊天 / 视频 A',assetId:state.videoName?'legacy-a':null,start:state.videoName?plan.a.start-plan.baseStart:0,sourceBase:plan.baseStart,
      end:state.videoName?Math.max(0,(plan.cut?.at??plan.a.end)-plan.baseStart):3600,timeline:0}];
    if(state.story?.b)targets.push({id:'b',label:'视频 B',assetId:'legacy-b',start:plan.b.start,end:plan.b.end,
      timeline:plan.segments.find(s=>s.kind==='b')?.start??0});
    return targets;
  }
  function matchingTarget(id){
    const target=matchingTargets().find(t=>t.id===id);
    if(!target)throw Error('写入目标已变更，请重新打开匹配');
    const list=messageList(id),timing=id==='a'&&!ProjectMedia.active()?schedule():null;
    const entries=list.flatMap((message,index)=>{
      const at=timing?.[index].end??message.at,historical=timing?.[index].history??message.history;
      return !['image','video'].includes(message.type)&&message.text?.trim()&&(historical||at>=target.start&&at<target.end)?[{message,index}]:[];
    });
    return {...target,list,entries,project:state,version:JSON.stringify({target,list,history:state.history})};
  }
  function matchingTime(target,at){
    return ProjectMedia.active()?target.timeline+at-target.start:
      StoryModel.toTimeline(StoryPlayback.plan(),target.id,at+(target.sourceBase||0));
  }
  function applyScriptMatch(target,rows,options){
    if(!editable()||state.module!=='chat'||state!==target.project)throw Error('项目已变更，请重新匹配');
    const current=matchingTarget(target.id);
    if(current.version!==target.version||current.list!==target.list)throw Error('目标气泡或时间轴已变更，请重新匹配');
    const next=ScriptMatchModel.prepare(rows,{...options,start:target.start,end:target.end,entries:target.entries});
    if(options.mode==='new'&&target.list.length+next.length>200)throw Error('写入后超过每片段 200 条气泡，请减少勾选数量');
    const validSpeakers=new Set(['user',...chatRoles().map(r=>r.id)]);
    if(next.some(row=>!validSpeakers.has(row.speaker)))throw Error('角色已变更，请重新选择说话人');
    stop();record();
    for(const row of next){
      const message=options.mode==='update'?target.entries[row.index].message:{type:'text',mode:'pop',delay:0,cps:14,text:row.text};
      Object.assign(message,{at:row.at,speechEnd:row.speechEnd,history:false,alignment:row.alignment,confidence:row.confidence});
      delete message.bubbleEnd;
      setChatSpeaker(message,row.speaker);
      if(options.mode==='new')target.list.push(message);
    }
    focus=null;refresh();editor();update();
    const text='已'+(options.mode==='new'?'新建':'更新')+' '+next.length+' 条气泡，可在时间轴撤销';
    BackgroundMedia.note(text);toast(text);
    return next.length;
  }

  function pinSendTimes() {
    if(ProjectMedia.active())return;
    schedule().forEach((event,index)=>{
      if(!event.history&&!Number.isFinite(state.messages[index].at))state.messages[index].at=event.end;
    });
  }

  function allTyping() {
    const lists=ProjectMedia.active()?ProjectMedia.clips().filter(item=>item.messages).map(item=>item.messages)
      : [state.messages,state.story?.bMessages??[]];
    return lists.flat().filter(message=>message.mode==='type');
  }

  function setAllDirect() {
    const typed=allTyping();
    if(!typed.length)return;
    stop();
    record();
    pinSendTimes();
    for(const message of typed){
      message.mode='pop';
      delete message.typingDuration;
    }
    refresh();
    editor();
    update();
    toast('已将 '+typed.length+' 条台词改为直接弹出');
  }

  function renderDialogue(entries) {
    dialogueList.hidden = focus?.kind === 'pause';
    if (dialogueList.hidden) return;
    const owner = focus?.kind === 'message' ? focus.owner :
      focus?.kind === 'clip' ? focus.id : ['a','b'].includes(focus?.kind) ? focus.kind : null;
    const groups = new Map();
    for (const row of entries) {
      if (owner && row.kind !== owner) continue;
      if (!groups.has(row.kind)) groups.set(row.kind, []);
      groups.get(row.kind).push(row);
    }
    if (owner) {
      const rows = groups.get(owner) ?? [];
      const included = new Set(rows.map(row => row.index));
      messageList(owner)?.forEach((message, index) => {
        if (!included.has(index)) rows.push({kind:owner,index,message,t:null});
      });
      groups.set(owner, rows);
    }
    dialogueRows = [];
    const lang=ScreenLocale.locale(state,'chat');
    const missingCount=entries.filter(r=>!mediaMessage(r.message)&&r.message.text?.trim()&&!ScreenLocale.hasCopy(r.message,'text',lang)).length;
    const markup = `<header class="dialogue-list-heading"><h2>${owner?'片段台词':'全部台词'}</h2>${owner?'<button type="button" data-all-dialogue>全部台词</button>':allTyping().length?'<button type="button" data-all-direct>全部改为直接弹出</button>':''}<button type="button" data-search-dialogue title="查找替换 (⌘/Ctrl + Shift + F)">查找替换</button>${missingCount?`<button type="button" data-find-missing>定位缺译 · ${missingCount}</button>`:''}<button type="button" data-srt>导入 SRT / 对白</button><button type="button" data-add-dialogue>＋ 添加气泡</button><button type="button" data-writer="rewrite">AI 编剧</button></header>` +
      [...groups].map(([kind, rows]) => {
        const label = kind === 'a' ? '视频 A' : kind === 'b' ? '视频 B' :
          ProjectMedia.find(ProjectMedia.clip(kind)?.assetId)?.name || '视频片段';
        const heading = groups.size > 1 ? `<h3 class="asset-name" title="${esc(label)}">${esc(label)}</h3>` : '';
        return heading + rows.sort((a,b)=>(a.t??Infinity)-(b.t??Infinity)).map(row => {
          const id = dialogueRows.push(row) - 1;
          const selected = focus?.kind === 'message' && focus.owner === row.kind && focus.index === row.index;
          const text = localizedText(row.message);
          const timeLabel = row.t === null ? '裁剪范围外' : row.event.history ? '开场显示' : ftime(row.t);
          return `<button type="button" class="dialogue-row" data-dialogue-row="${id}" aria-pressed="${selected}">
            <span class="dialogue-row-meta"><span>${timeLabel}</span><span>${esc(chatSpeakerName(row.message))}</span></span>
            <span class="dialogue-row-text">${esc(text)}</span>
          </button>`;
        }).join('');
      }).join('') + (dialogueRows.length ? '' : '<p class="subtle">暂无台词。可以新建对话、添加气泡，或识别视频台词。</p>');
    if (markup !== dialogueMarkup) {
      dialogueMarkup = markup;
      dialogueList.innerHTML = markup;
    }
  }

  function parseParallelDialogue(raw){
    const codes={英:'en',德:'de',法:'fr',西:'es',葡:'pt-BR',日:'ja',韩:'ko',意:'it',土:'tr',繁:'zh-TW'};
    const cues=[];
    for(const line of raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){
      const header=line.match(/^(\d+(?:\.\d+)?)\s*秒\s*[·•・|｜-]?\s*([男女])$/);
      if(header){
        cues.push({at:Number(header[1]),gender:header[2],versions:{}});
        continue;
      }
      const row=line.match(/^([英德法西葡日韩意土繁])(?:\s+|[：:]\s*)(.+)$/);
      if(!cues.length&&!row&&!/^[\d.]+\s*秒/.test(line))continue;
      const cue=cues.at(-1);
      if(!row||!cue||cue.versions[codes[row[1]]])throw Error('无法识别或语种重复：'+line.slice(0,40));
      cue.versions[codes[row[1]]]=row[2].trim();
    }
    if(!cues.length)throw Error('请粘贴 SRT 或含「2.8 秒 · 男」的对白对照文本');
    const languages=Object.keys(cues[0].versions);
    for(const cue of cues){
      if(!languages.length||languages.some(l=>!cue.versions[l])||Object.keys(cue.versions).length!==languages.length)
        throw Error(cue.at+' 秒的语种不完整，请检查各段');
    }
    return cues.sort((a,b)=>a.at-b.at);
  }

  function parseSubtitles(raw) {
    const seconds = stamp => {
      const [h,m,s] = stamp.replace(',', '.').split(':').map(Number);
      return h*3600+m*60+s;
    };
    const stamp = /\d+:[0-5]\d:[0-5]\d[,.]\d{1,3}/;
    const range = new RegExp('^('+stamp.source+')\\s*-->\\s*('+stamp.source+')(?:\\s+.*)?$');
    return raw.trim().replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/).map((block,i)=>{
      const lines = block.trim().split('\n');
      if (/^\d+$/.test(lines[0].trim())) lines.shift();
      const match = lines.shift()?.trim().match(range);
      const text = lines.join('\n').replace(/<\/?(?:i|b|u|font)(?:\s[^>]*)?>/gi,'').trim();
      if (!match || !text || text.includes('-->') || seconds(match[2])<=seconds(match[1]))
        throw Error('请检查第 '+(i+1)+' 段的起止时间、正文和段间空行');
      return {at:seconds(match[1]),speechEnd:seconds(match[2]),text};
    }).sort((a,b)=>a.at-b.at);
  }

  function importSubtitles(){
    const owner=messageTarget();
    if(!owner)return toast('请先选中背景片段');
    const list=messageList(owner);
    const clip=ProjectMedia.clip(owner);
    const plan=StoryPlayback.plan();
    const point=owner==='b'?plan.b:null;
    const offset=clip?.from??point?.start??0;
    const limit=clip?.to??point?.end??(state.videoName?(plan.cut?.at??plan.a.end)-plan.baseStart:3600);
    const dialog=document.createElement('dialog');
    dialog.style.width='min(520px,90vw)';
    dialog.innerHTML=`<div class="paneltitle"><h2>批量导入 SRT / 多语对白</h2><button data-close>取消</button></div>
      <p>选择 SRT、TXT、MD 或粘贴文本。时间从片段开头计算，识别角色名、男、女和用户标记。</p>
      <input type="file" accept=".srt,.txt,.md,text/plain">
      <textarea rows="6" style="width:100%;margin:12px 0" placeholder="粘贴 SRT 或多语对白，如 2.8 秒 · 男，下一行写 英 Hello"></textarea>
      <div class="row"><select aria-label="男女对应"><option value="normal">男 → 角色，女 → 用户</option><option value="reverse">男 → 用户，女 → 角色</option></select>
      <select aria-label="成片语言" hidden></select></div>
      <div class="row"><select aria-label="无标记台词"><option value="alternate">角色与用户交替</option><option value="char">全部为角色</option><option value="user">全部为用户</option></select>
      <select aria-label="导入方式"><option value="replace">替换当前片段全部 ${list.length} 个气泡</option><option value="append">保留并追加</option></select></div>
      <p role="status"></p><div data-preview style="max-height:180px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></div>
      <button class="primary wide" disabled>确认导入</button>`;
    document.body.append(dialog);
    const input=dialog.querySelector('input'), area=dialog.querySelector('textarea');
    const [genderRule,language,rule,mode]=dialog.querySelectorAll('select');
    const status=dialog.querySelector('p[role]'), previewList=dialog.querySelector('[data-preview]');
    const apply=dialog.querySelector('.primary');
    let messages=[];
    function inspect(){
      apply.disabled=true;
      previewList.textContent='';
      try{
        const parallel=!area.value.includes('-->');
        const cues=parallel?parseParallelDialogue(area.value):parseSubtitles(area.value);
        rule.hidden=parallel;
        language.hidden=!parallel;
        if(!parallel)language.replaceChildren();
        if(parallel){
          const selected=language.value||ScreenLocale.locale(state,'chat');
          language.replaceChildren();
          for(const [code,label] of ScreenLocale.languages){
            if(cues[0].versions[code])language.add(new Option(label,code,false,selected===code));
          }
        }
        if(cues.length+(mode.value==='append'?list.length:0)>200)throw Error('每段最多 200 个气泡，请分段导入');
        const roles=[...chatRoles(),{id:'user',name:'用户'},{id:'user',name:'user'},{id:'user',name:'我'},{id:'char',name:'角色'}];
        let next='char';
        messages=cues.map(({at,speechEnd,text,gender,versions})=>{
          if(versions){
            text=versions.en||Object.values(versions)[0];
            speechEnd=Math.min(at+1.5,limit-offset);
          }
          if(at+offset>=limit)throw Error('台词起点超出当前片段范围');
          if(speechEnd+offset>limit+.00001)throw Error('字幕超出当前片段范围，请调整时长或字幕时间');
          const prefix=!versions&&text.match(/^([^：:\n]+)[：:]\s*/);
          if(prefix&&/^[男女]$/.test(prefix[1]))gender=prefix[1];
          const speaker=gender?{id:(gender==='男')===(genderRule.value==='normal')?'char':'user'}:prefix&&roles.find(r=>r.name.toLowerCase()===prefix[1].trim().toLowerCase());
          if(speaker&&prefix)text=text.slice(prefix[0].length).trim();
          if(!text)throw Error('角色名后缺少台词');
          const message={type:'text',mode:'pop',history:false,delay:0,cps:14,text,at:at+offset,speechEnd:speechEnd+offset};
          setChatSpeaker(message,speaker?.id??(rule.value==='alternate'?next:rule.value));
          for(const [lang,value] of Object.entries(versions||{}))ScreenLocale.setCopy(message,'text',lang,value);
          next=message.role==='user'?'char':'user';
          return message;
        });
        status.textContent='识别到 '+messages.length+' 条台词'+(parallel?' · '+language.length+' 种语言，全部保留，可切换成片语言':'');
        previewList.textContent=messages.map(m=>(m.at-offset).toFixed(3)+' 秒  '+chatSpeakerName(m)+'  '+ScreenLocale.copy(m,'text',language.value)).join('\n');
        apply.disabled=false;
      }catch(error){status.textContent=error.message;}
    }
    area.oninput=language.onchange=genderRule.onchange=rule.onchange=mode.onchange=inspect;
    input.onchange=async ()=>{
      const file=input.files[0];
      if(!file)return;
      try{area.value=await file.text();inspect();}
      catch{apply.disabled=true;status.textContent='无法读取字幕文件';}
    };
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    apply.onclick=()=>{
      if(!editable()||messageList(owner)!==list)return toast('项目已变化，请重新导入');
      stop();
      record();
      preview=null;
      if(mode.value==='replace')list.length=0;
      list.push(...messages);
      if(!language.hidden)ScreenLocale.switchTo(state,'chat',language.value);
      if(owner==='a'&&!clip&&!state.videoName&&!BackgroundMedia.loaded&&Number.isFinite(state.story?.canvasDuration))
        state.story.canvasDuration=Math.max(state.story.canvasDuration,...messages.map(m=>m.speechEnd));
      focus=clip?{kind:'clip',id:owner}:point?{kind:'b'}:null;
      time=Math.min(time,total());
      dialog.close();
      refresh();
      editor();
      update();
      toast('已导入 '+messages.length+' 条台词，可撤销');
    };
    dialog.showModal();
  }

  dialogueList.addEventListener('click',event=>{
    if(editable()&&event.target.closest('[data-srt]'))importSubtitles();
    if(editable()&&event.target.closest('[data-add-dialogue]'))addDialogue();
  });

  function searchDialogue(onlyMissing=false){
    if(!editable()||state.module!=='chat')return;
    stop();
    const owner=state,lang=ScreenLocale.locale(state,'chat');
    const rows=messages(StoryPlayback.plan()).filter(r=>!mediaMessage(r.message)).sort((a,b)=>a.t-b.t);
    const dialog=document.createElement('dialog');
    dialog.id='dialogueSearch';
    dialog.setAttribute('aria-label','查找与替换台词');
    dialog.innerHTML=`<form method="dialog"><strong>查找与替换台词</strong><button>关闭</button></form>
      <p class="subtle"></p>
      <div class="ds-fields"><input type="search" placeholder="查找台词" aria-label="查找台词" autofocus>
      <select aria-label="筛选角色"><option value="">所有角色</option></select>
      <label><input type="checkbox" data-case> 区分大小写</label></div>
      <div class="ds-fields"><input type="text" aria-label="替换为" placeholder="替换为（留空删除匹配文字）">
      <label><input type="checkbox" data-missing> 仅看缺译</label></div>
      <div class="ds-summary"><label><input type="checkbox" data-all> 全选可替换项</label><span role="status"></span></div>
      <div class="ds-results"></div>
      <footer><span>点击时间定位气泡 · 批量修改可一步撤销</span><button class="primary" data-apply></button></footer>`;
    const get=s=>dialog.querySelector(s);
    const query=get('[type=search]'),target=get('[type=text]'),speaker=get('select'),missing=get('[data-missing]');
    const list=get('.ds-results'),all=get('[data-all]'),apply=get('[data-apply]');
    missing.checked=onlyMissing;
    const absent=r=>Boolean(r.message.text?.trim())&&!ScreenLocale.hasCopy(r.message,'text',lang);
    const role=r=>chatSpeakerName(r.message);
    for(const name of new Set(rows.map(role)))speaker.add(new Option(name,name));
    missing.parentElement.hidden=lang==='en';
    get('p').textContent=ScreenLocale.languages.find(([id])=>id===lang)[1]+' · 当前时间轴 · '+rows.length+' 条台词'+
      (lang==='en'?'':' · '+rows.filter(absent).length+' 条缺译，原文仅供定位');
    const excluded=new Set();
    let changes=[];
    function summary(){
      const n=changes.filter(c=>c.box.checked).length;
      all.disabled=!changes.length;
      all.checked=n>0&&n===changes.length;
      all.indeterminate=n>0&&n<changes.length;
      apply.disabled=!n;
      apply.textContent='替换选中 '+n+' 条';
    }
    function renderResults(){
      changes=[];
      list.replaceChildren();
      const needle=query.value;
      const pattern=new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),get('[data-case]').checked?'gu':'giu');
      let hits=0;
      for(const row of rows){
        if(speaker.value&&speaker.value!==role(row)||missing.checked&&!absent(row))continue;
        const text=chatCopy(row.message);
        const matches=needle?[...text.matchAll(pattern)]:[];
        if(needle&&!matches.length)continue;
        hits+=matches.length;
        const next=needle&&ScreenLocale.hasCopy(row.message,'text',lang)?text.replace(pattern,()=>target.value):text;
        const item=document.createElement('div');
        item.innerHTML='<input type="checkbox"><button type="button"></button><div><small></small><div></div></div>';
        const box=item.firstChild,locate=item.children[1],copy=item.lastChild;
        locate.textContent=row.event.history?'开场':ftime(row.t);
        locate.onclick=()=>{dialog.close();openDialogue(row);};
        copy.firstChild.textContent=role(row)+(absent(row)?' · 缺译':'');
        box.setAttribute('aria-label','选择 '+locate.textContent+' '+role(row));
        let pos=0;
        for(const match of matches){
          const mark=document.createElement('mark');
          mark.textContent=match[0];
          copy.lastChild.append(text.slice(pos,match.index),mark);
          pos=match.index+match[0].length;
        }
        copy.lastChild.append(text.slice(pos));
        box.disabled=next===text;
        if(!box.disabled){
          const preview=document.createElement('div');
          preview.textContent='→ '+(next||'（空白台词）');
          preview.className='ds-preview';
          copy.append(preview);
          box.checked=!excluded.has(row);
          box.onchange=()=>{if(box.checked)excluded.delete(row);else excluded.add(row);summary();};
          changes.push({row,text,next,box});
        }
        list.append(item);
      }
      get('[role=status]').textContent=list.childElementCount+' 条'+(needle?' · '+hits+' 处匹配':'');
      if(!list.childElementCount)list.textContent='没有符合条件的台词';
      summary();
    }
    for(const input of [query,target,speaker,missing,get('[data-case]')])input.oninput=renderResults;
    all.onchange=()=>{
      for(const {row,box} of changes){
        box.checked=all.checked;
        if(all.checked)excluded.delete(row);else excluded.add(row);
      }
      summary();
    };
    apply.onclick=()=>{
      const selected=changes.filter(c=>c.box.checked);
      if(!selected.length||!editable())return;
      if(state!==owner||ScreenLocale.locale(state,'chat')!==lang||selected.some(({row,text})=>
        messageList(row.kind)?.[row.index]!==row.message||chatCopy(row.message)!==text)){
        dialog.close();toast('台词已变化，请重新查找');return;
      }
      record();
      if(selected.some(c=>c.row.message.mode==='type'))pinSendTimes();
      for(const {row,next} of selected){
        ScreenLocale.setCopy(row.message,'text',lang,next);
        if(lang==='en')row.message.alignment='manual';
      }
      dialog.close();
      refresh();editor();update();
      toast('已替换 '+selected.length+' 条台词，可一步撤销');
    };
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    renderResults();
    dialog.showModal();
  }

  function openDialogue(row) {
    selectMessage(row);
    Workspace.returnPreview();
    const span = messageSpans.find(item => item.kind === row.kind && item.index === row.index);
    if (span) seekTo(span.start + Math.min(.12, (span.end - span.start) / 2));
    else if (row.t !== null) seekTo(row.t);
    refresh();
    Workspace.show('properties');
    render();
    $('#clipPanel [data-single-text]')?.focus({preventScroll:true});
  }

  dialogueList.onclick = event => {
    const button = event.target.closest('button');
    if (!button || !editable()) return;
    if(button.hasAttribute('data-find-missing')){searchDialogue(true);return;}
    if(button.hasAttribute('data-search-dialogue')){searchDialogue();return;}
    if (button.hasAttribute('data-all-dialogue')) {
      focus = null;
      refresh();
      render();
      return;
    }
    if(button.hasAttribute('data-all-direct')){setAllDirect();return;}
    const row = dialogueRows[Number(button.dataset.dialogueRow)];
    if (row) openDialogue(row);
  };

  function bubbleSpans(plan, duration, options, markers) {
    const markerByMessage=new Map(markers.map(marker=>[marker.message,marker]));
    const lastByMessage=new Map(), spans=[], typing=[], metrics=new Map();
    const blockers=options.interaction===false?[]:StoryPlayback.overlays(duration).filter(segment=>!segment.pause.plainText&&!segment.pause.design?.showChat);
    const sections=StoryPlayback.active()?plan.segments:[{start:0,end:duration}];
    // Intro geometry is not used for bubble tracks. Keep this one options
    // object for all animation samples instead of wrapping intro copy each time.
    const layoutOptions={...options,bubbles:true,intro:false};
    for(const section of sections){
      if(section.kind==='pause'||section.kind==='gap')continue;
      const {messages,events,shift}=chatContent(plan,section.kind?section:null);
      if(!messages.length)continue;
      const cuts=new Set([section.start,section.end]);
      const add=value=>{if(value>section.start&&value<section.end)cuts.add(value);};
      const animation=(start,end)=>{
        add(start);add(end);
        const low=Math.max(start,section.start),high=Math.min(end,section.end);
        for(let at=low+1/30;at<high;at+=1/30)add(at);
      };
      for(const {start,end} of blockers){add(start);add(end);}
      for(const [index,event] of events.entries()){
        const message=messages[index],start=event.start-shift,end=event.end-shift;
        if(Number.isFinite(message.bubbleEnd))add(message.bubbleEnd-shift);
        if(event.history)continue;
        animation(end,end+entryDuration());
        if(options.input&&start<end){
          animation(start,Math.min(start+.22,end));
          animation(end,end+.28);
        }
        const marker=markerByMessage.get(message);
        if(marker&&event.typingNeeded&&end>=section.start&&end<=section.end&&Math.abs(marker.t-end)<.001){
          typing.push({...marker,start:event.typingConflict?event.typingMin-shift:start,end,needed:event.typingNeeded,
            min:event.typingMin-shift,conflict:event.typingConflict});
        }
      }
      const points=[...cuts].sort((a,b)=>a-b);
      for(let i=1;i<points.length;i++){
        const start=points[i-1],end=points[i],at=(start+end)/2;
        if(end-start<1e-8||blockers.some(range=>at>=range.start&&at<range.end))continue;
        const layout=chatLayout(ctx,at+shift,layoutOptions,messages,events,metrics);
        for(const row of layout.items){
          if(row.alpha<=0||row.y-row.head>=layout.bottom||row.y+row.h<=layout.top)continue;
          const marker=markerByMessage.get(row.m);
          if(!marker)continue;
          const last=lastByMessage.get(row.m);
          if(last&&Math.abs(last.end-start)<1e-7&&Math.abs(last.shift-shift)<1e-7){
            last.end=end;
            last.limit=section.end+shift;
          }else{
            const span={...marker,start,end,shift,limit:section.end+shift};
            lastByMessage.set(row.m,span);
            spans.push(span);
          }
        }
      }
    }
    const rowEnds=[];
    const firstByMessage=new Set();
    for(const span of spans){
      let row=rowEnds.findIndex(end=>end<=span.start+1e-7);
      if(row===-1)row=rowEnds.length;
      rowEnds[row]=span.end;
      span.row=row;
      span.first=!firstByMessage.has(span.message);
      span.last=lastByMessage.get(span.message)===span;
      firstByMessage.add(span.message);
    }
    return {spans, typing, rows:rowEnds.length};
  }

  const messageRowHeight = () => largeEditor.matches ? 32 : 26;
  function bubbleBlock(span, i) {
    const {kind,index,message,start,end,row,first,last}=span;
    const selected=focus?.kind==='message'&&focus.owner===kind&&focus.index===index;
    const data=`data-kind="${kind}" data-index="${index}" data-span="${i}"`;
    const width=(end-start)*px;
    const name=localizedText(message);
    const edge=(op,label,side)=>`<button class="story-edge ${side}" data-story-op="${op}" ${data} title="${label}" aria-label="${label}">⋮</button>`;
    return `<div class="story-bubble${selected?' is-selected':''}${width<26?' is-narrow':''}" style="left:${start*px}px;width:${width}px;top:${4+row*messageRowHeight()}px">
      <button class="story-bubble-body" data-story-op="message" ${data} aria-pressed="${selected}" title="${esc(name)} · ${seconds(start)} – ${seconds(end)}">${esc(name)}</button>
      ${first?edge('message-start','裁剪气泡起点','left'):''}${last?edge('message-end','裁剪气泡终点','right'):''}</div>`;
  }

  function typingBlock(span, i) {
    const {kind,index,start,end,min,needed,conflict,message}=span;
    const selected=focus?.kind==='message'&&focus.owner===kind&&focus.index===index;
    const label=conflict?'打字时间不足':'逐字输入';
    const status=conflict?'可用 '+seconds(end-min)+' / 需要 '+seconds(needed):
      seconds(start)+' – '+seconds(end)+' · '+seconds(end-start);
    const title=label+' · '+status+' · '+message.text;
    const data=`data-kind="${kind}" data-index="${index}" data-typing="${i}"`;
    const adjustable=end-min>=Math.max(.01,[...message.text].length/80)-1e-7;
    return `<div class="story-bubble story-typing${conflict?' is-conflict':''}${selected?' is-selected':''}"
        style="left:${start*px}px;width:${Math.max(conflict?14:1,(end-start)*px)}px;top:4px">
      <button class="story-bubble-body" data-story-op="typing-select" ${data} aria-pressed="${selected}" title="${esc(title)}">${label} ${conflict?'':seconds(end-start)}</button>
      <span class="story-send-mark" style="left:${(end-start)*px}px" aria-hidden="true"></span>
      ${adjustable?`<button class="story-edge left" data-story-op="typing-start" ${data} title="调整打字时长" aria-label="调整打字时长">⋮</button>`:''}</div>`;
  }

  function renderTypingStatus() {
    const status=$('#clipPanel [data-typing-status]');
    if(!status)return;
    const span=typingSpans.find(item=>item.kind===focus?.owner&&item.index===focus?.index);
    status.hidden=!span;
    if(!span)return;
    status.classList.toggle('is-conflict',span.conflict);
    status.textContent=span.conflict?'打字时间不足。可用 '+seconds(span.end-span.min)+'，需要 '+seconds(span.needed)+'。将按原时间直接弹出。'
      :'打字 '+seconds(span.start)+' – '+seconds(span.end)+' · 持续 '+seconds(span.end-span.start);
  }

  function render({duringDrag=false} = {}) {
    const chat = state.module === 'chat';
    $('#storyTimeline').hidden = !chat;
    $('#tracks').hidden = chat;
    if (!chat) return;
    const plan = StoryPlayback.plan();
    const duration = total();
    if(document.activeElement!==$('#storyHold'))$('#storyHold').value=state.endHold??(StoryPlayback.active()?0:state.hold||0);
    const scale = drag?.scale ?? baseScale*zoom;
    axisEnd = Math.max(axisEnd,duration+3,time+1,((viewport.clientWidth || 400)+96)/scale);
    const { width, ticks } = ruler(axisEnd);
    const active = getPause(focus?.id);
    const lane = active && (focus.expand || active.design) ? pauseSegment(active.id) : null;
    const cue = lane ? StoryModel.cues(active) : null;
    const values=exportView?opts():compositionOpts();
    const entries=messages(plan);
    const {spans,typing,rows}=bubbleSpans(plan,duration,values,entries);
    messageSpans=spans;
    typingSpans=typing;
    for(const span of spans)if(typing.length)span.row++;
    if(!duringDrag){
      renderDialogue(entries);
      Workspace.updateInspector();
      renderTypingStatus();
    }
    track.closest('.story-grid').style.setProperty('--message-height',Math.max(38,(rows+(typing.length?1:0))*messageRowHeight()+8)+'px');
    const markers = cue ? [['prompt','文案'], ...(active.mode !== 'text' ? [['options','选项']] : []),
      ...(active.mode === 'choose' ? [['click','点击']] : []), ...(active.mode === 'choose' && active.result !== 'none' ? [['result','结果']] : [])] : [];
    track.style.width = width + 'px';
    const overlays = StoryPlayback.overlays(duration);
    track.innerHTML = `<div class="story-ruler" data-story-ruler aria-label="时间标尺">${ticks}</div>
      <div class="story-lane story-interactions" data-hidden="${values.interaction===false}">${plan.segments.map((s,i) => s.pause ? block(s,i,plan) : '').join('')}${overlays.filter(item=>!item.pause.plainText).map(overlayBlock).join('')}</div>
      <div class="story-lane story-text" data-hidden="${values.text===false}">${overlays.filter(item=>item.pause.plainText).map(overlayBlock).join('')}</div>
      <div class="story-lane story-messages" data-hidden="${values.bubbles===false}">${typing.map(typingBlock).join('')}${spans.map(bubbleBlock).join('')}</div>
      <div class="story-lane story-materials" data-hidden="${values.background===false}">${plan.segments.map((s,i) => s.pause || s.kind==='gap' ? '' : block(s,i,plan)).join('')}</div>
      ${lane ? `<div class="story-lane story-cues">${markers.map(([key, label]) => `<button class="story-message" data-story-op="cue" data-id="${active.id}" data-key="${key}" style="left:${(lane.start + cue[key]) * px}px">${label}</button>`).join('')}</div>` : ''}
      ${endHold()? `<div class="story-end-hold" style="left:${contentDuration()*px}px;width:${endHold()*px}px" title="结尾停留 ${endHold()} 秒"></div>`:''}
      <button type="button" class="story-hold-handle" style="left:${duration*px}px" title="拖动调整结尾停留" aria-label="调整结尾停留"></button>
      <div class="story-export-end" style="left:${duration*px}px" aria-hidden="true"></div>
      <div id="storyPlayhead" aria-hidden="true"></div>`;
    playheadLine=track.lastElementChild;
    $('#mainTrackMagnet').checked=ProjectMedia.magnetic();
    bar.querySelector('[data-story-command="delete-message"]').disabled=focus?.kind!=='message';
    window.frameHistory?.syncButtons();
    $('#storyCueLabel').hidden = !lane;
    playhead();
  }

  function playhead() {
    interactionPlaying();
    if(playheadLine)playheadLine.style.transform='translateX('+(time*px)+'px)';
  }

  function seekTo(t) {
    preview = null;
    stop();
    time = clamp(t, 0, Math.max(axisEnd,total()));
    sync();
  }

  function selectBlock(kind, id, at) {
    focus = { kind, id: id || undefined, expand: focus?.id === id && !!focus.expand };
    if (Number.isFinite(at)) seekTo(at);
    refresh();
    Workspace.returnPreview();
    Workspace.show('properties');
    render();
  }

  function newPause() {
    return { id:'pause-'+Date.now()+'-'+ ++nextId, duration:3.5, mode:'choose', after:'a',
      design:InteractionDesign.defaults(), result:'none', selected:0, prompt:'What would you choose?',
      options:['Tell him the truth.','Keep it a secret.'], feedback:'', shade:.45, cue:{} };
  }

  function addPause(pause, before = snapshot()) {
    if (ProjectMedia.active()) return addSequencePause(pause,before);
    const plan = StoryPlayback.plan();
    const here = StoryModel.at(plan, time);
    if (here.kind === 'b') { toast('请在视频 A 上定位定格起点'); return false; }
    if (here.kind === 'pause') { selectBlock('pause', here.pause.id); return false; }
    const at = clamp(round(here.source), plan.a.start, plan.a.end);
    const existing = state.story?.pauses.find(p => Math.abs(p.at - at) < .05);
    if (existing) { selectBlock('pause', existing.id); return false; }
    if ((state.story?.pauses.length || 0) >= 30) { toast('最多添加 30 个定格互动'); return false; }
    record(before);
    ensure().pauses.push({ ...pause, at });
    const segment = pauseSegment(pause.id);
    selectBlock('pause', pause.id, segment ? segment.start + .85 : time);
    update();
    return true;
  }

  function insertOverlay(plainText = false) {
    if (!editable() || state.module !== 'chat') return;
    const overlays = ensure().overlays ??= [];
    if (overlays.length >= 30) { toast('最多添加 30 个文字或覆盖互动'); return; }
    const item = newPause();
    if (plainText) Object.assign(item, { plainText:true, mode:'text', result:'none', prompt:'输入文字', shade:0 });
    if (!plainText) item.plainText = false;
    const duration = total();
    const minimum = StoryModel.minimum(item);
    if (!ProjectMedia.active() && duration < minimum) { toast('请先添加足够长的片段'); return; }
    item.at = ProjectMedia.active()?Math.max(0,round(time)):clamp(round(time),0,Math.max(0,duration-minimum));
    if(!ProjectMedia.active())item.duration = Math.min(item.duration,duration-item.at);
    record();
    overlays.push(item);
    selectBlock('pause', item.id, item.at + Math.min(.85,item.duration/2));
    update();
  }

  function removePause(id) {
    if (getOverlay(id)) state.story.overlays = state.story.overlays.filter(item => item.id !== id);
    else if (ProjectMedia.active()) state.sequence = ProjectMedia.clips().filter(item => item.id !== id);
    else state.story.pauses = state.story.pauses.filter(item => item.id !== id);
  }

  function changeBackground(p, behavior) {
    const overlay = getOverlay(p.id);
    if ((behavior === 'play') === !!overlay) return;
    const current = pauseSegment(p.id);
    if (!current) return;
    const before = snapshot();
    if (overlay) {
      // Remove the overlay before reusing its ID in the freeze sequence.
      removePause(p.id);
      stop();
      time = p.at;
      const { plainText, mute, ...freeze } = p;
      if (!addPause(freeze,before)) {
        Object.assign(state,before);
        selectBlock('pause',p.id,current.start);
      }
      return;
    }
    if (p.after !== 'a') {
      toast('请先将结束方式设为继续，再切换为覆盖互动');
      refresh();
      return;
    }
    removePause(p.id);
    if(ProjectMedia.active()&&!ProjectMedia.magnetic()){
      const span=current.end-current.start;
      for(const item of ProjectMedia.clips())if(item.at>=current.end-1e-7)item.at=Math.max(current.start,item.at-span);
    }
    if (total() < StoryModel.minimum(p)) { Object.assign(state,before); refresh(); return; }
    record(before);
    const at = Math.min(current.start,Math.max(0,total()-StoryModel.minimum(p)));
    (ensure().overlays ??= []).push({ ...p, at, plainText:false, mute:false });
    selectBlock('pause',p.id,at+.65);
    update();
  }

  function baseValue(button, plan) {
    const op = button.dataset.storyOp;
    const p = getPause(button.dataset.id);
    if(op==='slide-pause')return plan.segments.find(segment=>segment.id===button.dataset.id).source;
    if(op.startsWith('clip-'))return ProjectMedia.clip(button.dataset.id)[op==='clip-start'?'from':'to'];
    if (op === 'a-start' || op === 'a-end' || op === 'a-canvas-end') return plan.a[op.endsWith('start') ? 'start' : 'end'];
    if (op === 'b-start' || op === 'b-end') return plan.b[op.endsWith('start') ? 'start' : 'end'];
    if (op === 'move' || op === 'overlay-move') return p.at;
    if (op === 'duration') return p.duration;
    if (op === 'cue') return StoryModel.cues(p)[button.dataset.key];
  }

  function selectMessage(edit) {
    focus={kind:'message',owner:edit.kind,index:edit.index,message:messageList(edit.kind)[edit.index]};
  }

  function editMessageTime(edit, delta) {
    const {op,kind,index,span,messageTimes,plan,value}=edit;
    const list=messageList(kind);
    const clip=ProjectMedia.active()?ProjectMedia.clip(kind):null;
    const min=clip?.from??(kind==='b'?plan.b.start:StoryPlayback.active()?Math.max(0,plan.a.start-plan.baseStart):0);
    const max=clip?.to??(kind==='b'?plan.b.end:StoryPlayback.active()?(plan.cut?.at??plan.a.end)-plan.baseStart:total());
    const message=list[index], original=messageTimes.find(item=>item.index===index);
    const earliest=original.history?min:original.value;
    const newEdge=round(value+delta);
    let boundary;
    if(op==='message-end'){
      boundary=clamp(newEdge,Math.min(span.limit,earliest+.01),span.limit);
      message.bubbleEnd=boundary;
    }else{
      if(kind==='a'&&!clip){
        // Freeze implicit delays before editing a single time so later messages stay put.
        for(const item of messageTimes)if(!item.history&&!Number.isFinite(list[item.index].at))list[item.index].at=item.value;
      }
      const moving=op==='message'&&edit.group?messageTimes.filter(item=>!item.history&&item.value>=min&&item.value<max):[original];
      if(!moving.length)return span.start;
      const latest=op==='message-start'?Math.min(max,original.bubbleEnd??(span.end+span.shift)) : max;
      const change=clamp(newEdge-value,min-moving[0].value,Math.max(min-moving[0].value,latest-.01-moving.at(-1).value));
      for(const item of moving){
        const target=list[item.index];
        target.at=item.value+change;
        target.history=false;
        target.alignment='manual';
        if(op==='message'&&Number.isFinite(item.bubbleEnd))target.bubbleEnd=item.bubbleEnd+change;
      }
      boundary=message.at??earliest;
    }
    if(op==='message-end')return boundary-span.shift;
    if(clip)return (plan.segments.find(segment=>segment.id===kind)?.start??0)+boundary-clip.from;
    return StoryPlayback.active()?StoryModel.toTimeline(plan,kind,boundary+(kind==='a'?plan.baseStart:0))??span.start:boundary;
  }

  function changePosition(edit, dx) {
    const { op, id, key, value, plan } = edit;
    const p = getPause(id);
    const bounded = v => {
      if(!snap||edit.free)return round(v);
      const targets=op==='move'?[plan.a.start,plan.a.end,...plan.segments.filter(segment=>segment.pause?.id!==id&&segment.kind==='pause').map(segment=>segment.source)]:
        op==='slide-pause'?edit.messageTimes.map(item=>item.value):op==='overlay-move'?plan.segments.map(item=>item.start):[];
      const target=targets.find(value=>Math.abs(v-value)*px<=7);
      return target??round(v);
    };
    const n = bounded(value + dx);
    let guide = null;
    const visiblePauses = plan.segments.filter(s => s.kind === 'pause');
    if(op==='slide-pause'){
      const index=ProjectMedia.clips().findIndex(item=>item.id===id);
      const left=ProjectMedia.clips()[index-1],right=ProjectMedia.clips()[index+1];
      const at=clamp(n,left.from+.1,right.to-.1);
      const combined=[...left.messages,...right.messages].sort((a,b)=>a.at-b.at);
      left.to=right.from=at;
      left.messages=combined.filter(message=>message.history||message.at<at);
      right.messages=combined.filter(message=>!message.history&&message.at>=at);
      preview={kind:'clip',assetId:left.assetId,source:at};
      time=StoryPlayback.plan().segments.find(segment=>segment.id===id).start;
    }else if(op.startsWith('clip-')){
      const clip=ProjectMedia.clip(id);
      const first=op==='clip-start';
      const anchored=edit.segment;
      const independent=!ProjectMedia.magnetic();
      if(first){
        const min=independent?Math.max(0,value+edit.left-anchored.start):0;
        clip.from=clamp(n,min,clip.to-.1);
        if(independent)clip.at=anchored.start+clip.from-value;
      }else{
        const available=ProjectMedia.find(clip.assetId)?.type==='image' ? 3600 : Math.max(ProjectMedia.find(clip.assetId)?.length||0,clip.to);
        const right=independent?Math.min(available,clip.from+edit.right-anchored.start):available;
        clip.to=clamp(n,clip.from+.1,right);
      }
      const segment=StoryPlayback.plan().segments.find(segment=>segment.id===id);
      guide={ at:first?segment.start:segment.end, source:first?clip.from:clip.to };
      preview={kind:'clip',assetId:clip.assetId,source:first?clip.from:Math.max(clip.from,clip.to-.001)};
    }else if(edit.typing){
      const span=edit.span;
      const minimum=Math.max(.01,[...span.message.text].length/80);
      const start=clamp(n,span.min,Math.max(span.min,span.end-minimum));
      pinSendTimes();
      span.message.typingDuration=span.end-start;
      time=start;
    }else if(edit.span){
      const at=editMessageTime(edit,dx);
      time=at;
    }else if (op === 'move') {
      const i = visiblePauses.findIndex(s => s.pause.id === id);
      const low = visiblePauses[i - 1]?.source;
      const high = plan.a.end;
      const nextPause = state.story.pauses.filter(other=>other.id!==id&&other.at>value).sort((a,b)=>a.at-b.at)[0];
      const next = clamp(n, low == null ? plan.a.start : low + .05, nextPause ? Math.min(high,nextPause.at-.05) : high);
      p.at = next;
      preview = { kind: 'a', source: next };
      const segment = pauseSegment(id);
      if (segment) time = segment.start;
    } else if (op === 'duration' || op === 'cue') {
      if (op === 'duration') {
        const maximum=getOverlay(id)
          ? (ProjectMedia.active()?60:Math.min(60,total()-p.at))
          : (ProjectMedia.magnetic()?60:Math.min(60,edit.right-(edit.segment?.start??0)));
        p.duration=clamp(n,StoryModel.minimum(p),Math.max(StoryModel.minimum(p),maximum));
      }
      else {
        p.cue[key] = n;
        p.cue[key] = StoryModel.cues(p)[key];
      }
      const segment = pauseSegment(id);
      if (segment) time = segment.start + (op === 'duration' ? p.duration - .35 : StoryModel.cues(p)[key] + .22);
    } else if (op === 'a-canvas-end') {
      // A media-free canvas has no source to trim or stretch. This sets its
      // base length; messages and overlays keep their original timestamps.
      ensure().canvasDuration = clamp(n, Math.max(.1, (visiblePauses.at(-1)?.source ?? 0) + .1), 3600);
      time = Math.min(time, total());
    } else if (op.startsWith('a-')) {
      const a = ensure().a ??= { ...plan.a };
      if (op === 'a-start') a.start = clamp(n, 0, Math.min(a.end - .1, visiblePauses[0]?.source ?? a.end));
      else a.end = clamp(n, Math.max(a.start + .1, visiblePauses.at(-1)?.source ?? a.start), BackgroundMedia.length);
      preview = { kind: 'a', source: op === 'a-start' ? a.start : a.end };
      time = op === 'a-start' ? 0 : total();
    } else if (op.startsWith('b-')) {
      const b = state.story.b;
      if (op === 'b-start') b.start = clamp(n, 0, b.end - .1);
      else b.end = clamp(n, b.start + .1, b.length);
      preview = { kind: 'b', source: op === 'b-start' ? b.start : b.end };
      time = op === 'b-start' ? StoryPlayback.plan().segments.at(-1).start : total();
    }
    render({duringDrag:Boolean(drag)});
    if(drag?.moved){
      const at=guide?.at??time;
      const label=guide?'素材 '+seconds(guide.source):seconds(at);
      track.insertAdjacentHTML('beforeend','<div class="story-guide" style="left:'+at*px+'px"><small>'+label+'</small></div>');
    }
    sync();
  }

  function prepare(button) {
    const plan = StoryPlayback.plan();
    const { storyOp: op, id, key, kind, index } = button.dataset;
    const typing=button.dataset.typing!==undefined;
    const span=typing?typingSpans[+button.dataset.typing]:messageSpans[+button.dataset.span];
    const legacyTiming=span&&!ProjectMedia.active()&&kind==='a'?schedule():null;
    const messageTimes=span&&!typing?messageList(kind).map((message,i)=>{
      const scheduled=legacyTiming?.[i];
      const history=scheduled?.history??message.history;
      const value=history?(ProjectMedia.clip(kind)?.from??Math.max(0,plan.a.start-plan.baseStart)):scheduled?.end??message.at;
      return {index:i,value,history,bubbleEnd:message.bubbleEnd};
    }).sort((a,b)=>a.value-b.value||a.index-b.index):op==='slide-pause'?ProjectMedia.clips().flatMap(clip=>clip.messages||[])
      .filter(message=>!message.history).map(message=>({value:message.at})):[];
    const value=typing?span.start:span?(op==='message-end'?span.end+span.shift:messageTimes.find(item=>item.index===+index).value):baseValue(button,plan);
    const items=ProjectMedia.placed();
    const location=items.findIndex(({item})=>item.id===id);
    const segment=items[location];
    return { op, id, key, kind, index:+index, plan, value, span, typing, messageTimes, group,
      segment,left:items[location-1]?.end??0,right:items[location+1]?.start??Infinity };

  }

  function extendAxis(at) {
    if(at<axisEnd-1)return false;
    axisEnd=Math.max(axisEnd+8,at+8);
    return true;
  }

  function edgeScroll(clientX) {
    const rect=viewport.getBoundingClientRect();
    const right=rect.right-clientX;
    const left=clientX-rect.left;
    if(right<28){
      const at=(clientX-track.getBoundingClientRect().left)/px;
      if(extendAxis(at))render();
      viewport.scrollLeft+=Math.min(20,(28-right)*.35);
    }else if(left<24){
      viewport.scrollLeft-=Math.min(20,(24-left)*.35);
    }
  }

  function movePointer(clientX) {
    const at=(clientX-track.getBoundingClientRect().left)/px;
    if(extendAxis(at))render();
    if(drag.ruler){seekTo(at);return;}
    if(drag.op==='typing-select')return;
    const delta=at-drag.origin;
    if(!drag.moved&&Math.abs(delta*drag.scale)<3)return;
    drag.moved=true;
    changePosition(drag,delta);
  }

  function scrollWhileDragging() {
    if(!drag)return;
    const before=viewport.scrollLeft;
    edgeScroll(drag.clientX);
    if(drag.pending||before!==viewport.scrollLeft){
      drag.pending=false;
      movePointer(drag.clientX);
    }
    edgeFrame=requestAnimationFrame(scrollWhileDragging);
  }

  track.addEventListener('pointerdown', event => {
    if (!editable() || event.button !== 0) return;
    Workspace.returnPreview();
    const button=event.target.closest('[data-story-op]');
    const isRuler=event.target.closest('[data-story-ruler]') || event.target.matches('.story-lane');
    if (!button && !isRuler) return;
    const origin=(event.clientX-track.getBoundingClientRect().left)/px;
    const pointer={pointer:event.pointerId,origin,scale:px,clientX:event.clientX};
    if (isRuler) {
      focus=null;
      drag={...pointer,ruler:true};
      refresh();
      render();
      seekTo(origin);
    } else {
      const edit=prepare(button);
      drag={...edit,...pointer,before:snapshot(),button,moved:false,free:event.altKey};
      if(edit.span)selectMessage(edit);
      else if(edit.id)focus={kind:edit.op.startsWith('clip-')?'clip':'pause',id:edit.id,expand:focus?.id===edit.id&&!!focus.expand};
      else if(edit.op.startsWith('b-'))focus={kind:'b'};
      else if(edit.op.startsWith('a-'))focus={kind:'a'};
      stop();
    }
    track.setPointerCapture(event.pointerId);
    edgeFrame=requestAnimationFrame(scrollWhileDragging);
  });

  track.addEventListener('pointermove',event=>{
    if(drag?.pointer!==event.pointerId)return;
    drag.clientX=event.clientX;
    drag.pending=true;
  });

  function finish(event, commit) {
    if (drag?.pointer !== event.pointerId) return;
    const edit = drag;
    cancelAnimationFrame(edgeFrame);
    if(commit&&edit.pending)movePointer(edit.clientX);
    drag = null;
    if (edit.ruler) return;
    if (edit.moved) {
      preview=null;
      if (commit) record(edit.before);
      else { Object.assign(state, edit.before); preview = null; if(edit.span)focus=null; }
    } else if (commit) {
      const { button } = edit;
      if(edit.span){
        const {start,end}=edit.span;
        const pad=Math.min(.015,(end-start)/2);
        seekTo(clamp(edit.origin,start+pad,end-pad));
        Workspace.show('properties');
      } else if (edit.op === 'cue') {
        const segment = pauseSegment(edit.id);
        if (segment) seekTo(segment.start + edit.value + .25);
      } else if (button.dataset.storyKind === 'pause') {
        seekTo(+button.dataset.start + Math.min(.85, (getPause(edit.id)?.duration ?? 2)/2));
        Workspace.show('properties');
      }
    }
    refresh();
    update();
  }

  track.addEventListener('pointerup', event => finish(event, true));
  track.addEventListener('pointercancel', event => finish(event, false));
  track.addEventListener('lostpointercapture', event => finish(event, false));
  track.addEventListener('click', event => {
    const button = event.target.closest('[data-story-kind]');
    if (button && !button.dataset.storyOp && editable()) selectBlock(button.dataset.storyKind, button.dataset.id||null, +button.dataset.start+(button.dataset.storyKind==='pause'?.85:0));
  });
  track.addEventListener('keydown', event => {
    const button = event.target.closest('[data-story-op]');
    if (!button || !editable()) return;
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) {
      if (event.key === 'Enter' && (button.dataset.span!==undefined||button.dataset.typing!==undefined)){
        event.preventDefault();
        const edit=prepare(button);
        selectMessage(edit);
        seekTo((edit.span.start+edit.span.end)/2);
        Workspace.show('properties');
        refresh();
        render();
      }
      if (event.key === 'Enter' && button.dataset.storyKind === 'pause') selectBlock('pause', button.dataset.id, +button.dataset.start + .85);
      return;
    }
    if(button.dataset.storyOp==='typing-select')return;
    event.preventDefault();
    const edit = prepare(button);
    record();
    if(edit.span){selectMessage(edit);Workspace.show('properties');}
    stop();
    changePosition(edit, event.key === 'ArrowLeft' ? -.1 : .1);
    preview = null;
    refresh();
    update();
    [...track.querySelectorAll('[data-story-op]')].find(next => ['storyOp','id','key','kind','index'].every(k => next.dataset[k] === button.dataset[k]))?.focus();
  });

  function command(name) {
    if (!editable()) return;
    preview = null;
    if(name==='fit'){
      zoom=1;
      $('#storyZoom').value=1;
      baseScale=(viewport.clientWidth || 400)/Math.max(1,total()+.5);
      axisEnd=0;
      viewport.scrollLeft=0;
      render();
    }
    if (name === 'recognize') recognizeDialog();
    if (name === 'add-message') { addDialogue(true); return; }
    if (name === 'add-attachment') { addAttachmentDialog(); return; }
    if (name === 'delete-clip') deleteClip();
    if (name === 'delete-message'&&focus?.kind==='message') removeMessage(focus.owner,focus.index);
    if(name==='result-preview'){
      const segment=pauseSegment(focus?.id);
      if(segment)seekTo(segment.start+Math.min(segment.pause.duration-.25,StoryModel.cues(segment.pause).result+.28));
    }
    if (name === 'undo') ProjectHistory.step(-1);
    if (name === 'redo') ProjectHistory.step(1);
    if (name === 'close') { focus = null; refresh(); render(); }
    if (name === 'expand' && focus) { focus.expand = !focus.expand; refresh(); render(); }
    if (name === 'delete' && focus?.id) {
      record();
      removePause(focus.id);
      focus = null;
      refresh();
      update();
    }
    if (name === 'b-message') {
      const here = StoryPlayback.position(time);
      if (here.kind !== 'b') { toast('请先将播放头移到视频 B'); return; }
      if (ensure().bMessages.length >= 200) { toast('视频 B 最多 200 条消息'); return; }
      record();
      const index = state.story.bMessages.push({ text:'请输入对白', at:round(here.source), role:'char', mode:'pop', type:'text' }) - 1;
      selectMessage({kind:'b',index});
      refresh();
      update();
      $('#clipPanel [data-single-text]')?.select();
    }
  }
  for (const root of [bar, inspector]) root.addEventListener('click', event => {
    const button = event.target.closest('[data-story-command]');
    if (button) command(button.dataset.storyCommand);
  });
  $('#storyMessageGroup').onclick = event => {
    group = !group;
    event.currentTarget.setAttribute('aria-pressed', group);
    event.currentTarget.textContent = group ? '整组' : '消息';
    $('#timelineHint').textContent = group ? '拖动任一消息，整组同移' : '拖动边缘裁剪 · 拖动消息调时';
  };
  $('#storyZoom').oninput=event=>{
    const rect=viewport.getBoundingClientRect();
    const oldLeft=viewport.scrollLeft;
    const point=time*px-oldLeft;
    const anchored=point>=0&&point<=rect.width;
    const leftTime=oldLeft/px;
    zoom=+event.target.value;
    render();
    viewport.scrollLeft=anchored?Math.max(0,time*px-point):leftTime*px;
  };
  viewport.addEventListener('scroll',()=>{
    if(viewport.scrollLeft>0&&viewport.scrollLeft+viewport.clientWidth>=track.clientWidth-6){
      axisEnd+=8;
      render();
    }
  });
  $('#mainTrackMagnet').onchange=event=>{
    if(!editable()){event.target.checked=ProjectMedia.magnetic();return;}
    const before=snapshot();
    stop();
    if(!ProjectMedia.active()&&state.videoName)ProjectMedia.adopt(StoryPlayback.plan());
    ProjectMedia.preservePositions();
    state.mainTrackMagnet=event.target.checked;
    ProjectMedia.preservePositions();
    record(before);
    refresh();
    editor();
    update();
  };
  $('#storySnap').onchange = event => { snap = event.target.checked; };
  let interactionOptionDrag=null;
  inspector.addEventListener('dragstart',event=>{const handle=event.target.closest('[data-ix-drag]');if(!handle||!editable())return;interactionOptionDrag=+handle.dataset.ixDrag;event.dataTransfer.setData('text/plain','interaction-option');event.dataTransfer.effectAllowed='move';});
  inspector.addEventListener('dragover',event=>{if(interactionOptionDrag!==null&&event.target.closest('.ix-option'))event.preventDefault();});
  inspector.addEventListener('drop',event=>{
    if(interactionOptionDrag===null||!editable())return;const node=event.target.closest('.ix-option'),p=getPause(focus?.id);if(!node||!p)return;
    event.preventDefault();const to=+node.querySelector('[data-ix-option]').dataset.ixOption,from=interactionOptionDrag;interactionOptionDrag=null;if(to===from)return;
    record();const selected=p.options.map((text,index)=>({text,selected:index===p.selected}));const [moved]=selected.splice(from,1);selected.splice(to,0,moved);p.options=selected.map(x=>x.text);p.selected=selected.findIndex(x=>x.selected);refresh();update();
  });
  inspector.addEventListener('dragend',()=>{interactionOptionDrag=null;});
  inspector.addEventListener('click',async event=>{
    const target=event.target.closest('[data-ix-tab],[data-ix-set],[data-ix-action]');
    const p=getPause(focus?.id);if(!target||!p||!editable())return;
    if(target.dataset.ixTab){interactionTab=target.dataset.ixTab;panel();$('.inspector-content').scrollTop=0;return;}
    const action=target.dataset.ixAction;
    if(action==='sound'){const d=InteractionDesign.settings(p);InteractionDesign.audition(d[target.dataset.sound],d.volume/100);return;}
    const seg=pauseSegment(p.id);if(!seg)return;
    if(action==='save-wav'){
      const blob=new Blob([InteractionDesign.wav(seg.start,seg.end)],{type:'audio/wav'});
      await download(blob,safeName()+'-interaction-'+seg.start.toFixed(2)+'s.wav');return;
    }
    if(action==='play'){seekTo(seg.start);$('#play').click();interactionPreviewEnd=seg.end;return;}
    if(action?.startsWith('preview-')){
      const q=StoryModel.cues(p);const at=action==='preview-waiting'?Math.min(q.all??q.options+.3,q.click-.05):action==='preview-selected'?q.click+.15:q.result+.25;
      seekTo(seg.start+Math.min(p.duration-.05,at));return;
    }
    record();stop();p.design=InteractionDesign.settings(p);
    const index=+target.dataset.index;
    if(target.dataset.ixSet){applyInteraction(p,target.dataset.ixSet,target.dataset.value);return;}
    if(action==='add'){p.options.push('New option');}
    if(action==='copy'&&p.options.length<4){p.options.splice(index+1,0,p.options[index]);if(p.selected>index)p.selected++;}
    if(action==='remove'&&p.options.length>1){p.options.splice(index,1);if(p.selected>index)p.selected--;p.selected=Math.min(p.selected,p.options.length-1);}
    if(action==='up'||action==='down'){
      const to=index+(action==='up'?-1:1);if(to>=0&&to<p.options.length){[p.options[index],p.options[to]]=[p.options[to],p.options[index]];if(p.selected===index)p.selected=to;else if(p.selected===to)p.selected=index;}
    }
    if(action==='reset-position'){p.groupX=p.groupY=0;}
    if(p.design.layout==='duel'&&p.options.length!==2)p.design.layout='stack';
    refresh();update();
  });
  function applyInteraction(p,key,value){
    if(key==='background'){changeBackground(p,value);return;}
    if(key==='mode'||key==='result'||key==='after')p[key]=value;
    else if(key==='selected')p.selected=+value;
    else if(key==='duration'){p.duration=clamp(+value,StoryModel.minimum(p),60);}
    else if(key==='wait'){const q=StoryModel.cues(p);p.cue.click=(q.all??q.options+.3)+clamp(+value,0,30);p.duration=Math.max(p.duration,p.cue.click+(p.result!=='none'||p.design.sendBubble?1.2:.4));}
    else if(key==='feedbackDelay'){p.cue.result=StoryModel.cues(p).click+clamp(+value,.25,10);p.duration=Math.max(p.duration,p.cue.result+.6);}
    else {p.design[key]=value;if(key==='audioMode')p.mute=value==='mute';if(key==='position')p.groupX=p.groupY=0;}
    p.design=InteractionDesign.settings(p);
    if(['entry','motion','entryDuration','questionDelay','stagger','showPrompt'].includes(key)){
      delete p.cue.prompt;delete p.cue.options;
      const q=StoryModel.cues(p);p.duration=Math.max(p.duration,q.all+1.6);
    }
    p.duration=Math.max(p.duration,StoryModel.minimum(p));
    refresh();update();
  }
  const liveInteractionInputs=new WeakSet();
  inspector.addEventListener('input',event=>{
    const input=event.target,p=getPause(focus?.id);if(!editable()||!p)return;
    const key=input.dataset.storyField;
    if(!['prompt','feedback'].includes(key)&&input.dataset.ixOption===undefined)return;
    if(!liveInteractionInputs.has(input)){record();stop();liveInteractionInputs.add(input);}
    if(input.dataset.ixOption!==undefined)p.options[+input.dataset.ixOption]=input.value.slice(0,100);
    else p[key]=input.value.slice(0,key==='prompt'?240:120);
    persist();draw();
  });
  inspector.addEventListener('change',event=>{
    const input=event.target,p=getPause(focus?.id);if(!editable()||!p)return;
    if(input.dataset.ix===undefined&&input.dataset.ixOption===undefined)return;
    if(liveInteractionInputs.has(input)){liveInteractionInputs.delete(input);refresh();update();return;}
    record();stop();p.design=InteractionDesign.settings(p);
    if(input.dataset.ixOption!==undefined){p.options[+input.dataset.ixOption]=input.value.slice(0,100);refresh();update();return;}
    applyInteraction(p,input.dataset.ix,input.type==='checkbox'?input.checked:input.type==='number'||input.type==='range'?+input.value:input.value);
  });
  let interactionPreviewEnd=null;
  function interactionPlaying(){if(interactionPreviewEnd!==null&&playing&&time>=interactionPreviewEnd){time=interactionPreviewEnd;interactionPreviewEnd=null;stop();sync();}}
  inspector.addEventListener('change', async event => {
    if (!editable()) return;
    preview = null;
    const input = event.target;
    if (input.id === 'storyBFile') {
      const file = input.files[0];
      if (!file) return;
      input.disabled = true;
      stop();
      const before = snapshot();
      try {
        if (await StoryMedia.attach(file, !StoryMedia.loaded() && state.story?.b?.name === file.name)) {
          record(before);
          refresh();
          update();
        }
      } catch (error) { toast(error.message); input.disabled = false; input.value = ''; }
      return;
    }
    if(liveInteractionInputs.has(input)){liveInteractionInputs.delete(input);refresh();update();return;}
    const key = input.dataset.storyField;
    const p = getPause(focus?.id);
    if (key && p) {
      if(!p.plainText&&!p.design)p.design=InteractionDesign.settings(p);
      if (key === 'background') { changeBackground(p,input.value); return; }
      record();
      p[key] = key === 'mute' ? input.value === 'mute' : key === 'shade' ? +input.value / 100 : key === 'selected' ? +input.value :
        key === 'options' ? input.value.split('\n').map(line => line.trim()).filter(Boolean).slice(0,4).map(line => line.slice(0,100)) : input.value;
      if (p.mode !== 'text' && !p.options.length) p.options = ['Continue'];
      p.selected = Math.min(p.selected, Math.max(0,p.options.length - 1));
      p.duration = Math.max(p.duration, StoryModel.minimum(p));
      refresh();
      update();
    }
  });

  function selectClip(id) {
    const item=StoryPlayback.plan().segments.find(segment=>segment.kind==='clip'&&segment.id===id);
    if(item)selectBlock('clip',id,item.start);
    else toast('该片段位于成片结束点之后');
  }

  function addAsset(asset, at=Infinity) {
    if(!editable()||state.module!=='chat')return;
    if(!backgroundAsset(asset))return;
    if(ProjectMedia.clips().length>=150){toast('时间轴最多容纳 150 个片段');return;}
    stop();
    record();
    // Only migrate dialogue that was actually visible in the legacy timeline.
    // An existing (even empty) sequence must never inherit its hidden old copy.
    const inheritLegacy=!ProjectMedia.active();
    const events=inheritLegacy?schedule():[];
    const pendingMessages=inheritLegacy?state.messages.map((message,index)=>({
      ...message,at:events[index].end,history:events[index].history
    })):[];
    ProjectMedia.adopt(StoryPlayback.plan());
    const first=!ProjectMedia.clips().some(item=>item.assetId);
    const messages=first?pendingMessages:[];
    const to=asset.type==='image'?(first&&inheritLegacy?Math.max(legacyTotal(),...events.map(event=>event.end+.01)):3):asset.length;
    const item={id:ProjectMedia.uid(),assetId:asset.id,from:0,to,messages};
    placeAsset(item,at);
    ProjectMedia.clearLegacyMessages();
    editor();
    update();
    selectClip(item.id);
  }

  function backgroundAsset(asset) {
    if(asset?.type==='image')return true;
    if(asset?.type==='video'&&ProjectMedia.source(asset.id))return true;
    toast('请选择可用的图片或视频素材');
    return false;
  }

  function backgroundSegment(target) {
    return StoryPlayback.plan().segments.find(segment=>target.kind==='clip'
      ? segment.id===target.id&&segment.kind==='clip'
      : segment.kind===target.kind&&Math.abs(segment.start-target.start)<.001);
  }

  function replaceDialog(target,asset) {
    const segment=backgroundSegment(target);
    if(!segment||!editable())return;
    const owner=state;
    const dialog=document.createElement('dialog');
    const original=ProjectMedia.find(segment.assetId||'legacy-'+segment.kind);
    dialog.innerHTML=`<div class="paneltitle"><h2>替换背景素材</h2><button type="button" data-dismiss>取消</button></div>
      <p>当前片段 · ${esc(original?.name||'视频')}</p>
      <label>素材库<select aria-label="素材库"></select></label>
      <label>或上传新文件<input type="file" accept="image/*,video/*,.mp4,.mov,.m4v,.webm"></label>
      <p data-replace-note class="subtle" role="status"></p>
      <button class="primary" data-confirm>替换</button>`;
    const picker=dialog.querySelector('select');
    const fileInput=dialog.querySelector('input');
    const button=dialog.querySelector('[data-confirm]');
    const note=dialog.querySelector('[data-replace-note]');
    let busy=false;
    function refreshChoices(value) {
      const choices=[...new Map([...ProjectMedia.list(),ProjectMedia.find('legacy-a'),ProjectMedia.find('legacy-b')]
        .filter(item=>item&&(item.type==='image'||item.type==='video'&&ProjectMedia.source(item.id))).map(item=>[item.id,item])).values()];
      picker.innerHTML='<option value="">请选择图片或视频</option>'+choices.map(item=>
        `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
      picker.value=value||'';
      updateChoice();
    }
    function updateChoice(){
      const next=ProjectMedia.find(picker.value);
      const short=next?.type==='video'&&next.length<segment.end-segment.start-.001;
      note.textContent=short?'新视频较短。可更换素材，或用新视频的最后一帧补齐原时长。':'保留原片段时长和台词、气泡的时间。';
      button.textContent=short?'替换并用末帧补齐':'替换';
      button.disabled=busy||!next;
    }
    picker.onchange=updateChoice;
    dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
    fileInput.onchange=async()=>{
      const file=fileInput.files[0];
      if(!file||busy)return;
      if(!file.type.startsWith('image/')&&!file.type.startsWith('video/')&&!/\.(mp4|mov|m4v|webm)$/i.test(file.name)){
        note.textContent='请选择图片或视频。';return;
      }
      busy=true;button.disabled=true;fileInput.disabled=true;
      let next,error;
      try{next=await ProjectMedia.importFile(file,owner,{relink:false});}
      catch(err){error=err.message;}
      finally{busy=false;fileInput.disabled=false;fileInput.value='';}
      if(state!==owner)return;
      if(next){Workspace.refreshAssets();persist();}
      if(!dialog.open)return;
      refreshChoices(next?.id||picker.value);
      if(error)note.textContent=error;
    };
    button.onclick=()=>{
      const current=state===owner&&backgroundSegment(target);
      const next=ProjectMedia.find(picker.value);
      if(!current||!editable()||!backgroundAsset(next))return;
      stop();
      record();
      ProjectMedia.adopt(StoryPlayback.plan());
      const item=ProjectMedia.placed().find(entry=>Math.abs(entry.start-current.start)<.001&&
        !entry.item.pause&&(!current.id||entry.item.id===current.id))?.item;
      if(!item){note.textContent='找不到要替换的片段。';return;}
      const from=item.from;
      if(item.continuity)item.continuityOffset=(item.continuityOffset??0)+from;
      item.to-=from;
      item.from=0;
      item.assetId=next.id;
      for(const message of item.messages){
        for(const field of ['at','bubbleEnd','speechEnd'])if(Number.isFinite(message[field]))message[field]-=from;
      }
      dialog.close();
      editor();update();selectClip(item.id);
      toast('已替换背景素材');
    };
    document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    refreshChoices(asset?.id);
    dialog.showModal();
  }

  function placeAsset(item,at) {
    const occupied=ProjectMedia.placed().filter(entry=>entry.item!==item);
    const wanted=Number.isFinite(at)?Math.max(0,at):(occupied.at(-1)?.end??0);
    if(ProjectMedia.magnetic()){
      const next=occupied.find(entry=>wanted<(entry.start+entry.end)/2);
      const index=next?ProjectMedia.clips().indexOf(next.item):ProjectMedia.clips().length;
      ProjectMedia.clips().splice(index,0,item);
    }else{
      const length=item.pause?Math.max(item.pause.duration,StoryModel.minimum(item.pause)):item.to-item.from;
      item.at=ProjectMedia.nearestSlot(wanted,length,item.id);
      const next=occupied.find(entry=>entry.start>item.at);
      const index=next?ProjectMedia.clips().indexOf(next.item):ProjectMedia.clips().length;
      ProjectMedia.clips().splice(index,0,item);
    }
  }

  function addSequencePause(pause,before){
    const point=StoryPlayback.position(time);
    if(point.kind==='pause'){selectBlock('pause',point.id);return false;}
    if(!point.id){toast('请先将视频加入时间轴');return false;}
    if(ProjectMedia.clips().filter(item=>item.pause).length>=30){toast('最多添加 30 个定格互动');return false;}
    record(before);
    const { id } = pause;
    const clip=ProjectMedia.clip(point.id);
    const index=ProjectMedia.clips().indexOf(clip);
    const at=round(point.source);
    const span=Math.max(pause.duration,StoryModel.minimum(pause));
    const atStart=at<=clip.from+.05;
    const atEnd=at>=clip.to-.05;
    const start=atStart?point.start:atEnd?point.end:point.start+at-clip.from;
    const freeze={id,pause,at:start};
    if(!ProjectMedia.magnetic()){
      for(const item of ProjectMedia.clips().slice(index+(atStart?0:1)))item.at+=span;
    }
    if(atStart)ProjectMedia.clips().splice(index,0,freeze);
    else if(atEnd)ProjectMedia.clips().splice(index+1,0,freeze);
    else{
      clip.continuity??=clip.id;
      const rest={...clip,id:ProjectMedia.uid(),from:at,at:start+span,messages:clip.messages.filter(message=>!message.history&&message.at>=at)};
      clip.to=at;
      clip.messages=clip.messages.filter(message=>message.history||message.at<at);
      ProjectMedia.clips().splice(index+1,0,freeze,rest);
    }
    const segment=StoryPlayback.plan().segments.find(item=>item.id===id);
    editor();
    selectBlock('pause',id,segment.start+.85);
    update();
    return true;
  }

  function deleteClip(){
    if(!focus)return;
    if(focus.kind==='pause'){command('delete');return;}
    if(!['clip','a','b'].includes(focus.kind))return;
    if(focus.kind==='a'&&!state.videoName)return;
    record();
    ProjectMedia.adopt(StoryPlayback.plan());
    state.sequence=ProjectMedia.clips().filter(item=>focus.kind==='clip'?item.id!==focus.id:item.assetId!=='legacy-'+focus.kind);
    focus=null;
    stop();
    refresh();
    editor();
    update();
  }

  function addMessage(message, clip, at) {
    if(clip.messages.length>=200){toast('单个片段最多 200 条消息');return;}
    record();
    clip.messages.push({role:'char',type:'text',mode:'pop',delay:0,cps:14,...message,at});
    clip.messages.sort((a,b)=>a.at-b.at);
    clipPanel();
    editor();
    update();
  }
  function addImage(image){
    addDialogue(true,{type:'image',text:'',images:[image]});
  }
  function addVideo(asset){
    addDialogue(true,{type:'video',text:'',videoAsset:asset.id});
  }
  function addAttachmentDialog(){
    const dialog=document.createElement('dialog');
    dialog.innerHTML=`<h2>插入图片或视频消息</h2>
      <label>选一组图片，或一个视频<input type="file" accept="image/*,video/*,.mp4,.mov,.m4v,.webm" multiple></label>
      <p class="subtle">最多 8 张图。消息插入播放头位置，可在属性中切换发送方。</p>
      <p role="status"></p><button type="button">关闭</button>`;
    dialog.querySelector('button').onclick=()=>dialog.close();
    const input=dialog.querySelector('input'),owner=state;
    input.onchange=async()=>{
      const files=[...input.files];
      if(!files.length)return;
      const status=dialog.querySelector('[role=status]');
      input.disabled=true;
      status.textContent='正在读取素材…';
      try{
        const allImages=files.every(file=>file.type.startsWith('image/'));
        if(allImages&&files.length>8||!allImages&&(files.length!==1||!isVideoFile(files[0])))throw Error('请选择 1–8 张图片，或 1 个视频');
        const attachment=allImages?{type:'image',images:await Promise.all(files.map(file=>readImage(file,true)))}:
          {type:'video',videoAsset:(await ProjectMedia.importFile(files[0],owner,{relink:false}))?.id};
        if(!dialog.open||owner!==state||state.module!=='chat'||!editable())return;
        dialog.close();
        addDialogue(true,{...attachment,text:''});
      }catch(error){status.textContent=error.message;}
      finally{input.value='';input.disabled=false;}
    };
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
  }
  function isVideoFile(file){return file&&(file.type.startsWith('video/')||/\.(mp4|mov|m4v|webm)$/i.test(file.name));}
  function stepAttachment(message,step){
    const lists=ProjectMedia.active()?ProjectMedia.clips().map(clip=>clip.messages||[]):[state.messages,state.story?.bMessages||[]];
    const original=lists.flat().find(item=>item===message||message.images&&item.images===message.images);
    if(!original||!editable())return;
    stop();
    record();
    original.imageIndex=ChatAttachments.index(original)+step;
    clipPanel();
    update();
  }
  function attachmentFields(message){
    if(message.type==='image'){
      const items=ChatAttachments.images(message),index=ChatAttachments.index(message,items);
      return `<label>消息图片（最多 8 张）<input type="file" accept="image/*" data-single="image" multiple></label>
        ${items[index]?`<img class="miniimg" src="${esc(items[index])}" alt="消息图片">`:''}
        ${items.length>1?`<label>展示第几张<select data-single="imageIndex">${items.map((_,i)=>
          `<option value="${i}" ${i===index?'selected':''}>${i+1} / ${items.length}</option>`).join('')}</select></label>`:''}`;
    }
    const asset=ProjectMedia.find(message.videoAsset);
    return `<label>消息视频<input type="file" accept="video/*,.mp4,.mov,.m4v,.webm" data-single="videoAsset"></label>
      ${asset?`<p class="subtle">${esc(asset.name)} · 录屏与导出显示视频卡片</p>
      <button type="button" data-clip-action="play-attachment">播放原视频</button>`:''}`;
  }

  function removeMessage(kind,index){
    const list=messageList(kind);
    if(!list?.[index])return;
    record();
    if(kind==='a'&&!ProjectMedia.active()){
      const timing=schedule();
      const historical=timing[index].history;
      timing.forEach((event,i)=>{
        if(i!==index&&!event.history&&!Number.isFinite(list[i].at))list[i].at=event.end;
      });
      if(historical&&list[index].history===undefined)state.history=Math.max(0,state.history-1);
      state.history=Math.min(state.history,list.length-1);
    }
    list.splice(index,1);
    if(focus?.kind==='message')focus=null;
    refresh();
    editor();
    update();
  }

  function clipPanel(){
    const root=$('#clipPanel');
    if(focus?.kind==='message'){
      const message=messageList(focus.owner)?.[focus.index];
      root.hidden=!message||state.module!=='chat';
      if(!root.hidden){
        const legacy=focus.owner==='a'&&!ProjectMedia.active();
        const clip=ProjectMedia.clip(focus.owner);
        const historical=legacy?schedule()[focus.index].history:message.history;
        const media=mediaMessage(message);
        const typed=!media&&message.mode==='type';
        const lang=ScreenLocale.locale(state,'chat');
        const langLabel=ScreenLocale.languages.find(([id])=>id===lang)[1];
        const atLabel=(clip||focus.owner==='b'?'素材内':'')+(typed?'发送时间':'出现时间')+' / 秒'+
          (legacy?'（留空按等待时间）':'');
        const cps=message.typingDuration&&message.text.length
          ? Math.round([...message.text].length/message.typingDuration*100)/100 : message.cps??14;
        root.innerHTML=`<h2>单条气泡</h2>
        <div class="property-fields">
          <label>说话人<select data-single="role">${chatSpeakerOptions(chatSpeakerKey(message))}</select></label>
          ${media?'':`<label>出现方式<select data-single="mode"><option value="pop">直接弹出</option><option value="type" ${typed?'selected':''}>逐字输入</option></select></label>`}
          <label>气泡类型<select data-single="type">${[['text','文字'],['image','图片'],['video','视频'],['voice','语音外观']].map(([key,label])=>
            `<option value="${key}" ${message.type===key?'selected':''}>${label}</option>`).join('')}</select></label>
          ${focus.owner!=='b'? `<label class="check"><input type="checkbox" data-single="history" ${historical?'checked':''}> 开场已显示</label>`:''}
        </div>
        ${media?attachmentFields(message):`<label>台词 · ${langLabel}<textarea data-single="text" data-single-text rows="5">${esc(chatCopy(message))}</textarea></label>`}
        <label>${atLabel}<input data-single="at" type="number" min="0" step=".01" value="${Number.isFinite(message.at)?message.at:''}" ${historical?'disabled':''}></label>
        <div class="property-fields">
          ${legacy?`<label>等待 / 秒<input data-single="delay" type="number" min="0" max="60" step=".1" value="${message.delay??0}"></label>`:''}
          ${typed?`<label>打字 / 字每秒<input data-single="cps" type="number" min="1" max="80" step="any" value="${cps}"></label>`:''}
        </div>
        ${typed?'<p class="subtle typing-status" data-typing-status role="status" hidden></p>':''}
        <div class="asset-actions"><button data-clip-action="time-now">设为当前播放时间</button>
        ${media?'':'<button data-clip-action="audition">试听此句</button>'}
        ${!media&&message.text.trim()?'<button type="button" data-writer="line">AI 改写此句（英文原稿）</button>':''}
        <button data-clip-action="move-up">上移</button><button data-clip-action="move-down">下移</button>
        <button data-clip-action="single-delete">删除气泡</button>${Number.isFinite(message.bubbleEnd)?'<button data-clip-action="reset-end">恢复自动结束</button>':''}</div>`;
        renderTypingStatus();
      }
      return;
    }
    const clip=focus?.kind==='clip'?ProjectMedia.clip(focus.id):null;
    const legacyA=(focus?.kind==='a'&&!!state.videoName)||(focus?.kind==='b'&&!!state.story?.b);
    root.hidden=state.module!=='chat'||(!clip&&!legacyA);
    if(root.hidden)return;
    if(legacyA){
      const asset=ProjectMedia.find('legacy-'+focus.kind);
      const a=StoryPlayback.plan()[focus.kind];
      root.innerHTML=`<h2 class="asset-name" title="${esc(asset?.name)}">${esc(asset?.name||'视频 A')}</h2>
        <p class="subtle">素材内 ${seconds(a.start)} – ${seconds(a.end)}</p>
        <div class="asset-actions"><button data-clip-action="replace">替换素材</button><button data-clip-action="recognize">识别此片段</button>${focus.kind==='a'?'<button data-clip-action="delete">从时间轴删除</button>':''}</div>`;
      return;
    }
    const asset=ProjectMedia.find(clip.assetId);
    root.innerHTML=`<h2 class="asset-name" title="${esc(asset?.name)}">${esc(asset?.name||'视频片段')}</h2>
      <p class="subtle">素材内 ${seconds(clip.from)} – ${seconds(clip.to)}</p>
      <div class="asset-actions"><button data-clip-action="replace">替换素材</button><button data-clip-action="add">添加气泡</button>${asset?.type==='image'?'':'<button data-clip-action="recognize">识别此片段</button>'}<button data-clip-action="delete">从时间轴删除</button></div>`;
  }
  $('#clipPanel').onclick=event=>{
    if(!editable())return;
    const clip=ProjectMedia.clip(focus?.id);
    const button=event.target.closest('button');
    if(!button)return;
    if(focus?.kind==='message'){
      const action=button.dataset.clipAction;
      if(action==='play-attachment'){ChatAttachments.play(focus.message);return;}
      if(action==='time-now'){
        const position=StoryPlayback.position(time);
        const clip=ProjectMedia.clip(focus.owner);
        if(clip&&position.id!==clip.id||!clip&&focus.owner==='b'&&position.kind!=='b'){
          toast('请把播放头移到这条台词所属片段');return;
        }
        record();
        focus.message.at=round(clip||focus.owner==='b'?position.source:StoryPlayback.active()?clamp(position.source-StoryPlayback.plan().baseStart,0,3600):time);
        focus.message.history=false;
        focus.message.alignment='manual';
        refresh();update();
      }
      if(action==='audition'){
        const row=messages(StoryPlayback.plan()).find(item=>item.kind===focus.owner&&item.index===focus.index);
        if(!row||row.t===null){toast('这条台词在裁剪范围外');return;}
        stop();
        try{startPlayback(Math.max(0,row.t-.5),total());}catch(error){toast(error.message);}
      }
      if(action==='move-up'||action==='move-down'){
        const list=messageList(focus.owner);
        const index=focus.index;
        const to=index+(action==='move-up'?-1:1);
        if(list[to]){
          record();
          const other=list[to];
          const at=list[index].at;
          // Timed rows follow timestamps on the timeline; exchange their slots as well.
          if(Number.isFinite(at)&&Number.isFinite(other.at)){
            const end=list[index].bubbleEnd;
            list[index].at=other.at;
            other.at=at;
            list[index].bubbleEnd=other.bubbleEnd;
            other.bubbleEnd=end;
          }
          [list[index],list[to]]=[other,list[index]];
          focus.index=to;
          refresh();update();
        }
      }
      if(action==='single-delete')removeMessage(focus.owner,focus.index);
      if(button.dataset.clipAction==='reset-end'){
        record();
        delete focus.message.bubbleEnd;
        refresh();
        update();
      }
      return;
    }
    if(button.dataset.clipAction==='replace'){
      const plan=StoryPlayback.plan();
      const match=plan.segments.find(segment=>segment.kind===focus.kind&&
        (clip?segment.id===clip.id:time>=segment.start&&time<segment.end))
        ||plan.segments.find(segment=>segment.kind===focus.kind&&(clip?segment.id===clip.id:true));
      if(match)replaceDialog(match);
    }
    if(button.dataset.clipAction==='delete')deleteClip();
    if(button.dataset.clipAction==='recognize')recognizeDialog(true);
    if(!clip)return;
    if(button.dataset.clipAction==='add'){
      const point=StoryPlayback.position(time);
      addMessage({text:'请输入对白'},clip,point.id===clip.id?Math.min(round(point.source),clip.to-.01):clip.from);
    }
  };
  $('#clipPanel').oninput=event=>{
    const input=event.target,lang=ScreenLocale.locale(state,'chat');
    if(!editable()||focus?.kind!=='message'||input.dataset.single!=='text'||lang==='en')return;
    if(!input.dataset.localizedEdit){
      record();
      input.dataset.localizedEdit='true';
    }
    ScreenLocale.setCopy(focus.message,'text',lang,input.value);
    update();
  };
  $('#clipPanel').onchange=async event=>{
    const input=event.target;
    const key=input.dataset.single;
    if(!editable()||focus?.kind!=='message'||!key)return;
    const selected=focus,owner=state;
    let value=input.value;
    if(key==='image'||key==='videoAsset'){
      try{
        const files=[...input.files];
        if(!files.length)return;
        if(key==='image'){
          if(files.length>8)throw Error('每条消息最多 8 张图片');
          value=await Promise.all(files.map(file=>readImage(file,true)));
        }else{
          if(!isVideoFile(files[0]))throw Error('请选择视频');
          value=(await ProjectMedia.importFile(files[0],owner,{relink:false}))?.id;
        }
      }catch(error){toast(error.message);return;}
      if(focus!==selected||state!==owner||state.module!=='chat'||!editable())return;
    }else if(key==='imageIndex')value=Number(value);
    else if(key==='history')value=input.checked;
    else if(key==='at'){
      const clip=ProjectMedia.clip(focus.owner);
      const b=focus.owner==='b'?StoryPlayback.plan().b:null;
      value=(clip||b||value!=='')?clamp(Number(value)||0,clip?.from??b?.start??0,(clip?.to??b?.end??3600)-.001):null;
    }else if(key==='delay'||key==='cps')value=clamp(Number(value)||0,key==='cps'?1:0,key==='cps'?80:60);
    if(key==='text'&&ScreenLocale.locale(state,'chat')!=='en'){delete input.dataset.localizedEdit;return;}
    record();
    if(key==='mode'||key==='cps'||key==='type'||key==='text'&&focus.message.mode==='type')pinSendTimes();
    if(key==='mode'||key==='cps')delete focus.message.typingDuration;
    if(key==='role')setChatSpeaker(focus.message,value);
    else if(key==='image'){
      focus.message.images=value;
      focus.message.imageIndex=0;
      delete focus.message.image;
    }else{
      focus.message[key]=value;
      if(key==='type'&&mediaMessage(focus.message)){
        focus.message.mode='pop';
        delete focus.message.typingDuration;
      }
    }
    if(key==='text'||key==='role'||key==='at')focus.message.alignment='manual';
    if(key!=='text')clipPanel();
    update();
  };

  track.addEventListener('pointerdown',event=>{
    if(!event.target.closest('.story-hold-handle')||!editable()||event.button!==0)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    stop();
    const legacy=state.endHold===undefined&&!StoryPlayback.active()?Number(state.hold)||0:0;
    holdDrag={id:event.pointerId,x:event.clientX,scale:px,start:state.endHold??legacy,before:snapshot(),changed:false};
    track.setPointerCapture(event.pointerId);
  },true);
  track.addEventListener('pointermove',event=>{
    if(event.pointerId!==holdDrag?.id)return;
    const movement=(event.clientX-holdDrag.x)/holdDrag.scale;
    if(!holdDrag.changed&&Math.abs(movement)<.025)return;
    holdDrag.changed=true;
    state.endHold=clamp(round(holdDrag.start+movement),0,60);
    time=Math.min(time,total());
    render();
    sync();
  });
  for(const eventName of ['pointerup','pointercancel','lostpointercapture'])track.addEventListener(eventName,event=>{
    if(event.pointerId!==holdDrag?.id)return;
    const {changed,before}=holdDrag;
    holdDrag=null;
    if(!changed)return;
    if(eventName==='pointerup')record(before);
    else Object.assign(state,before);
    time=Math.min(time,total());
    update();
  });
  track.addEventListener('click',event=>{
    if(event.target.closest('.story-hold-handle'))$('#storyHold').focus();
  });
  $('#storyHold').onchange=event=>{
    if(!editable())return;
    record();
    state.endHold=clamp(Number(event.target.value)||0,0,60);
    time=Math.min(time,total());
    update();
  };

  let insertion,replaceHighlight,draggedClip=null,nativeFrame=0,nativeX=null,nativeY=null;
  function clearInsertion(){
    cancelAnimationFrame(nativeFrame);
    nativeFrame=0;
    nativeX=null;
    insertion?.remove();
    insertion=null;
    replaceHighlight?.classList.remove('is-replace-target');
    replaceHighlight=null;
  }
  const assetMime='application/x-polybuzz-asset',clipMime='application/x-polybuzz-clip';
  const dropTime=x=>(x-track.getBoundingClientRect().left)/px;
  track.addEventListener('dragstart',event=>{
    const button=event.target.closest('[data-story-kind]');
    const item=ProjectMedia.clip(button?.dataset.id);
    if(!item||!ProjectMedia.active())return;
    const placed=ProjectMedia.placed().find(entry=>entry.item===item);
    draggedClip={item,offset:Math.max(0,dropTime(event.clientX)-placed.start)};
    event.dataTransfer.setData(clipMime,item.id);
  });

  function replaceTarget(x,y) {
    const body=document.elementFromPoint(x,y)?.closest('.story-materials .story-block-body');
    if(!body||!track.contains(body))return null;
    const bounds=body.parentElement.getBoundingClientRect();
    const edge=Math.min(16,bounds.width*.24);
    return x>bounds.left+edge&&x<bounds.right-edge?body:null;
  }
  function showInsertion(){
    if(nativeX===null)return;
    edgeScroll(nativeX);
    const body=draggedClip?null:replaceTarget(nativeX,nativeY);
    replaceHighlight?.classList.remove('is-replace-target');
    replaceHighlight=body?.parentElement||null;
    replaceHighlight?.classList.add('is-replace-target');
    if(body){
      insertion?.remove();
      nativeFrame=requestAnimationFrame(showInsertion);
      return;
    }
    const at=Math.max(0,dropTime(nativeX));
    const occupied=ProjectMedia.placed().filter(({item})=>item!==draggedClip?.item);
    const next=occupied.find(entry=>at<(entry.start+entry.end)/2);
    const target=ProjectMedia.magnetic()?(next?.start??occupied.at(-1)?.end??0):Math.max(0,at-(draggedClip?.offset??0));
    if(!insertion?.isConnected){
      insertion=document.createElement('div');
      insertion.className='story-guide';
      track.append(insertion);
    }
    insertion.style.left=Math.min(track.clientWidth-1,target*px)+'px';
    nativeFrame=requestAnimationFrame(showInsertion);
  }
  track.addEventListener('dragover',event=>{
    if(!editable()||!event.dataTransfer.types.some(type=>type===assetMime||type===clipMime))return;
    event.preventDefault();
    nativeX=event.clientX;
    nativeY=event.clientY;
    if(!nativeFrame)nativeFrame=requestAnimationFrame(showInsertion);
  });
  track.addEventListener('dragleave',event=>{
    const bounds=track.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)clearInsertion();
  });
  document.addEventListener('dragend',()=>{clearInsertion();draggedClip=null;});
  track.addEventListener('drop',event=>{
    clearInsertion();
    if(!editable())return;
    const asset=ProjectMedia.find(event.dataTransfer.getData(assetMime));
    const clip=ProjectMedia.clip(event.dataTransfer.getData(clipMime));
    if(!asset&&!clip)return;
    event.preventDefault();
    const at=dropTime(event.clientX);
    if(asset){
      if(!backgroundAsset(asset))return;
      const target=replaceTarget(event.clientX,event.clientY);
      if(target)replaceDialog({kind:target.dataset.storyKind,id:target.dataset.id,start:Number(target.dataset.start)},asset);
      else addAsset(asset,at);
      return;
    }
    if(!clip)return;
    record();
    stop();
    state.sequence=ProjectMedia.clips().filter(item=>item!==clip);
    placeAsset(clip,ProjectMedia.magnetic()?at:at-(draggedClip?.offset??0));
    draggedClip=null;
    editor();
    const segment=StoryPlayback.plan().segments.find(item=>item.id===clip.id);
    if(segment)selectBlock(segment.kind,segment.id);
    update();
  });

  function recognizeDialog(single=false){
    const noVideo='先把带原声的视频从「素材」添加到背景时间轴，再识别台词。';
    if(!ProjectMedia.active()&&!state.videoName){toast(noVideo);return;}
    const temporary=!ProjectMedia.active();
    const legacyKind=focus?.kind;
    const before=temporary?snapshot():null;
    if(temporary)ProjectMedia.adopt(StoryPlayback.plan());
    const migrated=temporary?ProjectMedia.clips():null;
    const all=StoryPlayback.plan().segments.filter(segment=>segment.kind==='clip').map(segment=>ProjectMedia.clip(segment.id)).filter(clip=>ProjectMedia.find(clip.assetId)?.type!=='image');
    const chosen=all.find(clip=>clip.id===focus?.id||temporary&&clip.assetId==='legacy-'+legacyKind);
    if(temporary)Object.assign(state,before);
    if(!all.length){toast(noVideo);return;}
    const dialog=document.createElement('dialog');
    dialog.className='recognition-dialog';
    dialog.setAttribute('aria-labelledby','recognitionTitle');
    const langs=[['english','英语'],['chinese','中文'],['japanese','日语'],['korean','韩语'],['french','法语'],['german','德语'],['spanish','西语'],['portuguese','葡语'],['russian','俄语'],['thai','泰语'],['turkish','土耳其语'],['italian','意语']];
    dialog.innerHTML=`<header class="recognition-header"><span>视频原声 → 台词气泡</span><h2 id="recognitionTitle">识别台词并生成气泡</h2>
      <p>按视频裁剪范围识别，跳过暂停互动。确认后才写入时间轴。</p></header>
      <div class="recognition-fields"><label>识别范围<select data-scope><option value="all">整条时间轴</option>${chosen?'<option value="selected">当前所选片段</option>':''}</select></label>
      <label>音频识别语言<select data-language>${langs.map(([key,label])=>`<option value="${key}" ${key===(state.speechLanguage||'english')?'selected':''}>${label}</option>`).join('')}</select></label></div>
      <p id="recognitionScope"></p>
      <p class="recognition-note">音频只在本机处理。首次加载约 65 MB，之后优先读取此浏览器的缓存。</p>
      <p id="sequenceAsrStatus" role="status" aria-live="polite" hidden></p>
      <section class="recognition-review" hidden aria-label="气泡预览"><div class="voice-tools"><select aria-label="说话人分配" data-voice>
        <option value="male">男声 → 角色，女声 → 用户</option>
        <option value="female">女声 → 角色，男声 → 用户</option>
        <option value="alternate">交替分配（角色先说）</option>
        <option value="all">全部角色</option></select>
        <button type="button" data-swap>互换全部</button><button type="button" data-role-undo disabled>撤销分配</button><button type="button" data-pending aria-pressed="false">仅待核对</button></div>
        <p class="recognition-note">按音高估算，带 ? 的请核对。点时间试听，点身份切换，点「确认」保留当前身份。切换分配方式只重置身份。可直接修改台词。</p>
        <details class="voice-scope">
          <summary>选择应用片段与对照原稿</summary>
          <div data-apply-list></div>
          <button type="button" data-backup>备份勾选片段的原台词（JSON）</button>
          <details data-compare><summary>按原片时间对照新旧台词</summary><div data-changes></div></details>
        </details>
        <select data-review-clip aria-label="按原片筛选"><option value="">全部片段</option></select>
        <details class="voice-batch">
          <summary>批量分配身份</summary>
          <div class="voice-range">
            <label>从<select data-first-line></select></label>
            <label>到<select data-last-line></select></label>
          </div>
          <div data-range-count role="status"></div>
          <div class="voice-tools">
            <button type="button" data-set-role="char" disabled>选中设为角色</button>
            <button type="button" data-set-role="user" disabled>选中设为用户</button>
            <button type="button" data-clear-range disabled>清除选择</button>
          </div>
          <button type="button" data-swap-clip disabled>请先筛选一个片段</button>
        </details>
        <button type="button" data-undo-cut hidden>撤销分句调整</button>
        <p data-review-count role="status" tabindex="-1"></p>
        <details class="voice-search"><summary>查找与替换台词</summary>
          <div><input type="search" data-find-line placeholder="查找原文" aria-label="查找原文">
          <input data-replacement placeholder="替换为" aria-label="替换为"></div>
          <div><button type="button" data-prev-line>上一句</button><button type="button" data-next-line>下一句</button>
          <button type="button" data-replace-lines>替换</button><button type="button" data-undo-lines disabled>撤销替换</button></div>
          <small data-find-count role="status"></small>
        </details><div data-line-error role="alert"></div><ol></ol></section>
      <footer><button type="button" data-close>取消</button><button type="button" data-start class="primary">开始识别</button></footer>`;
    const range=dialog.querySelector('[data-scope]');
    const start=dialog.querySelector('[data-start]');
    const status=dialog.querySelector('#sequenceAsrStatus');
    if(single&&chosen)range.value='selected';
    const review=dialog.querySelector('.recognition-review');
    const say=(message,error=false)=>{
      status.hidden=!message;
      status.textContent=message;
      status.classList.toggle('is-error',error);
    };
    const startLabel=()=>range.value==='selected'?'识别此片段':'开始识别';
    const isReplaceable=(message,clip)=>!['image','video'].includes(message.type)&&!message.history&&message.at>=clip.from&&message.at<clip.to;
    const showScope=()=>{
      const clips=range.value==='selected'?[chosen]:all;
      start.textContent=startLabel();
      const seconds=clips.reduce((sum,clip)=>sum+clip.to-clip.from,0);
      dialog.querySelector('#recognitionScope').textContent=(clips.length===1?(ProjectMedia.find(clips[0].assetId)?.name||'视频片段')+
        ' · '+clips[0].from.toFixed(1)+'–'+clips[0].to.toFixed(1)+' 秒':clips.length+' 个视频片段')+' · 共 '+seconds.toFixed(1)+' 秒';
    };
    range.onchange=showScope;
    showScope();
    dialog.querySelector('[data-language]').onchange=event=>{state.speechLanguage=event.target.value;persist();};
    let results,running=false;
    const selected=()=>results.filter(result=>result.include);
    const overflow=()=>selected().some(result=>{
      const clip=all.find(c=>c.id===result.id);
      return result.messages.length+clip.messages.filter(m=>!isReplaceable(m,clip)).length>200;
    });
    const owner=state;
    start.onclick=async()=>{
      if(results){
        if(owner!==state||!selected().length||overflow()||selected().some(r=>r.messages.some(m=>!m.text.trim())))return;
        record();
        if(temporary)state.sequence=migrated;
        let applied=0;
        for(const result of selected()){
          const clip=ProjectMedia.clip(result.id);
          if(!clip||!result.messages.length)continue;
          const retained=clip.messages.filter(message=>!isReplaceable(message,clip));
          clip.messages=[...retained,...result.messages].sort((a,b)=>a.at-b.at);
          applied+=result.messages.length;
        }
        if(applied)RecognitionAppearance.apply(state);
        if(temporary)ProjectMedia.clearLegacyMessages();
        dialog.close();
        refresh();
        editor();
        update();
        toast('识别气泡已应用，可撤销');
        return;
      }
      try{
        running=true;
        dialog.querySelector('[data-close]').textContent='取消识别';
        start.disabled=true;
        start.textContent='识别中…';
        say('正在准备视频原声…');
        range.disabled=dialog.querySelector('[data-language]').disabled=true;
        stop();
        state.speechLanguage=dialog.querySelector('[data-language]').value;
        results=await BackgroundMedia.recognizeClips(range.value==='selected'?[chosen]:all,{
          onProgress:text=>{if(dialog.open)say(text);}
        });
        if(!dialog.open)return;
        if(!results.length){results=null;say('未找到可识别的台词。原有气泡没有改动。',true);return;}
        const backup=review.querySelector('[data-backup]');
        const compare=review.querySelector('[data-compare]');
        const changes=review.querySelector('[data-changes]');
        const checklist=review.querySelector('[data-apply-list]');
        checklist.replaceChildren();
        for(const result of results){
          const clip=all.find(c=>c.id===result.id);
          result.include=true;
          result.number=all.indexOf(clip)+1;
          result.source=ProjectMedia.find(clip.assetId)?.name||'视频';
          result.original=clip.messages.filter(m=>isReplaceable(m,clip));
          const label=document.createElement('label');
          const box=document.createElement('input');
          box.type='checkbox';
          box.checked=true;
          box.onchange=()=>{result.include=box.checked;refreshLines();};
          result.lineCount=document.createTextNode('');
          label.append(box,'片段 '+result.number+' · '+result.source+'（原 '+result.original.length+' → 新 ',result.lineCount,'）');
          checklist.append(label);
        }
        function renderChanges(){
          if(!compare.open)return;
          const fragment=document.createDocumentFragment();
          function line(value){
            const node=document.createElement('p');
            node.textContent=value;
            fragment.append(node);
          }
          const timed=m=>Number.isFinite(m.speechEnd)&&m.speechEnd>m.at;
          const overlaps=(a,b)=>timed(a)&&timed(b)&&a.at<b.speechEnd&&b.at<a.speechEnd;
          const describe=m=>m.at.toFixed(3)+'–'+(timed(m)?m.speechEnd.toFixed(3):'未知')+' 秒 · '+
            (m.role==='user'?'用户':'角色')+' · '+(m.text||'');
          for(const {number,source,original,messages} of selected()){
            line('片段 '+number+' · '+source);
            const matches=original.map(old=>messages.filter(m=>overlaps(old,m)));
            original.forEach((old,i)=>{
              const hit=matches[i];
              const unique=hit.length===1&&matches.filter(group=>group.includes(hit[0])).length===1;
              if(unique)line('覆盖 · 原 '+describe(old)+' → 新 '+describe(hit[0]));
              else if(!timed(old)||hit.length)line('无法对应 · 将移除原句 '+describe(old));
              else line('未覆盖 · 将移除原句 '+describe(old));
            });
            for(const m of messages){
              const links=matches.filter(group=>group.includes(m));
              if(!links.length)line((timed(m)?'新增':'无法对应 · 新句')+' · '+describe(m));
              else if(links.length>1||links[0].length>1)line('无法对应 · 新句 '+describe(m));
            }
          }
          changes.replaceChildren(fragment);
        }
        compare.ontoggle=renderChanges;
        backup.onclick=()=>{
          const clips=selected().filter(r=>r.original.length).map(r=>({
            clip:r.number,id:r.id,source:r.source,
            lines:r.original.map(m=>({start:m.at,end:Number.isFinite(m.speechEnd)?m.speechEnd:null,
              role:m.role,speakerId:m.speakerId??null,text:m.text??''}))
          }));
          const blob=new Blob([JSON.stringify({version:1,timebase:'source-seconds',clips},null,2)],{type:'application/json;charset=utf-8'});
          const link=document.createElement('a');
          link.href=URL.createObjectURL(blob);
          link.download='Frame-原台词-'+Date.now()+'.json';
          link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        };
        function updateScope(){
          for(const item of results)item.lineCount.data=String(item.messages.length);
          const chosen=selected();
          const count=chosen.reduce((sum,r)=>sum+r.messages.length,0);
          const replaced=chosen.reduce((sum,r)=>sum+r.original.length,0);
          backup.disabled=!replaced;
          start.textContent=replaced?'确认替换台词':'应用气泡';
          const limit=overflow();
          if(!chosen.length)say('请至少勾选一个应用片段。',true);
          else if(limit)say('应用后单个片段将超过 200 条消息。请取消勾选超限片段或缩短识别范围。',true);
          else say('已选 '+chosen.length+' / '+results.length+' 个片段 · 写入 '+count+' 句。'+
            (replaced?'将替换 '+replaced+' 条原台词，包括未覆盖和无法对应的句子。建议先备份。':'未选片段保持不变。'));
          renderChanges();
          return !chosen.length||limit;
        }
        const mode=review.querySelector('[data-voice]');
        let audio,source,playing;
        const pending=review.querySelector('[data-pending]');
        const undo=review.querySelector('[data-role-undo]');
        const history=[];
        let lastMode=mode.value;
        function remember(){
          history.push({mode:lastMode,filtered,roles:rows.map(({message,badge})=>
            [message.role==='user',badge.dataset.uncertain==='true'])});
          if(history.length>30)history.shift();
          undo.disabled=false;
        }
        undo.onclick=()=>{
          const previous=history.pop();
          if(!previous)return;
          mode.value=lastMode=previous.mode;
          filtered=previous.filtered;
          previous.roles.forEach(([user,uncertain],i)=>rows[i].assign(user,uncertain));
          undo.disabled=!history.length;
          updateFilter();
        };
        const clipFilter=review.querySelector('[data-review-clip]');
        const summary=review.querySelector('[data-review-count]');
        clipFilter.hidden=results.length<2;
        clipFilter.onchange=()=>{stopSample();filtered=false;updateFilter();};
        const batch=review.querySelector('.voice-batch');
        const firstLine=batch.querySelector('[data-first-line]');
        const lastLine=batch.querySelector('[data-last-line]');
        const countLabel=batch.querySelector('[data-range-count]');
        const clearRange=batch.querySelector('[data-clear-range]');
        const roleButtons=batch.querySelectorAll('[data-set-role]');
        const swapClip=batch.querySelector('[data-swap-clip]');
        function selectedRows(){
          if(!firstLine.value||!lastLine.value)return [];
          const a=Number(firstLine.value)-1,b=Number(lastLine.value)-1;
          return rows.slice(Math.min(a,b),Math.max(a,b)+1).filter(item=>!item.row.hidden);
        }
        function markRange(){
          const selection=new Set(selectedRows());
          for(const item of rows)item.row.classList.toggle('voice-selected',selection.has(item));
          countLabel.textContent=selection.size?'已选 '+selection.size+' 句 · 仅含可见台词':'请选择首尾句，仅包含可见台词';
          clearRange.disabled=!firstLine.value&&!lastLine.value;
          for(const button of roleButtons)button.disabled=!selection.size;
        }
        function resetRange(){
          firstLine.value=lastLine.value='';
          markRange();
        }
        function clipRows(){
          return rows.filter(item=>item.clipKey===(clipFilter.value||(results.length===1?'1':'')));
        }
        function lineLabel(item,index){
          const {message,result}=item;
          return (index+1)+' · 片段 '+result.number+' · '+message.at.toFixed(2)+'s · '+message.text.slice(0,36);
        }
        function populateRange(){
          resetRange();
          if(!batch.open)return;
          const options=[new Option('选择句子','')];
          rows.forEach((item,index)=>{
            if(!item.row.hidden)options.push(new Option(lineLabel(item,index),String(index+1)));
          });
          firstLine.replaceChildren(...options);
          lastLine.replaceChildren(...options.map(option=>option.cloneNode(true)));
          const group=clipRows();
          swapClip.disabled=!group.length;
          swapClip.textContent=group.length?'互换片段 '+group[0].result.number+' 全部 '+group.length+' 句':'请先筛选一个片段';
        }
        batch.ontoggle=populateRange;
        firstLine.onchange=lastLine.onchange=markRange;
        clearRange.onclick=()=>{resetRange();firstLine.focus();};
        for(const button of roleButtons)button.onclick=()=>{
          const selection=selectedRows();
          if(!selection.length)return;
          remember();
          selection.forEach(item=>item.assign(button.dataset.setRole==='user'));
          updateFilter();
          countLabel.textContent='已将 '+selection.length+' 句设为'+(button.dataset.setRole==='user'?'用户':'角色')+'，可撤销分配。';
          firstLine.focus();
        };
        swapClip.onclick=()=>{
          const group=clipRows();
          if(!group.length)return;
          remember();
          group.forEach(({assign,message,badge})=>assign(message.role!=='user',badge.dataset.uncertain==='true'));
          updateFilter();
          countLabel.textContent='已互换片段 '+group[0].result.number+' 的 '+group.length+' 句，可撤销分配。';
        };
        let filtered=false;
        function updateFilter(){
          let count=0,total=0;
          for(const {row,badge,clipKey} of rows){
            if(clipFilter.value&&clipFilter.value!==clipKey){row.hidden=true;continue;}
            total++;
            const uncertain=badge.dataset.uncertain==='true';
            if(uncertain)count++;
            row.hidden=filtered&&!uncertain;
          }
          if(filtered&&!count){filtered=false;return updateFilter();}
          summary.textContent='当前范围 '+total+' 句 · 待核对 '+count+' 句'+
            (clipFilter.value?'。分配模式与「互换全部」影响所有片段，应用以勾选为准。':'');
          pending.disabled=!count;
          pending.textContent=filtered?'显示全部（剩 '+count+' 条）':'仅待核对（'+count+'）';
          pending.setAttribute('aria-pressed',String(filtered));
          populateRange();
          refreshLines();
        }
        pending.onclick=()=>{filtered=!filtered;updateFilter();};
        function stopSample(){
          if(!playing)return;
          playing.textContent=playing.dataset.label;
          playing=null;
          source?.stop();
          source=null;
        }
        dialog.addEventListener('close',()=>audio?.close(),{once:true});
        const cutHistory=[];
        const undoCut=review.querySelector('[data-undo-cut]');
        const rows=results.flatMap(({id,messages,samples},index)=>{
          const clip=all.find(c=>c.id===id);
          const origin='片段 '+(all.indexOf(clip)+1)+' · '+(ProjectMedia.find(clip.assetId)?.name||'视频');
          const clipKey=String(index+1);
          clipFilter.add(new Option(origin,clipKey));
          function makeRow(message){
            const from=Math.max(0,message.at-clip.from);
            const to=Math.min(clip.to-clip.from,message.speechEnd-clip.from);
            const pitch=bubblePitch(samples,from,to);
            const row=document.createElement('li');
            const at=document.createElement('button');
            at.type='button';
            at.textContent='▶ '+from.toFixed(2)+'s';
            at.dataset.label=at.textContent;
            at.onclick=()=>listenPart(at,from,to);
            async function listenPart(button,left,right){
              const at=button;
              const same=playing===at;
              stopSample();
              if(same)return;
              playing=at;
              at.textContent='停止';
              try{
                audio??=new AudioContext();
                await audio.resume();
                if(playing!==at||!dialog.open)return;
                const part=samples.subarray(Math.floor(left*16000),Math.ceil(right*16000));
                const buffer=audio.createBuffer(1,part.length,16000);
                buffer.copyToChannel(part,0);
                source=audio.createBufferSource();
                source.buffer=buffer;
                source.connect(audio.destination);
                source.onended=event=>{if(event.target===source)stopSample();};
                source.start();
              }catch{stopSample();say('无法试听此句，请检查音频。',true);}
            };
            const badge=document.createElement('button');
            badge.type='button';
            const keep=document.createElement('button');
            keep.type='button';
            keep.dataset.keep='';
            keep.textContent='确认';
            keep.setAttribute('aria-label','确认当前身份 · '+origin+' '+from.toFixed(2)+' 秒');
            const assign=(user,uncertain=false)=>{
              keep.hidden=!uncertain;
              badge.dataset.uncertain=String(uncertain);
              setChatSpeaker(message,user?'user':'char');
              badge.textContent=(user?'用户':'角色')+(uncertain?' ?':'');
              badge.dataset.role=message.role;
            };
            const resolve=user=>{
              const advance=!keep.hidden;
              remember();
              assign(user);
              updateFilter();
              if(!advance){badge.focus();return;}
              const current=rows.findIndex(item=>item.row===row);
              const needsCheck=item=>!item.row.hidden&&!item.keep.hidden;
              const next=rows.slice(current+1).find(needsCheck)||rows.find(needsCheck);
              (next?.keep||summary).focus();
            };
            badge.onclick=()=>resolve(message.role!=='user');
            keep.onclick=()=>resolve(message.role==='user');
            const text=document.createElement('span');
            if(all.length>1){
              const label=document.createElement('small');
              label.className='voice-origin';
              label.textContent=origin;
              label.title=origin;
              text.append(label);
            }
            const field=document.createElement('textarea');
            field.rows=1;
            field.setAttribute('aria-label',origin+' '+from.toFixed(2)+' 秒台词');
            field.value=message.text;
            field.oninput=()=>{
              message.text=field.value;
              if(batch.open){
                const index=rows.indexOf(item);
                for(const select of [firstLine,lastLine]){
                  const option=select.querySelector('option[value="'+(index+1)+'"]');
                  if(option)option.textContent=lineLabel(item,index);
                }
              }
              if(lastBatch.some(change=>change.field===field)){
                lastBatch=[];
                undoLines.disabled=true;
              }
              refreshLines();
            };
            const evidence=document.createElement('details');
            evidence.className='voice-evidence';
            const title=document.createElement('summary');
            title.textContent='音高依据';
            evidence.append(title);
            const timing=document.createElement('details');
            timing.className='voice-timing';
            timing.innerHTML=`<summary>分句与时间</summary>
              <small>先在台词中放置光标，再设置句内切点。调整会重置分配与替换的撤销记录。</small>
              <label>距句首（秒）<input type="number" data-offset step="0.001" min="0.001"></label>
              <div><button type="button" data-audition>试听后半句</button>
              <button type="button" data-cut>按光标拆句</button>
              <button type="button" data-join>合并下句</button></div>
              <small>与下一句的共用边界</small>
              <div><button type="button" data-move="-100">提前 0.1 秒</button>
              <button type="button" data-move="100">延后 0.1 秒</button></div>
              <small role="alert"></small>`;
            const offset=timing.querySelector('[data-offset]');
            const duration=Math.round((to-from)*1000);
            offset.max=String((duration-1)/1000);
            offset.value=String(Math.floor(duration/2)/1000);
            const warn=value=>{timing.querySelector('[role=alert]').textContent=value;};
            function cutPoint(){
              if(!offset.value||!offset.validity.valid||!Number.isFinite(duration)||duration<2){
                warn('切点须在句内，至少为两边各保留 1 毫秒。');
                return null;
              }
              warn('');
              return Math.round((message.at+offset.valueAsNumber)*1000)/1000;
            }
            const sample=timing.querySelector('[data-audition]');
            sample.dataset.label=sample.textContent;
            sample.onclick=()=>{
              const point=cutPoint();
              if(point!==null)listenPart(sample,point-clip.from,to);
            };
            function edit(action,delta=0){
              const pos=messages.indexOf(message);
              const following=messages[pos+1];
              if(message.at<clip.from||!(message.speechEnd>message.at&&message.speechEnd<=clip.to))
                return warn('本句时间超出片段或时长无效。');
              if(action==='cut'){
                const point=cutPoint();
                if(point===null)return;
                const cursor=field.selectionStart;
                const left=message.text.slice(0,cursor),right=message.text.slice(cursor);
                const boundary=new Intl.Segmenter().segment(message.text).containing(cursor);
                if(!left.trim()||!right.trim()||field.selectionEnd!==cursor||
                  boundary?.index!==cursor)
                  return warn('请在两个完整字符之间单击，前后都要有文字。');
                return change(1,[{...message,text:left,speechEnd:point},{...message,text:right,at:point}]);
              }
              if(!following)return warn('本片段没有下一句，无法跨片调整。');
              if(rows[rows.indexOf(item)+1]?.row.hidden)return warn('请先显示下一句再调整。');
              if(!(following.at>=message.speechEnd&&following.speechEnd>following.at&&following.speechEnd<=clip.to))
                return warn('相邻台词时间重叠或越界，未修改。');
              if(action==='join'){
                if(message.role!==following.role||message.speakerId!==following.speakerId)
                  return warn('身份不同，请先核对角色。');
                const space=/[a-zÀ-ž0-9]$/i.test(message.text)&&/^[a-zÀ-ž0-9]/i.test(following.text)?' ':'';
                return change(2,[{...message,text:message.text+space+following.text,speechEnd:following.speechEnd}]);
              }
              if(Math.abs(message.speechEnd-following.at)>1e-6)return warn('两句没有共用边界。');
              const point=(Math.round(following.at*1000)+delta)/1000;
              if(point<=message.at||point>=following.speechEnd)return warn('调整会使台词时长不足，未修改。');
              change(2,[{...message,speechEnd:point},{...following,at:point}]);
            }
            timing.querySelector('[data-cut]').onclick=()=>edit('cut');
            timing.querySelector('[data-join]').onclick=()=>edit('join');
            for(const button of timing.querySelectorAll('[data-move]'))button.onclick=()=>edit('move',Number(button.dataset.move));
            text.append(field,evidence,timing);
            row.append(at,badge,text,keep);
            const item={row,assign,pitch,message,badge,field,clipKey,keep,evidence,result:results[index]};
            function change(remove,after){
              const start=rows.indexOf(item);
              const before=rows.slice(start,start+remove);
              const updated=after.map((m,i)=>{
                const fresh=makeRow(m);
                fresh.assign(m.role==='user',remove!==after.length||before[i].badge.dataset.uncertain==='true');
                describePitch(fresh);
                return fresh;
              });
              cutHistory.push({before,updated,messages,snapshot:JSON.stringify(after)});
              if(cutHistory.length>20)cutHistory.shift();
              replaceRows(before,updated,messages);
            }
            return item;
          }
          return messages.map(makeRow);
        });
        function replaceRows(oldItems,newItems,messages){
          stopSample();
          const index=rows.indexOf(oldItems[0]);
          const pos=messages.indexOf(oldItems[0].message);
          messages.splice(pos,oldItems.length,...newItems.map(item=>item.message));
          rows.splice(index,oldItems.length,...newItems);
          oldItems[0].row.before(...newItems.map(item=>item.row));
          oldItems.forEach(item=>item.row.remove());
          history.length=0;
          undo.disabled=true;
          lastBatch=[];
          undoLines.disabled=true;
          undoCut.hidden=!cutHistory.length;
          filtered=false;
          clipFilter.value=newItems[0].clipKey;
          updateFilter();
          const panel=newItems[0].row.querySelector('.voice-timing');
          panel.open=true;
          newItems[0].field.focus();
        }
        undoCut.onclick=()=>{
          const entry=cutHistory.at(-1);
          if(!entry)return;
          if(entry.snapshot!==JSON.stringify(entry.updated.map(item=>item.message))&&
             !confirm('这些台词在调整后又被修改过。撤销分句也会还原这些台词的文字和身份，继续吗？'))return;
          cutHistory.pop();
          replaceRows(entry.updated,entry.before,entry.messages);
        };
        const find=review.querySelector('[data-find-line]');
        const replacement=review.querySelector('[data-replacement]');
        const replace=review.querySelector('[data-replace-lines]');
        const undoLines=review.querySelector('[data-undo-lines]');
        const prev=review.querySelector('[data-prev-line]');
        const next=review.querySelector('[data-next-line]');
        let hits=[],cursor=-1,lastBatch=[];
        function refreshLines(){
          const invalid=rows.filter(item=>item.result.include&&!item.message.text.trim());
          if(invalid.some(item=>item.row.hidden)){
            clipFilter.value="";
            filtered=false;
            return updateFilter();
          }
          start.disabled=updateScope()||invalid.length>0;
          review.querySelector('[data-line-error]').textContent=invalid.length?
            '有 '+invalid.length+' 句为空，请补全后应用。':'';
          hits=[];
          cursor=-1;
          for(const item of rows){
            const {row,field,message}=item;
            field.setAttribute('aria-invalid',String(!message.text.trim()));
            const match=!row.hidden&&!!find.value&&message.text.includes(find.value);
            row.classList.toggle('voice-match',match);
            row.classList.remove('voice-current');
            if(match)hits.push(item);
          }
          prev.disabled=next.disabled=!hits.length;
          replace.textContent='替换 '+hits.length+' 句';
          replace.disabled=!hits.length||!replacement.value.trim()||find.value===replacement.value;
          showCount();
        }
        function showCount(){
          const scope=filtered?'仅待核对':clipFilter.value?'当前片段':'全部预览';
          review.querySelector('[data-find-count]').textContent=scope+' · '+(cursor<0?
            '匹配 '+hits.length+' 句':'第 '+(cursor+1)+' / '+hits.length+' 句')+' · 区分大小写';
        }
        function jump(direction){
          if(!hits.length)return;
          hits[cursor]?.row.classList.remove('voice-current');
          cursor=cursor<0?(direction>0?0:hits.length-1):(cursor+direction+hits.length)%hits.length;
          const {row,field}=hits[cursor];
          row.classList.add('voice-current');
          row.scrollIntoView({block:'nearest'});
          const offset=field.value.indexOf(find.value);
          field.setSelectionRange(offset,offset+find.value.length);
          showCount();
        }
        find.oninput=replacement.oninput=refreshLines;
        find.onkeydown=event=>{
          if(!event.isComposing&&event.key==='Enter'){
            event.preventDefault();
            jump(event.shiftKey?-1:1);
          }
        };
        prev.onclick=()=>jump(-1);
        next.onclick=()=>jump(1);
        replace.onclick=()=>{
          lastBatch=hits.map(({message,field})=>({message,field,before:message.text}));
          for(const {message,field,before} of lastBatch){
            field.value=message.text=before.replaceAll(find.value,()=>replacement.value);
          }
          undoLines.disabled=false;
          populateRange();
          refreshLines();
        };
        undoLines.onclick=()=>{
          for(const {message,field,before} of lastBatch)field.value=message.text=before;
          lastBatch=[];
          undoLines.disabled=true;
          populateRange();
          refreshLines();
        };
        const pitches=rows.map(r=>r.pitch).filter(Boolean);
        const low=Math.min(...pitches),high=Math.max(...pitches);
        const threshold=low<170&&high>180&&high-low>45?(low+high)/2:170;
        function describePitch({pitch,evidence}){
          evidence.append(pitch?
            '估算中位音高 '+Math.round(pitch)+' Hz，自动分配分界约 '+Math.round(threshold)+' Hz。'+
            (Math.abs(pitch-threshold)<15?'接近分界，建议试听。':'音高仅供参考。'):
            '采样不足，无法估算音高，请试听核对。');
        }
        rows.forEach(describePitch);
        const distribute=()=>{rows.forEach(({assign,pitch},index)=>{
          if(mode.value==='all')return assign(false);
          if(mode.value==='alternate')return assign(index%2===1);
          assign(!!pitch&&((pitch<threshold)===(mode.value==='female')), !pitch||Math.abs(pitch-threshold)<15);
        });updateFilter();};
        distribute();
        mode.onchange=()=>{remember();lastMode=mode.value;distribute();};
        review.querySelector('[data-swap]').onclick=()=>{
          remember();
          rows.forEach(({assign,message,badge})=>assign(message.role!=='user',badge.dataset.uncertain==='true'));
        };
        review.querySelector('ol').replaceChildren(...rows.map(r=>r.row));
        review.hidden=false;
      }catch(error){
        results=null;
        review.hidden=true;
        if(dialog.open)say(/network|failed to fetch|load|超时/i.test(error.message)
          ? '无法下载识别组件或模型。请确认 Frame 能正常打开后重试，或导入 SRT 字幕。原有气泡不变。'
          : error.message,true);
      }finally{
        running=false;
        if(!results)start.disabled=false;
        dialog.querySelector('[data-close]').textContent=results?'取消应用':'关闭';
        if(!results){start.textContent=startLabel();range.disabled=dialog.querySelector('[data-language]').disabled=false;}
      }
    };
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{if(running)BackgroundMedia.cancel();dialog.remove();},{once:true});
    document.body.append(dialog);
    dialog.showModal();
  }

  const mac=/Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform||navigator.platform);
  for(const [name,label,shortcut] of [['undo','撤销',mac?'⌘Z':'Ctrl+Z'],['redo','重做',mac?'⇧⌘Z':'Ctrl+Shift+Z'],['delete-message','删除气泡','Delete / Backspace']]){
    const button=bar.querySelector('[data-story-command="'+name+'"]');
    button.title=label+'（'+shortcut+'）';
    button.setAttribute('aria-keyshortcuts',name==='delete-message'?'Delete Backspace':(mac?'Meta':'Control')+(name==='redo'?'+Shift':'')+'+Z');
  }
  document.addEventListener('keydown',event=>{
    if(event.isComposing||event.defaultPrevented||exporting||event.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
    if(state.module==='chat'&&(event.metaKey||event.ctrlKey)&&event.shiftKey&&event.key.toLowerCase()==='f'){
      event.preventDefault();searchDialogue();return;
    }
    const timelineShortcut=state.module!=='call'&&event.target.closest?.('main > .timeline');
    if(event.code==='Space'&&(!event.target.closest?.('button')||timelineShortcut)){
      event.preventDefault();
      if(!event.repeat)$('#play').click();
    }
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){
      event.preventDefault();
      command(event.shiftKey?'redo':'undo');
    }else if(!mac&&event.ctrlKey&&!event.altKey&&event.key.toLowerCase()==='y'){
      event.preventDefault();
      command('redo');
    }
    if(state.module!=='chat')return;
    if(['Delete','Backspace'].includes(event.key)&&focus&&editable()){
      event.preventDefault();
      if (focus.kind === 'pause') command('delete');
      else if(focus.kind==='message')command('delete-message');
      else deleteClip();
    }
  });

  function paintGuide(ctx){
    if(!layerDrag)return;
    ctx.save();
    ctx.strokeStyle='#ccbaff';
    ctx.lineWidth=3;
    ctx.setLineDash([12,8]);
    ctx.beginPath();
    ctx.moveTo(540,120);
    ctx.lineTo(540,1750);
    ctx.moveTo(20,960);
    ctx.lineTo(1060,960);
    ctx.stroke();
    ctx.restore();
  }

  let layerDrag = null;
  function startLayer(event, hit, p, position) {
    record();
    stop();
    const group = hit.group;
    layerDrag = { pointer:event.pointerId, group, p, hit, position,
      x:p[group + 'X'] || 0, y:p[group + 'Y'] || 0 };
    canvas.setPointerCapture(event.pointerId);
    return true;
  }
  function moveLayer(event, position) {
    if (layerDrag?.pointer !== event.pointerId) return false;
    const { p, group, hit, x, y, position:from } = layerDrag;
    p[group + 'X'] = x + clamp(position.x - from.x, 18 - hit.x, Math.max(18 - hit.x, 1062 - hit.x - hit.w));
    p[group + 'Y'] = y + clamp(position.y - from.y, 150 - hit.y, Math.max(150 - hit.y, 1720 - hit.y - hit.h));
    draw();
    return true;
  }
  function endLayer(event) {
    if (layerDrag?.pointer !== event.pointerId) return false;
    if (event.type === 'pointerup') persist();
    else {
      layerDrag.p[layerDrag.group + 'X'] = layerDrag.x;
      layerDrag.p[layerDrag.group + 'Y'] = layerDrag.y;
    }
    layerDrag = null;
    draw();
    return true;
  }

  let lastWidth=0;
  new ResizeObserver(() => {
    const width=viewport.clientWidth;
    if(!editorReady||drag||width===lastWidth)return;
    if(!viewport.scrollLeft)fitDesktopTimeline();
    lastWidth=width;
    render();
  }).observe(viewport);
  const clearPreview = () => { preview = null; };
  return { matchingSelection:messageTarget,matchingTime,matchingTargets,matchingTarget,applyScriptMatch,recordCast,recordCopy:record,writerTarget,applyWriter,applyTranscript,render, playhead, refresh, reset, point, clearPreview, insertOverlay, recognizeDialog, addAsset, selectClip, addImage, addVideo, stepAttachment, paintGuide, startLayer, moveLayer, endLayer };
})();
