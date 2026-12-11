'use strict';
const InboxStudio=(()=>{
 let current=0;
 const selected=()=>{const rows=InboxList.ensure();current=Math.max(0,Math.min(current,rows.length-1));return rows[current];};
 function select(index){current=index;editor();Workspace.show('properties');}
 function editorHTML(){
  const rows=InboxList.ensure(),row=selected();
  return `<div class="inbox-choices" role="group" aria-label="选择会话">${rows.map((item,i)=>`<button type="button" data-inbox-select="${i}" aria-pressed="${i===current}" title="${esc(item.name)}">${rolePicture(item.image,item.crop)}<span class="role-name">${esc(item.name.split(' ')[0]||'未命名')}</span></button>`).join('')}</div><div class="asset-actions"><button data-inbox-action="add">＋ 添加会话</button><button data-inbox-action="defaults">恢复默认预设</button></div>`+(row?`<section class="inbox-row" data-inbox-id="${esc(row.id)}"><h2>单条会话</h2><div class="role-edit-top">${rolePicture(row.image,row.crop)}<label>角色姓名<input data-inbox-field="name" maxlength="120" value="${esc(row.name)}"></label></div><div class="asset-actions role-edit-actions"><label class="role-choose">换头像<input type="file" accept="image/*" data-inbox-image aria-label="会话头像"></label><button data-inbox-action="crop" ${row.image?'':'disabled'}>裁剪头像</button><button data-inbox-action="asset">从素材区换图</button><button data-inbox-action="share" ${row.image?'':'disabled'}>加入项目素材</button><button data-inbox-action="clear" ${row.image?'':'disabled'}>移除头像</button></div><label>最近一条消息<textarea data-inbox-field="message" maxlength="2000">${esc(ScreenLocale.copy(row,'message',ScreenLocale.locale(state,'inbox')))}</textarea></label><label>日期 / 时间<input data-inbox-field="date" maxlength="24" value="${esc(row.date)}"></label>${state.inboxStyle==='ch'?`<label>故事徽标数字<input type="number" min="0" max="99" step="1" data-inbox-field="storyCount" value="${InboxList.storyCount(row.storyCount)}"><small class="subtle">填 0 可隐藏</small></label>`:''}<label class="check"><input type="checkbox" data-inbox-field="unread" ${row.unread?'checked':''}> 这条未读</label><div class="asset-actions"><button data-inbox-action="up" ${current===0?'disabled':''}>上移</button><button data-inbox-action="down" ${current===rows.length-1?'disabled':''}>下移</button><button data-inbox-action="delete">删除会话</button></div></section>`:'<p class="subtle">暂无会话，点击「添加会话」开始。</p>');
 }
 function pageHTML(){return `<h2>页面与滑动</h2>${field('播放时长 / 秒','duration',state.duration,'number')}<label>滑动方式<select data-key="inboxScrollMode">${[['native','模拟真人滑动'],['linear','匀速滑动'],['still','静止展示']].map(([id,name])=>`<option value="${id}" ${id===(state.inboxScrollMode||'native')?'selected':''}>${name}</option>`).join('')}</select></label><label class="check"><input type="checkbox" data-key="inboxUnread" ${state.inboxUnread!==false?'checked':''}> ${state.inboxStyle==='ch'?'突出未读会话':'显示未读红点'}</label>${backgroundHTML()}${field('状态栏时间','statusTime',state.statusTime||'9:41')}<p class="subtle">可在预览画面内滚轮浏览或按住拖动。手动浏览不改变录屏动画；点击播放、拖动进度条或打开导出后回到时间轴画面。</p>`;}
 function backgroundHTML(){return `<label>背景颜色<input type="color" data-key="browseBackground" value="${/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011'}"></label><p class="subtle">主页双列流与会话列表共用此背景颜色。</p>`;}
 function applyImage(asset){const row=selected();if(!row){toast('请先添加会话');return;}row.image=asset.image;delete row.crop;Workspace.returnPreview();editor();update();}
 function init(){
  const root=$('#editor');
  root.addEventListener('input',event=>{if(state.module!=='inbox'||exporting)return;const field=event.target.dataset.inboxField,row=selected();if(!field||!row)return;if(field==='message')ScreenLocale.setCopy(row,field,ScreenLocale.locale(state,'inbox'),event.target.value);else if(field==='storyCount')row.storyCount=InboxList.storyCount(event.target.value);else row[field]=field==='unread'?event.target.checked:event.target.value;const chip=root.querySelector(`[data-inbox-select="${current}"] .role-name`);if(chip){chip.textContent=row.name.split(' ')[0]||'未命名';chip.parentElement.title=row.name;}queueInputUpdate();});
  root.addEventListener('change',async event=>{if(state.module!=='inbox'||exporting||!event.target.hasAttribute('data-inbox-image'))return;const owner=state,row=selected(),file=event.target.files[0];if(!row||!file)return;try{const image=await readImage(file,true);if(state!==owner||!state.inboxRows.includes(row)||exporting)return;row.image=image;delete row.crop;editor();update();}catch(error){toast(error.message);}});
  root.addEventListener('click',async event=>{
   const b=event.target.closest('button');if(!b||state.module!=='inbox'||exporting)return;
   if(b.dataset.inboxSelect!==undefined){select(Number(b.dataset.inboxSelect));return;}
   const action=b.dataset.inboxAction;if(!action)return;const rows=InboxList.ensure(),row=selected();
   if(action==='share'&&row?.image){Workspace.shareImage(row.image,row.name+' 头像');return;}
   if(action==='asset'){Workspace.show('assets');return;}
   if(action==='crop'&&row?.image){const owner=state,src=row.image;try{const crop=await chooseImageComposition(src,'avatar',row.crop);if(crop&&state===owner&&state.inboxRows.includes(row)&&row.image===src&&!exporting){row.crop=crop;if(state.module==='inbox')editor();update();}}catch(error){toast(error.message);}return;}
   if(action==='add'){if(rows.length>=100){toast('最多 100 条会话');return;}rows.push({id:'inbox-'+crypto.randomUUID(),name:'新角色',message:'请输入消息',date:'',image:'',unread:false,storyCount:0});current=rows.length-1;}
   else if(action==='defaults'){if(!confirm('恢复默认预设会替换当前会话，是否继续？'))return;state.inboxRows=InboxList.defaults();current=0;}
   else if(action==='delete'&&row){rows.splice(current,1);current=Math.min(current,rows.length-1);}
   else if(action==='clear'&&row){row.image='';delete row.crop;}
   else if((action==='up'||action==='down')&&row){const to=current+(action==='up'?-1:1);if(to<0||to>=rows.length)return;[rows[current],rows[to]]=[rows[to],rows[current]];current=to;}
   else return;
   PreviewBrowse.reset();editor();update();
  });
  canvas.addEventListener('click',event=>{if(state.module!=='inbox'||exporting)return;const p=previewPoint(event),hit=bubbleHits.find(h=>h.inbox!==undefined&&p.x>=h.x&&p.x<=h.x+h.w&&p.y>=h.y&&p.y<=h.y+h.h);if(hit)select(hit.inbox);});
 }
 return {editorHTML,pageHTML,backgroundHTML,select,applyImage,selected,init};
})();
