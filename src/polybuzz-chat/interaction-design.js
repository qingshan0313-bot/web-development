'use strict';
/* Canvas-only interaction design: preview and exports share the same drawing path. */
const InteractionDesign = (() => {
  const layouts=[['stack','经典纵排'],['duel','左右对决'],['bottom','底部选择面板'],['modal','居中弹窗'],['headline','大字提问']];
  const themes=[['classic','经典剧情','清楚醒目的实体按钮'],['ethereal','轻透乙女','薄透选项条与柔光'],['gothic','暗金哥特','尖角金属与对称纹饰'],['palace','华丽宫廷','象牙白与珠光框饰'],['letter','玫瑰书信','信纸折角与封蜡'],['journal','手账便签','便签胶带与手绘圈选'],['comic','漫画分镜','粗轮廓与漫画网点'],['pixel','像素游戏','阶梯边缘与像素箭头'],['neon','霓虹系统','切角线框与扫描光'],['dossier','悬疑档案','档案标签与印章']];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const num=(v,d,a,b)=>clamp(Number.isFinite(+v)?+v:d,a,b);
  function settings(p){
    const d=p.design||{};
    const one=(key,values,def)=>values.includes(d[key])?d[key]:def;
    const color=(key,def)=>/^#[0-9a-f]{6}$/i.test(d[key]||'')?d[key]:def;
    return {v:1,layout:one('layout',layouts.map(x=>x[0]),'stack'),theme:one('theme',themes.map(x=>x[0]),'classic'),
      showPrompt:d.showPrompt!==false,titleSize:num(d.titleSize,58,28,110),fontSize:num(d.fontSize,44,24,72),
      weight:one('weight',['400','500','600','700'],'500'),align:one('align',['center','left'],'center'),
      width:num(d.width,856,440,960),gap:num(d.gap,26,8,80),radius:num(d.radius,28,0,60),opacity:num(d.opacity,94,20,100),
      accent:color('accent','#a58aff'),ink:color('ink','#ffffff'),customColors:!!d.customColors,
      position:one('position',['center','lower'],'center'),entry:one('entry',['question','together','stagger'],'question'),
      motion:one('motion',['fade','rise','pop','none'],'rise'),entryDuration:num(d.entryDuration,.24,0,1.2),
      questionDelay:num(d.questionDelay,.4,0,3),stagger:num(d.stagger,.12,0,.6),
      pointer:one('pointer',['none','hand','mouse'],'none'),check:d.check!==false,
      showNav:!!d.showNav,showInput:!!d.showInput,showChat:!!d.showChat,
      sendBubble:!!d.sendBubble, soundEnter:one('soundEnter',['none','soft','click','chime','paper','digital'],'none'),
      soundClick:one('soundClick',['none','soft','click','chime','paper','digital'],'none'),
      soundResult:one('soundResult',['none','soft','click','chime','paper','digital'],'none'),
      volume:num(d.volume,45,0,100),audioMode:one('audioMode',['play','duck','mute'],p.mute?'mute':'play')};
  }
  function cues(p){
    const d=settings(p),dur=p.duration,anim=d.motion==='none'?0:d.entryDuration;
    const prompt=d.showPrompt?num(p.cue?.prompt,.1,0,Math.max(0,dur-.5)):0;
    const optionStart=d.entry==='together'||!d.showPrompt?prompt:prompt+d.questionDelay;
    const options=p.mode==='text'?dur:num(p.cue?.options,optionStart,prompt,Math.max(prompt,dur-.4));
    const all=options+anim+(d.entry==='stagger'?Math.max(0,p.options.length-1)*d.stagger:0);
    const wantsFeedback=p.result!=='none'||d.sendBubble;
    const tail=wantsFeedback?.85:.35;
    const maxClick=Math.max(all,dur-tail);
    const click=p.mode==='choose'?clamp(p.cue?.click??Math.max(all+1.2,dur*.56),all,maxClick):dur;
    const result=clamp(p.cue?.result??Math.max(click+.4,dur*.76),click+.25,Math.max(click+.25,dur-.24));
    return {prompt,options,click,result,all,conflict:all>dur-tail+.001};
  }
  function defaults(){return {...settings({}),soundClick:'click'};}
  const palettes={
    classic:['#704ed0','#241c38','#fff','#c5adff'],ethereal:['#d7c5ff','#332d49','#fff','#e9ddff'],
    gothic:['#c49a50','#17141d','#f4e4c4','#e8c375'],palace:['#b69963','#f6eee0','#4a3954','#9466a8'],
    letter:['#a4465d','#f5e8d3','#563b3e','#a4465d'],journal:['#74639a','#ffefb4','#403947','#8775b4'],
    comic:['#ffdb45','#f5f2ec','#181723','#ec4265'],pixel:['#89ebb9','#152a39','#e3ffee','#89ebb9'],
    neon:['#71f6f3','#101e35','#ddffff','#d68cff'],dossier:['#ba333b','#e8dfcc','#2b2928','#b0333b']};
  function font(d,size,title=false){
    const latin=/^(gothic|palace|letter)$/.test(d.theme)?'Georgia,"Noto Serif CJK SC",serif':
      /^(pixel|dossier|neon)$/.test(d.theme)?'"Courier New",monospace':d.theme==='journal'?'"Comic Sans MS","Noto Sans CJK SC",sans-serif':
      typeof ScreenLocale!=='undefined'?ScreenLocale.fontFamily(state,'chat'):'Arial,sans-serif';
    return `${title?'600':d.weight} ${size}px ${latin}`;
  }
  function rows(c,s,w,d,size,title=false){
    c.font=font(d,size,title);const out=[];
    for(const line of String(s).split('\n')){let row='';for(const token of line.match(/\S+\s*|\s+/gu)||['']){
      if(c.measureText(row+token).width<=w){row+=token;continue;}
      if(row){out.push(row.trimEnd());row='';}
      if(c.measureText(token).width<=w){row=token;continue;}
      for(const ch of token){if(c.measureText(row+ch).width>w&&row){out.push(row);row='';}row+=ch;}
    }out.push(row.trimEnd());}return out;
  }
  function path(c,x,y,w,h,cut=12){c.beginPath();c.moveTo(x+cut,y);c.lineTo(x+w-cut,y);c.lineTo(x+w,y+cut);c.lineTo(x+w,y+h-cut);c.lineTo(x+w-cut,y+h);c.lineTo(x+cut,y+h);c.lineTo(x,y+h-cut);c.lineTo(x,y+cut);c.closePath();}
  function pixelPath(c,x,y,w,h){
    const k=9;c.beginPath();c.moveTo(x+2*k,y);c.lineTo(x+w-2*k,y);c.lineTo(x+w-2*k,y+k);c.lineTo(x+w-k,y+k);c.lineTo(x+w-k,y+2*k);c.lineTo(x+w,y+2*k);c.lineTo(x+w,y+h-2*k);c.lineTo(x+w-k,y+h-2*k);c.lineTo(x+w-k,y+h-k);c.lineTo(x+w-2*k,y+h-k);c.lineTo(x+w-2*k,y+h);c.lineTo(x+2*k,y+h);c.lineTo(x+2*k,y+h-k);c.lineTo(x+k,y+h-k);c.lineTo(x+k,y+h-2*k);c.lineTo(x,y+h-2*k);c.lineTo(x,y+2*k);c.lineTo(x+k,y+2*k);c.lineTo(x+k,y+k);c.lineTo(x+2*k,y+k);c.closePath();
  }
  function shape(c,x,y,w,h,r,fill,stroke,lw=2,cut=false){
    c.lineWidth=lw;if(cut==='pixel')pixelPath(c,x,y,w,h);else if(cut)path(c,x,y,w,h,r);else {c.beginPath();c.roundRect(x,y,w,h,r);}
    if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}
  }
  function diamond(c,x,y,r,color){c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.strokeStyle=color;c.lineWidth=2;c.stroke();}
  function label(c,s,x,y,size,color,d,title=false,align='center'){c.font=font(d,size,title);c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y);}
  function geometry(c,p){
    const d=settings(p),duel=d.layout==='duel'&&p.options.length===2;
    const w=d.width,buttonW=duel?(w-d.gap)/2:w,titleSize=d.layout==='headline'?Math.max(80,d.titleSize):d.titleSize;
    const titleRows=d.showPrompt&&p.prompt?rows(c,p.prompt,w-60,d,titleSize,true):[];
    const titleH=titleRows.length*titleSize*1.24;
    const opts=p.mode==='text'?[]:p.options.map(s=>({rows:rows(c,s,buttonW-116,d,d.fontSize)}));
    let h=Math.max(108,...opts.map(item=>item.rows.length*d.fontSize*1.3+54));
    if(duel)h=Math.max(164,h);
    const optionsH=opts.length?(duel?h:opts.length*h+(opts.length-1)*d.gap):0;
    const between=titleH&&optionsH?46:0;
    const contentH=titleH+between+optionsH;
    const panel=d.layout==='bottom'||d.layout==='modal';
    const areaBottom=d.showInput?1695:1830,areaTop=d.showNav?235:170;
    const maxHeight=areaBottom-areaTop-(panel?120:0),scale=Math.min(1,maxHeight/Math.max(1,contentH));
    const totalH=contentH*scale;
    let top=d.layout==='bottom'?areaBottom-totalH-44:d.position==='lower'?areaBottom-totalH-65:(areaTop+areaBottom-totalH)/2;
    top=clamp(top+(p.groupY||0),areaTop+45,Math.max(areaTop+45,areaBottom-totalH-45));
    const cx=clamp(540+(p.groupX||0),w*scale/2+30,1050-w*scale/2);
    return {d,w,h,titleSize,titleRows,titleH,optionsH,between,opts,duel,contentH,scale,top,cx,panel};
  }
  function drawButton(c,x,y,w,h,d,selected,phase,index){
    let [accent,bg,ink,bright]=palettes[d.theme];if(d.customColors){accent=d.accent;ink=d.ink;bright=d.accent;}
    c.save();c.globalAlpha*=d.opacity/100;
    const t=d.theme;
    if(selected){c.shadowColor=bright;c.shadowBlur=['ethereal','neon','palace'].includes(t)?24:0;}
    const fill=selected?accent:bg,edge=selected?bright:accent;
    if(t==='classic'){
      const grad=c.createLinearGradient(0,y,0,y+h);grad.addColorStop(0,selected?bright:accent);grad.addColorStop(1,selected?accent:bg);
      shape(c,x,y,w,h,d.radius,grad,selected?'#fff':'#b9a0e8',2);
    }else if(t==='ethereal'){
      const g=c.createLinearGradient(x,y,x+w,y);g.addColorStop(0,selected?'#7b6899cc':'#4b416877');g.addColorStop(.5,selected?'#b395d9bb':'#73628555');g.addColorStop(1,'#39324522');
      shape(c,x,y,w,h,16,g,selected?'#f0e5ff':'#d3bdea99',2,true);diamond(c,x+30,y+h/2,7,edge);
      c.beginPath();c.moveTo(x+55,y+h-10);c.lineTo(x+w-45,y+h-10);c.strokeStyle='#c9b1e855';c.stroke();
    }else if(t==='gothic'){
      shape(c,x,y,w,h,20,fill,edge,3,true);shape(c,x+8,y+8,w-16,h-16,15,null,edge,1,true);
      diamond(c,x+28,y+h/2,8,edge);diamond(c,x+w-28,y+h/2,8,edge);
    }else if(t==='palace'){
      shape(c,x,y+6,w,h,30,'#67516c55');const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,selected?'#ead8f2':'#fffdf3');g.addColorStop(.5,selected?'#d9c0e5':'#f2e5cc');g.addColorStop(1,'#e3d3b9');
      shape(c,x,y,w,h,30,g,selected?'#9466a8':accent,3);shape(c,x+8,y+8,w-16,h-16,24,null,'#ffffff',2);
      diamond(c,x+24,y+h/2,7,'#ac8d5c');diamond(c,x+w-24,y+h/2,7,'#ac8d5c');
    }else if(t==='letter'){
      shape(c,x+3,y+5,w,h,3,'#00000033');shape(c,x,y,w,h,3,bg,selected?accent:'#d4b9a0',selected?4:2);
      c.beginPath();c.moveTo(x+w-24,y);c.lineTo(x+w-24,y+24);c.lineTo(x+w,y+24);c.fillStyle='#dec6a9';c.fill();
      if(selected){shape(c,x+w-55,y+h/2-23,46,46,23,accent,'#d68f98',3);}
    }else if(t==='journal'){
      c.translate(x+w/2,y+h/2);c.rotate((index%2?.012:-.012));x=-w/2;y=-h/2;
      shape(c,x+5,y+7,w,h,2,'#00000033');shape(c,x,y,w,h,2,bg,'#cbbd86',1);
      c.save();c.globalAlpha*=.65;shape(c,x+22,y-10,95,24,0,'#bfa8dc');c.restore();
      if(selected){c.strokeStyle=accent;c.lineWidth=4;c.beginPath();c.ellipse(0,0,w/2-15,h/2-10,-.01,0,Math.PI*2);c.stroke();}
    }else if(t==='comic'){
      shape(c,x+8,y+9,w,h,10,'#14131a',null,0,true);shape(c,x,y,w,h,10,selected?'#ffdb45':'#fffaf0','#14131a',5,true);
      c.save();c.fillStyle='#14131a22';for(let a=x+w-90;a<x+w-8;a+=12)for(let b=y+12;b<y+h-8;b+=12){c.beginPath();c.arc(a,b,1.7,0,7);c.fill();}c.restore();
    }else if(t==='pixel'){
      shape(c,x+6,y+6,w,h,12,'#000',null,0,'pixel');shape(c,x,y,w,h,12,selected?'#89ebb9':bg,accent,5,'pixel');
      if(selected){c.fillStyle='#10251d';c.fillRect(x+22,y+h/2-12,8,24);c.fillRect(x+30,y+h/2-8,8,16);c.fillRect(x+38,y+h/2-4,8,8);}
    }else if(t==='neon'){
      shape(c,x,y,w,h,20,selected?'#173b56':bg,edge,3,true);
      c.save();c.globalAlpha*=.18;c.strokeStyle=edge;for(let yy=y+6;yy<y+h;yy+=7){c.beginPath();c.moveTo(x+22,yy);c.lineTo(x+w-22,yy);c.stroke();}c.restore();
      c.fillStyle=edge;c.fillRect(x+3,y+h*.3,4,h*.4);
    }else if(t==='dossier'){
      shape(c,x,y,w,h,0,bg,selected?accent:'#615b50',selected?4:2);shape(c,x+10,y+10,43,27,0,selected?accent:'#5f594d');
      label(c,String(index+1).padStart(2,'0'),x+31,y+30,18,'#fff',d);
      if(selected){c.strokeStyle=accent;c.lineWidth=4;c.beginPath();c.moveTo(x+65,y+h-16);c.lineTo(x+w-30,y+h-16);c.stroke();}
    }
    c.restore();
    return d.customColors?d.ink:((t==='classic'&&selected)?'#21172f':selected&&t==='pixel'?'#10251d':ink);
  }
  function title(c,g,p){
    const {d,w,titleSize:titleSize,titleRows,titleH}=g;
    const [accent,bg,ink]=palettes[d.theme];let color=d.customColors?d.ink:(['letter','journal','dossier','palace'].includes(d.theme)?ink:'#fff');
    const framed=['letter','journal','comic','pixel','neon','dossier','palace'].includes(d.theme);
    if(framed){
      const fill=['letter','journal','palace','dossier'].includes(d.theme)?bg:d.theme==='comic'?'#fffaf0':'#112030';
      shape(c,-w/2-12,-18,w+24,titleH+34,d.theme==='comic'?15:4,fill,d.theme==='comic'?'#111':accent,d.theme==='comic'?4:2,d.theme==='pixel'?'pixel':['comic','neon'].includes(d.theme));
      if(d.theme==='comic')color='#17141e';
      if(d.theme==='journal'){c.save();c.globalAlpha*=.6;shape(c,-80,-29,160,24,0,'#d6bdce');c.restore();}
    }
    if(d.theme==='gothic'||d.theme==='ethereal'){diamond(c,0,-28,9,accent);c.strokeStyle=accent;c.lineWidth=1;c.beginPath();c.moveTo(-w/2+25,-28);c.lineTo(-30,-28);c.moveTo(30,-28);c.lineTo(w/2-25,-28);c.stroke();}
    c.shadowColor='#0009';c.shadowBlur=framed?0:8;
    titleRows.forEach((s,i)=>label(c,s,d.align==='left'?-w/2+30:0,titleSize+i*titleSize*1.24,titleSize,color,d,true,d.align));c.shadowBlur=0;
  }
  function render(c,point,o,hit){
    const p=point.pause,d=settings(p),cue=cues(p),phase=point.offset;
    const duration=point.end-point.start;
    const progress=start=>d.motion==='none'?Number(phase>=start):clamp((phase-start)/Math.max(.01,d.entryDuration),0,1);
    const ease=v=>1-Math.pow(1-v,3);
    const exit=p.after==='end'?1:clamp((duration-phase)/.18,0,1);
    const result=p.mode==='choose'&&(p.result!=='none'||d.sendBubble)&&phase>=cue.result;
    const choiceExit=result?1-clamp((phase-cue.result)/.18,0,1):1;
    const select=p.mode==='choose'&&phase>=cue.click;
    const g=geometry(c,p);
    c.save();
    if(!o.transparent){c.fillStyle=`rgba(0,0,0,${p.shade*ease(progress(0))*exit})`;c.fillRect(0,0,1080,1920);}
    c.save();c.translate(g.cx,g.top);c.scale(g.scale,g.scale);
    const enter=ease(progress(Math.min(cue.prompt,cue.options)));
    if(g.panel){
      c.save();c.globalAlpha=enter*exit*choiceExit;
      const panelInk=['letter','journal','palace','dossier'].includes(d.theme)?palettes[d.theme][1]+'ed':'#14121de8';
      shape(c,-g.w/2-34,-48,g.w+68,g.contentH+96,g.d.layout==='bottom'?40:30,panelInk,palettes[d.theme][0]+'88',2);c.restore();
    }
    function moving(alpha,callback){c.save();c.globalAlpha=alpha*exit*choiceExit;if(d.motion==='rise')c.translate(0,24*(1-ease(alpha)));if(d.motion==='pop'){const s=.94+.06*ease(alpha);c.scale(s,s);}callback();c.restore();}
    if(g.titleRows.length&&phase>=cue.prompt&&choiceExit>0)moving(progress(cue.prompt),()=>title(c,g,p));
    const optionTop=g.titleH+g.between;
    if(p.mode!=='text'&&choiceExit>0)g.opts.forEach((item,i)=>{
      const start=cue.options+(d.entry==='stagger'?i*d.stagger:0);if(phase<start)return;
      const x=g.duel?-g.w/2+i*(g.w+d.gap)/2:-g.w/2;
      const y=optionTop+(g.duel?0:i*(g.h+d.gap));const w=g.duel?(g.w-d.gap)/2:g.w;
      moving(progress(start),()=>{
        const chosen=select&&i===p.selected;if(select&&!chosen)c.globalAlpha*=.32;
        const press=chosen?Math.max(0,1-Math.abs((phase-cue.click-.09)/.12)):0;
        c.translate(x+w/2,y+g.h/2);c.scale(1-.035*press,1-.035*press);
        const ink=drawButton(c,-w/2,-g.h/2,w,g.h,d,chosen,phase,i);
        const textX=d.align==='left'?-w/2+62:0;
        item.rows.forEach((s,j)=>label(c,s,textX,(j-(item.rows.length-1)/2)*d.fontSize*1.3+d.fontSize*.35,d.fontSize,ink,d,false,d.align));
        if(chosen&&d.check&&!['journal','letter','pixel','dossier'].includes(d.theme))label(c,'✓',w/2-30,12,30,ink,d);
        if(chosen&&d.pointer!=='none'&&phase<cue.click+.6){
          const xx=w/2-62,yy=g.h/2-20;c.shadowBlur=4;c.shadowColor='#000';
          if(d.pointer==='hand')label(c,'☝',xx,yy+20,70,'#fff',d);else {path(c,xx,yy,30,43,0);c.fillStyle='#fff';c.fill();c.strokeStyle='#222';c.lineWidth=2;c.stroke();}
        }
      });
    });
    c.restore();
    if(choiceExit>0)hit?.({group:'group',pause:p,x:g.cx-g.w*g.scale/2-20,y:g.top-35,w:g.w*g.scale+40,h:g.contentH*g.scale+70});
    if(result){
      const a=clamp((phase-cue.result)/.24,0,1);c.globalAlpha=a*exit;
      if(d.sendBubble){
        const s=p.options[p.selected]||'',r=rows(c,s,700,d,44),h=r.length*58+54;
        shape(c,270,clamp(g.top,360,1350),740,h,30,d.customColors?d.accent:'#7251c5');
        r.forEach((line,i)=>label(c,line,640,clamp(g.top,360,1350)+62+i*58,44,'#fff',d));
      }else{
        const r=rows(c,p.feedback||(p.result==='correct'?'Correct answer':'Wrong answer'),850,d,64,true),h=r.length*80+72;
        shape(c,85,900-h/2,910,h,24,'#191523eb',palettes[d.theme][0],2);
        r.forEach((s,i)=>label(c,s,540,900-h/2+88+i*80,64,p.result==='wrong'?'#ffc8d5':'#eee2ff',d,true));
      }
    }
    c.restore();
    if(o.nav&&d.showNav)chatHeader(c,o.chromeStyle,o.avatars);if(o.input&&d.showInput)chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);
  }
  const choice=(key,items,value)=>`<div class="ix-choices">${items.map(([id,label])=>`<button type="button" data-ix-set="${key}" data-value="${id}" aria-pressed="${String(id)===String(value)}">${label}</button>`).join('')}</div>`;
  const toggle=(key,label,value)=>`<label class="ix-toggle"><span>${label}</span><input type="checkbox" data-ix="${key}" ${value?'checked':''}></label>`;
  const number=(key,label,value,min,max,step=1)=>`<label>${label}<input type="number" data-ix="${key}" value="${value}" min="${min}" max="${max}" step="${step}"></label>`;
  function panel(p,tab,background,hasB){
    const d=settings(p),q=cues(p),escs=s=>esc(String(s));
    const tabs=[['content','内容'],['style','样式'],['click','点击与后续'],['motion','动画与声音']];
    const sound=(key,label)=>`<div class="ix-sound"><label>${label}<select data-ix="${key}">${[['none','关闭'],['click','轻触'],['soft','柔和提示'],['chime','清脆确认'],['paper','纸张轻响'],['digital','电子提示']].map(([id,title])=>`<option value="${id}" ${d[key]===id?'selected':''}>${title}</option>`).join('')}</select></label><button data-ix-action="sound" data-sound="${key}" aria-label="试听${label}">试听</button></div>`;
    let body='';
    if(tab==='content')body=`${toggle('showPrompt','显示问题',d.showPrompt)}${d.showPrompt?`<label>问题<textarea data-story-field="prompt" rows="3" maxlength="240">${escs(p.prompt)}</textarea></label>`:''}<div class="ix-section-heading"><b>文字选项</b><span>${p.options.length} / 4</span></div>${p.options.map((s,i)=>`<section class="ix-option"><div class="ix-option-head"><b draggable="true" data-ix-drag="${i}" title="拖动调整顺序">⋮⋮ 选项 ${i+1}</b><div><button data-ix-action="up" data-index="${i}" ${i===0?'disabled':''} aria-label="上移选项 ${i+1}">上移</button><button data-ix-action="down" data-index="${i}" ${i===p.options.length-1?'disabled':''} aria-label="下移选项 ${i+1}">下移</button><button data-ix-action="copy" data-index="${i}" ${p.options.length>=4?'disabled':''}>复制</button><button data-ix-action="remove" data-index="${i}" ${p.options.length===1?'disabled':''}>删除</button></div></div><textarea data-ix-option="${i}" rows="2" maxlength="100" aria-label="选项 ${i+1} 文字">${escs(s)}</textarea></section>`).join('')}<button class="wide" data-ix-action="add" ${p.options.length>=4?'disabled':''}>＋ 添加选项</button>`;
    if(tab==='style')body=`<h3>组合版式</h3><div class="ix-layouts">${layouts.map(([id,label])=>`<button data-ix-set="layout" data-value="${id}" aria-pressed="${d.layout===id}" ${id==='duel'&&p.options.length!==2?'disabled title="左右对决需要两个选项"':''}><span class="ix-layout-symbol ${id}" aria-hidden="true"><i></i><i></i><i></i></span>${label}</button>`).join('')}</div><h3>视觉风格</h3><div class="ix-themes">${themes.map(([id,title,desc])=>`<button data-ix-set="theme" data-value="${id}" aria-pressed="${d.theme===id}" title="${desc}"><span class="ix-sample ${id}" aria-hidden="true"><i>Choose</i><b>Option</b></span><strong>${title}</strong></button>`).join('')}</div><h3>文字与位置</h3><div class="ix-fields">${number('titleSize','问题字号',d.titleSize,28,110)}${number('fontSize','选项字号',d.fontSize,24,72)}</div>${choice('align',[['left','左对齐'],['center','居中']],d.align)}${choice('weight',[['400','标准'],['500','适中'],['700','加粗']],d.weight)}${choice('position',[['center','画面中部'],['lower','画面下部']],d.position)}<p class="subtle">在预览中拖动整组互动可调整位置。</p><details><summary>尺寸、颜色与背景</summary><div class="ix-fields">${number('width','整组宽度',d.width,440,960)}${number('gap','按钮间距',d.gap,8,80)}${number('radius','圆角（圆角样式）',d.radius,0,60)}${number('opacity','按钮不透明度 %',d.opacity,20,100)}</div>${toggle('customColors','自定义强调色与文字色',d.customColors)}${d.customColors?`<div class="ix-fields"><label>强调色<input type="color" data-ix="accent" value="${d.accent}"></label><label>文字色<input type="color" data-ix="ink" value="${d.ink}"></label></div>`:''}<label>背景压暗 ${Math.round(p.shade*100)}%<input type="range" data-story-field="shade" min="0" max="85" value="${Math.round(p.shade*100)}"></label><button data-ix-action="reset-position">重置拖动位置</button></details>`;
    if(tab==='click')body=`<h3>模拟选择</h3>${choice('mode',[['wait','不点击'],['choose','模拟点击'],['text','仅问题']],p.mode)}${p.mode==='choose'?`<label>点击哪一项</label><div class="ix-targets">${p.options.map((s,i)=>`<button data-ix-set="selected" data-value="${i}" aria-pressed="${p.selected===i}">${i+1}. ${escs(s)}</button>`).join('')}</div>${number('wait','选项全部出现后等待 / 秒',Math.max(0,q.click-q.all).toFixed(2),0,30,.1)}<label>点击提示</label>${choice('pointer',[['none','无指针'],['hand','手指'],['mouse','鼠标']],d.pointer)}${toggle('check','显示选中标记',d.check)}${toggle('sendBubble','选中后发送为用户气泡',d.sendBubble)}${!d.sendBubble?`<label>结果反馈</label>${choice('result',[['none','不显示'],['correct','肯定反馈'],['wrong','否定反馈']],p.result)}${p.result!=='none'?`<label>反馈文案<input data-story-field="feedback" value="${escs(p.feedback)}" maxlength="120" placeholder="${p.result==='correct'?'Correct answer':'Wrong answer'}"></label>${number('feedbackDelay','点击后多久显示反馈 / 秒',(q.result-q.click).toFixed(2),.25,10,.1)}`:''}`:''}`:''}<h3>互动期间画面</h3>${choice('background',[['play','背景继续'],['freeze','背景定格']],background)}<label>背景原声</label>${choice('audioMode',[['play','继续'],['duck','降低音量'],['mute','静音']],d.audioMode)}${toggle('showChat','保留原聊天气泡与头像',d.showChat)}${toggle('showNav','保留顶部导航',d.showNav)}${toggle('showInput','保留底部输入框',d.showInput)}<h3>结束方式</h3>${choice('after',[['a','继续剧情'],...(!ProjectMedia.active()?[['b','接视频 B']]:[]),['end','在此结束']],p.after)}${p.after==='b'&&!ProjectMedia.active()?hasB:''}`;
    if(tab==='motion')body=`<h3>出现顺序</h3>${choice('entry',[['question','先问题后选项'],['together','整组同时出现'],['stagger','选项依次出现']],d.entry)}<h3>入场动画</h3>${choice('motion',[['rise','轻微上移'],['fade','淡入'],['pop','轻微放大'],['none','直接出现']],d.motion)}<div class="ix-fields">${number('entryDuration','动画时长 / 秒',d.entryDuration,0,1.2,.05)}${d.entry!=='together'?number('questionDelay','问题到选项间隔 / 秒',d.questionDelay,0,3,.1):''}${d.entry==='stagger'?number('stagger','相邻选项间隔 / 秒',d.stagger,0,.6,.02):''}</div><h3>音效</h3>${sound('soundEnter','出现声')}${sound('soundClick','点击声')}${sound('soundResult','反馈声')}<label>音效音量 ${d.volume}%<input type="range" data-ix="volume" min="0" max="100" value="${d.volume}"></label><button data-ix-action="save-wav" class="wide">保存本段音效 WAV</button><p class="subtle">完整视频包含音效；透明 MOV 不带声音，可保存 WAV 在剪辑软件里对齐使用。</p>`;
    return `<div class="story-inspector-title"><strong>文字互动</strong><button data-story-command="close">返回台词</button></div><div class="ix-tabs" role="tablist" aria-label="互动属性">${tabs.map(([id,label])=>`<button role="tab" aria-selected="${tab===id}" data-ix-tab="${id}">${label}</button>`).join('')}</div><div class="ix-body">${body}</div><div class="ix-preview-bar"><button data-ix-action="play" class="primary">播放本段</button>${[['waiting','等待'],['selected','选中'],['feedback','反馈']].map(([id,label])=>`<button data-ix-action="preview-${id}" ${id!=='waiting'&&(p.mode!=='choose'||id==='feedback'&&p.result==='none'&&!d.sendBubble)?'disabled':''}>${label}</button>`).join('')}</div><p class="subtle ix-timing">出现 → 选项 ${q.all.toFixed(1)}s${p.mode==='choose'?` → 点击 ${q.click.toFixed(1)}s${p.result!=='none'||d.sendBubble?` → 反馈 ${q.result.toFixed(1)}s`:''}`:' → 保持等待'}</p>${q.conflict?'<p class="ix-warning" role="status">入场时间过长，请缩短间隔或延长互动片段。</p>':''}<div class="ix-fields">${number('duration','片段总时长 / 秒',p.duration,.75,60,.1)}<button data-story-command="expand">调整时间轴标记</button></div><button data-story-command="delete" class="wide">删除互动</button>`;
  }
  // Deterministic synthesized UI sounds, shared by audition, live playback and WAV export.
  const rate=24000;
  function samples(kind){
    const duration=kind==='chime'?.38:kind==='paper'?.22:kind==='soft'?.2:.13;
    const out=new Float32Array(Math.ceil(rate*duration));
    for(let i=0;i<out.length;i++){const t=i/rate,en=Math.min(1,t/.006)*Math.exp(-t/(duration*.23));
      const wave=kind==='paper'?((Math.sin(i*12.9898)*43758.5453)%1)*.65:
        kind==='chime'?(Math.sin(t*2*Math.PI*1046)+.45*Math.sin(t*2*Math.PI*1568))*.5:
        kind==='digital'?Math.sin(t*2*Math.PI*(t<.055?740:1110))*.6:
        kind==='soft'?Math.sin(t*2*Math.PI*(540-400*t))*.65:Math.sin(t*2*Math.PI*1450)*.7;
      out[i]=wave*en*.45;
    }return out;
  }
  function events(start=0,end=Infinity){
    if(typeof state==='undefined'||state.module!=='chat')return [];
    const all=[...StoryPlayback.plan().segments.filter(x=>x.pause),...StoryPlayback.overlays(total())];
    return all.flatMap(s=>{
      const p=s.pause;if(p.plainText||!p.design)return [];const d=settings(p),q=cues(p);
      return [[Math.min(q.prompt,q.options),'soundEnter'],...(p.mode==='choose'?[[q.click,'soundClick'],...(p.result!=='none'||d.sendBubble?[[q.result,'soundResult']]:[])]:[])].flatMap(([offset,key])=>{
        const at=s.start+offset;if(at>=s.end||at<start||at>=end||d[key]==='none')return [];
        return [{at,kind:d[key],volume:d.volume/100,id:p.id+':'+key}];
      });
    });
  }
  function wav(start,end){
    const buffer=new Float32Array(Math.ceil((end-start)*rate));
    for(const e of events(start-.4,end)){const a=samples(e.kind),offset=Math.round((e.at-start)*rate);for(let i=0;i<a.length;i++){const at=offset+i;if(at>=0&&at<buffer.length)buffer[at]+=a[i]*e.volume;}}
    const bytes=new Uint8Array(44+buffer.length*2),v=new DataView(bytes.buffer),s=(at,value)=>{for(let i=0;i<value.length;i++)bytes[at+i]=value.charCodeAt(i);};
    s(0,'RIFF');v.setUint32(4,36+buffer.length*2,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,buffer.length*2,true);
    buffer.forEach((x,i)=>v.setInt16(44+i*2,clamp(x,-1,1)*32767,true));return bytes;
  }
  let context,last=null,owner=null,nodes=[];
  function silence(){for(const node of nodes){try{node.stop();}catch{}}nodes=[];last=null;}
  function audition(kind,volume=.45){if(kind==='none')return;context??=new (window.AudioContext||window.webkitAudioContext)();context.resume().catch(()=>{});const data=samples(kind),buffer=context.createBuffer(1,data.length,rate);buffer.copyToChannel(data,0);const source=context.createBufferSource(),gain=context.createGain();gain.gain.value=volume;source.buffer=buffer;source.connect(gain).connect(context.destination);source.start();nodes.push(source);source.onended=()=>nodes=nodes.filter(x=>x!==source);}
  function sync(t,play){if(owner!==state){silence();owner=state;}if(!play){if(last!==null)silence();return;}if(last===null||t<last||t-last>.4){last=t;return;}for(const e of events(last,t+.00001))audition(e.kind,e.volume);last=t+.00001;}
  async function mix(picture,start,end){
    if(!events(start-.4,end).length||cancelled)return picture;
    const e=await BackgroundMedia.engine();activeEncoder=e;
    const ext=picture.type==='video/mp4'?'mp4':'webm',files=['ix-in.'+ext,'ix.wav','ix-out.'+ext];
    try{
      $('#exportStatus').textContent='正在合成互动音效…';await e.writeFile(files[0],new Uint8Array(await picture.arrayBuffer()));await e.writeFile(files[1],wav(start,end));
      if(cancelled)return picture;const has=await BackgroundMedia.hasAudio(e,files[0]);
      const args=['-i',files[0],'-i',files[1],...(has?['-filter_complex','[0:a:0][1:a:0]amix=inputs=2:duration=longest:normalize=0[a]','-map','0:v:0','-map','[a]']:['-map','0:v:0','-map','1:a:0']),'-c:v','copy','-c:a',ext==='mp4'?'aac':'libopus','-t',String(end-start),'-y',files[2]];
      if(await e.exec(args)!==0)throw Error('互动音效合成失败，请重试');return new Blob([await e.readFile(files[2])],{type:picture.type});
    }finally{if(activeEncoder===e){await Promise.allSettled(files.map(name=>e.deleteFile(name)));activeEncoder=null;}}
  }
  return {layouts,themes,settings,defaults,cues,render,panel,geometry,events,wav,audition,sync,silence,mix};
})();
