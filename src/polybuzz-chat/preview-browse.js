'use strict';
// Temporary viewport state only. Never written into a project or export options.
const PreviewBrowse=(()=>{
 let view=null,drag=null,inertia=0,suppressUntil=0;
 const enabled=()=>!presetPreviewPage&&!exporting&&!$('#exportDialog').open&&!canvas.hidden&&['home','inbox'].includes(state.module);
 function metrics(){
  const o=exportView?opts():compositionOpts();
  if(state.module==='inbox')return InboxList.layout(time,state,o);
  if(state.homeStyle==='ch')return CHStyle.homeLayout(ctx,time,o);
  if(state.homeStyle==='co')return COStyle.homeLayout(ctx,time,o);
  return HomeExplore.layout(ctx,o.nav?(state.homeSearchMode==='expanded'?400:306):24,o.input?1784:1898,time);
 }
 function reset(){cancelAnimationFrame(inertia);inertia=0;view=null;drag=null;canvas.classList.remove('browse-dragging');}
 function offset(){
  if(!view||view.owner!==state||view.module!==state.module)return undefined;
  return Math.max(0,Math.min(metrics().overflow,view.value));
 }
 function set(value){const m=metrics();view={owner:state,module:state.module,value:Math.max(0,Math.min(m.overflow,value))};draw();}
 function current(){return offset()??metrics().shift;}
 function glide(velocity){
  const owner=state,module=state.module;let stamp=performance.now();
  const step=now=>{
   if(!enabled()||state!==owner||state.module!==module||playing)return;
   const dt=Math.min(40,now-stamp);stamp=now;const before=current();set(before+velocity*dt);velocity*=Math.pow(.91,dt/16.67);
   if(Math.abs(velocity)>.015&&Math.abs(current()-before)>.01)inertia=requestAnimationFrame(step);
  };
  inertia=requestAnimationFrame(step);
 }
 function finish(event){
  if(!drag||event.pointerId!==drag.id)return;
  const previous=drag;drag=null;canvas.classList.remove('browse-dragging');
  if(previous.moved){suppressUntil=performance.now()+400;if(event.type==='pointerup'&&performance.now()-previous.last<100)glide(previous.velocity);}
 }
 canvas.addEventListener('wheel',event=>{
  if(!enabled())return;event.preventDefault();cancelAnimationFrame(inertia);stop();
  const m=metrics(),scale=1920/Math.max(1,canvas.getBoundingClientRect().height),unit=event.deltaMode===1?18:event.deltaMode===2?canvas.clientHeight:1;
  if(m.overflow<=0)return;set(current()+event.deltaY*unit*scale*(state.module==='inbox'?1.2:1));
 },{passive:false});
 canvas.addEventListener('pointerdown',event=>{
  if(!enabled()||event.button!==0||!event.isPrimary)return;cancelAnimationFrame(inertia);
  const point=previewPoint(event);drag={id:event.pointerId,y:point.y,start:point.y,offset:current(),moved:false,last:performance.now(),velocity:0};canvas.setPointerCapture(event.pointerId);
 });
 canvas.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  if(!enabled()){reset();return;}
  const p=previewPoint(event),now=performance.now();
  if(!drag.moved&&Math.abs(p.y-drag.start)<12)return;
  if(!drag.moved){stop();drag.moved=true;canvas.classList.add('browse-dragging');}
  const dt=Math.max(8,now-drag.last);drag.velocity=.25*drag.velocity+.75*(drag.y-p.y)/dt;
  set(drag.offset+drag.start-p.y);drag.y=p.y;drag.last=now;
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,finish);
 canvas.addEventListener('click',event=>{if(performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();}},{capture:true});
 for(const id of ['play','seek','topExport','exportPlay','exportScrub'])$('#'+id)?.addEventListener('pointerdown',()=>{if(enabled())reset();},{capture:true});
 return {offset,reset};
})();
InboxStudio.init();
