// Focal points live in source coordinates. A crop can be moved or zoomed
// without changing the original media or recalculating other custom crops.
export const coverSizes = [
  { id:"9x16", ratio:"9:16", width:1080, height:1920 },
  { id:"4x5", ratio:"4:5", width:1080, height:1350 },
  { id:"1x1", ratio:"1:1", width:1080, height:1080 },
  { id:"16x9", ratio:"16:9", width:1920, height:1080 },
];

export function limit(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function cropRect(width, height, target, focus) {
  if (![width,height,target.width,target.height].every(n=>Number.isFinite(n) && n>0))
    throw new Error("源文件或画幅尺寸无效。");
  const zoom = Number.isFinite(focus?.zoom) ? limit(focus.zoom,1,4) : 1;
  const scale = Math.min(width/target.width,height/target.height)/zoom;
  const w = Math.min(width,scale*target.width), h = Math.min(height,scale*target.height);
  const x = Number.isFinite(focus?.x) ? focus.x : .5;
  const y = Number.isFinite(focus?.y) ? focus.y : .5;
  return {x:limit(x*width-w/2,0,width-w),y:limit(y*height-h/2,0,height-h),w,h};
}

export function coverFilename(name, time, target, type) {
  const stem = String(name || "Frame")
    .replace(/\.[^./\\]+$/,"")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g,"_")
    .replace(/^[. ]+|[. ]+$/g,"");
  const stamp = Number.isFinite(time) ? "_"+Math.round(Math.max(0,time)*1000)+"ms" : "";
  const suffix = `${stamp}_${target.width}x${target.height}.${type === "image/jpeg" ? "jpg" : "png"}`;
  // A ZIP entry can be longer than a filesystem component. Leave room for
  // the identifying suffix and for a browser's duplicate-download number.
  const encoder=new TextEncoder();
  let used=encoder.encode(suffix).length, safe="";
  for (const char of stem.normalize("NFC")) {
    used+=encoder.encode(char).length;
    if (used>240) break;
    safe+=char;
  }
  return (safe.trim() || "Frame")+suffix;
}

export function coverTime(value) {
  const ms = Math.round(Math.max(0,value)*1000);
  const unit = n => String(n).padStart(2,"0");
  return `${unit(Math.floor(ms/60000))}:${unit(Math.floor(ms/1000)%60)}.${String(ms%1000).padStart(3,"0")}`;
}

// A standalone, deterministic drawing doubles as an editable and exportable demo.
export function coverLandscape() {
  const contour = Array.from({length:17}, (_,i)=>
    `<path d="M-30 ${245+i*12} C185 ${48+i*14} 361 ${465-i*5} 646 ${297+i*9} S978 ${138+i*14} 1230 ${274+i*9}"/>`
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="4608" height="1920" viewBox="0 0 1200 500" fill="none">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#d5e7ff"/><stop offset="1" stop-color="#fff"/></linearGradient>
      <linearGradient id="mid" x1="0" y1=".3" x2="1" y2=".1"><stop stop-color="#bedfff"/><stop offset=".53" stop-color="#4a96ff"/><stop offset="1" stop-color="#155aff"/></linearGradient>
      <linearGradient id="dune" x1=".8" y1="0" x2=".02" y2="1"><stop stop-color="#4896ff"/><stop offset=".51" stop-color="#1450fa"/><stop offset="1" stop-color="#0927ae"/></linearGradient>
      <linearGradient id="low" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#1220a5"/><stop offset=".5" stop-color="#0a40ed"/><stop offset="1" stop-color="#1332be"/></linearGradient>
      <linearGradient id="edge" x1=".18" y1="0" x2=".74" y2="1"><stop stop-color="#1541d8"/><stop offset="1" stop-color="#070f53"/></linearGradient>
    </defs>
    <path fill="url(#sky)" d="M0 0h1200v500H0z"/>
    <circle cx="682" cy="137" r="71" fill="#fff"/>
    <path fill="#a9ceff" d="M0 217C187 281 245 81 428 124S662 359 930 182Q1067 91 1200 126V500H0Z"/>
    <path fill="url(#mid)" d="M0 191C219 42 402 383 591 255S860 75 1015 192Q1112 259 1200 229V500H0Z"/>
    <path fill="url(#dune)" d="M0 164C206 80 335 382 611 279S1002 157 1200 261V500H0Z"/>
    <g stroke="#fff" stroke-width="1.1" opacity=".38">${contour}</g>
    <path fill="url(#low)" d="M0 366C199 391 244 190 501 256S756 463 986 343Q1102 277 1200 311V500H0Z"/>
    <path fill="url(#edge)" d="M0 339Q179 279 360 401C535 513 721 345 890 295S1100 331 1200 266V500H0Z"/>
    <path fill="#081345" d="M0 454C208 347 363 517 546 473C752 423 934 342 1200 470V500H0Z"/>
  </svg>`;
}
