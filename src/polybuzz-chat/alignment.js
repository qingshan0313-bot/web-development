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
