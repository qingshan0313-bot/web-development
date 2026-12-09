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
