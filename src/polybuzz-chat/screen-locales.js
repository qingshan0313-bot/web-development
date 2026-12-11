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
