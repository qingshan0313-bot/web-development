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
