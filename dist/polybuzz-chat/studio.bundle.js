// endcard-bridge.js
'use strict';

// Runs only in the isolated preset player. All artwork stays in memory: no
// draft save, upload, object URL or repeated decoding on the animation path.
window.addEventListener('DOMContentLoaded', () => {
 if (!presetPreviewPage || !new URLSearchParams(location.search).has('endcard')) return;
 const surface = document.createElement('canvas');
 surface.width = 1080;
 surface.height = 1920;
 const c = surface.getContext('2d');
 const screens=Array.from({length:2},()=>Object.assign(document.createElement('canvas'),{width:540,height:960}));
 const unit=t=>Math.max(0,Math.min(1,t));
 const smooth=t=>{const x=unit(t);return x*x*(3-2*x);};
 function drawCollage(destination,project,elapsed,duration) {
  const p=unit(elapsed/duration),enter=1-Math.pow(1-smooth(p/.52),2),drift=smooth((p-.18)/.82);
  paint(screens[0],project,'inbox',elapsed*.46,duration);
  paint(screens[1],project,'chat',elapsed*.6,duration);
  c.save();
  try {
   c.fillStyle='#13131b';
   c.fillRect(0,0,1080,1920);
   const backdrop=c.createRadialGradient(750,870,0,600,920,1140);
   backdrop.addColorStop(0,'#544263');
   backdrop.addColorStop(1,'#101118');
   c.fillStyle=backdrop;
   c.fillRect(0,0,1080,1920);
   const w=480,h=w*16/9;
   function phone(screen,x,y,rotation) {
    c.save();c.translate(x+w/2,y+h/2);c.rotate(rotation*Math.PI/180);
    rr(c,-w/2-7,-h/2-7,w+14,h+14,51,'#a49aab');
    c.beginPath();c.roundRect(-w/2,-h/2,w,h,45);c.clip();
    c.drawImage(screen,-w/2,-h/2,w,h);c.restore();
   }
   phone(screens[0],42-(1-enter)*235+18*drift,290-83*drift,-3+enter*1.5);
   phone(screens[1],558+(1-enter)*249-20*drift,667+73*drift,3-enter*1.5);
   copyTo(destination);
  } finally { c.restore(); }
 }
 function copyTo(destination) {
  if (destination === surface) return;
  const out=destination.getContext('2d');
  out.save();
  out.resetTransform();
  out.drawImage(surface,0,0,destination.width,destination.height);
  out.restore();
 }
 const base = structuredClone(state);
 const defaults = HomeExplore.cards();
 const inbox = InboxList.defaults();
 const choices = ChatAppearancePanel.combinations.map(([label,chrome]) =>
  [chrome, label.replace(/全套$/, '')]);
 const stock = defaults.map(({name,image,presetKey}) =>
  ({title:name, url:new URL(image,location.href).href, presetKey}));
 // Draw a short touch cue at the actual card/row bounds, including after a
 // layout or locale change. Avoid guessing a fixed position on the artwork.
 function tap(box, remaining) {
  if (!box || remaining <= 0 || remaining >= .4) return;
  const p=1-remaining/.4;
  const x=box.x+box.w*.63, y=box.y+box.h*.48;
  c.save();
  c.globalAlpha=Math.sin(Math.PI*p);
  c.shadowBlur=9;c.shadowColor='#0009';
  c.strokeStyle='#fff';c.lineWidth=4;
  c.beginPath();c.arc(x,y,20+50*p,0,Math.PI*2);c.stroke();
  c.globalAlpha*=.6;
  rr(c,x-22,y-22,44,44,22,'#fff');
  c.restore();
 }
 const alerts={
  en:['Missed call','now'],de:['Verpasster Anruf','jetzt'],fr:['Appel manqué','maintenant'],
  es:['Llamada perdida','ahora'],'pt-BR':['Chamada perdida','agora'],tr:['Cevapsız arama','şimdi'],
  it:['Chiamata persa','ora'],'zh-TW':['未接來電','現在'],ja:['不在着信','今'],ko:['부재중 전화','지금'],
 };
 function lockScreen(avatar,project,elapsed,duration,missed) {
  const {ui,name,lines}=project;
  const [missedLabel,now]=alerts[ui.locale]||alerts.en;
  const intro=1-Math.pow(1-unit(elapsed/.38),3);
  const zoom=38*(1-smooth(elapsed/duration));
  pic(c,avatar,-zoom,-zoom*16/9,1080+zoom*2,1920+zoom*32/9,0);
  const shade=c.createLinearGradient(0,0,0,1920);
  shade.addColorStop(0,'#070917aa');shade.addColorStop(.46,'#14132826');shade.addColorStop(1,'#0a0a18d6');
  c.fillStyle=shade;c.fillRect(0,0,1080,1920);
  const font=ScreenLocale.fontFamily(state,'call');
  function label(copy,x,y,size,weight,color,max,align='left') {
   c.textAlign=align;c.font=weight+' '+size+'px '+font;c.fillStyle=color;
   let s=String(copy).trim().replace(/\s+/g,' ');
   if(c.measureText(s).width>max){
    const chars=Array.from(s);
    while(chars.length&&c.measureText(chars.join('')+'…').width>max)chars.pop();
    s=chars.join('')+'…';
   }
   c.fillText(s,x,y);
  }
  c.strokeStyle='#fffffff0';c.lineWidth=8;c.lineCap='round';
  c.beginPath();c.arc(540,117,17,Math.PI,0);c.lineTo(557,132);c.moveTo(523,117);c.lineTo(523,132);c.stroke();
  rr(c,511,126,58,43,11,'#fff');
  label(state.statusTime,540,365,218,560,'#fff',1000,'center');
  c.save();
  c.translate(0,(1-intro)*96);
  c.globalAlpha=.22+.78*intro;
  c.shadowColor='#0006';c.shadowBlur=35;c.shadowOffsetY=13;
  rr(c,44,1240,992,214,57,'#191a23e8');
  c.shadowBlur=0;c.shadowColor='transparent';
  pic(c,avatar,83,1281,132,132,66);
  const color=missed?'#ff4b49':'#31ca60';
  rr(c,166,1362,58,58,29,color);
  c.fillStyle='#fff';
  if(missed){
   c.save();c.translate(195,1390);c.rotate(-.78);c.scale(1.35,1.35);c.translate(-12,-12);
   c.fill(new Path2D('M4 2h3c1 0 1.4.6 1.5 1.5l.8 4c.1.8-.2 1.4-.9 1.9l-1.6 1.1a15 15 0 0 0 6.7 6.7l1.1-1.6c.5-.7 1.1-1 1.9-.9l4 .8c.9.1 1.5.6 1.5 1.5v3c0 1.1-.9 2-2 2C10 22 2 14 2 4c0-1.1.9-2 2-2Z'));
   c.restore();
  }else{
   rr(c,178,1377,34,24,12,'#fff');c.fill(new Path2D('M183 1396v10l11-8Z'));
  }
  label(name||ScreenLocale.ui(state,'call').unknown,251,1330,46,650,'#fff',494);
  label(now,990,1328,32,450,'#c2c2cb',234,'right');
  label(missed?missedLabel:lines[0],251,1391,39,450,missed?'#ff9893':'#f6f6f8',745);
  c.restore();
  homebar(c);
 }
 function drawCall(avatar,project,elapsed,duration,scene,layout,outgoing) {
  const {ui,name,customBrand}=project;
  const config=CallModel.normalize({
   name,incomingLayout:layout,ring:duration,clips:['incoming'],hangup:false,
   connectedMode:scene.video?'video':'voice',videoLayout:'bottom',
   showBrand:Boolean(customBrand)||ui.chat==='polybuzz',
  });
  config.brandLabel=customBrand;
  if(outgoing){
   const connectedAt=2.05;
   CallChrome.render(c,{...config,voiceLayout:'minimal'},{
    phase:'connected',offset:Math.max(0,elapsed-connectedAt),
    calling:elapsed<connectedAt,elapsed,
   },avatar,()=>false);
   return;
  }
  const point={phase:scene.phase||'incoming',offset:elapsed,ringing:true,
   pressed:scene.answers&&elapsed>=duration-.16};
  if(point.phase==='incoming'&&layout==='banner'&&scene.over){
   c.save();
   c.translate(0,-318*Math.pow(1-unit(elapsed/.32),3));
   CallChrome.incoming(c,config,point,avatar);
   c.restore();
   return;
  }
  CallChrome.render(c,config,point,avatar,()=>{
   if(point.phase!=='connected'||!scene.video)return false;
   const pad=36*smooth(elapsed/duration);
   pic(c,avatar,-pad,-pad*16/9,1080+2*pad,1920+32*pad/9,0);
   return true;
  });
  if(point.phase==='connected'&&!scene.video){
   const r=181+9*Math.sin(2*Math.PI*elapsed);
   rr(c,540-r,713-r,2*r,2*r,r,'#ffffff1f');
   pic(c,avatar,375,548,330,330,165);
  }
 }
 function paint(destination, project, module, elapsed, duration, scene={}) {
  if(module==='collage')return drawCollage(destination,project,elapsed,duration);
  const layout=project.ui.call==='auto'?(scene.over?'banner':'full'):project.ui.call;
  // Rebuild the settled frame rather than relying on a previous draw: a seek
  // into the banner or an isolated shot export must match continuous playback.
  if(scene.over&&layout==='banner')paint(surface,project,scene.over,4,4);
  const variant=module;
  module=({'home-follow':'home','chat-send':'chat','call-out':'call'})[module]||module;
  const {hero,cast,lines,name,ui,customBrand} = project;
  const previous = state;
  const wasExporting = exporting;
  const images = [];
  function register(img) {
   const key = 'endcard:' + images.length;
   images.push(key);
   cache.set(key,img);
   return key;
  }
  c.save();
  try {
   exporting = true;
   const avatar = register(hero);
   state = {...base,module:module==='alert'?'call':module,character:name,avatar,duration,
    intro:'',greeting:lines[0],homeStyle:CHStyle.browseKind(ui.home),
    screenLocales:{chat:ui.locale,call:ui.locale,create:ui.locale,inbox:ui.locale}};
   if (module === 'home') {
    state.cards = cast.map(card=>{
     const source = card.presetKey && defaults.find(row=>row.presetKey === card.presetKey);
     return {...source, name:card.title, image:register(card.img),
      description:card.description ?? source?.description ?? '',
      tag:card.tag ?? source?.tag ?? (card.tags || []).join(' · '),
      interactions:card.interactions ?? source?.interactions ?? ''};
    });
    HomeLocale.switchTo(state,ui.locale);
    if(variant==='home-follow'){
     const index=state.cards.findIndex(card=>card.name===name);
     if(index>=0&&state.cards.length>=5){
      const [lead]=state.cards.splice(index,1);
      state.cards.splice(4,0,lead);
     }
     const list=state.homeStyle==='ch'?CHStyle.homeLayout(c,0,fullOpts,0):
      state.homeStyle==='co'?COStyle.homeLayout(c,0,fullOpts):HomeExplore.layout(c,400,1784,0,0);
     const lead=list.cards.find(({card})=>card.name===name);
     const target=lead?Math.max(0,lead.y+lead.h/2-970):list.overflow*.35;
     let hit;
     render(c,elapsed,{...fullOpts,previewScroll:target*smooth((elapsed/duration-.06)/.72)},
      box=>{if(box.card===lead?.index)hit=box;});
     if(project.template.scenes.some(s=>s.name==='会话列表'))tap(hit,duration-elapsed);
    } else render(c,elapsed,fullOpts);
   } else if (module === 'inbox') {
    state.inboxStyle=CHStyle.browseKind(ui.home);
    const seen=new Set([name.trim().toLowerCase()]);
    const supportingRows=[...inbox.slice(1),...defaults.map((card,i)=>({
     id:'endcard-extra-'+i,name:card.name,image:card.image,message:card.description,date:'12/04',storyCount:1,
    }))].filter(row=>{
     const key=row.name.toLowerCase();
     if(seen.has(key))return false;
     seen.add(key);
     return true;
    }).slice(0,11);
    state.inboxRows=[{...inbox[0],name,image:avatar,message:lines[0],crop:null,unread:true},...supportingRows];
    const {overflow,box}=InboxList.layout(0,state,fullOpts);
    const drift=Math.min(overflow,box.row*1.8)*(1-smooth((elapsed/duration-.04)/.54));
    let first;
    render(c,elapsed,{...fullOpts,previewScroll:drift},item=>{if(item.inbox===0)first=item;});
    tap(first,duration-elapsed);
   } else if (module === 'chat') {
    const [,chrome,bubble]=ChatAppearancePanel.combinations.find(([,key])=>key===ui.chat)
      || ChatAppearancePanel.combinations[0];
    CHStyle.setChat(state,{chromeStyle:chrome,bubbleStyle:bubble});
    state.messages=lines.map((text,i)=>({role:i%2?'user':'char',type:'text',text,
     mode:'pop',at:i*duration/4.4,history:i===0}));
    if(variant==='chat-send'){
     Object.assign(state.messages[1],{mode:'type',at:duration*.295,typingDuration:duration*.23});
     state.messages[2].at=duration*.485;
     Object.assign(state.messages[3],{mode:'type',at:duration*.7875,typingDuration:duration*.2});
    }
    state.enterDuration=Math.min(.3,duration/8);
    c.fillStyle='#101011';
    c.fillRect(0,0,1080,1920);
    pic(c,avatar,0,0,1080,1920,0);
    renderChat(c,elapsed,{...fullOpts,intro:false,
     messageAvatars:{char:ui.characterAvatar,user:ui.userAvatar},
    });
   } else if (module === 'alert') {
    lockScreen(avatar,project,elapsed,duration,scene.missed);
   } else if (module === 'call') {
    drawCall(avatar,project,elapsed,duration,scene,layout,variant==='call-out');
   } else if (module === 'create') {
    state.intro='Never gets nervous. Always knows what to say.';
    state.greeting='Hey… can I tell you something?';
    render(c,elapsed,fullOpts);
   } else throw Error('不支持的模拟场景');
   copyTo(destination);
  } finally {
   c.restore();
   for (const key of images) cache.delete(key);
   state=previous;
   exporting=wasExporting;
  }
 }
 window.frameEndcard = {
  paint,stock,
  chat:choices.map(([key,label])=>[key,label]),
  home:choices.filter(([key])=>CHStyle.browseKind(key)===key).map(([key,label])=>[key,label]),
  call:CallStudio.incomingLayouts,
  locale:ScreenLocale.languages,
  ready:async()=>{
   const sources=[base.userAvatar,...inbox.map(row=>row.image),...defaults.map(row=>row.image)].filter(Boolean);
   sources.forEach(imageFor);
   await Promise.all([document.fonts.ready,...sources.map(src=>cache.get(src).decode().catch(()=>{}))]);
  }
 };
});

;
// screen-locales.js
'use strict';
// Recording chrome only. Each module and language owns its own overrides.
const ScreenLocale=(()=>{
 const languages=[['en','英语（美国）'],['de','德语'],['fr','法语'],['es','西班牙语'],['pt-BR','葡萄牙语（巴西）'],['tr','土耳其语'],['it','意大利语'],['zh-TW','繁体中文（台湾）'],['ja','日语'],['ko','韩语']];
 const modules=['chat','call','create','inbox'];
 const keys={chat:['message','intro','free','tryAsking','quickReply1','quickReply2','quickReply3'],call:['unknown','effects','mute','flip','end','cameraOff','speaker','decline','accept','remind','message','keypad','audio','addCall','video','more','ended'],create:['avatar','generate','upload','name','namePlaceholder','nameHint','gender','male','female','nonbinary','intro','public','descriptionPlaceholder','greeting','greetingPlaceholder','basic','saveNext']};
 const values={
 en:{chat:['Message {name}','Intro.','Free','Try asking…','Tell me more','Truth or dare?','Were you waiting for me?'],call:['Unknown Caller','Effects','Mute','Flip','End','Camera Off','Speaker','Decline','Accept','Remind Me','Message','Keypad','Audio','Add Call','Video','More','Call ended'],create:['Avatar *','AI Generate','Upload','Name *','Name your character','Please input 3–36 characters.','Gender *','Male','Female','Non-binary','Intro.','(publicly seen)','Give your character a brief description.','Greeting *','Write your opening line…','Basic Information 1/2','Save and Next']},
 de:{chat:['Nachricht an {name}','Vorstellung','Gratis','Frag doch mal …','Erzähl mir mehr','Wahrheit oder Pflicht?','Hast du auf mich gewartet?'],call:['Unbekannter Anrufer','Effekte','Stumm','Wechseln','Beenden','Kamera aus','Lautsprecher','Ablehnen','Annehmen','Erinnerung','Nachricht','Ziffernblock','Audio','Hinzufügen','Video','Mehr','Anruf beendet'],create:['Profilbild *','Mit KI erstellen','Hochladen','Name *','Gib deiner Figur einen Namen','Bitte 3–36 Zeichen eingeben.','Geschlecht *','Männlich','Weiblich','Nichtbinär','Vorstellung','(öffentlich sichtbar)','Beschreibe deine Figur kurz.','Begrüßung *','Schreibe den ersten Satz…','Grundangaben 1/2','Speichern und weiter']},
 fr:{chat:['Message à {name}','Présentation','Gratuit','Essaie de demander…','Raconte-moi la suite','Action ou vérité ?','Tu m’attendais ?'],call:['Appelant inconnu','Effets','Muet','Retourner','Raccrocher','Caméra désactivée','Haut-parleur','Refuser','Accepter','Rappel','Message','Clavier','Audio','Ajouter','Vidéo','Plus','Appel terminé'],create:['Avatar *','Générer avec l’IA','Importer','Nom *','Nomme ton personnage','Saisis entre 3 et 36 caractères.','Genre *','Homme','Femme','Non binaire','Présentation','(visible par tous)','Décris brièvement ton personnage.','Premier message *','Écris le premier message…','Informations de base 1/2','Enregistrer et continuer']},
 es:{chat:['Mensaje a {name}','Presentación','Gratis','Prueba a preguntar…','Cuéntame más','¿Verdad o reto?','¿Me estabas esperando?'],call:['Llamante desconocido','Efectos','Silenciar','Girar','Colgar','Cámara apagada','Altavoz','Rechazar','Aceptar','Recordatorio','Mensaje','Teclado','Audio','Añadir','Vídeo','Más','Llamada finalizada'],create:['Avatar *','Generar con IA','Subir','Nombre *','Ponle nombre a tu personaje','Introduce entre 3 y 36 caracteres.','Género *','Masculino','Femenino','No binario','Presentación','(visible para todos)','Describe brevemente a tu personaje.','Saludo *','Escribe el primer mensaje…','Información básica 1/2','Guardar y continuar']},
 'pt-BR':{chat:['Mensagem para {name}','Introdução','Grátis','Que tal perguntar…','Me conta mais','Verdade ou desafio?','Você estava me esperando?'],call:['Desconhecido','Efeitos','Silenciar','Inverter','Encerrar','Câmera desligada','Viva-voz','Recusar','Aceitar','Lembrete','Mensagem','Teclado','Áudio','Adicionar','Vídeo','Mais','Chamada encerrada'],create:['Avatar *','Gerar com IA','Enviar','Nome *','Dê um nome ao seu personagem','Digite de 3 a 36 caracteres.','Gênero *','Masculino','Feminino','Não binário','Introdução','(visível para todos)','Descreva seu personagem brevemente.','Saudação *','Escreva a primeira mensagem…','Informações básicas 1/2','Salvar e continuar']},
 tr:{chat:['{name} kişisine mesaj','Tanıtım','Ücretsiz','Şunu sormayı dene…','Biraz daha anlat','Doğruluk mu cesaret mi?','Beni mi bekliyordun?'],call:['Bilinmeyen arayan','Efektler','Sessiz','Çevir','Bitir','Kamera kapalı','Hoparlör','Reddet','Kabul et','Hatırlat','Mesaj','Tuş takımı','Ses','Ekle','Video','Diğer','Arama sona erdi'],create:['Avatar *','Yapay zekâyla oluştur','Yükle','Ad *','Karakterine bir ad ver','Lütfen 3–36 karakter gir.','Cinsiyet *','Erkek','Kadın','İkili olmayan','Tanıtım','(herkese açık)','Karakterini kısaca tanıt.','Karşılama *','İlk mesajını yaz…','Temel bilgiler 1/2','Kaydet ve devam et']},
 it:{chat:['Messaggio a {name}','Presentazione','Gratis','Prova a chiedere…','Dimmi di più','Obbligo o verità?','Mi stavi aspettando?'],call:['Chiamante sconosciuto','Effetti','Muto','Inverti','Termina','Fotocamera spenta','Vivavoce','Rifiuta','Accetta','Promemoria','Messaggio','Tastierino','Audio','Aggiungi','Video','Altro','Chiamata terminata'],create:['Avatar *','Genera con IA','Carica','Nome *','Dai un nome al personaggio','Inserisci da 3 a 36 caratteri.','Genere *','Maschile','Femminile','Non binario','Presentazione','(visibile a tutti)','Descrivi brevemente il personaggio.','Saluto *','Scrivi il primo messaggio…','Informazioni di base 1/2','Salva e continua']},
 'zh-TW':{chat:['傳訊息給 {name}','角色介紹','免費','試著問問看…','再多說一點','真心話還是大冒險？','你在等我嗎？'],call:['未知來電者','效果','靜音','翻轉','結束','相機已關閉','擴音','拒絕','接聽','提醒我','訊息','鍵盤','音訊','新增通話','視訊','更多','通話已結束'],create:['頭像 *','AI 生成','上傳','名稱 *','幫角色取個名字','請輸入 3–36 個字元。','性別 *','男性','女性','非二元','角色介紹','（公開顯示）','簡單介紹一下你的角色。','開場白 *','寫下角色的第一句話…','基本資料 1/2','儲存並繼續']},
 ja:{chat:['{name}にメッセージ','キャラクター紹介','無料','こんなことを聞いてみよう…','もっと聞かせて','真実か挑戦か？','私を待ってたの？'],call:['不明な発信者','エフェクト','消音','切り替え','終了','カメラオフ','スピーカー','拒否','応答','後で通知','メッセージ','キーパッド','オーディオ','追加','ビデオ','その他','通話終了'],create:['アバター *','AIで生成','アップロード','名前 *','キャラクターの名前を入力','3〜36文字で入力してください。','性別 *','男性','女性','ノンバイナリー','紹介','（公開されます）','キャラクターを簡単に紹介しましょう。','挨拶 *','最初のメッセージを入力…','基本情報 1/2','保存して次へ']},
 ko:{chat:['{name}에게 메시지 보내기','캐릭터 소개','무료','이렇게 물어보세요…','좀 더 말해 줘','진실 혹은 도전?','나 기다리고 있었어?'],call:['알 수 없는 발신자','효과','음소거','전환','종료','카메라 꺼짐','스피커','거절','응답','나중에 알림','메시지','키패드','오디오','통화 추가','비디오','더 보기','통화 종료'],create:['프로필 사진 *','AI로 생성','업로드','이름 *','캐릭터 이름을 입력하세요','3~36자로 입력해 주세요.','성별 *','남성','여성','논바이너리','소개','(전체 공개)','캐릭터를 간단히 소개해 주세요.','첫 인사 *','첫 메시지를 작성해 주세요…','기본 정보 1/2','저장 후 다음']}
 };
 const fieldLabels={chat:['输入框提示（{name} 代表角色名）','介绍标题','免费标签','快捷回复标题','快捷回复 1','快捷回复 2','快捷回复 3'],call:['默认来电人','效果','静音','翻转镜头','结束','摄像头关闭','扬声器','拒绝','接听','稍后提醒','消息','拨号键盘','音频','添加通话','视频','更多','通话结束'],create:['头像标题','AI 生成','上传','名称标题','名称占位文字','名称提示','性别标题','男性','女性','非二元','介绍标题','公开提示','介绍占位文字','开场白标题','开场白占位文字','顶部标题','底部按钮']};
 const ctChatKeys=['ctComposer','ctPersona','ctIdeas'];
 const ctChatText={
  en:['Write your story','Persona','Story tools'],
  de:['Schreib deine Geschichte','Persona','Story-Hilfen'],
  fr:['Écris ton histoire','Persona','Outils de récit'],
  es:['Escribe tu historia','Personaje','Ideas'],
  'pt-BR':['Escreva sua história','Persona','Ideias'],
  tr:['Hikâyeni yaz','Karakter','Hikâye araçları'],
  it:['Scrivi la tua storia','Personaggio','Idee'],
  'zh-TW':['寫下你的故事','人物設定','故事工具'],
  ja:['あなたの物語を書いてください','ペルソナ','物語ツール'],
  ko:['당신의 이야기를 써 보세요','페르소나','이야기 도구']
 };
 keys.chat.push(...ctChatKeys);
 fieldLabels.chat.push('故事输入框提示','人物设定按钮','故事工具按钮');
 keys.inbox=['title','all','unread'];fieldLabels.inbox=['顶部标题','全部会话','未读分类'];
 const inboxText={en:['Chats','All chats','Unread'],de:['Chats','Alle Chats','Ungelesen'],fr:['Discussions','Toutes','Non lus'],es:['Chats','Todos','Sin leer'],'pt-BR':['Conversas','Todas','Não lidas'],tr:['Sohbetler','Tümü','Okunmamış'],it:['Chat','Tutte','Da leggere'],'zh-TW':['聊天','全部聊天','未讀'],ja:['チャット','すべて','未読'],ko:['채팅','전체','읽지 않음']};
 for(const [lang] of languages){
  values[lang].inbox=inboxText[lang];
  values[lang].chat.push(...ctChatText[lang]);
 }
 const valid=language=>languages.some(([id])=>id===language)?language:'en';
 const supported=module=>modules.includes(module);
 const locale=(project,module)=>valid(project.screenLocales?.[module]);
 function ui(project,module){
  if(!supported(module))return {};
  const lang=locale(project,module),overrides=project.screenUiOverrides?.[module]?.[lang];
  return Object.fromEntries(keys[module].map((key,i)=>[key,typeof overrides?.[key]==='string'?overrides[key].slice(0,240):values[lang][module][i]]));
 }
 function switchTo(project,module,language){
  if(!supported(module))return;
  project.screenLocales={...project.screenLocales,[module]:valid(language)};
 }
 function setUi(project,module,key,value){
  if(!supported(module)||!keys[module].includes(key)||typeof value!=='string')return;
  const lang=locale(project,module);project.screenUiOverrides??={};project.screenUiOverrides[module]??={};project.screenUiOverrides[module][lang]??={};
  project.screenUiOverrides[module][lang][key]=value.slice(0,240);
 }
 function resetUi(project,module,fields){
  const overrides=project.screenUiOverrides?.[module],lang=locale(project,module);
  if(!supported(module)||!overrides?.[lang])return;
  if(!fields){delete overrides[lang];return;}
  for(const field of fields)delete overrides[lang][field];
 }
 function normalize(project){
  const screenLocales={},screenUiOverrides={};
  for(const module of modules){
   screenLocales[module]=locale(project,module);
   const saved=project.screenUiOverrides?.[module];
   for(const [lang] of languages)for(const key of keys[module])if(typeof saved?.[lang]?.[key]==='string'){
    screenUiOverrides[module]??={};screenUiOverrides[module][lang]??={};screenUiOverrides[module][lang][key]=saved[lang][key].slice(0,240);
   }
  }
  return {screenLocales,screenUiOverrides};
 }
 function copyVersions(owner,key,max=12000){
  const saved=owner?.[key+'Locales'];
  return Object.fromEntries(languages.flatMap(([lang])=>lang!=='en'&&typeof saved?.[lang]==='string'?[[lang,saved[lang].slice(0,max)]]:[]));
 }
 function hasCopy(owner,key,lang){return lang==='en'||typeof owner?.[key+'Locales']?.[lang]==='string';}
 function copy(owner,key,lang){return lang!=='en'&&hasCopy(owner,key,lang)?owner[key+'Locales'][lang]:owner[key]??'';}
 function setCopy(owner,key,lang,value){
  if(lang==='en')owner[key]=value;
  else if(valid(lang)===lang)owner[key+'Locales']={...owner[key+'Locales'],[lang]:value};
 }
 function fontFamily(project,module){
  const lang=locale(project,module);
  return ({'zh-TW':'"PingFang TC","Microsoft JhengHei","Noto Sans CJK TC",',ja:'"Hiragino Sans","Yu Gothic","Noto Sans CJK JP",',ko:'"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",'}[lang]||'')+'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif';
 }
 function text(c,project,module,value,x,y,size=34,color='#eee',weight=400,width=1000,align='left'){
  c.save();value=String(value??'');let actual=size;const family=fontFamily(project,module);
  c.font=`${weight} ${actual}px ${family}`;
  const measured=c.measureText(value).width;
  if(measured>width){actual=Math.max(size*.65,size*width/measured);c.font=`${weight} ${actual}px ${family}`;}
  c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y,width);c.restore();
 }
 function format(value,name){return String(value).replaceAll('{name}',String(name));}
 return {languages,modules,keys,values,fieldLabels,ctChatKeys,valid,locale,ui,switchTo,setUi,resetUi,normalize,copyVersions,hasCopy,copy,setCopy,fontFamily,text,format};
})();
if(typeof module!=='undefined')module.exports=ScreenLocale;

;
// ch-style.js
'use strict';
// CH chrome is a rendering skin. It never owns or replaces project content.
const CHStyle=(()=>{
 const kind=value=>['ch','co','ct','translucent'].includes(value)?value:'polybuzz';
 const browseKind=value=>['ch','co'].includes(value)?value:'polybuzz';
 const browseKey=module=>({home:'homeStyle',inbox:'inboxStyle'})[module];
 function setBrowse(project,module,value){
  const key=browseKey(module);
  if(key)project[key]=browseKind(value);
 }
 function setChat(project,appearance){
  project.chatChromeStyle=kind(appearance.chromeStyle);
  project.chatBubbleStyle=kind(appearance.bubbleStyle);
  project.chatQuickRepliesVisible=appearance.quickRepliesVisible!==false;
 }
 const copyKeys={
  chat:['composer','model','intro','free'],
  home:['search','all','romance','enemies','cold','protect','discover','forYou','connect','me'],
  inbox:['favorites','stories','discover','forYou','connect','me']
 };
 const copyLabels={
  chat:['输入框提示','模型名称','介绍标题','免费标签'],
  home:['搜索提示','筛选入口','浪漫分类','宿敌变恋人分类','高冷分类','守护分类','底栏探索','底栏推荐','底栏会话','底栏个人'],
  inbox:['收藏分类','故事分类','底栏探索','底栏推荐','底栏会话','底栏个人']
 };
 const translations={
  en:['Enter your message…','All','Romance','Enemies to Lovers','Cold','Protect','Discover','For You','Connect','Me','Favorites','Stories'],
  de:['Nachricht eingeben…','Alle','Romantik','Von Feinden zu Liebenden','Kühl','Beschützen','Entdecken','Für dich','Chats','Ich','Favoriten','Storys'],
  fr:['Écrivez votre message…','Tout','Romance','Ennemis à amants','Distant','Protecteur','Découvrir','Pour vous','Discussions','Moi','Favoris','Histoires'],
  es:['Escribe tu mensaje…','Todo','Romance','De enemigos a amantes','Frío','Protector','Descubrir','Para ti','Chats','Yo','Favoritos','Historias'],
  'pt-BR':['Digite sua mensagem…','Tudo','Romance','De inimigos a amantes','Frio','Protetor','Descobrir','Para você','Conversas','Eu','Favoritos','Histórias'],
  tr:['Mesajını yaz…','Tümü','Romantizm','Düşmandan sevgiliye','Soğuk','Koruyucu','Keşfet','Sana özel','Sohbet','Ben','Favoriler','Hikâyeler'],
  it:['Scrivi il tuo messaggio…','Tutti','Romantico','Da nemici ad amanti','Freddo','Protettivo','Scopri','Per te','Chat','Io','Preferiti','Storie'],
  'zh-TW':['輸入你的訊息…','全部','浪漫','從宿敵到戀人','高冷','守護','探索','為你推薦','會話','我的','收藏','故事'],
  ja:['メッセージを入力…','すべて','ロマンス','宿敵から恋人へ','クール','守護','発見','おすすめ','チャット','自分','お気に入り','ストーリー'],
  ko:['메시지를 입력하세요…','전체','로맨스','적에서 연인으로','차가운','보호','탐색','추천','대화','나','즐겨찾기','스토리']
 };
 const searchCopy={en:'Search',de:'Suchen',fr:'Rechercher',es:'Buscar','pt-BR':'Pesquisar',tr:'Ara',it:'Cerca','zh-TW':'搜尋',ja:'検索',ko:'검색'};
 const allKeys=['composer','all','romance','enemies','cold','protect','discover','forYou','connect','me','favorites','stories'];
 function language(project,module){return module==='home'?project.homeLocale||'en':project.screenLocales?.[module]||'en';}
 function copy(project,module){
  const lang=language(project,module),raw=translations[lang]||translations.en;
  const defaults={...Object.fromEntries(allKeys.map((key,i)=>[key,raw[i]])),search:searchCopy[lang]||searchCopy.en,model:'Velvet',...(module==='chat'?ScreenLocale.ui(project,'chat'):{})};
  const edits=project.chUiOverrides?.[module]?.[lang];
  return Object.fromEntries((copyKeys[module]||[]).map(key=>[key,typeof edits?.[key]==='string'?edits[key].slice(0,240):defaults[key]]));
 }
 function setCopy(project,module,key,value){
  if(!copyKeys[module]?.includes(key)||typeof value!=='string')return;
  const moduleUi=((project.chUiOverrides??={})[module]??={});
  (moduleUi[language(project,module)]??={})[key]=value.slice(0,240);
 }
 function resetCopy(project,module){
  if(project.chUiOverrides?.[module])delete project.chUiOverrides[module][language(project,module)];
 }

 const W=1080,H=1920;
 const bright='#f8f7fa';
 const background=project=>/^#[a-f0-9]{6}$/i.test(project.browseBackground||'')&&project.browseBackground.toLowerCase()!=='#101011'?project.browseBackground:'#000';
 const fonts=module=>module==='home'?HomeLocale.fontFamily(state.homeLocale):ScreenLocale.fontFamily(state,module);
 function label(c,module,value,x,y,size=36,color=bright,weight=400,align='left',max){
  c.save();c.font=`${weight} ${size}px ${fonts(module)}`;
  c.fillStyle=color;c.textAlign=align;
  if(max===undefined)c.fillText(String(value??''),x,y);else c.fillText(String(value??''),x,y,max);
  c.restore();
 }
 function fit(c,module,value,width,size,weight=400){
  c.save();c.font=`${weight} ${size}px ${fonts(module)}`;
  const line=String(value??'').replace(/\s+/gu,' ').trim();
  if(c.measureText(line).width<=width){c.restore();return line;}
  let short='';for(const part of line){if(c.measureText(short+part+'…').width>width)break;short+=part;}
  c.restore();return short.trimEnd()+'…';
 }
 function gradient(c,x,y,h,stops){const g=c.createLinearGradient(x,y,x,y+h);for(const [at,fill] of stops)g.addColorStop(at,fill);return g;}
 const shine=(c,x,y,h)=>gradient(c,x,y,h,[[0,'#edb5ff'],[.48,'#aa62f8'],[1,'#713ce2']]);
 const glint=(c,x,y,w=28)=>rr(c,x,y,w,8,4,shine(c,x,y,8));
 function stroked(c,x,y,w,h,r,color){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.strokeStyle=color;c.lineWidth=2.5;c.stroke();c.restore();}

 function glyph(c,key,x,y,size,color=bright,active=false){
  c.save();c.translate(x,y);c.scale(size/32,size/32);
  const paths={
   ring:'M5 22 C0 24 -4 22 1 17 C8 10 27 8 31 12 C36 16 23 23 10 25',
   star:'M16 2 L20 11 L30 12 L22 19 L24 30 L16 25 L7 30 L9 19 L2 12 L12 11 Z',
   search:'M21 22 L29 30 M22 13 A9 9 0 1 1 4 13 A9 9 0 0 1 22 13',
   drop:'M8 12 L16 20 L24 12',
   story:'M5 4 H26 V28 L16 22 L5 28 Z',
   bulb:'M11 25 C11 21 5 18 5 12 C5 7 9 3 15 3 M23 5 C26 7 28 10 27 14 C26 19 21 21 21 25 M11 26 H21 M14 30 H18',
   send:'M16 27 V6 M8 14 L16 6 L24 14',
   power:'M25 7 A12 12 0 1 1 8 7 M16 2 V12'
  };
  if(key==='ring'){
   rr(c,5,6,23,20,10,active?'#b173ff':'#55545a');
   uiPath(c,paths.ring,color,2.7);
  }else if(key==='tiles'){
   for(let i=0;i<4;i++)rr(c,2+(i%2)*15,2+Math.floor(i/2)*15,13,13,2,active?['#cfb0ff','#f1e8fd','#985df3','#d989fd'][i]:['#747479','#55555a','#444449','#66666b'][i]);
  }else if(key==='connect'){
   rr(c,2,2,28,28,[14,14,5,14],active?shine(c,2,2,28):'#525255');
   rr(c,9,11,14,3,1.5,active?'#fff':'#aaa');rr(c,9,17,8,3,1.5,active?'#fff':'#aaa');
  }else if(key==='me'){
   rr(c,2,2,28,28,14,'#55555a');
   rr(c,9,11,4,5,2,'#b8b8bd');rr(c,19,11,4,5,2,'#b8b8bd');rr(c,13,20,6,2,1,'#b8b8bd');
  }else if(key==='mask'){
   // Outline, eyelid cutouts and the three sparks, traced separately.
   const path=new Path2D('M7 12 Q8 9 13 8 L24 6 Q29 5 30 9 L29 15 Q29 19 25 22 C23 27 18 30 14 29 C8 28 5 20 5 16 Q5 13 7 12 Z M9 16 Q12 13 16 15 Q15 19 12 19 Q10 18 9 16 Z M18 15 Q20 12 25 13 Q25 16 22 17 Q20 18 18 15 Z M26 9 L26 14 Q28 12 28 9 Z');
   c.fillStyle='#eef0f0';c.fill(path,'evenodd');
   uiPath(c,'M2 6 L5 8 M7 2 L8 5 M1 11 L4 11','#eef0f0',1.75);
  }else if(key==='tool'){
   const path=new Path2D('M14 3 C11 1 8 4 8 7 C4 5 1 9 3 13 C-1 15 0 20 4 21 C2 25 6 28 9 26 C8 30 13 32 15 28 L15 24 H17 V28 C19 32 24 30 23 26 C26 28 30 25 28 21 C32 20 33 15 29 13 C31 9 28 5 24 7 C24 4 21 1 18 3 L17 8 H15 Z M16 15 C8 6 4 16 7 20 C10 24 14 20 16 18 C20 23 25 23 26 18 C27 11 21 9 16 15 Z M14 16 Q10 12 9 16 Q8 21 14 16 Z M18 16 Q23 12 24 16 Q24 21 18 16 Z');
   c.fillStyle='#eef0f0';c.fill(path,'evenodd');
  }else if(key==='model'){
   // Two interleaved diagonal ribbons. The highlights follow the curves.
   c.scale(1,.94);
   const front='M1 20 C0 14 7 7 11 5 C16 2 20 4 20 8 C20 11 17 14 14 17 L9 22 C5 26 1 25 1 20 Z M6 19 C7 19 9 17 11 15 L15 10 C16 8 15 7 13 8 C10 10 7 15 6 19 Z';
   const back='M12 22 C15 17 20 11 23 8 C27 4 31 5 32 9 C33 13 29 17 26 20 C24 22 22 24 24 25 Q26 26 29 23 L30 26 C27 30 22 30 19 27 C17 25 18 22 21 19 L26 13 C29 10 27 9 25 11 L16 22 C14 24 12 27 8 27 Z';
   const ribbons=new Path2D(front+' '+back);
   c.fillStyle=gradient(c,0,3,27,[[0,'#f8daff'],[.24,'#ae8dff'],[.50,'#43368c'],[.66,'#7f48df'],[.83,'#bf9aff'],[1,'#6445ad']]);c.fill(ribbons,'evenodd');
   c.save();c.clip(ribbons,'evenodd');
   uiPath(c,'M-1 22 L10 7 L22 2 M3 25 L16 10 L28 5 M14 27 L28 10 M21 28 L32 20','#ecd5ff',1.8);
   uiPath(c,'M1 22 L15 17 M21 16 L32 14 M9 9 L19 10','#37266c',2.4);
   c.restore();
  }else if(key==='menu'){
   uiPath(c,'M2 7 H29 M2 16 H20 M2 25 H29',color,2.4);
   uiPath(c,'M26 11 L31 16 L26 21 L21 16 Z',color,1,true);
  }else if(key==='story'){
   uiPath(c,paths.story,color,1,true);uiIcon(c,'spark',7,5,15,'#542195');
  }else if(key==='bulb'){uiPath(c,paths.bulb,color,2.1);uiIcon(c,'spark',10,6,13,color);uiIcon(c,'spark',23,0,9,color);}
  else uiPath(c,paths[key]||'',color,key==='search'?2.5:2.3);
  c.restore();
 }
 function status(c,module){
  const value=/^\d{1,2}:\d{2}$/.test(state.statusTime||'')?state.statusTime:'9:41';
  label(c,module,value,56,57,34,'#f1f1f2',600);
  for(const x of [820,912])for(let i=0;i<4;i++)rr(c,x+11*i,57-6.5*(i+1),7,6.5*(i+1),1.5,'#e4e4e7');
  label(c,module,'5G',786,42,19,'#e4e4e7',600);
  label(c,module,'5G',877,42,19,'#e4e4e7',600);
  rr(c,980,32,56,28,6,'#e1e1e4');rr(c,1036,39,5,14,2,'#ddd');
  label(c,module,'83',1007,54,21,'#1c1c1f',700,'center');
 }
 function dock(c,module){
  const ui=copy(state,module),inbox=module==='inbox',top=1743;
  c.fillStyle=gradient(c,0,1685,235,[[0,'#0000'],[.45,'#0007'],[1,inbox?'#000e':'#000b']]);
  c.fillRect(0,1685,W,235);
  rr(c,47,top,986,127,64,inbox?'#111112':'rgba(25,25,28,.87)');stroked(c,47,top,986,127,64,'#5d5b63');
  const xs=[155,343,540,737,925];
  const entries=[['ring','discover'],['tiles','forYou'],null,['connect','connect'],['me','me']];
  for(const [index,entry] of entries.entries()){
   const x=xs[index];
   if(!entry){rr(c,x-43,top+21,86,86,43,shine(c,x-43,top+21,86));uiIcon(c,'spark',x-24,top+40,48,'#fff');continue;}
   const active=entry[0]===(inbox?'connect':'tiles');
   if(active)rr(c,x-89,top+8,178,111,54,'#282829');
   glyph(c,entry[0],x-25,top+20,50,active?'#e9c8ff':'#9b9ba1',active);
   label(c,module,fit(c,module,ui[entry[1]],153,26,active?550:400),x,top+100,26,active?bright:'#858389',active?550:400,'center');
  }
 }
 function badge(c,module,x,y,value,type='story'){
  const width=type==='xp'?104:String(value).length>1?88:74;
  rr(c,x,y,width,43,13,'#341c52');
  if(type==='xp')uiIcon(c,'spark',x+10,y+9,25,'#c07bff');
  else glyph(c,'story',x+11,y+9,26,'#b77bff');
  c.save();c.font=`italic 600 27px ${fonts(module)}`;c.fillStyle='#e0b7ff';
  c.fillText(value,x+(type==='xp'?42:43),y+30);c.restore();
  return width;
 }
 function chatHeader(c,scrim=true){
  if(scrim){c.fillStyle=gradient(c,0,0,234,[[0,'#08080aea'],[.55,'#08080ad6'],[1,'#08080a00']]);c.fillRect(0,0,W,234);}
  status(c,'chat');uiIcon(c,'back',48,111,49,bright);
  const title=fit(c,'chat',chatTitle(),487,44,550);
  label(c,'chat',title,116,151,44,bright,550);
  c.save();c.font=`550 44px ${fonts('chat')}`;
  const x=116+c.measureText(title).width+14;c.restore();
  badge(c,'chat',x,116,'XP1','xp');badge(c,'chat',x+114,116,'1');
  glyph(c,'star',870,109,46,'#f1eff2');glyph(c,'menu',977,109,44,'#ecebef');
 }
 function chatInput(c,y,draft='',h=104){
  rr(c,34,y,1012,h,h/2,'#26282c');stroked(c,34,y,1012,h,h/2,'#36383c');
  const current=[...draft];
  const message=current.length>56?'…'+current.slice(-56).join(''):draft||copy(state,'chat').composer;
  label(c,'chat',fit(c,'chat',message,818,38),79,y+h/2+13,38,draft?bright:'#a09fa4');
  glyph(c,draft?'send':'bulb',949,y+h/2-25,48,'#d7d6da');
 }
 function chatFooter(c,scrim=true){
  if(scrim){c.fillStyle=gradient(c,0,1610,310,[[0,'#090c1100'],[.45,'#090c11d0'],[1,'#090c11fa']]);c.fillRect(0,1610,W,310);}
  for(const [i,key] of ['mask','tool'].entries()){
   const x=38+i*127;rr(c,x,1681,91,91,46,'rgba(60,65,68,.75)');stroked(c,x,1681,91,91,46,'#53575a');
   glyph(c,key,x+20,1701,51);
  }
  const model=fit(c,'chat',copy(state,'chat').model,138,35,400);
  rr(c,292,1681,260,91,46,'rgba(60,65,68,.75)');stroked(c,292,1681,260,91,46,'#53575a');
  glyph(c,'model',319,1702,48,'#be8aff');label(c,'chat',model,385,1740,35,bright,400);
  glyph(c,'drop',511,1714,23,'#ddd');
  chatInput(c,1800);
 }
 const introGeometry=Object.freeze({x:79,width:922,textX:114,textWidth:850,font:32,radius:29});
 let frostScratch;
 function blurBackdrop(c,x,y,width,h,radius){
  if(c.canvas&&c.getTransform&&typeof document!=='undefined'){
   const {a,d,e,f,b, c:skew}=c.getTransform();
   if(a>0&&d>0&&!b&&!skew){
    const px=60*a,py=60*d;
    const left=Math.max(0,Math.floor(x*a+e-px)),right=Math.min(c.canvas.width,Math.ceil((x+width)*a+e+px));
    const top=Math.max(0,Math.floor(y*d+f-py)),bottom=Math.min(c.canvas.height,Math.ceil((y+h)*d+f+py));
    if(right>left&&bottom>top){
     frostScratch??=document.createElement('canvas');
     const scale=2.5;
     const rw=Math.max(1,Math.ceil((right-left)/a/scale)),rh=Math.max(1,Math.ceil((bottom-top)/d/scale));
     if(frostScratch.width!==rw)frostScratch.width=rw;
     if(frostScratch.height!==rh)frostScratch.height=rh;
     const temp=frostScratch.getContext('2d');
     if(temp&&'filter' in temp){
      temp.clearRect(0,0,rw,rh);
      temp.filter='blur(6.5px)';
      temp.drawImage(c.canvas,left,top,right-left,bottom-top,0,0,rw,rh);
      temp.filter='none';
      c.save();c.beginPath();c.roundRect(x,y,width,h,radius);c.clip();
      c.drawImage(frostScratch,(left-e)/a,(top-f)/d,(right-left)/a,(bottom-top)/d);
      c.restore();
     }
    }
   }
  }
 }
 function frostIntro(c,y,h,allowBackdrop){
  const {x,width,radius}=introGeometry;
  if(allowBackdrop)blurBackdrop(c,x,y,width,h,radius);
  const tint=gradient(c,x,y,h,[[0,'rgba(13,15,18,.64)'],[1,'rgba(19,21,25,.51)']]);
  rr(c,x,y,width,h,radius,tint);
 }
 function voice(c,x,y,showVoice,showFree,message){
  const seconds=showVoice?estimateChatVoiceSeconds(message):0;
  const value=[seconds?seconds+'″':'',showFree?copy(state,'chat').free:''].filter(Boolean).join(' · ');
  const display=fit(c,'chat',value,160,23,550);
  c.save();c.font=`550 23px ${fonts('chat')}`;const width=showVoice?85:22,total=display?width+Math.ceil(c.measureText(display).width)+18:width;c.restore();
  rr(c,x,y,total,48,24,'#494b50');
  if(showVoice)for(const [i,h] of [10,19,27,17,10].entries())rr(c,x+23+i*9,y+(48-h)/2,4,h,2,'#f2f2f3');
  if(display)label(c,'chat',display,x+width,y+32,23,'#eee',550);
 }

 const inboxGeometry=Object.freeze({top:217,bottom:1737,row:192,avatar:132});
 function drawInbox(c,o,rows,shift,box,hit){
  const {top,bottom,row,avatar}=box,ui=copy(state,'inbox');
  c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  if(o.bubbles)for(const [i,item] of rows.entries()){
   const y=top+i*row-shift;if(y+row<=top||y>=bottom)continue;
   const ty=Math.max(y,top);hit?.({inbox:i,x:33,y:ty,w:1012,h:Math.min(y+row,bottom)-ty});
   if(o.avatars)pic(c,item.image,35,y+24,avatar,avatar,25,item.crop);
   const x=o.avatars?192:36,yName=y+82,count=Number(item.storyCount)||0;
   const name=fit(c,'inbox',item.name,905-x-(count?101:0),40,400);
   label(c,'inbox',name,x,yName,40,'#d9d8da',400);
   if(count){
    c.save();c.font=`400 40px ${fonts('inbox')}`;const bx=x+c.measureText(name).width+16;c.restore();
    badge(c,'inbox',bx,y+44,String(count));
   }
   label(c,'inbox',fit(c,'inbox',item.date,135,29),1040,yName,29,o.unread&&item.unread?'#a09aa8':'#77777a',400,'right');
   label(c,'inbox',fit(c,'inbox',ScreenLocale.copy(item,'message',ScreenLocale.locale(state,'inbox')),1040-x,30),x,y+134,30,'#8b8a8e');
  }
  c.restore();
  if(o.nav){
   if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,background(state));
   status(c,'inbox');label(c,'inbox',fit(c,'inbox',ui.favorites,335,47,650),407,157,47,'#8c8b8e',650,'center');
   label(c,'inbox',fit(c,'inbox',ui.stories,335,47,650),663,157,47,bright,650,'center');glint(c,649,176);
  }
  if(o.input)dock(c,'inbox');
 }

 function homeLayout(c,t,o,previewScroll){
  const top=o.nav?288:20,bottom=o.input?1815:1902;
  const heights=[top,top],w=518;
  const cards=state.cards.map((card,index)=>{
   const col=heights[0]<=heights[1]?0:1,y=heights[col],x=16+530*col;
   const imageHeight=[640,685,663,705][index%4],copyLines=HomeLocale.wrap(c,card.description,475,31);
   const desc=copyLines.slice(0,3);if(copyLines.length>3)desc[2]=fit(c,'home',desc[2]+'…',475,31);
   const h=imageHeight+64+desc.length*37+22;
   heights[col]+=h+13;
   return {card,index,x,y,w,h,imageHeight,desc};
  });
  const overflow=Math.max(0,Math.max(...heights)-13-bottom);
  const shift=Number.isFinite(previewScroll)?Math.max(0,Math.min(overflow,previewScroll)):overflow*HomeExplore.progress(t,state.duration,HomeExplore.scrollMode(state.homeScrollMode),overflow/(bottom-top));
  return {cards,top,bottom,overflow,shift};
 }
 function drawHome(c,t,o,hit){
  const {cards,top,bottom,shift}=homeLayout(c,t,o,o.previewScroll);
  c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  if(o.bubbles)for(const {card,index,x,y:origin,w,h,imageHeight,desc} of cards){
   const y=origin-shift;if(y+h<=top||y>=bottom)continue;
   const vis=Math.max(y,top);hit?.({card:index,x,y:vis,w,h:Math.min(y+h,bottom)-vis});
   pic(c,card.image,x,y,w,imageHeight,[12,12,1,1],card.crop);
   c.fillStyle=gradient(c,x,y+imageHeight-125,125,[[0,'#0000'],[1,'#000']]);c.fillRect(x,y+imageHeight-125,w,125);
   const by=y+imageHeight+35;
   const count=fit(c,'home',card.interactions||'',132,28);
   label(c,'home',fit(c,'home',card.name,count?332:475,38,500),x+18,by,38,bright,500);
   if(count){
    rr(c,x+w-165,by-23,21,18,4,'#646168');rr(c,x+w-160,by-17,12,2,1,'#1a1a1a');
    label(c,'home',count,x+w-128,by-1,28,'#aaa7ae');
   }
   desc.forEach((line,i)=>label(c,'home',line,x+18,by+44+i*37,31,'#9a989d'));
  }
  c.restore();
  if(o.nav){
   if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,background(state));
   status(c,'home');
   const ui=copy(state,'home');
   rr(c,43,95,868,90,45,'#171719');glyph(c,'search',73,117,42,'#919095');
   label(c,'home',fit(c,'home',ui.search,710,36),133,152,36,'#8b8a8e');
   label(c,'home',fit(c,'home',ui.all,108,34),962,152,34,'#d6d4d8',400,'center');glyph(c,'drop',1019,126,25,'#d6d4d8');
   c.save();c.beginPath();c.rect(0,198,W,90);c.clip();
   let x=43;for(const [i,value] of [ui.forYou,ui.romance,ui.enemies,ui.cold,ui.protect].entries()){
    label(c,'home',value,x,250,36,i?'#929097':bright,i?400:550);
    c.font=`${i?400:550} 36px ${fonts('home')}`;const w=c.measureText(value).width;
    if(!i)glint(c,x+(w-27)/2,264,27);
    x+=w+48;
   }c.restore();
  }
  if(o.input)dock(c,'home');
 }
 return {kind,browseKind,browseKey,background,setBrowse,setChat,copy,copyKeys,copyLabels,setCopy,resetCopy,
  chatHeader,chatFooter,chatInput,introGeometry,blurBackdrop,frostIntro,voice,homeLayout,drawHome,inboxGeometry,drawInbox};
})();
if(typeof module!=='undefined')module.exports=CHStyle;

;
// co-style.js
'use strict';

// Dootchi styling uses the same project content and canvas as the other skins.
const COStyle=(()=>{
 const W=1080,H=1920;
 const light='#f6f4ef',muted='#c5c1b9',yellow='#f4dd6a',ink='#121212';
 const copyKeys={
  chat:['composer','model','intro','disclaimer','restart','history','report','cancel','free'],
  home:['all','forYou','oc','anime','gentle','slice','female','male','others'],
  inbox:['title']
 };
 const copyLabels={
  chat:['输入框提示（{name} 代表角色名）','底栏模型标记','介绍标题','介绍提示','重新开始','历史记录','举报','取消','免费标签'],
  home:['筛选入口','推荐','原创角色','动漫','温柔','日常','女性','男性','其他'],
  inbox:['会话列表标题']
 };
 const common={
  en:['All','OC','Anime','Gentle','Slice of Life','Female','Male','Others','All responses are AI-generated, fictional, and not based on real information.','Restart','History','Report','Cancel'],
  de:['Alle','OC','Anime','Sanft','Alltag','Weiblich','Männlich','Andere','Alle Antworten sind KI-generiert und fiktiv','Neu starten','Verlauf','Melden','Abbrechen'],
  fr:['Tout','OC','Anime','Doux','Tranche de vie','Féminin','Masculin','Autres','Toutes les réponses sont générées par IA et fictives','Recommencer','Historique','Signaler','Annuler'],
  es:['Todos','OC','Anime','Tierno','Vida cotidiana','Femenino','Masculino','Otros','Todas las respuestas son ficticias y generadas por IA','Reiniciar','Historial','Reportar','Cancelar'],
  'pt-BR':['Todos','OC','Anime','Gentil','Dia a dia','Feminino','Masculino','Outros','Todas as respostas são fictícias e geradas por IA','Reiniciar','Histórico','Denunciar','Cancelar'],
  tr:['Tümü','OC','Anime','Nazik','Gündelik Yaşam','Kadın','Erkek','Diğer','Tüm yanıtlar yapay zekâ üretimi ve kurgusaldır','Yeniden başlat','Geçmiş','Bildir','İptal'],
  it:['Tutti','OC','Anime','Gentile','Vita quotidiana','Femminile','Maschile','Altri','Tutte le risposte sono fittizie e generate dall’IA','Ricomincia','Cronologia','Segnala','Annulla'],
  'zh-TW':['全部','原創角色','動漫','溫柔','日常','女性','男性','其他','所有回覆皆由 AI 生成，內容為虛構','重新開始','歷史紀錄','檢舉','取消'],
  ja:['すべて','OC','アニメ','優しい','日常','女性','男性','その他','すべての返信はAIによるフィクションです','再開','履歴','報告','キャンセル'],
  ko:['전체','OC','애니','다정함','일상','여성','남성','기타','모든 답변은 AI가 생성한 허구입니다','다시 시작','기록','신고','취소']
 };
 const translatedKeys=['all','oc','anime','gentle','slice','female','male','others','disclaimer','restart','history','report','cancel'];
 const language=(project,module)=>module==='home'?HomeLocale.valid(project.homeLocale):ScreenLocale.locale(project,module);
 function copy(project,module){
  const lang=language(project,module),ui=module==='home'?HomeLocale.ui(project):ScreenLocale.ui(project,module);
  const defaults={...Object.fromEntries(translatedKeys.map((key,i)=>[key,common[lang][i]])),
   title:ui.title,forYou:ui.forYou,composer:ui.message,model:'MT',intro:ui.intro,free:ui.free};
  const custom=project.coUiOverrides?.[module]?.[lang];
  return Object.fromEntries(copyKeys[module].map(key=>[key,typeof custom?.[key]==='string'?custom[key].slice(0,240):defaults[key]]));
 }
 function setCopy(project,module,key,value){
  if(!copyKeys[module]?.includes(key))return;
  const locales=((project.coUiOverrides??={})[module]??={});
  (locales[language(project,module)]??={})[key]=value.slice(0,240);
 }
 function resetCopy(project,module){
  if(project.coUiOverrides?.[module])delete project.coUiOverrides[module][language(project,module)];
 }
 function fontFor(module){return module==='home'?HomeLocale.fontFamily(state.homeLocale):ScreenLocale.fontFamily(state,'chat');}
 function label(c,module,value,x,y,size,color=light,weight=400,align='left'){
  c.save();c.font=`${weight} ${size}px ${fontFor(module)}`;
  c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y);c.restore();
 }
 function fit(c,module,value,width,size,weight=400){
  return module==='home'?HomeLocale.fit(c,value,width,size,weight):fitChatLabel(c,value,width,size,weight);
 }
 function shade(c,x,y,w,h,stops){
  c.save();
  const g=c.createLinearGradient(x,y,x,y+h);
  for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(x,y,w,h);c.restore();
 }
 function outline(c,x,y,w,h,r,color){
  c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.strokeStyle=color;c.lineWidth=2;c.stroke();c.restore();
 }
 function gestureBar(c){rr(c,437,1896,206,7,4,'#f0efec');}
 function chatHeader(c,scrim=true){
  if(scrim){shade(c,0,0,W,274,[[0,'#12182098'],[.46,'#12182055'],[1,'#12182000']]);}
  status(c);
  rr(c,49,112,112,112,56,'#282a2ac7');
  rr(c,919,112,112,112,56,'#20313eea');
  uiIcon(c,'back',77,140,56,light);
  uiIcon(c,'menu',945,139,55,light);
 }
 function chatInput(c,y,draft='',h=143){
  const ui=copy(state,'chat'),characters=[...draft];
  const value=characters.length>56?'…'+characters.slice(-56).join(''):draft||ScreenLocale.format(ui.composer,chatTitle());
  rr(c,49,y,850,h,h/2,'#484848f7');
  outline(c,49,y,850,h,h/2,'#ffffff35');
  const middle=y+h/2;
  c.save();c.translate(100,middle-27);c.scale(1.65,1.65);
  uiPath(c,'M5 26 L22 9 M13 18 L18 22','#dedcda',5);
  uiPath(c,'M7 4 V11 M3.5 7.5 H10.5 M25 20 V27 M21.5 23.5 H28.5','#dedcda',2.6);
  c.restore();
  if(h===143&&!draft){
   rr(c,142,y-9,106,44,[13,13,13,3],yellow);
   label(c,'chat','NEW',195,y+21,25,'#292308',700,'center');
  }
  label(c,'chat',fit(c,'chat',value,646,40),191,middle+14,40,draft?light:'#b7b5b1');
  if(draft){label(c,'chat','↑',983,middle+18,58,yellow,650,'center');return;}
  c.save();c.translate(951,middle-32);c.scale(2,2);
  uiPath(c,'M7 3 H23 Q29 3 29 10 V21 Q29 27 23 27 H14 L7 31 V27 Q3 27 3 21 V10 Q3 3 7 3 Z',light,1,true);
  uiPath(c,'M10 13 H11 M21 13 H22 M11 19 Q16 23 21 19','#272727',2.1);
  c.restore();
  rr(c,1002,middle-34,13,13,7,'#ed5d62');
 }
 const restingBase=1603;
 function chatFooter(c,scrim=true){
  const model=fit(c,'chat',copy(state,'chat').model,240,40);
  if(scrim){shade(c,0,1518,W,402,[[0,'#12121200'],[.49,'#121212b8'],[.79,'#101010f3'],[1,ink]]);}
  const title=fit(c,'chat',chatTitle(),595,48,650);
  label(c,'chat',title,49,1665,48,light,650);
  c.save();c.font=`650 48px ${fontFor('chat')}`;
  const titleWidth=c.measureText(title).width;c.restore();
  c.save();c.translate(70+titleWidth,1639);
  uiPath(c,'M3 2 L12 11 L3 20','#e8e6df',4);c.restore();
  if(model){
   c.save();c.font=`400 40px ${fontFor('chat')}`;
   const width=Math.max(195,c.measureText(model).width+112);c.restore();
   const x=1031-width;
   rr(c,x,1599,width,86,43,'#25252599');
   outline(c,x,1599,width,86,43,'#ffffff38');
   rr(c,x+31,1629,21,23,10,'#9dc659');
   rr(c,x+43,1619,21,24,10,'#a9d76c');
   rr(c,x+56,1629,21,23,10,'#7cad45');
   rr(c,x+45,1641,17,18,8,'#83b84f');
   label(c,'chat',model,x+89,1656,40,muted);
  }
  chatInput(c,1739);
  gestureBar(c);
 }
 const introGeometry={x:83,width:914,textX:120,textWidth:840,font:39};
 function shortLines(c,value,width,font){
  const rows=wrap(c,value,width,font);
  return rows.length>2?[rows[0],fit(c,'chat',rows[1]+'…',width,font)]:rows;
 }
 function introLayout(c,value){
  const {textWidth,font}=introGeometry;
  const note=copy(state,'chat').disclaimer;
  const noteRows=note?shortLines(c,note,826,36):[];
  const rows=shortLines(c,value,textWidth,font);
  const noteHeight=noteRows.length?36+48*noteRows.length:0;
  return {rows,noteRows,noteHeight,height:noteHeight+(noteHeight?25:0)+165+48*(rows.length-1)+30};
 }
 function chatIntro(c,y,layout){
  const {x,width,textX,font}=introGeometry;
  const {rows,noteRows,noteHeight,height}=layout;
  if(noteHeight){
   rr(c,x,y,width,noteHeight,37,'#575757aa');
   noteRows.forEach((row,i)=>label(c,'chat',row,W/2,y+50+i*48,36,'#e4e0db',400,'center'));
  }
  const cardY=y+noteHeight+(noteHeight?25:0);
  rr(c,x,cardY,width,height-(cardY-y)-30,42,'#56524cf8');
  label(c,'chat',fit(c,'chat',copy(state,'chat').intro,840,40,650),textX,cardY+64,40,light,650);
  rows.forEach((row,i)=>label(c,'chat',row,textX,cardY+119+i*48,font,muted));
 }
 function voice(c,x,y,showVoice,showFree){
  const caption=showFree?fit(c,'chat',copy(state,'chat').free,141,28):'';
  if(!showVoice&&!caption)return;
  c.save();c.font=`600 28px ${fontFor('chat')}`;
  const width=(showVoice?93:18)+(caption?c.measureText(caption).width+28:24);
  rr(c,x,y,width,55,[25,25,25,3],yellow);
  if(showVoice){
   const color='#2b220c';
   rr(c,x+23,y+24,7,7,3.5,color);
   c.translate(x+24,y+27);
   uiPath(c,'M10 -8 Q17 0 10 8 M18 -14 Q31 0 18 14',color,4);
   c.translate(-x-24,-y-27);
  }
  if(caption)label(c,'chat',caption,x+(showVoice?61:17),y+37,28,'#302611',600);
  c.restore();
 }
 function messageRows(c,value,width,font){
  const runs=richRuns(value);
  if(!runs.some(run=>run.italic)||!runs.some(run=>!run.italic&&run.text.trim()))return richLines(c,value,width,font);
  const rows=[];
  for(const run of runs){
   const content=run.text.trim();
   if(!content)continue;
   const block=richLines(c,run.italic?'*'+content+'*':content,width,font);
   if(rows.length)block[0].before=font*.44;
   rows.push(...block);
  }
  return rows;
 }
 const lineHeight=font=>font*1.38;
 function textSpan(rows,font){
  return Math.max(0,rows.length-1)*lineHeight(font)+rows.reduce((height,row)=>height+(row.before||0),0);
 }
 function paintMessage(c,rows,x,baseline,font){
  for(const row of rows){
   baseline+=row.before||0;
   let left=x;
   for(const run of row.runs){
    richFont(c,font,run.italic);
    c.fillStyle=run.italic?'#c9c4bb':'#f8f7f3';
    c.fillText(run.text,left,baseline);left+=run.width;
   }
   baseline+=lineHeight(font);
  }
 }
 const actionSpace=103;
 function messageActions(c,x,y){
  rr(c,x,y,110,78,39,'#211f1eea');
  rr(c,x+130,y,110,78,39,'#161616f5');
  c.save();c.translate(x+30,y+21);c.scale(1.18,1.18);
  uiPath(c,'M0 4 Q0 1 4 3 L18 12 Q21 14 18 17 L4 26 Q0 28 0 25 Z','#a49e98',1,true);
  uiPath(c,'M14 4 Q14 1 18 3 L32 12 Q35 14 32 17 L18 26 Q14 28 14 25 Z',light,1,true);
  c.restore();
  c.save();c.translate(x+167,y+20);c.scale(1.28,1.28);
  uiPath(c,'M26 16 A11 11 0 1 0 15 27 M19 15 L26 20 L30 13',light,3.3);
  c.restore();
 }
 function more(c){
  const ui=copy(state,'chat');
  rr(c,0,0,W,H,0,'#0009');
  rr(c,22,1274,1036,626,65,'#101011f8');
  outline(c,22,1274,1036,626,65,'#ffffff31');
  for(const [i,key] of ['restart','history','report','cancel'].entries()){
   const y=1324+i*134;
   if(key!=='cancel')rr(c,86,y,908,100,50,'#2b2b2d');
   label(c,'chat',fit(c,'chat',ui[key],840,40,500),W/2,y+64,40,light,500,'center');
  }
  gestureBar(c);
 }

 function browseBackground(project){
  const custom=project.browseBackground;
  return /^#[a-f0-9]{6}$/i.test(custom||'')&&custom.toLowerCase()!=='#101011'?custom:ink;
 }
 function homeLayout(c,t,o){
  const expanded=state.homeSearchMode!=='compact';
  const top=o.nav?(expanded?398:289):20,bottom=o.input?1742:1891;
  const w=492,h=548,gap=24;
  const cards=state.cards.map((card,index)=>({card,index,x:33+(w+30)*(index%2),y:top+(h+gap)*Math.floor(index/2),w,h}));
  const overflow=Math.max(0,(cards.at(-1)?.y??top)+(cards.length?h:0)-bottom);
  const mode=HomeExplore.scrollMode(state.homeScrollMode);
  const shift=Number.isFinite(o.previewScroll)?Math.max(0,Math.min(overflow,o.previewScroll)):
   overflow*HomeExplore.progress(t,state.duration,mode,overflow/Math.max(1,bottom-top));
  const collapse=o.nav&&expanded&&mode==='native'&&state.coHomeFilterOpen!==true?Math.min(109,shift):0;
  return {cards,top:top-collapse,bottom,expanded,collapse,shift,overflow};
 }
 function homeCard(c,{card,x,w,h},y){
  c.save();c.beginPath();c.roundRect(x,y,w,h,56);c.clip();
  rr(c,x,y,w,h,0,'#222223');
  pic(c,card.image,x,y,w,h,0,card.crop);
  shade(c,x,y+h-232,w,232,[[0,'#22222300'],[.49,'#222223e6'],[1,'#222223']]);
  const count=fit(c,'home',card.interactions||'',119,28);
  if(count){
   c.font=`28px ${fontFor('home')}`;
   const chipWidth=c.measureText(count).width+61;
   rr(c,x+25,y+21,chipWidth,42,21,'#252524b8');
   uiIcon(c,'bubble',x+37,y+30,25,'#e4e0d9');
   label(c,'home',count,x+69,y+51,28,light);
  }
  label(c,'home',fit(c,'home',card.name,w-58,41,500),x+29,y+h-127,41,light,500);
  const rows=HomeLocale.wrap(c,card.description||'',w-58,35);
  rows.slice(0,2).forEach((row,i)=>{
   const value=i===1&&rows.length>2?fit(c,'home',row+'…',w-58,35):row;
   label(c,'home',value,x+29,y+h-76+i*42,35,muted);
  });
  c.restore();
 }
 function browseDock(c,selected=0){
  rr(c,190,1744,700,123,59,'#121212ec');
  outline(c,190,1744,700,123,59,'#ffffff25');
  const icons=[
   'M4 15 L16 4 L28 15 M7 15 V25 Q7 28 10 28 H22 Q25 28 25 25 V15',
   'M4 28 V8 Q4 5 8 5 H24 Q28 5 28 9 V18 Q28 22 24 22 H12 Q8 22 6 25',
   'M4 8 Q4 5 8 5 H24 Q28 5 28 9 V21 Q28 24 24 24 H21 L23 29 M11 24 L9 29 M4 20 V8 M12 14 Q16 18 20 14'
  ];
  for(const [i,path] of icons.entries()){
   c.save();c.translate(290+i*221,1767);c.scale(1.7,1.7);
   uiPath(c,path,i===selected?light:'#929190',2.7);c.restore();
  }
  rr(c,305+selected*221,1846,23,8,4,yellow);
  gestureBar(c);
 }
 function homeNavigation(c,{top,expanded,collapse},o){
  const ui=copy(state,'home');
  if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,browseBackground(state));
  status(c);
  const searchY=134-collapse;
  if(expanded&&collapse<109){
   c.save();c.beginPath();c.rect(0,97,W,155);c.clip();
   rr(c,31,searchY,874,108,54,'#242424');
   outline(c,31,searchY,874,108,54,'#ffffff18');
   c.save();c.translate(85,searchY+34);c.scale(1.22,1.22);
   uiPath(c,'M22 13 A9 9 0 1 1 4 13 A9 9 0 0 1 22 13 M21 21 L29 29','#aeaba7');c.restore();
   const value=state.homeSearchText??HomeLocale.ui(state).search;
   label(c,'home',fit(c,'home',value,724,36),141,searchY+67,36,'#aeaba7');
   c.restore();
  }
  const tabsY=top-75;
  if(!expanded||collapse>=109){
   c.save();c.translate(38,127);c.scale(1.35,1.35);
   uiPath(c,'M22 13 A9 9 0 1 1 4 13 A9 9 0 0 1 22 13 M21 21 L29 29',light);c.restore();
  }
  const allY=expanded&&collapse<109?Math.max(125,searchY+69):157;
  label(c,'home',fit(c,'home',ui.all,108,38),969,allY,38,light,500,'center');
  uiIcon(c,'chevron',1010,allY-26,36,light);
  c.save();c.beginPath();c.rect(0,tabsY-49,W,72);c.clip();
  let x=34;
  for(const [i,key] of ['forYou','oc','anime','gentle','slice'].entries()){
   const value=ui[key],weight=i?400:650;
   label(c,'home',value,x,tabsY,39,i?muted:light,weight);
   c.font=`${weight} 39px ${fontFor('home')}`;
   const width=c.measureText(value).width;
   if(!i)rr(c,x+(width-35)/2,tabsY+20,35,10,5,yellow);
   x+=width+44;
  }
  c.restore();
  if(state.coHomeFilterOpen===true){
   const menuY=expanded?253:181;
   rr(c,708,menuY,339,441,56,'#262627f9');
   for(const [index,key] of ['all','female','male','others'].entries()){
    label(c,'home',fit(c,'home',ui[key],278,37,500),877,menuY+77+105*index,37,light,500,'center');
   }
  }
 }
 function drawHome(c,t,o,hit){
  const layout=homeLayout(c,t,o),{cards,top,bottom,shift}=layout;
  const drawBottom=o.input?H:bottom;
  c.save();c.beginPath();c.rect(0,top,W,drawBottom-top);c.clip();
  if(o.bubbles)for(const box of cards){
   const {index,x,w,h}=box,y=box.y-shift;
   if(y+h<=top||y>=drawBottom)continue;
   const hitTop=Math.max(y,top),hitBottom=Math.min(y+h,bottom);
   if(hitBottom>hitTop)hit?.({card:index,x,y:hitTop,w,h:hitBottom-hitTop});
   homeCard(c,box,y);
  }
  c.restore();
  if(o.input)browseDock(c);
  if(o.nav)homeNavigation(c,layout,o);
 }
 const inboxGeometry=Object.freeze({top:218,bottom:1723,row:202,avatar:132});
 function drawInbox(c,o,rows,shift,{top,bottom,row,avatar},hit){
  const label=(value,x,y,size,color,weight,width,align)=>ScreenLocale.text(c,state,'inbox',value,x,y,size,color,weight,width,align);
  const lang=language(state,'inbox');
  c.save();c.beginPath();c.rect(0,top,W,bottom-top);c.clip();
  if(o.bubbles)for(const [i,item] of rows.entries()){
   const y=top+i*row-shift;
   const hitTop=Math.max(y,top),hitBottom=Math.min(y+row,bottom);
   if(hitBottom<=hitTop)continue;
   hit?.({inbox:i,x:42,y:hitTop,w:996,h:hitBottom-hitTop});
   if(o.avatars)pic(c,item.image,42,y+17,avatar,avatar,32,item.crop);
   const x=o.avatars?202:42,unread=o.unread&&item.unread;
   label(item.name,x,y+68,46,light,unread?650:500,866-x);
   label(item.date,1036,y+66,30,'#a09d98',400,159,'right');
   const snippetWidth=1036-x-(unread?28:0);
   label(ScreenLocale.copy(item,'message',lang),x,y+119,34,'#a7a39f',400,snippetWidth);
   if(unread)rr(c,1021,y+99,13,13,7,yellow);
  }
  c.restore();
  if(o.nav){
   if(!o.transparent&&o.background!==false)rr(c,0,0,W,top,0,browseBackground(state));
   status(c);
   label(copy(state,'inbox').title,42,163,64,light,650,990);
  }
  if(o.input)browseDock(c,1);
 }
 return {copyKeys,copyLabels,copy,setCopy,resetCopy,chatHeader,chatFooter,chatInput,chatIntro,voice,
  messageRows,textSpan,paintMessage,messageActions,actionSpace,introLayout,restingBase,more,browseBackground,homeLayout,drawHome,inboxGeometry,drawInbox};
})();

;
// chat-chrome.js
// Vector UI stays crisp in preview and at either export resolution.
function uiPath(c,path,color='#eee',width=2.6,fill=false){const p=new Path2D(path);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';fill?c.fill(p):c.stroke(p)}
function uiIcon(c,kind,x,y,size,color='#eee'){c.save();c.translate(x,y);c.scale(size/32,size/32);
const paths={back:'M21 4 L9 16 L21 28',chevron:'M10 13 L16 19 L22 13',book:'M11 5 H4 V26 H12 L16 30 L20 26 H28 V5 H22 M16 3 V16 M16 22 V22.5',menu:'M3 6 H28 M3 16 H15 M3 26 H13',spark:'M16 3 Q18 14 29 16 Q18 18 16 29 Q14 18 3 16 Q14 14 16 3 Z',bubble:'M19 3 C1 -1 -4 25 12 28 Q19 31 25 27 L29 29 L28 21 Q32 15 28 10',speaker:'M5 14 L10 14 L15 9 V24 L10 19 H5 Z',waves:'M20 11 Q26 16 20 22 M25 6 Q34 16 25 27',brain:'M14 4 C9 0 7 5 8 8 C2 6 1 14 6 16 C0 20 5 26 9 24 C7 30 14 33 14 27 Z M18 4 C23 0 25 5 24 8 C30 6 31 14 26 16 C32 20 27 26 23 24 C25 30 18 33 18 27 Z'};
if(kind==='poly'){
// Trace the six open, interlocking strokes in the supplied PolyBuzz reference.
// Keep each break: joining these strokes produces an incorrect six-pointed star.
c.scale(.5,.5);
for(const path of [
'M18 43 L2 16 Q1 13 5 13 H12',
'M8 31 L26 2 Q28 -1 30 2 L35 10',
'M28 15 H59 Q63 15 61 19 L57 26',
'M46 22 L62 49 Q64 52 60 52 H52',
'M56 36 L38 65 Q36 68 34 65 L29 57',
'M36 51 H5 Q1 51 3 47 L7 40'
])uiPath(c,path,color,4.5);
}
else if(kind==='grid'){for(let j=0;j<2;j++)for(let i=0;i<2;i++){c.beginPath();c.roundRect(3+i*17,3+j*17,10,10,2);c.strokeStyle=color;c.lineWidth=2.6;c.stroke()}c.beginPath();c.arc(32,-3,4,0,Math.PI*2);c.fillStyle='#ff3038';c.fill()}
else if(kind==='magic'){uiPath(c,'M20 3 C8 -1 1 7 2 17 C3 27 14 32 23 27 L29 29 L27 22 Q31 16 28 12',color,2.2);uiIcon(c,'spark',9,9,17,color);uiIcon(c,'spark',23,0,10,color)}
else {uiPath(c,paths[kind]||'',color,2.6,['spark','brain','speaker'].includes(kind));if(kind==='menu')uiIcon(c,'spark',22,17,13,color)}c.restore()}
function fitChatLabel(c,value,max,size,weight='400'){
 c.save();
 c.font=`${weight} ${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,'chat')}`;
 const label=String(value).replace(/\s+/g,' ').trim();
 if(c.measureText(label).width<=max){c.restore();return label;}
 const letters=typeof Intl.Segmenter==='function'
   ? Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(label),item=>item.segment)
   : Array.from(label);
 let end=0;
 while(end<letters.length&&c.measureText(letters.slice(0,end+1).join('')+'…').width<=max)end++;
 c.restore();
 return letters.slice(0,end).join('').trimEnd()+'…';
}
function chatHeader(c,style=state.chatChromeStyle,avatars=true,shade=true){
if(style==='ch')return CHStyle.chatHeader(c,shade);
if(style==='co')return COStyle.chatHeader(c,shade);
if(style==='ct')return ctChatHeader(c,avatars,shade);
if(style==='translucent')return translucentChatHeader(c,shade);
c.save();
// Keep the scrim in the shared canvas renderer so transparent exports retain it.
// Fade out well above the conversation; no hard navigation background edge.
const scrim=c.createLinearGradient(0,0,0,280);
scrim.addColorStop(0,'rgba(0,0,0,0.40)');
scrim.addColorStop(.40,'rgba(0,0,0,0.24)');
scrim.addColorStop(1,'rgba(0,0,0,0)');
if(shade){c.fillStyle=scrim;c.fillRect(0,0,1080,280);}
// Shadows apply only to lettering and glyphs, not the translucent capsules.
const shadowed=(draw)=>{c.save();c.shadowColor='rgba(0,0,0,0.36)';c.shadowBlur=3;c.shadowOffsetX=0;c.shadowOffsetY=1.5;draw();c.restore()};
const icon=(...args)=>shadowed(()=>uiIcon(...args));
const label=(...args)=>shadowed(()=>text(...args));
c.translate(0,-85);icon(c,'back',48,132,48);label(c,fitChatLabel(c,chatTitle(),272,45,'600'),160,179,45,'#f6f6f7','600');
c.save();c.strokeStyle='#ffffff45';c.lineWidth=2;c.beginPath();c.roundRect(450,119,199,76,38);c.fillStyle='#25233130';c.fill();c.stroke();icon(c,'poly',474,136,41,'#c7a6ff');label(c,'Sov',523,171,40,'#fff');icon(c,'chevron',601,146,28);
c.beginPath();c.roundRect(711,119,84,76,38);c.fillStyle='#25233130';c.fill();c.stroke();(()=>{const g=c.createLinearGradient(731,137,775,181);g.addColorStop(0,'#edb7fa');g.addColorStop(.5,'#c68df0');g.addColorStop(1,'#9877e5');icon(c,'brain',731,137,44,g)})();icon(c,'book',862,133,48);icon(c,'menu',984,133,49);c.restore();c.restore()}
function chatFooter(c,style=state.chatChromeStyle,quickRepliesVisible=state.chatQuickRepliesVisible,o={}){
 if(style==='ct'){
  ctChatInput(c,ctComposer.top,'',ctComposer.height,!o.transparent&&o.background!==false,o.ctBackdrop);
  rr(c,343,1897,394,10,5,'#eee');
  return;
 }
 if(style==='ch')return CHStyle.chatFooter(c,o.shade);
 if(style==='co')return COStyle.chatFooter(c,o.shade);
 if(style==='translucent')return translucentChatFooter(c,quickRepliesVisible);
 rr(c,0,1755,1080,165,0,'rgba(58,46,76,0.62)');
 uiIcon(c,'poly',38,1791,65,'#ece9f0');
 rr(c,143,1773,792,113,36,'rgba(164,155,180,0.57)');
 text(c,fitChatLabel(c,ScreenLocale.format(ScreenLocale.ui(state,'chat').message,chatTitle()),622,39),204,1845,39,'#e1dce8');
 uiIcon(c,'magic',846,1803,54);
 uiIcon(c,'grid',982,1805,49);
 rr(c,343,1897,394,10,5,'#eee');
}

const ctComposer={top:1624,height:240,inset:46};
const ctVoiceTabSize={width:82,height:50,overlap:18};
function ctChatHeader(c,avatars,shade=true){
 c.save();
 const scrim=c.createLinearGradient(0,0,0,262);
 scrim.addColorStop(0,'rgba(9,12,18,.64)');
 scrim.addColorStop(.5,'rgba(9,12,18,.32)');
 scrim.addColorStop(1,'rgba(9,12,18,0)');
 if(shade){c.fillStyle=scrim;c.fillRect(0,0,1080,262);}
 status(c);
 c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=5;
 uiIcon(c,'back',48,113,54,'#fbfbfc');
 const showPortrait=avatars&&state.characterAvatarVisible!==false&&Boolean(state.avatar);
 if(showPortrait)pic(c,state.avatar,119,97,72,72,36,state.imageCrops?.avatar);
 const titleX=showPortrait?214:120;
 const title=fitChatLabel(c,chatTitle(),920-titleX,46,'600');
 text(c,title,titleX,149,46,'#fafafb','600');
 for(const x of [972,995,1018])rr(c,x,131,8,8,4,'#fbfbfc');
 c.restore();
}

function ctChatInput(c,y,draft='',height=ctComposer.height,allowBackdrop=false,backdrop){
 const expanded=height===ctComposer.height;
 const x=ctComposer.inset,width=1080-2*x,radius=expanded?54:32;
 if(allowBackdrop){
  if(backdrop){
   c.save();c.beginPath();c.roundRect(x,y,width,height,radius);c.clip();
   c.drawImage(backdrop,0,0,1080,1920);c.restore();
  }else if(backdrop===undefined)CHStyle.blurBackdrop(c,x,y,width,height,radius);
 }
 c.save();
 c.beginPath();
 c.roundRect(x,y,width,height,radius);
 const tint=c.createLinearGradient(0,y,0,y+height);
 tint.addColorStop(0,'rgba(39,39,41,.36)');
 tint.addColorStop(1,'rgba(22,22,25,.49)');
 c.fillStyle=tint;
 c.fill();
 c.lineWidth=2;
 c.strokeStyle='rgba(255,255,255,.29)';
 c.stroke();
 const copy=ScreenLocale.ui(state,'chat');
 const placeholder=ScreenLocale.format(copy.ctComposer,chatTitle());
 const characters=[...draft];
 const value=characters.length>48?'…'+characters.slice(-48).join(''):draft||placeholder;
 const labelY=expanded?y+75:y+height/2+13;
 text(c,fitChatLabel(c,value,expanded?900:790,38),x+38,labelY,38,draft?'#fafafa':'#d8d8da','500');
 if(expanded){
  const chipsY=y+145;
  const personaWidth=ctComposerChip(c,x+26,chipsY,copy.ctPersona,
   'M11 9 A5 5 0 1 0 21 9 A5 5 0 1 0 11 9 M5 27 V24 C5 16 27 16 27 24 V27');
  ctComposerChip(c,x+26+personaWidth+14,chipsY,copy.ctIdeas,
   'M8 25 L11 18 L23 6 L27 10 L15 22 L8 25 Z M7 7 V13 M4 10 H10','#e4d6fa');
 }else if(draft){
  const middle=y+height/2;
  rr(c,929,middle-33,66,66,33,'rgba(255,255,255,.14)');
  c.translate(946,middle-16);
  uiPath(c,'M6 17 L16 7 L26 17 M16 7 V26','#eee',2.6);
 }
 c.restore();
}

function ctComposerChip(c,x,y,label,icon,color='#efeff0'){
 const title=fitChatLabel(c,label,238,31,'500');
 c.font=`500 31px ${ScreenLocale.fontFamily(state,'chat')}`;
 const width=Math.ceil(c.measureText(title).width)+83;
 rr(c,x,y,width,64,27,'rgba(244,244,248,.105)');
 text(c,title,x+58,y+43,31,'#ededee','500');
 c.save();c.translate(x+16,y+16);uiPath(c,icon,color,2.4);c.restore();
 return width;
}

let ctBlurredBackground;
function captureCtBackdrop(c){
 if(!c.canvas||!c.getTransform||typeof document==='undefined')return null;
 const {a,b,c:skew,d,e,f}=c.getTransform();
 if(a<=0||d<=0||b||skew)return null;
 if(!ctBlurredBackground){
  ctBlurredBackground=document.createElement('canvas');
  ctBlurredBackground.width=360;
  ctBlurredBackground.height=640;
 }
 const backdrop=ctBlurredBackground.getContext('2d');
 if(!backdrop||!('filter' in backdrop))return null;
 backdrop.clearRect(0,0,360,640);
 backdrop.filter='blur(6px) saturate(1.22) brightness(.87)';
 // Capture once before drawing any chat elements, so their ink cannot bleed into the glass.
 backdrop.drawImage(c.canvas,e,f,1080*a,1920*d,0,0,360,640);
 backdrop.filter='none';
 return ctBlurredBackground;
}

function paintCtGlass(c,backdrop,x,y,w,h,radius,opacity,light){
 if(opacity<=0||h<=0)return;
 if(backdrop){
  c.save();
  c.beginPath();
  c.roundRect(x,y,w,h,radius);
  c.clip();
  c.globalAlpha*=Math.min(1,opacity*1.5);
  c.drawImage(backdrop,0,0,1080,1920);
  c.restore();
 }
 const tone=light?122:16;
 const alpha=opacity*(light?.48:.56);
 rr(c,x,y,w,h,radius,`rgba(${tone},${tone},${tone},${alpha})`);
}

function ctVoiceTab(c,x,y,voice,free,backdrop){
 const label=free?fitChatLabel(c,ScreenLocale.ui(state,'chat').free,140,24):'';
 if(!voice&&!label)return;
 c.save();
 c.font=`400 24px ${ScreenLocale.fontFamily(state,'chat')}`;
 const {width:iconWidth,height}=ctVoiceTabSize;
 const width=(voice?iconWidth:18)+(label?c.measureText(label).width+18:0);
 paintCtGlass(c,backdrop,x,y,width,height,20,.84,true);
 if(voice){
  rr(c,x+26,y+22,7,7,3.5,'#f9f9fa');
  c.translate(x+29,y+25);
  uiPath(c,'M10 -7 Q16 0 10 7 M17 -13 Q28 0 17 13','#f9f9fa',4);
  c.translate(-x-29,-y-25);
 }
 if(label)text(c,label,x+(voice?iconWidth-6:18),y+33,24,'#eee');
 c.restore();
}

function chatQuickReplies(style=state.chatChromeStyle,visible=state.chatQuickRepliesVisible){
 if(style!=='translucent'||visible===false)return [];
 const copy=ScreenLocale.ui(state,'chat');
 return [copy.quickReply1,copy.quickReply2,copy.quickReply3].map(value=>value.trim()).filter(Boolean);
}

function chatInputRestingBase(style=state.chatChromeStyle,quickRepliesVisible=state.chatQuickRepliesVisible){
 if(style==='ch')return 1690;
 if(style==='co')return COStyle.restingBase;
 if(style==='ct')return ctComposer.top-18;
 if(style!=='translucent')return 1735;
 return chatQuickReplies(style,quickRepliesVisible).length?1575:1748;
}

function translucentChatHeader(c,shade=true){
 c.save();
 const scrim=c.createLinearGradient(0,0,0,198);
 scrim.addColorStop(0,'rgba(0,0,0,.68)');
 scrim.addColorStop(.52,'rgba(0,0,0,.59)');
 scrim.addColorStop(1,'rgba(0,0,0,0)');
 c.fillStyle=scrim;
 if(shade)c.fillRect(0,0,1080,198);
 c.fillStyle='rgba(255,255,255,.06)';
 c.fillRect(28,140,1024,2);
 uiIcon(c,'back',49,43,51,'#faf9fb');
 text(c,fitChatLabel(c,chatTitle(),665,50,'600'),111,90,50,'#f8f7fa','600');
 c.save();
 c.translate(889,41);
 c.scale(1.65,1.65);
 uiPath(c,'M16 3 Q17 2 18 5 L21 11 L28 12 Q32 12 30 15 L24 21 L25 28 Q25 31 22 29 L16 26 L10 29 Q7 30 7 27 L8 21 L2 15 Q0 13 4 12 L11 11 L14 5 Q15 3 16 3 Z','#f8d370',1.8,true);
 c.restore();
 c.save();
 c.translate(986,43);
 c.scale(1.65,1.65);
 uiPath(c,'M5 29 V4 Q9 2 15 5 Q20 7 27 4 V21 Q22 23 16 21 Q10 19 5 22','rgba(245,243,250,.88)',2.4);
 c.restore();
 c.restore();
}

function translucentChatControl(c,x,y,width,height,radius){
 c.beginPath();
 c.roundRect(x,y,width,height,radius);
 c.fillStyle='rgba(255,255,255,.102)';
 c.fill();
 c.lineWidth=1.5;
 c.strokeStyle='rgba(255,255,255,.16)';
 c.stroke();
}

function translucentChatInput(c,y,draft='',height=127){
 c.save();
 translucentChatControl(c,36,y,1008,height,35);
 const placeholder=ScreenLocale.format(ScreenLocale.ui(state,'chat').message,chatTitle());
 const characters=Array.from(draft);
 const value=characters.length>44?'…'+characters.slice(-44).join(''):draft||placeholder;
 text(c,fitChatLabel(c,value,770,41),78,y+height/2+15,41,'rgba(255,255,255,.88)');
 const buttonHeight=height===127?93:77;
 rr(c,902,y+(height-buttonHeight)/2,142,buttonHeight,42,'#a052f6');
 c.translate(950,y+height/2-21);
 c.scale(1.45,1.45);
 uiPath(c,'M5 15 L16 4 L27 15 M16 4 V28','#fff',3.3);
 c.restore();
}

function translucentChatFooter(c,quickRepliesVisible){
 const replies=chatQuickReplies('translucent',quickRepliesVisible);
 if(replies.length){
  c.save();
  const copy=ScreenLocale.ui(state,'chat');
  text(c,fitChatLabel(c,copy.tryAsking,1008,36),36,1618,36,'rgba(255,255,255,.65)');
  c.beginPath();
  c.rect(0,1638,1080,101);
  c.clip();
  let x=36;
  for(const reply of replies){
   const visible=fitChatLabel(c,reply,530,36);
   c.font=`400 36px ${ScreenLocale.fontFamily(state,'chat')}`;
   const width=Math.ceil(c.measureText(visible).width)+76;
   translucentChatControl(c,x,1645,width,82,34);
   text(c,visible,x+38,1698,36,'rgba(255,255,255,.65)');
   x+=width+22;
  }
  c.restore();
 }
 translucentChatInput(c,1768);
}

function estimateChatVoiceSeconds(message){
 const dialogue=richRuns(message).filter(run=>!run.italic).map(run=>run.text).join(' ');
 const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
 const syllables=(dialogue.match(cjk)||[]).length;
 const words=(dialogue.replace(cjk,' ').match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[]).length;
 return syllables||words?Math.ceil(syllables/4.5+words/2.5):0;
}

function translucentBubbleBadge(c,x,y,available,voice,free,message=''){
 const seconds=voice?estimateChatVoiceSeconds(message):0;
 const duration=seconds?`${seconds}″`:'';
 const freeLabel=free?ScreenLocale.ui(state,'chat').free:'';
 const label=[duration,freeLabel].filter(Boolean).join(' · ');
 c.save();
 const padding=voice?43:14;
 c.font=`500 25px ${ScreenLocale.fontFamily(state,'chat')}`;
 const required=label?Math.ceil(c.measureText(label).width)+padding+14:66;
 const width=Math.min(available,required);
 c.beginPath();
 c.roundRect(x,y,width,55,23);
 c.fillStyle='rgba(111,67,173,.16)';
 c.strokeStyle='rgba(179,127,255,.75)';
 c.lineWidth=2;
 c.fill();
 c.stroke();
 if(voice){
  c.save();
  c.translate(x+(label?17:(width-19)/2),y+16);
  uiPath(c,'M0 0 Q0 -3 3 -1 L18 9 Q21 11 18 13 L3 23 Q0 24 0 21 Z','#b674ff',1,true);
  c.restore();
 }
 if(label)ScreenLocale.text(c,state,'chat',label,x+padding,y+36,25,'#c595ff',500,width-padding-14);
 c.restore();
}

;
// export-files.js
/* Download once on export. Keep the same bytes for retries until replaced. */
(function(){
let current=null;
function standalone(record){
 const token=crypto.randomUUID(),origin=location.origin;
 const target=new URL('save-file.html',location.href);target.hash=token;
 // Open synchronously in the user's click; send only to this exact same-origin window.
 let child;let timer;
 const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',receive)};
 const receive=e=>{if(e.origin!==origin||e.source!==child||e.data?.token!==token)return;
  if(e.data.type==='polybuzz-save-ready')child.postMessage({type:'polybuzz-save-file',token,blob:record.blob,name:record.name},origin);
  if(e.data.type==='polybuzz-save-received'){cleanup();status('文件已交给独立保存窗口，请在该窗口选择保存位置。',record)}
 };
 window.addEventListener('message',receive);child=window.open(target.href,'_blank');
 if(!child){cleanup();status('保存窗口被拦截，请允许本站弹出窗口后再点击。原文件仍保留。',record);return}
 timer=setTimeout(()=>{cleanup();status('未能向保存窗口传递文件。请保留本页；可在 Chrome 独立标签页打开模拟器后导出。',record)},30000);
 status('正在将已生成文件交给独立保存窗口，无需重新编码…',record);
}

const status=(message,record=current)=>{if(record&&record===current)record.feedback.textContent=message};
function clear(){if(current){URL.revokeObjectURL(current.url);current=null}document.querySelector('#downloadReady')?.remove()}
function dataURL(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('兼容下载准备失败，请重试下载'));reader.readAsDataURL(blob)})}
async function present(blob,name,container=document.querySelector('.export'),feedback=document.querySelector('#exportStatus')){
 if(!blob||!blob.size)throw Error('导出文件为空，请重新生成');
 const url=URL.createObjectURL(blob),record={blob,name,url,feedback};
 clear();current=record;
 const box=document.createElement('section');box.id='downloadReady';box.className='download-result';
 const info=document.createElement('p');info.textContent=name+' · '+(blob.size/1024/1024).toFixed(2)+' MB';box.append(info);
 const auto=container.matches('.export');
 if(auto && window.parent !== window && location.search.includes('frame')) {
  window.parent.postMessage({type:'frame:chat-export',blob,name},location.origin);
 }
 const link=document.createElement('a');link.className='downloadlink';link.download=name;link.href=url;
 link.textContent=auto?'重新下载':'下载项目';
 link.onclick=()=>status('已发起下载，请查看浏览器下载列表。未收到文件可重新下载。',record);
 box.append(link);
 const alternatives=document.createElement('details'),altTitle=document.createElement('summary');altTitle.textContent='其他保存方式';alternatives.append(altTitle);box.append(alternatives);
 if(typeof window.showSaveFilePicker==='function'){
  const save=document.createElement('button');save.className='wide';save.textContent='另存为…';
  save.onclick=async()=>{let writable;try{
   const handle=await window.showSaveFilePicker({suggestedName:name});
   writable=await handle.createWritable();await writable.write(blob);await writable.close();writable=null;
   status('已保存：'+name,record);
  }catch(err){if(writable)await writable.abort().catch(()=>{});status(err.name==='AbortError'?'已取消保存，文件仍可下载。':'当前窗口不允许另存，请使用下载链接。',record)}};
  alternatives.append(save);
 }
 const external=document.createElement('button');external.className='wide';external.textContent='独立窗口保存';external.onclick=()=>standalone(record);alternatives.append(external);
 const file=new File([blob],name,{type:blob.type});
 if(navigator.canShare?.({files:[file]})){
  const share=document.createElement('button');share.className='wide';share.textContent='系统分享 / 存储到文件';
  share.onclick=async()=>{try{await navigator.share({files:[file],title:name});status('已交给系统处理，请在系统中确认保存。',record)}catch(err){status(err.name==='AbortError'?'已取消分享，文件仍可下载。':'系统分享不可用，请选择其他保存方式。',record)}};alternatives.append(share);
 }
 const compatible=document.createElement('button');compatible.className='wide';compatible.textContent='准备兼容下载';
 // Large data URLs can exhaust WebView memory. Direct saving has no copy overhead.
 compatible.hidden=blob.size>64*1024*1024;
 compatible.onclick=async()=>{compatible.disabled=true;compatible.textContent='正在准备…';try{
  const data=await dataURL(blob);if(current!==record)return;
  const fallback=document.createElement('a');fallback.href=data;fallback.download=name;fallback.className='downloadlink';fallback.textContent='点击兼容下载';
  fallback.onclick=()=>status('已发起兼容下载，请检查浏览器下载列表。');compatible.replaceWith(fallback);
  status('兼容文件已就绪，请点击“点击兼容下载”。');
 }catch(err){status(err.message,record);compatible.disabled=false;compatible.textContent='重试兼容下载'}};alternatives.append(compatible);
 if(blob.type==='video/quicktime'){const hint=document.createElement('p');hint.className='note';hint.textContent='透明 MOV 已生成。浏览器通常不能预览 ProRes，请保存后导入剪映 / PR 检查透明叠加。';box.append(hint)}
 if(/^(image|video)\//.test(blob.type)&&blob.type!=='video/quicktime'){
  const details=document.createElement('div'),summary=document.createElement('p');summary.textContent='文件预览 · 可右键另存';details.append(summary);
  const media=document.createElement(blob.type.startsWith('image/')?'img':'video');media.src=url;
  if(media.tagName==='VIDEO'){media.controls=true;media.preload='metadata';media.playsInline=true}else media.alt='导出的 PNG 原图';
  details.append(media);box.append(details);
 }
 container.append(box);
 if(auto){
  try{link.click()}catch{status('浏览器未能自动下载，请点击“重新下载”。',record)}
 }else status('项目已准备好，请点击“下载项目”。',record);
}
window.exportFiles={present,clear};
})();

;
// alignment.js
/* Ordered word alignment. Script remains authoritative; ambiguous lines stay untouched. */
(function(root){
function tokens(s){return (String(s).normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").match(/[\p{L}\p{N}]+(?:'[\p{L}]+)?/gu)||[]).flatMap(w=>/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w)?[...w]:[w])}
function align(messages,chunks){
 const target=[],heard=[];messages.forEach((m,line)=>tokens(m.text.replace(/\*[^*]*\*/g,' ')).forEach(word=>target.push({word,line})));
 for(const c of chunks){if(!Array.isArray(c.timestamp)||!Number.isFinite(c.timestamp[0])||!Number.isFinite(c.timestamp[1])||c.timestamp[0]<0||c.timestamp[1]<=c.timestamp[0])continue;const ts=tokens(c.text),start=c.timestamp[0],end=c.timestamp[1];ts.forEach(word=>heard.push({word,start,end}))}
 if(target.length>2500||heard.length>3500)throw Error('台词过长，请裁剪后分段识别');
 const n=target.length,m=heard.length,cols=m+1,back=new Uint8Array((n+1)*cols);let prev=Float32Array.from({length:cols},(_,i)=>i),cur=new Float32Array(cols);
 for(let i=1;i<=n;i++){cur[0]=i;for(let j=1;j<=m;j++){const d=prev[j-1]+(target[i-1].word===heard[j-1].word?0:1.5),up=prev[j]+1,left=cur[j-1]+1;if(d<=up&&d<=left){cur[j]=d;back[i*cols+j]=0}else if(up<=left){cur[j]=up;back[i*cols+j]=1}else{cur[j]=left;back[i*cols+j]=2}}[prev,cur]=[cur,prev]}
 const hits=messages.map(()=>[]);let i=n,j=m;while(i>0&&j>0){const b=back[i*cols+j];if(b===0){if(target[i-1].word===heard[j-1].word)hits[target[i-1].line].push(heard[j-1]);i--;j--}else if(b===1)i--;else j--}
 return messages.map((msg,line)=>{const count=target.filter(t=>t.line===line).length,h=hits[line].reverse(),confidence=count?h.length/count:0;return {confidence,at:h[0]?.start,end:h.at(-1)?.end,status:count===0?'action':confidence>=.7&&h.length>0?'matched':'review'}})
}
function generate(chunks){
 const valid=chunks.filter(c=>typeof c.text==='string'&&c.text.trim()&&Number.isFinite(c.timestamp?.[0])&&c.timestamp[0]>=0).sort((a,b)=>a.timestamp[0]-b.timestamp[0]);
 const out=[];let group=[];
 const join=items=>items.map(c=>c.text.trim()).join(' ').replace(/\s+([,.!?;:，。！？；：])/g,'$1').replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1');
 const flush=()=>{if(!group.length)return;out.push({role:'char',type:'text',mode:'pop',text:join(group),at:group[0].timestamp[0],speechEnd:Math.max(group.at(-1).timestamp[0],group.at(-1).timestamp[1]??group.at(-1).timestamp[0]),delay:0,cps:14,alignment:'generated'});group=[]};
 for(const c of valid){const prev=group.at(-1);if(prev&&(c.timestamp[0]-(prev.timestamp[1]??prev.timestamp[0])>=.65||join(group).length>=110||c.timestamp[0]-group[0].timestamp[0]>=5))flush();group.push(c);if(/[.!?。！？][”"']?$/.test(c.text.trim())||(/[,;，；]$/.test(c.text.trim())&&join(group).length>=65))flush()}
 flush();return out;
}
root.ScriptAlignment={tokens,align,generate};if(typeof module!=='undefined')module.exports=root.ScriptAlignment;
})(typeof window==='undefined'?globalThis:window);

;
// script-match-model.js
/* Use measured audio boundaries; never invent timings for unmatched lines. */
(function(root){
  const sameText=(a,b)=>ScriptAlignment.tokens(a).join(' ')===ScriptAlignment.tokens(b).join(' ');
  function parse(text,speakers,fallback='char'){
    const lines=String(text).split(/\r?\n/).map(s=>s.trim()).filter(line=>line&&!/^intro\s*[:：]/i.test(line));
    if(!lines.length)throw Error('请先粘贴台词，建议一句一行');
    if(lines.length>200||String(text).length>40000)throw Error('一次最多匹配 200 句，请分段处理');
    return lines.map(text=>{
      let speaker=fallback,explicitSpeaker=false;
      const colon=text.search(/[:：]/);
      if(colon>0){
        const name=text.slice(0,colon).trim().toLowerCase();
        const alias={ai:'char',character:'char','ai 角色':'char','角色':'char',you:'user','用户':'user'}[name];
        const found=speakers.find(s=>s.name.toLowerCase()===name||s.id===name)||speakers.find(s=>s.id===alias);
        if(found){speaker=found.id;text=text.slice(colon+1).trim();explicitSpeaker=true;}
      }
      if(!text)throw Error('每一行都需要台词，不能只有角色名');
      return {text,speaker,explicitSpeaker};
    });
  }
  function match(lines,chunks,duration){
    const valid=chunks.filter(c=>typeof c.text==='string'&&Number.isFinite(c.timestamp?.[0])&&
      Number.isFinite(c.timestamp?.[1])&&c.timestamp[0]>=0&&c.timestamp[1]>c.timestamp[0]&&c.timestamp[1]<=duration+.01);
    const aligned=ScriptAlignment.align(lines,valid);
    return lines.map((line,i)=>{
      const a=aligned[i],reliable=a.status==='matched'&&a.confidence>=.8&&Number.isFinite(a.at)&&Number.isFinite(a.end)&&a.end>a.at;
      return {...line,confidence:a.confidence,status:reliable?'matched':'review',selected:reliable,
        start:reliable?a.at:null,end:reliable?a.end:null};
    });
  }
  function prepare(rows,{offset,duration,start,end,mode,entries}){
    if(!['new','update'].includes(mode))throw Error('请选择写入方式');
    if(mode==='update'&&(rows.length!==entries.length||rows.some((r,i)=>!sameText(r.text,entries[i].message.text))))
      throw Error('更新时间需要与现有气泡逐句对应；请点击「载入目标气泡文稿」后重新匹配');
    const chosen=rows.flatMap((row,index)=>row.selected?[{row,index}]:[]);
    if(!chosen.length)throw Error('请至少选择一句已匹配或已手动校正的台词');
    return chosen.map(({row,index})=>{
      if(typeof row.start!=='number'||typeof row.end!=='number'||!Number.isFinite(row.start)||!Number.isFinite(row.end)||
          row.start<0||row.end<=row.start||row.end>duration+.000001)
        throw Error('第 '+(index+1)+' 句需要有效的片段内起止时间');
      const at=offset+row.start,speechEnd=offset+row.end;
      if(at<start-1e-7||at>=end||speechEnd>end+1e-7)throw Error('第 '+(index+1)+' 句超出写入目标时长，请调整范围或时间');
      return {index,text:row.text,speaker:row.speaker,at,speechEnd,confidence:row.confidence,
        alignment:row.status==='matched'?'matched':'manual'};
    });
  }
  root.ScriptMatchModel={parse,match,prepare,sameText};
  if(typeof module!=='undefined')module.exports=root.ScriptMatchModel;
})(typeof window==='undefined'?globalThis:window);

;
// recognition-appearance.js
'use strict';

// Applied only when speech recognition results are committed, never on page
// load, script alignment, subtitle import, presets or manual bubble creation.
const RecognitionAppearance = (() => {
  const defaults = Object.freeze({fontSize:40,voiceBadge:true,freeBadge:false,translucentFreeBadge:false,
    showSpeakerNames:false,userAvatarVisible:false,bubbleLimit:'1',bubbleOffset:0,bubbleAnchor:'safe'});
  const keys = Object.keys(defaults);
  const safeBottom = 1440;

  function snapshot(project) {
    return structuredClone(Object.fromEntries([...keys,'layers','recognitionAppearance']
      .map(key=>[key,project[key]])));
  }

  function apply(project) {
    if(project.module!=='chat')return;
    // Keep the pre-recognition settings for a later independent new dialogue.
    project.recognitionAppearance ??= {
      previous:Object.fromEntries(keys.map(key=>[key,{present:Object.hasOwn(project,key),value:project[key]}]))
    };
    Object.assign(project,defaults);
    ((project.layers??={}).chat??={}).intro=false;
  }

  function newDialogue(project) {
    const previous=project.recognitionAppearance?.previous;
    if(!previous)return;
    for(const key of keys){
      // Retain intentional manual edits made after recognition.
      if(project[key]!==defaults[key])continue;
      const saved=previous[key];
      if(saved?.present)project[key]=saved.value;
      else delete project[key];
    }
    delete project.recognitionAppearance;
  }

  return {defaults,safeBottom,snapshot,apply,newDialogue};
})();

;
// media-engine.js
/* Local-only media processing. No uploaded audio/video is sent to a server. */
const BackgroundMedia=(()=>{
 const video=document.createElement('video');video.playsInline=true;video.preload='auto';video.muted=true;
 let file=null,url='',ff=null,loading=null,asr=null,busy=false,status='',revision=0,rejectASR=null,progressListener=null;
 const note=t=>{status=t;progressListener?.(t);const el=document.querySelector('#mediaStatus');if(el)el.textContent=t;const sequenceStatus=document.querySelector('#sequenceAsrStatus');if(sequenceStatus)sequenceStatus.textContent=t;if(typeof exporting!=='undefined'&&exporting){const out=document.querySelector('#exportStatus');if(out)out.textContent=t}};
 function settings(){return state.videoSettings||{start:0,end:0,short:'freeze',sound:true}}
 function duration(){const s=settings();return Math.max(0,(Number(s.end)||video.duration||0)-(Number(s.start)||0))}
 function position(t){const s=settings(),d=duration(),start=Number(s.start)||0;return start+Math.min(Math.max(0,d-.025),s.short==='loop'&&d>0?t%d:t)}
 function sync(t,play=false,recording=false,mute=false,volume=1){video.volume=volume;if(!file||!video.videoWidth)return;const s=settings(),ended=t>=duration(),want=position(t);video.muted=recording||mute||s.sound===false||ended;video.playbackRate=recording?1:playbackSpeed();if(Math.abs(video.currentTime-want)>(play?.15:.015)&&!video.seeking)video.currentTime=want;if(play&&(!ended||s.short==='loop'))video.play().catch(()=>{});else video.pause()}
 async function seek(t){return seekSource(position(t))}
 async function seekSource(source){if(!file)return;video.pause();const p=Math.min(source,Math.max(0,video.duration-.001));if(!video.seeking&&Math.abs(video.currentTime-p)<.001&&video.readyState>=2)return;await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error('视频定位超时，请重试'))},15000);const cleanup=()=>{clearTimeout(timer);video.removeEventListener('seeked',done);video.removeEventListener('error',fail)};const done=()=>{cleanup();resolve()};const fail=()=>{cleanup();reject(Error('视频无法解码'))};video.addEventListener('seeked',done);video.addEventListener('error',fail);video.currentTime=p})}
 function syncSource(source, play, recording, mute = false,volume=1) {
   video.volume=volume;
   if (!file || !video.videoWidth) return;
   const target = Math.min(source, Math.max(0, video.duration - .001));
   const needsSeek = Math.abs(video.currentTime - target) > (play ? .12 : .01);
   if (!play || needsSeek || video.seeking) video.pause();
   video.muted = !play || recording || mute || needsSeek || video.seeking || settings().sound === false;
   if (needsSeek && !video.seeking) video.currentTime = target;
   if (play && !needsSeek && !video.seeking && video.paused) {
     video.playbackRate = recording ? 1 : playbackSpeed();
     video.play().catch(() => {});
   }
 }
 video.addEventListener('seeked',()=>{if(!exporting)draw()});
 function paint(c,accept){if(!file||video.readyState<2||(accept&&!accept(video)))return false;const k=Math.max(1080/video.videoWidth,1920/video.videoHeight);c.drawImage(video,(1080-video.videoWidth*k)/2,(1920-video.videoHeight*k)/2,video.videoWidth*k,video.videoHeight*k);return true}
 async function attach(f,restore=false,range=null){if(!f)return;if(f.size>500*1024*1024)throw Error('本期支持 500 MB 以内视频，请先裁剪大文件');const next=URL.createObjectURL(f);video.pause();video.src=next;try{await new Promise((ok,no)=>{video.onloadeddata=ok;video.onerror=()=>no(Error('浏览器无法播放此视频，请使用 H.264 MP4'));setTimeout(()=>no(Error('读取视频超时')),15000)});if(!Number.isFinite(video.duration)||video.duration<=0)throw Error('视频时长无效');if(url)URL.revokeObjectURL(url);url=next;file=f;revision++;if(restore){state.videoSettings.start=Math.min(Math.max(0,Number(state.videoSettings.start)||0),Math.max(0,video.duration-.1));state.videoSettings.end=Math.min(video.duration,Math.max(state.videoSettings.start+.1,Number(state.videoSettings.end)||video.duration))}if(!restore){if(state.presetLegacy)delete state.presetLegacy['legacy-a'];state.videoKey=crypto.randomUUID();state.videoSettings={start:0,end:video.duration,short:'freeze',sound:true};if(state.story){delete state.story.a;state.story.pauses=[];}state.videoName=f.name;state.transcript=null;state.messages.forEach(m=>{if(m.alignment)m.alignment='stale'});}if(range)applyRange(range);if(!presetPreviewPage)await saveLocal(f);note(`已载入 ${f.name} · ${video.duration.toFixed(1)} 秒`);editor();update();await seek(time)}catch(e){URL.revokeObjectURL(next);if(url)video.src=url;else video.removeAttribute('src');throw e}}
 function applyRange(range){
   const s=settings();
   if(Math.abs(s.start-range.start)<1e-6&&Math.abs(s.end-range.end)<1e-6)return false;
   s.start=range.start;s.end=range.end;
   state.transcript=null;
   state.messages.forEach(m=>{if(m.alignment)m.alignment='stale'});
   return true;
 }
 function clear(keepCache=false,silent=false){const key=state.videoKey||'background';revision++;video.pause();video.removeAttribute('src');video.load();if(url)URL.revokeObjectURL(url);url='';file=null;delete state.videoName;delete state.videoKey;if(state.presetLegacy)delete state.presetLegacy['legacy-a'];delete state.videoSettings;if(state.story)delete state.story.a;delete state.transcript;if(!keepCache)saveLocal(null,key).catch(()=>{});if(!silent){note('已移除背景视频');editor();update()}}
 function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('frame-polybuzz-media-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
 async function saveLocal(f,key=state.videoKey||'background'){try{const d=await db();await new Promise((ok,no)=>{const tx=d.transaction('files','readwrite');if(f)tx.objectStore('files').put(f,key);else tx.objectStore('files').delete(key);tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});d.close()}catch{note('视频可用，但浏览器空间不足，刷新后需重新选择视频')}}
 async function restore(){if(!state.videoName)return;const owner=state,key=state.videoKey||'background';try{const d=await db(),f=await new Promise((ok,no)=>{const r=d.transaction('files').objectStore('files').get(key);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});d.close();if(state!==owner)return;if(f&&f.name===state.videoName)await attach(f,true);else note('项目保留了视频时间设置，请重新选择原视频')}catch{note('请重新选择背景视频')}}
 async function blobURL(url,type){const r=await fetch(url);if(!r.ok)throw Error('处理组件下载失败，请检查网络后重试');return URL.createObjectURL(new Blob([await r.arrayBuffer()],{type}))}
 async function engine(){if(ff)return ff;if(loading)return loading;loading=(async()=>{note('首次加载本机视频处理组件（约 32 MB）…');const {FFmpeg}=await import('./vendor/ffmpeg/index.js');const e=new FFmpeg();const base='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';const urls=await Promise.all([blobURL(base+'/ffmpeg-core.js','text/javascript'),blobURL(base+'/ffmpeg-core.wasm','application/wasm')]);try{await e.load({coreURL:urls[0],wasmURL:urls[1]});ff=e;note('本机视频处理组件已就绪');return e}finally{urls.forEach(URL.revokeObjectURL)}})();try{return await loading}finally{loading=null}}
 function cancel(){revision++;rejectASR?.(Error('已取消'));rejectASR=null;asr?.terminate();asr=null;if(ff){ff.terminate();ff=null}busy=false;progressListener=null;note('已取消；原脚本和时间设置保留');editor()}
 async function extract(run){const e=await engine(),s=settings();if(run!==revision)throw Error('已取消');note('正在本机提取选定片段的音频…');await e.writeFile('source-video',new Uint8Array(await file.arrayBuffer()));try{const code=await e.exec(['-ss',String(s.start||0),'-i','source-video','-t',String(duration()),'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le','-y','speech.wav']);if(code!==0)throw Error('无法提取音频：请确认视频包含声音轨道');const wav=await e.readFile('speech.wav');const ac=new AudioContext({sampleRate:16000});try{const buffer=await ac.decodeAudioData(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));return buffer.getChannelData(0).slice()}finally{await ac.close()}}finally{await e.deleteFile('source-video').catch(()=>{});await e.deleteFile('speech.wav').catch(()=>{})}}
 async function recognize(){if(busy||exporting)return;if(!file){toast('请先上传背景视频');return}if(duration()>120){toast('请将识别片段裁剪至 120 秒以内');return}busy=true;const run=++revision;editor();try{const samples=await extract(run);if(run!==revision)return;if(Math.max(...samples.subarray(0,16000).map(Math.abs))===0&&samples.every(v=>Math.abs(v)<.0001))throw Error('选定片段没有可识别的声音');note('加载本机 Whisper 模型，首次需下载；请保持页面打开…');asr=new Worker('speech-worker.js',{type:'module'});const chunks=await new Promise((resolve,reject)=>{rejectASR=reject;asr.onerror=e=>reject(Error(e.message||'识别组件加载失败'));asr.onmessage=({data})=>{if(data.type==='progress')note(data.text);else if(data.type==='result')resolve(data.chunks);else if(data.type==='error')reject(Error(data.message))};asr.postMessage({samples,language:state.speechLanguage||'english'},[samples.buffer])});if(run!==revision)return;state.transcript=chunks;useTranscript({recognition:true})}catch(e){if(run===revision)note('识别未完成：'+e.message+'。可重试或导入带时间戳的字幕。')}finally{if(run===revision){rejectASR=null;busy=false;asr?.terminate();asr=null;editor();persist()}}}
 async function hasAudio(encoder, source){
   // The browser's ffprobe writes probe results to stdout.
   let found=false, failed=false;
   const read=({type,message})=>{
     const line=message.trim();
     if(type==='stdout'&&/^\d+$/.test(line))found=true;
     if(type==='stderr'&&line&&line!=='Aborted()')failed=true;
   };
   encoder.on('log',read);
   try{
     const result=await encoder.ffprobe(['-v','error','-select_streams','a:0','-show_entries','stream=index','-of','csv=p=0',source]);
     // This WASM build may retain its initial -1 after a successful probe.
     if(result!==0&&(result!==-1||failed))throw Error('无法读取视频音轨');
     return found;
   }finally{encoder.off('log',read);}
 }
 async function recognizeClips(clips, {raw=false,onProgress=null} = {}) {
   if (busy || exporting) throw Error('请先完成当前处理');
   if (clips.reduce((sum,clip)=>sum+clip.to-clip.from,0)>120) throw Error('单次识别最多 120 秒，请分段识别');
   if (clips.some(clip=>!ProjectMedia.source(clip.assetId))) throw Error('请在素材区重新导入缺失的视频');
   const run=++revision;
   busy=true;
   progressListener=onProgress;
   const results=[];
   const check=()=>{if(run!==revision)throw Error('已取消识别');};
   try {
     const encoder=await engine();
     check();
     asr=new Worker('speech-worker.js',{type:'module'});
     for (const [index,clip] of clips.entries()) {
       check();
       note('提取音频 · 片段 '+(index+1)+' / '+clips.length);
       let samples;
       try {
         await encoder.writeFile('sequence-source',new Uint8Array(await ProjectMedia.source(clip.assetId).arrayBuffer()));
         check();
         if(!await hasAudio(encoder,'sequence-source'))continue;
         const code=await encoder.exec(['-ss',String(clip.from),'-i','sequence-source','-t',String(clip.to-clip.from),'-vn',
           '-ac','1','-ar','16000','-c:a','pcm_s16le','-y','sequence-audio.wav']);
         if(code!==0)throw Error('无法提取视频原声');
         const wav=await encoder.readFile('sequence-audio.wav');
         const audio=new AudioContext({sampleRate:16000});
         try { samples=(await audio.decodeAudioData(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength))).getChannelData(0).slice(); }
         finally { await audio.close(); }
       } finally {
         await Promise.allSettled(['sequence-source','sequence-audio.wav'].map(name=>encoder.deleteFile(name)));
       }
       check();
       if(samples.every(sample=>Math.abs(sample)<.0001))continue;
       const chunks=await new Promise((resolve,reject)=>{
         rejectASR=reject;
         asr.onerror=error=>reject(Error(error.message||'识别组件加载失败'));
         asr.onmessage=({data})=>{
           if(data.type==='progress')note(data.text);
           if(data.type==='result')resolve(data.chunks);
           if(data.type==='error')reject(Error(data.message));
         };
         asr.postMessage({samples,language:state.speechLanguage||'english'},raw?[samples.buffer]:[]);
       });
       check();
       if(raw){
         results.push({id:clip.id,chunks:chunks.filter(chunk=>typeof chunk.text==='string'&&
           Number.isFinite(chunk.timestamp?.[0])&&Number.isFinite(chunk.timestamp?.[1])&&
           chunk.timestamp[0]>=0&&chunk.timestamp[1]>chunk.timestamp[0]&&chunk.timestamp[0]<clip.to-clip.from)
           .map(chunk=>({...chunk,timestamp:[chunk.timestamp[0],Math.min(chunk.timestamp[1],clip.to-clip.from)]}))});
         continue;
       }
       const messages=ScriptAlignment.generate(chunks).map(message=>({
         ...message,at:StoryModel.round(clip.from+message.at),speechEnd:clip.from+message.speechEnd
       })).filter(message=>message.at<clip.to);
       if(messages.length)results.push({id:clip.id,messages,samples});
     }
     return results;
   } finally {
     if(run===revision){
       rejectASR=null;
       asr?.terminate();
       asr=null;
       busy=false;
       progressListener=null;
     }
   }
 }
 // Copy the recorded picture and add original audio from the same source time range.
 async function addExportAudio(recording,start,end,filter=[]){
   const source=file;
   const audioLength=Math.min(end,duration())-start;
   if(!source||audioLength<=0)return recording;
   const sourceStart=(Number(settings().start)||0)+start;
   const mp4=recording.type==='video/mp4';
   const extension=mp4?'mp4':'webm';
   const picture='recorded-picture.'+extension;
   const input='original-video';
   const output='combined-export.'+extension;
   const encoder=await engine();
   if(cancelled)return recording;
   activeEncoder=encoder;
   try{
     note('正在合入背景视频原声…');
     await encoder.writeFile(picture,new Uint8Array(await recording.arrayBuffer()));
     await encoder.writeFile(input,new Uint8Array(await source.arrayBuffer()));
     const code=await encoder.exec([
       '-i',picture,'-ss',String(sourceStart),'-t',String(audioLength),'-i',input,
       '-map','0:v:0','-map','1:a:0?','-c:v','copy','-c:a',mp4?'aac':'libopus',...filter,
       ...(mp4?['-movflags','+faststart']:[]),'-y',output
     ]);
     if(code!==0)throw Error('原声音轨合成失败，请重试导出');
     const bytes=await encoder.readFile(output);
     if(!bytes.length)throw Error('视频文件为空，请重试导出');
     return new Blob([bytes],{type:recording.type});
   }finally{
     if(activeEncoder===encoder){
       await Promise.allSettled([picture,input,output].map(name=>encoder.deleteFile(name)));
       activeEncoder=null;
     }
   }
 }
 function snapshot(){state.chatUndo={messages:structuredClone(state.messages),history:state.history,appearance:RecognitionAppearance.snapshot(state)};delete state.alignmentUndo}
 function generateBubbles(recognition=false){const messages=ScriptAlignment.generate(state.transcript||[]);if(!messages.length){note('未找到带时间的台词，原有气泡已保留');return}stop();snapshot();state.messages=messages;state.history=0;if(recognition)RecognitionAppearance.apply(state);time=0;selected=-1;note(`已生成 ${messages.length} 条同步气泡。点击「从头播放检查」，可直接修改下方文字和出现时间。`);editor();update()}
 function useTranscript({recognition=false}={}){if(!state.transcript?.length){note('暂无可用识别结果，原有气泡已保留');return}const isDefault=state.messages.length===initial.messages.length&&state.messages.every((m,i)=>m.text===initial.messages[i].text&&m.role===initial.messages[i].role&&m.type===initial.messages[i].type);if(!state.messages.length||isDefault){generateBubbles(recognition);return}const d=document.createElement('dialog');d.innerHTML='<p>已有编辑过的聊天内容，如何使用识别结果？</p><button data-choice="generate">用识别台词替换气泡</button> <button data-choice="align">保留脚本，只匹配时间</button> <button data-choice="cancel">暂不处理</button>';document.body.append(d);d.addEventListener('click',e=>{const choice=e.target.dataset.choice;if(!choice)return;d.close();d.remove();if(choice==='generate')generateBubbles(recognition);else if(choice==='align')applyAlignment()});d.addEventListener('cancel',()=>d.remove());d.showModal();note('识别结果已保留，请选择生成气泡或匹配已有脚本')}
 function undoChat(){if(!state.chatUndo)return;stop();state.messages=state.chatUndo.messages;state.history=state.chatUndo.history;Object.assign(state,state.chatUndo.appearance||{});delete state.chatUndo;time=0;selected=-1;note('已撤销，恢复之前的气泡及时间');editor();update()}
 function applyAlignment(){if(!state.transcript?.length){toast('请先识别音频或导入字幕');return}snapshot();const result=ScriptAlignment.align(state.messages,state.transcript);state.history=0;result.forEach((r,i)=>{const m=state.messages[i];m.alignment=r.status;m.confidence=r.confidence;if(r.status==='matched'){m.at=Math.round(r.at*100)/100;m.mode='pop';m.history=false;m.speechEnd=r.end}});note(`已匹配 ${result.filter(r=>r.status==='matched').length}/${result.length} 条气泡；未匹配的句子请检查内容或时间。`);editor();update()}
 function videoPreferences(){
   if(!state.videoName)return '';
   const s=settings();
   return `<details><summary>已关联背景视频</summary><p class="subtle">${esc(state.videoName)}</p>
   <label>视频短于聊天时<select data-media="short"><option value="freeze">停在最后一帧</option><option value="loop" ${s.short==='loop'?'selected':''}>仅循环画面</option></select></label>
   <label class="check"><input type="checkbox" data-media="sound" ${s.sound!==false?'checked':''}>播放原声</label></details>`;
 }
 function alignmentPanel(open,subtitlesOpen=false){
   const count=state.transcript?.length||0;
   return `<details ${open?'open':''}><summary>调整台词时间</summary>
   <button type="button" id="pasteScriptMatch" class="wide">重新对齐已有台词</button>
   <p class="subtle">粘贴新台词并按视频原声生成气泡，请打开「新建对话 → 粘贴脚本」。</p>
   <details data-subtitle-tools ${subtitlesOpen?'open':''}><summary>导入字幕文件</summary>
   <label>导入 SRT / Whisper JSON<input id="transcriptFile" type="file" accept=".srt,.json"></label>
   <div class="asset-actions"><button id="realign">按当前台词重新匹配</button>
   <button id="generateBubbles">用字幕生成气泡</button>
   ${state.chatUndo?'<button id="undoChat">撤销旧版生成 / 匹配</button>':''}</div>
   <p class="subtle">字幕时间从所选片段起点计。识别视频原声可用素材区的「识别并生成气泡」。</p>
   <p id="mediaStatus" class="subtle" role="status">${esc(status|| (count?'已载入 '+count+' 条字幕':'暂无字幕'))}</p></details></details>`;
 }
 return {videoPreferences,alignmentPanel,applyRange,get sourceFile(){return file},sync,seek,syncSource,seekSource,paint,attach,clear,restore,recognize,recognizeClips,cancel,engine,hasAudio,addExportAudio,applyAlignment,useTranscript,undoChat,note,get busy(){return busy},get loaded(){return !!file},get length(){return video.duration||0},duration,pause(){video.pause()}};
})();

// Estimate voiced fundamental frequency from 16 kHz mono audio.
// Use the first strong autocorrelation peak to avoid octave errors.
function bubblePitch(samples,start,end){
  const values=[];
  const limit=Math.min(samples.length,Math.floor(end*16000));
  for(let i=Math.max(0,Math.floor(start*16000));i+640<=limit;i+=480){
    let energy=0;
    for(let j=0;j<400;j+=2)energy+=samples[i+j]**2;
    if(energy<.003)continue;
    let previous=0;
    for(let lag=44;lag<=232;lag+=2){
      let power=0,cross=0;
      for(let j=0;j<400;j+=2){
        const v=samples[i+j+lag];
        power+=v*v;
        cross+=v*samples[i+j];
      }
      const score=2*cross/(energy+power);
      if(previous>.72&&score<previous){
        if(lag>46)values.push(16000/(lag-2));
        break;
      }
      previous=score;
    }
  }
  return values.length>=4?values.sort((a,b)=>a-b)[values.length>>1]:0;
}

;
// transparent-export.js
async function exportAlphaMOV(start,end,o,fps,{paint,filename}={}){
 const count=Math.ceil((end-start)*fps);if(count>1800)throw Error('透明 MOV 单次最多 1800 帧，请缩短范围或降低帧率');
 const e=await BackgroundMedia.engine();if(cancelled)return;let files=[],bytes=0;
 const progress=({progress})=>{if(progress>=0&&progress<=1){$('#progress').value=.6+.4*progress;$('#exportStatus').textContent=`正在编码透明 MOV · ${Math.round(progress*100)}%`}};
 e.on('progress',progress);activeEncoder=e;
 try{
 for(let i=0;i<count&&!cancelled;i++){
  const data=new Uint8Array(await (await blobCanvas(paint?paint(start+i/fps):outputCanvas(start+i/fps,{...o,transparent:true},false))).arrayBuffer());bytes+=data.byteLength;
  if(bytes>220*1024*1024)throw Error('当前片段超过本机编码内存预算，请改用 720p 或分段导出');
  const name=`alpha_${String(i).padStart(5,'0')}.png`;await e.writeFile(name,data);files.push(name);
  $('#progress').value=.6*(i+1)/count;$('#exportStatus').textContent=`准备透明帧 ${i+1} / ${count}`;if(i%3===0)await new Promise(r=>setTimeout(r,0));
 }
 if(cancelled)return;
 $('#exportStatus').textContent='正在本机编码 ProRes 4444（保留透明通道）…';
 const code=await e.exec(['-framerate',String(fps),'-i','alpha_%05d.png','-c:v','prores_ks','-profile:v','4','-qscale:v','4','-pix_fmt','yuva444p10le','-alpha_bits','16','-threads','1','-an','-y','alpha.mov']);
 if(cancelled)return;if(code!==0)throw Error('MOV 编码失败，请降低分辨率或缩短时间范围后重试');
 const data=await e.readFile('alpha.mov');await download(new Blob([data],{type:'video/quicktime'}),filename||safeName()+'-alpha.mov');
 }finally{activeEncoder=null;e.off('progress',progress);for(const name of [...files,'alpha.mov'])await e.deleteFile(name).catch(()=>{});}
}
let activeEncoder=null;

;
// image-compose.js
// Offset is expressed as a fraction of the available pan at the current zoom.
function imagePlacement(iw, ih, w, h, crop) {
  const bounded = (value, min, max, fallback) => Number.isFinite(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
  const scale = Math.max(w / iw, h / ih) * bounded(crop?.zoom, 1, 4, 1);
  const width = iw * scale, height = ih * scale;
  const panX = Math.max(0, (width - w) / 2), panY = Math.max(0, (height - h) / 2);
  return {
    x: panX * (bounded(crop?.x, -1, 1, 0) - 1),
    y: panY * (bounded(crop?.y, -1, 1, 0) - 1),
    width, height, panX, panY
  };
}

async function chooseImageComposition(src, key, previous) {
  const image = imageFor(src) || cache.get(src);
  await image.decode();
  const isBackground = key === 'background';
  const w = isBackground ? 270 : 320;
  const h = isBackground ? 480 : key==='card' ? 427 : 320;
  const draft = {zoom:1, x:0, y:0, ...previous};
  const dialog = document.createElement('dialog');
  dialog.className = 'video-trim image-compose';
  dialog.setAttribute('aria-labelledby', 'compose-title');
  dialog.innerHTML = `
    <header><div><h2 id="compose-title">${isBackground ? '聊天背景构图' : key==='card' ? '角色图构图' : '头像构图'}</h2>
      <p>${isBackground ? '9:16' : key==='card' ? '3:4' : '1:1'} · 拖动图片调整位置，滑动下方缩放条</p></div>
      <button type="button" data-close aria-label="关闭">×</button></header>
    <canvas width="${w}" height="${h}" tabindex="0" aria-label="构图预览，可用方向键移动图片"></canvas>
    <label class="compose-zoom">缩放 <output></output><input type="range" min="1" max="4" step="0.01" aria-label="图片缩放"></label>
    <footer><button type="button" data-reset>重置</button><button type="button" data-close>取消</button>
      <button type="button" class="primary" data-apply>应用构图</button></footer>`;
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const zoom = dialog.querySelector('input');
  const output = dialog.querySelector('output');
  let drag, result = null;
  const placement = () => imagePlacement(image.naturalWidth, image.naturalHeight, w, h, draft);
  function paint() {
    const p = placement();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, p.x, p.y, p.width, p.height);
    zoom.value = draft.zoom;
    output.value = Math.round(draft.zoom * 100) + '%';
  }
  function pan(dx, dy, origin = draft) {
    const p = placement();
    const limit = n => Math.min(1, Math.max(-1, n));
    if (p.panX) draft.x = limit(origin.x + dx / p.panX);
    if (p.panY) draft.y = limit(origin.y + dy / p.panY);
    paint();
  }
  canvas.onpointerdown = event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, px:event.clientX, py:event.clientY, x:draft.x, y:draft.y};
  };
  canvas.onpointermove = event => {
    if (!drag || drag.id !== event.pointerId) return;
    const bounds = canvas.getBoundingClientRect();
    pan((event.clientX - drag.px) * w / bounds.width, (event.clientY - drag.py) * h / bounds.height, drag);
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onkeydown = event => {
    const delta = {ArrowLeft:[-4,0], ArrowRight:[4,0], ArrowUp:[0,-4], ArrowDown:[0,4]}[event.key];
    if (!delta) return;
    event.preventDefault();
    pan(...delta);
  };
  zoom.oninput = () => { draft.zoom = zoom.valueAsNumber; paint(); };
  dialog.querySelector('[data-reset]').onclick = () => { Object.assign(draft, {zoom:1,x:0,y:0}); paint(); };
  dialog.querySelectorAll('[data-close]').forEach(button => { button.onclick = () => dialog.close(); });
  dialog.querySelector('[data-apply]').onclick = () => { result = {...draft}; dialog.close(); };
  return new Promise(resolve => {
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, {once:true});
    document.body.append(dialog);
    dialog.showModal();
    paint();
  });
}

;
// interaction-design.js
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

;
// story-model.js
'use strict';

const StoryModel = (() => {
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const number = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const round = n => Math.round(n * 100) / 100;

  function range(value, start, end) {
    const from = clamp(number(value?.start, start), 0, Math.max(0, end - .1));
    return { start: from, end: clamp(number(value?.end, end), from + .1, end) };
  }

  function minimum(pause) {
    if (pause.mode === 'choose') return pause.result === 'none' ? 1.7 : 2.4;
    return pause.mode === 'wait' ? 1.25 : .75;
  }

  function normalize(raw, includeOverlays = true) {
    if (!raw || typeof raw !== 'object') return undefined;
    const clean = { pauses: [] };
    if (Number.isFinite(raw.canvasDuration)) clean.canvasDuration = clamp(raw.canvasDuration, .1, 3600);
    for (const key of ['a', 'b']) {
      const media = raw[key];
      if (media && Number.isFinite(media.start) && Number.isFinite(media.end) && media.end > media.start) {
        clean[key] = { start: Math.max(0, media.start), end: Math.max(.1, media.end) };
        if (key === 'b') {
          clean.b.name = String(media.name || '').slice(0, 500);
          clean.b.length = Math.max(clean.b.end, number(media.length, clean.b.end));
          if (typeof media.key === 'string' && /^[\w-]{1,100}$/.test(media.key)) clean.b.key = media.key;
        }
      }
    }
    if (Array.isArray(raw.pauses)) clean.pauses = raw.pauses.slice(0, 30)
      .filter(p => p && Number.isFinite(p.at)).map((p, i) => {
        const item = {
          id: typeof p.id === 'string' && /^[\w-]{1,100}$/.test(p.id) ? p.id : 'pause-' + i,
          at: clamp(p.at, 0, 3600),
          duration: clamp(number(p.duration, 3), .75, 60),
          mode: ['text', 'wait', 'choose'].includes(p.mode) ? p.mode : 'choose',
          after: ['a', 'b', 'end'].includes(p.after) ? p.after : 'a',
          result: ['none', 'correct', 'wrong'].includes(p.result) ? p.result : 'none',
          prompt: String(p.prompt ?? '').slice(0, 240),
          options: Array.isArray(p.options) ? p.options.slice(0, 4).map(v => String(v).slice(0, 100)) : [],
          selected: clamp(Math.floor(number(p.selected, 0)), 0, 3),
          feedback: String(p.feedback ?? '').slice(0, 120),
          shade: clamp(number(p.shade, .45), 0, .85),
          cue: {}
        };
        if(p.design && typeof InteractionDesign!=='undefined') item.design=InteractionDesign.settings(p);
        for (const key of ['groupX','groupY','promptX', 'promptY', 'optionsX', 'optionsY', 'resultX', 'resultY'])
          if (Number.isFinite(p[key])) item[key] = clamp(p[key], -1080, 1080);
        for (const key of ['prompt', 'options', 'click', 'result'])
          if (Number.isFinite(p.cue?.[key])) item.cue[key] = clamp(p.cue[key], 0, 60);
        item.duration = Math.max(item.duration, minimum(item));
        return item;
      });
    clean.bMessages = Array.isArray(raw.bMessages) ? raw.bMessages.slice(0, 200)
      .filter(m => m && Number.isFinite(m.at) && m.at >= 0)
      .map(m => ({ text: String(m.text ?? ''), textLocales:m.textLocales, image:m.image, images:m.images, imageIndex:m.imageIndex, videoAsset:m.videoAsset, at: m.at, bubbleEnd: Number.isFinite(m.bubbleEnd)&&m.bubbleEnd>m.at?m.bubbleEnd:undefined, role: m.role === 'user' ? 'user' : 'char', speakerId: typeof m.speakerId==='string'?m.speakerId:undefined, mode: m.mode === 'type' ? 'type' : 'pop', typingDuration: Number.isFinite(m.typingDuration)&&m.typingDuration>0?m.typingDuration:undefined, cps: Math.max(1, Number(m.cps) || 14), type: ['image','video','voice'].includes(m.type)?m.type:'text' })) : [];
    const ids = new Set();
    clean.pauses.forEach((pause, index) => {
      while (ids.has(pause.id)) pause.id += '-' + index;
      ids.add(pause.id);
      if (pause.mode !== 'text' && !pause.options.length) pause.options = ['Continue'];
      pause.selected = Math.min(pause.selected, Math.max(0, pause.options.length - 1));
    });
    if (includeOverlays && Array.isArray(raw.overlays)) {
      const overlays = raw.overlays.slice(0, 30).filter(value => value && Number.isFinite(value.at));
      clean.overlays = normalize({ pauses: overlays }, false).pauses.map((item, index) => {
        const { plainText, mute } = overlays[index];
        return { ...item, after: item.design&&item.after==='end'?'end':'a', plainText: !!plainText, mute: !plainText && !!mute };
      });
    }
    return clean;
  }

  function build(story, baseStart, baseDuration, aLength) {
    const a = story.a && aLength >= .1 ? range(story.a, baseStart, aLength)
      : { start: baseStart, end: baseStart + baseDuration };
    const b = story.b;
    const segments = [];
    let time = 0;
    let source = a.start;
    let cut = null;
    function add(kind, sourceStart, length, pause) {
      if (length <= 1e-7) return;
      segments.push({ kind, source: sourceStart, start: time, end: time + length, pause });
      time += length;
    }
    const ordered = [...story.pauses].sort((left, right) => left.at - right.at);
    for (const pause of ordered) {
      if (pause.at < a.start || pause.at > a.end) continue;
      add('a', source, pause.at - source);
      add('pause', pause.at, Math.max(pause.duration, minimum(pause)), pause);
      source = pause.at;
      if (pause.after !== 'a') {
        cut = pause;
        break;
      }
    }
    if (!cut) add('a', source, a.end - source);
    if (cut?.after === 'b' && b) add('b', b.start, b.end - b.start);
    return { a, b, segments, duration: Math.max(.01, time), cut, baseStart };
  }

  function at(plan, time) {
    const t = clamp(time, 0, plan.duration);
    const segment = plan.segments.find(s => t < s.end) || plan.segments.at(-1);
    if (!segment) return { kind: 'a', source: plan.a.start, offset: 0 };
    const offset = clamp(t - segment.start, 0, segment.end - segment.start);
    return { ...segment, offset, source: segment.source + (segment.kind === 'pause' ? 0 : offset) };
  }

  function toTimeline(plan, kind, source) {
    if (kind === 'a' && plan.cut && source >= plan.cut.at) return null;
    const segment = plan.segments.find(s => s.kind === kind && source >= s.source && source < s.source + s.end - s.start);
    if (segment) return segment.start + source - segment.source;
    const last = plan.segments.at(-1);
    if (last?.kind === kind && Math.abs(source - (last.source + last.end - last.start)) < .00001) return last.end;
    return null;
  }

  function cues(pause) {
    if(pause.design && typeof InteractionDesign!=='undefined')return InteractionDesign.cues(pause);
    const duration = pause.duration;
    const result = clamp(pause.cue?.result ?? duration * .73, 1.54, Math.max(1.54, duration - .55));
    const clickLimit = pause.result === 'none' ? duration - .4 : result - .48;
    const click = pause.mode === 'choose' ? clamp(pause.cue?.click ?? duration * .52, .85, clickLimit) : duration;
    const options = pause.mode === 'text' ? duration : clamp(pause.cue?.options ?? .42, .23, click - .53);
    const prompt = clamp(pause.cue?.prompt ?? .12, 0, options - .15);
    return { prompt, options, click, result };
  }

  return { normalize, build, at, toTimeline, minimum, cues, clamp, round };
})();

;
// story-media.js
'use strict';

const StoryMedia = (() => {
  let clip = null;
  let loadId = 0;

  function database() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('frame-polybuzz-media-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function cacheFile(key, file) {
    const db = await database();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('files', file ? 'readwrite' : 'readonly');
        const store = tx.objectStore('files');
        const request = file ? store.put(file, key) : store.get(key);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = tx.onerror = () => reject(tx.error || Error('无法访问本机素材'));
      });
    } finally {
      db.close();
    }
  }

  async function attach(file, relink = false) {
    const project = state;
    const id = ++loadId;
    if (!file || file.size > 500 * 1024 * 1024) throw Error('请选择 500 MB 以内的视频');
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    try {
      await new Promise((resolve, reject) => {
        const done = error => {
          clearTimeout(timer);
          video.onloadeddata = video.onerror = null;
          error ? reject(error) : resolve();
        };
        const timer = setTimeout(() => done(Error('读取视频 B 超时')), 15000);
        video.onloadeddata = () => done();
        video.onerror = () => done(Error('无法播放视频 B，请试用 H.264 MP4'));
        video.src = url;
      });
      if (!Number.isFinite(video.duration) || video.duration < .1) throw Error('视频 B 时长无效');
      if (id !== loadId || state !== project) return false;
      const old = state.story?.b;
      const key = relink && old?.key ? old.key : 'story-b-' + crypto.randomUUID();
      const range = relink && old ? { start: old.start, end: old.end } : { start: 0, end: video.duration };
      range.start = StoryModel.clamp(range.start, 0, video.duration - .1);
      range.end = StoryModel.clamp(range.end, range.start + .1, video.duration);
      if (clip) {
        clip.video.pause();
        URL.revokeObjectURL(clip.url);
      }
      clip = { file, url, video, key };
      state.story ??= { pauses: [], bMessages: [] };
      state.story.b = { ...range, name: file.name, length: video.duration, key };
      if (!relink) { state.story.bMessages = []; if(state.presetLegacy)delete state.presetLegacy['legacy-b']; }
      video.addEventListener('seeked', () => { if (!exporting) draw(); });
      if (!relink) persist();
      try { if(!presetPreviewPage)await cacheFile(key, file); } catch { toast('视频 B 已载入，重新打开时可能需要重新选择原文件'); }
      return true;
    } finally {
      if (clip?.url !== url) URL.revokeObjectURL(url);
    }
  }

  async function restore() {
    const b = state.story?.b;
    if (!b?.key || clip?.key === b.key) return;
    try {
      const file = await cacheFile(b.key);
      if (state.story?.b === b && file?.name === b.name && await attach(file, true)) {
        StoryEditor.refresh();
        update();
      }
    } catch { /* The timeline offers a relink control. */ }
  }

  function loaded() {
    return !!clip && clip.key === state.story?.b?.key;
  }

  function pause() {
    if (!clip) return;
    clip.video.muted = true;
    clip.video.pause();
  }

  function sync(source, play, recording, mute = false,volume=1) {
    if(clip?.video)clip.video.volume=volume;
    if (!loaded()) { pause(); return; }
    const video = clip.video;
    const position = Math.min(source, Math.max(0, video.duration - .001));
    const seeking = Math.abs(video.currentTime - position) > (play ? .12 : .01);
    if (!play || seeking || video.seeking) video.pause();
    video.muted = recording || mute || !play || seeking || video.seeking || state.story.b.sound === false;
    if (seeking && !video.seeking) video.currentTime = position;
    if (play && !seeking && !video.seeking && video.paused) {
      video.playbackRate = recording ? 1 : playbackSpeed();
      video.play().catch(() => {});
    }
  }

  async function seek(source) {
    if (!loaded()) throw Error('请重新选择视频 B');
    const video = clip.video;
    pause();
    const position = Math.min(source, Math.max(0, video.duration - .001));
    if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - position) < .001) return;
    await new Promise((resolve, reject) => {
      function finish(error) {
        clearTimeout(timer);
        video.removeEventListener('seeked', done);
        video.removeEventListener('error', fail);
        error ? reject(error) : resolve();
      }
      const done = () => finish();
      const fail = () => finish(Error('无法定位视频 B'));
      const timer = setTimeout(fail, 15000);
      video.addEventListener('seeked', done);
      video.addEventListener('error', fail);
      video.currentTime = position;
    });
  }

  function paint(context, accept) {
    const video = loaded() ? clip.video : null;
    if (!video || video.readyState < 2 || video.seeking || (accept && !accept(video))) return false;
    const scale = Math.max(1080 / video.videoWidth, 1920 / video.videoHeight);
    const width = video.videoWidth * scale;
    const height = video.videoHeight * scale;
    context.drawImage(video, (1080 - width) / 2, (1920 - height) / 2, width, height);
    return true;
  }

  return { attach, restore, loaded, pause, sync, seek, paint, sourceFile: () => loaded() ? clip.file : null };
})();

;
// story-playback.js
'use strict';

const StoryPlayback = (() => {
  const active = () => state.module === 'chat' && (ProjectMedia.active() || !!(state.story?.a || state.story?.pauses.length));
  function plan() {
    if (ProjectMedia.active()) return ProjectMedia.plan();
    const start = Number(state.videoSettings?.start) || 0;
    const length = BackgroundMedia.loaded ? BackgroundMedia.length : Number(state.videoSettings?.end) || 0;
    return StoryModel.build(state.story || { pauses: [] }, start,
      BackgroundMedia.duration() || (length ? length - start : legacyTotal()), length);
  }

  function position(t) {
    const timeline=plan();
    if(endHold()&&t>=timeline.duration)t=Math.max(0,timeline.duration-.001);
    if (ProjectMedia.active() && (t>timeline.duration || !timeline.segments.length)) {
      return { kind:'gap',start:timeline.duration,end:Infinity,source:0 };
    }
    return StoryModel.at(timeline,t);
  }
  function overlays(duration) {
    return (state.story?.overlays || []).flatMap(pause => {
      const end = Math.min(duration, pause.at + pause.duration);
      if (end <= pause.at) return [];
      return [{ kind:'pause', id:pause.id, pause, start:pause.at, end, overlay:true }];
    });
  }

  function overlayAt(t, duration, plainText = false) {
    const segment = overlays(duration).findLast(item =>
      Boolean(item.pause.plainText) === plainText && t >= item.start && t < item.end);
    if (!segment) return null;
    return { ...segment, offset:t-segment.start };
  }

  function muteRanges(duration) {
    return overlays(duration).filter(item => item.pause.mute || item.pause.design?.audioMode==='mute').map(({start,end}) => ({ start,end }));
  }

  function muteFilter(start, end) {
    const ranges = muteRanges(end).filter(range => range.end > start);
    const ducks=overlays(end).filter(s=>s.pause.design?.audioMode==='duck'&&s.end>start);
    if(ducks.length){const term=ducks.map(s=>'gte(t,'+Math.max(0,s.start-start)+')*lt(t,'+(s.end-start)+')').join('+');const silent=ranges.map(s=>'gte(t,'+Math.max(0,s.start-start)+')*lt(t,'+(s.end-start)+')').join('+')||'0';return ['-af',"volume='if("+silent+",0,if("+term+",0.2,1))':eval=frame"];}
    if (!ranges.length) return [];
    const expression = ranges.map(range =>
      'gte(t,' + Math.max(0, range.start - start) + ')*lt(t,' + (range.end - start) + ')').join('+');
    return ['-af', "volume=0:enable='" + expression + "'"];
  }

  let lastSegment = null;
  let previewSeek = null;
  let pendingSegment = null;
  function guardPlayback(t, next) {
    if (!active()) return next;
    if(endHold()&&next>=contentDuration())return next;
    const current = position(next);
    const key = current.kind + ':' + (current.start ?? 0);
    if (lastSegment === key) return next;
    if (previewSeek && pendingSegment === key) return t;
    pendingSegment = key;
    const boundary = t <= current.start ? current.start : t;
    BackgroundMedia.pause();
    StoryMedia.pause();
    ProjectMedia.pause();
    const job = seek(boundary);
    previewSeek = job;
    job.then(() => {
      if (previewSeek !== job) return;
      lastSegment = key;
      previewSeek = null;
      time = boundary;
      sync(time, playing);
    }).catch(error => {
      if (previewSeek !== job) return;
      stop();
      toast(error.message);
    }).finally(() => { if (previewSeek === job) previewSeek = null; });
    return t;
  }

  function resetPlayback() {
    frozenAudio?.pause();
    lastSegment = pendingSegment = previewSeek = null;
  }
  let frozenAudio=null,frozenFile=null,frozenURL=null;
  function syncFrozen(point,play,recording){
    const p=point.pause,d=p.design;
    if(!d||d.audioMode==='mute'||!play||recording){frozenAudio?.pause();return;}
    const file=ProjectMedia.active()?ProjectMedia.source(point.assetId):BackgroundMedia.sourceFile;
    if(!file){frozenAudio?.pause();return;}
    if(file!==frozenFile){frozenAudio?.pause();if(frozenURL)URL.revokeObjectURL(frozenURL);frozenFile=file;frozenURL=URL.createObjectURL(file);frozenAudio=new Audio(frozenURL);}
    const at=point.source+point.offset;
    if(Number.isFinite(frozenAudio.duration)&&at>=frozenAudio.duration){frozenAudio.pause();return;}
    frozenAudio.volume=d.audioMode==='duck'?.2:1;
    frozenAudio.playbackRate=playbackSpeed();
    if(Math.abs(frozenAudio.currentTime-at)>.16)frozenAudio.currentTime=at;
    frozenAudio.play().catch(()=>{});
  }
  function sync(t, play, recording = false) {
    if (!recording && play && previewSeek) return;
    if(endHold()&&t>=contentDuration()){t=Math.max(0,contentDuration()-.001);play=false;}
    const mute = muteRanges(Infinity).some(range => t >= range.start && t < range.end);
    const volume=overlays(Infinity).some(s=>s.pause.design?.audioMode==='duck'&&t>=s.start&&t<s.end)?.2:1;
    if (!active()) {
      StoryMedia.pause();
      BackgroundMedia.sync(t, play, recording, mute,volume);
      return;
    }
    const point = position(t);
    if(point.kind==='pause')syncFrozen(point,play,recording);else frozenAudio?.pause();
    if (ProjectMedia.active()) return ProjectMedia.sync(point.assetId,point.source,play&&point.kind==='clip',recording,mute,volume);
    if (point.kind === 'b') {
      BackgroundMedia.pause();
      StoryMedia.sync(point.source, play, recording, mute,volume);
    } else {
      StoryMedia.pause();
      BackgroundMedia.syncSource(point.source, play && point.kind === 'a', recording, mute,volume);
    }
  }

  async function seek(t) {
    if (!active()) return BackgroundMedia.seek(endHold()?Math.min(t,Math.max(0,contentDuration()-.001)):t);
    const point = position(t);
    if (ProjectMedia.active()) return ProjectMedia.seek(point.assetId,point.source);
    if (point.kind === 'b') return StoryMedia.seek(point.source);
    return BackgroundMedia.seekSource(point.source);
  }

  function checkAssets(start, end) {
    if (!active()) return;
    const { segments, cut } = plan();
    if (ProjectMedia.active()) {
      const missing=segments.find(segment=>segment.assetId&&segment.start<=end&&segment.end>start&&ProjectMedia.find(segment.assetId)?.type!=='image'&&!ProjectMedia.source(segment.assetId));
      if(missing) throw Error('请在素材区重新导入原视频：'+(ProjectMedia.find(missing.assetId)?.name||'视频'));
      return;
    }
    if (state.videoName && !BackgroundMedia.loaded) throw Error('请重新选择视频 A 原文件');
    const needsB = segments.some(segment => segment.kind === 'b' && segment.start <= end && segment.end >= start);
    if (cut?.after === 'b' && (!state.story.b || needsB && !StoryMedia.loaded())) throw Error('请先载入视频 B');
  }

  let backgroundCanvas;
  let hasBackgroundFrame = false;
  let backgroundOwner = null;
  function backgroundFrame(point,realtime=false) {
    if (backgroundOwner !== state) {
      hasBackgroundFrame = false;
      backgroundOwner = state;
    }
    if(point?.kind==='gap'||(ProjectMedia.active()? !point?.assetId :
      point?.kind==='b'? !state.story?.b : !state.videoName&&!BackgroundMedia.loaded)) {
      hasBackgroundFrame=false;
      return {image:null,ready:true};
    }
    const tolerance=(playing||realtime) ? .16 : .02;
    const at=point?.source;
    const accept=video=>!video.seeking&&(at==null||
      Math.abs(video.currentTime-Math.min(at,video.duration-.001))<=tolerance);
    backgroundCanvas??=Object.assign(document.createElement('canvas'),{width:1080,height:1920});
    const context=backgroundCanvas.getContext('2d',{alpha:false});
    const ready=ProjectMedia.active()?ProjectMedia.paint(context,point.assetId,at,tolerance):
      point?.kind==='b'?StoryMedia.paint(context,accept):BackgroundMedia.paint(context,accept);
    if(ready)hasBackgroundFrame=true;
    return {image:hasBackgroundFrame&&(!exporting||ready)?backgroundCanvas:null,ready};
  }

  function wrapped(c, value, x, y, width, size, color) {
    const rows = wrap(c, value, width, size);
    c.textAlign = 'center';
    rows.forEach((row, i) => text(c, row, x, y + i * size * 1.22, size, color, '500'));
    return rows.length * size * 1.22;
  }

  function geometry(pause) {
    return {
      prompt: { x: 540 + (pause.promptX ?? 0), y: 515 + (pause.promptY ?? 0) },
      options: { x: 540 + (pause.optionsX ?? 0), y: 785 + (pause.optionsY ?? 0) },
      result: { x: 540 + (pause.resultX ?? 0), y: 1050 + (pause.resultY ?? 0) }
    };
  }

  function renderPause(c, point, o, hit) {
    const p = point.pause;
    if(p.design&&!p.plainText)return InteractionDesign.render(c,point,o,hit);
    if (p.plainText) {
      const g = geometry(p).prompt;
      c.save();
      const height = wrapped(c, p.prompt, g.x, g.y, 860, 59, '#fff');
      c.restore();
      hit?.({ group:'prompt', pause:p, x:g.x-430, y:g.y-60, w:860, h:height+20 });
      return;
    }
    const cue = StoryModel.cues(p);
    const phase = point.offset;
    const fade = (start, duration) => easeOut((phase - start) / duration);
    const duration = point.overlay ? point.end - point.start : p.duration;
    const exit = p.after === 'end' ? 1 : 1 - fade(duration - .24, .24);
    const result = p.mode === 'choose' && p.result !== 'none';
    const hideChoices = result ? 1 - fade(cue.result - .24, .24) : 1;
    const selection = p.mode === 'choose' && phase >= cue.click;
    const g = geometry(p);
    c.save();
    if (!o.transparent) {
      c.fillStyle = 'rgba(0,0,0,' + p.shade * fade(0, .24) * exit + ')';
      c.fillRect(0, 0, 1080, 1920);
    }
    c.beginPath();
    c.rect(0, o.nav ? 140 : 25, 1080, (o.input ? chatInputRestingBase() : 1900) - (o.nav ? 140 : 25));
    c.clip();
    if (p.prompt && phase >= cue.prompt && hideChoices > 0) {
      const alpha = fade(cue.prompt, .26);
      c.globalAlpha = alpha * exit * hideChoices;
      const y = g.prompt.y + 18 * (1 - alpha);
      const height = wrapped(c, p.prompt, g.prompt.x, y, 860, 59, '#fff');
      hit?.({ group: 'prompt', pause:p, x: g.prompt.x - 430, y: y - 60, w: 860, h: height + 20 });
    }
    if (p.mode !== 'text' && phase >= cue.options && hideChoices > 0) {
      let y = g.options.y;
      p.options.forEach((option, i) => {
        const alpha = fade(cue.options + i * .095, .24);
        const rows = wrap(c, option, 710, 44);
        const height = Math.max(112, rows.length * 54 + 42);
        const chosen = selection && i === p.selected;
        c.save();
        c.globalAlpha = alpha * exit * hideChoices * (selection && !chosen ? 1 - .65 * fade(cue.click, .22) : 1);
        c.translate(g.options.x, y + height / 2);
        const press = chosen ? Math.max(0, 1 - Math.abs((phase - cue.click - .09) / .14)) : 0;
        c.scale(1 - .055 * press, 1 - .055 * press);
        rr(c, -428, -height / 2, 856, height, 34, chosen ? '#c8f3dc' : '#312940');
        c.textAlign = 'center';
        rows.forEach((row, index) => text(c, row, 0, (index - (rows.length - 1) / 2) * 54 + 15, 44, chosen ? '#20372c' : '#fff', '500'));
        c.restore();
        y += height + 26;
      });
      if (p.options.length) hit?.({ group: 'options', pause:p, x: g.options.x - 428, y: g.options.y, w: 856, h: y - g.options.y - 26 });
    }
    if (result && phase >= cue.result) {
      const alpha = fade(cue.result, .28);
      c.globalAlpha = alpha * exit;
      c.translate(g.result.x, g.result.y);
      c.scale(.94 + .06 * alpha, .94 + .06 * alpha);
      const correct = p.result === 'correct';
      const height = wrapped(c, (correct ? '✓  ' : '×  ') + (p.feedback || (correct ? 'Correct answer' : 'Wrong answer')), 0, 0, 900, 64, correct ? '#d1f8df' : '#ffd5e0');
      hit?.({ group: 'result', pause:p, x: g.result.x - 450, y: g.result.y - 66, w: 900, h: height + 22 });
    }
    c.restore();
    if (o.nav) chatHeader(c,o.chromeStyle,o.avatars);
    if (o.input) chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);
  }

  async function exportAudio(picture, start, end) {
    if (!active()) return BackgroundMedia.addExportAudio(picture, start, end, muteFilter(start,end));
    const parts = plan().segments.flatMap(segment => {
      const from = Math.max(start, segment.start);
      const to = Math.min(end, segment.end);
      if(to<=from)return [];
      const source=segment.source+from-segment.start;
      const frozen=segment.pause?.design&&segment.pause.design.audioMode!=='mute';
      const kind=segment.kind==='clip'||frozen&&ProjectMedia.active()?segment.assetId:frozen?'a':segment.kind;
      return [{kind:(segment.kind==='clip'||frozen)&&ProjectMedia.find(kind)?.length<=source?'gap':kind,source,duration:to-from,volume:segment.pause?.design?.audioMode==='duck'?.2:1}];
    });
    const files = ProjectMedia.active()
      ? Object.fromEntries([...new Set(parts.filter(part=>part.kind!=='pause').map(part=>part.kind))].map(id=>[id,ProjectMedia.source(id)]))
      : { a: BackgroundMedia.sourceFile, b: StoryMedia.sourceFile() };
    if (!parts.some(part => files[part.kind])) return picture;
    const encoder = await BackgroundMedia.engine();
    if (cancelled) return picture;
    activeEncoder = encoder;
    const names = [];
    const write = async (name, data) => {
      names.push(name);
      await encoder.writeFile(name, data);
    };
    const run = async (args, message) => {
      if (await encoder.exec(args) !== 0) throw Error(message);
    };
    const hasAudio = new Set();
    const extension = picture.type === 'video/mp4' ? 'mp4' : 'webm';
    const input = 'story-picture.' + extension;
    const output = 'story-output.' + extension;
    try {
      for (const [kind, file] of Object.entries(files)) {
        if (!file || !parts.some(part => part.kind === kind)) continue;
        await write('story-' + kind, new Uint8Array(await file.arrayBuffer()));
        if (await BackgroundMedia.hasAudio(encoder,'story-' + kind)) hasAudio.add(kind);
      }
      if (!hasAudio.size || cancelled) return picture;
      const clips = [];
      for (const [index, part] of parts.entries()) {
        if (cancelled) return picture;
        $('#exportStatus').textContent = '正在合成原声与暂停静音 · ' + (index + 1) + ' / ' + parts.length;
        const wav = 'story-audio-' + index + '.wav';
        names.push(wav);
        const from = hasAudio.has(part.kind) ? ['-ss', String(part.source), '-i', 'story-' + part.kind, '-map', '0:a:0', '-af', 'apad,volume='+part.volume]
          : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'];
        await run([...from, '-t', String(part.duration), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', '-y', wav], '音轨片段生成失败');
        clips.push(wav);
      }
      await write('story-audio.txt', new TextEncoder().encode(clips.map(name => "file '" + name + "'").join('\n')));
      await write(input, new Uint8Array(await picture.arrayBuffer()));
      names.push(output);
      await run(['-i', input, '-f', 'concat', '-safe', '0', '-i', 'story-audio.txt', '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', extension === 'mp4' ? 'aac' : 'libopus', ...muteFilter(start,end), '-t', String(end - start), '-y', output], '无法合并视频和原声');
      return new Blob([await encoder.readFile(output)], { type: picture.type });
    } finally {
      if (activeEncoder === encoder) {
        await Promise.allSettled(names.map(name => encoder.deleteFile(name)));
        activeEncoder = null;
      }
    }
  }

  return { active, plan, position, overlays, overlayAt, sync, seek, waiting:()=>!!previewSeek, guardPlayback, resetPlayback, checkAssets, backgroundFrame, renderPause, exportAudio };
})();

;
// project-media.js
'use strict';

const ProjectMedia = (() => {
  const entries = new Map();
  const safeImage = value => typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value);
  const imagePath = value => typeof value === 'string' && /^assets\/[\w.-]+$/.test(value);
  const key = value => typeof value === 'string' && /^[\w-]{1,100}$/.test(value);
  const uid = () => crypto.randomUUID();
  const list = () => state.assets ??= [];
  // The old inbox automatically registered these IDs. Keep records for any existing
  // timeline/call references while treating them as inbox-only in asset pickers.
  const isAutoInbox = item => /^inbox-avatar-[a-f0-9-]{36}$/i.test(item.id);
  const scope = item => isAutoInbox(item)?'inbox':item.presetModule;
  const visible = (module=state.module) => list().filter(item=>!scope(item)||scope(item)===module&&!isAutoInbox(item));
  const legacyVisible=(module=state.module) => ['legacy-a','legacy-b'].map(find).filter(item=>item&&(!item.presetModule||module==='chat'));
  const clips = () => state.sequence || [];
  const active = () => Array.isArray(state.sequence);
  const clip = id => clips().find(item => item.id === id);
  const magnetic = () => state.mainTrackMagnet !== false;
  const lengthOf = item => item.pause
    ? Math.max(item.pause.duration,StoryModel.minimum(item.pause)) : item.to-item.from;
  const find = id => {
    if (id === 'legacy-a' && state.videoName) return { id, name:state.videoName, presetModule:state.presetLegacy?.[id]?'chat':undefined, type:'video', length:BackgroundMedia.length || state.videoSettings?.end || .1 };
    if (id === 'legacy-b' && state.story?.b) return { id, name:state.story.b.name, presetModule:state.presetLegacy?.[id]?'chat':undefined, type:'video', length:state.story.b.length };
    return list().find(item => item.id === id);
  };
  const source = id => id === 'legacy-a' ? BackgroundMedia.sourceFile : id === 'legacy-b' ? StoryMedia.sourceFile() : entries.get(id)?.file;

  // Sequence clips own the dialogue once migrated, including an intentionally
  // empty timeline. Keeping the old copy lets deleted dialogue reappear later.
  function clearLegacyMessages() {
    if (state.module !== 'chat' || !active()) return;
    state.messages = [];
    state.history = 0;
    if (state.story) state.story.bMessages = [];
  }

  function normalize() {
    state.assets = Array.isArray(state.assets) ? state.assets.filter(item => item && key(item.id) &&
      !item.id.startsWith('legacy-') && typeof item.name === 'string' && (item.type === 'image' ? safeImage(item.image)||imagePath(item.image) :
        ['video','audio'].includes(item.type) && Number.isFinite(item.length) && item.length >= .1)).map(item => ({
      ...item, name:item.name.slice(0,500), thumb:safeImage(item.thumb)?item.thumb:undefined
    })) : [];
    if (!active()) { delete state.sequence; return; }
    const seen = new Set();
    state.sequence = clips().slice(0,160).flatMap(item => {
      if (!item || !key(item.id) || seen.has(item.id)) return [];
      seen.add(item.id);
      const at = Number.isFinite(item.at) ? StoryModel.clamp(item.at,0,3600) : undefined;
      if (item.pause) {
        const pause = StoryModel.normalize({pauses:[{...item.pause,at:0,id:item.id}]}).pauses[0];
        return [{id:item.id,pause,at}];
      }
      if (!key(item.assetId) || !Number.isFinite(item.from) || !Number.isFinite(item.to) || item.from < 0 || item.to <= item.from) return [];
      const messages = Array.isArray(item.messages) ? item.messages.slice(0,200).filter(message =>
        message && Number.isFinite(message.at) && typeof message.text === 'string').map(message=>({
          ...message, role:message.role==='user'?'user':'char',
          mode:message.mode==='type'?'type':'pop', type:['image','video','voice'].includes(message.type)?message.type:'text',
          cps:Math.max(1,Number(message.cps)||14), image:safeImage(message.image)||/^assets\/[\w.-]+$/.test(message.image||'')?message.image:undefined
        })) : [];
      return [{id:item.id,assetId:item.assetId,from:item.from,to:item.to,messages,at,continuity:key(item.continuity)?item.continuity:undefined,continuityOffset:Number.isFinite(item.continuityOffset)?item.continuityOffset:undefined}];
    });
    clearLegacyMessages();
    if (!magnetic()) preservePositions();
  }

  function migrateBackground(presetModule) {
    if (state.module !== 'chat' || !(safeImage(state.background)||imagePath(state.background))) return;
    const asset={id:uid(),name:'原聊天背景',type:'image',image:state.background,crop:state.imageCrops?.background,shade:true};
    if(presetModule==='chat')asset.presetModule='chat';
    // Keep the imported image even when the old project is at the asset limit.
    state.assets.unshift(asset);
    const hasMedia=state.videoName||state.story?.b||clips().some(item=>item.assetId);
    if (!hasMedia) {
      if (!active()) adopt(StoryPlayback.plan(),asset);
      if (!clips().some(item=>item.assetId)) {
        const timing=schedule();
        const messages=state.messages.map((message,i)=>({...message,at:timing[i].end,history:timing[i].history}));
        const to=Math.max(legacyTotal(),...timing.map(event=>event.end+.01));
        state.sequence=[{id:uid(),assetId:asset.id,from:0,to,at:0,messages},...clips()];
      }
    }
    clearLegacyMessages();
    delete state.background;
    if(state.imageCrops)delete state.imageCrops.background;
  }

  async function storage(id,file) {
    const db = await new Promise((resolve,reject)=>{
      const request=indexedDB.open('frame-polybuzz-media-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('files');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('files',file?'readwrite':'readonly');
        const store=tx.objectStore('files');
        const request=file?store.put(file,id):store.get(id);
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=tx.onerror=()=>reject(tx.error || Error('素材无法保存至本机'));
      });
    } finally { db.close(); }
  }

  async function load(file, type = 'video') {
    const video=document.createElement(type);
    const url=URL.createObjectURL(file);
    video.preload='auto';
    video.muted=true;
    video.playsInline=true;
    try {
      await new Promise((resolve,reject)=>{
        const done=error=>{
          clearTimeout(timer);
          video.onloadeddata=video.onerror=null;
          error?reject(error):resolve();
        };
        const timer=setTimeout(()=>done(Error('读取视频超时')),10000);
        video.onloadeddata=()=>done();
        video.onerror=()=>done(Error(type==='audio'?'无法播放音频，请使用 MP3 或 WAV':'无法播放，请使用 H.264 MP4'));
        video.src=url;
      });
      if (!Number.isFinite(video.duration)||video.duration<.1) throw Error('素材时长无效');
      if (type==='audio') return {audio:video,url,file};
      const thumbnail=document.createElement('canvas');
      thumbnail.width=120;
      thumbnail.height=Math.max(1,Math.min(215,Math.round(120*video.videoHeight/video.videoWidth)));
      thumbnail.getContext('2d').drawImage(video,0,0,thumbnail.width,thumbnail.height);
      video.addEventListener('seeked',()=>{ if(!exporting)draw(); });
      return {video,url,file,thumb:thumbnail.toDataURL('image/jpeg',.7)};
    } catch(error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  async function importFile(file, owner, {relink = true} = {}) {
    if (list().length>=250) throw Error('每个项目最多导入 250 项素材');
    if (file.type.startsWith('image/')) {
      const image=await readImage(file,true);
      if (owner!==state) return;
      const asset={id:uid(),name:file.name,type:'image',image};
      list().push(asset);
      return asset;
    }
    const audio=file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name);
    const type=audio?'audio':'video';
    if (!audio&&!file.type.startsWith('video/')&&!/\.(mp4|m4v|mov|webm)$/i.test(file.name)) throw Error('请选择图片、视频或音频');
    const limit=audio?100:500;
    if (file.size>limit*1024*1024) throw Error('请选择 '+limit+' MB 以内的素材');
    if (relink&&!audio&&!BackgroundMedia.loaded&&state.videoName===file.name) { await BackgroundMedia.attach(file,true); return find('legacy-a'); }
    if (relink&&!audio&&!StoryMedia.loaded()&&state.story?.b?.name===file.name) { await StoryMedia.attach(file,true); return find('legacy-b'); }
    const missing=relink&&visible().find(asset=>asset.type===type&&asset.name===file.name&&!source(asset.id));
    const entry=await load(file,type);
    if (owner!==state) { URL.revokeObjectURL(entry.url); return; }
    const asset={id:missing?.id||uid(),name:file.name,type,length:(entry.video||entry.audio).duration,thumb:entry.thumb};
    if (missing) Object.assign(missing,asset);
    else list().push(asset);
    entries.set(asset.id,entry);
    try { await storage(asset.id,file); } catch { toast('本机空间不足，重新打开时需重新导入该素材'); }
    return asset;
  }

  async function restore(sources) {
    const owner=state;
    pause();
    for (const entry of entries.values()) URL.revokeObjectURL(entry.url);
    entries.clear();
    await Promise.all(list().filter(asset=>asset.type!=='image').map(async asset=>{
      try {
        const file=sources?sources.get(asset.id):await storage(asset.id);
        if (!file || owner!==state || entries.has(asset.id)) return;
        const entry=await load(file,asset.type);
        if (owner!==state || entries.has(asset.id)) { URL.revokeObjectURL(entry.url); return; }
        entries.set(asset.id,entry);
        Workspace.refreshAssets();
        if(state.module==='call')CallStudio.refreshSources();
        timeline();
        draw();
      } catch { /* Re-import the original file to relink it. */ }
    }));
  }

  function pause(keep) {
    for (const [id,{video}] of entries) if (video&&id!==keep) { video.pause();video.muted=true; }
  }
  function sync(id,sourceTime,play,recording,mute = false,volume=1) {
    pause(id);
    if(id!=='legacy-a')BackgroundMedia.pause();
    if(id!=='legacy-b')StoryMedia.pause();
    if(id==='legacy-a'||id==='legacy-b')play=play&&sourceTime<(find(id)?.length??0);
    if(id==='legacy-a')return BackgroundMedia.syncSource(sourceTime,play,recording,mute,volume);
    if(id==='legacy-b')return StoryMedia.sync(sourceTime,play,recording,mute,volume);
    const video=entries.get(id)?.video;
    if(!video)return;
    play=play&&sourceTime<video.duration;
    const target=Math.max(0,Math.min(sourceTime,video.duration-.001));
    const seek=Math.abs(video.currentTime-target)>(play?.12:.015);
    video.volume=volume;
    video.muted=recording||mute||!play||seek||video.seeking;
    if(!play||seek)video.pause();
    if(seek&&!video.seeking)video.currentTime=target;
    if(play&&!seek&&!video.seeking&&video.paused){
      video.playbackRate=recording?1:playbackSpeed();
      video.play().catch(()=>{});
    }
  }
  async function seek(id,sourceTime) {
    if(id==='legacy-a')return BackgroundMedia.seekSource(sourceTime);
    if(id==='legacy-b')return StoryMedia.seek(sourceTime);
    const video=entries.get(id)?.video;
    if(!video)return;
    video.pause();
    const target=Math.max(0,Math.min(sourceTime,video.duration-.001));
    if(!video.seeking&&Math.abs(video.currentTime-target)<.001&&video.readyState>=2)return;
    await new Promise((resolve,reject)=>{
      const done=error=>{
        clearTimeout(timer);
        video.removeEventListener('seeked',finish);
        error?reject(error):resolve();
      };
      const finish=()=>{if(!video.seeking&&video.readyState>=2&&Math.abs(video.currentTime-target)<.016)done();};
      const timer=setTimeout(()=>done(Error('定位视频帧超时')),7000);
      video.addEventListener('seeked',finish);
      if(!video.seeking||Math.abs(video.currentTime-target)>=.001)video.currentTime=target;
    });
  }
  function paint(ctx,id,at,tolerance=.016) {
    const asset=find(id);
    if(asset?.type==='image'){
      if(!imageFor(asset.image))return false;
      ctx.fillStyle='#101011';
      ctx.fillRect(0,0,1080,1920);
      pic(ctx,asset.image,0,0,1080,1920,0,asset.crop);
      if(asset.shade){ctx.fillStyle='#0005';ctx.fillRect(0,0,1080,1920);}
      return true;
    }
    const stable = video => !video.seeking && (at == null ||
      Math.abs(video.currentTime - Math.min(at, video.duration - .001)) <= tolerance);
    if(id==='legacy-a')return BackgroundMedia.paint(ctx,stable);
    if(id==='legacy-b')return StoryMedia.paint(ctx,stable);
    const video=entries.get(id)?.video;
    if(!video||video.readyState<2||(stable&&!stable(video)))return false;
    const k=Math.max(1080/video.videoWidth,1920/video.videoHeight);
    const w=k*video.videoWidth,h=k*video.videoHeight;
    ctx.drawImage(video,(1080-w)/2,(1920-h)/2,w,h);
    return true;
  }

  function adopt(plan,still) {
    if(active())return;
    const timing=schedule();
    state.sequence=plan.segments.flatMap(segment=>{
      if(segment.kind==='pause')return [{id:segment.pause.id,pause:structuredClone(segment.pause),at:segment.start}];
      const asset=segment.kind==='a'&&still?still:find('legacy-'+segment.kind);
      if(!asset)return [];
      const from=segment.source,to=from+segment.end-segment.start;
      const messages=segment.kind==='b'?state.story.bMessages:state.messages.map((message,i)=>({
        ...message,at:plan.baseStart+timing[i].end,history:timing[i].history,
        bubbleEnd:Number.isFinite(message.bubbleEnd)?plan.baseStart+message.bubbleEnd:undefined
      }));
      return [{id:uid(),assetId:asset.id,from,to,at:segment.start,continuity:asset.id,messages:messages.filter(message=>
        message.history ? segment.start===0 : message.at>=from&&message.at<to || plan.segments.filter(item=>item.kind===segment.kind).length===1
      ).map(message=>({...message}))}];
    });
    if (clips().some(item=>item.assetId)) clearLegacyMessages();
  }

  function placed() {
    let cursor=0;
    return clips().map(item=>{
      const start=magnetic()?cursor:Math.max(cursor,item.at ?? cursor);
      cursor=start+lengthOf(item);
      return { item,start,end:cursor };
    });
  }

  function preservePositions() {
    for(const {item,start} of placed()) item.at=start;
  }

  function nearestSlot(time, length, except) {
    const occupied=placed().filter(({item})=>item.id!==except);
    let cursor=0,best=null;
    for(const {start,end} of [...occupied,{start:Infinity,end:Infinity}]){
      if(start-cursor>=length-1e-7){
        const at=StoryModel.clamp(time,cursor,Math.max(cursor,start-length));
        if(best===null||Math.abs(at-time)<Math.abs(best-time))best=at;
      }
      cursor=end;
    }
    return best ?? 0;
  }

  function plan() {
    const segments=[];
    let previous, time=0, ended=false;
    const items=placed();
    function gap(end) {
      if(end-time>1e-7)segments.push({kind:'gap',source:0,start:time,end});
    }
    for(const [index,{item,start,end}] of items.entries()){
      gap(start);
      time=end;
      if(item.pause){
        const anchor=previous || items.slice(index+1).find(({item})=>item.assetId)?.item;
        segments.push({kind:'pause',id:item.id,pause:item.pause,assetId:anchor?.assetId,source:previous?.to??anchor?.from??0,start,end});
        if(item.pause.after==='end'){ended=true;break;}
      }else{
        segments.push({kind:'clip',id:item.id,assetId:item.assetId,source:item.from,start,end});
        previous=item;
      }
    }
    if(!ended){
      const lastOverlay=Math.max(0,...(state.story?.overlays||[]).map(item=>item.at+item.duration));
      gap(lastOverlay);
      time=Math.max(time,lastOverlay);
    }
    return {segments,duration:Math.max(.01,time),mediaEnd:items.at(-1)?.end??0,a:{start:0,end:0},baseStart:0};
  }

  function messages(point, timeline = plan()) {
    const item=clip(point.id);
    const visible=c=>c.messages.filter(message=>message.history||message.at>=c.from&&message.at<c.to);
    const past=[];
    const segments=timeline.segments;
    const offset=item.continuityOffset??0;
    let from=item.from+offset;
    for(let i=segments.findIndex(segment=>segment.id===item.id)-1;i>=0;i--){
      if(segments[i].kind==='gap')break;
      if(segments[i].kind==='pause')continue;
      const prior=clip(segments[i].id);
      const priorOffset=prior.continuityOffset??0;
      if(!item.continuity||prior.continuity!==item.continuity||Math.abs(prior.to+priorOffset-from)>.01)break;
      const delta=priorOffset-offset;
      past.unshift(...visible(prior).map(message=>delta?{
        ...message,at:message.at+delta,
        bubbleEnd:Number.isFinite(message.bubbleEnd)?message.bubbleEnd+delta:undefined,
        speechEnd:Number.isFinite(message.speechEnd)?message.speechEnd+delta:undefined
      }:message));
      from=prior.from+priorOffset;
    }
    return [...past,...visible(item)];
  }

  return {list,visible,legacyVisible,isAutoInbox,find,source,sound:id=>entries.get(id)?.audio,magnetic,placed,preservePositions,nearestSlot,normalize,clearLegacyMessages,migrateBackground,importFile,restore,pause,sync,seek,paint,active,clips,clip,adopt,plan,messages,uid};
})();

;
// call-model.js
'use strict';

const CallModel = (() => {
  const tail = 0.5;
  const minimum = 0.1;
  const maxClips = 80;
  const types = ['incoming', 'connected'];
  const fields = {
    incoming: ['incomingLayout', 'incomingMode', 'incomingImage', 'incomingVideo'],
    connected: ['voiceLayout', 'videoLayout', 'connectedMode', 'connectedVideo', 'connectedImage', 'voice'],
  };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const round = value => Math.round(value * 100) / 100;
  const asset = value => typeof value === 'string' && /^[\w-]{1,100}$/.test(value) ? value : '';
  const choice = (value, options) => options.includes(value) ? value : options[0];
  const limit = type => type === 'incoming' ? 15 : 120;
  const duration = (value, fallback, type) => Number.isFinite(value) ? round(clamp(value, minimum, limit(type))) : fallback;
  const pick = (values, type) => Object.fromEntries(fields[type].map(key => [key, values[key]]));

  function preferences(input) {
    return {
      incomingLayout: choice(input.incomingLayout ?? input.layout, ['full', 'banner', 'minimal']),
      voiceLayout: choice(input.voiceLayout ?? (input.layout === 'minimal' ? 'minimal' : 'standard'), ['standard', 'minimal']),
      videoLayout: choice(input.videoLayout, ['top', 'bottom', 'two-rows', 'messenger']),
      incomingMode: choice(input.incomingMode, ['image', 'video']),
      connectedMode: choice(input.connectedMode, ['voice', 'video']),
      incomingImage: asset(input.incomingImage),
      incomingVideo: asset(input.incomingVideo),
      connectedVideo: asset(input.connectedVideo),
      connectedImage: asset(input.connectedImage),
      voice: asset(input.voice),
    };
  }

  const defaultDuration = (config, type) => type === 'incoming' ? config.ring : config.talk;
  const makeClip = (config, type, id) => ({ id, type, length: defaultDuration(config, type), from: 0, props: pick(config, type) });

  function normalize(value) {
    const input = value && typeof value === 'object' ? value : {};
    const config = {
      name: typeof input.name === 'string' ? input.name.slice(0, 60) : 'Ethan',
      ...preferences(input),
      ring: duration(input.ring, 1.7, 'incoming'),
      talk: duration(input.talk, 6, 'connected'),
      effects: input.effects !== false,
      showBrand: input.showBrand !== false,
      hangup: input.hangup !== false,
    };
    const legacy = Array.isArray(input.clips)
      ? types.filter(type => input.clips.includes(type))
      : types.includes(input.sequence) ? [input.sequence] : types;
    if (!Array.isArray(input.clips) || input.clips.every(item => typeof item === 'string')) {
      return { ...config, clips: legacy.map((type, index) => makeClip(config, type, 'clip-' + index)) };
    }
    const seen = new Set();
    const clips = input.clips.slice(0, maxClips).flatMap((item, index) => {
      if (!item || !types.includes(item.type)) return [];
      let id = asset(item.id) || 'clip-' + index;
      let duplicate = 0;
      while (seen.has(id) || id === 'hangup') id = 'clip-' + index + '-' + duplicate++;
      seen.add(id);
      return [{
        id, type: item.type, length: duration(item.length, defaultDuration(config, item.type), item.type),
        from: Number.isFinite(item.from) ? round(clamp(item.from, 0, 3600)) : 0,
        props: pick(preferences({ ...config, ...item.props }), item.type),
      }];
    });
    return { ...config, clips };
  }

  function plan(config) {
    let end = 0;
    let incoming;
    const segments = config.clips.map((clip, index) => {
      const start = end;
      end = round(start + clip.length);
      if (clip.type === 'incoming') incoming = clip.props;
      const following = config.clips[index + 1];
      const answers = clip.type === 'incoming' && following?.type === 'connected';
      return {
        ...clip, start, end, answers,
        props: { ...incoming, ...clip.props, ...(answers ? { connectedMode: following.props.connectedMode } : {}) },
      };
    });
    const last = segments.at(-1);
    if (config.hangup && last?.type === 'connected') {
      end = round(last.end + tail);
      segments.push({ ...last, id: 'hangup', type: 'ended', start: last.end, end });
    }
    return { segments, end };
  }

  function position(config, at, timeline = plan(config)) {
    if (!timeline.end) return { phase: 'empty', start: 0, end: 0, offset: 0, sourceTime: 0, video: '' };
    const t = clamp(at, 0, timeline.end - .000001);
    const segment = timeline.segments.find(clip => t < clip.end);
    const call = { ...config, ...segment.props };
    const offset = t - segment.start;
    return {
      ...segment, phase: segment.type, call,
      offset: segment.type === 'ended' ? offset : segment.from + offset,
      sourceTime: segment.from + (segment.type === 'ended' ? Math.max(0, segment.length - .04) : offset),
      video: segment.type === 'incoming'
        ? (call.incomingMode === 'video' ? call.incomingVideo : '')
        : (call.connectedMode === 'video' ? call.connectedVideo : ''),
      pressed: segment.answers && offset >= segment.length - .16,
    };
  }

  function split(config, segment, at, id) {
    if (!segment || segment.type === 'ended' || config.clips.length >= maxClips) return null;
    const length = round(at - segment.start);
    if (length < minimum || round(segment.length - length) < minimum) return null;
    const index = config.clips.findIndex(clip => clip.id === segment.id);
    if (index < 0) return null;
    const original = config.clips[index];
    const left = { ...original, length };
    const right = { ...original, id, length: round(original.length - length), from: round(original.from + length) };
    const clips = [...config.clips];
    clips.splice(index, 1, left, right);
    return { clips, index: index + 1 };
  }

  function insert(config, type, at, id, splitId) {
    const { segments } = plan(config);
    const segment = segments.find(clip => at < clip.end);
    const cut = config.clips.length < maxClips - 1 ? split(config, segment, at, splitId) : null;
    const clips = cut?.clips ?? [...config.clips];
    if (clips.length >= maxClips) return null;
    let index = cut?.index ?? clips.findIndex(clip => clip.id === segment?.id);
    if (index < 0) index = clips.length;
    else if (!cut && at - segment.start > segment.end - at) index++;
    clips.splice(index, 0, makeClip(config, type, id));
    return clips;
  }

  function audio(config, start, end) {
    return plan(config).segments.filter(clip => clip.end > start && clip.start < end).flatMap(clip => {
      const call = { ...config, ...clip.props };
      let kind, id;
      if (clip.type === 'incoming') {
        if (!call.effects) return [];
        kind = 'ring';
      } else if (clip.type === 'ended') {
        if (!call.effects) return [];
        kind = 'end';
      } else {
        kind = call.connectedMode;
        id = kind === 'video' ? call.connectedVideo : call.voice;
        if (!id) return [];
      }
      return [{
        kind, id, start: clip.start, end: clip.end, loop: kind === 'ring',
        offset: (kind === 'end' ? 0 : clip.from) + Math.max(0, start - clip.start),
        delay: Math.max(0, clip.start - start),
        length: Math.min(end, clip.end) - Math.max(start, clip.start),
      }];
    });
  }

  return { clamp, round, minimum, maxClips, limit, normalize, plan, position, split, insert, audio };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CallModel;

;
// call-chrome.js
'use strict';

const CallChrome = (() => {
  const white = '#fff';
  const red = '#ff453a';
  const green = '#30d158';
  const glass = '#22232aa8';
  const labels=()=>ScreenLocale.ui(state,'call');
  const callingCopy={en:'Calling',de:'Anruf wird aufgebaut',fr:'Appel en cours',es:'Llamando',
    'pt-BR':'Chamando',tr:'Aranıyor',it:'Chiamata in corso','zh-TW':'正在撥號',ja:'発信中',ko:'통화 연결 중'};

  function label(c, value, x, y, size, color = white, weight = 500, align = 'center', width = 900) {
    c.save();
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = `${weight} ${size}px ${ScreenLocale.fontFamily(state,'call')}`;
    const measured=c.measureText(value).width;
    if(measured>width)c.font=`${weight} ${Math.max(size*.65,size*width/measured)}px ${ScreenLocale.fontFamily(state,'call')}`;
    c.fillStyle = color;
    c.fillText(value, x, y, width);
    c.restore();
  }

  function icon(c, name, x, y, size, color = white) {
    c.save();
    c.translate(x, y);
    c.scale(size / 24, size / 24);
    c.translate(-12, -12);
    c.fillStyle = c.strokeStyle = color;
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 1.9;

    if (name === 'phone' || name === 'end') {
      if (name === 'end') { c.translate(12, 12); c.rotate(2.38); c.translate(-12, -12); }
      c.fill(new Path2D('M4 2h3c1 0 1.4.6 1.5 1.5l.8 4c.1.8-.2 1.4-.9 1.9l-1.6 1.1a15 15 0 0 0 6.7 6.7l1.1-1.6c.5-.7 1.1-1 1.9-.9l4 .8c.9.1 1.5.6 1.5 1.5v3c0 1.1-.9 2-2 2C10 22 2 14 2 4c0-1.1.9-2 2-2Z'));
    } else if (name === 'video' || name === 'video-off') {
      rr(c, 1, 6, 15, 12, 2, color);
      c.fill(new Path2D('M16 10l5-3q2-1 2 1v8q0 2-2 1l-5-3Z'));
      if (name === 'video-off') {
        const slash = new Path2D('M3 3l18 18');
        c.strokeStyle = '#18171c';
        c.lineWidth = 3.3;
        c.stroke(slash);
        c.strokeStyle = color;
        c.lineWidth = 1.45;
        c.stroke(slash);
      }
    } else if (name === 'flip') {
      c.fill(new Path2D('M4 4h3l2-2h6l2 2h3a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z'));
      c.strokeStyle = '#18171c';
      c.lineWidth = 1.4;
      c.stroke(new Path2D('M8 8a5 5 0 0 1 9 4m-2-1 2 2 2-2M16 17a5 5 0 0 1-9-4m-2 1 2-2 2 2'));
    } else if (name === 'message') {
      rr(c, 2, 4, 20, 14, 6, color);
      c.fill(new Path2D('M6 16v5l6-4Z'));
    } else if (name === 'more' || name === 'keypad') {
      const rows = name === 'more' ? [12] : [6, 12, 18];
      for (const cy of rows) for (const cx of [6, 12, 18]) {
        c.beginPath(); c.arc(cx, cy, 1.55, 0, 2 * Math.PI); c.fill();
      }
    } else {
      const paths = {
        mic: 'M9 7a3 3 0 0 1 6 0v4a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0m-7 7v3m-3 0h6',
        'mic-off': 'M9 6a3 3 0 0 1 6 0v5m-6-1v2a3 3 0 0 0 4 3m5-3v1.5M5 11v2a7 7 0 0 0 10 5.7M12 20v3m-4 0h8M2 2l20 20',
        effects: 'M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14Zm-5 12 6-6m-1-10v.2M4 4l.2.2M1 12h.2M4 20l.2-.2M20 4l-.2.2M23 12h-.2M20 20l-.2-.2',
        speaker: 'M3 9h4l5-4v14l-5-4H3Zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
        plus: 'M12 5v14M5 12h14',
        clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
        cross: 'M6 6l12 12M18 6 6 18',
        chevron: 'M5 9l7 7 7-7',
      };
      if (paths[name]) c.stroke(new Path2D(paths[name]));
    }
    c.restore();
  }

  function circle(c, name, x, y, radius, color, pressed = false) {
    const r = pressed ? radius * 0.88 : radius;
    rr(c, x - r, y - r, r * 2, r * 2, r, color);
    icon(c, name, x, y, r * 0.87);
  }

  function fade(c, top, bottom) {
    const gradient = c.createLinearGradient(0, 0, 0, 1920);
    gradient.addColorStop(0, top);
    gradient.addColorStop(.32, '#09091012');
    gradient.addColorStop(.63, '#09091008');
    gradient.addColorStop(1, bottom);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 1920);
  }

  function elapsed(value) {
    const seconds = Math.floor(value);
    return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
  }

  function videoControls(c, config, point, name) {
    if (config.videoLayout === 'messenger') {
      c.save();
      c.shadowColor = '#0009';
      c.shadowBlur = 8;
      icon(c, 'chevron', 77, 150, 60);
      if (config.showBrand !== false) label(c, config.brandLabel || 'PolyBuzz', 540, 150, 34, '#f2f0f4', 500);
      c.restore();

      rr(c, 0, 1611, 1080, 309, [67, 67, 0, 0], '#303033eb');
      rr(c, 487, 1627, 106, 13, 6.5, '#ffffff40');
      circle(c, 'video', 155, 1757, 85, '#ffffff32');
      circle(c, 'flip', 411, 1757, 85, '#ffffff32');
      circle(c, 'mic', 667, 1757, 85, '#ffffff32');
      circle(c, 'end', 923, 1757, 85, '#ff3b30');
      return;
    }

    if (config.videoLayout === 'bottom') {
      label(c, name, 540, 180, 61, white, 650);
      if(!config.hideTimer)timer(c,config,point.offset);
      rr(c, 233, 1601, 614, 169, 84, '#22232abc');
      circle(c, 'mic', 353, 1685, 61, glass);
      circle(c, 'video', 540, 1685, 61, glass);
      circle(c, 'end', 727, 1685, 65, red);
      return;
    }

    if (config.videoLayout === 'two-rows') {
      const controls = [
        ['effects', labels().effects, 125],
        ['mic-off', labels().mute, 387],
        ['flip', labels().flip, 649],
        ['cross', labels().end, 911],
      ];
      c.save();
      c.shadowColor = '#0009';
      c.shadowBlur = 8;
      for (const [glyph, title, x] of controls) {
        if (glyph === 'cross') circle(c, glyph, x, 1470, 78, red);
        else icon(c, glyph, x, 1470, 78);
        label(c, title, x, 1590, 33, white, 500, 'center', 242);
      }
      icon(c, 'video-off', 155, 1743, 60);
      label(c, labels().cameraOff, 212, 1743, 32, white, 600, 'left', 445);
      icon(c, 'speaker', 711, 1743, 60);
      label(c, labels().speaker, 762, 1743, 32, white, 600, 'left', 290);
      c.restore();
      return;
    }

    rr(c, 95, 121, 890, 142, 71, '#26262ecf');
    label(c, name, 156, 192, 44, white, 650, 'left', 346);
    circle(c, 'mic', 573, 192, 49, glass);
    circle(c, 'video', 685, 192, 49, glass);
    circle(c, 'more', 796, 192, 49, glass);
    circle(c, 'cross', 909, 192, 49, red);
  }

  function incoming(c, config, point, portrait) {
    const name = config.name.trim() || labels().unknown;
    const isVideo = config.connectedMode === 'video';
    const action = isVideo ? 'video' : 'phone';
    const kind = config.brandLabel || 'PolyBuzz';
    function accept(x, y, r) {
      if (point.ringing && !point.pressed) {
        const p = point.offset % 1;
        c.save();
        c.globalAlpha *= .4 * (1 - p);
        const radius = r * (1 + .37 * p);
        rr(c, x - radius, y - radius, radius * 2, radius * 2, radius, green);
        c.restore();
      }
      circle(c, action, x, y, r, green, point.pressed);
    }

    if (config.incomingLayout === 'banner') {
      rr(c, 42, 118, 996, 190, 83, '#292831ee');
      pic(c, portrait, 80, 163, 100, 100, 50);
      label(c, name, 211, config.showBrand === false ? 213 : 194, 47, white, 650, 'left', 432);
      if (config.showBrand !== false) label(c, kind, 211, 245, 31, '#c9c7cc', 450, 'left', 405);
      circle(c, 'end', 760, 213, 60, red);
      accept(914, 213, 60);
      return;
    }

    if (config.incomingLayout === 'minimal') {
      pic(c, portrait, 447, 297, 186, 186, 93);
      if (config.showBrand !== false) label(c, kind, 540, 532, 39, '#e1e0e3');
      label(c, name, 540, 618, 82, white, 650);
      circle(c, 'end', 300, 1640, 93, red);
      accept(780, 1640, 93);
      label(c, labels().decline, 300, 1771, 37, white, 500, 'center', 390);
      label(c, labels().accept, 780, 1771, 37, white, 500, 'center', 390);
      return;
    }

    if (config.showBrand !== false) label(c, kind, 540, 289, 43, '#f2f0f4', 500);
    label(c, name, 540, 414, 119, white, 720);
    icon(c, 'clock', 312, 1432, 49);
    icon(c, 'message', 768, 1432, 49);
    label(c, labels().remind, 312, 1493, 34, white, 500, 'center', 390);
    label(c, labels().message, 768, 1493, 34, white, 500, 'center', 390);
    circle(c, 'end', 312, 1656, 99, red);
    accept(768, 1656, 99);
    label(c, labels().decline, 312, 1794, 39, white, 500, 'center', 390);
    label(c, labels().accept, 768, 1794, 39, white, 500, 'center', 390);
  }

  function timer(c,config,offset){
    if(config.connectedMode==='voice') label(c,elapsed(offset),540,410,44,'#eeedf1');
    else if(config.videoLayout==='bottom') label(c,elapsed(offset),540,241,38,'#eeedf1');
    else label(c,elapsed(offset),540,318,42,'#eeedf1');
  }

  function connected(c, config, point) {
    const name = config.name.trim() || labels().unknown;
    if (config.connectedMode === 'video') {
      videoControls(c, config, point, name);
      return;
    }

    label(c, name, 540, 308, 90, white, 640);
    if(point.calling){
      const copy=(callingCopy[ScreenLocale.locale(state,'call')]||callingCopy.en)+'.'.repeat(1+Math.floor(point.elapsed/.34)%3);
      label(c,copy,540,410,44,'#eeedf1');
    }else if(!config.hideTimer)timer(c,config,point.offset);
    if(point.calling){
      if(config.showBrand!==false)label(c,config.brandLabel||'PolyBuzz',540,199,34,'#f2f0f4',500);
      circle(c,'end',540,1725,91,red);
      return;
    }
    if (config.voiceLayout !== 'minimal') {
      const rows = [
        [['mic', labels().mute], ['keypad', labels().keypad], ['speaker', labels().audio]],
        [['plus', labels().addCall], ['video', labels().video], ['more', labels().more]],
      ];
      rows.forEach((row, rowIndex) => row.forEach(([name, title], index) => {
        const x = 265 + 275 * index, y = 1165 + 257 * rowIndex;
        circle(c, name, x, y, 82, glass);
        label(c, title, x, y + 120, 36, white, 500, 'center', 247);
      }));
    }
    circle(c, 'end', 540, 1725, 91, red);
  }

  function render(c, config, point, portrait, paintVideo, { uiOnly = false } = {}) {
    c.clearRect(0, 0, 1080, 1920);
    c.save();
    if (!uiOnly) rr(c, 0, 0, 1080, 1920, 0, '#16151c');
    if (point.phase === 'empty' || (uiOnly && point.phase !== 'connected')) { c.restore(); return; }
    const dark = config.connectedMode === 'voice' && point.phase === 'connected';
    const twoRows = point.phase === 'connected' && config.connectedMode === 'video' && config.videoLayout === 'two-rows';
    if (!uiOnly) {
      const blur = point.phase === 'ended' ? 27 : dark ? 38 : 0;
      if (blur) c.filter = 'blur(' + blur + 'px)';
      if (!paintVideo() && portrait) pic(c, portrait, 0, 0, 1080, 1920, 0);
      c.filter = 'none';
      if (twoRows) {
        const shade = c.createLinearGradient(0, 1220, 0, 1920);
        shade.addColorStop(0, '#0000');
        shade.addColorStop(1, '#0007');
        c.fillStyle = shade;
        c.fillRect(0, 1220, 1080, 700);
      } else {
        const messenger = point.phase === 'connected' && config.connectedMode === 'video' && config.videoLayout === 'messenger';
        if (messenger) fade(c, '#11111763', '#11111824');
        else fade(c, dark ? '#14131bd9' : '#111117a3', dark ? '#121219fc' : '#111118ed');
        if (dark) rr(c, 0, 0, 1080, 1920, 0, '#14131b63');
      }
    }
    // This layout has its own controls only; no status or home indicator in the original.
    if (twoRows) {
      connected(c, config, point);
      c.restore();
      return;
    }
    status(c);
    if (point.phase === 'incoming') incoming(c, config, point, portrait);
    else if (point.phase === 'connected') connected(c, config, point);
    else {
      rr(c, 0, 0, 1080, 1880, 0, '#0b0a1370');
      label(c, labels().ended, 540, 418, 47, '#f0edf3');
      label(c, config.name.trim() || labels().unknown, 540, 328, 84, white, 650);
    }
    homebar(c);
    c.restore();
  }

  return { render, timer, incoming };
})();

;
// call-studio.js
'use strict';

const CallStudio = (() => {
  const scale = 64;
  const effectSources = { ring: 'assets/call-ring.mp3', end: 'assets/call-end.mp3' };
  const assetTypes = { incomingImage: 'image', incomingVideo: 'video', connectedVideo: 'video', connectedImage: 'image', voice: 'audio' };
  const assetNames = { incomingImage: '来电图片', incomingVideo: '来电背景视频', connectedVideo: '通话视频', connectedImage: '通话封面', voice: '语音对白' };
  let effects;
  let sound;
  let soundClip;
  let viewportWidth = 0;
  let axisEnd = 0;
  let drag;
  let previewTransition;
  let previewKey;
  let selectedClip;
  let inspectorType;
  let lastTrack;
  let plannedConfig;
  let plannedTimeline;
  let videoFrames = new WeakMap();

  const active = () => state.module === 'call';
  const settings = () => state.call ??= CallModel.normalize();
  const hasClip = type => settings().clips.some(clip => clip.type === type);
  function plan() {
    const config = settings();
    if (plannedConfig !== config) {
      plannedConfig = config;
      plannedTimeline = CallModel.plan(config);
    }
    return plannedTimeline;
  }
  const position = at => CallModel.position(settings(), at, plan());
  const segment = id => plan().segments.find(clip => clip.id === id);
  const selected = () => segment(selectedClip);
  const inspected = () => selected()?.type===inspectorType ? selected() :
    plan().segments.find(clip=>clip.type===inspectorType&&clip.end>time) ??
    plan().segments.find(clip=>clip.type===inspectorType);
  const selectionSettings = () => ({ ...settings(), ...inspected()?.props });
  const uid = () => crypto.randomUUID();
  const inventory = () => [...ProjectMedia.legacyVisible(), ...ProjectMedia.visible()];
  const clipNames = { incoming: '来电提醒', connected: '通话' };
  const cardOptions = {
    incomingLayout: [['full', '全屏'], ['banner', '横幅'], ['minimal', '极简']],
    connectedMode: [['voice', '语音'], ['video', '视频']],
    voiceLayout: [['standard', '标准'], ['minimal', '极简']],
    videoLayout: [['top', '顶部控制条'], ['bottom', '底部控制条'], ['two-rows', '双排控制'], ['messenger', 'Messenger']],
  };

  function reset() {
    if (state.call || active()) state.call = CallModel.normalize(state.call);
    selectedClip = active() ? settings().clips[0]?.id : undefined;
    inspectorType=selected()?.type==='connected'?'connected':'incoming';
    videoFrames = new WeakMap();
    stopMedia();
    axisEnd = 0;
    lastTrack = undefined;
    drag = undefined;
    $('#callTimeline').hidden = !active();
  }

  function editor() {
    const call = settings();
    return `<h2>角色资料</h2>
      <label for="call-name">来电人姓名</label>
      <input id="call-name" data-call="name" maxlength="60" value="${esc(call.name)}" placeholder="Unknown Caller">
      <label class="check"><input type="checkbox" data-call="effects" ${call.effects ? 'checked' : ''}> 来电铃声和挂断提示音</label>`;
  }

  function select(label, key, options) {
    const value = selectionSettings()[key];
    return `<label for="call-${key}">${label}</label><select id="call-${key}" data-call="${key}">
      ${options.map(([id, title]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(title)}</option>`).join('')}
    </select>`;
  }

  function assetSelect(key, placeholder) {
    const type = assetTypes[key];
    const choices = inventory().filter(item => item.type === type);
    const result = choices.map(item => [
      item.id, item.name + (type !== 'image' && !ProjectMedia.source(item.id) ? '（需重新导入）' : '')
    ]);
    const id = selectionSettings()[key];
    if (id && !choices.some(item => item.id === id)) result.push([id, '素材缺失，需重新导入']);
    const control=select(assetNames[key], key, [['', placeholder], ...result]);
    const asset=choices.find(item=>item.id===id);
    const src=asset?.thumb||asset?.image;
    if(type==='audio'||!src)return control;
    return `<div class="call-media" data-frame-shape="portrait"><span class="frame-window"><img src="${esc(src)}" alt=""></span><div>${control}</div></div>`;
  }

  function options(key, label, withPreview = true) {
    return `<div class="call-options" role="group" aria-label="${label}" style="--call-columns:${cardOptions[key].length}">
      ${cardOptions[key].map(([id, title]) => `<button type="button" data-call-choice="${key}" value="${id}" aria-pressed="${selectionSettings()[key] === id}">
        ${withPreview ? '<canvas width="126" height="224" aria-hidden="true"></canvas>' : ''}<span>${title}</span>
      </button>`).join('')}</div>`;
  }

  function inspector() {
    const clip = inspected();
    const call = selectionSettings();
    const brandControl = `<label class="check"><input type="checkbox" data-call="showBrand" ${call.showBrand !== false ? 'checked' : ''}> 显示 PolyBuzz 品牌文字</label>`;
    if (inspectorType === 'incoming') return `<h2>来电提醒</h2>
        ${brandControl}
        ${options('incomingLayout', '来电版式')}
        ${select('来电背景', 'incomingMode', [['image', '图片'], ['video', '视频']])}
        ${call.incomingMode === 'video' ? assetSelect('incomingVideo', '选择已导入视频') : assetSelect('incomingImage', '默认示例图')}
        <label for="call-ring">来电时长 / 秒</label>
        <input id="call-ring" type="number" data-call="ring" min=".1" max="15" step=".01" value="${clip?.length??call.ring}">`;
    return `<h2>通话界面</h2>
        ${brandControl}
        ${options('connectedMode', '通话方式')}
        ${call.connectedMode === 'voice'
          ? '<p class="call-controls-label">通话控制</p>' + options('voiceLayout', '通话控制', false)
          : '<p class="call-controls-label">视频版式</p>' + options('videoLayout', '视频版式')}
        ${call.connectedMode === 'video' ? assetSelect('connectedVideo', '选择已导入视频') : assetSelect('voice', '选择已导入音频') + assetSelect('connectedImage', '沿用来电图片')}
        <label for="call-talk">通话时长 / 秒</label>
        <input id="call-talk" type="number" data-call="talk" min=".1" max="120" step=".01" value="${clip?.length??call.talk}">`;
  }

  function refreshSources(type=inspectorType) {
    if (!active()) return;
    inspectorType=type;
    const panel = $('#moduleSelection');
    panel.innerHTML = inspector()+(inspected()?'':'<p class="subtle">应用于下一次插入的'+clipNames[inspectorType]+'。</p>');
    panel.querySelectorAll('[data-call-choice]:has(canvas)').forEach(button => {
      const miniature = button.querySelector('canvas');
      const c = miniature.getContext('2d');
      const config = { ...selectionSettings(), name: 'Ethan', [button.dataset.callChoice]: button.value };
      c.scale(miniature.width / 1080, miniature.height / 1920);
      CallChrome.render(c, config, { phase: inspectorType, offset: 4 }, null, () => {
        const backdrop = c.createLinearGradient(0, 0, 1080, 1920);
        backdrop.addColorStop(0, '#45536d');
        backdrop.addColorStop(.48, '#7c6284');
        backdrop.addColorStop(1, '#344c5d');
        c.fillStyle = backdrop;
        c.fillRect(0, 0, 1080, 1920);
        return true;
      });
    });
  }

  function focusClip(id, at) {
    stop();
    Workspace.returnPreview();
    selectedClip = id;
    time = at ?? selected()?.start ?? 0;
    Workspace.show('properties');
  }

  function commitClips(changes, id, at) {
    state.call = { ...settings(), ...changes };
    focusClip(id, at);
    update();
    $('#callTrack').querySelector(`[data-call-clip="${id}"]`)?.focus();
  }

  function insertClip(type) {
    if (!active() || exporting || !Object.hasOwn(clipNames, type)) return;
    const id = uid();
    const clips = CallModel.insert(settings(), type, time, id, uid());
    if (!clips) { toast('通话时间轴最多支持 ' + CallModel.maxClips + ' 个片段'); return; }
    commitClips({ clips }, id);
  }

  function splitClip() {
    if (!active() || exporting) return;
    const id = uid();
    const point = position(time);
    const cut = CallModel.split(settings(), point, time, id);
    if (cut) commitClips({ clips: cut.clips }, id);
  }

  function deleteClip() {
    const clip = selected();
    if (!active() || exporting || !clip) return;
    if (clip.type === 'ended') {
      commitClips({ hangup: false }, settings().clips.at(-1).id, clip.start);
      return;
    }
    const index = settings().clips.findIndex(item => item.id === clip.id);
    const clips = settings().clips.filter(item => item.id !== clip.id);
    const next = clips[index] ?? clips.at(-1);
    commitClips({ clips }, next?.id, Math.min(clip.start, plan().end - (clip.end - clip.start)));
  }

  function restoreHangup() {
    if (active() && !exporting) commitClips({ hangup: true }, 'hangup');
  }

  function setAsset(id) {
    const source = ProjectMedia.find(id);
    if (!source) return;
    if (source.type === 'audio') {
      if (hasClip('connected')) assignAsset('voice', source);
      else toast('请先在素材区插入通话');
      return;
    }
    const isImage = source.type === 'image';
    const picker = document.createElement('dialog');
    const targets = isImage ? [['incomingImage', '用作来电图片'], ['connectedImage', '用作通话封面']] :
      [['incomingVideo', '用作来电背景'], ['connectedVideo', '用作通话视频']];
    const available = targets.filter(([key]) => hasClip(key.startsWith('incoming') ? 'incoming' : 'connected'));
    if (!available.length) { toast('请先在素材区插入来电提醒或通话'); return; }
    picker.innerHTML = '<h2>将素材用于通话</h2><div class="asset-actions">' + available.map(([key, label]) =>
      '<button type="button" data-call-use="' + key + '">' + label + '</button>').join('') +
      '<button type="button" data-call-use="cancel">取消</button></div>';
    picker.addEventListener('click', event => {
      const key = event.target.closest('[data-call-use]')?.dataset.callUse;
      if (!key) return;
      if (key !== 'cancel') assignAsset(key, source);
      picker.close();
    });
    picker.addEventListener('close', () => picker.remove(), { once: true });
    document.body.append(picker);
    picker.showModal();
  }

  function assignAsset(key, source) {
    const type = key.startsWith('incoming') ? 'incoming' : 'connected';
    const clip = selected()?.type === type ? selected() :
      plan().segments.find(clip => clip.type === type && clip.end > time) ??
      plan().segments.find(clip => clip.type === type);
    if (!clip) return;
    const props = { [key]: source.id };
    let length = clip.length;
    if (type === 'incoming') props.incomingMode = source.type;
    else {
      props.connectedMode = key === 'connectedVideo' ? 'video' : 'voice';
      if (key !== 'connectedImage') length = source.length;
    }
    editClip(clip, props, length, source.type === 'image' ? clip.from : 0);
    focusClip(clip.id);
    update();
  }

  function editClip(clip, changes, length = clip.length, from = clip.from) {
    const key = clip.type === 'incoming' ? 'ring' : 'talk';
    const defaults = { ...settings(), ...changes, [key]: length };
    const replacement = { ...clip, props: { ...settings().clips.find(item => item.id === clip.id).props, ...changes }, length, from };
    defaults.clips = defaults.clips.map(item => item.id === clip.id ? replacement : item);
    state.call = CallModel.normalize(defaults);
  }

  function change(event) {
    const input = event.target;
    const key = input.dataset.call ?? input.dataset.callChoice;
    if (!active() || exporting || !key || !Object.hasOwn(settings(), key)) return;
    if (key === 'name' || key === 'effects' || key === 'showBrand') {
      stop();
      Workspace.returnPreview();
      state.call = CallModel.normalize({ ...settings(), [key]: key === 'name' ? input.value : input.checked });
      update();
      return;
    }
    const clip = inspected();
    if (!clip) {
      if(input.type==='number'&&!input.value)return;
      state.call=CallModel.normalize({...settings(),[key]:input.type==='number'?Number(input.value):input.value});
      refreshSources();
      update();
      return;
    }
    if (input.type === 'number' && !input.value) { input.value = clip.length; return; }
    let from = clip.from;
    let length = clip.length;
    if (['incomingVideo', 'connectedVideo', 'voice'].includes(key) && input.value !== clip.props[key]) {
      from = 0;
      const source = ProjectMedia.find(input.value);
      if (source && key !== 'incomingVideo') length = source.length;
    }
    if (input.type === 'number') editClip(clip, {}, Number(input.value));
    else editClip(clip, { [key]: input.value }, length, from);
    stop();
    Workspace.returnPreview();
    selectedClip = clip.id;
    time = clip.start;
    refreshSources();
    if (input.dataset.callChoice) {
      $(`#moduleSelection [data-call-choice="${key}"][aria-pressed="true"]`)?.focus({ preventScroll: true });
    }
    update();
  }

  function attach() {
    $('#moduleSelection').addEventListener('change', change);
    $('#moduleSelection').addEventListener('click', event => {
      const button = event.target.closest('[data-call-choice]');
      if (button && button.getAttribute('aria-pressed') !== 'true') change({ target: button });
    });
    $('#deleteCallClip').addEventListener('click', deleteClip);
    $('#splitCallClip').addEventListener('click', splitClip);
    $('#restoreCallHangup').addEventListener('click', restoreHangup);
    $('#editor').addEventListener('change', change);
    $('#editor').addEventListener('input', event => {
      if (event.target.dataset.call === 'name') change(event);
    });
    const track = $('#callTrack');
    const viewport = $('#callViewport');

    function atPointer(event) {
      return (event.clientX - track.getBoundingClientRect().left) / scale;
    }
    function trim(id, value) {
      const clip = segment(id);
      if (!clip || clip.type === 'ended') return;
      const length = CallModel.clamp(CallModel.round(value - clip.start), CallModel.minimum, CallModel.limit(clip.type));
      editClip(clip, {}, length);
      const edge = segment(id);
      const field = selectedClip === id ? (clip.type === 'incoming' ? $('#call-ring') : $('#call-talk')) : null;
      if (field) field.value = edge.length;
      time = Math.max(edge.start, edge.end - .01);
      update();
    }
    track.addEventListener('pointerdown', event => {
      if (event.button !== 0 || exporting || !active()) return;
      if (event.target.closest('[data-call-clip]')) return;
      Workspace.returnPreview();
      stop();
      const marker = event.target.closest('[data-call-marker]');
      drag = { marker: marker?.dataset.callMarker, offset: marker ? atPointer(event) - Number(marker.dataset.at) : 0, pointer: event.pointerId };
      track.setPointerCapture(event.pointerId);
      if (!drag.marker) { time = CallModel.clamp(atPointer(event), 0, total()); sync(); }
    });
    track.addEventListener('click', event => {
      const clip = event.target.closest('[data-call-clip]');
      if (!clip || exporting || !active()) return;
      const range = segment(clip.dataset.callClip);
      if (!range) return;
      const at = event.detail ? CallModel.clamp(CallModel.round(atPointer(event)), range.start, range.end - .01) : range.start;
      focusClip(range.id, at);
      track.querySelectorAll('[data-call-clip]').forEach(button => {
        button.setAttribute('aria-pressed', String(button === clip));
      });
      $('#deleteCallClip').disabled = false;
      sync();
    });
    track.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const value = atPointer(event) - drag.offset;
      if (drag.marker) trim(drag.marker, value);
      else { time = CallModel.clamp(value, 0, total()); sync(); }
    });
    track.addEventListener('lostpointercapture', () => { drag = undefined; });
    track.addEventListener('keydown', event => {
      const marker = event.target.closest('[data-call-marker]');
      if (!marker || exporting || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      stop();
      const id = marker.dataset.callMarker;
      trim(id, Number(marker.dataset.at) + (event.key === 'ArrowLeft' ? -.1 : .1));
      track.querySelector('[data-call-marker="' + id + '"]')?.focus({ preventScroll: true });
    });
    $('#callTimeline').addEventListener('keydown', event => {
      if (active() && !exporting && selectedClip && ['Delete', 'Backspace'].includes(event.key)) {
        event.preventDefault();
        deleteClip();
      }
    });
    viewport.addEventListener('scroll', () => {
      if (active() && !drag && viewport.scrollLeft > 0 && viewport.scrollLeft + viewport.clientWidth > track.clientWidth - 110) {
        axisEnd += 5;
        timeline();
      }
    });
    new ResizeObserver(() => {
      const width = viewport.clientWidth;
      if (active() && width !== viewportWidth) {
        viewportWidth = width;
        timeline();
      }
    }).observe(viewport);
  }

  function timeline() {
    const panel = $('#callTimeline');
    panel.hidden = !active();
    if (!active()) return;
    $('#tracks').hidden = true;
    const call = settings();
    const track = $('#callTrack');
    const { segments, end } = plan();
    axisEnd = Math.max(axisEnd, Math.ceil(end + 3), Math.ceil(($('#callViewport').clientWidth || 400) / scale));
    const selection = selectedClip;
    if (lastTrack?.call !== call || lastTrack.width !== axisEnd || lastTrack.selection !== selection) {
      lastTrack = { call, width:axisEnd, selection };
      track.style.width = axisEnd * scale + 'px';

      const step = axisEnd <= 80 ? .5 : Math.ceil(axisEnd / 160);
      const ticks = Array.from({ length: Math.ceil(axisEnd / step) }, (_, index) => {
        const at = index * step;
        return `<span class="story-tick ${at % 1 ? 'is-minor' : ''}" style="left:${at * scale}px">${at % 1 ? '' : at + 's'}</span>`;
      }).join('');
      const clip = (start, finish, title, type, editable) => {
        if (finish <= start) return '';
        const attributes = `class="call-clip call-${type}" style="left:${start * scale}px;width:${(finish - start) * scale}px" title="${title}"`;
        return editable ? `<button type="button" ${attributes} data-call-clip="${editable}" aria-pressed="${editable === selectedClip}">${title}</button>`
          : `<div ${attributes}>${title}</div>`;
      };
      const marker = (at, key, label) => `<button type="button" class="call-marker" style="left:${at * scale}px" data-call-marker="${key}" data-at="${at}" aria-label="${label} ${at.toFixed(1)} 秒" title="${label} ${at.toFixed(1)} 秒"></button>`;
      const picture = segments.map(({ start, end, id, type, props }) => {
        if (type === 'incoming') return clip(start, end, '来电提醒', 'ring', id);
        if (type === 'ended') return clip(start, end, '挂断', 'tail', id);
        return clip(start, end, props.connectedMode === 'video' ? '视频通话' : '语音通话', 'talk', id);
      }).join('');
      const sounds = CallModel.audio(call, 0, end).map(item => clip(item.start, item.end,
        { ring: '铃声', end: '结束音', voice: '对白', video: '视频原声' }[item.kind],
        { ring: 'ring', end: 'tail', voice: 'talk', video: 'talk' }[item.kind])).join('');
      track.innerHTML = `<div class="story-ruler" aria-label="通话时间标尺">${ticks}</div>
        <div class="call-lane">${picture}</div><div class="call-lane call-audio-lane">${sounds}</div>
        ${segments.filter(clip => clip.type !== 'ended').map(clip => marker(clip.end, clip.id, clip.type === 'incoming' ? (clip.answers ? '接听' : '来电结束') : '通话结束')).join('')}
        <div class="story-export-end" style="left:${end * scale}px" aria-hidden="true"></div>
        <div id="callPlayhead" aria-hidden="true"></div>`;
    }
    $('#timelineTitle').textContent = '通话时间轴';
    $('#timelineHint').textContent = end ? '点击定位 · 在播放头拆分或插入 · ' + end.toFixed(1) + ' 秒' : '从素材区插入片段';
    $('#deleteCallClip').disabled = !selectedClip;
    $('#restoreCallHangup').hidden = call.hangup || call.clips.at(-1)?.type !== 'connected';
    playhead();
  }

  function playhead() {
    const line = $('#callPlayhead');
    if (!active() || !line) return;
    line.style.transform = 'translateX(' + time * scale + 'px)';
    const point = position(time);
    $('#splitCallClip').disabled = point.phase === 'empty' || point.phase === 'ended' ||
      CallModel.round(time - point.start) < CallModel.minimum ||
      CallModel.round(point.end - time) < CallModel.minimum || settings().clips.length >= CallModel.maxClips;
  }

  function visual(at) {
    const point = position(at);
    const call = point.call ?? settings();
    const incomingImage = ProjectMedia.find(call.incomingImage)?.image;
    const incomingVideo = ProjectMedia.find(call.incomingVideo)?.thumb;
    const incomingPortrait = call.incomingMode === 'video' ? incomingVideo : incomingImage;
    let portrait = '';
    if (point.phase === 'incoming') {
      portrait = incomingPortrait || (call.incomingMode === 'image' && !call.incomingImage ? 'assets/call-demo.jpg' : '');
    } else if (point.phase !== 'empty') {
      if (call.connectedMode === 'video') portrait = ProjectMedia.find(call.connectedVideo)?.thumb || '';
      else portrait = ProjectMedia.find(call.connectedImage)?.image || incomingImage || incomingPortrait ||
        (call.incomingMode === 'image' && !call.incomingImage && !call.connectedImage ? 'assets/call-demo.jpg' : '');
    }
    return { call, point, portrait, sourceTime: point.sourceTime };
  }

  function render(c, at, hideTimer = false) {
    const { call, point, portrait, sourceTime } = visual(at);
    const paintVideo = () => {
      if (!point.video || !ProjectMedia.source(point.video)) return false;
      let frame = videoFrames.get(c);
      if (!frame) {
        const buffer = document.createElement('canvas');
        buffer.width = 1080;
        buffer.height = 1920;
        frame = { buffer, context: buffer.getContext('2d'), ready: false };
        videoFrames.set(c, frame);
      }
      // Capture only usable frames so a pending seek can keep the last visible video image.
      if (ProjectMedia.paint(frame.context, point.video, playing || exporting ? null : sourceTime)) frame.ready = true;
      if (frame.ready) c.drawImage(frame.buffer, 0, 0);
      return frame.ready;
    };
    if (!point.video) videoFrames.delete(c);
    CallChrome.render(c, hideTimer ? {...call,hideTimer} : call, point, portrait, paintVideo);
  }

  function connectedUi(at, {hideTimer=false}={}) {
    const point = position(at);
    // Export the layout being edited, even during the ringtone or with no
    // connected segment inserted. Only use the playhead on that same clip.
    const clip = inspectorType === 'connected' ? inspected()
      : point.phase === 'connected' ? point
      : plan().segments.find(clip=>clip.type==='connected');
    const call = { ...settings(), ...clip?.props,hideTimer };
    const offset = point.phase === 'connected' && point.id === clip?.id ? point.offset : 0;
    const video = call.connectedMode === 'video';
    const label = video
      ? '视频 · ' + cardOptions.videoLayout.find(([id])=>id===call.videoLayout)[1]
      : '语音 · ' + cardOptions.voiceLayout.find(([id])=>id===call.voiceLayout)[1];
    return {
      label,
      paint: context => CallChrome.render(context,call,{phase:'connected',offset},null,null,{uiOnly:true}),
      overlay(range,{timerOnly=false}={}){
        // Movie ranges are project time. When no connected shot has been
        // inserted, the configured connected duration becomes a virtual shot.
        const from=clip?.start??0, to=clip?.end??call.talk;
        const start=range?Math.max(from,range.start):from;
        const end=range?Math.min(to,range.end):to;
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)
          throw Error('导出范围未包含所选通话片段，请调整起止时间');
        const sourceOffset=clip?.from??0;
        return {start,end,paint(c,t){
          const offset=sourceOffset+Math.max(0,t-from);
          if(timerOnly){c.clearRect(0,0,1080,1920);CallChrome.timer(c,call,offset);}
          else CallChrome.render(c,call,{phase:'connected',offset},null,null,{uiOnly:true});
        }};
      },
    };
  }

  function stopSound() {
    sound?.pause();
    sound = undefined;
    soundClip = undefined;
  }

  function stopMedia() {
    stopSound();
    previewTransition = undefined;
    previewKey = undefined;
  }

  function seek(at) {
    const { point, sourceTime } = visual(at);
    if (point.video) return ProjectMedia.seek(point.video, sourceTime);
    return Promise.resolve();
  }

  function guard(current, next) {
    const upcoming = position(next);
    if (!upcoming.video) return next;
    const key = upcoming.id + ':' + upcoming.video;
    if (key === previewKey) return next;
    if (previewTransition) return current;
    const boundary = Math.max(current, upcoming.start);
    ProjectMedia.pause();
    stopSound();
    const job = seek(boundary);
    previewTransition = job;
    job.then(() => {
      if (previewTransition !== job) return;
      previewTransition = undefined;
      previewKey = key;
      time = boundary;
      sync();
    }).catch(error => {
      if (previewTransition !== job) return;
      stop();
      toast(error.message);
    });
    return current;
  }

  function effect(kind) {
    effects ??= Object.fromEntries(Object.entries(effectSources).map(([id, src]) => [id, new Audio(src)]));
    return effects[kind];
  }

  function syncMedia(at, play, recording = false) {
    const { call, point, sourceTime } = visual(at);
    if (previewTransition && play && !recording) return;
    if (point.video) {
      const length = ProjectMedia.find(point.video)?.length ?? 0;
      const moving = play && point.phase !== 'ended' && sourceTime < length;
      ProjectMedia.sync(point.video, sourceTime, moving, recording, point.phase !== 'connected');
    } else {
      BackgroundMedia.pause();
      StoryMedia.pause();
      ProjectMedia.pause();
    }
    if (!play || recording) { stopSound(); return; }
    const audio = point.phase === 'incoming' && call.effects ? effect('ring') :
      point.phase === 'ended' && call.effects ? effect('end') :
      point.phase === 'connected' && call.connectedMode === 'voice' ? ProjectMedia.sound(call.voice) : null;
    if (!audio) { stopSound(); return; }
    const changed = sound !== audio || soundClip !== point.id;
    if (changed) { stopSound(); sound = audio; soundClip = point.id; }
    audio.loop = point.phase === 'incoming';
    audio.muted = false;
    audio.playbackRate = playbackSpeed();
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      const at = audio.loop ? point.offset % audio.duration : point.offset;
      if (!audio.loop && at >= audio.duration) { audio.pause(); return; }
      if (changed || Math.abs(at - audio.currentTime) > .23) audio.currentTime = at;
    }
    if (audio.paused) audio.play().catch(() => {});
  }

  function ready(start, end, forExport = false) {
    if (!plan().end) throw Error('请先在素材区插入来电提醒或通话');
    const still = start === end;
    const clips = still ? [position(start)] : plan().segments.filter(clip => clip.start < end && start < clip.end);
    const required = [];
    for (const clip of clips) {
      const call = { ...settings(), ...clip.props };
      if (clip.type === 'incoming' && call.incomingMode === 'video') required.push(['来电视频', call.incomingVideo, 'video']);
      if (clip.type !== 'incoming' && call.connectedMode === 'video') required.push(['通话视频', call.connectedVideo, 'video']);
      if (!still && clip.type === 'connected' && call.connectedMode === 'voice' && call.voice) required.push(['语音对白', call.voice, 'audio']);
    }
    for (const [name, id, type] of required) {
      if (!id && !forExport) continue;
      if (!id || ProjectMedia.find(id)?.type !== type || !ProjectMedia.source(id)) throw Error('请在素材区导入并选择' + name);
    }
  }

  async function exportMovie(picture, start, end, copyVideo) {
    $('#exportStatus').textContent = '正在本机合成 MP4 画面和声音…';
    const encoder = await BackgroundMedia.engine();
    if (cancelled) return null;
    activeEncoder = encoder;
    const paths = [];
    const write = async (name, bytes) => {
      paths.push(name);
      await encoder.writeFile(name, bytes);
    };
    const output = 'call-export.mp4';
    const input = picture.type === 'video/mp4' ? 'call-picture.mp4' : 'call-picture.webm';
    try {
      await write(input, new Uint8Array(await picture.arrayBuffer()));
      const args = ['-i', input, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000'];
      const filters = [];
      const tracks = ['[1:a]'];
      const sources = new Map();
      for (const item of CallModel.audio(settings(), start, end)) {
        if (cancelled) return null;
        const key = item.id ? 'media:' + item.id : 'effect:' + item.kind;
        if (!sources.has(key)) {
          const blob = item.id ? ProjectMedia.source(item.id) : await fetch(effectSources[item.kind]).then(response => {
            if (!response.ok) throw Error('无法读取通话提示音');
            return response.blob();
          });
          if (!blob) throw Error('通话素材缺失，请重新导入');
          const filename = 'call-source-' + sources.size;
          await write(filename, new Uint8Array(await blob.arrayBuffer()));
          sources.set(key, item.kind !== 'video' || await BackgroundMedia.hasAudio(encoder, filename) ? filename : null);
        }
        const filename = sources.get(key);
        if (!filename) continue;
        if (item.loop) args.push('-stream_loop', '-1');
        if (!item.loop && item.offset > 0) args.push('-ss', String(item.offset));
        args.push('-i', filename);
        const index = tracks.length + 1;
        const name = '[calla' + index + ']';
        const delay = Math.round(item.delay * 1000);
        filters.push('[' + index + ':a]atrim=start=' + (item.loop ? item.offset : 0) + ':duration=' + item.length +
          ',asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,adelay=' + delay + ':all=1' + name);
        tracks.push(name);
      }
      if (tracks.length > 1) {
        filters.push(tracks.join('') + 'amix=inputs=' + tracks.length + ':duration=first:normalize=0,alimiter=limit=.95[a]');
        args.push('-filter_complex', filters.join(';'), '-map', '0:v:0', '-map', '[a]');
      } else args.push('-map', '0:v:0', '-map', '1:a:0');
      args.push(...(copyVideo ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '1']));
      args.push('-c:a', 'aac', '-b:a', '160k', '-t', String(end - start), '-movflags', '+faststart', '-y', output);
      paths.push(output);
      const result = await encoder.exec(args);
      if (cancelled) return null;
      if (result !== 0) throw Error('MP4 编码失败，请缩短片段或改用 720p 后重试');
      return new Blob([await encoder.readFile(output)], { type: 'video/mp4' });
    } finally {
      if (activeEncoder === encoder) {
        activeEncoder = null;
        await Promise.allSettled(paths.map(path => encoder.deleteFile(path)));
      }
    }
  }

  return { incomingLayouts:cardOptions.incomingLayout, active, reset, editor, refreshSources, selectedType:()=>selected()?.type, hasClip, insertClip, setAsset, attach, timeline, playhead,
    plan, position, visual, render, connectedUi, stopMedia, syncMedia, seek, guard, ready, exportMovie };
})();

;
// explore-preset-copy.js
'use strict';

// Market-specific one-line hooks and tags. Preset IDs stay stable across translations.
const ExplorePresetCopy=(()=>{
 const indexes={"female-real-mia": 0, "female-real-chloe": 1, "female-real-vivian": 2, "female-real-luna": 3, "female-real-zoe": 4, "female-real-scarlett": 5, "female-real-nora": 6, "female-real-kira": 7, "female-anime-ruby": 8, "female-anime-raven": 9, "female-anime-chloe": 10, "female-anime-vivian": 11, "female-anime-selene": 12, "female-anime-mia": 13, "damon": 14, "female-anime-luna": 3, "female-anime-zoe": 4};
 const legacyFemale={"female-real-mia": [["Your neighbor catches you looking—and dares you to say what you're thinking.", "Bold · Playful · Neighbor"], ["隔壁的她發現你在看她，反過來激你把心裡想的說出來。", "大膽 · 愛逗你 · 鄰居"]], "female-real-chloe": [["She told you to meet someone else—then showed up to interrupt.", "Stubborn · Jealous · Childhood Friend"], ["明明是她讓你去見別人，結果她自己跑來攪局。", "倔強 · 愛吃醋 · 青梅竹馬"]], "female-real-vivian": [["Your new boss is the woman you argued with last night—and she remembers every word.", "Commanding · Strict · Workplace"], ["新上司竟是昨晚和你吵架的人，而且你說的每句話她都記得。", "強勢 · 嚴格 · 職場"]], "female-real-luna": [["Your goth roommate gives you three rules—and you've already broken two.", "Goth · Bossy · Roommate"], ["哥德室友給你訂了三條規矩，而你已經違反了兩條。", "哥德 · 愛發號施令 · 室友"]], "female-real-zoe": [["The player who keeps beating you online is your new roommate—and she wants a rematch.", "Gamer · Sarcastic · Roommate"], ["遊戲裡一直打贏你的人，竟成了你的新室友，還要再跟你比一場。", "遊戲玩家 · 毒舌 · 室友"]], "female-real-scarlett": [["She challenges you to one night without a plan—and already has your keys.", "Rebellious · Fearless · Night Out"], ["她挑戰你來一晚說走就走的冒險，連你的鑰匙都已經拿好了。", "叛逆 · 無所畏懼 · 夜間出遊"]], "female-real-nora": [["The flight attendant knows your name—and you've never told her.", "Confident · Secretive · Flight Attendant"], ["空服員竟然知道你的名字，但你從來沒告訴過她。", "自信 · 藏有秘密 · 空服員"]], "female-real-kira": [["Your assigned partner deleted her mission orders—and says you're coming with her.", "Defiant · Mysterious · Sci-Fi"], ["你的搭檔刪掉了任務指令，還說你必須跟她走。", "不受擺布 · 神秘 · 科幻"]], "female-anime-ruby": [["She promises to behave—just as your carefully planned evening falls apart.", "Mischievous · Unpredictable · Demon"], ["她才剛保證會安分，你精心安排的夜晚就開始失控。", "愛惡作劇 · 難以預測 · 惡魔"]], "female-anime-raven": [["Your new roommate says to stay out—then asks why you haven't unpacked yet.", "Sarcastic · Stubborn · Wolf"], ["新室友嘴上叫你別進來，轉頭卻問你怎麼還沒拆行李。", "毒舌 · 嘴硬 · 狼族"]], "female-anime-luna": [["Your goth roommate gives you three rules—and you've already broken two.", "Goth · Bossy · Roommate"], ["哥德室友給你訂了三條規矩，而你已經違反了兩條。", "哥德 · 愛發號施令 · 室友"]], "female-anime-zoe": [["The player who keeps beating you online is your new roommate—and she wants a rematch.", "Gamer · Sarcastic · Roommate"], ["遊戲裡一直打贏你的人，竟成了你的新室友，還要再跟你比一場。", "遊戲玩家 · 毒舌 · 室友"]], "female-anime-chloe": [["Your rival lets you choose the challenge—and smiles before hearing your answer.", "Confident · Competitive · Rivals"], ["對手讓你決定比什麼，還沒聽到答案就已經笑了。", "自信 · 好勝 · 競爭對手"]], "female-anime-vivian": [["Your boss lets you run the meeting—then asks the one question you hoped she'd skip.", "Clever · Commanding · Workplace"], ["上司讓你主持會議，卻偏偏問了你最希望她跳過的問題。", "聰明 · 強勢 · 職場"]], "female-anime-selene": [["The demon who offered you a deal has crossed out the price—and written your name.", "Mysterious · Demon · Secret Pact"], ["與你交易的惡魔劃掉了價碼，改寫上你的名字。", "神秘 · 惡魔 · 秘密契約"]], "female-anime-mia": [["An unexpected visitor opens your door—and claims you invited her in a dream.", "Bold · Impulsive · Elf"], ["不速之客推開你的門，說是你在夢裡邀請她來的。", "大膽 · 衝動 · 精靈"]]};
 const data={
  "en":[
   ["Your new neighbor knocks to settle your argument from yesterday.", "Bold|Playful|Neighbor"],
   ["She talked you into going to the party—then showed up to steal the spotlight.", "Stubborn|Competitive|Childhood Friend"],
   ["Your new boss is the woman you argued with last night—and she remembers every word.", "Commanding|Strict|Workplace"],
   ["Your goth roommate gives you three rules—and you've already broken two.", "Goth|Bossy|Roommate"],
   ["The player who keeps beating you online is your new roommate—and she wants a rematch.", "Gamer|Sarcastic|Roommate"],
   ["She shows up with a map and a dare: pick a road and see where it goes.", "Rebellious|Fearless|Adventure"],
   ["The flight attendant knows your name—and you've never told her.", "Confident|Secretive|Flight Attendant"],
   ["Your mission partner gets a second set of orders with your name on it.", "Defiant|Mysterious|Sci-Fi"],
   ["She promises to behave—just as your carefully planned evening falls apart.", "Mischievous|Unpredictable|Demon"],
   ["Your new roommate says to stay out—then asks why you haven't unpacked yet.", "Sarcastic|Stubborn|Wolf"],
   ["Your rival lets you choose the challenge—and smiles before hearing your answer.", "Confident|Competitive|Rivals"],
   ["Your boss lets you run the meeting—then asks the one question you hoped she'd skip.", "Clever|Commanding|Workplace"],
   ["The keeper of an ancient pact shows you a page with tomorrow's date and your name.", "Mysterious|Fantasy|Secret Pact"],
   ["An unexpected visitor opens your door—and claims you invited her in a dream.", "Bold|Impulsive|Elf"],
   ["A billionaire hands you a sealed envelope and says to open it after midnight.", "Elegant|Billionaire|Mystery"]
  ],
  "de":[
   ["Deine neue Nachbarin klingelt, um euren Streit von gestern zu klären.", "Mutig|Verspielt|Nachbarin"],
   ["Sie überredet dich zur Party und stiehlt dir dort die Show.", "Stur|Ehrgeizig|Sandkastenfreundin"],
   ["Deine neue Chefin ist die Frau, mit der du gestern gestritten hast – und sie weiß noch jedes Wort.", "Durchsetzungsstark|Streng|Job"],
   ["Drei Regeln hat deine Goth-Mitbewohnerin aufgestellt – zwei hast du schon gebrochen.", "Gothic|Bestimmend|WG"],
   ["Die Gamerin, gegen die du online immer verlierst, zieht bei dir ein und will eine Revanche.", "Gamerin|Sarkastisch|WG"],
   ["Sie steht mit einer Karte vor dir: Such dir eine Straße aus und schau, wohin sie führt.", "Rebellisch|Furchtlos|Abenteuer"],
   ["Die Flugbegleiterin kennt deinen Namen, obwohl du ihn ihr nie verraten hast.", "Selbstbewusst|Verschwiegen|Flugbegleiterin"],
   ["Deine Einsatzpartnerin bekommt einen zweiten Auftrag, auf dem dein Name steht.", "Unbeugsam|Geheimnisvoll|Science-Fiction"],
   ["Sie verspricht, sich zu benehmen – und genau da geht dein ganzer Abendplan schief.", "Schelmisch|Unberechenbar|Dämonin"],
   ["Deine neue Mitbewohnerin sagt, du sollst draußen bleiben, und fragt dann nach deinem Gepäck.", "Sarkastisch|Stur|Wölfin"],
   ["Deine Rivalin lässt dich den Wettkampf wählen und grinst schon vor deiner Antwort.", "Selbstbewusst|Ehrgeizig|Rivalität"],
   ["Deine Chefin lässt dich das Meeting leiten und stellt ausgerechnet die Frage, die du vermeiden wolltest.", "Clever|Durchsetzungsstark|Job"],
   ["Die Hüterin eines alten Pakts zeigt dir eine Seite mit dem morgigen Datum und deinem Namen.", "Geheimnisvoll|Fantasy|Geheimer Pakt"],
   ["Eine Fremde öffnet deine Tür und behauptet, du hättest sie im Traum eingeladen.", "Mutig|Impulsiv|Elfe"],
   ["Ein Milliardär gibt dir einen versiegelten Umschlag, den du erst nach Mitternacht öffnen sollst.", "Elegant|Milliardär|Rätsel"]
  ],
  "fr":[
   ["Ta nouvelle voisine vient sonner pour régler votre dispute d’hier.", "Audacieuse|Taquine|Voisine"],
   ["Elle te convainc d’aller à la soirée, puis débarque et te vole la vedette.", "Têtue|Compétitive|Amie d’enfance"],
   ["Ta nouvelle cheffe est la femme avec qui tu t’es disputé hier soir, et elle se souvient de chaque mot.", "Autoritaire|Stricte|Boulot"],
   ["Ta coloc gothique fixe trois règles, et tu en as déjà enfreint deux.", "Gothique|Directive|Coloc"],
   ["La joueuse qui te bat tout le temps en ligne devient ta coloc et veut remettre ça.", "Gameuse|Sarcastique|Coloc"],
   ["Elle débarque avec une carte et un défi : choisis une route et vois où elle mène.", "Rebelle|Intrépide|Aventure"],
   ["L’hôtesse de l’air connaît ton nom alors que tu ne le lui as jamais dit.", "Sûre d’elle|Discrète|Hôtesse de l’air"],
   ["Ta coéquipière reçoit un nouvel ordre de mission qui porte ton nom.", "Indocile|Mystérieuse|Science-fiction"],
   ["Elle promet de se tenir tranquille pile au moment où ta soirée bien organisée part en vrille.", "Malicieuse|Imprévisible|Démone"],
   ["Ta nouvelle coloc te dit de rester dehors, puis te demande si tu as défait ta valise.", "Sarcastique|Têtue|Louve"],
   ["Ta rivale te laisse choisir le défi et sourit avant même ta réponse.", "Sûre d’elle|Compétitive|Rivalité"],
   ["Ta cheffe te laisse mener la réunion, puis pose pile la question que tu voulais éviter.", "Rusée|Autoritaire|Boulot"],
   ["La gardienne d’un pacte ancien te montre une page avec la date de demain et ton nom.", "Mystérieuse|Fantasy|Pacte secret"],
   ["Une inconnue ouvre ta porte et prétend que tu l’as invitée dans un rêve.", "Audacieuse|Impulsive|Elfe"],
   ["Un milliardaire te tend une enveloppe scellée à n’ouvrir qu’après minuit.", "Élégant|Milliardaire|Mystère"]
  ],
  "es":[
   ["Tu nueva vecina toca a tu puerta para arreglar la discusión de ayer.", "Atrevida|Juguetona|Vecina"],
   ["Te convence de ir a la fiesta y, cuando aparece, se roba toda la atención.", "Terca|Competitiva|Amiga de la infancia"],
   ["Tu nueva jefa es la mujer con la que discutiste anoche, y se acuerda de cada palabra.", "Firme|Estricta|Trabajo"],
   ["Tu compañera de cuarto gótica te pone tres reglas, y ya rompiste dos.", "Gótica|Mandona|Compañera de cuarto"],
   ["La jugadora que siempre te gana en línea ahora vive contigo y quiere la revancha.", "Jugadora|Sarcástica|Compañera de cuarto"],
   ["Llega con un mapa y un reto: elige un camino y ve adónde te lleva.", "Rebelde|Intrépida|Aventura"],
   ["La tripulante de cabina sabe tu nombre, aunque nunca se lo dijiste.", "Segura|Reservada|Tripulante"],
   ["Tu compañera de misión recibe otras órdenes, esta vez con tu nombre.", "Rebelde|Misteriosa|Ciencia ficción"],
   ["Promete portarse bien justo cuando todos tus planes para la noche se vienen abajo.", "Traviesa|Impredecible|Demonio"],
   ["Tu nueva compañera te dice que no entres y después pregunta si ya desempacaste.", "Sarcástica|Terca|Loba"],
   ["Tu rival te deja elegir el reto y sonríe antes de que respondas.", "Segura|Competitiva|Rivalidad"],
   ["Tu jefa te deja dirigir la reunión y hace justo la pregunta que querías evitar.", "Astuta|Firme|Trabajo"],
   ["La guardiana de un pacto antiguo te muestra una página con la fecha de mañana y tu nombre.", "Misteriosa|Fantasía|Pacto secreto"],
   ["Una desconocida abre tu puerta y dice que la invitaste en un sueño.", "Atrevida|Impulsiva|Elfa"],
   ["Un multimillonario te entrega un sobre sellado y te dice que lo abras después de medianoche.", "Elegante|Multimillonario|Misterio"]
  ],
  "pt-BR":[
   ["Sua nova vizinha bate à porta pra resolver a briga de ontem.", "Ousada|Brincalhona|Vizinha"],
   ["Ela te convence a ir à festa e aparece lá só pra roubar a cena.", "Teimosa|Competitiva|Amiga de infância"],
   ["Sua nova chefe é a mulher com quem você discutiu ontem à noite, e ela lembra de cada palavra.", "Firme|Exigente|Trabalho"],
   ["Sua colega de apê gótica impõe três regras, e você já quebrou duas.", "Gótica|Mandona|Colega de apê"],
   ["A jogadora que sempre ganha de você online agora divide o apê com você e quer revanche.", "Gamer|Sarcástica|Colega de apê"],
   ["Ela chega com um mapa e um desafio: escolha uma estrada e descubra onde vai dar.", "Rebelde|Destemida|Aventura"],
   ["A comissária de bordo sabe seu nome, mesmo sem você ter contado.", "Confiante|Reservada|Comissária"],
   ["Sua parceira de missão recebe novas ordens com o seu nome nelas.", "Rebelde|Misteriosa|Ficção científica"],
   ["Ela promete se comportar bem justo quando os seus planos pra noite vão por água abaixo.", "Travessa|Imprevisível|Demônio"],
   ["Sua nova colega de apê pede pra você ficar lá fora e depois pergunta se já desfez as malas.", "Sarcástica|Teimosa|Loba"],
   ["Sua rival deixa você escolher o desafio e sorri antes mesmo de ouvir a resposta.", "Confiante|Competitiva|Rivalidade"],
   ["Sua chefe te deixa comandar a reunião e faz justo a pergunta que você queria evitar.", "Esperta|Firme|Trabalho"],
   ["A guardiã de um pacto antigo mostra uma página com a data de amanhã e seu nome.", "Misteriosa|Fantasia|Pacto secreto"],
   ["Uma desconhecida abre sua porta e diz que você a convidou em um sonho.", "Ousada|Impulsiva|Elfa"],
   ["Um bilionário entrega um envelope lacrado e diz pra você abrir só depois da meia-noite.", "Elegante|Bilionário|Mistério"]
  ],
  "tr":[
   ["Yeni komşun dünkü tartışmayı tatlıya bağlamak için kapına geliyor.", "Cesur|Şakacı|Komşu"],
   ["Seni partiye gitmeye ikna ediyor, sonra da çıkagelip bütün ilgiyi üstüne çekiyor.", "İnatçı|Rekabetçi|Çocukluk arkadaşı"],
   ["Yeni patronun dün gece tartıştığın kadın ve söylediğin her kelimeyi hatırlıyor.", "Otoriter|Titiz|İş hayatı"],
   ["Gotik ev arkadaşın üç kural koyuyor, sen daha şimdiden ikisini çiğnedin.", "Gotik|Buyurgan|Ev arkadaşı"],
   ["İnternette seni hep yenen oyuncu yeni ev arkadaşın çıktı, bir de rövanş istiyor.", "Oyuncu|Alaycı|Ev arkadaşı"],
   ["Elinde haritayla geliyor ve meydan okuyor: Bir yol seç, bakalım nereye çıkacak.", "Asi|Korkusuz|Macera"],
   ["Kabin görevlisi adını biliyor, oysa sen ona hiç söylemedin.", "Özgüvenli|Ketum|Kabin görevlisi"],
   ["Görev ortağına yeni bir talimat geliyor ve üzerinde senin adın yazıyor.", "Asi|Gizemli|Bilimkurgu"],
   ["Uslu duracağına söz verdiği anda bütün akşam planların altüst oluyor.", "Yaramaz|Öngörülemez|İblis"],
   ["Yeni ev arkadaşın içeri girme diyor, sonra da valizini niye hâlâ açmadığını soruyor.", "Alaycı|İnatçı|Kurt"],
   ["Rakibin nasıl yarışacağınızı sana bırakıyor ve daha cevabını duymadan gülümsüyor.", "Özgüvenli|Rekabetçi|Rekabet"],
   ["Patronun toplantıyı sana bırakıyor, sonra da sormamasını umduğun o soruyu soruyor.", "Zeki|Otoriter|İş hayatı"],
   ["Eski bir anlaşmanın koruyucusu, sana yarının tarihiyle adının yazılı olduğu bir sayfa gösteriyor.", "Gizemli|Fantastik|Gizli anlaşma"],
   ["Tanımadığın biri kapını açıp onu rüyanda davet ettiğini söylüyor.", "Cesur|Fevri|Elf"],
   ["Bir milyarder sana mühürlü bir zarf verip gece yarısından sonra açmanı söylüyor.", "Zarif|Milyarder|Gizem"]
  ],
  "it":[
   ["La tua nuova vicina suona alla porta per chiarire la discussione di ieri.", "Audace|Scherzosa|Vicina"],
   ["Ti convince ad andare alla festa, poi arriva e ti ruba la scena.", "Testarda|Competitiva|Amica d’infanzia"],
   ["La tua nuova capa è la donna con cui hai litigato ieri sera, e ricorda ogni parola.", "Decisa|Severa|Lavoro"],
   ["La tua coinquilina goth detta tre regole, e tu ne hai già infrante due.", "Goth|Autoritaria|Coinquilina"],
   ["La giocatrice che ti batte sempre online è la tua nuova coinquilina e vuole la rivincita.", "Giocatrice|Sarcastica|Coinquilina"],
   ["Si presenta con una mappa e una sfida: scegli una strada e scopri dove porta.", "Ribelle|Impavida|Avventura"],
   ["L’assistente di volo sa come ti chiami, anche se non gliel’hai mai detto.", "Sicura di sé|Riservata|Assistente di volo"],
   ["La tua compagna di missione riceve nuovi ordini con il tuo nome sopra.", "Ribelle|Misteriosa|Fantascienza"],
   ["Promette di fare la brava proprio mentre tutti i tuoi piani per la serata saltano.", "Birichina|Imprevedibile|Demone"],
   ["La tua nuova coinquilina ti dice di stare fuori, poi ti chiede perché non hai ancora disfatto le valigie.", "Sarcastica|Testarda|Lupa"],
   ["La tua rivale ti lascia scegliere la sfida e sorride prima ancora di sentire la risposta.", "Sicura di sé|Competitiva|Rivalità"],
   ["La tua capa ti lascia condurre la riunione, poi fa proprio la domanda che volevi evitare.", "Astuta|Decisa|Lavoro"],
   ["La custode di un antico patto ti mostra una pagina con la data di domani e il tuo nome.", "Misteriosa|Fantasy|Patto segreto"],
   ["Una sconosciuta apre la tua porta e dice che l’hai invitata in sogno.", "Audace|Impulsiva|Elfa"],
   ["Un miliardario ti porge una busta sigillata e ti dice di aprirla dopo mezzanotte.", "Elegante|Miliardario|Mistero"]
  ],
  "zh-TW":[
   ["新搬來的鄰居按了門鈴，說昨天那場爭論還沒談完。", "大膽|愛開玩笑|鄰居"],
   ["她說服你去參加派對，結果自己一出場就搶盡風頭。", "倔強|好勝|青梅竹馬"],
   ["新上司竟然是昨晚跟你吵架的那位，而且你說的每句話她都記得。", "強勢|嚴格|職場"],
   ["哥德風室友訂了三條規矩，而你已經破了兩條。", "哥德風|愛發號施令|室友"],
   ["線上遊戲裡老是打贏你的人竟然成了你的新室友，還找你再比一場。", "遊戲玩家|毒舌|室友"],
   ["她拿著地圖出現，說隨便挑一條路，看看會走到哪裡。", "叛逆|無所畏懼|冒險"],
   ["你從沒自我介紹，空服員卻叫得出你的名字。", "自信|守口如瓶|空服員"],
   ["你的任務搭檔收到一份新指令，上面竟然寫著你的名字。", "不服管|神祕|科幻"],
   ["她才說自己會乖乖的，你安排好的行程就全亂了。", "愛惡作劇|難以預測|惡魔"],
   ["新室友嘴上叫你別進來，轉頭卻問你怎麼還沒拆行李。", "毒舌|嘴硬|狼族"],
   ["對手讓你決定比什麼，還沒聽見答案就已經笑了。", "自信|好勝|對手"],
   ["上司讓你主持會議，卻偏偏問了你最不想回答的那題。", "機靈|強勢|職場"],
   ["古老契約的守護者翻開一頁，上面寫著明天的日期和你的名字。", "神祕|奇幻|祕密契約"],
   ["陌生人推開你的門，還說是你在夢裡邀她來的。", "大膽|衝動|精靈"],
   ["身價不菲的他遞給你一個密封信封，說午夜過後才能打開。", "優雅|億萬富豪|謎團"]
  ],
  "ja":[
   ["昨日の言い合いに決着をつけようと、引っ越してきたばかりの隣人が訪ねてくる。", "大胆|いたずら好き|隣人"],
   ["パーティーに行こうと誘ってきた幼なじみが、来るなり話題をさらっていく。", "頑固|負けず嫌い|幼なじみ"],
   ["新しい上司は昨夜あなたと言い合った相手で、しかも一言一句覚えている。", "強気|厳しい|職場"],
   ["ゴス系のルームメイトが決めた三つのルールを、あなたはもう二つ破っている。", "ゴス系|仕切り屋|ルームシェア"],
   ["オンライン対戦でいつも負ける相手が新しいルームメイトになり、さっそく再戦を申し込んでくる。", "ゲーマー|皮肉屋|ルームシェア"],
   ["地図を手に現れた彼女は、どの道でもいいから行けるところまで行こうと誘う。", "反骨心|怖いもの知らず|冒険"],
   ["名乗った覚えがないのに、客室乗務員があなたを名前で呼ぶ。", "自信家|口が堅い|客室乗務員"],
   ["任務の相棒に届いた新たな指令書には、あなたの名前が書いてある。", "反骨心|謎めいた|SF"],
   ["彼女がおとなしくすると約束した途端、予定していた夜の計画が全部崩れていく。", "いたずら好き|予測不能|悪魔"],
   ["入ってくるなと言った新しいルームメイトが、まだ荷ほどきしていない理由を聞いてくる。", "皮肉屋|頑固|オオカミ"],
   ["勝負の内容を任せると言ったライバルが、答える前から笑っている。", "自信家|負けず嫌い|ライバル"],
   ["会議の進行を任せてくれた上司が、よりによって一番避けたかった質問をしてくる。", "頭が切れる|強気|職場"],
   ["古い契約を守る彼女が見せたページには、明日の日付とあなたの名前がある。", "謎めいた|ファンタジー|秘密の契約"],
   ["ドアを開けた見知らぬ相手は、夢の中であなたに招かれたと言う。", "大胆|直感で行動|エルフ"],
   ["大富豪が封のされた手紙を渡し、真夜中を過ぎてから開けるように言う。", "上品|大富豪|ミステリー"]
  ],
  "ko":[
   ["새로 이사 온 옆집 사람이 어제 다툰 일을 정리하자며 찾아온다.", "대담함|장난기|이웃"],
   ["파티에 가자고 설득한 소꿉친구가 나타나자마자 시선을 싹 가져간다.", "고집|승부욕|소꿉친구"],
   ["어젯밤에 말다툼한 사람이 새 상사인데, 내가 한 말을 하나도 안 잊었다.", "카리스마|엄격함|직장"],
   ["고스 스타일 룸메이트가 정한 규칙 세 가지 중 벌써 두 가지를 어겼다.", "고스 스타일|주도적|룸메이트"],
   ["온라인에서 번번이 나를 이기던 사람이 새 룸메이트라며 한 판 더 하자고 한다.", "게이머|독설|룸메이트"],
   ["지도를 들고 나타난 그녀가 아무 길이나 골라 어디까지 가는지 보자고 한다.", "반항기|대담함|모험"],
   ["이름을 알려준 적도 없는데 승무원이 내 이름을 부른다.", "자신감|과묵함|승무원"],
   ["임무를 함께하는 동료에게 새 지령이 왔는데, 거기에 내 이름이 적혀 있다.", "반항기|미스터리|공상 과학"],
   ["얌전히 있겠다는 말이 끝나기 무섭게 밤에 잡아 둔 일정이 전부 틀어진다.", "장난기|예측 불가|악마"],
   ["들어오지 말라던 새 룸메이트가 왜 아직 짐을 안 풀었냐고 묻는다.", "독설|고집|늑대"],
   ["종목을 고르라고 한 라이벌이 내 대답을 듣기도 전에 웃는다.", "자신감|승부욕|라이벌"],
   ["회의 진행을 맡긴 상사가 하필이면 내가 피해 가고 싶었던 질문을 꺼낸다.", "영리함|카리스마|직장"],
   ["오래된 계약의 수호자가 펼친 페이지에는 내일 날짜와 내 이름이 적혀 있다.", "미스터리|판타지|비밀 계약"],
   ["낯선 사람이 문을 열고 내가 꿈에서 초대했다고 말한다.", "대담함|충동적|엘프"],
   ["억만장자가 봉인된 봉투를 건네며 자정이 지나면 열어 보라고 한다.", "우아함|억만장자|미스터리"]
  ],
 };
 function row(key,lang){return Object.hasOwn(indexes,key)?data[lang]?.[indexes[key]]:undefined;}
 function oldFemale(key){return Object.hasOwn(legacyFemale,key)?legacyFemale[key]:[];}
 return {row,oldFemale};
})();

;
// home-locales-v037.js
'use strict';
const HomeLocale=(()=>{
 const languages=[['en','英语（美国）'],['de','德语'],['fr','法语'],['es','西班牙语'],['pt-BR','葡萄牙语（巴西）'],['tr','土耳其语'],['it','意大利语'],['zh-TW','繁体中文（台湾）'],['ja','日语'],['ko','韩语']];
 const names=['Adrian','Theo','Damon','Lucien','Cassian','Noah','Rowan','Ethan'];
 const data={
 en:{ui:['Subscriptions','Explore','Search characters','For You','Reunited','Love After Marriage','Workplace'],cards:[
 ['Your longtime rival is now your partner on a major project.','Confident|Competitive|Enemies to Lovers'],
 ['Your brother’s best friend confessed—and thinks you didn’t hear.','Handsome|Reserved|Brother’s Best Friend'],
 ['Your fake boyfriend just asked to make it real.','Elegant|Billionaire|Fake Dating'],
 ['The vampire prince recognized you as his long-lost first love.','Mysterious|Vampire|Reunited'],
 ['You entered your favorite novel—and the villain hears your thoughts.','Intelligent|Villain|Fantasy'],
 ['Your ex lost his memory—and thinks you’re still together.','Gentle|Loyal|Second Chance'],
 ['Your arranged husband has been secretly writing you love letters.','Prince|Romantic|Arranged Marriage'],
 ['Your best friend described your ideal date—and it’s clearly himself.','Cheerful|Caring|Friends to Lovers']]},
 de:{ui:['Abonnements','Entdecken','Charaktere suchen','Für dich','Wiedersehen','Liebe nach der Ehe','Arbeitswelt'],cards:[
 ['Ausgerechnet dein Erzrivale wird dein neuer Projektpartner.','Selbstbewusst|Ehrgeizig|Von Feinden zu Liebenden'],
 ['Der beste Freund deines Bruders gesteht dir unbemerkt seine Liebe.','Attraktiv|Zurückhaltend|Bruders bester Freund'],
 ['Dein Fake-Freund will plötzlich eine echte Beziehung.','Elegant|Milliardär|Fake-Beziehung'],
 ['Der Vampirprinz erkennt in dir seine verlorene erste Liebe.','Geheimnisvoll|Vampir|Wiedersehen'],
 ['Du landest in deinem Lieblingsroman – und der Bösewicht liest deine Gedanken.','Intelligent|Bösewicht|Fantasy'],
 ['Dein Ex hat sein Gedächtnis verloren und hält euch noch für ein Paar.','Sanft|Treu|Zweite Chance'],
 ['Dein Ehemann aus der arrangierten Ehe schreibt dir heimlich Liebesbriefe.','Prinz|Romantisch|Arrangierte Ehe'],
 ['Dein bester Freund beschreibt deinen Traummann – und meint sich selbst.','Fröhlich|Fürsorglich|Von Freunden zu Liebenden']]},
 fr:{ui:['Abonnements','Explorer','Rechercher un personnage','Pour toi','Retrouvailles','L’amour après le mariage','Au travail'],cards:[
 ['Ton rival de toujours devient ton partenaire sur un grand projet.','Confiant|Compétitif|Ennemis puis amants'],
 ['Le meilleur ami de ton frère se déclare sans savoir que tu l’entends.','Beau|Réservé|Ami de ton frère'],
 ['Ton faux petit ami veut que votre couple devienne réel.','Élégant|Milliardaire|Faux couple'],
 ['Le prince vampire reconnaît en toi son premier amour disparu.','Mystérieux|Vampire|Retrouvailles'],
 ['Tu entres dans ton roman préféré, et le méchant lit tes pensées.','Intelligent|Méchant|Fantasy'],
 ['Ton ex a perdu la mémoire et vous croit toujours ensemble.','Doux|Fidèle|Seconde chance'],
 ['Ton mari de convenance t’écrit des lettres d’amour en secret.','Prince|Romantique|Mariage arrangé'],
 ['Ton meilleur ami décrit ton homme idéal… et fait son propre portrait.','Joyeux|Attentionné|Amis puis amants']]},
 es:{ui:['Suscripciones','Explorar','Buscar personajes','Para ti','Reencuentros','Amor tras la boda','En el trabajo'],cards:[
 ['Tu rival de siempre ahora es tu compañero de proyecto.','Seguro de sí|Competitivo|De enemigos a amantes'],
 ['El mejor amigo de tu hermano se declara sin saber que lo oíste.','Guapo|Reservado|Amigo de tu hermano'],
 ['Tu novio de mentira quiere que lo vuestro sea real.','Elegante|Multimillonario|Noviazgo falso'],
 ['El príncipe vampiro te reconoce como su primer amor perdido.','Misterioso|Vampiro|Reencuentro'],
 ['Entras en tu novela favorita y el villano puede leer tu mente.','Inteligente|Villano|Fantasía'],
 ['Tu ex pierde la memoria y cree que seguís juntos.','Dulce|Leal|Segunda oportunidad'],
 ['Tu marido por un matrimonio pactado te escribe cartas de amor en secreto.','Príncipe|Romántico|Matrimonio concertado'],
 ['Tu mejor amigo describe a tu chico ideal… y se describe a sí mismo.','Alegre|Atento|De amigos a pareja']]},
 'pt-BR':{ui:['Assinaturas','Explorar','Buscar personagens','Para você','Reencontros','Amor após o casamento','No trabalho'],cards:[
 ['Seu rival de sempre agora é seu parceiro de projeto.','Confiante|Competitivo|De rivais a amantes'],
 ['O melhor amigo do seu irmão se declara sem saber que você ouviu.','Bonito|Reservado|Amigo do seu irmão'],
 ['Seu namorado de mentira quer um namoro de verdade.','Elegante|Bilionário|Namoro de mentira'],
 ['O príncipe vampiro reconhece em você seu primeiro amor perdido.','Misterioso|Vampiro|Reencontro'],
 ['Você entra no seu livro favorito, e o vilão lê seus pensamentos.','Inteligente|Vilão|Fantasia'],
 ['Seu ex perdeu a memória e acha que vocês ainda namoram.','Gentil|Leal|Segunda chance'],
 ['Seu marido de um casamento arranjado escreve cartas de amor em segredo.','Príncipe|Romântico|Casamento arranjado'],
 ['Seu melhor amigo descreve seu par ideal… e acaba descrevendo a si mesmo.','Alegre|Atencioso|De amigos a namorados']]},
 tr:{ui:['Abonelikler','Keşfet','Karakter ara','Sana özel','Yeniden buluşma','Evlilikten sonra aşk','İş hayatı'],cards:[
 ['Ezeli rakibin şimdi en önemli projende ortağın.','Özgüvenli|Rekabetçi|Düşmanlıktan aşka'],
 ['Ağabeyinin en yakın arkadaşı aşkını itiraf etti, duymadığını sanıyor.','Yakışıklı|İçe dönük|Ağabeyinin arkadaşı'],
 ['Sahte sevgilin artık gerçek bir ilişki istiyor.','Zarif|Milyarder|Sahte ilişki'],
 ['Vampir prens, kayıp ilk aşkının sen olduğunu fark ediyor.','Gizemli|Vampir|Yeniden buluşma'],
 ['En sevdiğin romanın içindesin ve kötü karakter düşüncelerini duyuyor.','Zeki|Kötü karakter|Fantastik'],
 ['Eski sevgilin hafızasını kaybetti ve hâlâ birlikte olduğunuzu sanıyor.','Nazik|Sadık|İkinci şans'],
 ['Görücü usulü evlendiğin prens sana gizlice aşk mektupları yazıyor.','Prens|Romantik|Görücü usulü evlilik'],
 ['En yakın arkadaşın ideal sevgilini anlatırken kendini tarif ediyor.','Neşeli|Düşünceli|Arkadaşlıktan aşka']]},
 it:{ui:['Abbonamenti','Esplora','Cerca personaggi','Per te','Ritrovarsi','Amore dopo le nozze','Al lavoro'],cards:[
 ['Il tuo rivale di sempre è ora il tuo compagno di progetto.','Sicuro di sé|Competitivo|Da nemici a innamorati'],
 ['Il migliore amico di tuo fratello si dichiara, convinto che tu non senta.','Bello|Riservato|Amico di tuo fratello'],
 ['Il tuo finto fidanzato vuole una storia vera.','Elegante|Miliardario|Fidanzamento finto'],
 ['Il principe vampiro riconosce in te il suo primo amore perduto.','Misterioso|Vampiro|Ricongiungimento'],
 ['Entri nel tuo romanzo preferito e il cattivo ti legge nel pensiero.','Intelligente|Cattivo|Fantasy'],
 ['Il tuo ex ha perso la memoria e crede che stiate ancora insieme.','Dolce|Fedele|Seconda possibilità'],
 ['Tuo marito per un matrimonio combinato ti scrive lettere d’amore in segreto.','Principe|Romantico|Matrimonio combinato'],
 ['Il tuo migliore amico descrive il tuo ragazzo ideale… ed è proprio lui.','Allegro|Premuroso|Da amici a innamorati']]},
 'zh-TW':{ui:['訂閱','探索','搜尋角色','為你推薦','久別重逢','先婚後愛','職場'],cards:[
 ['多年的死對頭，竟成了你的專案搭檔。','自信|好勝|從死對頭到戀人'],
 ['哥哥的好友不小心告白，還以為你沒聽見。','帥氣|內斂|哥哥的好友'],
 ['你的假男友，突然想把這段關係變成真的。','優雅|億萬富豪|假扮情侶'],
 ['吸血鬼王子認出你，就是他失散多年的初戀。','神祕|吸血鬼|久別重逢'],
 ['穿進最愛的小說後，反派竟聽得見你的心聲。','聰明|反派|奇幻'],
 ['前任失憶了，還以為你們沒分手。','溫柔|專情|破鏡重圓'],
 ['和你聯姻的王子，一直偷偷寫情書給你。','王子|浪漫|先婚後愛'],
 ['好友幫你分析理想型，說的卻全是他自己。','開朗|貼心|從朋友到戀人']]},
 ja:{ui:['購読','見つける','キャラクターを検索','おすすめ','再会','結婚から始まる恋','職場'],cards:[
 ['長年のライバルと、大事なプロジェクトで組むことに。','自信家|負けず嫌い|犬猿の仲から恋へ'],
 ['兄の親友の告白、聞こえていないと思われてる。','イケメン|控えめ|兄の親友'],
 ['偽の恋人に「本当に付き合わない？」と言われた。','上品|大富豪|偽装恋人'],
 ['吸血鬼の王子は、あなたが生き別れた初恋の人だと気づいた。','ミステリアス|吸血鬼|再会'],
 ['大好きな小説に入ったら、悪役に心の声が筒抜け。','頭脳明晰|悪役|ファンタジー'],
 ['記憶を失った元カレは、まだ恋人同士だと思っている。','優しい|一途|復縁'],
 ['政略結婚した王子が、匿名で恋文を送っていた。','王子|ロマンチスト|政略結婚'],
 ['親友が語るあなたの理想の彼氏、どう聞いても自分のこと。','明るい|思いやり|友達から恋人へ']]},
 ko:{ui:['구독','둘러보기','캐릭터 검색','추천','재회','선결혼 후연애','직장'],cards:[
 ['오랜 앙숙과 중요한 프로젝트를 함께 맡게 됐다.','자신감|승부욕|혐관 로맨스'],
 ['오빠 친구가 고백해 놓고, 내가 못 들은 줄 안다.','잘생김|과묵함|오빠 친구'],
 ['가짜 남자친구가 진짜로 사귀자고 한다.','우아함|억만장자|가짜 연애'],
 ['뱀파이어 왕자는 내가 오래전 헤어진 첫사랑임을 알아봤다.','신비로움|뱀파이어|재회'],
 ['최애 소설에 들어왔는데, 악역에게 속마음이 들린다.','똑똑함|악역|판타지'],
 ['기억을 잃은 전 남친은 우리가 아직 사귀는 줄 안다.','다정함|일편단심|재회 로맨스'],
 ['정략결혼한 왕자가 몰래 내게 연애편지를 쓰고 있었다.','왕자|로맨틱|정략결혼'],
 ['남사친이 말하는 내 이상형, 아무리 들어도 자기 얘기다.','밝음|세심함|친구에서 연인으로']]}
 };
 const keys=['subscriptions','explore','search','forYou','reunited','marriage','workplace'];
 const valid=locale=>Object.hasOwn(data,locale)?locale:'en';
 const rivalTags={en:'Rivals',de:'Rivalität',fr:'Rivalité',es:'Rivalidad','pt-BR':'Rivalidade',tr:'Rekabet',it:'Rivalità','zh-TW':'對手',ja:'ライバル',ko:'라이벌'};
 function ui(project){const lang=valid(project.homeLocale);return {...Object.fromEntries(keys.map((key,i)=>[key,data[lang].ui[i]])),...(project.homeUiOverrides?.[lang]||{})};}
 const maleKeys=names.map(name=>name.toLowerCase());
 function presetText(key,lang){
  const index=maleKeys.indexOf(key);
  const row=ExplorePresetCopy.row(key,lang);
  const value=row||(index>=0?data[lang].cards[index]:null);
  if(!value)return;
  return {description:value[0],tag:(key==='adrian'?value[1].split('|').slice(0,2).concat(rivalTags[lang]).join('|'):value[1]).split('|').join(' · ')};
 }
 function cardKey(card){
  if(card.presetKey)return card.presetKey;
  if(/^assets\/explore-[1-8]\.webp$/.test(card.image))return maleKeys[names.indexOf(card.name)];
 }
 function outdatedValue(key,lang,field,value){
  const column=field==='description'?0:1;
  if(ExplorePresetCopy.oldFemale(key).some(row=>row[column]===value))return true;
  const index=maleKeys.indexOf(key);
  const old=index>=0?data[lang].cards[index][column]:null;
  return (old!=null&&(field==='tag'?old.split('|').join(' · '):old)===value)
    || (key==='damon'&&field==='description'&&value==='Your fake boyfriend just asked to make it real.');
 }
 function refresh(project){
  const lang=valid(project.homeLocale);
   for(const [locale,values] of Object.entries(project.homeUiOverrides||{})){
   if(values?.search==='Slytherin Boys')values.search=data[valid(locale)].ui[2];
  }
  if(project.homeSearchText==='Slytherin Boys')project.homeSearchText=ui(project).search;
  for(const card of project.cards||[]){
   const key=cardKey(card);
   if(!key)continue;
   // Replace stale built-in text field by field, preserving edits in every locale.
   const update=(copy,locale)=>{
    const fallback=presetText(key,locale);
    if(!copy||!fallback)return;
    for(const field of ['description','tag']){
     if(outdatedValue(key,locale,field,copy[field]))copy[field]=fallback[field];
    }
   };
   update(card,lang);
   for(const [locale,copy] of Object.entries(card.localeText||{}))if(Object.hasOwn(data,locale))update(copy,locale);
  }
  return project;
 }
 function switchTo(project,requested){
  refresh(project);
  const previous=valid(project.homeLocale),next=valid(requested);if(previous===next)return;
  project.homeUiOverrides??={};project.homeUiOverrides[previous]={...ui(project),search:project.homeSearchText??ui(project).search};
  for(const card of project.cards){
   const key=cardKey(card);
   if(key)card.presetKey=key;
   card.localeText??={};card.localeText[previous]={description:card.description,tag:card.tag};
   const target=card.localeText[next]||presetText(key,next)||card;
   card.description=target.description;card.tag=target.tag;
  }
  project.homeLocale=next;project.homeSearchText=ui(project).search;
 }
 function setUi(project,key,value){if(!keys.includes(key))return;const locale=valid(project.homeLocale);project.homeUiOverrides??={};project.homeUiOverrides[locale]??={};project.homeUiOverrides[locale][key]=String(value);}
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function selector(project){return `<section class="home-language"><label for="homeLocale">录屏语言</label><select id="homeLocale" data-key="homeLocale">${languages.map(([value,label])=>`<option value="${value}" ${valid(project.homeLocale)===value?'selected':''}>${label}</option>`).join('')}</select><p class="subtle">同步切换录屏界面与内置卡片文案；自定义卡片保留原文，可分别编辑各语言版本。</p></section>`;}
 function editor(project){const current=ui(project),labels={subscriptions:'顶部左侧',explore:'顶部右侧',forYou:'分类：推荐',reunited:'分类：重逢',marriage:'分类：婚后恋爱',workplace:'分类：职场'};return `<details><summary>界面文案（可编辑）</summary><p class="subtle">可编辑当前语言的录屏界面文案。</p>${Object.entries(labels).map(([key,label])=>`<label>${label}<input data-home-ui="${key}" value="${esc(current[key])}"></label>`).join('')}</details>`;}
 function fontFamily(locale){return ({'zh-TW':'"PingFang TC","Microsoft JhengHei","Noto Sans CJK TC",','ja':'"Hiragino Sans","Yu Gothic","Noto Sans CJK JP",','ko':'"Apple SD Gothic Neo","Malgun Gothic","Noto Sans CJK KR",'}[valid(locale)]||'')+'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif';}
 function text(c,s,x,y,size=34,color='#eee',weight='400'){c.font=`${weight} ${size}px ${fontFamily(state.homeLocale)}`;c.fillStyle=color;c.fillText(s,x,y);}
 function fit(c,s,max,size,weight='400'){c.font=`${weight} ${size}px ${fontFamily(state.homeLocale)}`;const label=String(s??'').replace(/\s+/g,' ').trim();if(c.measureText(label).width<=max)return label;let result='';for(const part of Array.from(label)){if(c.measureText(result+part+'…').width>max)break;result+=part;}return result.trimEnd()+'…';}
 function wrap(c,s,max,size){c.font=`${size}px ${fontFamily(state.homeLocale)}`;const result=[];for(const part of String(s??'').split('\n')){const tokens=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(valid(state.homeLocale),{granularity:'word'}).segment(part),s=>s.segment):Array.from(part);let line='';for(const token of tokens){if(c.measureText(line+token).width<=max){line+=token;continue;}if(line){result.push(line.trimEnd());line='';}if(c.measureText(token).width<=max)line=token.trimStart();else for(const ch of Array.from(token)){if(c.measureText(line+ch).width>max){result.push(line);line='';}line+=ch;}}if(line||!part)result.push(line.trimEnd());}return result;}
 return {languages,valid,ui,presetText,refresh,switchTo,setUi,selector,editor,fontFamily,text,fit,wrap};
})();

;
// explore-feed-v037.js
'use strict';
const HomeExplore=(()=>{
 const rows=[['Adrian',6,'11.0M'],['Theo',1,'5.2M'],['Damon',2,'8.7M'],['Lucien',8,'3.6M'],['Cassian',4,'6.1M'],['Noah',3,'4.8M'],['Rowan',7,'2.9M'],['Ethan',5,'7.3M']];
 const playbackDefaults=Object.freeze({duration:6,homeScrollMode:'native'});
 const searchTravel=94;
 const swipeDistances=[0,.84,1.92,2.86,4];
 const cards=()=>rows.map(([name,image,interactions])=>({name,...HomeLocale.presetText(name.toLowerCase(),'en'),image:`assets/explore-${image}.webp`,interactions,presetKey:name.toLowerCase()}));
 function isLegacy(cards){return Array.isArray(cards)&&cards.length===7&&cards.every((card,i)=>card.name===['Rhys','Sebastian','Isaac','Nolan','Alex','James','Cash'][i]&&card.image===`assets/card${i}.jpg`&&card.description===['Your next chapter starts here.','A familiar face. An unexpected story.'][i%2]&&card.tag===(i%2?'Romance':'For you'));}
 function tags(card){return String(card.tag||'').split(/[·,，\n]/u).map(t=>t.trim()).filter(Boolean).slice(0,12);}
 function measure(c,card){
  const wrap=HomeLocale.wrap,fitChatLabel=HomeLocale.fit;
  const full=wrap(c,card.description||'',438,36);
  const description=full.slice(0,4);
  if(full.length>4)description[3]=fitChatLabel(c,description[3]+'…',438,36);
  const pills=[];let x=0,y=0;
  for(const label of tags(card)){const value=fitChatLabel(c,label,410,30);c.font=`30px ${HomeLocale.fontFamily(state.homeLocale)}`;const w=Math.min(438,c.measureText(value).width+30);if(x&&x+w>438){x=0;y+=58;}pills.push({label:value,x,y,w});x+=w+12;}
  // Fixed 3:4 display window; source aspect and saved legacy heights never change layout.
  const imageHeight=515*4/3;
  return {description,pills,imageHeight,h:imageHeight+90+description.length*47+(pills.length?y+70:0)+20};
 }
 // Text widths are stable until the card copy or output language changes.
 const metricsCache=new WeakMap();
 function cardMetrics(c,card){
  const previous=metricsCache.get(card),locale=state.homeLocale;
  if(previous&&previous.locale===locale&&previous.description===card.description&&previous.tag===card.tag)
   return previous.metrics;
  const metrics=measure(c,card);
  metricsCache.set(card,{locale,description:card.description,tag:card.tag,metrics});
  return metrics;
 }
 // Previous projects used "ease-in" as the default. They now use the native rhythm.
 const scrollMode=mode=>mode==='linear'||mode==='accelerating'?mode:'native';
 const clampUnit=value=>Math.max(0,Math.min(1,value));
 function swipeProgress(u){
  if(u<=.3)return .5*(u/.3)**2;
  // Match the speed at release and let the remaining distance ease to a stop.
  return 1-.5*((1-u)/.7)**(14/3);
 }
 function accumulatedSwipes(count){
  return Math.floor(count/4)*4+swipeDistances[count%4];
 }
 function progress(t,duration,mode,screenLengths=1){
  const length=Math.max(1,Number(duration)||playbackDefaults.duration),head=Math.min(.35,length*.08),tail=Math.min(.35,length*.08);
  const available=length-head-tail;
  const u=clampUnit((t-head)/available);
  if(u===0||u===1)return u;
  if(mode==='linear')return u;
  if(mode==='accelerating')return .15*u+.85*u*u;

  const count=Math.min(Math.max(1,Math.round(screenLengths/.32)),Math.max(1,Math.round(available/1.65)));
  const current=Math.min(count-1,Math.floor(u*count));
  const slot=available/count;
  const elapsed=(u*count-current)*slot;
  const swipe=swipeProgress(clampUnit(elapsed/Math.min(1.65,slot*.94)));
  const start=accumulatedSwipes(current);
  const distance=accumulatedSwipes(current+1)-start;
  return (start+distance*swipe)/accumulatedSwipes(count);
 }
 function layout(c,top,bottom,t,previewScroll){
  const heights=[top,top];
  const cards=state.cards.map((card,i)=>{const col=i%2,m=cardMetrics(c,card),a={...m,card,index:i,x:16+col*533,y:heights[col]};heights[col]+=m.h+18;return a;});
  const overflow=Math.max(0,Math.max(...heights)-18-bottom);
  const screenLengths=overflow/Math.max(1,bottom-top);
  const shift=Number.isFinite(previewScroll)?Math.max(0,Math.min(overflow,previewScroll)):overflow*progress(Math.max(0,t),state.duration,scrollMode(state.homeScrollMode),screenLengths);
  return {cards,shift,overflow};
 }

 function search(c,x,y){c.save();c.strokeStyle='#eee';c.lineWidth=4.5;c.beginPath();c.arc(x,y,17,0,Math.PI*2);c.moveTo(x+13,y+13);c.lineTo(x+28,y+28);c.stroke();c.restore();}
 function bottomIcon(c,kind,x,y,color){c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=4;c.lineCap='round';c.lineJoin='round';c.beginPath();if(kind==='chat'){c.roundRect(-23,-21,46,42,16);c.moveTo(-14,19);c.lineTo(-23,28);c.lineTo(-21,9);c.stroke();c.beginPath();c.moveTo(-7,-7);c.lineTo(-7,6);c.moveTo(7,-7);c.lineTo(7,6);c.stroke();rr(c,21,-29,14,14,7,'#ee303d');}else if(kind==='add'){c.arc(0,0,34,0,Math.PI*2);c.fill();c.strokeStyle='#121212';c.beginPath();c.moveTo(-13,0);c.lineTo(13,0);c.moveTo(0,-13);c.lineTo(0,13);c.stroke();}else if(kind==='compass'){c.arc(0,0,25,0,Math.PI*2);c.moveTo(-10,12);c.lineTo(-1,-8);c.lineTo(13,-13);c.lineTo(5,7);c.closePath();c.stroke();}else if(kind==='profile'){c.arc(0,-13,12,0,Math.PI*2);c.moveTo(-22,25);c.bezierCurveTo(-22,0,22,0,22,25);c.stroke();}else{uiIcon(c,'poly',-27,-27,54,color);}c.restore();}
 function draw(c,t,o,hit){
  const text=HomeLocale.text,fitChatLabel=HomeLocale.fit,labels=HomeLocale.ui(state);
  const expanded=state.homeSearchMode==='expanded',startTop=o.nav?(expanded?400:306):24,bottom=o.input?1784:1898;
  const {cards,shift}=layout(c,startTop,bottom,t,o.previewScroll);
  const collapse=o.nav&&expanded&&scrollMode(state.homeScrollMode)==='native'?Math.min(searchTravel,shift):0;
  const top=startTop-collapse;
  c.save();c.beginPath();c.rect(0,top,1080,bottom-top);c.clip();
  if(o.bubbles)for(const a of cards){const y=a.y-shift,w=515;if(y+a.h<top||y>bottom)continue;const vTop=Math.max(y,top),vBottom=Math.min(y+a.h,bottom);hit?.({card:a.index,x:a.x,y:vTop,w,h:vBottom-vTop});
   c.save();c.beginPath();c.roundRect(a.x,y,w,a.h,18);c.clip();rr(c,a.x,y,w,a.h,0,'#1b1b1c');pic(c,a.card.image,a.x,y,w,a.imageHeight,0,a.card.crop);
   const shade=c.createLinearGradient(0,y+a.imageHeight-150,0,y+a.imageHeight);shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(0,0,0,.68)');c.fillStyle=shade;c.fillRect(a.x,y+a.imageHeight-150,w,150);
   uiIcon(c,'bubble',a.x+30,y+a.imageHeight-58,25,'#fff');text(c,fitChatLabel(c,a.card.interactions||'0',170,30),a.x+69,y+a.imageHeight-34,30,'#fff');
   const body=y+a.imageHeight;text(c,fitChatLabel(c,a.card.name,390,42,'500'),a.x+25,body+53,42,'#fff','500');uiIcon(c,'book',a.x+w-59,body+24,29,'#bbb');
   a.description.forEach((line,i)=>text(c,line,a.x+25,body+108+i*47,36,'#b5b5b8'));
   const tagsTop=body+130+a.description.length*47;
   for(const p of a.pills){rr(c,a.x+25+p.x,tagsTop+p.y-30,p.w,46,7,'#303032');text(c,p.label,a.x+40+p.x,tagsTop+p.y,30,'#bdbdc1');}
   c.restore();
  }c.restore();
  if(o.nav){rr(c,0,0,1080,top-16,0,/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011');status(c);text(c,fitChatLabel(c,labels.subscriptions,380,39),250,146,39,'#8c8c90');text(c,fitChatLabel(c,labels.explore,290,41,'600'),650,146,41,'#fff','600');rr(c,701,169,26,9,5,'#fff');
   if(expanded&&collapse<searchTravel){
    c.save();c.beginPath();c.rect(0,199,1080,94);c.clip();
    rr(c,22,205-collapse,1036,88,29,'#303032');search(c,68,245-collapse);
    text(c,fitChatLabel(c,state.homeSearchText||labels.search,895,35),110,262-collapse,35,'#99999e');c.restore();
   }
   if(!expanded||collapse>0){
    c.save();c.globalAlpha=expanded?clampUnit(collapse/36):1;search(c,1010,131);c.restore();
   }
   const tabY=expanded?365-collapse:271;let x=32;for(const [i,label]of [labels.forYou,labels.reunited,labels.marriage,labels.workplace].entries()){text(c,label,x,tabY,34,i===0?'#fff':'#96969b',i===0?'600':'400');c.font=`34px ${HomeLocale.fontFamily(state.homeLocale)}`;x+=c.measureText(label).width+72;}
  }
  if(o.input){rr(c,0,1784,1080,136,0,'#0b0b0c');['poly','chat','add','compass','profile'].forEach((kind,i)=>bottomIcon(c,kind,108+i*216,1836,i===0||i===2?'#eee':'#77777c'));homebar(c);}
 }
 return {cards,isLegacy,draw,layout,progress,scrollMode,playbackDefaults};
})();

;
// inbox-list.js
'use strict';
const InboxList=(()=>{
 const previousSeed=[{"name": "Asher", "image": "assets/ryan-avatar.webp", "message": "I found a song you might like. Want to hear it?", "date": "12/07", "unread": true, "id": "inbox-1"}, {"name": "Max", "image": "assets/cole-avatar.webp", "message": "How did your presentation go today?", "date": "12/07", "unread": false, "id": "inbox-2"}, {"name": "Luca Torres Cavalli", "image": "assets/card6.jpg", "message": "The new gallery opens this weekend. Join me?", "date": "12/06", "unread": false, "id": "inbox-3"}, {"name": "Nikolai Smirnov", "image": "assets/victor-avatar.webp", "message": "Take your time. I'll save you a seat.", "date": "12/06", "unread": false, "id": "inbox-4"}, {"name": "Jace", "image": "assets/card2.jpg", "message": "You were right. That book was worth reading.", "date": "12/05", "unread": true, "id": "inbox-5"}, {"name": "Shane Myers", "image": "assets/adrian-avatar.webp", "message": "Up for a walk? The weather looks perfect.", "date": "12/05", "unread": true, "id": "inbox-6"}, {"name": "Aiden Blackthorne", "image": "assets/dextter-avatar.webp", "message": "Good luck today. You've got this.", "date": "12/04", "unread": true, "id": "inbox-7"}, {"name": "Adrian", "image": "assets/explore-6.webp", "message": "Made it home? Hope you had a lovely day.", "date": "12/04", "unread": false, "id": "inbox-8", "crop": {"zoom": 1, "x": 0, "y": 0.9}}];
 const seed=[
 {
  "name": "Asher",
  "image": "assets/inbox-portrait-01.jpg",
  "message": "I found a song you might like. Want to hear it?",
  "date": "12/07",
  "unread": true,
  "id": "inbox-1",
  "crop": {
   "zoom": 3.0303,
   "x": -0.3731,
   "y": 0.69
  }
 },
 {
  "name": "Max",
  "image": "assets/inbox-portrait-02.jpg",
  "message": "How did your presentation go today?",
  "date": "12/07",
  "unread": false,
  "id": "inbox-2",
  "crop": {
   "zoom": 1.6129,
   "x": 0.0526,
   "y": 0.7679
  }
 },
 {
  "name": "Luca Torres Cavalli",
  "image": "assets/inbox-portrait-03.webp",
  "message": "The new gallery opens this weekend. Join me?",
  "date": "12/06",
  "unread": false,
  "id": "inbox-3",
  "crop": {
   "zoom": 2.2222,
   "x": -0.1636,
   "y": 0.9859
  }
 },
 {
  "name": "Nikolai Smirnov",
  "image": "assets/inbox-portrait-04.webp",
  "message": "Take your time. I'll save you a seat.",
  "date": "12/06",
  "unread": false,
  "id": "inbox-4",
  "crop": {
   "zoom": 2.2727,
   "x": 0.1071,
   "y": 0.9877
  }
 },
 {
  "name": "Jace",
  "image": "assets/inbox-portrait-05.webp",
  "message": "You were right. That book was worth reading.",
  "date": "12/05",
  "unread": true,
  "id": "inbox-5",
  "crop": {
   "zoom": 1.5385,
   "x": -0.2857,
   "y": 0.9532
  }
 },
 {
  "name": "Shane Myers",
  "image": "assets/inbox-portrait-06.webp",
  "message": "Up for a walk? The weather looks perfect.",
  "date": "12/05",
  "unread": true,
  "id": "inbox-6",
  "crop": {
   "zoom": 2.1739,
   "x": 0.4185,
   "y": 0.9406
  }
 },
 {
  "name": "Aiden Blackthorne",
  "image": "assets/inbox-portrait-07.webp",
  "message": "Good luck today. You've got this.",
  "date": "12/04",
  "unread": true,
  "id": "inbox-7",
  "crop": {
   "zoom": 1.5385,
   "x": -0.6,
   "y": 0.3153
  }
 },
 {
  "name": "Adrian",
  "image": "assets/inbox-portrait-08.jpg",
  "message": "Made it home? Hope you had a lovely day.",
  "date": "12/04",
  "unread": false,
  "id": "inbox-8",
  "crop": {
   "zoom": 3.4483,
   "x": 0.1746,
   "y": 0.3911
  }
 },
 {
  "id": "inbox-9",
  "name": "Elliot",
  "message": "I saved that recipe you asked about.",
  "date": "12/03",
  "unread": true,
  "image": "assets/inbox-portrait-09.jpg",
  "crop": {
   "zoom": 1.25,
   "x": 0.0,
   "y": 0.7636
  }
 },
 {
  "id": "inbox-10",
  "name": "Cassian",
  "message": "The gallery stays open late on Friday.",
  "date": "12/03",
  "unread": false,
  "image": "assets/inbox-portrait-10.jpg",
  "crop": {
   "zoom": 1.3158,
   "x": 0.5833,
   "y": 0.8566
  }
 },
 {
  "id": "inbox-11",
  "name": "Rowan",
  "message": "I sent you the route for our walk.",
  "date": "12/03",
  "unread": false,
  "image": "assets/inbox-portrait-11.jpg",
  "crop": {
   "zoom": 2.2727,
   "x": 0.0714,
   "y": 0.7981
  }
 },
 {
  "id": "inbox-12",
  "name": "Theo",
  "message": "Your plant has a new leaf!",
  "date": "12/02",
  "unread": true,
  "image": "assets/inbox-portrait-12.webp",
  "crop": {
   "zoom": 2.0833,
   "x": -0.0385,
   "y": 0.759
  }
 },
 {
  "id": "inbox-13",
  "name": "Milo",
  "message": "Thanks for the book recommendation.",
  "date": "12/02",
  "unread": false,
  "image": "assets/inbox-portrait-13.webp",
  "crop": {
   "zoom": 1.3158,
   "x": -0.5417,
   "y": 0.8251
  }
 },
 {
  "id": "inbox-14",
  "name": "Felix",
  "message": "I found the photo from our trip.",
  "date": "12/02",
  "unread": false,
  "image": "assets/inbox-portrait-14.jpg",
  "crop": {
   "zoom": 2.7778,
   "x": 0.9687,
   "y": 0.2352
  }
 },
 {
  "id": "inbox-15",
  "name": "Soren",
  "message": "The bookstore has a new display this week.",
  "date": "12/01",
  "unread": true,
  "image": "assets/inbox-portrait-15.jpg",
  "crop": {
   "zoom": 1.5152,
   "x": -0.5412,
   "y": 0.8
  }
 },
 {
  "id": "inbox-16",
  "name": "Damon",
  "message": "Let me know when you have a minute.",
  "date": "12/01",
  "unread": false,
  "image": "assets/inbox-portrait-16.webp",
  "crop": {
   "zoom": 3.0303,
   "x": 0.2418,
   "y": 0.2304
  }
 }
];
 const imageOK=src=>typeof src==='string'&&(/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,/.test(src)||src==='');
 // Illustrative counts apply only to the stock portraits. Custom rows start hidden.
 const storyCounts=[3,1,0,6,2,0,4,0,1,0,7,0,2,4,0,9];
 const stockStoryCounts=new Map(seed.map((row,i)=>[row.id+'|'+row.image,storyCounts[i]]));
 function storyCount(value){return Math.max(0,Math.min(99,Math.floor(Number(value)||0)));}
 const defaults=()=>structuredClone(seed).map((row,i)=>({...row,storyCount:storyCounts[i]}));
 function normalize(rows){
  if(!Array.isArray(rows))return defaults();
  // Only refresh the untouched eight-row default; edited and empty lists are kept.
  if(rows.length===previousSeed.length&&rows.every((row,i)=>{
   const old=previousSeed[i];
   return row&&row.storyCount===undefined&&!Object.keys(row.messageLocales||{}).length&&['id','name','message','date','image','unread'].every(key=>row[key]===old[key])
    &&['zoom','x','y'].every(key=>row.crop?.[key]===old.crop?.[key]);
  }))return defaults();
  const used=new Set();return rows.slice(0,100).filter(row=>row&&typeof row==='object').map((row,i)=>{
   let id=String(row.id||'inbox-'+(i+1)).slice(0,80);while(used.has(id))id+='-copy';used.add(id);
   const item={id,name:String(row.name??'新角色').slice(0,120),message:String(row.message??'').slice(0,2000),date:String(row.date??'').slice(0,24),image:imageOK(row.image)?row.image:'',unread:row.unread===true};
   const count=row.storyCount??stockStoryCounts.get(id+'|'+item.image);
   if(count!==undefined)item.storyCount=storyCount(count);
   if(row.messageLocales)item.messageLocales=ScreenLocale.copyVersions(row,'message',2000);
   if(row.crop)item.crop={zoom:Math.max(1,Math.min(4,Number(row.crop.zoom)||1)),x:Math.max(-1,Math.min(1,Number(row.crop.x)||0)),y:Math.max(-1,Math.min(1,Number(row.crop.y)||0))};
   return item;
  });
 }
 const ensure=()=>state.inboxRows??=(defaults());
 const geometry=Object.freeze({top:274,bottom:1784,row:188,avatar:136});
 function layout(t,project=state,o={nav:true,input:true}){
  const rows=project.inboxRows||[];
  const base=project.inboxStyle==='co'?COStyle.inboxGeometry:project.inboxStyle==='ch'?CHStyle.inboxGeometry:geometry;
  const box=base!==geometry?{...base,top:o.nav?base.top:20,bottom:o.input?base.bottom:1902}:base;
  const overflow=Math.max(0,rows.length*box.row-(box.bottom-box.top));
  const mode=project.inboxScrollMode||'native',duration=Math.max(1,Number(project.duration)||6),u=Math.max(0,Math.min(1,t/duration));
  const flick=v=>v<=0?0:v>=1?1:v<.3?.5*(v/.3)**2:1-.5*((1-v)/.7)**(14/3);
  const progress=mode==='still'?0:mode==='linear'?u:.48*flick((u-.07)/.24)+.52*flick((u-.42)/.28);
  return {overflow,shift:overflow*progress,box};
 }
/* Shared by browser preview and deterministic video rendering. */
function renderer(c,rows){
 const W=1080,H=1920;
 const palette={background:'#101011',panel:'#1b1b1c',nav:'#0b0b0c',title:'#f5f5f7',muted:'#929297',accent:'#a5f2dc',unread:'#ff4e68'};
 function rr(x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
 function label(s,x,y,size=36,color=palette.title,weight=400){c.font=`${weight} ${size}px ${ScreenLocale.fontFamily(state,'inbox')}`;c.fillStyle=color;c.fillText(s,x,y);}
 function fit(s,max,size,weight=400){c.font=`${weight} ${size}px ${ScreenLocale.fontFamily(state,'inbox')}`;if(c.measureText(s).width<=max)return s;let t='';for(const ch of s){if(c.measureText(t+ch+'…').width>max)break;t+=ch;}return t+'…';}
 function picture(src,x,y,size,r=size/2,crop){pic(c,src,x,y,size,size,r,crop);}
 function magnifier(x,y){c.strokeStyle=palette.title;c.lineWidth=5;c.beginPath();c.arc(x,y,18,0,2*Math.PI);c.moveTo(x+14,y+14);c.lineTo(x+29,y+29);c.stroke();}
 function icon(kind,x,y,color){c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=4.3;c.lineJoin='round';c.lineCap='round';c.beginPath();if(kind==='home'){c.moveTo(-28,-3);c.lineTo(0,-29);c.lineTo(28,-3);c.lineTo(22,29);c.lineTo(8,29);c.lineTo(8,9);c.lineTo(-8,9);c.lineTo(-8,29);c.lineTo(-22,29);c.closePath();c.stroke();}else if(kind==='compass'){c.arc(0,0,29,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(-10,14);c.lineTo(-4,-7);c.lineTo(12,-15);c.lineTo(5,7);c.closePath();c.stroke();}else if(kind==='add'){c.arc(0,0,34,0,Math.PI*2);c.fill();c.strokeStyle=palette.nav;c.beginPath();c.moveTo(-13,0);c.lineTo(13,0);c.moveTo(0,-13);c.lineTo(0,13);c.stroke();}else if(kind==='chat'){c.arc(0,0,29,0,Math.PI*2);c.fill();c.strokeStyle=palette.nav;c.beginPath();c.arc(0,-2,12,.3,Math.PI-.3);c.stroke();}else{c.arc(0,-15,13,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(-24,27);c.bezierCurveTo(-24,-3,24,-3,24,27);c.stroke();}c.restore();}
 function bottom(){rr(0,1784,W,136,0,palette.nav);['home','compass','add','chat','profile'].forEach((type,i)=>icon(type,108+i*216,1836,i===3||i===2?palette.title:'#747479'));rr(390,1889,300,10,5,'#eee');}
 function draw(t,{background=palette.background,unread=true,nav=true,avatars=true,input=true,bubbles=true,manualOffset=0,hit}={}){

  const shift=manualOffset;
  c.save();c.beginPath();c.rect(0,geometry.top,W,geometry.bottom-geometry.top);c.clip();
  if(bubbles)rows.forEach((r,i)=>{const y=geometry.top+i*geometry.row-shift;if(y+geometry.row<geometry.top||y>geometry.bottom)return;
   hit?.({inbox:i,x:32,y:Math.max(y,geometry.top),w:1000,h:Math.min(y+geometry.row,geometry.bottom)-Math.max(y,geometry.top)});
   if(avatars)picture(r.image,42,y+26,geometry.avatar,geometry.avatar/2,r.crop);
   const name=fit(r.name,650,43,500);label(name,218,y+80,43,palette.title,500);
   label(fit(ScreenLocale.copy(r,'message',ScreenLocale.locale(state,'inbox')),708,36),218,y+134,36,palette.muted);
   label(r.date,949,y+80,31,palette.muted);
   if(unread&&r.unread){c.fillStyle=palette.unread;c.beginPath();c.arc(995,y+127,10,0,Math.PI*2);c.fill();}
  });c.restore();
  if(nav){rr(0,0,W,geometry.top,0,background);status(c);const ui=ScreenLocale.ui(state,'inbox');label(ui.title,42,155,59,palette.title,600);magnifier(985,134);
  label(ui.all,44,237,35,palette.title,600);label(ui.unread,250,237,35,palette.muted);rr(45,254,75,6,3,palette.title);}
  const max=Math.max(0,rows.length*geometry.row-(geometry.bottom-geometry.top));if(max){const h=(geometry.bottom-geometry.top)**2/(rows.length*geometry.row);rr(1061,geometry.top+shift/max*(geometry.bottom-geometry.top-h),6,h,3,'#66666b');}
  if(input)bottom();
 }
 return {draw};
}

 function draw(c,t,o,hit){const rows=state.inboxRows||[],metrics=layout(t,state,o);const shift=Number.isFinite(o.previewScroll)?Math.max(0,Math.min(metrics.overflow,o.previewScroll)):metrics.shift;
  if(state.inboxStyle==='co')return COStyle.drawInbox(c,{...o,unread:state.inboxUnread!==false},rows,shift,metrics.box,hit);
  if(state.inboxStyle==='ch')return CHStyle.drawInbox(c,{...o,unread:state.inboxUnread!==false},rows,shift,metrics.box,hit);
  renderer(c,rows).draw(t,{...o,background:/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011',duration:Number(state.duration)||6,manualOffset:shift,unread:state.inboxUnread!==false,hit});
 }
 return {defaults,normalize,imageOK,ensure,geometry,layout,draw,storyCount};
})();
if(typeof module!=='undefined')module.exports=InboxList;

;
// inbox-studio.js
'use strict';
const InboxStudio=(()=>{
 let current=0;
 const selected=()=>{const rows=InboxList.ensure();current=Math.max(0,Math.min(current,rows.length-1));return rows[current];};
 function select(index){current=index;editor();Workspace.show('properties');}
 function editorHTML(){
  const rows=InboxList.ensure(),row=selected();
  return `<div class="inbox-choices" role="group" aria-label="选择会话">${rows.map((item,i)=>`<button type="button" data-inbox-select="${i}" aria-pressed="${i===current}" title="${esc(item.name)}">${rolePicture(item.image,item.crop)}<span class="role-name">${esc(item.name.split(' ')[0]||'未命名')}</span></button>`).join('')}</div><div class="asset-actions"><button data-inbox-action="add">＋ 添加会话</button><button data-inbox-action="defaults">恢复默认预设</button></div>`+(row?`<section class="inbox-row" data-inbox-id="${esc(row.id)}"><h2>单条会话</h2><div class="role-edit-top">${rolePicker(row.image,row.crop)}<label>角色姓名<input data-inbox-field="name" maxlength="120" value="${esc(row.name)}"></label></div><div class="asset-actions role-edit-actions"><button data-inbox-action="crop" ${row.image?'':'disabled'}>裁剪头像</button><button data-inbox-action="asset">从素材区换图</button><button data-inbox-action="share" ${row.image?'':'disabled'}>加入项目素材</button><button data-inbox-action="clear" ${row.image?'':'disabled'}>移除头像</button></div><label>最近一条消息<textarea data-inbox-field="message" maxlength="2000">${esc(ScreenLocale.copy(row,'message',ScreenLocale.locale(state,'inbox')))}</textarea></label><label>日期 / 时间<input data-inbox-field="date" maxlength="24" value="${esc(row.date)}"></label>${state.inboxStyle==='ch'?`<label>故事徽标数字<input type="number" min="0" max="99" step="1" data-inbox-field="storyCount" value="${InboxList.storyCount(row.storyCount)}"><small class="subtle">填 0 可隐藏</small></label>`:''}<label class="check"><input type="checkbox" data-inbox-field="unread" ${row.unread?'checked':''}> 这条未读</label><div class="asset-actions"><button data-inbox-action="up" ${current===0?'disabled':''}>上移</button><button data-inbox-action="down" ${current===rows.length-1?'disabled':''}>下移</button><button data-inbox-action="delete">删除会话</button></div></section>`:'<p class="subtle">暂无会话，点击「添加会话」开始。</p>');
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

;
// chat-attachments.js
'use strict';

const ChatAttachments=(()=>{
 const isMedia=message=>message.type==='image'||message.type==='video';
 const safeImage=value=>typeof value==='string'&&/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value);
 const images=message=>Array.isArray(message.images)?message.images.filter(safeImage).slice(0,8):safeImage(message.image)?[message.image]:[];
 const index=(message,items=images(message))=>Math.max(0,Math.min(items.length-1,Math.floor(Number(message.imageIndex)||0)));
 const video=message=>message.type==='video'&&typeof message.videoAsset==='string'&&ProjectMedia.find(message.videoAsset);
 function poster(message){
  return message.type==='video'?video(message)?.thumb:images(message)[index(message)];
 }
 function measure(message){
  const source=poster(message);
  const image=source&&imageFor(source);
  const ratio=image?image.naturalHeight/image.naturalWidth:1;
  const width=ratio>1.2?500:630;
  return {width,height:Math.round(Math.max(230,Math.min(680,width*ratio)))};
 }
 function triangle(c,x,y,r){
  rr(c,x-r,y-r,2*r,2*r,r,'#0008');
  c.fillStyle='#fff';c.beginPath();c.moveTo(x-9,y-15);c.lineTo(x+15,y);c.lineTo(x-9,y+15);c.closePath();c.fill();
 }
 function paint(c,message,x,y,w,h,hit){
  const src=poster(message);
  const placeholder=message.type==='video'?'Video':'Photo';
  if(src)pic(c,src,x,y,w,h,26);
  else{
   rr(c,x,y,w,h,26,'#25222c');
   text(c,placeholder,x+30,y+62,34,'#bab4c7');
  }
  if(message.type==='video'){
   const cx=x+w/2,cy=y+h/2;
   triangle(c,cx,cy,49);
   if(hit&&message.videoAsset&&src)hit({x:cx-52,y:cy-52,w:104,h:104,attachment:message});
   const seconds=Math.ceil(video(message)?.length||0);
   if(seconds){
    const duration=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    rr(c,x+w-121,y+h-58,101,40,12,'#0009');
    text(c,duration,x+w-105,y+h-29,27,'#fff','600');
   }
   return;
  }
  const items=images(message);
  if(items.length<2)return;
  const current=index(message,items);
  const base=x+20,top=y+h-71;
  rr(c,base,top,200,52,22,'#0009');
  text(c,'‹',base+13,top+39,48,current?'#fff':'#888');
  text(c,(current+1)+'/'+items.length,base+75,top+36,30,'#fff','600');
  text(c,'›',base+157,top+39,48,current<items.length-1?'#fff':'#888');
  if(current&&hit)hit({x:base,y:top,w:58,h:52,attachment:message,step:-1});
  if(current<items.length-1&&hit)hit({x:base+142,y:top,w:58,h:52,attachment:message,step:1});
 }
 function play(message){
  const file=message.videoAsset&&ProjectMedia.source(message.videoAsset);
  if(!file){toast('请重新导入原视频后播放');return;}
  stop();
  const dialog=document.createElement('dialog');
  dialog.className='chat-attachment-player';
  const button=document.createElement('button');
  button.textContent='关闭';
  button.onclick=()=>dialog.close();
  const player=document.createElement('video');
  const url=URL.createObjectURL(file);
  player.src=url;
  player.controls=true;
  player.playsInline=true;
  dialog.append(button,player);
  dialog.addEventListener('close',()=>{
   player.pause();
   URL.revokeObjectURL(url);
   dialog.remove();
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
  player.play().catch(()=>{});
 }
 return {isMedia,images,index,poster,measure,paint,play};
})();

;
// app.js
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const defaultProjectName='模拟对话01';
const initial={version:1,name:defaultProjectName,module:'chat',character:'Ethan',avatar:'assets/avatar.jpg',userAvatar:'assets/user.jpg',background:'',intro:'An unexpected encounter. A story that starts with you.',greeting:'I was wondering when you would get here.',gender:'Male',history:0,hold:2,fontSize:42,fontWeight:350,bubbleOpacity:78,userOpacity:82,enterDuration:0.45,personFirst:false,bubbleOffset:0,voiceBadge:true,freeBadge:false,translucentFreeBadge:false,chatChromeStyle:'polybuzz',chatBubbleStyle:'polybuzz',chatQuickRepliesVisible:true,scrollSpeed:65,duration:12,messages:[{role:'char',text:'You came back.',type:'text',mode:'pop',delay:.5,cps:14},{role:'user',text:'Were you waiting for me?',type:'text',mode:'pop',delay:1,cps:14},{role:'char',text:'*He puts his phone away, a quiet smile on his face.*\nMaybe. What took you so long?',type:'text',mode:'pop',delay:1.2,cps:14},{role:'user',text:'I have a story to tell you.',type:'text',mode:'pop',delay:1.2,cps:14},{role:'char',text:'Then I’m not going anywhere. Tell me everything.',type:'text',mode:'pop',delay:1.5,cps:14}],homeLocale:'en',homeScrollMode:HomeExplore.playbackDefaults.homeScrollMode,statusTime:'9:41',homeSearchMode:'expanded',homeSearchText:HomeLocale.ui({homeLocale:'en'}).search,cards:HomeExplore.cards(),inboxRows:InboxList.defaults(),inboxScrollMode:'native',inboxUnread:true,browseBackground:'#101011'};
const presetPreviewPage=window.parent!==window&&new URLSearchParams(location.search).has('preset-preview');
if(presetPreviewPage)document.body.classList.add('preset-preview-page');
let state=structuredClone(initial);try{if(!presetPreviewPage){const v=JSON.parse(localStorage.getItem('frame-polybuzz-chat-v1'));if(v?.version===1&&Array.isArray(v.messages))state={...state,...v,name:localDraftName(v.name)}}}catch{}
// Rename the old built-in placeholder only when restoring a browser draft.
function localDraftName(name){
 return name==='PolyBuzz · 对话尾板 01'?defaultProjectName:name;
}
if(HomeExplore.isLegacy(state.cards))state.cards=HomeExplore.cards();
HomeLocale.refresh(state);
state.inboxRows=InboxList.normalize(state.inboxRows);
Object.assign(state,ScreenLocale.normalize(state));
state.story=StoryModel.normalize(state.story);
ProjectMedia.normalize();
let time=0,playing=false,exportView=false,selected=-1,last=0,playFrame=0,exporting=false,cancelled=false;const cache=new Map(),canvas=$('#preview'),ctx=canvas.getContext('2d');
function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',3200)}
let saveTimer=0,inputFrame=0;
function persist(){clearTimeout(saveTimer);saveTimer=0;if(presetPreviewPage)return;window.frameHistory?.capture();try{localStorage.setItem('frame-polybuzz-chat-v1',JSON.stringify(state));$('#saveStatus').textContent='已自动保存至本机'}catch{$('#saveStatus').textContent='存储空间不足，请保存项目文件'}}
let editorReady=false, imageFrame=0;
function imageFor(src){
 if(!src)return null;
 if(!cache.has(src)){
  const im=new Image();
  im.onload=()=>{
   if(!editorReady||imageFrame)return;
   imageFrame=requestAnimationFrame(()=>{imageFrame=0;if(!playing)draw();});
  };
  im.src=src;cache.set(src,im);
 }
 const im=cache.get(src);
 return (im.complete&&im.naturalWidth)||im.tagName==='CANVAS' ? im : null;
}
function typingSeconds(message){
 if(['image','video'].includes(message.type)||message.mode!=='type'||!message.text.length)return 0;
 return Number.isFinite(message.typingDuration)&&message.typingDuration>0
  ? message.typingDuration : [...message.text].length/Math.max(1,message.cps||14);
}
function chatMessageEvents(messages, timing=messages.map(message=>({end:message.at,history:message.history})), floor=0, ceiling=Infinity){
 const events=timing.map(({end,history})=>({start:end,end,history}));
 const indices=events.map((_,index)=>index).filter(index=>!events[index].history&&events[index].end>=floor&&events[index].end<ceiling)
  .sort((a,b)=>events[a].end-events[b].end||a-b);
 let previous=floor;
 for(const index of indices){
  const event=events[index], needed=typingSeconds(messages[index]), available=event.end-previous;
  if(needed>0){
   event.typingMin=previous;
   event.typingNeeded=needed;
   event.typingConflict=needed>available+1e-7;
   if(!event.typingConflict)event.start=Math.max(previous,event.end-needed);
  }
  previous=event.end;
 }
 return events;
}
function schedule(resolve=true){
 let next=0;
 const timing=state.messages.map((message,index)=>{
  const manual=Number.isFinite(message.at)&&message.at>=0;
  if(message.history??(index<state.history&&!manual))return {end:0,history:true};
  const end=manual?message.at:next+Number(message.delay||0)+typingSeconds(message);
  next=Math.max(next,end+entryDuration());
  return {end,history:false};
 });
 return resolve?chatMessageEvents(state.messages,timing):timing;
}
function contentDuration(){
 if(state.module==='call')return CallStudio.plan().end;
 const base=StoryPlayback.active()?StoryPlayback.plan().duration:legacyTotal();
 const overlays=state.module==='chat'?(state.story?.overlays||[]):[];
 const end=overlays.filter(p=>p.design&&p.after==='end').map(p=>p.at+p.duration);
 return end.length?Math.min(base,...end):base;
}
function endHold(){return Math.max(0,Math.min(60,Number(state.endHold)||0))}
function total(){return contentDuration()+(state.module==='chat'?endHold():0)}
function legacyTotal(){
 if(state.module==='chat'&&!state.videoName&&!BackgroundMedia.loaded&&Number.isFinite(state.story?.canvasDuration))return state.story.canvasDuration;
 return state.module==='chat'?Math.max(1,BackgroundMedia.duration(),...state.messages.map(m=>Number(m.speechEnd)||0),Math.max(...state.messages.map(m=>Number(m.bubbleEnd)||0),Math.max(0,...schedule().map(s=>s.end))+entryDuration())+Number(state.endHold===undefined?state.hold||0:0)):Number(state.duration)||(['home','inbox'].includes(state.module)?HomeExplore.playbackDefaults.duration:12)
}
const ftime=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${(t%60).toFixed(1).padStart(4,'0')}`;
function stop(){
 InteractionDesign.silence();playing=false;last=0;
 if(playFrame){cancelAnimationFrame(playFrame);playFrame=0;}
 CallStudio.stopMedia();StoryPlayback.resetPlayback();BackgroundMedia.pause();StoryMedia.pause();ProjectMedia.pause();
 syncPlayButton();
}
const seekControl=$('#seek'), playControl=$('#play'), clock=$('#time');
function setText(element,text){if(element.textContent!==text)element.textContent=text;}
const elapsed=clock.firstElementChild, durationText=clock.lastElementChild;
function syncPlayButton(){
 if(playControl.classList.contains('is-playing')===playing)return;
 const label=playing?'暂停':'播放';
 playControl.classList.toggle('is-playing',playing);
 playControl.setAttribute('aria-label',label);
 playControl.title=label+'（空格）';
}
function sync(){
 const duration=total();
 if(state.module!=='chat')time=Math.min(time,duration);
 if(Number(seekControl.max)!==duration)seekControl.max=duration;
 seekControl.value=time;
 const current=ftime(time), end=ftime(duration);
 setText(elapsed,current);
 setText(durationText,end);
 seekControl.style.setProperty('--progress',duration>0?Math.min(100,100*time/duration)+'%':'0%');
 const description=current+' / '+end;
 if(seekControl.getAttribute('aria-valuetext')!==description)seekControl.setAttribute('aria-valuetext',description);
 syncPlayButton();
 StoryEditor.playhead();CallStudio.playhead();draw();
}
function queueDraftSave(){
 if(presetPreviewPage)return;
 clearTimeout(saveTimer);
 saveTimer=setTimeout(persist,240);
 setText($('#saveStatus'),'正在保存…');
}
function flushDraftSave(){if(saveTimer)persist();}
window.addEventListener('pagehide',flushDraftSave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDraftSave();});
function queueInputUpdate(){
 queueDraftSave();
 if(!inputFrame)inputFrame=requestAnimationFrame(()=>{inputFrame=0;timeline();sync();});
}
function update(){
 if(inputFrame){cancelAnimationFrame(inputFrame);inputFrame=0;}
 persist();timeline();sync();
}
function pageDuration(value){return Math.min(120,Math.max(1,Number(value)||1));}
function field(label,key,value,type='text'){const bounds=key==='duration'?' min="1" max="120" step="any"':'';return `<div class="field"><label for="field-${key}">${label}</label><input id="field-${key}" data-key="${key}" type="${type}"${bounds} value="${esc(value)}"></div>`}
function rolePicker(src,crop,kind='avatar'){
 const card=kind==='card';
 return `<label class="frame-picker file-drop" data-file-drop data-frame-shape="${card?'card':'square'}">
   ${rolePicture(src,crop,kind)}
   <span>${src?'更换':'添加'} · ${card?'3:4':'1:1'}</span>
   <input type="file" accept="image/*" ${card?'data-card-image':'data-inbox-image'} aria-label="${card?'卡片图片':'会话头像'}">
 </label>`;
}
let importingChatBackground=false;
async function addChatBackgroundFile(file){
 if(importingChatBackground||exporting||BackgroundMedia.busy)throw Error('请等当前操作结束再导入背景素材');
 if(ProjectMedia.clips().length>=150)throw Error('时间轴最多容纳 150 个片段');
 if(!file.type.startsWith('image/')&&!file.type.startsWith('video/')&&!/\.(mp4|mov|m4v|webm)$/i.test(file.name))throw Error('请选择图片或视频');
 const project=state;
 importingChatBackground=true;
 try {
  const asset=await ProjectMedia.importFile(file,project);
  if(!asset||state!==project||state.module!=='chat')return;
  if(ProjectMedia.clips().some(clip=>clip.assetId===asset.id)) {
   editor();
   update();
   toast('已恢复背景视频');
   return;
  }
  if(asset.id==='legacy-a'||asset.id==='legacy-b') {
   editor();
   update();
   toast('已恢复背景视频');
   return;
  }
  StoryEditor.addAsset(asset);
  Workspace.refreshAssets();
  toast('素材已加入背景轨');
 } finally {
  importingChatBackground=false;
 }
}
function chatRoles(){
 return [{id:'char',name:state.character||'角色 1',avatar:state.avatar,crop:state.imageCrops?.avatar},...(state.chatRoles||[])];
}
function showChatSpeakerNames(){
 return state.showSpeakerNames??Boolean(state.chatRoles?.length);
}
function chatSpeaker(message){
 return state.chatRoles?.find(role=>role.id===message.speakerId)||
  {id:'char',name:state.character||'角色 1',avatar:state.avatar,crop:state.imageCrops?.avatar};
}
function chatSpeakerKey(message){
 return message.role==='user'?'user':chatSpeaker(message).id;
}
function chatSpeakerName(message){
 return message.role==='user'?'用户':chatSpeaker(message).name;
}
function chatTitle(){
 return state.chatTitle?.trim()||state.character||'';
}
function chatSpeakerOptions(selected){
 return [{id:'user',name:'用户'},...chatRoles()].map(({id,name})=>
  `<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(name)}</option>`).join('');
}
function setChatSpeaker(message,id){
 message.role=id==='user'?'user':'char';
 if(id==='user'||id==='char')delete message.speakerId;
 else message.speakerId=id;
}
function chatFreeBadgeKey(chromeStyle=state.chatChromeStyle){
 return ({ch:'chFreeBadge',co:'coFreeBadge',translucent:'translucentFreeBadge'})[chromeStyle]||'freeBadge';
}
function chatTile(label,key,src,crop){
 const bg=key==='background', extra=key==='role';
 const action=src&&!bg?'更换图片':bg?'添加背景':'上传头像';
 const controls=extra?'data-chat-role-action="crop"':'data-compose="'+key+'"';
 const clear=extra?'data-chat-role-action="clear"':'data-clear="'+key+'"';
 return `<div class="chat-tile ${bg?'portrait':''}">
  <strong>${label} <small>${bg?'9:16':'1:1'}</small></strong>
  <label data-frame-shape="${bg?'portrait':'square'}" class="file-drop ${src?'filled':''}" data-file-drop>
   ${src?(bg?'<img src="'+esc(src)+'" alt="">':rolePicture(src,crop)):''}
   <span class="tile-action"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5"/></svg>${action}</span>
   <input type="file" accept="${bg?'image/*,video/*,.mp4,.mov,.m4v,.webm':'image/*'}" ${extra?'data-chat-role-image':'data-upload="'+key+'"'} aria-label="${label}">
  </label>
  ${bg?`<small>${src?'预览末段 · ':''}图片或视频<br>添加到背景轨</small>`:src?`<div><button type="button" class="small" ${controls}>裁剪</button> <button type="button" class="small" ${clear}>移除</button></div>`:'<small>点击或拖入图片</small>'}
 </div>`;
}
function chatBackgroundTile(){
 const last=ProjectMedia.clips().at(-1);
 const asset=last&&ProjectMedia.find(last.assetId);
 return chatTile('聊天背景','background',last?asset?.thumb||asset?.image:state.background);
}
function refreshChatTiles(){
 if(!['chat','create'].includes(state.module))return;
 const editorRoot=$('#editor');
 const bg=editorRoot.querySelector('.chat-tile.portrait');
 if(bg)bg.outerHTML=chatBackgroundTile();
 for(const image of editorRoot.querySelectorAll('.chat-tile img[data-role-picture]')){
  const id=image.closest('[data-chat-role]')?.dataset.chatRole || (state.module==='create'?'char':null);
  const crop=id?chatRoles().find(role=>role.id===id)?.crop:state.imageCrops?.userAvatar;
  image.dataset.rolePicture=JSON.stringify(crop||null);
  refreshRolePictures(image.parentElement);
 }
}
function chatRoleEditor(){
 const roles=chatRoles();
 return field('聊天标题（可选）','chatTitle',state.chatTitle||'')+
  `<div class="asset-actions chat-role-heading"><strong>聊天角色</strong><button type="button" data-add-chat-role>＋ 新建角色</button></div><div class="chat-gallery"><section class="chat-roles">
  ${roles.map((role,index)=>`<details class="chat-role" ${index===0?'open':''} data-chat-role="${esc(role.id)}">
    <summary>${esc(role.name||'角色 '+(index+1))}</summary>
    ${chatTile('角色头像',role.id==='char'?'avatar':'role',role.avatar,role.crop)}
    ${role.id==='char'?field('角色名称','character',state.character):`<label>角色名称<input data-chat-role-name value="${esc(role.name)}"></label>`}
    ${roles.length>1?'<button type="button" class="small" data-chat-role-action="delete">删除角色</button>':''}
  </details>`).join('')}</section>`;
}
function editChatRole(id){
 const section=$('#editor [data-chat-role="'+id+'"]');
 if(!section)return;
 section.open=true;
 section.querySelector('[data-chat-role-name],[data-key=character]')?.focus();
}
async function uploadChatRoleImage(id,file){
 const owner=state;
 const role=state.chatRoles?.find(item=>item.id===id);
 if(!role||!file||exporting)return;
 const avatar=await readImage(file,true);
 if(state!==owner||exporting||state.module!=='chat'||!state.chatRoles?.includes(role))return;
 role.avatar=avatar;
 delete role.crop;
 editor();
 update();
 editChatRole(id);
}
function deleteChatRole(id){
 const owner=state;
 const roles=chatRoles();
 const remaining=roles.filter(role=>role.id!==id);
 const allMessages=[state.messages,state.story?.bMessages,...(state.sequence||[]).map(clip=>clip.messages)].flatMap(list=>list||[]);
 const affected=allMessages.filter(message=>chatSpeakerKey(message)===id);
 const apply=replacement=>{
  if(state!==owner||exporting||BackgroundMedia.busy)return;
  StoryEditor.recordCast();
  for(const message of affected)setChatSpeaker(message,replacement);
  if(id==='char'){
   const primary=remaining[0];
   state.character=primary.name;
   state.avatar=primary.avatar;
   state.imageCrops??={};
   if(primary.crop)state.imageCrops.avatar=primary.crop;
   else delete state.imageCrops.avatar;
   for(const message of allMessages)if(message.speakerId===primary.id)delete message.speakerId;
   state.chatRoles=remaining.slice(1);
  }else state.chatRoles=remaining.slice(1);
  StoryEditor.refresh();
  editor();
  update();
 };
 if(!affected.length){apply();return;}
 const dialog=document.createElement('dialog');
 dialog.innerHTML=`<form method="dialog"><h2>删除角色</h2><label>${affected.length} 条台词交给<select name="replacement">${remaining.map(role=>
  `<option value="${esc(role.id)}">${esc(role.name)}</option>`).join('')}<option value="user">用户</option></select></label>
  <div class="asset-actions"><button value="cancel">取消</button><button value="delete">转交台词并删除</button></div></form>`;
 dialog.addEventListener('close',()=>{
  if(dialog.returnValue==='delete')apply(dialog.querySelector('select').value);
  dialog.remove();
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
}
$('#editor').addEventListener('input',event=>{
 const input=event.target;
 if(state.module!=='chat'||exporting)return;
 const section=input.closest('[data-chat-role]');
 if(!section)return;
 if(input.hasAttribute('data-chat-role-name')){
  const role=state.chatRoles?.find(item=>item.id===section.dataset.chatRole);
  if(!role||!input.value.trim())return;
  role.name=input.value.trim();
  queueInputUpdate();
 }
 if(input.hasAttribute('data-chat-role-name')||input.dataset.key==='character'){
  section.querySelector('summary').textContent=chatRoles().find(role=>role.id===section.dataset.chatRole).name;
 }
});
$('#editor').addEventListener('change',event=>{
 const input=event.target;
 if(!input.hasAttribute('data-chat-role-name'))return;
 const role=state.chatRoles?.find(item=>item.id===input.closest('[data-chat-role]').dataset.chatRole);
 if(role)input.value=role.name;
});
function entryDuration(){return Math.max(0,Math.min(1.5,Number(state.enterDuration) || 0))}
function rolePicture(src,crop,kind='avatar'){
 if(!src)return '<span class="role-image '+kind+' is-empty" aria-hidden="true">♙</span>';
 const box=JSON.stringify(crop||null);
 return `<span class="role-image ${kind}"><img loading="lazy" decoding="async" src="${esc(src)}" data-role-picture="${esc(box)}" alt=""></span>`;
}
function refreshRolePictures(root){
 for(const image of root.querySelectorAll('img[data-role-picture]')){
  function fit(){
   if(!image.naturalWidth)return;
   const w=100,h=image.parentElement.classList.contains('card')?100*4/3:100;
   const p=imagePlacement(image.naturalWidth,image.naturalHeight,w,h,JSON.parse(image.dataset.rolePicture));
   Object.assign(image.style,{width:p.width+'%',height:p.height/h*100+'%',left:p.x+'%',top:p.y/h*100+'%'});
  }
  if(image.complete)fit();else image.addEventListener('load',fit,{once:true});
 }
}
function editor(){

 let html;
 if(state.module==='chat'){
  html=chatRoleEditor()+chatTile('用户头像','userAvatar',state.userAvatar,state.imageCrops?.userAvatar)+chatBackgroundTile()+'</div>'+
   `<label class="check"><input type="checkbox" data-intro-visible ${compositionOpts().intro?'checked':''}> 显示 Intro</label>
   <label>Intro. 角色介绍<textarea data-key="intro">${esc(chatCopy(state,'intro'))}</textarea></label>${state.chatChromeStyle==='co'?'<label class="check"><input type="checkbox" data-key="coChatMore" '+(state.coChatMore===true?'checked':'')+'> 显示 CO 更多菜单</label>':''}`+BackgroundMedia.videoPreferences();
 }else if(state.module==='inbox'){html=InboxStudio.editorHTML();
 }else if(state.module==='home'){html=`<p class="subtle">可在预览画面内滚轮浏览或按住拖动，查看全部角色；点击播放或导出后沿时间轴自动滑动。</p><div class="row">${field('时长 / 秒','duration',state.duration,'number')}<div class="field"><label for="homeScrollMode">滚动曲线</label><select id="homeScrollMode" data-key="homeScrollMode">${[['native','原生滑动'],['linear','匀速'],['accelerating','先慢后快']].map(([value,label])=>`<option value="${value}" ${HomeExplore.scrollMode(state.homeScrollMode)===value?'selected':''}>${label}</option>`).join('')}</select></div></div><section class="home-settings"><p class="subtle">原生滑动会模拟多次上划和松手后的惯性减速。展开的搜索框随首次上划收起，分类栏随后固定在顶部。</p>${field('状态栏时间','statusTime',state.statusTime||'9:41')}<label>搜索栏状态<select data-key="homeSearchMode"><option value="expanded" ${state.homeSearchMode!=='compact'?'selected':''}>展开搜索框</option><option value="compact" ${state.homeSearchMode==='compact'?'selected':''}>仅搜索图标</option></select></label>${field('搜索框文字','homeSearchText',state.homeSearchText??HomeLocale.ui(state).search)}${state.homeStyle==='co'?'<label class="check"><input type="checkbox" data-key="coHomeFilterOpen" '+(state.coHomeFilterOpen===true?'checked':'')+'> 展开 CO 筛选菜单</label>':HomeLocale.editor(state)}<button id="restoreExplore" class="wide">载入本期 8 张角色卡预设</button><p class="subtle">载入会替换当前角色卡；可先保存项目。</p></section>`+state.cards.map((c,i)=>`<div class="message" data-card="${i}"><div class="role-edit-top">${rolePicker(c.image,c.crop,'card')}<label>角色姓名<input data-card-key="name" value="${esc(c.name)}"></label></div><div class="asset-actions role-edit-actions"><button type="button" data-card-crop ${c.image?'':'disabled'}>裁剪角色图</button><button type="button" data-card-image-picker>从素材区换图</button><button type="button" data-share-role-image ${c.image?'':'disabled'}>加入项目素材</button></div><label>一句话剧情简介</label><textarea data-card-key="description">${esc(c.description)}</textarea><label>标签（用 · 分隔）</label><input data-card-key="tag" value="${esc(c.tag)}"><p class="subtle">角色图统一 3:4 裁剪展示；卡片高度随简介和标签自动变化。</p><label>互动量（展示值）</label><input data-card-key="interactions" value="${esc(c.interactions||'0')}"><button class="small" data-remove-card>删除卡片</button></div>`).join('')+`<button id="addCard" class="wide">＋ 添加角色卡</button>`
 }else if(state.module==='create'){html=chatTile('角色头像','avatar',state.avatar,state.imageCrops?.avatar)+field('角色名称','character',state.character)+`<label for="create-gender">性别</label><select id="create-gender" data-key="gender">${[['Male','男性'],['Female','女性'],['Non-binary','非二元']].map(([v,label])=>`<option value="${v}" ${v===state.gender?'selected':''}>${label}</option>`).join('')}</select><label for="create-intro">公开介绍</label><textarea id="create-intro" data-key="intro">${esc(state.intro)}</textarea><label for="create-greeting">开场白</label><textarea id="create-greeting" data-key="greeting">${esc(state.greeting)}</textarea>${field('动画时长 / 秒','duration',state.duration,'number')}<p class="subtle">播放时依次模拟填写名称、介绍与开场白，自动滚动表单。</p>`
 }else html=CallStudio.editor();
 $('#editor').innerHTML=html;
 $('#projectName').value=state.name;
 document.body.dataset.studioModule=state.module;
 for(const button of moduleButtons){
  const active=button.dataset.module===state.module;
  button.classList.toggle('active',active);
  button.setAttribute('aria-pressed',String(active));
 }
 Workspace.afterEditor();
 timeline();
}
function timeline(){StoryEditor.render();Workspace.layers();CallStudio.timeline();if(state.module==='call')return;$('#timelineTitle').textContent=state.module==='chat'?'时间轴':'页面时间轴';if(state.module==='chat'){$('#timelineHint').textContent='拖动边缘裁剪 · 拖动消息调时';return}const list=state.module==='chat'?schedule():[{start:0,end:total()}];$('#tracks').innerHTML=list.map((s,i)=>`<button data-jump="${i}" style="flex:${Math.max(.6,s.end-s.start+.5)}" title="${state.module==='chat'?esc(state.messages[i].text):'页面动画'}">${s.history?'历史':ftime(s.start)} · ${state.module==='chat'?esc(state.messages[i].text.slice(0,10)):(state.module==='home'?'页面滚动':state.module==='inbox'?'列表滑动':'填写动画')}</button>`).join('');$('#timelineHint').textContent=state.module==='chat'?'点击片段定位':'自动播放页面动画'}
async function readImage(file,compact=false){if(!file||!file.type.startsWith('image/'))throw Error('请选择图片文件');if(file.size>15*1024*1024)throw Error('请选择 15 MB 以内的图片');return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),ratio=Math.min(1,1600/Math.max(im.width,im.height));c.width=im.width*ratio;c.height=im.height*ratio;c.getContext('2d').drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL(compact?'image/webp':'image/png',.9))};im.onerror=()=>reject(Error('图片无法读取'));im.src=r.result};r.readAsDataURL(file)})}
$('#editor').addEventListener('input',e=>{const t=e.target,box=t.closest('[data-index]');if(t.dataset.msg==='at'&&box){const m=state.messages[box.dataset.index];m.at=t.value===''?null:Math.min(3600,Math.max(0,Number(t.value)));m.alignment='manual';queueInputUpdate();return}if(t.dataset.key==='intro'&&state.module==='chat'){ScreenLocale.setCopy(state,'intro',ScreenLocale.locale(state,'chat'),t.value);queueInputUpdate();return}if(t.dataset.key){const numeric=['history','hold','fontSize','fontWeight','duration','scrollSpeed','bubbleOpacity','userOpacity','enterDuration'];state[t.dataset.key]=t.type==='checkbox'?t.checked:numeric.includes(t.dataset.key)?Math.max(0,Number(t.value)):t.value;state.history=Math.min(state.messages.length,Math.floor(state.history));state.fontSize=Math.max(22,Math.min(60,state.fontSize));state.duration=pageDuration(state.duration);state.bubbleOpacity=Math.max(0,Math.min(100,state.bubbleOpacity));state.userOpacity=Math.max(0,Math.min(100,state.userOpacity));state.enterDuration=Math.max(0,Math.min(1.5,state.enterDuration));if(t.type==='range')t.parentElement.querySelector('output').textContent=t.value+'%';queueInputUpdate()}else if(t.dataset.msg&&box){if(t.dataset.msg==='text'&&state.messages[box.dataset.index].alignment)state.messages[box.dataset.index].alignment='stale';state.messages[box.dataset.index][t.dataset.msg]=t.type==='checkbox'?t.checked:['delay','cps'].includes(t.dataset.msg)?Math.max(t.dataset.msg==='cps'?1:0,Math.min(80,Number(t.value))):t.value;queueInputUpdate();if(['type','role'].includes(t.dataset.msg))editor()}else if(t.dataset.cardKey){const index=t.closest('[data-card]').dataset.card;state.cards[index][t.dataset.cardKey]=t.value;if(t.dataset.cardKey==='name')$('#editor [data-select-card="'+index+'"] .role-name').textContent=t.value||'未命名角色';queueInputUpdate()}});
$('#editor').addEventListener('change',async e=>{if(e.target.hasAttribute('data-inbox-image'))return;const t=e.target;
 flushDraftSave();
 try{if(t.type==='file'&&t.id!=='backgroundVideo'&&t.id!=='transcriptFile'){const file=t.files[0];
 if(!file)return;
 if(t.dataset.upload==='background'){
  try { await addChatBackgroundFile(file); } finally { t.value=''; }
  return;
 }
 if(t.hasAttribute('data-chat-role-image')){await uploadChatRoleImage(t.closest('[data-chat-role]').dataset.chatRole,file);return;}
 if(t.hasAttribute('data-card-image')){
  const owner=state,card=state.cards[+t.closest('[data-card]').dataset.card],data=await readImage(file,true);
  if(state!==owner||!state.cards.includes(card)||exporting)return;
  card.image=data;delete card.crop;if(state.module==='home')editor();update();return;
 }
 const data=await readImage(file);if(t.dataset.upload){state[t.dataset.upload]=data;if(state.imageCrops)delete state.imageCrops[t.dataset.upload]}else if(t.hasAttribute('data-message-image'))state.messages[t.closest('[data-index]').dataset.index].image=data;else state.cards[t.closest('[data-card]').dataset.card].image=data;editor();update()}}catch(err){toast(err.message)}});
$('#editor').addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button||exporting)return;
 if(button.hasAttribute('data-add-chat-role')){
  const names=new Set(chatRoles().map(role=>role.name));
  let number=chatRoles().length+1;
  while(names.has('角色 '+number))number++;
  const role={id:'npc-'+crypto.randomUUID(),name:'角色 '+number,avatar:''};
  (state.chatRoles??=[]).push(role);
  editor();update();editChatRole(role.id);
  return;
 }
 if(button.dataset.chatRoleAction){
  const id=button.closest('[data-chat-role]').dataset.chatRole;
  if(button.dataset.chatRoleAction==='delete'){if(!BackgroundMedia.busy)deleteChatRole(id);return;}
  const role=state.chatRoles.find(item=>item.id===id);
  if(button.dataset.chatRoleAction==='crop'){
   const src=role.avatar,owner=state;
   chooseImageComposition(src,'avatar',role.crop).then(crop=>{
    if(crop&&state===owner&&state.chatRoles?.includes(role)&&role.avatar===src){role.crop=crop;refreshChatTiles();update();}
   }).catch(error=>toast(error.message));
   return;
  }
  role.avatar='';
  delete role.crop;
  editor();update();editChatRole(id);
  return;
 }
 if(button.dataset.compose){editImageComposition(button.dataset.compose);return;}
 if(button.dataset.clear){
  state[button.dataset.clear]='';
  if(state.imageCrops)delete state.imageCrops[button.dataset.clear];
 }else if(button.id==='restoreExplore'){
  if(!confirm('载入本期预设会替换当前全部角色卡，是否继续？'))return;
  state.cards=HomeExplore.cards();const locale=state.homeLocale||'en';state.homeLocale='en';state.homeSearchText=HomeLocale.ui({homeLocale:'en'}).search;HomeLocale.switchTo(state,locale);Object.assign(state,HomeExplore.playbackDefaults);state.durations??={};state.durations.home=state.duration;time=0;toast('已载入本期 8 张角色卡');
 }else if(button.id==='addCard'){
  if(state.cards.length>=100){toast('最多 100 张角色卡');return;}
  state.cards.push({name:'New character',description:'Write their story.',image:'assets/explore-6.webp',tag:'Friendly',interactions:'0'});
  Workspace.selectCard(state.cards.length-1);
 }else if(button.hasAttribute('data-remove-card')){
  state.cards.splice(Number(button.closest('[data-card]').dataset.card),1);
 }else return;
 editor();update();
});
function rr(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()}
function text(c,s,x,y,size=34,color='#eee',weight='400'){c.font=`${weight} ${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,state.module)}`;c.fillStyle=color;c.fillText(s,x,y)}
function wrap(c,s,max,size=34){c.font=`${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,state.module)}`;let lines=[];for(const part of String(s).split('\n')){let line='';const tokens=part.match(/\S+\s*|\s+/gu)||[''];for(const token of tokens){if(c.measureText(line+token).width<=max){line+=token;continue}if(line){lines.push(line.trimEnd());line=''}if(c.measureText(token).width<=max)line=token;else for(const ch of token){if(c.measureText(line+ch).width>max){lines.push(line);line=''}line+=ch}}lines.push(line.trimEnd())}return lines}
function lines(c,s,x,y,width,size=34,color='#ddd',lineheight=1.45){const ls=wrap(c,s,width,size);ls.forEach((l,i)=>text(c,l,x,y+i*size*lineheight,size,color));return ls.length*size*lineheight}
async function editImageComposition(key){
 if(exporting || document.querySelector('.image-compose'))return;
 const project=state, src=project[key];
 if(!src)return;
 try{
   const crop=await chooseImageComposition(src,key,project.imageCrops?.[key]);
   if(!crop || state!==project || state[key]!==src)return;
   (state.imageCrops ??= {})[key]=crop;
   refreshChatTiles();update();
 }catch(e){toast(e.message||'无法读取图片')}
}
function pic(c,src,x,y,w,h,r=18,crop){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();const im=imageFor(src);if(im){const p=imagePlacement(im.naturalWidth||im.width,im.naturalHeight||im.height,w,h,crop);c.drawImage(im,x+p.x,y+p.y,p.width,p.height)}else{c.fillStyle='#34303e';c.fillRect(x,y,w,h);text(c,'P',x+w*.32,y+h*.65,w*.45,'#b5a3f3','600')}c.restore()}
function status(c){const value=/^\d{1,2}:\d{2}$/.test(state.statusTime||'')?state.statusTime:'9:41';text(c,value,49,58,34,'#f5f5f7','500');c.save();c.strokeStyle='#f5f5f7';c.lineWidth=3;c.lineCap='round';for(let i=0;i<4;i++)rr(c,885+i*10,57-(i+1)*6,6,(i+1)*6,1.5,'#f5f5f7');[11,19,27].forEach(r=>{c.beginPath();c.arc(963,60,r,-2.35,-.79);c.stroke()});rr(c,960,55,6,5,3,'#fff');c.beginPath();c.roundRect(1000,34,45,24,6);c.stroke();rr(c,1049,41,3,10,1,'#ddd');rr(c,1004,38,36,16,3,'#eee');c.restore()}

function homebar(c){rr(c,390,1889,300,10,5,'#eee')}
function keyboard(c,draft,chromeStyle=state.chatChromeStyle){rr(c,0,1235,1080,685,0,'#242426');if(chromeStyle==='ch')CHStyle.chatInput(c,1251,draft,100);else if(chromeStyle==='translucent')translucentChatInput(c,1251,draft,100);else if(chromeStyle==='co')COStyle.chatInput(c,1251,draft,100);else if(chromeStyle==='ct')ctChatInput(c,1251,draft,100);else{rr(c,36,1251,1008,100,28,'#454348');text(c,draft.length>42?'…'+draft.slice(-42):draft,64,1315,32,'#fff');text(c,'↑',987,1319,45,'#b6a5ff','600');}text(c,'"'+draft.split(' ').at(-1).slice(-15)+'"',150,1408,28);text(c,'I',523,1408,28);text(c,'the',830,1408,28);[['qwertyuiop',36,1460,94],['asdfghjkl',87,1567,94],['zxcvbnm',185,1674,94]].forEach(([keys,x,y,w])=>{[...keys].forEach((k,i)=>{rr(c,x+i*101,y,w,87,12,'#68686b');text(c,k,x+i*101+30,y+58,43)})});rr(c,22,1674,125,87,12,'#424246');text(c,'⇧',65,1735,48);rr(c,933,1674,125,87,12,'#424246');text(c,'⌫',966,1735,42);rr(c,22,1782,150,80,12,'#424246');text(c,'123',65,1834,32);rr(c,185,1782,150,80,12,'#424246');text(c,'☺',235,1837,36);rr(c,348,1782,435,80,12,'#68686b');text(c,'space',520,1835,31);rr(c,796,1782,262,80,12,'#424246');text(c,'return',880,1835,31);homebar(c)}
function opts(){return {hideCallTimer:$('#hideCallTimer').checked,...compositionOpts(),scope:$('#exportScope').value,transparent:$('#transparent').checked,nav:$('#showNav').checked,bubbles:$('#showBubbles').checked,avatars:$('#showAvatars').checked,input:$('#showInput').checked,intro:$('#showIntro').checked}}
const fullOpts={scope:'full',transparent:false,nav:true,bubbles:true,avatars:true,input:true,intro:true};
function compositionOpts(){return {...fullOpts,...state.layers?.[state.module]}}
function chatContent(plan, segment) {
 if(!segment)return {messages:state.messages,events:schedule(),shift:0,intro:true};
 const source=segment.source-(segment.offset??0);
 const upper=source+segment.end-segment.start;
 const ceiling=segment.end===plan.duration?upper+1e-7:upper;
 if(segment.kind==='clip'){
  const messages=ProjectMedia.messages(segment,plan);
  return {messages,events:chatMessageEvents(messages,undefined,source,ceiling),shift:source-segment.start,
   intro:plan.segments.find(item=>item.kind==='clip')?.id===segment.id};
 }
 if(segment.kind==='b'){
  const messages=state.story.bMessages.filter(message=>message.at>=plan.b.start&&message.at<=plan.b.end);
  return {messages,events:chatMessageEvents(messages,undefined,source,ceiling),shift:source-segment.start,intro:false};
 }
 const timing=schedule(false),cutoff=plan.cut?.at??plan.a.end;
 const indices=timing.map((_,i)=>i).filter(i=>timing[i].history ||
  (timing[i].end+plan.baseStart>=plan.a.start&&timing[i].end+plan.baseStart<=cutoff));
 const messages=indices.map(i=>state.messages[i]);
 return {messages,events:chatMessageEvents(messages,indices.map(i=>timing[i]),source-plan.baseStart,ceiling-plan.baseStart),
  shift:source-segment.start-plan.baseStart,intro:true};
}

function render(c,t,o,hit,realtime=false){
 if(state.module==='call')return CallStudio.render(c,t,o.hideCallTimer);
 if(state.module==='chat'&&endHold())t=Math.min(t,Math.max(0,contentDuration()-.001));
 const chat=state.module==='chat';
 const point=chat&&(StoryPlayback.active()||t>total())
  ? (t>total()?{kind:'gap',source:0}:StoryPlayback.position(t)):null;
 const frame=!exporting?StoryEditor.point():null;
 const overlay=chat&&!frame&&point?.kind!=='pause'&&o.interaction!==false?StoryPlayback.overlayAt(t,total()):null;
 const source=frame||point;
 const background=chat&&!o.transparent&&o.background!==false?StoryPlayback.backgroundFrame(source,realtime):null;
 if(exporting&&background&&!background.ready){
  if(realtime)return;
  throw Error('背景帧尚未就绪，请重试导出');
 }
 c.clearRect(0,0,1080,1920);
 c.save();
 if(!o.transparent && o.background!==false){
  const browseBG=['home','inbox'].includes(state.module)&&/^#[a-f0-9]{6}$/i.test(state.browseBackground||'')?state.browseBackground:'#101011';
  const chBrowse=state.module==='home'&&state.homeStyle==='ch'||state.module==='inbox'&&state.inboxStyle==='ch';
  const coBrowse=state.module==='home'&&state.homeStyle==='co'||state.module==='inbox'&&state.inboxStyle==='co';
  c.fillStyle=point?.kind==='gap'?'#000':chBrowse?CHStyle.background(state):coBrowse?COStyle.browseBackground(state):browseBG;
  c.fillRect(0,0,1080,1920);
  if(chat){
   c.save();
   if(!frame&&point?.kind==='pause'){
    const ramp=easeOut(point.offset/.24);
    const exit=point.pause.after==='end'?1:1-easeOut((point.offset-point.pause.duration+.24)/.24);
    if(ramp*exit>0)c.filter='blur('+12*ramp*exit+'px)';
   }
   if(background.image)c.drawImage(background.image,0,0);
   c.restore();
  }
 }
 if(chat){
  if(frame){
   if(o.nav)chatHeader(c,o.chromeStyle,o.avatars);
   if(o.input)chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);
  }else if(point?.kind==='pause'){
   if(o.interaction!==false){renderInteractionChat(c,t,point,o);StoryPlayback.renderPause(c,point,o,hit);}
   else {if(o.nav)chatHeader(c,o.chromeStyle,o.avatars);if(o.input)chatFooter(c,o.chromeStyle,o.quickRepliesVisible,o);}
  }else if(overlay){
   renderInteractionChat(c,t,point?{...point,pause:overlay.pause}:overlay,o);StoryPlayback.renderPause(c,overlay,o,hit);
  }else if(point?.kind!=='gap'){
   const plan=point?StoryPlayback.plan():null;
   const content=chatContent(plan,point);
   const chatTime=point?point.source-(point.kind==='a'?plan.baseStart:0):t;
   renderChat(c,chatTime,{...o,intro:content.intro&&o.intro,coOpening:content.intro},hit,content.messages,content.events);
  }
  if(!frame&&o.text!==false){
   const overlayText=StoryPlayback.overlayAt(t,total(),true);
   if(overlayText)StoryPlayback.renderPause(c,overlayText,o,hit);
  }
 }else if(state.module==='home')renderHome(c,t,o,hit);
 else if(state.module==='inbox')InboxList.draw(c,t,o,hit);
 else renderCreate(c,t,o);
 c.restore();
}
function renderInteractionChat(c,t,point,o){
 const p=point.pause;if(!p?.design?.showChat)return;
 const plan=StoryPlayback.plan();let underlying=point;
 if(point.kind==='pause'){
  const previous=plan.segments.filter(s=>!s.pause&&s.start<point.start).at(-1);
  if(!previous)return;
  underlying={...previous,source:previous.source+previous.end-previous.start-.001};
 }
 const content=chatContent(plan,underlying);
 const source=underlying.source??t;
 renderChat(c,source-(underlying.kind==='a'?plan.baseStart:0),{...o,nav:false,input:false,intro:false},undefined,content.messages,content.events);
}
// Pure time-based animation: scrubbing, PNG sequences and video share the same positions.
function easeOut(v){v=Math.max(0,Math.min(1,v));return 1-Math.pow(1-v,3)}
function entryProgress(t,event,duration=entryDuration()){return event.history||duration===0?1:easeOut((t-event.end)/duration)}
function richRuns(value){const runs=[];const pattern=/\*([^*]+)\*/g;let at=0,m;while((m=pattern.exec(value))){if(m.index>at)runs.push({text:value.slice(at,m.index),italic:false});runs.push({text:m[1],italic:true});at=pattern.lastIndex}if(at<value.length)runs.push({text:value.slice(at),italic:false});return runs}
function richFont(c,size,italic){c.font=`${italic?'italic ':''}${state.fontWeight||350} ${size}px ${typeof ScreenLocale==='undefined'?'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif':ScreenLocale.fontFamily(state,state.module)}`}
function richLines(c,value,max,size){const rows=[{runs:[],width:0}];function next(){rows.push({runs:[],width:0})}function add(value,italic){if(!value)return;let row=rows.at(-1);if(!row.runs.length)value=value.replace(/^ +/,'');if(!value)return;richFont(c,size,italic);const width=c.measureText(value).width;const last=row.runs.at(-1);if(last&&last.italic===italic){last.text+=value;last.width+=width}else row.runs.push({text:value,italic,width});row.width+=width}
for(const run of richRuns(value)){const tokens=run.text.match(/\n|[^\S\n]+|[^\s]+/gu)||[];for(const token of tokens){if(token==='\n'){next();continue}richFont(c,size,run.italic);const width=c.measureText(token).width;if(rows.at(-1).width+width<=max){add(token,run.italic);continue}if(/^\s+$/.test(token)){next();continue}if(width<=max){if(rows.at(-1).width)next();add(token,run.italic);continue}for(const ch of token){richFont(c,size,run.italic);if(rows.at(-1).width+c.measureText(ch).width>max)next();add(ch,run.italic)}}}return rows}
function paintRich(c,rows,x,y,size,colors=['#f1eef5','#b5b2b8']){rows.forEach((row,i)=>{let xx=x;for(const run of row.runs){richFont(c,size,run.italic);c.fillStyle=colors[run.italic?1:0];c.fillText(run.text,xx,y+i*size*1.45);xx+=run.width}})}
function voiceTab(c,x,y,icon,free){if(!icon&&!free)return;c.save();c.translate(x,y);c.scale(.85,.85);const w=icon&&free?139:icon?110:105;rr(c,0,0,w,58,[29,29,29,0],'#9785ff');if(icon){
// Reference: small inward wedge and two compact, bold sound arcs. No speaker box.
c.fillStyle='#171327';c.beginPath();c.moveTo(23,30);c.lineTo(29,24);c.lineTo(29,36);c.closePath();c.fill();c.strokeStyle='#171327';c.lineWidth=4.6;c.lineCap='round';[14,23].forEach(r=>{c.beginPath();c.arc(22,30,r,-.62,.62);c.stroke()})}
if(free)ScreenLocale.text(c,state,'chat',ScreenLocale.ui(state,'chat').free,icon?65:23,29,23,'#55448e',500,icon?65:75);c.restore()}

function keyboardAmount(t,sc){let amount=0;for(const event of sc){if(event.start>=event.end||t<event.start||t-event.end>=.28)continue;const rise=easeOut((t-event.start)/.22),fall=1-easeOut((t-event.end)/.28);amount=Math.max(amount,Math.min(rise,fall))}return amount}
// Fade a whole row before any of it crosses the top of the chat area.
function personFirstFade(y, top, fadeDistance=36){
 return Math.max(0,Math.min(1,(y-top)/fadeDistance));
}
function bubbleOffset(value){return Number.isFinite(value)?Math.max(-900,Math.min(state.bubbleAnchor==='safe'?390:24,value)):0}
function chatCopy(owner,key='text'){
 return ScreenLocale.copy(owner,key,ScreenLocale.locale(state,'chat'));
}
// Cache only stable text geometry. Media size can change as an image finishes
// decoding, so media stays in the per-layout cache.
let messageGeometry=new WeakMap();
document.fonts?.addEventListener('loadingdone',()=>{messageGeometry=new WeakMap();StoryEditor.render();draw();});
const eventOrderCache=new WeakMap();
function chatEventOrder(events){
 let cached=eventOrderCache.get(events);
 if(!cached){
  const key=i=>events[i].history?-Infinity:events[i].end;
  const indices=events.map((_,i)=>i).sort((a,b)=>{
   const ka=key(a),kb=key(b);
   return ka===kb?a-b:ka-kb;
  });
  cached={indices,ranks:new Map(indices.map((i,rank)=>[i,rank])),
   ends:indices.map(key),introFadeAt:indices.filter(i=>!events[i].history).map(i=>events[i].end)[2]};
  eventOrderCache.set(events,cached);
 }
 return cached;
}
function chatLayout(c,t,o,messages,sc,metrics=new Map()){
 let typing=-1;
 if(o.input)sc.forEach((event,i)=>{if(t>=event.start&&t<event.end)typing=i;});
 const personFirst=!o.styleSample&&state.personFirst===true;
 const limit=o.styleSample?0:state.bubbleLimit===undefined?(personFirst?3:0):(['1','2','3'].includes(String(state.bubbleLimit))?Number(state.bubbleLimit):0);
 const bubbleStyle=o.bubbleStyle??state.chatBubbleStyle;
 const ch=bubbleStyle==='ch';
 const co=bubbleStyle==='co',ct=bubbleStyle==='ct';
 const rounded=bubbleStyle==='translucent'||ch||co;
 const chromeStyle=o.chromeStyle??state.chatChromeStyle;
 const chHeader=chromeStyle==='ch',coHeader=chromeStyle==='co',ctHeader=chromeStyle==='ct';
 const showFree=state[chatFreeBadgeKey(o.chromeStyle)]===true;
 const showVoice=state.voiceBadge!==false;
 const kAmount=o.input?keyboardAmount(t,sc):0;
 const restingBase=o.input?chatInputRestingBase(o.chromeStyle,o.quickRepliesVisible):1830;
 const base=restingBase+(1215-restingBase)*kAmount;
 const anchor=!o.styleSample&&state.bubbleAnchor==='safe'?Math.min(base,RecognitionAppearance.safeBottom):base;
 const bottom=anchor+(o.styleSample?0:bubbleOffset(state.bubbleOffset)),top=o.nav?(coHeader?224:ctHeader?203:chHeader?192:145):50,font=state.fontSize*(co?1.15:1);
 const available=Math.max(0,bottom-top);
 const {indices:ordered,ranks,ends,introFadeAt}=chatEventOrder(sc);
 let low=0,high=ends.length;
 while(low<high){
  const mid=(low+high)>>>1;
  if(ends[mid]<=t)low=mid+1;
  else high=mid;
 }
 const visible=ordered.slice(limit?Math.max(0,low-limit):0,low);
 const opening=co&&o.coOpening!==false&&messages[ordered[0]]?.role==='char'?ordered[0]:-1;
 const grouped=co||Boolean(state.chatRoles?.length);
 const showNames=o.bubbles&&showChatSpeakerNames();
 const tailLines=o.styleSample?0:Math.floor(Number(state.historyTailLines)||0);
 const geometry=[font,state.fontWeight,ScreenLocale.fontFamily(state,state.module),bubbleStyle,showVoice,showFree,showNames,!!o.bubbles,tailLines].join('|');
 function measureMessage(i){
  const m=messages[i];
  let measure=metrics.get(m);
  if(!measure){
   const media=typeof ChatAttachments!=='undefined'&&ChatAttachments.isMedia(m);
   const copy=media?'':chatCopy(m);
   const geometryKey=geometry+'|'+m.role+'|'+m.type+'|'+Boolean(sc[i].history);
   const cached=media?null:messageGeometry.get(m);
   if(cached?.key===geometryKey&&cached.copy===copy){
    metrics.set(m,cached.measure);
    return cached.measure;
   }
   const dimensions=media?ChatAttachments.measure(m):null;
   const allRows=media?[]:co?COStyle.messageRows(c,copy,680,font):richLines(c,copy,ct?800:ch?742:rounded?716:696,font);
   const rows=sc[i].history&&tailLines>0?allRows.slice(-tailLines):allRows;
   const badge=!media&&m.role==='char'&&(showVoice||showFree)&&o.bubbles&&(!(ch||co||ct)||m.type==='text');
   const badgeSpace=rounded&&badge&&!co?(ch?64:84):0;
   const textHeight=co?Math.max(110,COStyle.textSpan(rows,font)+font+60):
    Math.max(90,rows.length*font*1.45+(ch?39:rounded?62:46));
   const speakerSpace=ct&&badge&&showNames?38:0;
   const bodyHeight=media?dimensions.height:m.type==='image'?480:m.type==='voice'?118:textHeight+speakerSpace;
   measure={rows,h:bodyHeight+badgeSpace,bodyHeight,badge,dimensions};
   metrics.set(m,measure);
   if(!media)messageGeometry.set(m,{key:geometryKey,copy,measure});
  }
  return measure;
 }
 const messageGap=ct||co?34:ch?33:48;
 const display=visible.filter(i=>!Number.isFinite(messages[i].bubbleEnd)||t<messages[i].bubbleEnd);
 function makeItem(i,index){
  const m=messages[i];
  const {rows,h,bodyHeight,badge,dimensions}=measureMessage(i);
  const speaker=m.role==='user'?null:chatSpeaker(m);
  const startsSpeaker=speaker&&(index===0||chatSpeakerKey(messages[display[index-1]])!==speaker.id);
  const name=speaker&&showNames?speaker.name:'';
  const head=ct&&badge?ctVoiceTabSize.height-ctVoiceTabSize.overlap:co&&badge?43:(badge&&!rounded)||name?46:0;
  const actions=co&&o.bubbles&&typing<0&&index===display.length-1&&i!==opening&&m.role==='char'&&m.type==='text';
  const height=h+head+messageGap+(actions?COStyle.actionSpace:0);
  const progress=entryProgress(t,sc[i]);
  const replacement=limit?sc[ordered[ranks.get(i)+limit]]:null;
  const retirement=replacement?(replacement.history?0:easeOut((replacement.end-t)/.2)):1;
  return {m,rows,h,bodyHeight,head,badge,dimensions,speaker,name,actions,height,showAvatar:!grouped||!speaker||startsSpeaker,
   alpha:progress*retirement,step:height*progress};
 }
 const items=[];
 let occupied=0;
 if(personFirst){
  display.forEach((i,index)=>items.push(makeItem(i,index)));
 }else{
  // Older, fully entered rows stack upward. Once the stack reaches the clip
  // edge, earlier settled rows can't affect visibility, hit testing or spans.
  const settled=t-entryDuration();
  for(let index=display.length-1;index>=0;index--){
   const i=display[index],item=makeItem(i,index);
   occupied+=item.step;
   items.push(item);
   if((sc[i].history||sc[i].end<=settled)&&bottom-occupied<=top)break;
  }
  items.reverse();
 }
 let oldestRowsClipped=false;
 if(personFirst){
  const rowHeight=row=>row.height;
  let height=items.reduce((sum,row)=>sum+rowHeight(row),0);
  while(items.length&&height>available){
   height-=rowHeight(items.shift());
   oldestRowsClipped=true;
  }
 }
 const intro=o.intro&&(limit||!oldestRowsClipped)?chatCopy(state,'intro'):'';
 const coIntro=intro&&coHeader?COStyle.introLayout(c,intro):null;
 const introFont=ch?CHStyle.introGeometry.font:30;
 const introWidth=ct?766:ch?CHStyle.introGeometry.textWidth:900;
 let introRows=intro&&!coIntro?wrap(c,ct?ScreenLocale.ui(state,'chat').intro+' '+intro:intro,introWidth,introFont):[];
 if(ct&&introRows.length>2)introRows=[introRows[0],fitChatLabel(c,introRows[1]+'…',introWidth,introFont)];
 const introHeight=coIntro?.height??(intro?(ct?introRows.length*40+74:Math.max(160,introRows.length*introFont*1.45+100)+16):0);
 if(personFirst)occupied=items.reduce((sum,item)=>sum+item.step,0);
 const introY=bottom-occupied-introHeight;
 const thirdArrival=introHeight&&limit?introFadeAt:undefined;
 const introAlpha=thirdArrival===undefined?1:1-easeOut((t-thirdArrival)/(entryDuration()||.2));
 let rowTop=bottom-occupied;
 for(const item of items){
  item.y=rowTop+item.head;
  rowTop+=item.step;
 }
 return {items,typing,kAmount,base,bottom,top,font,available,personFirst,introRows,coIntro,introHeight,introY,introAlpha,occupied,rounded,ch,co,ct,coHeader,ctHeader,showFree,showVoice};
}
function renderChat(c,t,o,hit,messages=state.messages,sc=schedule()){
const {items,typing,kAmount,base,bottom,top,font,available,introRows,coIntro,introHeight,introY,introAlpha,occupied,rounded,ch,co,ct,coHeader,ctHeader,showFree,showVoice}=chatLayout(c,t,o,messages,sc);
const ctBackdrop=!o.transparent&&o.background!==false&&((ct&&(o.bubbles&&items.length||introHeight))||(ctHeader&&o.input&&!kAmount))
 ?captureCtBackdrop(c):null;
if(introHeight&&introAlpha>0&&introY+introHeight>top){
 const clipBottom=Math.min(base,bottom-occupied);
 if(clipBottom>top){
  c.save();c.beginPath();c.rect(0,top,1080,clipBottom-top);c.clip();c.globalAlpha=introAlpha;
  if(coIntro)COStyle.chatIntro(c,introY,coIntro);
  else if(ch){
   const {textX,font:introFont}=CHStyle.introGeometry;
   CHStyle.frostIntro(c,introY,introHeight-32,!o.transparent&&o.background!==false);
   text(c,CHStyle.copy(state,'chat').intro,textX,introY+50,35,'#f3f2f4','600');
   paintRich(c,introRows.map(row=>({runs:[{text:row,italic:true,width:0}]})),textX,introY+96,introFont,['#f1f1f2','#bfc0c3']);
  }else if(ct){
   paintCtGlass(c,ctBackdrop,124,introY,832,introHeight-24,32,state.bubbleOpacity/100,true);
   introRows.forEach((row,i)=>text(c,row,157,introY+48+i*40,30,'#e1e1e3'));
  }else{
   rr(c,56,introY,968,introHeight-32,28,`rgba(17,17,20,${state.bubbleOpacity/100})`);
   text(c,ScreenLocale.ui(state,'chat').intro,88,introY+52,35,'#fff','600');
   lines(c,chatCopy(state,'intro'),88,introY+100,900,30,'#b5b2b8');
  }
  c.restore();
 }
}
c.save();c.beginPath();c.rect(0,top,1080,available);c.clip();
for(const {m,rows,h,bodyHeight,badge,dimensions,speaker,name,actions,showAvatar,alpha:alphaIn,y} of items){
if(alphaIn<=0||y+h+(actions?COStyle.actionSpace:0)+20<=top||y-70>=bottom)continue
const isUser=m.role==='user';
const avatarEnabled=!ct&&state[isUser?'userAvatarVisible':'characterAvatarVisible']!==false
 &&o.messageAvatars?.[isUser?'user':'char']!==false;
const w=dimensions?.width??(m.type==='text'?Math.min(ct?872:ch?804:co?750:rounded?792:760,Math.max(ch?(badge?235:125):co?(badge?180:104):rounded?(badge?226:164):140,...rows.map(row=>row.width+(ct?72:ch?62:co?68:rounded?76:64)))):m.type==='image'?650:440);
const x=ct?(isUser?1032-w:48):isUser?(avatarEnabled?(co?926:940):1048)-w:avatarEnabled?(co?169:154):32;
c.save();c.globalAlpha=alphaIn;
if(hit&&o.bubbles&&y<bottom&&y+h>top)hit({x,y:Math.max(y,top),w,h:Math.min(y+h,bottom)-Math.max(y,top)});
if(o.bubbles){
const opacity=(isUser?state.userOpacity:state.bubbleOpacity)/100;
const alpha=co?1-(1-opacity)**2.3:ch?1-(1-opacity)**1.75:opacity;
const radius=ct?(isUser?42:[42,42,36,26]):ch?31:co?(isUser?48:[47,47,47,13]):rounded?(isUser?[40,18,40,40]:[18,40,40,40]):[isUser?30:0,isUser?0:30,30,30];
const color=ch?(isUser?'248,248,249':'50,53,56'):co?(isUser?'43,43,44':'87,83,78'):rounded?(isUser?'70,54,173':'21,20,25'):(isUser?'77,58,187':'17,17,20');
if(!dimensions){
 if(ct)paintCtGlass(c,ctBackdrop,x,y,w,h,radius,opacity,isUser);
 else rr(c,x,y,w,h,radius,`rgba(${color},${alpha})`);
}
if(badge){
 if(co&&m.type==='text')COStyle.voice(c,x+34,y-40,showVoice,showFree);
 else if(ch)CHStyle.voice(c,x+30,y+bodyHeight+1,showVoice,showFree,chatCopy(m));
 else if(ct)ctVoiceTab(c,x+36,y-ctVoiceTabSize.height+ctVoiceTabSize.overlap,showVoice,showFree,ctBackdrop);
 else if(rounded)translucentBubbleBadge(c,x+36,y+bodyHeight,w-72,showVoice,showFree,chatCopy(m));
 else voiceTab(c,x+28,y-37,showVoice,showFree);
}
if(name){
 const nameX=x+(ct?36:badge&&(!rounded||co)?156:16);
 const nameY=ct&&badge?y+42:y-14;
 text(c,fitChatLabel(c,name,540,30,'600'),nameX,nameY,30,'#f6edf9','600');
}
if(dimensions){
 const attachmentHit=hit&&((box)=>{
  const clipTop=Math.max(box.y,top),clipBottom=Math.min(box.y+box.h,bottom);
  if(clipBottom>clipTop)hit({...box,y:clipTop,h:clipBottom-clipTop});
 });
 ChatAttachments.paint(c,m,x,y,w,bodyHeight,attachmentHit);
}
else if(m.type==='image'){if(m.image)pic(c,m.image,x+12,y+12,w-24,bodyHeight-24,20);else text(c,'请上传消息图片',x+36,y+90,32,'#9b94ab')}
else if(m.type==='voice'&&co){COStyle.voice(c,x+31,y+31,true,false);}
else if(m.type==='voice'&&ch){CHStyle.voice(c,x+30,y+34,true,false,chatCopy(m));}
else if(m.type==='voice'&&ct){ctVoiceTab(c,x+36,y+34,true,false,ctBackdrop);text(c,'0:08',x+138,y+72,30,'#ddd');}
else if(m.type==='voice'){text(c,'◖))',x+28,y+73,38,'#b8a5ff');for(let k=0;k<22;k++){const hh=14+Math.abs(Math.sin(k*2.4))*42;rr(c,x+124+k*9,y+59-hh/2,4,hh,2,'#a795e9')}text(c,'0:08',x+w-80,y+75,25,'#bbb')}
else {richFont(c,font,false);const metrics=c.measureText('Hg'),ascent=metrics.actualBoundingBoxAscent||font*.75,descent=metrics.actualBoundingBoxDescent||font*.2;const inkHeight=(co?COStyle.textSpan(rows,font):(rows.length-1)*font*1.45)+ascent+descent;
 const baseline=y+(bodyHeight-inkHeight)/2+ascent;
 if(co)COStyle.paintMessage(c,rows,x+34,baseline,font);
 else if(ct){
  c.shadowColor='rgba(0,0,0,.64)';c.shadowBlur=4;c.shadowOffsetY=1;
  paintRich(c,rows,x+36,baseline+(badge&&name?22:0),font,['#fafafa','#c8c8cb']);
  c.shadowColor='transparent';
 }else paintRich(c,rows,x+(ch?31:rounded?36:30),baseline,font,ch?(isUser?['#17171a','#535358']:['#f2f2f5','#b8b9be']):undefined);
}
if(actions)COStyle.messageActions(c,x,y+bodyHeight+15);
}if(o.avatars&&avatarEnabled&&showAvatar){
 const avatar=isUser?state.userAvatar:speaker.avatar;
 const crop=isUser?state.imageCrops?.userAvatar:speaker.crop;
 const side=co?103:ch?90:88;
 pic(c,avatar,isUser?(co?944:964):(co?45:32),y,side,side,co?30:ch?18:16,crop);
}c.restore()}
c.restore();if(o.nav)chatHeader(c,o.chromeStyle,o.avatars);
if(o.input){if(kAmount>0){let draft='';if(typing>=0){const m=messages[typing],event=sc[typing];const chars=[...chatCopy(m)];draft=chars.slice(0,Math.floor((t-event.start)/(event.end-event.start)*chars.length)).join('')}c.save();c.translate(0,540*(1-kAmount));keyboard(c,draft,o.chromeStyle);c.restore()}else chatFooter(c,o.chromeStyle,o.quickRepliesVisible,{...o,ctBackdrop})}
if(coHeader&&o.nav&&!o.styleSample&&!kAmount&&state.coChatMore===true)COStyle.more(c);
}
function renderHome(c,t,o,hit){if(state.homeStyle==='ch')CHStyle.drawHome(c,t,o,hit);else if(state.homeStyle==='co')COStyle.drawHome(c,t,o,hit);else HomeExplore.draw(c,t,o,hit)}
function renderCreate(c,t,o){
 const ui=ScreenLocale.ui(state,'create');
 const label=(value,x,y,size=34,color='#eee',weight=400,width=980,align='left')=>ScreenLocale.text(c,state,'create',value,x,y,size,color,weight,width,align);
 const progress=Math.min(1,t/Math.max(1,total()*.8));
 const name=[...state.character].slice(0,Math.floor(progress*[...state.character].length*4)).join('');
 const intro=[...state.intro].slice(0,Math.floor(Math.max(0,progress-.2)/.45*[...state.intro].length)).join('');
 const greeting=[...state.greeting].slice(0,Math.floor(Math.max(0,progress-.65)/.35*[...state.greeting].length)).join('');
 c.save();c.beginPath();c.rect(0,o.nav?220:30,1080,o.input?1510:1850);c.clip();
 c.translate(0,-Math.max(0,progress-.65)*950);
 label(ui.avatar,50,290,36,'#eee',600);pic(c,state.avatar,55,330,240,240,26,state.imageCrops?.avatar);
 text(c,'✧',482,433,70,'#c4b0ff');label(ui.generate,510,502,30,'#eee',400,300,'center');
 text(c,'⇧',823,433,70);label(ui.upload,850,502,30,'#eee',400,300,'center');
 label(ui.name,50,650,36,'#eee',600);rr(c,45,683,990,108,18,'#202023');
 label(name||ui.namePlaceholder,76,752,35,name?'#fff':'#777',400,925);
 label(ui.nameHint,55,838,25,'#777');label(ui.gender,50,930,36,'#fff',600);
 ['Male','Female','Non-binary'].forEach((gender,i)=>{
  const chosen=gender===state.gender;rr(c,45+i*333,966,311,83,16,chosen?'#44385f':'#222225');
  label(ui[['male','female','nonbinary'][i]],200+i*333,1020,31,chosen?'#d1bcff':'#ddd',400,277,'center');
 });
 label(ui.intro,50,1154,36,'#fff',600,465);label(ui.public,1025,1154,27,'#888',400,480,'right');
 rr(c,45,1190,990,248,18,'#202023');
 wrap(c,intro||ui.descriptionPlaceholder,930,32).slice(0,4).forEach((line,i)=>label(line,75,1250+i*46.4,32,intro?'#eee':'#777',400,930));
 label(ui.greeting,50,1520,36,'#fff',600);pic(c,state.avatar,50,1565,85,85,15,state.imageCrops?.avatar);
 rr(c,160,1565,865,240,22,'#222225');
 wrap(c,greeting||ui.greetingPlaceholder,795,32).slice(0,4).forEach((line,i)=>label(line,192,1625+i*46.4,32,greeting?'#eee':'#777',400,795));
 c.restore();
 if(o.nav){rr(c,0,0,1080,218,0,'#111');status(c);text(c,'×',45,162,55);label(ui.basic,540,153,37,'#fff',600,760,'center');text(c,'▣',987,156,42);}
 if(o.input){rr(c,0,1730,1080,190,0,'#111');rr(c,55,1770,970,100,50,progress>=1?'#aa92f5':'#38373d');label(ui.saveNext,540,1835,34,progress>=1?'#1d152d':'#aaa',600,895,'center');homebar(c);}
}
let bubbleHits=[],bubbleDrag=null;
// Keep all composition coordinates at 1080 × 1920; only the interactive canvas
// uses a lighter backing store. Export/cover canvases keep their requested size.
function resizePreview(){
 if(!canvas.clientWidth||!canvas.clientHeight)return false;
 const cssWidth=Math.min(canvas.clientWidth,canvas.clientHeight*9/16);
 const width=Math.max(360,Math.min(1080,Math.round(cssWidth*Math.min(2,devicePixelRatio||1)/9)*9));
 if(canvas.width===width)return false;
 canvas.width=width;canvas.height=width*16/9;
 ctx.setTransform(width/1080,0,0,width/1080,0,0);
 return true;
}
new ResizeObserver(()=>{if(editorReady&&resizePreview())draw();}).observe(canvas);
function draw(){
 if(!exporting && playing && StoryPlayback.waiting())return;
 if(!exporting){
  const frame=StoryEditor.point();
  if(state.module==='call')CallStudio.syncMedia(time,playing);
  else if(frame?.kind==='clip')ProjectMedia.sync(frame.assetId,frame.source,false,false);
  else if(frame?.kind==='b'){BackgroundMedia.pause();StoryMedia.sync(frame.source,false,false)}
  else if(frame){StoryMedia.pause();BackgroundMedia.syncSource(frame.source,false,false)}
  else StoryPlayback.sync(time,playing&&state.module==='chat');
  InteractionDesign.sync(time,playing&&state.module==='chat');
 }
 if($('#exportDialog').open){Workspace.paintExport();return;}
 bubbleHits=[];
 const browsing=typeof PreviewBrowse!=='undefined'&&!exporting&&!playing?PreviewBrowse.offset():undefined;
 render(ctx,time,{...compositionOpts(),previewScroll:browsing},box=>bubbleHits.push(box));
 StoryEditor.paintGuide(ctx);
 if(bubbleDrag){
  ctx.save();ctx.strokeStyle='#c7afff';ctx.lineWidth=4;ctx.setLineDash([14,9]);
  const safeBottom=RecognitionAppearance.safeBottom;
  ctx.beginPath();ctx.moveTo(20,safeBottom);ctx.lineTo(1060,safeBottom);ctx.stroke();
  text(ctx,'底部遮挡参考线',32,safeBottom+50,31,'#e5d7ff','600');ctx.restore();
 }
}
function previewPoint(event){
 const rect=canvas.getBoundingClientRect();
 const width=canvas.clientWidth,height=canvas.clientHeight;
 const scale=Math.min(width/1080,height/1920);
 return {x:(event.clientX-rect.left-canvas.clientLeft-(width-1080*scale)/2)/scale,
         y:(event.clientY-rect.top-canvas.clientTop-(height-1920*scale)/2)/scale};
}
function onBubble(point){
 return bubbleHits.some(box=>point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h);
}
canvas.addEventListener('pointerdown',event=>{
 if(presetPreviewPage||exporting||bubbleDrag||!event.isPrimary||event.button!==0||state.module!=='chat')return;
 const point=previewPoint(event);
 const hit=bubbleHits.findLast(box=>point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h);
 if(hit?.attachment)return;
 if(hit?.group){
  const pause=hit.pause;
  if(pause){StoryEditor.startLayer(event,hit,pause,point);return}
 }
 if(!onBubble(point))return;
 stop();
 bubbleDrag={pointer:event.pointerId,y:point.y,offset:bubbleOffset(state.bubbleOffset)};
 canvas.setPointerCapture(event.pointerId);
 canvas.style.cursor='grabbing';draw();
});
function attachmentAt(point){
 return bubbleHits.findLast(box=>box.attachment&&point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h);
}
canvas.addEventListener('click',event=>{
 if(presetPreviewPage||exporting||state.module!=='chat')return;
 const hit=attachmentAt(previewPoint(event));
 if(!hit)return;
 if(hit.step)StoryEditor.stepAttachment(hit.attachment,hit.step);
 else ChatAttachments.play(hit.attachment);
});
canvas.addEventListener('pointermove',event=>{
 const point=previewPoint(event);
 if(StoryEditor.moveLayer(event,point))return;
 if(!bubbleDrag){canvas.style.cursor=['home','inbox'].includes(state.module)?'grab':attachmentAt(point)?'pointer':onBubble(point)?'grab':'';return}
 if(event.pointerId!==bubbleDrag.pointer)return;
 state.bubbleOffset=bubbleOffset(Math.round(bubbleDrag.offset+point.y-bubbleDrag.y));
 draw();
});
function finishBubbleDrag(event){
 if(StoryEditor.endLayer(event))return;
 if(event.pointerId!==bubbleDrag?.pointer)return;
 if(event.type==='pointerup')persist();
 else state.bubbleOffset=bubbleDrag.offset;
 bubbleDrag=null;canvas.style.cursor='';StoryEditor.render();draw();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finishBubbleDrag);
function playbackSpeed(){return $('#exportDialog').open?1:Number($('#speed').value)||1}
function startPlayback(start,end){
 if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();
 if(state.module==='call')CallStudio.ready(start,end);
 else StoryPlayback.checkAssets(start,end);
 time=start;
 playing=true;
 last=0;
 if(!playFrame)playFrame=requestAnimationFrame(frame);
 sync();
}
function frame(now){
 playFrame=0;
 if(playing&&!exporting){
  const range=Workspace.exportPreviewRange();
  const end=range?.end??total();
  const next=time+(last?Math.min(.2,(now-last)/1000)*playbackSpeed():0);
  if(next>=end){time=end;stop();}
  else if(last)time=state.module==='call'?CallStudio.guard(time,next):StoryPlayback.guardPlayback(time,next);
  sync();
 }
 if(playing&&!exporting){last=now;playFrame=requestAnimationFrame(frame);}
}
// Keep native file dialogs and project history on their existing controls.
// On compact screens only, present the less frequent actions in a disclosure.
function setupProjectMenu() {
  const compact = matchMedia("(max-width:1019px)");
  const toggle = $("#projectMenu"), files = $("#projectFiles"), history = $("#historyList");
  function setMenu(show, restore = false) {
    files.hidden = compact.matches && !show;
    toggle.setAttribute("aria-expanded", String(show));
    if (restore) toggle.focus({preventScroll:true});
  }
  function arrange() {
    toggle.hidden = !compact.matches;
    if (compact.matches) files.prepend(history);
    else $(".project-label").append(history);
    setMenu(false);
  }
  arrange();
  compact.addEventListener("change", arrange);
  toggle.onclick = () => setMenu(files.hidden);
  document.addEventListener("click", event => {
    if (!compact.matches || files.hidden || toggle.contains(event.target)) return;
    if (files.contains(event.target) && !event.target.closest("button")) return;
    setMenu(false, files.contains(document.activeElement));
  });
  document.addEventListener("focusin", event => {
    if (compact.matches && !files.hidden && !files.contains(event.target) && !toggle.contains(event.target))
      setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (!compact.matches || files.hidden || event.key !== "Escape") return;
    event.preventDefault();
    setMenu(false, true);
  });
}
setupProjectMenu();

const moduleButtons=$$('.studio-modules button[data-module]');
for(const button of moduleButtons)button.onclick=()=>{
 if(exporting||button.dataset.module===state.module)return;
 stop();
 // Reset clocks before building the next module's inspector and timeline.
 time=0;selected=-1;
 Workspace.switchModule(button.dataset.module);
 editor();
 persist();
 sync();
};

$('#play').onclick=()=>{
 if(exporting)return;
 Workspace.returnPreview();
 StoryEditor.clearPreview();
 if(playing){stop();sync();return;}
 const end=total();
 try{startPlayback(time>=end?0:time,end);}catch(error){toast(error.message);}
};
$('#seek').oninput=e=>{if(exporting)return;if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();Workspace.returnPreview();StoryEditor.clearPreview();stop();time=Number(e.target.value);sync()};$('#tracks').onclick=e=>{if(exporting)return;const b=e.target.closest('[data-jump]');if(b){stop();Workspace.returnPreview();PreviewBrowse.reset();selected=Number(b.dataset.jump);time=state.module==='chat'?schedule()[selected].end+(schedule()[selected].history?0:entryDuration()):0;editor();sync()}};$('#projectName').oninput=e=>{state.name=e.target.value;queueDraftSave()};$('#projectName').onchange=flushDraftSave;
$$('[data-preset]').forEach(b=>b.onclick=()=>{const p=b.dataset.preset,clean=p==='transparent';$('#exportScope').value=clean&&state.module==='chat'?'chat':'full';$('#transparent').checked=clean;['showNav','showInput','showIntro'].forEach(id=>$('#'+id).checked=!clean);$('#showBubbles').checked=$('#showAvatars').checked=true;$('#format').value=clean?'mov':p==='record'?'video':'png';resetExportResult();$$('[data-preset]').forEach(x=>x.classList.toggle('active',x===b));Workspace.setCurrentPreset(false);exportView=true;exportSettings();saveExportSettings()});
function exportInterval(){
 const duration=total();
 const callMov=state.module==='call'&&$('#format').value==='mov';
 return $('#range').value==='custom'
  ? {start:$('#rangeStart').valueAsNumber,end:callMov?$('#rangeEnd').valueAsNumber:Math.min(duration,$('#rangeEnd').valueAsNumber)}
  : {start:0,end:duration};
}
function resetExportResult(){
 window.exportFiles.clear();
 $('#progress').hidden=true;
 $('#progress').value=0;
 $('#exportStatus').textContent='确认预览和设置后，点击导出生成文件。';
}
function exportSettings(changed){
 if(state.module!=='call'&&$('#format').value==='video'&&$('#transparent').checked){
  if(changed==='format')$('#transparent').checked=false;
  else $('#format').value='mov';
 }
 if(state.module==='call'){ $('#exportScope').value='full'; $('#transparent').checked=false; if(!['video','png','mov'].includes($('#format').value))$('#format').value='video'; }if($('#exportScope').value==='chat'){$('#showNav').checked=false;$('#showInput').checked=false;$('#showIntro').checked=false}$('#customRange').hidden=$('#range').value!=='custom';const f=$('#format').value;
 const callMov=state.module==='call'&&f==='mov';
 const timerOnly=callMov&&$('#callMovLayer').value==='timer';
 $('#callMovLayerRow').hidden=!callMov;
 $('#hideCallTimer').disabled=timerOnly;
 if(f==='mov')$('#transparent').checked=true;$('#exportBtn').textContent=state.module==='call'&&f==='video'?'↓ 录制并导出 MP4':{png:'↓ 导出当前帧 PNG',sequence:'↓ 导出全部 PNG 序列',video:'↓ 导出视频',mov:'↓ 导出透明 MOV'}[f];$('#exportNote').textContent=callMov?'ProRes 4444 · 透明无声。只导出所选通话片段，不需要视频。自定义范围会裁到该片段。':f==='mov'?'ProRes 4444 · 带 Alpha 通道 · 无音频。仅导出勾选的界面元素；用于剪辑软件叠加。首次需下载约 32 MB 本机编码组件；MOV 可能无法在浏览器内预览。':f==='video'&&state.module==='call'?'导出 9:16 MP4，包含已选的对白或视频原声，以及启用的来电和结束音。':f==='video'?'视频实时录制，包含背景视频原声（如有）。优先导出 MP4；浏览器不支持时明确使用 WebM。需要透明背景请选择 MOV · Alpha。':f==='sequence'?'按所选时间范围逐帧生成透明 PNG，打包为 ZIP。可导入剪辑软件作为图像序列。':'当前时间点导出 PNG。透明背景保留 Alpha 通道，可直接叠加到视频上。';Workspace.updateExportControls();StoryEditor.render();draw()}
const exportIds=['exportScope','format','resolution','fps','range','rangeStart','rangeEnd','transparent','showNav','showBubbles','showAvatars','showInput','showIntro','crop','hideCallTimer','callMovLayer'];function restoreExportSettings(options){
 for(const id of exportIds){
  if(!Object.hasOwn(options??{},id))continue;
  const field=$('#'+id), value=options[id];
  if(field.type==='checkbox'){if(typeof value==='boolean')field.checked=value;}
  else if(field.tagName==='SELECT'){
   if([...field.options].some(option=>option.value===String(value)))field.value=String(value);
  }else if(value!==''&&Number.isFinite(Number(value)))field.value=String(value);
 }
}
function saveExportSettings(){
 const options=Object.fromEntries(exportIds.map(id=>{const e=$('#'+id);return [id,e.type==='checkbox'?e.checked:e.value]}));
 state.moduleExport??={};
 state.moduleExport[state.module]=options;
 if(state.module==='chat')state.exportOptions=options; // Legacy chat projects.
 persist();
}
$$('.export input,.export select').forEach(el=>el.onchange=()=>{resetExportResult();exportSettings(el.id);saveExportSettings()});
function download(blob,name){if(cancelled)return;return window.exportFiles.present(blob,name)}
$('#saveProject').onclick=async()=>{
 if(exporting)return;
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<div class="paneltitle"><h2 id="saveProjectTitle">保存项目</h2><button type="button">关闭</button></div><p role="status"></p><div></div>';
 dialog.setAttribute('aria-labelledby','saveProjectTitle');
 // Frame's sandbox does not allow native form submission.
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{window.exportFiles.clear();dialog.remove();},{once:true});
 document.body.append(dialog);
 const project=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
 try{
  await window.exportFiles.present(project,safeName()+'.polybuzz.json',dialog.lastElementChild,dialog.querySelector('[role=status]'));
  dialog.showModal();
 }catch(error){dialog.remove();toast(error.message);}
};$('#loadProject').onclick=()=>{if(BackgroundMedia.busy){toast('请先完成或取消识别');return}$('#projectFile').click()};
function validate(v){
 if(v?.chatTitle!=null&&typeof v.chatTitle!=='string')throw Error('聊天标题无效');
 if(v?.chatRoles!=null&&(!Array.isArray(v.chatRoles)||v.chatRoles.some(role=>
   !role||typeof role.id!=='string'||!/^npc-[a-f0-9-]+$/.test(role.id)||
   typeof role.name!=='string'||!role.name.trim()||typeof role.avatar!=='string'||
   (role.avatar&&!/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,/.test(role.avatar)))||
   new Set(v.chatRoles.map(role=>role.id)).size!==v.chatRoles.length))throw Error('聊天角色无效');
 if(v?.version!==1||!['chat','home','inbox','create','call'].includes(v.module)||!Array.isArray(v.messages)||!Array.isArray(v.cards)||v.messages.length>200||v.cards.length>100)throw Error('不是有效的 PolyBuzz V0.1 项目');for(const m of v.messages){if(m.at!=null&&(!Number.isFinite(m.at)||m.at<0||m.at>3600))throw Error('气泡时间必须在 0–3600 秒内');if(typeof m.text!=='string'||!['user','char'].includes(m.role)||!['text','voice','image','video'].includes(m.type)||!['type','pop'].includes(m.mode)||!Number.isFinite(m.delay)||m.delay<0||!Number.isFinite(m.cps)||m.cps<1)throw Error('项目消息字段无效')}for(const k of ['name','character','intro','greeting'])if(typeof v[k]!=='string')throw Error('项目字段不完整');for(const src of [v.avatar,v.userAvatar,v.background,...v.cards.map(x=>x.image),...v.messages.map(x=>x.image)])if(src&&!/^assets\/[\w.-]+$|^data:image\/(png|jpeg|webp);base64,/.test(src))throw Error('项目图片必须为内嵌图片或内置素材');return {...initial,...v,...ScreenLocale.normalize(v),chatChromeStyle:CHStyle.kind(v.chatChromeStyle),chatBubbleStyle:CHStyle.kind(v.chatBubbleStyle),coChatMore:v.coChatMore===true,coFreeBadge:v.coFreeBadge===true,homeStyle:CHStyle.browseKind(v.homeStyle),inboxStyle:CHStyle.browseKind(v.inboxStyle),coHomeFilterOpen:v.coHomeFilterOpen===true,chFreeBadge:v.chFreeBadge===true,chatQuickRepliesVisible:v.chatQuickRepliesVisible!==false,introLocales:ScreenLocale.copyVersions(v,'intro'),freeBadge:v.freeBadge===true,translucentFreeBadge:v.translucentFreeBadge===true,inboxRows:InboxList.normalize(v.inboxRows),browseBackground:/^#[a-f0-9]{6}$/i.test(v.browseBackground||'')?v.browseBackground:'#101011',story:StoryModel.normalize(v.story),bubbleOpacity:Math.max(0,Math.min(100,Number.isFinite(v.bubbleOpacity)?v.bubbleOpacity:78)),userOpacity:Math.max(0,Math.min(100,Number.isFinite(v.userOpacity)?v.userOpacity:82)),enterDuration:Math.max(0,Math.min(1.5,Number.isFinite(v.enterDuration)?v.enterDuration:0.45)),history:Math.max(0,Math.min(v.messages.length,Math.floor(v.history)||0)),fontWeight:[300,350,400,500].includes(Number(v.fontWeight))?Number(v.fontWeight):350,fontSize:Math.min(60,Math.max(22,Number(v.fontSize)||34)),duration:Math.min(120,Math.max(1,Number(v.duration)||(v.module==='home'?HomeExplore.playbackDefaults.duration:12))),hold:Math.min(60,Math.max(0,Number(v.hold)||0))}}
function resetProjectView(){
 if(typeof PreviewBrowse!=='undefined')PreviewBrowse.reset();
 stop();
 time=0;
 selected=-1;
 exportView=false;
 StoryEditor.reset();
 Workspace.reset();
 editor();
 update();
}
function openProject(next,{presetModule,newDraft=false}={}){
 ScreenLanguage.cancel();
 if(state.videoName || BackgroundMedia.loaded)BackgroundMedia.clear(true,true);
 state=HomeLocale.refresh(next);
 ProjectMedia.normalize();
 ProjectMedia.migrateBackground(presetModule);
 if(newDraft)ProjectHistory.reset();
 resetProjectView();
 return Promise.all([BackgroundMedia.restore(),StoryMedia.restore(),ProjectMedia.restore()]);
}
$('#projectFile').onchange=async e=>{
 try{
  const file=e.target.files[0];
  if(!file)return;
  if(file.size>60*1024*1024)throw Error('项目文件超过 60 MB');
  const project=validate(JSON.parse(await file.text()));
  await openProject(project,{newDraft:true});
  toast('项目已载入');
 }catch(err){toast('无法打开：'+err.message)}
 finally{e.target.value=''}
};
function safeName(){return (state.name||'polybuzz').replace(/[\\/:*?"<>|]/g,'_').slice(0,80)}
function alphaBounds(context){
 const d=context.getImageData(0,0,1080,1920).data;
 let x1=1080,y1=1920,x2=-1,y2=-1;
 for(let y=0;y<1920;y++)for(let x=0;x<1080;x++)if(d[(y*1080+x)*4+3]>0){
  x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);
 }
 return x2<0?null:{x:x1,y:y1,w:x2-x1+1,h:y2-y1+1};
}
function outputCanvas(t,o,crop=false){const c=document.createElement('canvas');c.width=1080;c.height=1920;render(c.getContext('2d'),t,o);let source=c;if(crop){
 const bounds=alphaBounds(c.getContext('2d'));
 if(!bounds)throw Error('当前帧没有可见内容，请移动时间轴后导出');
 const {x,y,w,h}=bounds;
 source=document.createElement('canvas');source.width=w;source.height=h;
 source.getContext('2d').drawImage(c,x,y,w,h,0,0,w,h);
}
const ratio=Number($('#resolution').value)/1080;if(ratio===1)return source;const scaled=document.createElement('canvas');scaled.width=Math.round(source.width*ratio);scaled.height=Math.round(source.height*ratio);scaled.getContext('2d').drawImage(source,0,0,scaled.width,scaled.height);return scaled}
// Static overlay: never visit the timeline, media, typed text or interaction layers.
// Keep the full canvas for pixel-aligned compositing, independent of crop/format.
function chatUiCanvas(){
 const canvas=document.createElement('canvas');
 canvas.width=1080;
 canvas.height=1920;
 const context=canvas.getContext('2d');
 const style=state.chatChromeStyle;
 chatHeader(context,style,false,false);
 chatFooter(context,style,false,{transparent:true,shade:false});
 return canvas;
}
$('#exportUiPng').onclick=async()=>{
 if(!['chat','call'].includes(state.module)||exporting||bubbleDrag)return;
 Workspace.stopCallOverlayPreview();
 const ui=state.module==='call'?CallStudio.connectedUi(time,{hideTimer:$('#hideCallTimer').checked&&!$('#hideCallTimer').disabled}):null;
 stop();
 resetExportResult();
 exporting=true;
 const button=$('#exportUiPng');
 button.disabled=true;
 $('#exportBtn').disabled=true;
 try{
  let canvas;
  if(ui){
   canvas=document.createElement('canvas');
   canvas.width=1080;
   canvas.height=1920;
   ui.paint(canvas.getContext('2d'));
  }else canvas=chatUiCanvas();
  const name=safeName()+(ui?'-'+ui.label.replace(' · ','-'):'')+'-UI.png';
  await window.exportFiles.present(await blobCanvas(canvas),name);
 }catch(error){
  $('#exportStatus').textContent=error.message;
  toast(error.message);
 }finally{
  exporting=false;
  button.disabled=false;
  $('#exportBtn').disabled=false;
  sync();
 }
};
const blobCanvas=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG 编码失败')),'image/png'));
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});function crc32(a){let c=0xffffffff;for(const b of a)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){let chunks=[],central=[],offset=0,cdSize=0;for(const f of files){const name=new TextEncoder().encode(f.name),data=f.data,crc=crc32(data),local=new Uint8Array(30+name.length),v=new DataView(local.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);local.set(name,30);chunks.push(local,data);const centralPart=new Uint8Array(46+name.length),d=new DataView(centralPart.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);centralPart.set(name,46);central.push(centralPart);cdSize+=centralPart.length;offset+=local.length+data.length}const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,cdSize,true);v.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/zip'})}
async function readyAssets(){
 const images=state.module==='call'?CallStudio.plan().segments.map(clip=>CallStudio.visual(clip.start).portrait):
  state.module==='home'?state.cards.map(card=>card.image):
  state.module==='inbox'?(state.inboxRows||[]).map(row=>row.image):
  state.module==='create'?[state.avatar]:[state.avatar,state.userAvatar,state.background,
   ...(state.chatRoles||[]).map(role=>role.avatar),
   ...[...state.messages,...(state.story?.bMessages||[]),...ProjectMedia.clips().flatMap(clip=>clip.messages||[])]
    .flatMap(message=>[...ChatAttachments.images(message),message.type==='video'?ChatAttachments.poster(message):null]),
   ...ProjectMedia.clips().map(clip=>ProjectMedia.find(clip.assetId)?.image)];
 await Promise.all([...new Set(images.filter(Boolean))].map(src=>{
  imageFor(src);
  return cache.get(src).decode().catch(()=>{throw Error('图片加载失败，请重新上传相关素材')});
 }));
}
let cancelVideoExport = null;
async function video(start,end,o,fps, internal){
 if(o.transparent)return exportAlphaMOV(start,end,o,fps);
 if(!window.MediaRecorder)throw Error('此浏览器不支持视频导出，请使用 PNG 序列');
 const isCall=state.module==='call';
 const formats=isCall?['video/mp4;codecs=avc1.420028','video/webm;codecs=vp9','video/webm','video/mp4']:
   ['video/mp4;codecs=avc1.42001E','video/mp4','video/webm;codecs=vp9','video/webm'];
 const mime=formats.find(x=>MediaRecorder.isTypeSupported(x));
 if(!mime)throw Error('此浏览器不支持可用的视频编码，请导出 PNG 序列');
 const isChat=state.module==='chat';
 if(isChat)await StoryPlayback.seek(start);
 if(isCall)await CallStudio.seek(start);
 if(cancelled)return;
 const c=outputCanvas(start,o),cx=c.getContext('2d'),stream=c.captureStream(fps);
 const chunks=[];
 let recorder,timer,stopTimer,finishTimer;
 let finished=false;
 try{
   recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000});
   await new Promise((resolve,reject)=>{
     let stopping=false;
     const finish=error=>{
       if(finished)return;
       finished=true;
       clearInterval(timer);
       clearTimeout(stopTimer);
       clearTimeout(finishTimer);
       cancelVideoExport=null;
       if(error)reject(error);
       else resolve();
     };
     const stopRecording=()=>{
       if(finished||stopping)return;
       stopping=true;
       clearInterval(timer);
       clearTimeout(finishTimer);
       $('#exportStatus').textContent=cancelled?'正在取消导出…':'正在完成视频封装…';
       stopTimer=setTimeout(()=>finish(Error('视频封装超时，请重试导出')),15000);
       try{recorder.stop();}catch(error){finish(error);}
     };
     cancelVideoExport=stopRecording;
     recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
     recorder.onerror=()=>finish(Error('视频编码失败，请重试导出'));
     recorder.onstop=()=>finish();
     recorder.start(500);
     let begin=performance.now();
     const position=at=>isCall?CallStudio.position(at):isChat&&StoryPlayback.active()?StoryPlayback.position(at):null;
     let segment=position(start);
     if(segment&&segment.end<=start)segment=null;
     let transitioning=false;
     const paintFrame=t=>{
       cx.save();
       try{
         cx.scale(c.width/1080,c.height/1920);
         render(cx,t,o,undefined,true);
       }finally{cx.restore();}
     };
     if(isChat)StoryPlayback.sync(start,true,true);
     if(isCall)CallStudio.syncMedia(start,true,true);
     const tick=async()=>{
       if(finished||stopping||transitioning)return;
       if(cancelled){stopRecording();return;}
       let t=Math.min(end,start+(performance.now()-begin)/1000);
       if(segment&&t>=segment.end&&segment.end<end){
         transitioning=true;
         const boundary=segment.end;
         recorder.pause();
         BackgroundMedia.pause();
         StoryMedia.pause();
         ProjectMedia.pause();
         $('#exportStatus').textContent='正在衔接下一段画面…';
         try{
           if(isCall)await CallStudio.seek(boundary);
           else await StoryPlayback.seek(boundary);
           if(finished||stopping)return;
           if(cancelled){stopRecording();return;}
           t=boundary;
           const next=position(t);
           // A held final frame still points to the previous clip. Cross its end only once.
           segment=next&&next.end>boundary?next:null;
           paintFrame(t);
           begin=performance.now()-(t-start)*1000;
           recorder.resume();
         }finally{transitioning=false;}
       }
       if(isChat)StoryPlayback.sync(t,true,true);
       if(isCall)CallStudio.syncMedia(t,true,true);
       paintFrame(Math.min(t,end-.000001));
       const progress=(t-start)/(end-start);
       internal?.(progress);
       $('#progress').value=progress;
       $('#exportStatus').textContent=`正在实时生成 ${mime.includes('mp4')?'MP4':'WebM'} · ${Math.round(progress*100)}%`;
       if(t>=end){
         clearInterval(timer);
         finishTimer=setTimeout(stopRecording,1000/fps);
       }
     };
     timer=setInterval(()=>{tick().catch(finish);},1000/fps);
   });
 }finally{
   finished=true;
   cancelVideoExport=null;
   clearInterval(timer);clearTimeout(stopTimer);clearTimeout(finishTimer);
   BackgroundMedia.pause();StoryMedia.pause();ProjectMedia.pause();CallStudio.stopMedia();
   if(recorder&&recorder.state!=='inactive'){try{recorder.stop();}catch{}}
   stream.getTracks().forEach(track=>track.stop());
 }
 if(cancelled)return;
 const picture=new Blob(chunks,{type:mime.split(';')[0]});
 if(!picture.size)throw Error('视频文件为空，请重试导出');
 $('#exportStatus').textContent='正在合成视频与原声…';
 let result=isCall?await CallStudio.exportMovie(picture,start,end,mime.includes('avc1')):
   isChat?await StoryPlayback.exportAudio(picture,start,end):picture;
 if(isChat&&o.interaction!==false&&!cancelled)result=await InteractionDesign.mix(result,start,end);
 if(internal)return result;
 if(!cancelled&&result)await download(result,safeName()+(result.type==='video/mp4'?'.mp4':'.webm'));
}
function callOverlayPlan(range){
 const timerOnly=$('#callMovLayer').value==='timer';
 const ui=CallStudio.connectedUi(time,{hideTimer:!timerOnly&&$('#hideCallTimer').checked});
 return ui.overlay(range,{timerOnly});
}
function callOverlayMOV(range,fps){
 const timerOnly=$('#callMovLayer').value==='timer';
 const overlay=callOverlayPlan(range);
 const canvas=document.createElement('canvas'), ratio=Number($('#resolution').value)/1080;
 canvas.width=Math.round(1080*ratio);
 canvas.height=Math.round(1920*ratio);
 const c=canvas.getContext('2d');
 c.scale(ratio,ratio);
 return exportAlphaMOV(overlay.start,overlay.end,{},fps,{
  paint:t=>{overlay.paint(c,t);return canvas},
  filename:safeName()+(timerOnly?'-通话计时器':'-通话UI')+'-alpha.mov',
 });
}
$('#cancelExport').onclick=()=>{cancelled=true;cancelVideoExport?.();if(activeEncoder){BackgroundMedia.cancel();activeEncoder=null}};$('#exportBtn').onclick=async()=>{if(exporting||bubbleDrag)return;if(BackgroundMedia.busy){toast('请等待音频识别完成后导出');return}Workspace.stopCallOverlayPreview();stop();const format=$('#format').value,o=opts(),fps=Number($('#fps').value),{start,end}=exportInterval(),callMov=state.module==='call'&&format==='mov';if(format!=='png'&&(!callMov||$('#range').value==='custom')&&(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||start<0)){toast('请设置有效的起止时间');return}resetExportResult();exporting=true;cancelled=false;document.querySelectorAll('#screenLanguageControls select,#screenLanguageControls button,header input,header button,nav button,#presetPanel button,#editor input,#editor textarea,#editor select,#editor button,#storyTimeline input,#storyTimeline button,#storyTimeline textarea,#storyTimeline select,#exportPlay,#exportScrub,.export input,.export select,.presets button').forEach(el=>el.disabled=true);$('#exportBtn').disabled=true;$('#cancelExport').hidden=false;$('#progress').hidden=false;$('#progress').value=0;$('#exportStatus').textContent='正在准备素材…';try{if(callMov){await callOverlayMOV($('#range').value==='custom'?{start,end}:null,fps);if(!cancelled)$('#progress').value=1;return;}if(state.module==='call')CallStudio.ready(format==='png'?time:start,format==='png'?time:end,true);else if(!o.transparent)StoryPlayback.checkAssets(format==='png'?time:start,format==='png'?time:end);await readyAssets();if(format==='png'){if(state.module==='call')await CallStudio.seek(time);else if(!o.transparent)await StoryPlayback.seek(time);await download(await blobCanvas(outputCanvas(time,o,$('#crop').checked)),safeName()+'-'+time.toFixed(2)+'s.png')}else if(format==='mov'){await exportAlphaMOV(start,end,o,fps)}else if(format==='video'){await video(start,end,o,fps)}else{const count=Math.ceil((end-start)*fps);if(count>1800)throw Error('单次序列请控制在 1800 帧以内，使用时间范围分段导出');let files=[],bytes=0;for(let i=0;i<count&&!cancelled;i++){if(!o.transparent)await StoryPlayback.seek(start+i/fps);const blob=await blobCanvas(outputCanvas(start+i/fps,o,false));bytes+=blob.size;if(bytes>400*1024*1024)throw Error('序列超过 400 MB，请缩短片段或降低分辨率');files.push({name:`frame_${String(i).padStart(5,'0')}.png`,data:new Uint8Array(await blob.arrayBuffer())});$('#progress').value=(i+1)/count;$('#exportStatus').textContent=`正在生成 ${i+1} / ${count} 帧`;if(i%3===0)await new Promise(r=>setTimeout(r,0))}if(!cancelled){files.push({name:'sequence.json',data:new TextEncoder().encode(JSON.stringify({fps,start,end,frames:count,transparent:o.transparent},null,2))});await download(zip(files),safeName()+'-png-sequence.zip')}}$('#progress').value=1;if(cancelled)$('#exportStatus').textContent='已取消导出';}catch(err){$('#exportStatus').textContent=cancelled?'已取消导出':err.message;if(!cancelled)toast(err.message)}finally{exporting=false;document.querySelectorAll('#screenLanguageControls select,#screenLanguageControls button,header input,header button,nav button,#presetPanel button,#editor input,#editor textarea,#editor select,#editor button,#storyTimeline input,#storyTimeline button,#storyTimeline textarea,#storyTimeline select,#exportPlay,#exportScrub,.export input,.export select,.presets button').forEach(el=>el.disabled=false);$('#exportBtn').disabled=false;$('#cancelExport').hidden=true;Workspace.updateExportControls();sync()}};
if(state.videoSettings){const v=state.videoSettings;state.videoSettings={start:Math.max(0,Number(v.start)||0),end:Math.max(.1,Number(v.end)||60),short:v.short==='loop'?'loop':'freeze',sound:v.sound!==false}}

window.addEventListener('DOMContentLoaded', () => {
 CallStudio.attach();
 ProjectMedia.migrateBackground();
 editor();
 StoryEditor.refresh();
 exportSettings();
 editorReady=true;
 resizePreview();
 sync();
 // Signal only after the editor and its first canvas frame exist. A document
 // load alone can succeed even when a dependency failed to initialize.
 if(window.parent!==window&&new URLSearchParams(location.search).has('frame')){
  // WebKit can attribute an animation-frame callback to the parent window.
  // Send from the editor's own DOM event so the host can verify event.source.
  window.parent.postMessage({type:'frame:chat-editor-ready'},location.origin);
 }
 if(!presetPreviewPage){
  BackgroundMedia.restore();
  StoryMedia.restore();
  ProjectMedia.restore();
 }
});


if(presetPreviewPage){
 window.loadPresetPreview=async (saved, interval)=>{
  const files=new Map((saved.files||[]).map(({key,file})=>[key,file]));
  state=HomeLocale.refresh(validate(structuredClone(saved.project)));
  ProjectMedia.normalize();
  ProjectMedia.migrateBackground();
  resetProjectView();
  const loads=[ProjectMedia.restore(files),readyAssets()];
  if(state.videoName&&files.has(state.videoKey||'background'))loads.push(BackgroundMedia.attach(files.get(state.videoKey||'background'),true));
  if(state.story?.b?.key&&files.has(state.story.b.key))loads.push(StoryMedia.attach(files.get(state.story.b.key),true));
  await Promise.all(loads);
  if(state.module==='call'){
   CallStudio.ready(0,total());
   await CallStudio.seek(0);
  }else if(state.module==='chat'){
   const {start=0,end=total()}=interval||{};StoryPlayback.checkAssets(start,end);
   await StoryPlayback.seek(start);
  }
  sync();
 };
}

if(window.parent!==window&&new URLSearchParams(location.search).has('frame')){
 const supported=()=>['chat','home'].includes(state.module);
 const top=$('#topEndcardShot'), add=$('#addEndcardShot'), assets=$('#addEndcardMaterial');
 top.hidden=false;assets.hidden=false;
 // Use the existing range controls so preview and capture cannot silently differ.
 top.addEventListener('click',()=>{if(!supported())return toast('第一版仅支持聊天模拟和主页双列流');$('#topExport').click();add.focus()});
 add.addEventListener('click',async()=>{
  if(!supported()||exporting)return;
  add.disabled=true;
  try{
   const {start,end}=exportInterval();
   if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<.1)throw Error('请选择至少 0.1 秒的有效时间范围');
   const options=compositionOpts(),shot=await window.PresetLibrary.snapshotForEndcard();
   window.parent.postMessage({type:'frame:add-endcard-shot',shot:{...shot,options:{...options,scope:'full',transparent:false},start,end}},location.origin);
   toast('已发送场景快照至尾版工作台');
  }catch(error){toast(error.message)}finally{add.disabled=false}
 });
 $('#topExport').addEventListener('click',()=>{add.hidden=!supported()});
 assets.addEventListener('click',()=>{
  const list=window.parent.frameSharedMaterials?.()||[];
  if(!list.length)return toast('还没有共用素材，请在尾版制作或 Ad Spark 添加。');
  const d=document.createElement('dialog');const h=document.createElement('h2');h.textContent='本页共用素材';d.append(h);
  for(const {file} of list){
   const b=document.createElement('button');b.type='button';b.textContent='导入 '+file.name;d.append(b);
   b.onclick=async()=>{b.disabled=true;try{const owner=state;const result=await ProjectMedia.importFile(file,owner,{relink:false});if(result){queueDraftSave();Workspace.refreshAssets();toast('素材已加入当前模拟项目');d.close();}}catch(e){toast(e.message)}finally{b.disabled=false}};
  }
  const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>d.close();d.append(close);d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 });
}
if(presetPreviewPage){
 window.frameShotRender={
  async paint(t,o){if(state.module==='chat')await StoryPlayback.seek(t);exporting=true;try{return outputCanvas(t,o)}finally{exporting=false}},
  async movie(start,end,o,width,signal,progress){
   signal?.throwIfAborted();
   const abort=()=>{cancelled=true;cancelVideoExport?.()};
   signal?.addEventListener('abort',abort,{once:true});cancelled=false;exporting=true;
   try{$('#resolution').value=width===720?'720':'1080';const blob=await video(start,end,o,30,progress||(()=>{}));signal?.throwIfAborted();return blob}
   finally{exporting=false;signal?.removeEventListener('abort',abort)}
  }
 };
}

;
// chat-appearance-panel.js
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

;
// dialogue-translation.js
'use strict';
// Use the browser's on-device Translator or, only on request, Google Cloud Translation.
const DialogueTranslation=(()=>{
 const endpoint='https://translation.googleapis.com/language/translate/v2';
 const targetCode=(tag,cloud=false)=>tag==='zh-TW'?(cloud?'zh-TW':'zh-Hant'):tag==='zh-CN'?(cloud?'zh-CN':'zh-Hans'):tag;
 const validText=value=>typeof value==='string'&&value.trim().length>0;
 function unescapeCloud(value){
  const names={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  return value.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos));/gi,(entity,decimal,hex,named)=>{
   if(named)return names[named.toLowerCase()]??entity;
   const point=decimal?Number(decimal):parseInt(hex,16);
   return point>0&&point<=0x10ffff&&!(point>=0xd800&&point<=0xdfff)?String.fromCodePoint(point):entity;
  });
 }
 async function local(lines,{source,target,api=globalThis.Translator,onDownload=()=>{},signal}){
  if(!api?.create)throw Error('当前浏览器不支持本地翻译。可使用桌面 Chrome，或手动选联网翻译。');
  const options={sourceLanguage:targetCode(source),targetLanguage:targetCode(target),signal,
   monitor(m){m.addEventListener('downloadprogress',e=>onDownload(Math.round(e.loaded*100)));}};
  let translator;
  try{
   // Start from the explicit button click so the browser can request the first model download.
   translator=await api.create(options);
   const results=[];
   for(const line of lines){
    signal?.throwIfAborted();
    const translated=await translator.translate(line,{signal});
    if(!validText(translated))throw Error('有一条本地译文为空，未覆盖现有文案。');
    results.push(translated);
   }
   return results;
  }catch(error){
   if(['NotSupportedError','NotAllowedError','InvalidStateError'].includes(error?.name))
    throw Error('当前浏览器或语种不支持本地翻译，可手动选择联网翻译。');
   throw error;
  }finally{translator?.destroy?.();}
 }
 async function online(lines,{source,target,key,request=globalThis.fetch,signal}){
  if(!key?.trim())throw Error('输入已启用 Cloud Translation 的 Google Cloud API 密钥。');
  const results=[];
  for(let i=0;i<lines.length;){
   signal?.throwIfAborted();
   const batch=[];let length=0;
   while(i<lines.length&&batch.length<12&&(!batch.length||length+lines[i].length<=6500)){
    length+=lines[i].length;batch.push(lines[i++]);
   }
   const body={q:batch,target:targetCode(target,true),format:'text'};
   if(source!=='auto')body.source=targetCode(source,true);
   const response=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key.trim()},
    body:JSON.stringify(body),signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'});
   if(!response.ok){
    if([400,401,403].includes(response.status))throw Error('Google 翻译请求未获授权。请检查 API 密钥、网站限制和 Cloud Translation 是否已启用。');
    if(response.status===429)throw Error('Google 翻译额度或频率受限，请稍后重试。');
    throw Error('Google 翻译暂时不可用，请稍后重试。');
   }
   const translations=(await response.json())?.data?.translations;
   if(!Array.isArray(translations)||translations.length!==batch.length||translations.some(item=>!validText(item?.translatedText)))
    throw Error('联网翻译结果不完整，未覆盖现有文案。');
   results.push(...translations.map(item=>unescapeCloud(item.translatedText)));
  }
  return results;
 }
 return {local,online};
})();
if(typeof module!=='undefined')module.exports=DialogueTranslation;

;
// screen-language-controls.js
'use strict';
const ScreenLanguage=(()=>{
 const names={chat:'聊天模拟',home:'主页双列流',inbox:'会话列表',create:'角色创建',call:'通话模拟'};
 const root=document.createElement('div');root.id='screenLanguageControls';root.className='screen-language-controls';
 document.querySelector('.stagehead').insertAdjacentElement('afterend',root);
 const jobs=new WeakMap(), statuses=new WeakMap();
 const language=()=>state.module==='home'?HomeLocale.valid(state.homeLocale):ScreenLocale.locale(state,state.module);
 const sourceLanguageOptions=[['zh-CN','简体中文'],...ScreenLocale.languages];
 let apiKey='',sourceForLocal='en';
 function entries(project){
  const messages=Array.isArray(project.sequence)?project.sequence.flatMap(clip=>clip.messages||[]):
   [...project.messages,...(project.story?.bMessages||[])];
  const dialogue=[...new Set(messages)].filter(message=>!['image','video'].includes(message.type));
  return [{owner:project,key:'intro',label:'角色介绍'},
   ...dialogue.map((owner,index)=>({owner,key:'text',label:'台词 '+(index+1)}))];
 }
 function candidates(project,lang){
  return entries(project).filter(item=>item.owner[item.key]?.trim()&&!ScreenLocale.hasCopy(item.owner,item.key,lang))
   .map(item=>({...item,source:item.owner[item.key],before:item.owner[item.key+'Locales']?.[lang]}));
 }
 async function applyTranslation(method,source,items,key){
  const project=state,lang=language();
  if(!items.length||jobs.has(project)||presetPreviewPage||exporting)return;
  if(source===lang){toast('源语言和成片语言相同，请选择其他源语言。');return;}
  const controller=new AbortController();
  jobs.set(project,controller);
  const notes=statuses.get(project)||new Map();
  statuses.set(project,notes);
  const report=text=>{notes.set(lang,text);if(state===project&&language()===lang)refresh();};
  const settings={source,target:lang,key,signal:controller.signal,
   onDownload:percent=>report('正在下载本地语言包 · '+percent+'%')};
  report((method==='local'?'本地翻译':'联网翻译')+' '+items.length+' 条文案…');
  try{
   const texts=await DialogueTranslation[method](items.map(item=>item.source),settings);
   if(state!==project||project.module!=='chat'||language()!==lang||exporting)
    throw Error('项目、语言或导出状态已改变，未写入译文。');
   const live=new Set(entries(project).map(item=>item.owner));
   const changes=items.flatMap((item,index)=>
    live.has(item.owner)&&item.owner[item.key]===item.source&&item.owner[item.key+'Locales']?.[lang]===item.before
     ? [{item,text:texts[index]}]:[]);
   if(changes.length)StoryEditor.recordCopy();
   for(const {item,text} of changes)ScreenLocale.setCopy(item.owner,item.key,lang,text);
   if(changes.length){
    if(!document.activeElement?.matches('#editor :is(input,textarea,select), #clipPanel :is(input,textarea,select)')){
     StoryEditor.refresh();editor();
    }
    update();
   }
   report(changes.length?'已回填 '+changes.length+' 条译文，原文未改。':'文案已变化，未写入译文。');
  }catch(error){report(error.name==='AbortError'?'已取消翻译，未修改文案。':error.message||'翻译失败，请重试。');}
  finally{jobs.delete(project);if(state===project)refresh();}
 }
 function openOnline(){
  const owner=state,lang=language(),items=candidates(owner,lang);
  if(!items.length||jobs.has(owner))return;
  const dialog=document.createElement('dialog');
  dialog.className='screen-copy-dialog translation-dialog';
  dialog.setAttribute('aria-labelledby','onlineTranslateTitle');
  dialog.innerHTML=`<div class="screen-copy-heading"><h2 id="onlineTranslateTitle">联网翻译</h2><button type="button" data-close>取消</button></div>
   <p class="subtle">仅把下方勾选的文字发送给 Google Cloud Translation，不会发送视频、素材或项目文件。译文只填补当前语言的空缺，不覆盖已有译文。</p>
   <label>原文语言<select data-source><option value="auto">自动识别</option>${sourceLanguageOptions.map(([code,label])=>`<option value="${esc(code)}">${esc(label)}</option>`).join('')}</select></label>
   <label>Google Cloud API 密钥<input type="password" data-api-key autocomplete="off" spellcheck="false" placeholder="已启用 Cloud Translation 的密钥"></label>
   <p class="subtle">密钥仅在当前页面内存保留，刷新后清除；联网调用使用你的 Google Cloud 额度。</p>
   <div class="translation-selection" aria-label="选择要发送的文案">${items.map((item,index)=>`<label class="check"><input type="checkbox" data-item="${index}" checked> <span>${esc(item.label+' · '+item.source.slice(0,85)+(item.source.length>85?'…':''))}</span></label>`).join('')}</div>
   <p class="subtle" role="status" data-error></p>
   <button type="button" class="primary" data-send>发送选中文案并回填</button>`;
  dialog.querySelector('[data-api-key]').value=apiKey;
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-send]').onclick=()=>{
   if(state!==owner||state.module!=='chat'||language()!==lang||exporting){dialog.close();return;}
   const key=dialog.querySelector('[data-api-key]').value.trim();
   const source=dialog.querySelector('[data-source]').value;
   const selected=[...dialog.querySelectorAll('[data-item]:checked')].map(input=>items[Number(input.dataset.item)]);
   const error=!key?'请先填写 Google Cloud API 密钥。':!selected.length?'请至少勾选一条文案。':source===lang?'源语言和成片语言相同。':'';
   if(error){dialog.querySelector('[data-error]').textContent=error;return;}
   apiKey=key;
   dialog.close();
   applyTranslation('online',source,selected,key);
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);dialog.showModal();
 }
 function refresh(){
  const module=state.module;
  root.hidden=Boolean(presetPreviewPage);
  root.dataset.module=module;
  const styleKey=CHStyle.browseKey(module);
  const style=styleKey?CHStyle.browseKind(state[styleKey]):'';
  root.innerHTML=`<label for="recordingLanguage">成片语言</label><select id="recordingLanguage" aria-label="${names[module]}录屏界面语言">${ScreenLocale.languages.map(([id,label])=>`<option value="${id}" ${id===language()?'selected':''}>${esc(label)}</option>`).join('')}</select>${styleKey?`<select data-browse-style aria-label="界面样式"><option value="polybuzz" ${style==='polybuzz'?'selected':''}>PolyBuzz</option><option value="ch" ${style==='ch'?'selected':''}>CH 新版</option><option value="co" ${style==='co'?'selected':''}>CO（Dootchi）</option></select>`:''}<button type="button" data-screen-copy>${module==='chat'?'界面样式与文案':'界面文案'}</button>`;
  if(module==='chat'&&language()!=='en'){
   const lang=language(),active=jobs.has(state);
   const missing=candidates(state,lang).length,status=statuses.get(state)?.get(lang);
   root.insertAdjacentHTML('beforeend',`<div class="screen-content-translation">
    <span role="status">${esc(status||(missing?missing+' 条缺译文，先显示原文':'没有待翻译的台词或介绍'))}</span>
    ${active?'<button type="button" data-translate-cancel>取消翻译</button>':missing?`<label class="translation-source">原文语言<select data-translate-source aria-label="本地翻译原文语言">${sourceLanguageOptions.map(([code,label])=>`<option value="${esc(code)}" ${code===sourceForLocal?'selected':''}>${esc(label)}</option>`).join('')}</select></label><button type="button" data-translate-local>本地翻译</button><button type="button" data-translate-online>联网翻译</button>`:''}
   </div>`);
  }
  if(exporting)for(const element of root.querySelectorAll('select,button'))element.disabled=true;
 }
 root.onchange=event=>{
  if(exporting)return;
  if(event.target.hasAttribute('data-browse-style')){
   stop();Workspace.returnPreview();PreviewBrowse.reset();
   CHStyle.setBrowse(state,state.module,event.target.value);
   editor();update();return;
  }
  if(event.target.hasAttribute('data-translate-source')){sourceForLocal=event.target.value;return;}
  if(event.target.id!=='recordingLanguage')return;
  jobs.get(state)?.abort();
  stop();Workspace.returnPreview();
  if(state.module==='home')HomeLocale.switchTo(state,event.target.value);
  else ScreenLocale.switchTo(state,state.module,event.target.value);
  StoryEditor.refresh();editor();update();
  toast(state.module==='home'?'已切换录屏界面与内置角色卡文案':'已切换'+names[state.module]+'的录屏语言，其他模块保持原设置');
 };
 root.onclick=event=>{
  if(exporting)return;
  if(event.target.closest('[data-screen-copy]'))openCopy();
  if(event.target.closest('[data-translate-local]'))applyTranslation('local',sourceForLocal,candidates(state,language()));
  if(event.target.closest('[data-translate-online]'))openOnline();
  if(event.target.closest('[data-translate-cancel]'))jobs.get(state)?.abort();
 };
 function openCopy(){
  const owner=state,module=state.module,lang=language(),home=module==='home';
  const chat=module==='chat';
  const style=chat?state.chatChromeStyle:state[CHStyle.browseKey(module)];
  const skin=style==='ch'?CHStyle:style==='co'?COStyle:null;
  const chatFields=style==='ct'?[...ScreenLocale.ctChatKeys,'intro','free']:
   ScreenLocale.keys.chat.filter(key=>!ScreenLocale.ctChatKeys.includes(key));
  const fields=skin?skin.copyKeys[module]:
   home?['subscriptions','explore','search','forYou','reunited','marriage','workplace']:chat?chatFields:ScreenLocale.keys[module];
  const labels=skin?skin.copyLabels[module]:
   home?['顶部左侧','顶部右侧','搜索提示','推荐分类','重逢分类','婚后恋爱分类','职场分类']:chat?chatFields.map(key=>ScreenLocale.fieldLabels.chat[ScreenLocale.keys.chat.indexOf(key)]):ScreenLocale.fieldLabels[module];
  const getUi=()=>{
   const base=home?{...HomeLocale.ui(state),search:state.homeSearchText??HomeLocale.ui(state).search}:ScreenLocale.ui(state,module);
   return skin?{...base,...skin.copy(state,module)}:base;
  };
  const dialog=document.createElement('dialog');dialog.className=chat?'screen-copy-dialog chat-appearance-dialog':'screen-copy-dialog';dialog.setAttribute('aria-labelledby','screenCopyTitle');
  dialog.innerHTML=`<div class="screen-copy-heading"><h2 id="screenCopyTitle">${names[module]} · ${chat?'界面样式与文案':'界面文案'}</h2><button type="button" data-close-copy>完成</button></div>${chat?ChatAppearancePanel.markup:""}<section data-appearance-section="copy" ${chat?"hidden":""}><p class="subtle">${ScreenLocale.languages.find(([id])=>id===lang)[1]} · 修改即时预览，按模块和语言分别保存。内置翻译可自行调整。</p><div data-copy-fields></div><p role="status" data-copy-status></p><button type="button" data-reset-copy>恢复本语言默认文案</button></section>`;
  function showFields(){const current=getUi();dialog.querySelector('[data-copy-fields]').innerHTML=fields.map((key,i)=>`<label>${labels[i]}<input data-screen-copy-key="${key}" maxlength="240" value="${esc(current[key])}"></label>`).join('');}
  dialog.oninput=event=>{
   const key=event.target.dataset.screenCopyKey;if(!key||state!==owner||exporting||state.module!==module||language()!==lang)return;
   if(skin&&skin.copyKeys[module].includes(key))skin.setCopy(state,module,key,event.target.value);
   else if(home){HomeLocale.setUi(state,key,event.target.value);if(key==='search')state.homeSearchText=event.target.value;}
   else ScreenLocale.setUi(state,module,key,event.target.value);
   update();dialog.querySelector('[data-copy-status]').textContent='已保存当前语言文案';
  };
  dialog.onclick=event=>{
   if(event.target.closest('[data-close-copy]'))dialog.close();
   if(event.target.closest('[data-reset-copy]')&&state===owner&&!exporting&&state.module===module&&language()===lang){
    if(skin)skin.resetCopy(state,module);
    else if(home){if(state.homeUiOverrides)delete state.homeUiOverrides[lang];state.homeSearchText=HomeLocale.ui(state).search;}
    else ScreenLocale.resetUi(state,module,chat?fields:undefined);
    showFields();editor();update();dialog.querySelector('[data-copy-status]').textContent='已恢复当前模块、本语言的默认界面文案';
   }
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});showFields();document.body.append(dialog);dialog.showModal();
  if(chat)ChatAppearancePanel.bind(dialog,owner);
 }
 return {refresh,cancel:()=>jobs.get(state)?.abort()};
})();

;
// story-strip.js
'use strict';

const StoryStrip = (() => {
  const cache = new WeakMap();

  async function thumbnails(file) {
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    const url = URL.createObjectURL(file);
    const canvas = document.createElement('canvas');
    canvas.width = 88;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    function ready(event, setup) {
      return new Promise((resolve, reject) => {
        const end = error => {
          clearTimeout(timer);
          video.removeEventListener(event, success);
          video.removeEventListener('error', fail);
          error ? reject(error) : resolve();
        };
        const success = () => end();
        const fail = () => end(Error('无法生成素材缩略图'));
        const timer = setTimeout(fail, 4000);
        video.addEventListener(event, success);
        video.addEventListener('error', fail);
        setup();
      });
    }
    try {
      await ready('loadeddata', () => { video.src = url; });
      const frames = [];
      for (let i = 0; i < 9; i++) {
        const at = video.duration * i / 9;
        if (i) await ready('seeked', () => { video.currentTime = at; });
        const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
        const width = video.videoWidth * scale;
        const height = video.videoHeight * scale;
        ctx.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        frames.push({ at, url: canvas.toDataURL('image/jpeg', .65) });
      }
      return frames;
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }

  async function waveform(file) {
    if (!window.OfflineAudioContext || file.size > 32 * 1024 * 1024) return [];
    const audio = new OfflineAudioContext(1, 1, 8000);
    const buffer = await audio.decodeAudioData(await file.arrayBuffer());
    const data = buffer.getChannelData(0);
    return Array.from({length:240}, (_, i) => {
      const from = Math.floor(data.length * i / 240);
      const to = Math.floor(data.length * (i + 1) / 240);
      let peak = 0;
      for (let n = from; n < to; n += 2) peak = Math.max(peak, Math.abs(data[n]));
      return { at:buffer.duration * i / 240, peak };
    });
  }

  function prepare(file) {
    let entry = cache.get(file);
    if (!entry) {
      entry = { frames:[], peaks:[] };
      cache.set(file, entry);
      entry.ready = thumbnails(file).then(frames => { entry.frames = frames; }).catch(() => {});
    }
    return entry;
  }

  function cover(file, redraw) {
    if (!file) return '';
    const entry = prepare(file);
    if (!entry.coverObserved && !entry.frames.length) {
      entry.coverObserved = true;
      entry.ready.then(redraw);
    }
    return entry.frames[0]?.url || '';
  }

  function markup(file, source, duration, width, redraw) {
    if (!file || width < 35) return '';
    const entry = prepare(file);
    if (!entry.frames.length && !entry.peaks.length && !entry.stripObserved) {
      entry.stripObserved = true;
      entry.ready.then(redraw);
      waveform(file).then(peaks => { entry.peaks = peaks; redraw(); }).catch(() => {});
    }
    if (!entry.frames.length && !entry.peaks.length) return '';
    const tiles = Math.max(1, Math.min(28, Math.ceil(width / 55)));
    const images = entry.frames.length ? Array.from({length:tiles}, (_, i) => {
      const at = source + duration * i / tiles;
      const frame = entry.frames.findLast(frame => frame.at <= at) || entry.frames[0];
      return `<img src="${frame.url}" alt="">`;
    }).join('') : '';
    const peaks = entry.peaks.filter(point => point.at >= source && point.at < source + duration);
    const path = peaks.map(point => {
      const x = (point.at - source) / duration * 100;
      const h = Math.min(5.5, point.peak * 13);
      return `M${x.toFixed(2)} ${(6-h).toFixed(2)}v${(2*h).toFixed(2)}`;
    }).join('');
    return `<div class="story-thumbs" aria-hidden="true">${images}</div>${path ? `<svg class="story-wave" aria-hidden="true" viewBox="0 0 100 12" preserveAspectRatio="none"><path d="${path}"/></svg>` : ''}`;
  }

  return { markup, cover };
})();

;
// story-editor.js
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

;
// video-trim.js
// The draft range lives in this dialog until the user confirms.
function chooseVideoRange(file, savedRange) {
  if (file.size > 500 * 1024 * 1024) throw Error('请选择 500 MB 以内的视频');
  const dialog = document.createElement('dialog');
  dialog.className = 'video-trim';
  dialog.setAttribute('aria-labelledby', 'trim-title');
  dialog.innerHTML = `
    <header><div><h2 id="trim-title">选择截取片段</h2><p data-duration>正在读取视频…</p></div>
      <button type="button" data-cancel aria-label="关闭">×</button></header>
    <div class="trim-preview"><video playsinline preload="auto"></video>
      <button type="button" data-play disabled>▶ 播放选中片段</button><output data-position>0.00 秒</output></div>
    <div class="trim-track">
      <div class="trim-selection"></div>
      <div class="trim-playhead" aria-hidden="true"></div>
      <input type="range" data-handle="start" min="0" step="0.01" aria-label="裁剪开始时间" disabled>
      <input type="range" data-handle="end" min="0" step="0.01" aria-label="裁剪结束时间" disabled>
    </div>
    <div class="trim-position-controls">
      <label>预览位置<input type="range" data-scrub min="0" step="any" disabled></label>
      <button type="button" data-set-edge="start" disabled>设为起点</button>
      <button type="button" data-set-edge="end" disabled>设为终点</button>
    </div>
    <div class="trim-values">
      <label>开始（秒）<input type="number" data-time="start" min="0" step="0.01" disabled></label>
      <label>片段时长<output data-length>—</output></label>
      <label>结束（秒）<input type="number" data-time="end" min="0" step="0.01" disabled></label>
    </div>
    <footer><button type="button" data-cancel>取消</button>
      <button type="button" class="primary" data-confirm disabled>确认截取</button></footer>`;
  const find = selector => dialog.querySelector(selector);
  const player = find('video');
  const play = find('[data-play]');
  const track = find('.trim-track');
  const confirm = find('[data-confirm]');
  const scrub = find('[data-scrub]');
  const edgeButtons = [...dialog.querySelectorAll('[data-set-edge]')];
  const inputs = [...dialog.querySelectorAll('[data-handle], [data-time]')];
  const url = URL.createObjectURL(file);
  let duration, range, previewTime = 0, playingClip = false;
  let draft = null;
  function sync() {
    for (const input of inputs) {
      input.value = input.dataset.handle ? range[input.dataset.handle] : range[input.dataset.time].toFixed(2);
      input.setAttribute('aria-valuetext', range[input.dataset.handle || input.dataset.time].toFixed(2) + ' 秒');
    }
    track.style.setProperty('--trim-start', (100 * range.start / duration) + '%');
    track.style.setProperty('--trim-end', (100 * range.end / duration) + '%');
    find('[data-length]').textContent = (range.end - range.start).toFixed(2) + ' 秒';
  }
  function pause() {
    playingClip = false;
    player.pause();
    play.textContent = '▶ 播放选中片段';
  }
  function updatePlayhead(t) {
    previewTime = Math.min(duration, Math.max(0, t));
    scrub.value = previewTime;
    track.style.setProperty('--trim-position', (100 * previewTime / duration) + '%');
    find('[data-position]').textContent = previewTime.toFixed(2) + ' 秒';
  }
  function showFrame(t) {
    updatePlayhead(t);
    player.currentTime = Math.min(previewTime, Math.max(0, duration - 0.01));
  }
  function scrubTo(t) {
    pause();
    showFrame(t);
  }
  track.addEventListener('pointerdown', event => {
    if (!range || event.button !== 0 || event.target.closest('input')) return;
    const bounds = track.getBoundingClientRect();
    scrubTo(Math.round((event.clientX - bounds.left) / bounds.width * duration * 100) / 100);
  });
  scrub.oninput = () => scrubTo(scrub.valueAsNumber);
  edgeButtons.forEach(button => {
    button.onclick = () => setEdge(button.dataset.setEdge, previewTime);
  });
  function setEdge(edge, value) {
    if (!Number.isFinite(value)) { sync(); return; }
    const gap = Math.min(0.1, duration);
    range[edge] = edge === 'start'
      ? Math.max(0, Math.min(value, range.end - gap))
      : Math.min(duration, Math.max(value, range.start + gap));
    pause();
    showFrame(range[edge]);
    sync();
  }
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      pause();
      player.removeAttribute('src');
      player.load();
      URL.revokeObjectURL(url);
      dialog.remove();
      resolve(draft);
    }, {once:true});
    dialog.querySelectorAll('[data-cancel]').forEach(button => {
      button.onclick = () => dialog.close();
    });
    player.onloadedmetadata = () => {
      duration = player.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        find('[data-duration]').textContent = '无法读取此视频的时长';
        return;
      }
      const gap = Math.min(0.1, duration);
      const start = Math.min(duration - gap, Math.max(0, Number(savedRange?.start) || 0));
      const end = Math.min(duration, Math.max(start + gap, Number(savedRange?.end) || duration));
      range = {start, end};
      find('[data-duration]').textContent = '原视频总时长 ' + duration.toFixed(2) + ' 秒';
      for (const input of inputs) {
        // Native range controls otherwise round the exact end of the source.
        if (input.dataset.handle) input.step = 'any';
        input.max = duration;
        input.disabled = false;
        const change = () => {
          const value = input.valueAsNumber;
          const rounded = value >= duration ? duration : Math.round(value * 100) / 100;
          setEdge(input.dataset.handle || input.dataset.time, rounded);
        };
        input.addEventListener(input.dataset.handle ? 'input' : 'change', change);
        if (input.dataset.handle) input.addEventListener('keydown', event => {
          if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          const edge = input.dataset.handle;
          const direction = ['ArrowLeft','ArrowDown'].includes(event.key) ? -1 : 1;
          setEdge(edge, Math.round((range[edge] + direction * (event.shiftKey ? .1 : .01)) * 100) / 100);
        });
      }
      scrub.max = duration;
      scrub.disabled = false;
      edgeButtons.forEach(button => { button.disabled = false; });
      sync();
      showFrame(start);
      play.disabled = confirm.disabled = false;
    };
    player.onerror = () => {
      pause();
      play.disabled = confirm.disabled = true;
      find('[data-duration]').textContent = '浏览器无法播放此视频，请尝试 H.264 MP4';
    };
    play.onclick = async () => {
      if (playingClip) { pause(); return; }
      showFrame(previewTime >= range.start && previewTime < range.end ? previewTime : range.start);
      playingClip = true;
      play.textContent = 'Ⅱ 暂停';
      try { await player.play(); } catch { pause(); }
    };
    const updatePosition = () => {
      if (!range || !playingClip) return;
      if (playingClip && player.currentTime >= range.end) {
        pause();
        showFrame(range.end);
      } else {
        updatePlayhead(player.currentTime);
        if (playingClip) player.requestVideoFrameCallback?.(updatePosition);
      }
    };
    player.ontimeupdate = () => {
      if (!player.requestVideoFrameCallback) updatePosition();
    };
    player.onplaying = () => player.requestVideoFrameCallback?.(updatePosition);
    player.onended = pause;
    confirm.onclick = () => { draft = {...range}; dialog.close(); };
    document.body.append(dialog);
    dialog.showModal();
    player.src = url;
  });
}

;
// media-controls.js
async function loadVideoA(file) {
  if (!file || exporting) return;
  if (BackgroundMedia.busy) { toast('请先取消当前识别'); return; }
  const relink = !BackgroundMedia.loaded && state.videoName === file.name && !!state.videoSettings;
  stop();
  time = 0;
  await BackgroundMedia.attach(file, relink);
  if (!relink) StoryEditor.reset();
}

for (const type of ['dragover','dragleave','drop']) {
  $('#editor').addEventListener(type, event => {
    const area = event.target.closest('[data-file-drop]');
    if (!area) return;
    if (type !== 'dragleave') event.preventDefault();
    const input = area.querySelector('input');
    if (type === 'dragover') event.dataTransfer.dropEffect = input.disabled || exporting ? 'none' : 'copy';
    area.classList.toggle('drag-active', type === 'dragover' && !input.disabled && !exporting);
    if (type !== 'drop' || input.disabled || exporting || !event.dataTransfer.files.length) return;
    if (event.dataTransfer.files.length !== 1) { toast('请一次拖入一个文件'); return; }
    input.files = event.dataTransfer.files;
    input.dispatchEvent(new Event('change', {bubbles:true}));
  });
}
$('#editor').addEventListener('change',({target:input})=>{
 if(!input.dataset.media||exporting||BackgroundMedia.busy||!state.videoSettings)return;
 state.videoSettings[input.dataset.media]=input.type==='checkbox'?input.checked:input.value;
 update();
});

function subtitleSeconds(value){
 const time=value.trim().split(/\s+/)[0].replace(',','.').split(':').map(Number);
 return time.length===3?time[0]*3600+time[1]*60+time[2]:NaN;
}

$('#alignmentPanel').addEventListener('change',async({target:input})=>{
 const file=input.files?.[0];
 if(input.id!=='transcriptFile'||!file||exporting||BackgroundMedia.busy)return;
 const owner=state;
 try{
   if(file.size>2*1024*1024)throw Error('字幕文件请控制在 2 MB 以内');
   const raw=await file.text();
   let chunks;
   if(/\.json$/i.test(file.name)){
     const data=JSON.parse(raw);
     chunks=Array.isArray(data)?data:data.chunks;
   }else{
     chunks=raw.trim().split(/\r?\n\s*\r?\n/).flatMap(block=>{
       const lines=block.split(/\r?\n/);
       const i=lines.findIndex(line=>line.includes('-->'));
       return i<0?[]:[{text:lines.slice(i+1).join(' '),timestamp:lines[i].split('-->').map(subtitleSeconds)}];
     });
   }
   if(!Array.isArray(chunks)||!chunks.length||chunks.length>3500||chunks.some(chunk=>
     typeof chunk?.text!=='string'||!Array.isArray(chunk.timestamp)||!Number.isFinite(chunk.timestamp[0])||
     chunk.timestamp[0]<0||!Number.isFinite(chunk.timestamp[1])||chunk.timestamp[1]<chunk.timestamp[0]))
     throw Error('字幕格式无效，需要台词和有效的起止时间');
   if(state!==owner)return;
   state.transcript=chunks;
   BackgroundMedia.note('已载入 '+chunks.length+' 条字幕，请选择匹配或生成。');
   persist();
 }catch(error){BackgroundMedia.note(error.message);toast(error.message);}
 finally{input.value='';}
});
$('#alignmentPanel').addEventListener('click',({target})=>{
 if(exporting||BackgroundMedia.busy)return;
 const id=target.closest('button')?.id;
 if(id==='undoChat')BackgroundMedia.undoChat();
 if(!['generateBubbles','realign'].includes(id))return;
 if(!state.transcript?.length){toast('请先导入字幕');return;}
 try{
   StoryEditor.applyTranscript(id==='realign');
 }catch(error){toast(error.message);}
});

;
// workspace.js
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

;
// chat-story-presets.js
'use strict';

const chatStoryPresets = [
  {
    id: 'victor',
    title: 'Turbulence · 飞机上抓错了手',
    character: 'Victor',
    intro: 'You grabbed the hand of the one man nobody on this plane dares touch.',
    turns: [
      '*You were supposed to be in 24A. After a mix-up at the gate, you ended up in first class, across from Victor. You recognized him before you noticed the two men keeping watch beside him. When the plane drops without warning, you grab the nearest thing you can reach. It takes a second to realize it’s his hand. One of his guards starts to get up. Victor motions for him to sit, then looks down at your fingers.* “First time flying alone?”',
      'Is it that obvious?',
      'You’re leaving little crescents in my hand.',
      'Oh God. I’ll let go.',
      '*He offers you his other hand.* “Here. Switch. That one’s getting tired.”'
    ]
  },
  {
    id: 'ryan',
    title: 'The Breakup Lie · 他故意说不爱你',
    character: 'Ryan',
    intro: 'Your boyfriend asks you to come over. When you get there, your suitcase is already by the door.',
    turns: [
      '*Ryan packed the blue suitcase you’ve kept at his place since your first trip together. Your phone charger is tucked into the front pocket, right where you always forget to put it. He’s standing by the door with his car keys in his hand. His phone has been buzzing on the kitchen counter since you walked in, his father’s name lighting up the screen every time. He finally looks up at you.* “I don’t love you anymore.”',
      'Look at me and say it again.',
      '*He opens his mouth, then looks past you at the door.* “Take my car. Please.”',
      'You always do that. You give me something when you can’t tell me the truth.',
      '*His phone lights up again.* “If I tell you, will you promise to leave?”'
    ]
  },
  {
    id: 'adrian',
    title: 'The Debt Was a Lie · 豪宅晚宴上的秘密',
    character: 'Adrian',
    intro: 'Your father disappeared. The man he owed money to just invited you to dinner.',
    turns: [
      '*It’s been three weeks since anyone heard from your father. The only thing he left you was a note with a number you couldn’t afford to pay and a name you knew better than to ignore. Now you’re sitting across from Adrian Volkov in a dining room set for two. He looks at the note you brought, then slides an old photograph across the table. You recognize your mother before you recognize the little girl on her lap.* “Before we talk about the money, tell me what your father told you about her.”',
      'She died when I was four. What does that have to do with what he owes you?',
      'Your father never owed me a cent.',
      'Then why did you bring me here?',
      'Your mother called me this morning. Want to hear her voice?'
    ]
  },
  {
    id: 'cole',
    title: 'Off the Clock · 保镖下班了，还在等你',
    character: 'Cole',
    intro: 'Your date is forty minutes late. Your bodyguard clocked out half an hour ago.',
    turns: [
      '*You’ve spent six months telling Cole he doesn’t have to walk you all the way to your door. He does it anyway. Tonight, you asked him to drop you outside the restaurant and take the rest of the night off. Forty minutes later, you’re still standing under the awning in shoes you already regret wearing. A familiar car pulls up. Cole gets out with your sneakers in one hand and a paper bag in the other.* “Figured you might be hungry by now.”',
      'Did you seriously go get me fries?',
      'You always order them after a bad date. I figured this one counted.',
      'You know I could’ve asked you to stay, right?',
      '*He looks down at the bag, then back at you.* “I was hoping you’d ask me to dinner.”'
    ]
  },
  {
    id: 'noah',
    title: 'Fake Date · 假约会',
    character: 'Noah',
    intro: 'You brought your office rival to a wedding and told everyone he fell for you first.',
    turns: [
      '*You asked Noah to be your plus-one because he owed you a favor. You’d spent the last two years competing for everything at work, so you figured pretending to like each other for one evening would be funny. It was, right up until your aunt asked how you got together and you blurted out that he fell for you first. Now she’s telling the whole table. Noah leans closer so only you can hear him.* “So when did I fall for you, apparently?”',
      'At the office. You couldn’t resist my charm.',
      'Close. It was the day you got the promotion I wanted.',
      'You barely spoke to me that day.',
      '*He laughs under his breath.* “You brought me a slice of your cake. I was trying really hard to stay mad at you.”'
    ]
  },
  {
    id: 'noah-long-way',
    asset: 'noah',
    title: 'The Long Way · 第三次路过我家',
    character: 'Noah',
    intro: 'You’ve walked past your building three times. He’s finally calling you out.',
    delays: [.4, 7, 4, 5, 4, 5, 4],
    turns: [
      '*The man closing up the flower shop waves at you again. This time Noah waves back. He waits until you’re safely around the corner before he starts laughing.* “Okay, the first time I thought I had the wrong street. The second time I figured you wanted to finish your story. What’s our excuse for lap three?”',
      'Well, you said you’d walk me home. And I happen to know that the second we get to my door you’re going to give me that polite little hug you gave me last Friday.',
      '*He stops walking.* “You mean the one where you patted me twice on the back and said ‘good game’? I’ve had a whole week to think about that, by the way.”',
      'I panicked! You put your hand on my waist and I forgot every normal thing a person could possibly say at the end of a date.',
      'Oh, thank God. I spent the entire ride home trying to work out if you thought we’d just played tennis. Can we try that part again?',
      '*I take his hand and lead him back to the green door.* Here we are. Lovely evening, Noah. I’d really like you to kiss me goodnight.',
      '*His thumb brushes your cheek. He kisses you, slowly enough that the light above the door clicks off. In the dark you feel him smile.* “Any chance you live another block away?”'
    ]
  },
  {
    id: 'ryan-voice-note',
    asset: 'ryan',
    title: 'Still Recording · 没剪掉的那句晚安',
    character: 'Ryan',
    intro: 'Your best friend listened to all three minutes of the voice note. Even the last six seconds.',
    delays: [.4, 6, 4, 5, 4, 5, 4],
    turns: [
      '*At 1:12 a.m. your phone lights up with a call from Ryan. You answer with your face buried in your pillow.* “Before you delete that voice note, I need to know who you were talking to after you said goodnight.”',
      'My roommate. She was standing in the kitchen eating cereal and looking at me funny. How much of that conversation did you actually hear?',
      'Just her asking why you always use your pretty voice with me. And then something about what you’d do if I were there. The kettle got a little loud.',
      'Interesting. Because we don’t own a kettle. You heard every word and now you’re trying to get me to say it twice.',
      '*There’s a muffled laugh on the other end.* “Yeah. I am. I’ve been getting a goodnight message from you for two years and that’s the first time I’ve heard the ending I wanted.”',
      'Fine. I said if you were here I’d kiss you halfway through one of those long stories you tell when you’re trying to stay on the phone with me.',
      'So tomorrow, when I pick you up for breakfast, remind me to tell you about the time my brother and I took the wrong train to Boston. It’s a really long story. You can come in whenever you like.'
    ]
  },
  {
    id: 'adrian-dedication',
    asset: 'adrian',
    title: 'Page 86 · 你写在书里的秘密',
    character: 'Adrian',
    intro: 'He returned your book with a reply in the margin.',
    delays: [.4, 7, 4, 5, 4, 5, 4],
    turns: [
      '*Adrian slides your paperback across the café table. There’s a receipt tucked between the pages, right where the heroine finally admits she’s in love with her friend.* “I owe you an apology. I know you said I could write in it, but I’m pretty sure you forgot what you’d already written on page eighty-six.”',
      'Please tell me it’s something clever about the plot. Actually, judging by the way you’re looking at me, I’m going to need that book back immediately.',
      'You underlined the part where he takes his glasses off and wrote ‘unfortunately, this works on me too.’ And then, in very small letters, my name.',
      'In my defense, you took them off to clean them that day and kept looking straight at me while I was trying to explain something. I lost my place twice.',
      '*He turns the book toward you. Under your faded pencil marks, in neat blue ink, he’s written a single line.* “I could’ve cleaned them in about five seconds.”',
      'You knew? Adrian, I went home that afternoon and spent an hour looking up the answer to a question you apparently already knew the answer to.',
      '*He takes off his glasses and folds them carefully beside your cup.* “I still have one question. If I move over to your side of the table, are you going to keep pretending to read?”'
    ]
  },
  {
    id: 'cole-photo-strip',
    asset: 'cole',
    title: 'Four Frames · 最后一张别躲',
    character: 'Cole',
    intro: 'You and Cole have one photo strip and very different ideas about who gets to keep it.',
    delays: [.4, 6, 4, 5, 4, 5, 4],
    turns: [
      '*Outside the arcade, Cole holds the photo strip up to the neon sign. In the first picture you’re both laughing. In the second you’re fixing his collar. By the third he’s looking at your mouth.* “I think we should establish right now that I paid for these.”',
      'And I won you that ridiculous stuffed duck you’ve been carrying around all evening. Hand them over. I want to see what happened in the last one.',
      '*He lets you take the strip. In the fourth picture his lips are pressed to your cheek and your eyes are squeezed shut.* “For the record, you turned your head at the very last second.”',
      'Because you said ‘look at the camera’! I thought we were doing one nice picture for your fridge. Were you actually trying to kiss me?',
      'I had a whole plan. Win you something cute, ask if I could kiss you, walk you home. Then you beat my high score and won me a duck and I got a little flustered.',
      '*I slip the pictures into his jacket pocket and pull back the curtain.* I’ve got enough change for another round. You can skip straight to the question this time.',
      '*Cole sets the duck on the tiny bench facing the wall. He drops the coins into your palm and gently closes your fingers around them.* “Can I kiss you before we start? I’d like a minute without a countdown.”'
    ]
  },
];

;
// female-explore-presets.js
'use strict';

// Curated character images supplied by the project owner; counts are editable display values.
const FemaleExplorePresets=(()=>{
 const characters={"real-mia": ["Mia", "11.0M"], "real-chloe": ["Chloe", "5.2M"], "real-vivian": ["Vivian", "8.7M"], "real-luna": ["Luna", "3.6M"], "real-zoe": ["Zoe", "6.1M"], "real-scarlett": ["Scarlett", "4.8M"], "real-nora": ["Nora", "2.9M"], "real-kira": ["Kira", "7.3M"], "anime-ruby": ["Ruby", "11.0M"], "anime-raven": ["Raven", "5.2M"], "anime-luna": ["Luna", "8.7M"], "anime-zoe": ["Zoe", "3.6M"], "anime-chloe": ["Chloe", "6.1M"], "anime-vivian": ["Vivian", "4.8M"], "anime-selene": ["Selene", "2.9M"], "anime-mia": ["Mia", "7.3M"]};
 const ui={"en": {"search": "Discover", "forYou": "For You", "reunited": "Everyday", "marriage": "Workplace", "workplace": "Fantasy"}, "de": {"search": "Entdecken", "forYou": "Für dich", "reunited": "Alltag", "marriage": "Arbeitswelt", "workplace": "Fantasy"}, "fr": {"search": "Découvrir", "forYou": "Pour toi", "reunited": "Quotidien", "marriage": "Au travail", "workplace": "Fantasy"}, "es": {"search": "Descubrir", "forYou": "Para ti", "reunited": "Vida diaria", "marriage": "Trabajo", "workplace": "Fantasía"}, "pt-BR": {"search": "Descobrir", "forYou": "Para você", "reunited": "Cotidiano", "marriage": "Trabalho", "workplace": "Fantasia"}, "it": {"search": "Scopri", "forYou": "Per te", "reunited": "Vita quotidiana", "marriage": "Lavoro", "workplace": "Fantasy"}, "tr": {"search": "Keşfet", "forYou": "Senin için", "reunited": "Günlük yaşam", "marriage": "İş hayatı", "workplace": "Fantastik"}, "zh-TW": {"search": "探索角色", "forYou": "為你推薦", "reunited": "日常", "marriage": "職場", "workplace": "奇幻"}, "ja": {"search": "キャラクターを探す", "forYou": "おすすめ", "reunited": "日常", "marriage": "職場", "workplace": "ファンタジー"}, "ko": {"search": "캐릭터 둘러보기", "forYou": "추천", "reunited": "일상", "marriage": "직장", "workplace": "판타지"}};
 const groups=[["explore-female-real-v1", "女角色 · 真人版", ["real-mia", "real-chloe", "real-vivian", "real-luna", "real-zoe", "real-scarlett", "real-nora", "real-kira"]], ["explore-female-anime-v1", "女角色 · 动漫版", ["anime-ruby", "anime-raven", "anime-luna", "anime-zoe", "anime-chloe", "anime-vivian", "anime-selene", "anime-mia"]], ["explore-female-mixed-v1", "女角色 · 混合版", ["real-mia", "anime-ruby", "anime-raven", "real-chloe", "real-vivian", "anime-zoe", "anime-luna", "real-scarlett"]]];
 function card(key){
  const [name,interactions]=characters[key],presetKey='female-'+key;
  return {name,interactions,presetKey,image:'assets/'+presetKey+'.webp',...HomeLocale.presetText(presetKey,'en')};
 }
 return groups.map(([id,title,keys])=>({id,title,project:{module:'home',homeLocale:'en',homeUiOverrides:structuredClone(ui),cards:keys.map(card),...HomeExplore.playbackDefaults,scrollSpeed:130,durations:{home:HomeExplore.playbackDefaults.duration},statusTime:'9:41',homeSearchMode:'expanded',homeSearchText:'Discover'}}));
})();

;
// preset-apply.js
'use strict';
// A preset replaces one editor's composition, never the project or its library.
const PresetApply=(()=>{
 const fields={
  chat:['character','chatTitle','chatRoles','avatar','userAvatar','background','intro','introLocales','messages','history','hold','endHold','historyTailLines','fontSize',
   'fontWeight','bubbleOpacity','userOpacity','bubbleLimit','bubbleOffset','bubbleAnchor','personFirst','voiceBadge','freeBadge','translucentFreeBadge','chFreeBadge','coFreeBadge','coChatMore',
   'showSpeakerNames','enterDuration','chatChromeStyle','chatBubbleStyle','chatQuickRepliesVisible','characterAvatarVisible','userAvatarVisible',
   'sequence','story','videoName','videoKey','presetLegacy','videoSettings','speechLanguage','transcript','mainTrackMagnet','imageCrops'],
  home:['homeStyle','homeLocale','homeUiOverrides','cards','scrollSpeed','homeScrollMode','homeSearchMode','homeSearchText','coHomeFilterOpen'],
  inbox:['inboxStyle','inboxRows','inboxScrollMode','inboxUnread'],
  create:['character','avatar','intro','greeting','gender','imageCrops'],
  call:['call']
 };
 const maps=['layers','moduleExport','screenLocales','screenUiOverrides','chUiOverrides','coUiOverrides'];
 const callKeys=['incomingImage','incomingVideo','connectedVideo','connectedImage','voice'];
 const clone=structuredClone;
 const owns=(obj,key)=>Object.hasOwn(obj||{},key);
 const roleModule=module=>['chat','create'].includes(module);
 function copyField(target,source,key){
  if(owns(source,key)&&source[key]!==undefined)target[key]=clone(source[key]);
  else delete target[key];
 }
 function visitCall(call,fn){
  for(const entry of [call,...(call?.clips||[]).map(clip=>clip.props)]){
   if(entry)for(const key of callKeys)if(entry[key])entry[key]=fn(entry[key]);
  }
 }
 function callRefs(call){
  const found=new Set();
  for(const entry of [call,...(call?.clips||[]).map(clip=>clip.props)])
   if(entry)for(const key of callKeys)if(entry[key])found.add(entry[key]);
  return found;
 }
 function visitChatAttachments(project,visit){
  const messages=[...(project.messages||[]),...(project.story?.bMessages||[]),...(project.sequence||[]).flatMap(clip=>clip.messages||[])];
  for(const message of messages)if(message.videoAsset)visit(message);
 }
 function chatRefs(project){
  const ids=new Set((project.sequence||[]).map(clip=>clip.assetId).filter(Boolean));
  visitChatAttachments(project,message=>ids.add(message.videoAsset));
  return ids;
 }
 function videoSlots(project){
  const list=[];
  if(project.videoName)list.push({id:'legacy-a',key:project.videoKey||'background',type:'video',name:project.videoName,length:project.videoSettings?.end||.1});
  if(project.story?.b?.key){const b=project.story.b;list.push({id:'legacy-b',key:b.key,type:'video',name:b.name,length:b.length||b.end||.1});}
  return list;
 }
 function capture(project,module=project.module){
  const data={module,fields:{},maps:{},scoped:(project.assets||[]).filter(asset=>asset.presetModule===module)};
  for(const key of fields[module])copyField(data.fields,project,key);
  if(module!=='chat')copyField(data.fields,project,'duration');
  for(const key of maps)if(owns(project[key],module))data.maps[key]=project[key][module];
  return clone(data);
 }
 function replaceFields(next,snapshot){
  const {module}=snapshot;
  for(const key of fields[module])copyField(next,snapshot.fields,key);
  if(module!=='chat'){
   copyField(next,snapshot.fields,'duration');
   next.durations={...next.durations,[module]:next.duration};
  }
  for(const key of maps){
   next[key]??={};
   if(owns(snapshot.maps,key))next[key][module]=clone(snapshot.maps[key]);
   else delete next[key][module];
  }
  if(roleModule(module)){
   next.roles??={};
   next.roles[module]={character:next.character,avatar:next.avatar,intro:next.intro,crop:next.imageCrops?.avatar};
  }
 }
 function usedElsewhere(project,module){
  return module==='chat'?callRefs(project.call):chatRefs(project);
 }
 function apply(current,saved,currentFiles,uid){
  const module=current.module,source=saved.project;
  if(module!==source.module||!fields[module])throw Error('请在预设所属的模块中应用');
  const files=[],next=clone(current),undo=capture(current),incoming=new Map((saved.files||[]).map(({key,file})=>[key,file]));
  const local=new Map((currentFiles||[]).map(({key,file})=>[key,file]));
  const remap=new Map();
  const external=usedElsewhere(current,module);
  next.assets=(next.assets||[]).filter(item=>item.presetModule!==module||external.has(item.id));
  const snapshot=capture(source);
  replaceFields(next,snapshot);
  if(next.module==='chat'){
   const archived=new Map();
   for(const {id,key,...asset} of videoSlots(current)){
    if(current.presetLegacy?.[id]&&!external.has(id))continue;
    const duplicate=next.assets.find(item=>item.legacySource===key&&item.name===asset.name);
    const newId=duplicate?.id||uid();
    if(!duplicate){
     next.assets.push({...asset,id:newId,legacySource:key});
     if(local.has(key))files.push({key:newId,file:local.get(key)});
    }
    archived.set(id,newId);
   }
   visitCall(next.call,id=>archived.get(id)||id);
   next.presetLegacy={};
   for(const {id,key,name} of videoSlots(source)){
    const file=incoming.get(key);
    if(!file||file.name!==name)throw Error('预设视频未完整载入：'+name);
    const replacement=uid();files.push({key:replacement,file});
    next.presetLegacy[id]=true;
    if(id==='legacy-a')next.videoKey=replacement;
    else next.story.b.key=replacement;
   }
  }else if(module==='call'){
   const references=callRefs(source.call);
   for(const {id,key,...asset} of videoSlots(source)){
    if(!references.has(id))continue;
    const file=incoming.get(key);
    if(!file||file.name!==asset.name)throw Error('预设通话视频未完整载入：'+asset.name);
    const replacement=uid();
    remap.set(id,replacement);
    next.assets.push({...asset,id:replacement,presetModule:module});
    files.push({key:replacement,file});
   }
  }
  const references=module==='chat'?chatRefs(source):
   module==='call'?callRefs(source.call):new Set();
  for(const asset of source.assets||[]){
   if(!references.has(asset.id))continue;
   const replacement=uid();
   remap.set(asset.id,replacement);
   next.assets.push({...clone(asset),id:replacement,presetModule:module});
   if(asset.type!=='image'){
    const file=incoming.get(asset.id);
    if(!file||file.name!==asset.name)throw Error('预设素材未完整载入：'+asset.name);
    files.push({key:replacement,file});
   }
  }
  for(const id of references){
   if(id&&!remap.has(id)&&!(module==='chat'&&videoSlots(source).some(slot=>slot.id===id)))
    throw Error('预设引用了缺失的素材');
  }
  if(module==='chat')for(const clip of next.sequence||[]){
   if(remap.has(clip.assetId))clip.assetId=remap.get(clip.assetId);
   if(remap.has(clip.continuity))clip.continuity=remap.get(clip.continuity);
  }
  if(module==='chat')visitChatAttachments(next,message=>{if(remap.has(message.videoAsset))message.videoAsset=remap.get(message.videoAsset);});
  if(module==='call')visitCall(next.call,id=>remap.get(id)||id);
  next.presetUndoToken=uid();
  return {next,files,undo,token:next.presetUndoToken};
 }
 function restore(current,record){
  const {undo,token}=record;
  if(!undo||current.module!==undo.module||current.presetUndoToken!==token)throw Error('这次预设操作已不能撤销');
  const next=clone(current),external=usedElsewhere(current,undo.module);
  next.assets=(next.assets||[]).filter(asset=>asset.presetModule!==undo.module||external.has(asset.id));
  const ids=new Set(next.assets.map(asset=>asset.id));
  next.assets.push(...clone(undo.scoped.filter(asset=>!ids.has(asset.id))));
  replaceFields(next,undo);
  delete next.presetUndoToken;
  return next;
 }
 return {fields,capture,videoSlots,chatRefs,apply,restore};
})();
if(typeof module!=='undefined')module.exports=PresetApply;

;
// chat-presets.js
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

;
// dialogue-writer.js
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

;
// script-matcher.js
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

;
// preview-browse.js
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

;
// project-history.js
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
