// All glyphs are local. The editor and export canvases never read dashboard artwork.
const symbols = {
  compose: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM9 3v18M15 3v18M4 12h2m12 0h2",
  mix: "M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 8l-.7-2.5a1 1 0 0 1 .8-1.2l16-3a1 1 0 0 1 1.2.8l.6 2.6zM7 4l2 2.8M13 2.8l2 2.8M10 12l5 2.5-5 2.8z",
  "mix-sheet": "M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 9h18M3 15h18M10 9v12",
  preflight: "M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M7.5 12l3 3 6-6",
  rename: "M7 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6m5-14h3a2 2 0 0 1 2 2v3M8 3h5m-2.5 0v10m-2.5 0h5m1 5 5.6-5.6 2 2L16 20l-3 1 1-3Z",
  smart: "M12 2c.8 6 2.4 8 8 9-5.6 1-7.2 3-8 9-.8-6-2.4-8-8-9 5.6-1 7.2-3 8-9ZM20 2v4m-2-2h4M4 16v6m-3-3h6",
  subtitles: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 7h2m3 0h5M7 15h6m3 0h1",
  chat: "M4 4h16v5M4 9V4m8 0v16M8 20h8M2 14h5m10 0h5",
  "chat-simulator": "M20 11V7a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h1v4l5-4M7 9h7m-7 4h3M16 13h4a2 2 0 0 1 2 2v6l-3-1.5h-3a2 2 0 0 1-2-2V15a2 2 0 0 1 2-2Z",
  timer: "M9 2h6m-3 0v3m6 2 2-2m0 8.5a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 9v5l3 1.5",
  choices: "M3 6.5A2.5 2.5 0 0 1 5.5 4h13a2.5 2.5 0 0 1 0 5h-13A2.5 2.5 0 0 1 3 6.5ZM9 19H5.5a2.5 2.5 0 0 1 0-5H9m3-2 9 4-3.5 1.5L16 21z",
  endcard: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 4 5 4-5 4zm8 0v8",
  playable: "M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3m6-16h3a2 2 0 0 1 2 2v4M9 10l12 5-5 1-2 5zM6 7l1.5 1.5M11 5v2m3 2 2-2",
  polaroid: "M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 15h16M4 13l5-5 4 4 2-2 5 4M15 6.7h.1M10 18h4",
  bubbles: "M21 11a9 8 0 0 1-9 8c-2 0-3.5-.4-4.5-.9L3 20l1.4-4.5A8.1 8.1 0 0 1 3 11a9 8 0 0 1 18 0Zm-13 0h.15m3.8 0h.15m3.8 0h.15",
  palette: "M12 21a9 9 0 1 1 9-9c0 3-1.7 4-4 4h-2a1 1 0 0 0-1 1c0 1 .8 1.6.5 2.6-.3 1-1.1 1.4-2.5 1.4ZM7 12h.2M9 8h.2M13 7h.2M17 10h.2",
};

export function toolGlyph(id) {
  return `<span class="tool-glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${symbols[id]}"/></svg></span>`;
}

// A single viewfinder, drawn in the coordinate space of the original Frame mark.
// The 99×176 crop is exactly 9:16. It is decoration, never part of a user's media.
export function frameLandscape() {
  return `<svg class="frame-landscape" viewBox="0 0 552 292" fill="none" aria-hidden="true">
    <defs>
      <clipPath id="landscape-bounds"><rect x="44" y="44" width="464" height="204" rx="9"/></clipPath>
      <linearGradient id="frame-sky" x2="0" y2="1"><stop stop-color="#e2e4e8"/><stop offset="1" stop-color="#fafafa"/></linearGradient>
      <linearGradient id="frame-hills" x2=".25" y2="1"><stop stop-color="#525861"/><stop offset="1" stop-color="#202329"/></linearGradient>
    </defs>
    <g stroke="#c7cbd2" stroke-width="1"><path d="M12 46h9m-4.5-4.5v9M532 231h9m-4.5-4.5v9"/></g>
    <g class="landscape-angle" transform="rotate(-5 276 146)">
      <rect class="frame-paper" x="37" y="37" width="478" height="218" rx="15" fill="white" stroke="#101214" stroke-opacity=".05"/>
      <g clip-path="url(#landscape-bounds)">
        <path fill="url(#frame-sky)" d="M44 44h464v204H44z"/>
        <circle cx="399" cy="97" r="28" fill="white"/>
        <path fill="#c4c8ce" d="M44 204 149 110l56 47L322 74l113 109 73-58v123H44Z"/>
        <path fill="#969da7" d="M44 167 110 126 224 217 335 134 399 177 479 136 508 161V248H44Z"/>
        <path fill="url(#frame-hills)" d="M44 222 108 183 184 223 292 104 395 201 451 164 508 204V248H44Z"/>
        <path fill="#15171b" d="M44 194 143 234 196 203 282 246 384 203 434 221 508 160V248H44Z"/>
        <g class="pan-crop">
          <rect x="239" y="57" width="99" height="176" fill="#2266ff" fill-opacity=".055" stroke="#1160ff" stroke-width="1.35"/>
          <path d="M272 57v176M305 57v176M239 116h99M239 174h99" stroke="white" stroke-opacity=".46" stroke-width=".85" stroke-dasharray="3 4"/>
          <path d="M239 67V57h10m79 0h10v10m0 156v10h-10m-79 0h-10v-10" stroke="#075aff" stroke-width="3" stroke-linecap="square"/>
          <rect x="272" y="204" width="33" height="17" rx="4" fill="#075aff"/>
          <text x="288.5" y="216" font-size="10" font-weight="600" text-anchor="middle" fill="white">9:16</text>
        </g>
      </g>
    </g>
  </svg>`;
}

const blue = "#1664fa", dark = "#202329", pale = "#dbe7ff";
const paper = (x,y,w,h,r=7,fill="#fff",stroke="#dadee5") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
const line = (d,stroke=dark,width=1.6) => `<path d="${d}" stroke="${stroke}" stroke-width="${width}"/>`;
const ink = (d,fill=dark) => `<path d="${d}" fill="${fill}"/>`;
const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const card = contents => `<g class="art-paper">${contents}</g>`;
const text = (x,y,value,size=10,color=dark) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${color}">${value}</text>`;
const art = {
  compose: () => card(`${paper(48,17,144,86,6)}${paper(53,22,134,76,3,"#e3e5e9","none")}
    ${dot(157,40,9,"#fff")}${ink("M53 81 85 43 109 70 147 39 187 79v19H53Z","#aeb4be")}
    ${ink("M53 95 76 78 93 91 125 51 168 98H53Z","#454a52")}${ink("M142 98 187 68v30Z","#22252b")}`)
    + `<g class="art-detail"><rect x="99" y="22" width="42" height="76" fill="#2565ff" fill-opacity=".1" stroke="${blue}" stroke-width="1.4"/>
      ${line("M99 28v-6h6m30 0h6v6m0 64v6h-6m-30 0h-6v-6",blue,2)}
      <path d="M53 60H187" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" opacity=".8"/></g>`,
  mix: () => card(paper(25,22,79,76,7,"#fff","#c1d3ff")+text(64.5,45,"01  /  HOOK",8,blue)+
    line("M59 59v17l14-8.5Z",blue,1.6))+line("M115 60h10m-5-5v10","#818a98",1.4)+
    `<g class="art-detail">${card(paper(136,22,79,76)+text(175.5,45,"02  /  VIDEO",8)+
      line("M166 61h13v13h-13zM179 65l6-4v13l-6-4z",dark,1.6))}</g>`,
  preflight: () => `<g transform="rotate(-7 106 55)">${card(paper(43,19,96,73)+
    paper(50,26,82,52,4,"#e2e5ea","none")+ink("M82 41v22l17-11Z","#5b626e")+line("M53 85h42","#bbc1c9",2.5))}</g>
    <g class="art-detail">${card(paper(113,39,81,63)+[0,1,2].map(i=>line(`M126 ${55+i*16}l3.3 3.3 6.4-7.5`,blue,2.1)+line(`M145 ${55+i*16}h${i===1?22:34}`,"#c5cbd3",3.2)).join(""))}</g>`,
  rename: () => `<g transform="rotate(-4 120 60)">${[0,1,2].map((i)=>{
    const y=18+30*i;
    return `<g transform="translate(${i*6} ${y})">${card(paper(47,0,133,24,5)+line("M58 6h6l4 4v8H58zM64 6v4h4","#898f99",1.1)+text(84,15,"0"+(i+1),10)+line("M100 12h41","#c8cdd5",3)+line("M158 12l3 3 6-7",blue,1.7))}</g>`;
  }).join("")}</g>`,
  smart: () => card(`${paper(50,41,140,42,8)}${text(71,67,"EN",12)}${line("M87 53v18","#d3d7df",1)}
    ${line("M100 62h48","#959ba5",4)}${text(169,67,"01",13)}`) +
    `<g class="art-detail">${ink("M174 13Q176 28 190 30Q176 32 174 47Q172 32 158 30Q172 28 174 13Z",blue)}
    ${line("M195 12v9m-4.5-4.5h9",blue,1.7)+line("M44 77v9m-4.5-4.5h9","#868d99",1.5)}</g>`,
  subtitles: () => `${[6,14,24,12,18,32,17,29,9,18,24,12,7,11,25,20,12,34,23,9,13,16,6,20,31,22,14,8].map((h,i)=>line(`M${39+i*6} ${44-h/2}v${h}`,i>9&&i<18?blue:"#afb5bd",3)).join("")}
    ${card(paper(45,73,51,15,4)+paper(101,73,70,15,4,pale,"#bfd3ff")+paper(176,73,22,15,4))}
    <g class="art-detail">${line("M133 25v72",blue,1.5)+ink("M129 24h8v7l-4 4-4-4Z",blue)}</g>`,
  chat: () => card(paper(54,23,92,29,13)+line("M69 37h56","#a3aab4",3)+
    paper(98,58,87,29,13,blue,blue)+line("M115 72h49","#fff",3)+
    paper(54,76,39,22,11)+[65,73,81].map(x=>dot(x,87,2,"#767f8c")).join("")),
  "chat-simulator": () => `<g transform="rotate(-7 98 60)">${card(paper(69,10,57,100,11,dark,dark)+paper(72,13,51,94,9,"#fff","#fff")+
     line("M91 18h13",dark,3)+dot(97,38,8,"#c4cbd4")+line("M84 55h26M84 62h16M87 96h21","#cfd4dd",2.5))}</g>
     <g class="art-detail">${card(paper(109,34,61,23,11)+line("M123 45h32","#a7aebb",2.5)+paper(124,64,57,23,11,blue,blue)+line("M137 75h31","#fff",2.5))}</g>`,
  timer: () => `${[0,1,2,3].map((i)=>{
    const x=37+i*40+(i>1?12:0);
    return card(paper(x,33,34,54,5)+text(x+17,71,"0010"[i],31,i===2?blue:dark)+line(`M${x} 60h34`,"#e0e3e9",.8));
  }).join("")}${dot(120,55,2.2,dark)+dot(120,65,2.2,dark)}`,
  choices: () => [0,1,2].map(i=>`<g transform="translate(0 ${18+i*30})">${card(paper(60,0,120,23,6,i===1?pale:"#fff",i===1?"#a7c3fe":"#dadee5")+
    text(75,15,"ABC"[i],10,i===1?blue:dark)+line(`M89 11.5h${[39,57,30][i]}`,i===1?"#95b6ff":"#d1d6dc",3)+(i===1?line("M158 11l3 3 6-7",blue,1.7):""))}</g>`).join(""),
  endcard: () => `<g transform="rotate(-6 100 60)">${card(paper(44,29,114,65,6,dark,dark)+ink("M88 50v24l19-12Z","white")+line("M54 85h78","#8d929b",1.4))}</g>
    <g class="art-detail"><g transform="rotate(6 157 62)">${card(paper(130,19,58,86,9)+paper(145,32,28,28,7,blue,blue)+ink("M159 54Q145 42 154 40Q157 39 159 43Q161 39 165 40Q173 43 159 54Z","#fff")+line("M150 69h18","#767f89",2.4)+paper(142,80,34,10,5,pale,pale))}</g></g>`,
  playable: () => line("M101 60h11q7 0 7-8v-9q0-8 9-8h14","#afb7c1")+
    line("M101 60h11q7 0 7 8v9q0 8 9 8h14",blue)+dot(119,60,3.5,blue)+
    card(paper(45,21,56,77,7)+paper(51,28,44,64,4,dark,dark)+ink("M66 50v20l16-10Z","white")+paper(140,21,50,28)+paper(140,71,50,28,6,blue,blue)+
      text(165,39,"A",12)+text(165,89,"B",12,"#fff"))+`<path d="M180 84v23l6-6 5 9 5-3-6-9 9-1Z" fill="${dark}" stroke="white" stroke-width="1.4" class="art-detail"/>`,
  polaroid: () => [-1,1].map((v,i)=>`<g transform="translate(${i*51+60} ${23-i*7}) rotate(${v*10} 35 41)">${card(paper(0,0,69,82,3)+
    paper(6,6,57,55,1,i?"#dde5f1":"#cdd2d9","none")+ink("M6 46 23 28 40 43 53 35 63 42V61H6Z","#939ba6")+
    ink("M6 55 43 33 63 60v1H6Z",i?"#454c58":"#686e78")+dot(46,20,6,"white"))}</g>`).join(""),
  bubbles: () => `<g transform="rotate(-5 118 58)">${card(ink("M71 35h89q19 0 19 19v7q0 19-19 19H88l-21 10 3-10Q52 78 52 61v-7q0-19 19-19Z","#fff")+text(114,65,"Aa",24))}
    <g class="art-detail">${dot(175,39,17,blue)+[168,175,182].map(x=>dot(x,39,1.85,"#fff")).join("")}</g></g>`,
  palette: () => `<g transform="rotate(-7 120 60)">${card(paper(47,25,146,70,5)+[dark,"#707783","#b3bbc7","#dce4f4",blue].map((value,i)=>paper(52+i*27.2,30,27.4,60,0,value,"none")).join(""))}</g>`,
};

export function toolArtwork(id) {
  return `<svg viewBox="0 0 240 120" aria-hidden="true">${art[id]()}</svg>`;
}
