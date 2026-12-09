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
