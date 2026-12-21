'use strict';

// Store only changed top-level fields. Media files stay in the existing media cache.
const ProjectHistory = (() => {
  const dialog = $('#projectHistory');
  const buttons = name => document.querySelectorAll('[data-history="'+name+'"],[data-story-command="'+name+'"]');
  let entries=[], cursor=0, current, busy=false, db, group, lastInput, revision=0;
  const draftKey='frame-polybuzz-chat-v1';
  const encode = () => new Map(Object.keys(state).map(k=>[k,JSON.stringify(state[k])]));
  function syncButtons(){
    for(const b of buttons('undo')) b.disabled=busy||cursor===0;
    for(const b of buttons('redo')) b.disabled=busy||cursor===entries.length;
    $('#historyList').disabled=busy;
  }
  function describe(keys,prev,next){
    if(keys.includes('module'))return '切换制作模块';
    if(keys.includes('assets'))return '编辑项目素材';
    if(keys.includes('sequence'))return '调整时间轴';
    if(keys.includes('messages')){
      const count=m=>JSON.parse(m.get('messages')||'[]').length;
      const delta=count(next)-count(prev);
      return delta>0?'添加气泡':delta<0?'删除气泡':'编辑台词或气泡';
    }
    if(keys.includes('name'))return '修改项目名称';
    if(keys.includes('story'))return '编辑互动或文字片段';
    if(keys.some(k=>/background|video/i.test(k)))return '修改背景';
    if(keys.some(k=>/avatar|character|roles/i.test(k)))return '编辑角色';
    return '调整样式或项目设置';
  }
  function unavailable(){
    db=null;
    $('#historyNotice').textContent='历史仅在本次页面打开期间可用';
  }
  function save(){
    if(!db)return;
    try{
      const tx=db.transaction('history','readwrite');
      tx.onabort=unavailable;
      tx.objectStore('history').put({entries,cursor,draft:JSON.stringify(state)},'active');
    }catch{ unavailable(); }
  }
  function start(){
    if(presetPreviewPage)return;
    current=encode();
    syncButtons();
    try{
      const draft=localStorage.getItem(draftKey);
      const request=indexedDB.open('frame-chat-history',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('history');
      request.onerror=unavailable;
      request.onsuccess=()=>{
        db=request.result;
        const read=db.transaction('history').objectStore('history').get('active');
        read.onerror=unavailable;
        read.onsuccess=()=>{
          if(revision){save();return;}
          if(draft && read.result?.draft===draft){
            ({entries,cursor}=read.result);
            syncButtons();
          }
        };
      };
    }catch{unavailable();}
  }
  function capture(){
    if(!current||busy)return;
    const next=encode();
    const keys=[...new Set([...current.keys(),...next.keys()])].filter(k=>current.get(k)!==next.get(k));
    if(!keys.length)return;
    const now=Date.now();
    const merge=group && lastInput===group && cursor && cursor===entries.length && now-entries[cursor-1].at<900
      && keys.every(key=>entries[cursor-1].changes.has(key));
    entries.length=cursor;
    const entry=merge?entries[cursor-1]:{label:describe(keys,current,next),changes:new Map()};
    for(const key of keys){
      const before=entry.changes.has(key)?entry.changes.get(key)[0]:current.get(key);
      entry.changes.set(key,[before,next.get(key)]);
    }
    entry.at=now;
    if(!merge)entries.push(entry);
    if(entries.length>40)entries.shift();
    cursor=entries.length;
    lastInput=group;
    current=next;
    revision++;
    syncButtons();
    save();
  }
  function reset(){
    if(!current)return;
    entries=[];cursor=0;current=encode();revision++;lastInput=null;
    syncButtons();save();
  }
  async function jump(target){
    if(busy||exporting||BackgroundMedia.busy||target===cursor||target<0||target>entries.length)return;
    busy=true;
    syncButtons();
    const next=structuredClone(state);
    try{
      const forward=target>cursor;
      for(let i=cursor;i!==target;i+=forward?1:-1){
        for(const [key,pair] of entries[forward?i:i-1].changes){
          const value=pair[forward?1:0];
          if(value===undefined)delete next[key];
          else Object.defineProperty(next,key,{value:JSON.parse(value),writable:true,enumerable:true,configurable:true});
        }
      }
      const reload=next.videoKey!==state.videoKey||next.videoName!==state.videoName;
      const assets=JSON.stringify(next.assets)!==current.get('assets');
      ScreenLanguage.cancel();
      if(reload)BackgroundMedia.clear(true,true);
      const position=time;
      const scroll=$('#storyViewport').scrollLeft;
      const sameModule=state.module===next.module;
      state=next;
      resetProjectView();
      if(sameModule){
        time=Math.min(position,total());
        $('#storyViewport').scrollLeft=scroll;
        sync();
      }
      cursor=target;
      await Promise.all([reload&&BackgroundMedia.restore(),StoryMedia.restore(),assets&&ProjectMedia.restore()]);
    }finally{
      busy=false;current=encode();revision++;lastInput=null;
      persist();syncButtons();save();
    }
  }
  function step(delta){flushDraftSave();return jump(cursor+delta);}
  function show(){
    flushDraftSave();
    const list=$('#historyRows');
    list.replaceChildren();
    for(let i=entries.length;i>=0;i--){
      const row=document.createElement('button');
      const entry=entries[i-1];
      row.textContent=(i===cursor?'✓ 当前 · ':'')+(entry?entry.label+'　'+new Date(entry.at).toLocaleTimeString():'最早保留的状态');
      row.disabled=i===cursor;
      row.onclick=()=>{dialog.close();jump(i);};
      list.append(row);
    }
    dialog.showModal();
  }
  document.addEventListener('input',e=>{group=e.target.matches('input,textarea')?e.target:null;},true);
  document.addEventListener('focusout',()=>{group=lastInput=null;},true);
  document.addEventListener('pointerdown',()=>{flushDraftSave();group=lastInput=null;},true);
  $('#historyList').onclick=show;
  $('#historyBack').onclick=()=>step(-1);
  $('#historyForward').onclick=()=>step(1);
  window.addEventListener('DOMContentLoaded',start);
  return {capture,reset,step,syncButtons};
})();

window.frameHistory=ProjectHistory;
